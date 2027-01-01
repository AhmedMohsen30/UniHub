import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { screenFor } from "./targets";
import { add, appearance, capture } from "./reader-support";
import { createCourse, demoPdf, publishViaApi, readPath, registerReader, signInAdmin } from "../library-support";

for (const [size, preset] of [
  ["desktop", screenFor("03-reader")],
  ["mobile", screenFor("12-mobile-note")],
  ["narrow", { viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 }],
] as const) {
  test.describe("P04 " + size, () => {
    test.use(preset);
    test("reader, same conversation and extraction warnings", async ({ page: admin, browser }, info) => {
      test.setTimeout(120000);
      await signInAdmin(admin);
      const course = await createCourse(admin.request);
      const pdf = await add(admin, course, "A circular wait", await readFile(demoPdf));
      await publishViaApi(admin.request, pdf.endpoint);
      const scan = await add(admin, course, "Scanned lessons", execFileSync("uv", ["run", "--locked",
        "python", "-c", "import sys; from api.tests.test_library import scanned_lessons; sys.stdout.buffer.write(scanned_lessons())"],
        { cwd: "..", env: { ...process.env, UNIHUB_MODE: "test" } }));
      await admin.goto(scan.endpoint);
      await expect(admin.getByRole("alert")).toContainText("Only repeated headers");
      await expect(admin.getByRole("alert")).toContainText("Pages 1, 2");
      await expect(admin.getByRole("button", { name: /Approve version/ })).toHaveCount(0);
      for (const [ar, dark] of [[true, true], [false, false], [false, true], [true, false]]) {
        const t = (en: string, arabic: string) => ar ? arabic : en;
        const variant = t("en", "ar") + (dark ? "-dark" : "-light");
        await appearance(admin, ar, dark);
        await expect(admin.locator(".library-publication")).toContainText(t("0 of 2 pages", "0 من 2 صفحة"));
        await capture(admin, info, "warning-" + variant);
        const page = await browser.newPage({ ...preset, baseURL: info.project.use.baseURL });
        try {
          await registerReader(page);
          await page.goto(readPath(pdf.id));
          await expect(page.locator(".library-reader-paper img")).toBeVisible();
          await appearance(page, ar, dark);
          const mark = page.locator(".paper-highlight").first();
          await mark.focus();
          await page.keyboard.press("Enter");
          await expect(mark).toHaveCSS("background-color", "rgb(255, 229, 138)");
          if (size !== "desktop") await page.locator(".chat-mobile-open").click();
          const question = t("What does circular wait mean here?", "يعني إيه Circular Wait في المثال ده؟");
          const input = page.locator(".chat-compose textarea");
          await input.fill(question);
          await expect(page.locator(".chat-compose button")).toBeEnabled();
          await input.press("Enter");
          const chip = page.locator(".source-chip");
          await expect(chip).toHaveAttribute("href", readPath(pdf.id));
          await expect(page.locator(".chat-answer")).toContainText(t("each process", "كل عملية"));
          await expect(page.locator(".chat-answer")).toHaveCSS("font-size", "17px");
          await expect(page.locator(".chat-context")).toContainText(course.code);
          expect(await page.locator(".chat-context span").last().evaluate(node =>
            node.clientWidth >= node.scrollWidth)).toBe(true);
          await expect(page.locator(".chat-selection")).toContainText("Circular wait means");
          if (dark) await expect(page.locator(".chat-question")).toHaveCSS("background-color", "rgb(35, 65, 90)");
          if (size === "desktop") {
            expect(await page.locator(".reader-chat").boundingBox()).toMatchObject({ x: 978, width: 464 });
            await capture(page, info, "panel-" + variant);
            await page.getByRole("button", { name: t("Full chat", "افتح المحادثة بالكامل") }).click();
          } else {
            expect(await page.locator(".chat-heading").boundingBox()).toMatchObject({ height: 68 });
          }
          await expect(page.getByRole("dialog")).toBeVisible();
          await expect(page.locator(".chat-question")).toHaveText(question);
          await capture(page, info, "full-" + variant, false);
          await page.getByRole("button", { name: t("Return to page", "ارجع للصفحة") }).click();
          await expect(page.getByRole("dialog")).toHaveCount(0);
          await expect(page).toHaveURL(readPath(pdf.id));
          await expect(mark).toHaveAttribute("aria-pressed", "true");
          await page.getByRole("button", { name: t("Previous page", "الصفحة السابقة") }).click();
          await expect(page).toHaveURL(readPath(pdf.id, 1, 1));
          await expect(page.locator(".paper-highlight").first()).toHaveAttribute("aria-pressed", "false");
          if (size !== "desktop") await page.locator(".chat-mobile-open").click();
          await expect(page.locator(".chat-selection")).toHaveCount(0);
          await chip.click();
          await expect(page).toHaveURL(readPath(pdf.id));
          await expect(page.locator(".library-reader-paper img")).toBeVisible();
          if (size !== "desktop") await page.locator(".chat-mobile-open").click();
          await expect(page.locator(".chat-question")).toHaveText(question);
          await input.fill("What is the optimal CPU time quantum?");
          await input.press("Enter");
          await expect(page.locator(".chat-answer").last()).toContainText(t("couldn't find", "ملقتش"));
          await expect(page.locator(".chat-turn").last().locator("a")).toHaveCount(0);
          await capture(page, info, "unsupported-" + variant, false);
        } finally { await page.close(); }
      }
    });
  });
}
