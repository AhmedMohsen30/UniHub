import { expect, test } from "@playwright/test";
import { transcript } from "../gpa-support";
import { appearance, capture } from "./reader-support";
import { screenFor } from "./targets";

for (const size of ["desktop", "mobile", "narrow"]) {
  test.describe("P08 " + size, () => {
    test.use(size === "desktop" ? screenFor("10-insights") :
      size === "mobile" ? screenFor("11-mobile-dashboard") :
        { viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 });

    test("history, scenarios and opening balances", async ({ page }, info) => {
      test.setTimeout(120000);
      await transcript(page);
      await page.clock.setFixedTime(new Date("2027-05-09T12:00:00"));
      const metric = page.locator(".gpa-current");
      await expect(metric).toHaveCSS("border-radius", "18px");
      if (size === "desktop") {
        await expect(metric).toHaveCSS("padding", "24px");
        await expect(metric.locator(".gpa-metric strong")).toHaveCSS("font-size", "44px");
        await expect(page.locator(".rail")).toHaveCSS("width", "224px");
      }
      await page.getByLabel("New credits").fill("5");
      await page.getByText("Preview scenario").click();
      await expect(page.locator(".gpa-preview")).toContainText("3.80");
      await page.locator(".gpa-row").first().locator("summary").click();
      for (const [ar, dark] of [[true,false], [false,false], [true,true], [false,true]]) {
        await appearance(page, ar, dark);
        if (ar && size === "desktop") {
          expect((await metric.boundingBox())?.x).toBe(262);
        }
        await expect(metric.locator("progress")).toHaveCSS("height", "7px");
        await expect(page.locator(".gpa-row").first().getByText("3 × 4")).toHaveCSS("direction", "ltr");
        await capture(page, info, "history-" + (ar ? "ar" : "en") + (dark ? "-dark" : "-light"));
      }
      for (const balance of ["missing", "estimated"] as const) {
        await transcript(page, balance);
        await page.goto("/dashboard");
        const widget = page.locator('[data-widget="gpa"]');
        await expect(widget).toContainText(balance === "missing" ? "no GPA or points" : "Estimate from entry GPA");
        await capture(page, info, balance + "-en-light");
        await appearance(page, true, true);
        await expect(widget).toContainText(balance === "missing" ? "من غير معدل" : "تقدير من معدل البداية");
        await capture(page, info, balance + "-ar-dark");
      }
    });
  });
}
