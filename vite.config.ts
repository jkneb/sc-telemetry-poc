import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const backend = `http://localhost:${process.env.PORT ?? 8889}`;

// Front end lives in web/, built to web/dist, which the Express server serves
export default defineConfig({
  root: "web",
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  server: {
    // `npm run dev:web` with hot reload: forward data requests to the Node server
    // (the /lobby/<code> page itself is served by Vite)
    proxy: {
      "^/lobby/[^/]+/(events|snapshot|api)": backend,
      "/api": backend,
    },
  },
});
