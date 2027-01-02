import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { API, createCourse, demoPdf, publishViaApi, readPath, registerReader, signInAdmin } from "../library-support";
import { add, appearance, capture } from "./reader-support";
import { screenFor } from "./targets";

const question = "What does circular wait mean here?";
const unsupported = "What is the optimal CPU time quantum?";
const password = "disposable-p07-student";
const score = (page: Page) => page.locator(".score");
const widget = (page: Page, id: string) => page.locator(`[data-widget="${id}"]`);

async function prepare(page: Page, admin: Page) {
  await signInAdmin(admin);
  const course = await createCourse(admin.request);
  const source = await add(admin, course, "A circular wait", await readFile(demoPdf));
  const email = "p07-" + randomUUID() + "@demo.example";
  const register = await page.request.post(API + "/register", { data: {
    email, password, display_name: "سلمى حسن",
  } });
  expect(register.status(), await register.text()).toBe(201);
  const [department] = await (await page.request.get(API + "/catalog")).json();
  const profile = await page.request.patch(API + "/me", { data: {
    academic_year: 2026, season: "spring", year: 3, expected_revision: 0,
    department_id: department.id, university_id: department.university_id, target_gpa: "3.5",
  } });
  expect(profile.status(), await profile.text()).toBe(200);
  const catalog = await page.request.get(API + "/courses?q=" + course.code);
  const [entry] = await catalog.json();
  const attempt = await page.request.post(API + "/me/enrollments", { data: {
    term_id: (await profile.json()).current_term_id, course_id: course.id, course_revision: entry.revision,
    credits: entry.credits, kind: "official", requirement: "mandatory",
  } });
  expect(attempt.status(), await attempt.text()).toBe(201);
  const enrollment = await attempt.json();
  const path = API + "/me/enrollments/" + enrollment.id;
  const components = [
    { name: "Midterm", earned: "15", maximum: "20", state: "graded" },
    { name: "Assignments", earned: "8", maximum: "10", state: "graded" },
    { name: "Practical", earned: "7", maximum: "10", state: "graded" },
    { name: "Final", earned: null, maximum: "60", state: "pending", is_final: true },
  ].map(row => ({ is_final: false, step: "1", minimum: "0", ...row }));
  const marks = await page.request.put(path + "/marks", { data: {
    total: "100", expected_revision: enrollment.revision, components,
  } });
  expect(marks.status(), await marks.text()).toBe(200);
  return { source, path, enrollment, email, course, components };
}

async function ask(page: Page, text: string) {
  const input = page.getByRole("textbox", { name: "Question" });
  await input.fill(text);
  const response = page.waitForResponse(res =>
    res.request().method() === "POST" && res.url().endsWith("/messages"));
  const start = performance.now();
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const reply = await response;
  expect(reply.status(), await reply.text()).toBe(201);
  const answer = await reply.json();
  await expect(page.locator(".chat-turn").last()).toContainText(answer.text.split("\n")[0]);
  return { answer, ms: Math.round(performance.now() - start) };
}

async function login(page: Page, email: string) {
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/dashboard");
}

