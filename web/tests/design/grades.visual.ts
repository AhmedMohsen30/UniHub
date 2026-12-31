import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { screenFor } from "./targets";

async function setup(page: Page) {
  const api = page.request;
  const registered = await api.post("/api/v1/register", { data: {
    display_name: "سلمى حسن", email: randomUUID() + "@demo.example", password: "disposable-visual"
  } });
  expect(registered.status()).toBe(201);
  const [department] = await (await api.get("/api/v1/catalog")).json();
  const profile = await api.patch("/api/v1/me", { data: {
    academic_year: 2026, season: "spring", year: 3, expected_revision: 0,
    department_id: department.id, university_id: department.university_id
  } });
  expect(profile.ok()).toBeTruthy();
  const [course] = await (await api.get("/api/v1/courses?q=CS301")).json();
  const attempt = await api.post("/api/v1/me/enrollments", { data: {
    term_id: (await profile.json()).current_term_id, course_id: course.id,
    course_revision: course.revision, credits: course.credits, kind: "official", requirement: "mandatory"
  } });
  expect(attempt.status()).toBe(201);
  const enrollment = await attempt.json();
  let revision = enrollment.revision;
  return async (pending: boolean) => {
    const saved = await api.put("/api/v1/me/enrollments/" + enrollment.id + "/marks", { data: {
      total: "100", expected_revision: revision,
      components: [
        { name: "امتحان نصف الترم", earned: "15", maximum: "20", state: "graded" },
        { name: "التكليفات", earned: pending ? null : "8", maximum: "10", state: pending ? "pending" : "graded" },
        { name: "العملي", earned: "7", maximum: "10", state: "graded" },
        { name: "الامتحان النهائي", earned: null, maximum: "60", state: "pending", is_final: true },
      ].map(c => ({ is_final: false, step: "1", minimum: "0", ...c }))
    } });
    expect(saved.ok()).toBeTruthy();
    revision = (await saved.json()).revision;
  };
}

async function capture(page: Page, info: TestInfo, name: string) {
  expect(new URL(page.url()).origin).toBe(info.project.use.baseURL);
  await page.mouse.move(0, 0);
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0); });
  const clipped = await page.evaluate(() => {
    const nodes = document.querySelectorAll("html, main, .card, .button, .field, .score, .mark-row, .grade-grid");
    return Array.from(nodes).filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.className || n.tagName);
  });
  expect(clipped).toEqual([]);
  const path = info.outputPath(name + ".png");
  await page.screenshot({ path, fullPage: true, animations: "disabled", caret: "hide" });
  await info.attach(name, { path, contentType: "image/png" });
}

for (const size of ["desktop", "mobile", "narrow"]) {
  test.describe("P02 " + size, () => {
    test.use(size === "desktop" ? screenFor("02-grades") :
      size === "mobile" ? screenFor("11-mobile-dashboard") :
        { viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 });

    test("official calculator and dashboard link", async ({ page }, info) => {
      test.setTimeout(120000);
      const distribute = await setup(page);
      for (const [ar, dark] of [[true, false], [false, false], [false, true], [true, true]]) {
        const label = (en: string, arabic: string) => ar ? arabic : en;
        const button = (en: string, arabic: string) => page.getByRole("button", { name: label(en, arabic), exact: true });
        const lang = label("en", "ar");
        const theme = dark ? "dark" : "light";
        const snap = (state: string) => capture(page, info, state + "-" + lang + "-" + theme);
        await distribute(false);
        await page.goto("/dashboard");
        const link = page.locator(".calculator-link");
        await expect(link).toBeVisible();
        const html = page.locator("html");
        if (await html.getAttribute("lang") !== lang)
          await page.getByRole("button", { name: ar ? "العربية" : "English" }).click();
        if (await html.getAttribute("data-theme") !== theme)
          await button("Dark theme", "المظهر الداكن").click();
        await expect(link).toHaveText(label("Calculator", "الحاسبة"));
        await expect(link).toHaveCSS("font-size", "15px");
        await expect(link).toHaveCSS("color", dark ? "rgb(96, 227, 206)" : "rgb(0, 109, 102)");
        await snap("dashboard");
        await link.click();
        await expect(page.locator(".work-total")).toContainText("30 / 40");
        await expect(html).toHaveAttribute("lang", lang);
        await expect(html).toHaveAttribute("data-theme", theme);
        await expect(page.locator(".score")).toHaveCount(0);
        await expect(page.locator(".mark-row")).toHaveCount(4);
        await expect(page.locator("progress").first()).toHaveCSS("height", "7px");
        await expect(page.locator(".grade-grid")).toHaveCSS("direction", ar ? "rtl" : "ltr");
        await snap("no-target");
        await button("Target % or band", "النسبة أو التقدير").click();
        const goal = page.getByRole("combobox");
        await goal.selectOption("85");
        const score = page.locator(".score");
        await expect(score).toHaveText("55 / 60");
        await expect(score).toHaveCSS("direction", "ltr");
        await expect(page.locator(".formula")).toHaveText("85 − 30 = 55");
        await expect(page.locator(".formula")).toHaveCSS("direction", "ltr");
        await expect(page.locator(".calculator .grade-note")).toContainText("24 / 60");
        await expect(page.locator(".score-panel")).toHaveCSS("background-color", dark ? "rgb(22, 61, 66)" : "rgb(229, 247, 242)");
        if (size === "desktop") {
          await expect(page.locator(".grade-grid")).toHaveCSS("gap", "24px");
          await expect(page.locator(".marks")).toHaveCSS("padding-top", "30px");
          await expect(score).toHaveCSS("font-size", "68px");
          await expect(page.locator(".score span")).toHaveCSS("font-size", "31px");
          expect(await page.locator(".calculator").boundingBox()).toMatchObject({ x: ar ? 262 : 864, width: 578 });
          expect(await page.locator(".marks").boundingBox()).toMatchObject({ x: ar ? 864 : 262, width: 578 });
        } else {
          await expect(page.locator(".marks")).toHaveCSS("padding-top", "16px");
          expect((await page.locator(".marks").boundingBox())?.width).toBe(page.viewportSize()!.width - 34);
          await button("Open navigation", "افتح قائمة التنقل").click();
          await page.getByRole("link", { name: label("Courses and grades", "المواد والدرجات") }).click();
          await expect(page.getByRole("dialog")).toHaveCount(0);
          await expect(score).toHaveText("55 / 60");
        }
        await snap("target85");
        await goal.selectOption("95");
        await expect(page.getByRole("alert")).toContainText("65 / 60");
        await expect(score).toHaveCount(0);
        await snap("impossible");
        await button("Just Pass", "النجاح بس").click();
        await expect(score).toHaveText("24 / 60");
        await snap("pass");
        await distribute(true);
        await page.reload();
        await expect(page.locator(".calculator")).toContainText("التكليفات");
        await expect(score).toHaveCount(0);
        await snap("pending");
        await button("التكليفات", "التكليفات").click();
        await expect(page.locator("fieldset select").nth(1)).toBeFocused();
        await snap("edit");
      }
    });
  });
}
