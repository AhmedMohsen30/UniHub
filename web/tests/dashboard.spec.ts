import { expect, test } from "@playwright/test";
import { registerReader } from "./library-support";

test("dashboard order, hidden widgets and defaults persist per student", async ({ page, browser }, info) => {
  const second = await browser.newPage({ baseURL: info.project.use.baseURL });
  try {
    await registerReader(page);
    await page.goto("/dashboard");
    const customize = page.getByRole("button", { name: "Customize dashboard" });
    const widgets = page.locator("[data-widget]");
    const order = () => widgets.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-widget")));
    const defaults = ["current-term", "course-target", "latest-resource", "saved-notes", "gpa"];
    await expect(widgets).toHaveCount(5);
    expect(await order()).toEqual(defaults);

    await customize.click();
    await page.getByRole("checkbox", { name: "Latest approved resource" }).uncheck();
    const move = page.getByRole("button", { name: "Move up · Saved notes" });
    await move.focus();
    await page.keyboard.press("Enter");
    await expect(move).toBeFocused();
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "Save layout" }).click();
    await expect(page.getByRole("status")).toHaveText("Layout saved");
    await expect(customize).toBeFocused();
    await page.reload();
    await expect(widgets).toHaveCount(4);
    expect(await order()).toEqual(["current-term", "saved-notes", "course-target", "gpa"]);

    await registerReader(second);
    await second.goto("/dashboard");
    const secondWidgets = second.locator("[data-widget]");
    await expect(secondWidgets).toHaveCount(5);
    expect(await secondWidgets.evaluateAll(nodes => nodes.map(node => node.getAttribute("data-widget")))).toEqual(defaults);
    await expect(second.getByText("No private notes here yet.")).toBeVisible();
    await expect(second.getByText("No course target saved.")).toBeVisible();

    await customize.click();
    await page.getByRole("checkbox", { name: "Latest approved resource" }).check();
    await page.getByRole("button", { name: "Save layout" }).click();
    await expect(widgets).toHaveCount(5);
    expect(await order()).toEqual(["current-term", "saved-notes", "course-target", "latest-resource", "gpa"]);
    await customize.click();
    await page.getByRole("button", { name: "Restore defaults" }).click();
    await page.getByRole("button", { name: "Save layout" }).click();
    await expect(page.getByRole("status")).toHaveText("Layout saved");
    await page.reload();
    await expect(widgets).toHaveCount(5);
    expect(await order()).toEqual(defaults);
  } finally {
    await second.close();
  }
});
