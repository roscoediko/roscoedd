import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In development the web app runs on Vite (5173) and talks to the server on 3000.
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: { "/api": "http://localhost:3000", "/ws": { target: "ws://localhost:3000", ws: true } },
  },
});
