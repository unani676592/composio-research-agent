# Manual verification log (human spot-check)

Sample: 15 apps, stratified — at least 1 per category, plus every app the agent
marked confidence: "low". For each, I opened the official docs myself and
checked the agent's answers field by field.

Scoring: a field is WRONG if the docs contradict it, PARTIAL if incomplete
but not misleading, RIGHT otherwise.

| # | App | Auth | Self-serve | API surface | MCP | Verdict | Result (pass 1) | Result (pass 2) | Notes |
|---|-----|------|-----------|-------------|-----|---------|-----------------|-----------------|-------|
| 1 |     |      |           |             |     |         |                 |                 |       |
| 2 |     |      |           |             |     |         |                 |                 |       |

## Accuracy summary

- First pass: __ / 90 fields correct (__%)
- After verification loop (src/verify.mjs): __ / 90 fields correct (__%)
- Most common agent error: ______
- Apps that defeated the agent entirely: ______

## Where the agent needed a human

- (fill in: e.g. docs behind login walls, ambiguous partner programs,
  apps with no docs at all, JS-rendered doc sites search couldn't read)
