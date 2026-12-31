import { test, expect } from "@playwright/test";
import { screenFor } from "./targets";

// P00/P01 share these properties with the designs. The sign-in screen has
// no full-frame target. Add route comparisons as their phases ship.
for (const size of ["01-dashboard", "11-mobile-dashboard"] as const) {
  test.describe(size, () => {
    test.use(screenFor(size));
    test("app sign-in respects language, theme and available width", async ({ page }, info) => {
      await page.goto("/sign-in");
      await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
      for (const theme of ["light", "dark"] as const) {
        if (theme === "dark") {
          await page.getByRole("button", { name: "المظهر الداكن" }).click();
          await page.getByRole("button", { name: "English" }).click();
        }
        const html = page.locator("html");
        await expect(html).toHaveAttribute("data-theme", theme);
        await expect(page.locator("body")).toHaveCSS(
          "background-color", theme === "light" ? "rgb(246, 248, 251)" : "rgb(12, 21, 37)",
        );
        for (const lang of ["en", "ar"]) {
          if (lang === "ar") await page.getByRole("button", { name: "العربية" }).click();
          await expect(html).toHaveAttribute("lang", lang);
          await expect(page.getByRole("main")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
          if (size === "01-dashboard") {
            const rail = page.locator("aside");
            await expect(rail).toHaveCSS("background-color", "rgb(18, 36, 60)");
            expect((await rail.boundingBox())?.x).toBe(0);
          }
          await page.evaluate(() => document.fonts.ready);
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize()!.width);
          const path = info.outputPath(`sign-in-${lang}-${theme}.png`);
          await page.screenshot({ path, fullPage: true, animations: "disabled", caret: "hide" });
          await info.attach("Sign-in " + lang + " " + theme, { path, contentType: "image/png" });
        }
      }
    });
  });
}
