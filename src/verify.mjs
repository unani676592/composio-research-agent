// Verification loop: second pass over first-pass results.
// For each app, feeds the agent's OWN first-pass answer back to Gemini along
// with the evidence URLs (read via the urlContext tool), and asks it to
// confirm or correct each field against the actual doc content.
// Corrected files are written in place with pass = "verified" and a
// "corrections" list — this is your before/after accuracy story.
//
// Usage:
//   GEMINI_API_KEY=xxx node src/verify.mjs           # verify all
//   GEMINI_API_KEY=xxx node src/verify.mjs 12 47     # specific ids

import { GoogleGenAI } from "@google/genai";
import fs from "fs";
import path from "path";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = "gemini-2.5-flash";
const RESULTS_DIR = path.resolve("results");
const CONCURRENCY = 3;

const files = fs.readdirSync(RESULTS_DIR).filter((f) => f.match(/^app_\d+\.json$/));
const onlyIds = process.argv.slice(2).map(Number).filter(Boolean);

const PROMPT = (result) => `
You previously researched the app "${result.name}" and produced the JSON below.
Now VERIFY it. Read the evidence URLs. For each field, check whether the docs
actually support the answer. Fix anything wrong. Be adversarial with yourself:
the most common first-pass errors are (a) claiming OAuth2 when the docs only
show API keys, (b) calling something self-serve when credentials require a paid
plan or partner approval, (c) inventing an MCP server that does not exist.

FIRST-PASS RESULT:
${JSON.stringify(result, null, 2)}

Respond with ONLY a raw JSON object: the same schema, corrected where needed,
plus a new field "corrections": an array of strings, one per field you changed,
in the form "field: old -> new (reason)". Empty array if nothing changed.
If an evidence URL was dead or irrelevant, replace it with a working one.
`;

function parseJson(text) {
  const cleaned = text.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned.slice(cleaned.indexOf("{"), cleaned.lastIndexOf("}") + 1));
}

async function verify(file) {
  const result = JSON.parse(fs.readFileSync(path.join(RESULTS_DIR, file), "utf8"));
  if (onlyIds.length && !onlyIds.includes(result.id)) return;
  if (result.pass === "verified" && !onlyIds.length) return; // skip already-verified
  try {
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: PROMPT(result),
      config: {
        tools: [{ urlContext: {} }, { googleSearch: {} }],
        temperature: 0.1,
      },
    });
    const data = parseJson(res.text);
    data.pass = "verified";
    data.verified_at = new Date().toISOString();
    fs.writeFileSync(path.join(RESULTS_DIR, file), JSON.stringify(data, null, 2));
    const n = (data.corrections || []).length;
    console.log(`✓ [${data.id}] ${data.name}  ${n ? `— ${n} correction(s)` : "— clean"}`);
  } catch (err) {
    console.error(`✗ ${file}: ${err.message}`);
  }
}

let i = 0;
async function worker() {
  while (i < files.length) await verify(files[i++]);
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
console.log("\nVerification pass done. Run: node src/merge.mjs");
