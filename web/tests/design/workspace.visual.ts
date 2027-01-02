import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { loadEnvFile } from "node:process";
import { randomUUID } from "node:crypto";
import { screenFor } from "./targets";

loadEnvFile("../.env.test");
test.use({ actionTimeout: 15_000 });

const themeColors = {
  light: { canvas: "rgb(246, 248, 251)", surface: "rgb(255, 255, 255)", line: "rgb(223, 230, 238)", ink: "rgb(18, 36, 60)", action: "rgb(0, 109, 102)" },
  dark: { canvas: "rgb(12, 21, 37)", surface: "rgb(20, 34, 55)", line: "rgb(41, 61, 84)", ink: "rgb(240, 245, 250)", action: "rgb(96, 227, 206)" },
};
const appearances = [
  { lang: "en", theme: "light" },
  { lang: "ar", theme: "light" },
  { lang: "ar", theme: "dark" },
  { lang: "en", theme: "dark" },
] as const;
type Appearance = (typeof appearances)[number];

async function applyAppearance(page: Page, { lang, theme }: Appearance) {
  const html = page.locator("html");
  if (await html.getAttribute("lang") !== lang) {
    await page.getByRole("button", { name: lang === "en" ? "English" : "العربية", exact: true }).click();
  }
  if (await html.getAttribute("data-theme") !== theme) {
    const label = theme === "dark" ? ["Dark theme", "المظهر الداكن"] : ["Light theme", "المظهر الفاتح"];
    await page.getByRole("button", { name: label[lang === "ar" ? 1 : 0], exact: true }).click();
  }
}

async function capture(page: Page, info: TestInfo, name: string) {
  expect(new URL(page.url()).origin).toBe(info.project.use.baseURL);
  await page.mouse.move(0, 0);
  const path = info.outputPath(`${name}.png`);
  await page.screenshot({ path, fullPage: true, animations: "disabled", caret: "hide" });
  await info.attach(name, { path, contentType: "image/png" });
}

async function checkShell(page: Page, { lang, theme }: Appearance) {
  const { width, height } = page.viewportSize()!;
  const mobile = width < 761;
  const colors = themeColors[theme];
  const html = page.locator("html");
  const main = page.getByRole("main");
  const banner = page.getByRole("banner");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(html).toHaveAttribute("lang", lang);
  await expect(html).toHaveAttribute("data-theme", theme);
  await expect(main).toHaveCSS("direction", lang === "ar" ? "rtl" : "ltr");
  await expect(page.locator("body")).toHaveCSS("background-color", colors.canvas);
  await expect(page.locator("body")).toHaveCSS("font-size", lang === "ar" ? "16px" : "15px");
  await expect(page.locator("body")).toHaveCSS("font-family", /Manrope, "IBM Plex Sans Arabic", Arial/);
  const heading = main.getByRole("heading", { level: 1 });
  const heroHeading = ["/", "/dashboard"].includes(new URL(page.url()).pathname);
  await expect(heading).toHaveCSS("font-weight", "700");
  await expect(heading).toHaveCSS("font-size", heroHeading ? (mobile ? "25px" : "36px") : (mobile ? "26px" : "32px"));
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    const samples = await Promise.all([
      document.fonts.load('500 15px Manrope', 'UniHub'),
      document.fonts.load('700 16px "IBM Plex Sans Arabic"', 'الجامعة'),
    ]);
    return samples.map(faces => faces.map(face => face.status));
  });
  expect(fonts).toEqual([["loaded"], ["loaded"]]);
  expect(await banner.boundingBox()).toMatchObject({ x: mobile ? 0 : 224, y: 0, height: mobile ? 69 : 72 });
  await expect(banner).toHaveCSS("background-color", mobile ? themeColors.light.ink : colors.surface);
  await expect(banner).toHaveCSS("padding-left", mobile ? "18px" : "38px");
  await expect(main).toHaveCSS("padding-top", mobile ? "17px" : "28px");
  await expect(main).toHaveCSS("padding-left", mobile ? "17px" : "38px");

  if (mobile) {
    await expect(page.locator("aside")).toBeHidden();
    expect((await banner.locator(".mark").boundingBox())?.width).toBe(37);
  } else {
    const rail = page.locator("aside");
    expect(await rail.boundingBox()).toEqual({ x: 0, y: 0, width: 224, height });
    await expect(rail).toHaveCSS("background-color", themeColors.light.ink);
    await expect(rail.locator(".rail-brand")).toHaveCSS("min-height", "80px");
    const current = rail.locator('[aria-current="page"]');
    if (await current.count()) {
      await expect(current).toHaveCSS("min-height", "46px");
      await expect(current).toHaveCSS("background-color", "rgb(32, 71, 79)");
      await expect(current).toHaveCSS("box-shadow", "rgb(96, 227, 206) 3px 0px 0px 0px inset");
    }
  }

  const cards = main.locator(".card");
  for (const card of await cards.all()) {
    await expect(card).toHaveCSS("background-color", colors.surface);
    await expect(card).toHaveCSS("border-top-color", colors.line);
    await expect(card).toHaveCSS("border-radius", "18px");
  }
  const clipped = await page.evaluate(() => {
    const elements = document.querySelectorAll<HTMLElement>("header, aside, main, .card, .fields, .band, .account, .button");
    return Array.from(elements).filter(element => {
      const bounds = element.getBoundingClientRect();
      return bounds.width > 0 && (bounds.left < -1 || bounds.right > innerWidth + 1 || element.scrollWidth > element.clientWidth + 2);
    }).map(element => `${element.tagName} ${element.className}`);
  });
  expect(clipped).toEqual([]);
  expect(await html.evaluate(node => node.scrollWidth)).toBe(width);
}