test.describe("P07 rehearsal", () => {
  test.use(screenFor("01-dashboard"));
  test("D01–D08 student journey and live T12 with generation disabled", async ({ page, browser }, info) => {
    test.setTimeout(120000);
    const admin = await browser.newPage({ baseURL: info.project.use.baseURL });
    const fresh = await browser.newPage({ baseURL: info.project.use.baseURL, ...screenFor("01-dashboard") });
    const fallback = await browser.newPage({ baseURL: "http://127.0.0.1:5176" });
    try {
      const fixture = await prepare(page, admin);
      const { source, path, email, course, components } = fixture;
      await page.goto("/dashboard");
      await expect(widget(page, "latest-resource")).toContainText("No published resources");
      await publishViaApi(admin.request, source.endpoint);
      const ready = await (await page.request.get(API + "/health/assistant")).json();
      expect(ready.generation).toEqual({ mode: "extractive", ready: true });
      const started = performance.now();
      const timing: Record<string, number> = {};
      const lap = (name: string) => { timing[name] = Math.round(performance.now() - started); };
      await page.reload();
      await expect(widget(page, "latest-resource")).toContainText("A circular wait");
      await page.getByRole("link", { name: "Calculator", exact: true }).click();
      await expect(page.getByText("Choose a target or Just Pass to calculate.")).toBeVisible();
      await expect(page.locator(".work-total")).toContainText("30 / 40");
      lap("courseReadyMs");
      await page.getByRole("button", { name: "Target % or band" }).click();
      const target = page.getByLabel("Course target");
      await target.selectOption("85");
      await expect(score(page)).toHaveText("55 / 60");
      await target.selectOption("95");
      await expect(page.getByRole("alert")).toContainText("Required 65 / 60 · Short by 5");
      await page.getByRole("button", { name: "Just Pass", exact: true }).click();
      await expect(score(page)).toHaveText("24 / 60");
      lap("threePreviewsMs");
      expect((await (await page.request.get(path + "/marks")).json()).saved_target).toBeNull();
      await page.getByRole("button", { name: "Target % or band" }).click();
      await target.selectOption("85");
      await page.getByRole("button", { name: "Save target" }).click();
      await expect(page.getByText("Saved target")).toContainText("85%");
      await page.getByRole("link", { name: "Dashboard", exact: true }).click();
      await expect(widget(page, "course-target")).toContainText("55 / 60");
      await page.getByRole("link", { name: "Open reader", exact: true }).click();
      await page.getByRole("button", { name: "Next page" }).click();
      await expect(page).toHaveURL(readPath(source.id));
      await expect(page.getByRole("img", { name: "Physical page 2" })).toBeVisible();
      const supportedReply = await ask(page, question);
      expect(supportedReply.answer.state).toBe("grounded");
      expect(supportedReply.answer.citations).toEqual([
        expect.objectContaining({ resourceId: source.id, version: 1, page: 2,
          quote: expect.stringContaining("each process in a cycle") }),
      ]);
      const citation = page.locator(".chat-turn .source-chip").first();
      await expect(citation).toHaveAttribute("href", readPath(source.id));
      lap("firstGroundedCitationMs");
      const refused = await ask(page, unsupported);
      expect(refused.answer.state).toBe("insufficient_evidence");
      expect(refused.answer.citations).toEqual([]);
      await page.getByRole("button", { name: "Save as note", exact: true }).click();
      await expect(page.getByRole("region", { name: "Private note preview" })).toContainText("Page 2");
      await page.getByRole("button", { name: "Confirm save" }).click();
      await expect(page.getByRole("link", { name: "Open note", exact: true })).toBeVisible();
      const notes = (await (await page.request.get(API + "/me/notes")).json()).items;
      expect(notes).toEqual([{ id: expect.any(Number), title: question }]);
      lap("confirmedNoteMs");

      await login(fresh, email);
      await expect(widget(fresh, "course-target")).toContainText("55 / 60");
      await widget(fresh, "saved-notes").getByRole("link", { name: question }).click();
      await fresh.locator(".source-chip").click();
      await expect(fresh).toHaveURL(readPath(source.id));
      await fresh.getByRole("link", { name: "Back to dashboard" }).click();
      const resume = fresh.getByRole("link", { name: "Resume reading" });
      await expect(resume).toHaveAttribute("href", readPath(source.id));
      await appearance(fresh, true, false);
      await capture(fresh, info, "dashboard-saved-note-and-reader-context");
      await appearance(fresh, false, false);
      const published = await (await admin.request.get(API + source.endpoint)).json();
      expect(published.status).toBe("published");
      await admin.goto(source.endpoint);
      await expect(admin.getByRole("button", { name: "Revoke student access" })).toBeVisible();
      lap("noteSourceAndAdminMs");
      await registerReader(admin);
      await admin.goto("/dashboard");
      await expect(widget(admin, "saved-notes")).toContainText("No private notes");
      await expect(widget(admin, "course-target")).toContainText("No course target saved");
      expect((await admin.request.get(API + "/me/notes/" + notes[0].id)).status()).toBe(404);
      expect((await admin.request.get(path + "/marks")).status()).toBe(404);

      const down = await (await fallback.request.get(API + "/health/assistant")).json();
      expect(down.generation).toEqual({ mode: "unavailable", ready: false });
      await login(fallback, email);
      await fallback.getByRole("link", { name: "Calculator", exact: true }).click();
      await expect(score(fallback)).toHaveText("55 / 60");
      await fallback.getByRole("link", { name: "Course resources" }).click();
      await expect(fallback.getByLabel("Subject")).toHaveValue(String(course.id));
      await fallback.getByLabel("Search title or source text").fill("Circular wait");
      await fallback.getByRole("button", { name: "Search library" }).click();
      await fallback.getByRole("link", { name: /Page 2/ }).click();
      await expect(fallback.getByRole("img", { name: "Physical page 2" })).toBeVisible();
      const degraded = await ask(fallback, "Explain circular wait");
      expect(degraded.answer.state).toBe("generation_unavailable");
      expect(degraded.answer.excerpts[0].source.page).toBe(2);
      await expect(fallback.getByText("Search excerpts")).toBeVisible();
      await fallback.getByRole("link", { name: "Back to dashboard" }).click();
      await fallback.getByRole("link", { name: "Resume reading" }).click();
      await expect(fallback).toHaveURL(readPath(source.id));
      await fallback.goto("/notes/" + notes[0].id);
      await expect(fallback.locator(".source-chip")).toHaveAttribute("href", readPath(source.id));
      await fallback.setViewportSize({ width: 360, height: 740 });
      await fallback.goto("/dashboard");
      await expect(widget(fallback, "saved-notes")).toContainText(question);
      await appearance(fallback, true, true);
      await expect(widget(fallback, "saved-notes").getByRole("heading")).toHaveText("الملاحظات المحفوظة");
      expect(await fallback.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      lap("fallbackAndArabicMs");

      const marks = (await (await fresh.request.get(path + "/marks")).json());
      const edited = await fresh.request.put(path + "/marks", { data: {
        total: "100", expected_revision: marks.revision,
        components: [{ ...components[0], earned: "12" }, ...components.slice(1)],
      } });
      expect(edited.status(), await edited.text()).toBe(200);
      await fresh.goto("/dashboard");
      await expect(widget(fresh, "course-target")).toContainText("58 / 60");
      await fresh.getByRole("link", { name: "Calculator", exact: true }).click();
      await fresh.getByRole("button", { name: "Change target" }).click();
      await fresh.getByRole("button", { name: "Just Pass", exact: true }).click();
      await expect(score(fresh)).toHaveText("24 / 60");
      await fresh.getByRole("button", { name: "Cancel change" }).click();
      await expect(score(fresh)).toHaveText("58 / 60");
      await fresh.getByRole("button", { name: "Clear target" }).click();
      await expect(fresh.getByText("Choose a target or Just Pass to calculate.")).toBeVisible();
      const report = {
        ...timing, firstAnswerMs: supportedReply.ms, unsupportedMs: refused.ms,
        fallbackAnswerMs: degraded.ms, provider: ready.generation, fallback: down.generation,
        browser: browser.version(), citation: "version 1, physical page 2", notes: notes.length,
      };
      await info.attach("p07-timings", { body: JSON.stringify(report, null, 2), contentType: "application/json" });
      console.log("P07 rehearsal", JSON.stringify(report));
    } finally {
      await Promise.all([admin.close(), fresh.close(), fallback.close()]);
    }
  });
});

for (const size of ["desktop", "mobile", "narrow"] as const) {
  test.describe("P07 visual " + size, () => {
    test.use(size === "desktop" ? screenFor("01-dashboard") :
      size === "mobile" ? screenFor("11-mobile-dashboard") :
        { viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 });

    test("greeting, live widgets, target and controls", async ({ page, browser }, info) => {
      test.setTimeout(120000);
      const admin = await browser.newPage({ baseURL: info.project.use.baseURL });
      try {
        const { source, path } = await prepare(page, admin);
        await publishViaApi(admin.request, source.endpoint);
        const saved = await page.request.put(path + "/target", { data: { kind: "percent", value: "85", revision: 2 } });
        expect(saved.status(), await saved.text()).toBe(200);
        await page.clock.setFixedTime(new Date("2027-05-09T12:00:00"));
        await page.goto("/dashboard");
        const welcome = page.locator(".dashboard-welcome");
        const grid = page.locator(".dashboard-grid");
        const rail = page.locator(".rail");
        await expect(widget(page, "course-target")).toContainText("55 / 60");
        await expect(widget(page, "latest-resource")).toContainText("A circular wait");
        await expect(grid.locator(".card")).toHaveCount(5);
        await expect.poll(() => welcome.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
          .toBeGreaterThan(0);
        for (const [ar, dark] of [[true, false], [false, false], [false, true], [true, true]]) {
          await appearance(page, ar, dark);
          const suffix = `${ar ? "ar" : "en"}-${dark ? "dark" : "light"}`;
          await expect(welcome).toHaveCSS("height", size === "desktop" ? "222px" : "242px");
          await expect(welcome).toHaveCSS("border-top-left-radius", "20px");
          await expect(welcome.getByRole("heading")).toHaveCSS("font-size", size === "desktop" ? "36px" : "25px");
          await expect(grid).toHaveCSS("gap", size === "desktop" ? "20px" : "15px");
          await expect(widget(page, "course-target").getByRole("progressbar")).toHaveCSS("height", "7px");
          if (size === "desktop") {
            await expect(rail).toHaveCSS("width", "224px");
            expect((await rail.boundingBox())?.x).toBe(0);
          } else {
            const term = await widget(page, "current-term").boundingBox();
            const goal = await widget(page, "course-target").boundingBox();
            expect(goal?.x).toBe(term?.x);
            expect(goal!.y).toBeGreaterThan(term!.y + term!.height);
          }
          await capture(page, info, "dashboard-" + suffix);
          const customize = page.getByRole("button", { name: ar ? "تخصيص اللوحة" : "Customize dashboard" });
          await customize.click();
          await capture(page, info, "customize-" + suffix);
          await customize.click();
        }
        await appearance(page, true, false);
        await page.getByRole("link", { name: "الحاسبة", exact: true }).click();
        await expect(score(page)).toHaveText("55 / 60");
        await capture(page, info, "grades-saved-ar-light");
        await page.getByRole("button", { name: "غيّر الهدف" }).click();
        await page.getByRole("button", { name: "النسبة أو التقدير" }).click();
        await page.getByLabel("هدفك في المادة").selectOption("95");
        await expect(page.getByRole("alert")).toContainText("الهدف غير ممكن");
        await capture(page, info, "grades-impossible-ar-light");
      } finally {
        await admin.close();
      }
    });
  });
}
