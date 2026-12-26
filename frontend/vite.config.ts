import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { saveClips } from "./dev/saveClips.ts";

/** A stylesheet in the head would keep the screen blank, so it goes below the opening picture. */
const pictureFirst: Plugin = {
  name: "picture-first",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler(html, { path }) {
      if (path !== "/index.html") return html;
      const styles = html.match(/\s*<link rel="stylesheet"[^>]*>/g) ?? [];
      return styles.reduce((page, link) => page.replace(link, ""), html).replace("</body>", `${styles.join("")}\n  </body>`);
    },
  },
};

export default defineConfig({
  plugins: [react(), saveClips(), pictureFirst],
  // Two pages: Padi herself, and /about/ in English for visitors.
  build: { rolldownOptions: { input: ["index.html", "about/index.html"] } },
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    // The browser only talks to this server, which passes API calls to FastAPI.
    proxy: { "/api": process.env.PADI_BACKEND ?? "http://127.0.0.1:8000" },
    // Wait until a changed file is fully written. Without this, the server
    // sometimes read a half-saved file and showed a blank page.
    watch: { awaitWriteFinish: { stabilityThreshold: 200, pollInterval: 50 } },
  },
});