async function captureAppearances(page: Page, info: TestInfo, name: string) {
  for (const appearance of appearances) {
    await applyAppearance(page, appearance);
    await checkShell(page, appearance);
    await capture(page, info, `${name}-${appearance.lang}-${appearance.theme}`);
  }
  await applyAppearance(page, appearances[0]);
}

const presentRequests = new Set([
  "GET /me", "POST /register", "POST /sessions", "DELETE /sessions", "GET /dashboard", "GET /admin", "GET /me/dashboard",
  "GET /catalog", "GET /courses", "GET /me/academics", "PATCH /me", "GET /me/terms", "GET /me/enrollments", "POST /me/enrollments",
]);

function observeRequests(page: Page, info: TestInfo) {
  const unexpected: string[] = [];
  page.on("request", request => {
    const { origin, pathname } = new URL(request.url());
    const prefix = "/api/v1";
    const call = `${request.method()} ${pathname.slice(prefix.length)}`;
    if (origin !== info.project.use.baseURL || (pathname.startsWith(prefix) && !presentRequests.has(call))) {
      unexpected.push(`${request.method()} ${origin}${pathname}`);
    }
  });
  return unexpected;
}

async function expectFocusRing(control: Locator) {
  await expect(control).toBeFocused();
  await expect(control).toHaveCSS("outline-style", "solid");
  await expect(control).toHaveCSS("outline-width", "2px");
}

async function checkAcademicControls(field: Locator, action: Locator, theme: Appearance["theme"], mobile: boolean) {
  const panel = field.locator("xpath=ancestor::*[contains(concat(' ',normalize-space(@class),' '),' card ')][1]");
  await expect(panel).toHaveCSS("padding", mobile ? "16px" : "24px");
  await expect(field).toHaveCSS("height", "44px");
  await expect(field).toHaveCSS("border-radius", "10px");
  await expect(field).toHaveCSS("background-color", themeColors[theme].surface);
  await expect(action).toHaveCSS("min-height", "44px");
  await expect(action).toHaveCSS("border-radius", "10px");
  await expect(action).toHaveCSS("background-color", themeColors[theme].action);
}

