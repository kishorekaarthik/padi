import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    // The browser only talks to this server, which passes API calls to FastAPI.
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
});
