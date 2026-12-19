import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { createApi } from "./api.mjs";
export default defineConfig({
  root: "web",
  plugins: [
    react(),
    tailwind(),
    {
      name: "expim-api",
      configureServer(server) {
        const api = createApi();
        server.middlewares.use((req, res, next) =>
          req.url.startsWith("/api/") ? api.handle(req, res) : next(),
        );
      },
    },
  ],
  server: { host: "127.0.0.1", port: 5173 },
  build: { outDir: "../dist", emptyOutDir: true },
});
