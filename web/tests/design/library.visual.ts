import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { screenFor } from "./targets";
import {
  API, adminPath, attribution, createCourse, demoPdf, publishViaApi, readPath,
  registerReader, scanPdf, signInAdmin,
} from "../library-support";

async function appearance(page: Page, ar: boolean, dark: boolean) {
  const html = page.locator("html");
  if (await html.getAttribute("lang") !== (ar ? "ar" : "en"))
    await page.getByRole("button", { name: ar ? "العربية" : "English", exact: true }).click();
  if (await html.getAttribute("data-theme") !== (dark ? "dark" : "light"))
    await page.getByRole("button", {
      name: ar ? (dark ? "المظهر الداكن" : "المظهر الفاتح") : (dark ? "Dark theme" : "Light theme"),
      exact: true,
    }).click();
  await expect(html).toHaveAttribute("lang", ar ? "ar" : "en");
  await expect(html).toHaveAttribute("data-theme", dark ? "dark" : "light");
}

async function capture(page: Page, info: TestInfo, name: string, fullPage = true) {
  expect(new URL(page.url()).origin).toBe(info.project.use.baseURL);
  await page.mouse.move(0, 0);
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0); });
  const width = page.viewportSize()!.width;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  const clipped = await page.locator("main .card, main .button, main .field").evaluateAll(nodes =>
    nodes.filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.className));
  expect(clipped).toEqual([]);
  const path = info.outputPath(name + ".png");
  await page.screenshot({ path, fullPage, animations: "disabled", caret: "hide" });
  await info.attach(name, { path, contentType: "image/png" });
}