for (const target of ["01-dashboard", "11-mobile-dashboard"] as const) {
  const mobile = target === "11-mobile-dashboard";
  test.describe(target, () => {
    test.use(screenFor(target));
    test.describe.configure({ timeout: 120_000 });

    test("public entry and account forms use the shared identity", async ({ page }, info) => {
      const unexpected = observeRequests(page, info);
      await page.goto("/");
      await expect(page.getByRole("heading", { name: "Your university workspace" })).toBeVisible();
      const campus = page.locator(".campus-art");
      await expect(campus).toHaveAttribute("alt", "");
      await expect.poll(() => campus.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
      await captureAppearances(page, info, "landing");

      await page.getByRole("link", { name: "Create student account" }).click();
      await expect(page.getByLabel("Display name", { exact: true })).toBeVisible();
      await expect(page.getByLabel("Password", { exact: true })).toHaveAccessibleDescription("At least 10 characters");
      await captureAppearances(page, info, "registration");

      const displayName = page.getByLabel("Display name", { exact: true });
      await displayName.focus();
      await page.keyboard.press("Tab");
      await expectFocusRing(page.getByLabel("Email", { exact: true }));
      await page.keyboard.press("Tab");
      await expectFocusRing(page.getByLabel("Password", { exact: true }));
      await page.keyboard.press("Tab");
      await expectFocusRing(page.getByRole("button", { name: "Create student account" }));
      await page.getByRole("link", { name: "Sign in", exact: true }).click();
      await page.getByLabel("Email", { exact: true }).fill("p15-missing@demo.example");
      await page.getByLabel("Password", { exact: true }).fill("incorrect-password");
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      const error = page.getByRole("alert");
      await expect(error).toHaveText("Email or password is incorrect.");
      await applyAppearance(page, appearances[2]);
      await expect(error).toHaveText("البريد أو كلمة السر غلط.");
      await expect(error).toHaveCSS("color", "rgb(252, 214, 140)");
      await checkShell(page, appearances[2]);
      await capture(page, info, "sign-in-error-ar-dark");
      expect(unexpected).toEqual([]);
    });

    test("student setup, course selection and history keep their real controls", async ({ page }, info) => {
      const unexpected = observeRequests(page, info);
      await page.goto("/register");
      const displayName = "طالبة Alexandria " + "LongMixedName".repeat(4);
      await page.getByLabel("Display name").fill(displayName);
      await page.getByLabel("Email").fill(`p15-${randomUUID()}@demo.example`);
      await page.getByLabel("Password").fill("disposable-visual-test");
      await page.getByRole("button", { name: "Create student account" }).click();
      await expect(page.getByRole("link", { name: "Set up profile" })).toBeVisible({ timeout: 25_000 });
      await expect(page.locator(".dashboard-greeting bdi")).toHaveText(displayName);
      await captureAppearances(page, info, "student-empty");
      await page.getByRole("link", { name: "Set up profile" }).click();
      const university = page.getByLabel("University", { exact: true });
      await university.selectOption({ label: "Other" });
      await page.getByLabel("Department").fill("Mixed قسم Test");
      await page.getByLabel("Academic year starts in").fill("2030");
      await page.getByRole("combobox", { name: "Term", exact: true }).selectOption("summer");
      await page.getByLabel("Pass %").fill("57");
      for (const appearance of appearances) {
        await applyAppearance(page, appearance);
        await checkShell(page, appearance);
        await checkAcademicControls(page.locator('input[name="pass_percent"]'), page.locator("form .button-primary"), appearance.theme, mobile);
        await expect(page.locator('input[name="pass_percent"]')).toHaveCSS("direction", "ltr");
        await expect(page.locator('input[name="pass_percent"]')).toHaveValue("57");
        await capture(page, info, `onboarding-other-${appearance.lang}-${appearance.theme}`);
      }
      const goal = page.locator('input[name="target_gpa"]');
      const save = page.getByRole("button", { name: "Save and choose courses" });
      await goal.fill("5");
      await save.click();
      await expect(page.getByRole("alert")).toContainText("Target GPA exceeds the scale.");
      await expect(page).toHaveURL(/onboarding$/);
      await page.evaluate(() => window.scrollTo(0, 0));
      await capture(page, info, "onboarding-validation-en-dark");
      await goal.fill("3.5");
      await save.click();
      await expect(page.getByRole("heading", { name: /Summer 2030/ })).toBeVisible({ timeout: 25_000 });
      const search = page.getByRole("searchbox");
      await search.fill("missing-p15-course");
      await expect(page.getByText("No courses found.")).toBeVisible();
      await capture(page, info, "catalog-empty-search-en-dark");
      await search.fill("CS301");
      await page.getByRole("button", { name: "Choose" }).click();
      const selection = page.locator("form.editor");
      await selection.getByLabel("Study mode").selectOption("self_study");
      await expect(selection.locator('bdi[dir="ltr"]').filter({ hasText: /^0$/ })).toBeVisible();
      await selection.getByLabel("Requirement").selectOption("elective");
      for (const appearance of appearances) {
        await applyAppearance(page, appearance);
        await checkShell(page, appearance);
        await checkAcademicControls(selection.locator("select").first(), selection.locator(".button-primary"), appearance.theme, mobile);
        await expect(selection.getByText("CS301", { exact: true })).toHaveCSS("direction", "ltr");
        await capture(page, info, `enrollment-${appearance.lang}-${appearance.theme}`);
      }
      await page.getByRole("button", { name: "Enroll" }).click();
      await expect(page.getByText(/Self-study · Elective · 0.00 credits/)).toBeVisible();
      await expect(page.getByText("Enrolled", { exact: true })).toHaveCSS("font-size", "13px");
      await expect(page.getByRole("button", { name: "Add course" })).toHaveCount(0);
      await page.getByRole("link", { name: "Edit profile or start term" }).click();
      await page.getByLabel("University").selectOption({ index: 0 });
      await expect(page.getByLabel("Prior credits")).toHaveAttribute("readonly", "");
      await page.getByLabel("Academic year starts in").fill("2031");
      await page.getByRole("combobox", { name: "Term", exact: true }).selectOption("fall");
      await page.getByRole("button", { name: "Save and choose courses" }).click();
      await page.getByText("Other terms").click();
      await expect(page.getByText("57%", { exact: true })).toHaveCSS("direction", "ltr");
      await expect(page.getByText(/Self-study · Elective · 0.00 credits/)).toBeVisible();
      await applyAppearance(page, appearances[2]);
      await page.reload();
      await expect(page.getByText("الترم الحالي")).toBeVisible({ timeout: 25_000 });
      await page.getByText("باقي الترمات").click();
      await checkShell(page, appearances[2]);
      await capture(page, info, "student-term-history-ar-dark");
      expect(unexpected).toEqual([]);
    });

    test("admin catalog and editor use the same surfaces", async ({ page }, info) => {
      const unexpected = observeRequests(page, info);
      await page.goto("/sign-in");
      await page.getByLabel("Email").fill("admin@unihub.example");
      await page.getByLabel("Password").fill(process.env.UNIHUB_SEED_PASSWORD!);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      const addCourse = page.getByRole("button", { name: "Add course" });
      await expect(addCourse).toBeEnabled({ timeout: 25_000 });
      await page.getByRole("searchbox").fill("CS301");
      await expect(page.getByText("CS301", { exact: true })).toBeVisible();
      await captureAppearances(page, info, "admin-catalog");
      if (!mobile) {
        const collapse = page.getByRole("button", { name: "Collapse navigation" });
        await collapse.focus();
        await page.keyboard.press("Enter");
        const expand = page.getByRole("button", { name: "Expand navigation" });
        await expectFocusRing(expand);
        await expect(expand).toHaveAttribute("aria-expanded", "false");
        expect(await page.locator("aside").boundingBox()).toMatchObject({ x: 0, width: 72 });
        await page.keyboard.press("Enter");
        await expectFocusRing(collapse);
      }
      await addCourse.click();
      const editor = page.locator("form.editor");
      await editor.getByLabel("Course code").fill("CS-402 / LAB");
      await editor.getByLabel("Course title").fill("نظم تشغيل Advanced Operating Systems");
      for (const appearance of appearances) {
        await applyAppearance(page, appearance);
        await checkShell(page, appearance);
        await checkAcademicControls(editor.locator('input[name="credits"]'), editor.locator(".button-primary"), appearance.theme, mobile);
        await expect(editor.locator('input[name="code"]')).toHaveCSS("direction", "ltr");
        await capture(page, info, `admin-editor-${appearance.lang}-${appearance.theme}`);
      }
      await editor.getByRole("button", { name: "Cancel" }).click();
      await expect(editor).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Set up profile" })).toHaveCount(0);
      expect(unexpected).toEqual([]);
    });
  });
}

test.describe("T11 at 360 × 740", () => {
  test.use({ viewport: { width: 360, height: 740 } });
  test("Arabic dark drawer opens left and restores keyboard focus", async ({ page }, info) => {
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill("salma@unihub.example");
    await page.getByLabel("Password").fill(process.env.UNIHUB_SEED_PASSWORD!);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("heading", { name: /^Welcome,/ })).toBeVisible();
    await applyAppearance(page, appearances[2]);
    await page.reload();
    await expect(page.getByRole("heading", { name: /^أهلًا،/ })).toBeVisible();
    await checkShell(page, appearances[2]);
    const opener = page.getByRole("button", { name: "افتح قائمة التنقل" });
    await opener.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "قائمة التنقل" });
    const close = dialog.getByRole("button", { name: "اقفل قائمة التنقل" });
    const rail = dialog.locator("aside");
    expect(await rail.boundingBox()).toMatchObject({ x: 0, y: 0, width: 224 });
    await expect(rail).toHaveCSS("background-color", themeColors.light.ink);
    await expectFocusRing(close);
    await page.keyboard.press("Tab");
    const collapse = dialog.getByRole("button", { name: "طي القائمة" });
    await expectFocusRing(collapse);
    await page.keyboard.press("Enter");
    await expect(dialog.getByRole("button", { name: "توسيع القائمة" })).toHaveAttribute("aria-expanded", "false");
    expect(await rail.boundingBox()).toMatchObject({ x: 0, width: 72 });
    await page.keyboard.press("Enter");
    await capture(page, info, "student-drawer-ar-dark");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expectFocusRing(opener);
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    await capture(page, info, "student-home-ar-dark-360");
  });
});
