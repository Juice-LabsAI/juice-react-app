/**
 * Copy the v2 homepage build into public/home/ and make its paths absolute.
 *
 * Usage: node scripts/sync-home.mjs "<path to juice-narrative-v2>/dist"
 *
 * v2 is a static page built elsewhere (juice-narrative-v2, `python3 build.py`
 * makes its dist/). Its paths are relative (assets/…, css/…, js/…); here it is
 * served from "/" with its files under /home/, so every such path gets a /home/
 * prefix. The Vite app's own /assets/ folder is why v2 can't sit at the root.
 * scripts/home-swap.mjs then moves home/index.html to / at build time.
 */
import { cpSync, rmSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const src = process.argv[2];
if (!src || !existsSync(join(src, "index.html"))) {
  console.error('Usage: node scripts/sync-home.mjs "<path to juice-narrative-v2>/dist"');
  process.exit(1);
}
const HOME = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "home");
rmSync(HOME, { recursive: true, force: true });
cpSync(src, HOME, { recursive: true });

const abs = (s) =>
  s
    .replace(/(?<![\w/.\-])assets\//g, "/home/assets/")
    .replace(/(?<![\w/.\-])(css\/site\.css|js\/site\.js)/g, "/home/$1")
    // share image: absolute URL on the live host
    .replace("https://juicelabs.ai/assets/brand/og-image.png", "https://juicelabs.ai/home/assets/brand/og-image.png");

for (const f of ["index.html", "js/site.js"]) {
  const p = join(HOME, f);
  writeFileSync(p, abs(readFileSync(p, "utf8")));
}
const left = readFileSync(join(HOME, "index.html"), "utf8").match(/["'( =](assets|css|js)\//g);
if (left) throw new Error("sync-home: relative paths left in index.html: " + left.join(" "));
console.log("sync-home: public/home/ updated from", src);
