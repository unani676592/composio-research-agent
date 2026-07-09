// Research agent: for each app, uses Gemini 2.5 Flash + Google Search grounding
// to answer the 6 assignment questions, and saves one JSON file per app.
// Resumable: already-completed apps are skipped, so you can re-run safely.
//
// Usage:
//   GEMINI_API_KEY=xxx node src/agent.mjs            # run all 100
//   GEMINI_API_KEY=xxx node src/agent.mjs 12 47 90   # re-run specific app ids

import { GoogleGenAI } from "@google/genai";
import fs from "fs";
import path from "path";

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error("Set GEMINI_API_KEY first, e.g.  GEMINI_API_KEY=xxx node src/agent.mjs");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: API_KEY });
const MODEL = "gemini-2.5-flash-lite";
const CONCURRENCY = 4; // stay under free-tier rate limits; raise if you have paid tier
const RESULTS_DIR = path.resolve("results");
fs.mkdirSync(RESULTS_DIR, { recursive: true });

const apps = JSON.parse(fs.readFileSync("data/apps.json", "utf8"));

const PROMPT = (app) => `
You are an API-integration researcher at Composio, a company that turns SaaS apps
into tools that AI agents can call. Research the app below using web search and
its official developer documentation. Prefer official docs over blogs.

APP: ${app.name}
CATEGORY: ${app.category}
HINT: ${app.hint}

Answer these questions and respond with ONLY a raw JSON object (no markdown fences, no prose):

{
  "name": "${app.name}",
  "id": ${app.id},
  "category": "${app.category}",
  "one_liner": "what the app does, one sentence",
  "auth_methods": ["OAuth2" | "API key" | "Basic" | "Token" | "JWT" | "Other: ..."],
  "self_serve": "self-serve" | "trial-gated" | "paid-plan" | "partner-gated" | "no-public-api",
  "self_serve_detail": "1 sentence: exactly how a developer gets credentials, and what gates exist",
  "api_type": "REST" | "GraphQL" | "REST+GraphQL" | "SDK-only" | "none",
  "api_breadth": "broad" | "moderate" | "narrow" | "none",
  "api_breadth_detail": "1 sentence on what the API covers",
  "existing_mcp": "yes-official" | "yes-community" | "no" | "unknown",
  "buildable_today": "yes" | "yes-with-caveats" | "no",
  "main_blocker": "the single biggest blocker to building an agent toolkit, or 'none'",
  "evidence": [{"claim": "which field this supports", "url": "docs url"}],
  "confidence": "high" | "medium" | "low",
  "notes": "anything surprising or ambiguous, or empty string"
}

Rules:
- "self-serve" means a developer can get working API credentials for free/trial WITHOUT talking to sales or being an approved partner.
- If the app has no public API, say so plainly; that is a valid finding.
- Every non-obvious answer needs an evidence URL from official docs.
- If you cannot verify something, mark confidence "low" and explain in notes. Do not guess confidently.
`;

function parseJson(text) {
  const cleaned = text.replace(/```json|```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("No JSON object in response");
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function researchApp(app, attempt = 1) {
  const outFile = path.join(RESULTS_DIR, `app_${String(app.id).padStart(3, "0")}.json`);
  try {
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: PROMPT(app),
      config: {
        tools: [{ googleSearch: {} }],
        temperature: 0.1,
      },
    });
    const data = parseJson(res.text);
    data.researched_at = new Date().toISOString();
    data.pass = "first";
    fs.writeFileSync(outFile, JSON.stringify(data, null, 2));
    console.log(`✓ [${app.id}] ${app.name}  (${data.self_serve}, ${data.buildable_today})`);
  } catch (err) {
    if (attempt < 3) {
      console.warn(`↻ [${app.id}] ${app.name} failed (${err.message}), retry ${attempt + 1}/3`);
      await new Promise((r) => setTimeout(r, 4000 * attempt));
      return researchApp(app, attempt + 1);
    }
    console.error(`✗ [${app.id}] ${app.name} FAILED: ${err.message}`);
    fs.writeFileSync(outFile.replace(".json", ".failed.json"),
      JSON.stringify({ id: app.id, name: app.name, error: err.message }, null, 2));
  }
}

async function main() {
  const onlyIds = process.argv.slice(2).map(Number).filter(Boolean);
  const queue = apps.filter((a) => {
    if (onlyIds.length) return onlyIds.includes(a.id);
    const f = path.join(RESULTS_DIR, `app_${String(a.id).padStart(3, "0")}.json`);
    return !fs.existsSync(f); // resumable
  });
  console.log(`Researching ${queue.length} apps with concurrency ${CONCURRENCY}...\n`);

  let i = 0;
  async function worker() {
    while (i < queue.length) {
      const app = queue[i++];
      await researchApp(app);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log("\nDone. Now run: node src/merge.mjs");
}

main();
