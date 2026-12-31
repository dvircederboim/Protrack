import { defineConfig } from "vite";

// base "./" keeps every path relative, so the same build works on GitHub Pages
// (https://<user>.github.io/protrack/) and on Firebase Hosting.
// The preview picture of the coach invite (h/) needs a full address. On the app's own domain, set SITE_URL in the host's build settings.
const SITE = process.env.SITE_URL || "https://dvircederboim.github.io/Protrack/";

export default defineConfig({
  base: "./",
  build: { outDir: "dist", chunkSizeWarningLimit: 1200, rollupOptions: { input: { main: "index.html", h: "h/index.html" } } },
  plugins: [{ name: "site", transformIndexHtml: (html) => html.replaceAll("%SITE%", SITE) }],
});
