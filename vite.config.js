import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const host = process.env.TAURI_DEV_HOST;

const EXCALIDRAW_DIST = path.resolve(
  "node_modules/@excalidraw/excalidraw/dist/prod",
);
const ASSET_BASE = "/excalidraw-assets/";

// Excalidraw lazy-loads its fonts at runtime and falls back to https://esm.sh
// when `window.EXCALIDRAW_ASSET_PATH` is unset. A desktop app must not depend on
// the network for that, so serve the bundled fonts from the app itself.
function excalidrawAssets() {
  return {
    name: "excalidraw-assets",
    configureServer(server) {
      server.middlewares.use(ASSET_BASE, (req, res, next) => {
        const rel = decodeURIComponent((req.url || "").split("?")[0]);
        const file = path.join(EXCALIDRAW_DIST, rel);
        if (!file.startsWith(EXCALIDRAW_DIST) || !fs.existsSync(file)) {
          return next();
        }
        if (file.endsWith(".woff2")) {
          res.setHeader("Content-Type", "font/woff2");
        }
        fs.createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      fs.cpSync(
        path.join(EXCALIDRAW_DIST, "fonts"),
        path.resolve("dist", ASSET_BASE.slice(1), "fonts"),
        { recursive: true },
      );
    },
  };
}

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [react(), excalidrawAssets()],

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || "127.0.0.1",
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
