import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:5174" },
  webServer: [
    {
      command:
        "uv run --locked uvicorn api.main:app --host 127.0.0.1 --port 8001",
      cwd: "..",
      env: { UNIHUB_MODE: "test", UNIHUB_PROVIDER_MODE:
        process.env.UNIHUB_DESIGN_APP === "1" ? "extractive" : "unavailable" },
      url: "http://127.0.0.1:8001/api/v1/health/db",
    },
    {
      command: "npm run dev -- --port 5174",
      env: { UNIHUB_API_ORIGIN: "http://127.0.0.1:8001" },
      url: "http://127.0.0.1:5174",
    },
  ],
});