for (const [size, preset] of [
  ["desktop", screenFor("03-reader")],
  ["mobile", screenFor("11-mobile-dashboard")],
  ["narrow", { viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 }],
] as const) {
  test.describe("P03 " + size, () => {
    test.use(preset);
    test("review, library and versioned page", async ({ page: admin, browser }, info) => {
      test.setTimeout(125000);
      await signInAdmin(admin);
      const course = await createCourse(admin.request);
      const buffer = await readFile(demoPdf);
      async function add(title: string, body: Buffer) {
        const response = await admin.request.post(API + "/admin/resources", { multipart: {
          metadata: JSON.stringify({
            title, attribution, course_id: course.id, kind: "handout",
            language: "en", level: "introductory", allow_download: true,
          }),
          file: { name: "fixture.pdf", mimeType: "application/pdf", buffer: body },
        } });
        expect(response.status(), await response.text()).toBe(201);
        const reference = await response.json();
        const endpoint = adminPath(reference.id);
        await expect.poll(async () => {
          const result = await admin.request.get(API + endpoint);
          return (await result.json()).job?.status;
        }).toMatch(/^(ready|held)$/);
        return { id: reference.id as number, endpoint };
      }
      const published = await add("A circular wait", buffer);
      await publishViaApi(admin.request, published.endpoint);
      const review = await add("A circular wait", buffer);
      const scan = await add("Scanned resource " + course.code, scanPdf());
      const student = await browser.newPage({ ...preset, baseURL: info.project.use.baseURL });
      try {
        await registerReader(student);
        for (const [ar, dark] of [[false, false], [true, true], [false, true], [true, false]]) {
          const language = ar ? "ar" : "en";
          const theme = dark ? "dark" : "light";
          const t = (en: string, arabic: string) => ar ? arabic : en;
          const shot = (page: Page, name: string) => capture(page, info, `${name}-${language}-${theme}`);

          await admin.goto(review.endpoint + "?page=2");
          await expect(admin.getByRole("button", { name: /Approve version|وافق على الإصدار/ })).toBeVisible();
          await appearance(admin, ar, dark);
          const proof = admin.locator(".library-review-paper img");
          await expect.poll(() => proof.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
          await expect(admin.locator(".library-review-facts")).toContainText(t("Hidden", "مخفي"));
          await expect(admin.locator(".library-review-facts")).toContainText(t("2 of 2 pages", "2 من 2 صفحة"));
          await expect(admin.locator(".library-publication")).toHaveCSS("border-radius", "18px");
          if (size === "desktop") {
            expect(await admin.locator(".library-publication").boundingBox()).toMatchObject({
              x: ar ? 262 : 1022, width: 420,
            });
            expect(await admin.locator(".library-review-source").boundingBox()).toMatchObject({
              x: ar ? 702 : 262, width: 740,
            });
          } else {
            expect((await admin.locator(".library-publication").boundingBox())?.width).toBe(preset.viewport.width - 34);
          }
          await shot(admin, "review");
          await admin.goto(scan.endpoint);
          await expect(admin.getByRole("alert")).toContainText(t("Some pages", "في صفحات"));
          await expect(admin.getByRole("button", { name: t("Retry extraction", "أعد الاستخراج") })).toBeVisible();
          await shot(admin, "held");

          await student.goto("/library?course_id=" + course.id + "&q=Circular+wait");
          await expect(student.locator(".library-locations a")).toBeVisible();
          await appearance(student, ar, dark);
          await expect(student.locator(".library-locations a")).toHaveAttribute("href", readPath(published.id));
          await shot(student, "library");
          await student.locator(".library-locations a").click();
          const paper = student.locator(".library-reader-paper img");
          await expect.poll(() => paper.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
          await expect(student.locator(".library-provenance")).toContainText(attribution);
          await expect(student.locator(".library-paper-scroll")).toHaveCSS("background-color", "rgb(255, 255, 255)");
          await expect(student.locator(".library-paper-scroll")).toHaveCSS("direction", "ltr");
          await expect(student.locator(".library-reader")).toHaveCSS("border-radius", "18px");
          if (size === "desktop") {
            expect(await student.locator(".library-reader").boundingBox()).toMatchObject({ x: 262, width: 696 });
            expect(await student.locator(".rail").boundingBox()).toMatchObject({ x: 0, width: 224 });
            expect(await student.getByRole("banner").boundingBox()).toMatchObject({ height: 72 });
          }
          await shot(student, "reader");
          const toggle = student.getByRole("button", { name: t("Text view", "عرض النص") });
          await toggle.focus();
          await student.keyboard.press("Enter");
          await expect(student.locator(".library-page-text")).toBeVisible();
          await expect(student.locator(".library-page-text")).toHaveCSS("direction", "ltr");
          await shot(student, "text");
          if (size !== "desktop") {
            await student.getByRole("button", { name: t("Open navigation", "افتح قائمة التنقل") }).click();
            await expect(student.getByRole("dialog").getByRole("link", { name: t("Library", "المكتبة") })).toBeVisible();
            expect(await student.getByRole("dialog").boundingBox()).toMatchObject({ x: 0 });
            await student.keyboard.press("Escape");
            await expect(student.getByRole("button", { name: t("Open navigation", "افتح قائمة التنقل") })).toBeFocused();
          }
        }
        const latest = await admin.request.get(API + published.endpoint);
        const revoke = await admin.request.post(API + published.endpoint + "/actions/revoke", {
          data: { expected_revision: (await latest.json()).revision },
        });
        expect(revoke.status(), await revoke.text()).toBe(204);
        await student.goto(readPath(published.id));
        await expect(student.getByRole("alert")).toContainText("المصدر أو الصفحة دي مش متاحة.");
        await capture(student, info, "revoked-ar-light");
        if (size === "desktop") {
          await admin.goto(review.endpoint + "?page=2");
          await expect(admin.getByRole("button", { name: /وافق على الإصدار/ })).toBeVisible();
          await appearance(admin, false, false);
          await admin.getByRole("button", { name: "Approve version 1" }).click();
          await expect(admin.getByRole("button", { name: "Publish version 1" })).toBeVisible();
          await capture(admin, info, "approved-en-light");
          await admin.getByRole("button", { name: "Publish version 1" }).click();
          await expect(admin.getByRole("button", { name: "Revoke student access" })).toBeVisible();
          await capture(admin, info, "published-en-light");
          await admin.getByRole("link", { name: "Back to queue" }).click();
          await expect(admin.getByText("Scanned resource " + course.code)).toBeVisible();
          await capture(admin, info, "queue-en-light", false);
          await admin.getByRole("button", { name: "Add resource" }).click();
          await expect(admin.getByRole("heading", { name: "New resource draft" })).toBeVisible();
          await capture(admin, info, "draft-en-light", false);

          await student.goto(readPath(review.id));
          await expect(student.locator(".library-reader-paper img")).toBeVisible();
          await student.getByRole("button", { name: "تكبير", exact: true }).click();
          await expect(student.locator(".library-zoom")).toHaveText("125%");
          await student.getByRole("button", { name: "احفظ الصفحة" }).click();
          await expect(student.getByRole("button", { name: "احفظ الصفحة" })).toHaveAttribute("aria-pressed", "true");
          await capture(student, info, "zoom-bookmarked-ar-light");
          await student.goto("/library?saved=1");
          await expect(student.getByRole("link", { name: "افتح القارئ" })).toHaveAttribute("href", readPath(review.id));
          await capture(student, info, "bookmarks-ar-light");
        }
      } finally { await student.close(); }
    });
  });
}
