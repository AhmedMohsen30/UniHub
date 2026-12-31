import { defineConfig } from "vite";

export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: { "/api": process.env.UNIHUB_API_ORIGIN || "http://127.0.0.1:8000" },
  },
});
