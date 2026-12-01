import { defineConfig } from "vite";

// base "./" keeps every path relative, so the same build works on GitHub Pages
// (https://<user>.github.io/protrack/) and on Firebase Hosting.
export default defineConfig({
  base: "./",
  build: { outDir: "dist", chunkSizeWarningLimit: 1200 },
});
