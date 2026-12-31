import { expect, test } from "@playwright/test";
import { expectDesign, root, screenFor, targets, type Target } from "./targets";

for (const name of Object.keys(targets) as Target[]) {
  test.describe(name, () => {
    test.use(screenFor(name));
    test("offline artwork matches original PNG", async ({ page }) => {
      const missing: string[] = [];
      page.on("requestfailed", request => missing.push(request.url()));
      await page.route(/^https?:/, route => route.abort());
      // Give Chromium a frame at the emulated scale on about:blank before its
      // first artwork paint. A cold renderer can rasterize SVG edges differently.
      await page.evaluate(() => new Promise<void>(resolve => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }));
      await page.goto(new URL("source/" + name + ".html", root).href);
      await expectDesign(page, name);
      expect(missing).toEqual([]);
    });
  });
}
