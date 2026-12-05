// GitHub Pages has no rewrite rule, so a deep link such as /app/live-monitor
// returns its 404 page. Serving the app shell as 404.html lets the router take
// over instead.
import { copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dist = join(process.cwd(), "dist");
const index = join(dist, "index.html");
if (!existsSync(index)) {
  console.error("dist/index.html is missing: run vite build first");
  process.exit(1);
}
copyFileSync(index, join(dist, "404.html"));
console.log("postbuild: dist/404.html written");
