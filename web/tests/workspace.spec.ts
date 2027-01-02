import { expect, test, type Page } from "@playwright/test";
import { loadEnvFile } from "node:process";

loadEnvFile("../.env.test");
async function login(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.UNIHUB_SEED_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

test("student and admin reach distinct homes and sign out", async ({
  page,
}) => {
  for (const [email, home, heading] of [
    ["salma@unihub.example", "/dashboard", "Welcome, سلمى Hassan"],
    ["admin@unihub.example", "/admin", "Administration"],
  ]) {
    await login(page, email);
    await expect(page).toHaveURL(new RegExp(home + "$"));
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/sign-in$/);
    await page.goto(home);
    await expect(page.getByLabel("Email")).toBeVisible();
  }
});

test("keyboard navigation and independent preferences on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await expect(page.getByRole("heading")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await login(page, "salma@unihub.example");
  const rail = page.locator("aside");
  await expect(page.locator(".dashboard-greeting bdi")).toHaveText("سلمى Hassan");
  const before = await rail.boundingBox();
  await page.getByRole("button", { name: "Dark theme" }).click();
  await page.getByRole("button", { name: "العربية" }).click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "أهلًا، سلمى Hassan" }),
  ).toBeVisible();
  await expect(page.locator("main")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await rail.boundingBox()).toEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  const menu = page.getByRole("button", { name: "افتح قائمة التنقل" });
  await menu.click();
  await page.getByRole("button", { name: "طي القائمة" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "توسيع القائمة" }),
  ).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await page.getByRole("button", { name: "English" }).click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Welcome, سلمى Hassan" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/sign-in$/);
  await login(page, "omar@unihub.example");
  await expect(page.locator(".dashboard-greeting bdi")).toHaveText("Omar Ali");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("invalid password stays on the sign-in form", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("omar@unihub.example");
  await page.getByLabel("Password").fill("invalid");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Email or password is incorrect.",
  );
});
