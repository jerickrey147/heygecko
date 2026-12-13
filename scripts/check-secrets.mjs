// Fails if something that looks like a real API key is committed.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const skip = new Set(["node_modules", ".next", ".git", "public"]);
const pats = [/CG-[A-Za-z0-9]{20,}/, /AIza[0-9A-Za-z_-]{30,}/, /\d{8,10}:[A-Za-z0-9_-]{35}/, /discord(app)?\.com\/api\/webhooks\/\d+\/[\w-]+/];
let bad = 0;
(function walk(d) {
  for (const f of readdirSync(d)) {
    if (skip.has(f) || f === ".env.local") continue;
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx|mjs|js|json|md|css|example)$/.test(f) || f === ".env.example") {
      const t = readFileSync(p, "utf8");
      for (const r of pats) if (r.test(t)) { console.error("possible secret in", p); bad++; }
    }
  }
})(".");
if (bad) process.exit(1);
console.log("check:secrets ok");
