import { defineConfig } from "@playwright/test";
import app from "./playwright.config";

// Keep the offline artwork check independent of the API and test database.
const live = process.env.UNIHUB_DESIGN_APP === "1";
export default defineConfig({
  ...(live ? app : {}),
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
