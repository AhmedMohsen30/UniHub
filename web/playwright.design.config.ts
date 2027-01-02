import { defineConfig } from "@playwright/test";
import app from "./playwright.config";

// Keep the offline artwork check independent of the API and test database.
const live = process.env.UNIHUB_DESIGN_APP === "1";
export default defineConfig({
  ...(live ? app : {}),
  webServer: live ? [
    ...(Array.isArray(app.webServer) ? app.webServer : [app.webServer!]),
    {
      command: "uv run --locked uvicorn api.main:app --host 127.0.0.1 --port 8003",
      cwd: "..",
      env: { UNIHUB_MODE: "test", UNIHUB_PROVIDER_MODE: "unavailable" },
      url: "http://127.0.0.1:8003/api/v1/health/db",
    },
    {
      command: "npm run dev -- --port 5176",
      env: { UNIHUB_API_ORIGIN: "http://127.0.0.1:8003" },
      url: "http://127.0.0.1:5176",
    },
  ] : undefined,
  testDir: "./tests/design",
  testMatch: live ? "**/*.visual.ts" : "**/*.reference.ts",
  outputDir: live ? "test-results/design-app" : "test-results/design-references",
  workers: 1,
  updateSnapshots: "none",
  snapshotPathTemplate: "../docs/design-references/{arg}{ext}",
  expect: {
    toHaveScreenshot: {
      animations: "disabled",
      caret: "hide",
      scale: "device",
      threshold: 0,
      maxDiffPixels: 0,
    },
  },
});
