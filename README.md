# Composio App Research Agent

An agent that researches 100 SaaS apps for agent-toolkit buildability:
auth methods, self-serve vs gated credentials, API surface, existing MCP
servers, and a buildability verdict — with evidence URLs for every claim.

Built for the Composio AI Product Ops take-home.

## How it works

1. **First pass** — `src/agent.mjs`: for each app, Gemini 2.5 Flash with
   Google Search grounding researches official docs and outputs structured
   JSON (auth, gating, API type/breadth, MCP, verdict, evidence, confidence).
   Resumable; one JSON file per app in `results/`.
2. **Verification loop** — `src/verify.mjs`: a second adversarial pass. The
   agent re-reads its own evidence URLs (urlContext tool) and corrects its
   first-pass answers. Every correction is logged, so accuracy improvement
   is measurable.
3. **Human spot-check** — `data/manual_verification.md`: 15-app stratified
   sample checked by hand against real docs; hits and misses reported honestly.
4. **Merge & patterns** — `src/merge.mjs`: builds `results.json` / `results.csv`
   and prints the pattern stats (auth distribution, gated categories, top
   blockers, easy wins) used in the report.

## Run it

```bash
npm install
export GEMINI_API_KEY=your_key_here

node src/agent.mjs     # research all 100 (resumable; ~30–45 min on free tier)
node src/verify.mjs    # second-pass verification loop
node src/merge.mjs     # merge + pattern stats
```

Re-run a specific app: `node src/agent.mjs 47`

## Where the agent needed a human

(fill in after running — e.g. login-walled docs, ambiguous partner programs,
dead evidence links, apps with no developer docs at all)

## Report

Live report: (link)
