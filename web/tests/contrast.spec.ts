import { expect, test } from "@playwright/test";

test("landing and account forms have readable text in both themes", async ({ page }) => {
  for (const url of ["/", "/register", "/sign-in"]) {
    await page.goto(url);
    await expect(page.getByRole("heading")).toBeVisible();
    for (const theme of ["light", "dark"]) {
      if (await page.locator("html").getAttribute("data-theme") !== theme) {
        await page.getByRole("button", { name: theme === "light" ? "Light theme" : "Dark theme" }).click();
      }
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      const failures = await page.locator("a, button, span, strong, h1, p, label, small, input").evaluateAll(nodes => {
        function luminance(rgb: string) {
          const [r,g,b] = rgb.match(/[\d.]+/g)!.map(Number).map(value => {
            const v = value / 255;
            return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126*r + 0.7152*g + 0.0722*b;
        }
        return nodes.filter(node => node.getClientRects().length > 0).flatMap(node => {
          let ancestor: Element | null = node;
          while (ancestor && getComputedStyle(ancestor).backgroundColor === "rgba(0, 0, 0, 0)") {
            ancestor = ancestor.parentElement;
          }
          if (!ancestor) return ["missing background"];
          const foreground = luminance(getComputedStyle(node).color);
          const background = luminance(getComputedStyle(ancestor).backgroundColor);
          const ratio = (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
          return ratio < 4.5 ? [node.tagName + " " + node.textContent] : [];
        });
      });
      expect(failures).toEqual([]);
    }
  }
});
