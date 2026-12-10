/**
 * Post-build step: serve the v2 homepage (static HTML in public/home/) at "/".
 *
 * Vite builds the React app's shell as dist/index.html, and the host serves a real
 * file before any rewrite, so "/" would always get the React app. This moves the
 * shell to dist/app.html (vercel.json's catch-all rewrite now points there, so every
 * React route keeps working) and puts the v2 page in its place as dist/index.html.
 * v2's own files stay under /home/ (its paths are absolute, /home/...).
 *
 * Runs after prerender-meta.mjs, which still uses the React shell as its template.
 * To bring the React homepage back: drop this step from `npm run build` and point
 * the catch-all rewrite at /index.html again.
 */
import { renameSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const DIST = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const home = join(DIST, "home", "index.html");
if (!existsSync(home)) throw new Error("home-swap: dist/home/index.html is missing (public/home/ not copied?)");

renameSync(join(DIST, "index.html"), join(DIST, "app.html"));
renameSync(home, join(DIST, "index.html"));
console.log("home-swap: React shell -> dist/app.html, v2 homepage -> dist/index.html");
