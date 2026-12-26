import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { saveClips } from "./dev/saveClips.ts";

export default defineConfig({
  plugins: [react(), saveClips()],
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
