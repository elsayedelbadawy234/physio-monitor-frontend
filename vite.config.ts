import { defineConfig } from "vite";
import type { Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";

/**
 * Serves the MediaPipe WebAssembly runtime from node_modules at /mediapipe-wasm
 * (dev) and copies it into dist (build), so pose and face detection work with
 * no internet connection and nothing extra to install.
 */
function mediapipeWasm(): Plugin {
  const dir = path.resolve("node_modules/@mediapipe/tasks-vision/wasm");
  const MIME: Record<string, string> = { ".js": "text/javascript", ".wasm": "application/wasm" };
  return {
    name: "mediapipe-wasm",
    configureServer(server) {
      server.middlewares.use("/mediapipe-wasm", (req, res, next) => {
        const name = path.basename((req.url ?? "").split("?")[0]);
        const file = path.join(dir, name);
        if (!name || !fs.existsSync(file)) return next();
        res.setHeader("Content-Type", MIME[path.extname(file)] ?? "application/octet-stream");
        fs.createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      if (!fs.existsSync(dir)) return;
      const out = path.resolve("dist/mediapipe-wasm");
      fs.mkdirSync(out, { recursive: true });
      for (const f of fs.readdirSync(dir)) if (/\.(js|wasm)$/.test(f)) fs.copyFileSync(path.join(dir, f), path.join(out, f));
    },
  };
}

export default defineConfig({
  // GitHub Pages serves the app from /<repo>/, so the base is set at build time.
  // VITE_BASE=/ for a root host, or /physio-monitor-app/ for a project page.
  base: process.env.VITE_BASE || "/",
  plugins: [react(), tailwindcss(), mediapipeWasm()],
  server: {
    port: 5173,
    open: false,
  },
});
