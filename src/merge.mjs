// Merges per-app results into results.json + results.csv, and prints
// the raw pattern stats you'll turn into the headline insights.
// Usage: node src/merge.mjs

import fs from "fs";
import path from "path";

const RESULTS_DIR = path.resolve("results");
const files = fs.readdirSync(RESULTS_DIR).filter((f) => f.match(/^app_\d+\.json$/)).sort();
const rows = files.map((f) => JSON.parse(fs.readFileSync(path.join(RESULTS_DIR, f), "utf8")));

fs.writeFileSync("results.json", JSON.stringify(rows, null, 2));

// CSV
const cols = ["id","name","category","one_liner","auth_methods","self_serve","api_type","api_breadth","existing_mcp","buildable_today","main_blocker","confidence"];
const esc = (v) => `"${String(Array.isArray(v) ? v.join("; ") : v ?? "").replace(/"/g, '""')}"`;
fs.writeFileSync("results.csv", [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n"));

// Pattern stats
const count = (fn) => {
  const m = {};
  rows.forEach((r) => { const k = fn(r); m[k] = (m[k] || 0) + 1; });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
};

console.log(`Merged ${rows.length}/100 apps → results.json, results.csv\n`);
console.log("AUTH METHODS (apps can have several):");
const auth = {};
rows.forEach((r) => (r.auth_methods || []).forEach((a) => { const k = a.split(":")[0].trim(); auth[k] = (auth[k] || 0) + 1; }));
Object.entries(auth).sort((a,b)=>b[1]-a[1]).forEach(([k, v]) => console.log(`  ${k}: ${v}`));

console.log("\nSELF-SERVE STATUS:"); count((r) => r.self_serve).forEach(([k, v]) => console.log(`  ${k}: ${v}`));
console.log("\nBUILDABLE TODAY:"); count((r) => r.buildable_today).forEach(([k, v]) => console.log(`  ${k}: ${v}`));
console.log("\nEXISTING MCP:"); count((r) => r.existing_mcp).forEach(([k, v]) => console.log(`  ${k}: ${v}`));

console.log("\nGATED-NESS BY CATEGORY (self-serve / total):");
const cats = {};
rows.forEach((r) => {
  cats[r.category] = cats[r.category] || { total: 0, ss: 0 };
  cats[r.category].total++;
  if (r.self_serve === "self-serve") cats[r.category].ss++;
});
Object.entries(cats).forEach(([k, v]) => console.log(`  ${k}: ${v.ss}/${v.total}`));

console.log("\nTOP BLOCKERS:");
count((r) => (r.main_blocker || "none").toLowerCase()).slice(0, 10).forEach(([k, v]) => console.log(`  ${v}× ${k}`));

console.log("\nLOW-CONFIDENCE APPS (hand-check these first):");
rows.filter((r) => r.confidence === "low").forEach((r) => console.log(`  [${r.id}] ${r.name} — ${r.notes || "no notes"}`));

const corrections = rows.filter((r) => (r.corrections || []).length);
if (corrections.length) {
  console.log(`\nVERIFICATION LOOP: ${corrections.length} apps corrected on second pass:`);
  corrections.forEach((r) => r.corrections.forEach((c) => console.log(`  [${r.id}] ${r.name}: ${c}`)));
}
