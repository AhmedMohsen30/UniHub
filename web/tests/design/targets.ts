import { expect, test, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";

export const root = new URL("../../../docs/design-references/", import.meta.url);
const desktop = { viewport: { width: 1480, height: 960 }, deviceScaleFactor: 1.5 };
const mobile = { viewport: { width: 412, height: 908 }, deviceScaleFactor: 3 };

export const targets = {
  "01-dashboard": { ...desktop, lang: "ar", theme: "light" },
  "02-grades": { ...desktop, lang: "ar", theme: "light" },
  "03-reader": { ...desktop, lang: "ar", theme: "dark" },
  "04-planner": { ...desktop, lang: "ar", theme: "light" },
  "05-practice": { ...desktop, lang: "ar", theme: "dark" },
  "06-concept-map": { ...desktop, lang: "en", theme: "dark" },
  "07-community": { ...desktop, lang: "ar", theme: "light" },
  "08-career": { ...desktop, lang: "en", theme: "light" },
  "09-admin": { ...desktop, lang: "en", theme: "light" },
  "10-insights": { ...desktop, lang: "ar", theme: "light" },
  "11-mobile-dashboard": { ...mobile, lang: "ar", theme: "light" },
  "12-mobile-note": { ...mobile, lang: "ar", theme: "dark" },
} as const;

export type Target = keyof typeof targets;

export function screenFor(name: Target) {
  const { viewport, deviceScaleFactor } = targets[name];
  return { viewport, deviceScaleFactor };
}

// Call only after the real test has reached the pictured state.
export async function expectDesign(page: Page, name: Target) {
  const info = test.info();
  expect(info.config.updateSnapshots, "The original artwork is read-only").toBe("none");
  expect(info.project.ignoreSnapshots).toBe(false);
  if (info.file.endsWith(".visual.ts")) {
    expect(new URL(page.url()).origin).toBe(info.project.use.baseURL);
  }
  const png = name + ".png";
  expect(info.snapshotPath(png, { kind: "screenshot" })).toBe(fileURLToPath(new URL(png, root)));
  const target = targets[name];
  expect(page.viewportSize()).toEqual(target.viewport);
  expect(await page.evaluate(() => devicePixelRatio)).toBe(target.deviceScaleFactor);
  await expect(page.locator("html")).toHaveAttribute("lang", target.lang);
  await expect(page.locator("html")).toHaveAttribute("data-theme", target.theme);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(target.viewport.width);
  await expect(page).toHaveScreenshot(png, { fullPage: true });
}
