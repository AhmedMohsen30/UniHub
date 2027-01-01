import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  API, adminPath, createCourse, demoPdf, publishViaApi, readPath, registerReader, signInAdmin,
} from "../library-support";
import { add, appearance, capture } from "./reader-support";
import { screenFor } from "./targets";

const englishQuestion = "What does circular wait mean here?";
const arabicQuestion = "يعني إيه Circular Wait في المثال ده؟";

async function studySource(admin: Page) {
  await signInAdmin(admin);
  const course = await createCourse(admin.request);
  const pdf = await add(admin, course, "A circular wait", await readFile(demoPdf));
  await publishViaApi(admin.request, pdf.endpoint);
  return pdf;
}

async function ask(page: Page, text: string) {
  const response = page.waitForResponse(res =>
    res.request().method() === "POST" && res.url().endsWith("/messages"));
  const input = page.getByRole("textbox", { name: /Question|السؤال/ });
  await input.fill(text);
  await expect(page.locator(".chat-compose button")).toBeEnabled();
  await input.press("Enter");
  const reply = await response;
  expect(reply.status(), await reply.text()).toBe(201);
  return { answer: await reply.json(), conversation: Number(reply.url().split("/").at(-2)) };
}

async function openPreview(page: Page, ar = false) {
  const response = page.waitForResponse(res => res.request().method() === "POST" && res.url().endsWith("/actions"));
  await page.getByRole("button", { name: ar ? "حفظ كملاحظة" : "Save as note", exact: true }).first().click();
  const preview = await response;
  expect(preview.status(), await preview.text()).toBe(201);
  return preview.json();
}

async function notes(request: APIRequestContext) {
  const response = await request.get(API + "/me/notes");
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()).items;
}

test("P05 T07 races independent sessions and keeps the exact original PDF page", async ({ page, browser }, info) => {
  test.setTimeout(120000);
  const baseURL = info.project.use.baseURL;
  const admin = await browser.newPage({ baseURL });
  const second = await browser.newPage({ baseURL });
  const stranger = await browser.newPage({ baseURL });
  const fresh = await browser.newPage({ baseURL });
  const email = randomUUID() + "@notes.example";
  const password = "disposable-note-student";
  try {
    const pdf = await studySource(admin);
    const register = await page.request.post(API + "/register", { data: {
      email, password, display_name: "P05 Notes Student",
    } });
    expect(register.status(), await register.text()).toBe(201);
    const login = async (session: Page) => {
      const response = await session.request.post(API + "/sessions", { data: { email, password } });
      expect(response.status(), await response.text()).toBe(200);
    };
    await login(second);
    await registerReader(stranger);
    await page.goto(readPath(pdf.id));
    const { answer, conversation } = await ask(page, englishQuestion);
    const preview = await openPreview(page);
    const confirm = API + "/actions/" + preview.id + "/confirm";
    const data = { expected_revision: preview.revision };
    expect((await stranger.request.post(confirm, { data })).status()).toBe(404);
    expect(await notes(second.request)).toEqual([]);
    const [originalImage, originalPage] = await Promise.all([
      second.request.get(API + "/resources/" + pdf.id + "/versions/1/pages/2/image"),
      second.request.get(API + "/resources/" + pdf.id + "/versions/1/pages/2"),
    ]);
    expect(originalImage.status()).toBe(200);
    expect((await originalPage.json()).passage.text).toContain("Circular wait means");

    // The first browser loses its response after the live server has replied.
    type Confirmation = { status: number; body: { note_id: number } };
    let resolveRace!: (value: Confirmation[]) => void;
    let rejectRace!: (reason: unknown) => void;
    const race = new Promise<Confirmation[]>((resolve, reject) => {
      resolveRace = resolve;
      rejectRace = reject;
    });
    await page.route("**" + confirm, async route => {
      try {
        const responses = await Promise.all([route.fetch(), second.request.post(confirm, { data })]);
        await route.abort("connectionreset");
        resolveRace(await Promise.all(responses.map(async response => ({
          status: response.status(), body: await response.json(),
        }))));
      } catch (error) { rejectRace(error); }
    }, { times: 1 });
    const button = page.getByRole("button", { name: "Confirm save", exact: true });
    const [, [first, secondResult]] = await Promise.all([button.click(), race]);
    expect(first.status).toBe(200);
    expect(secondResult).toEqual(first);
    await expect(page.getByRole("alert")).toContainText("Could not complete the action");
    expect(await notes(second.request)).toEqual([{ id: first.body.note_id, title: englishQuestion }]);
    await button.click();
    const note = "/notes/" + first.body.note_id;
    await expect(page.getByRole("link", { name: "Open note" })).toHaveAttribute("href", note);
    expect(await notes(stranger.request)).toEqual([]);
    expect((await stranger.request.get(API + "/me" + note)).status()).toBe(404);
    await stranger.goto(note);
    await expect(stranger.getByRole("alert")).toHaveText("This note is unavailable.");

    const replacement = execFileSync("uv", ["run", "--locked", "python", "-c",
      "import sys; from api.tests.test_library import make_pdf; sys.stdout.buffer.write(make_pdf('Replacement edition covers scheduler basics.'))"],
    { cwd: ".." });
    const revision = (await (await admin.request.get(API + pdf.endpoint)).json()).revision;
    const reprocessed = await admin.request.post(API + pdf.endpoint + "/reprocess", { multipart: {
      expected_revision: String(revision),
      file: { name: "replacement.pdf", mimeType: "application/pdf", buffer: replacement },
    } });
    expect(reprocessed.status(), await reprocessed.text()).toBe(201);
    const newer = adminPath(pdf.id, 2);
    await expect.poll(async () => (await (await admin.request.get(API + newer)).json()).job.status).toBe("ready");
    await publishViaApi(admin.request, newer);
    const latest = await second.request.get(API + "/resources/" + pdf.id + "/versions/2/pages/1");
    expect((await latest.json()).passage.text).toContain("Replacement edition");
    await login(fresh);
    await fresh.goto("/notes");
    await fresh.locator(".notes-list a").click();
    await expect(fresh).toHaveURL(note);
    await expect(fresh.locator(".note-text")).toHaveText(answer.text);
    const originalLink = fresh.locator(".source-chip");
    await expect(originalLink).toHaveAttribute("href", readPath(pdf.id));
    await fresh.reload();
    await originalLink.click();
    await expect(fresh).toHaveURL(readPath(pdf.id));
    const image = fresh.getByRole("img", { name: "Physical page 2" });
    await expect(image).toBeVisible();
    const imagePath = await image.getAttribute("src");
    expect((await (await fresh.request.get(imagePath!)).body()).equals(await originalImage.body())).toBe(true);

    const intent = { kind: "save_note", conversation_id: conversation, message_id: answer.messageId };
    const pending = await second.request.post(API + "/actions", { data: intent });
    expect(pending.status(), await pending.text()).toBe(201);
    const pendingBody = await pending.json();
    const prior = await (await admin.request.get(API + pdf.endpoint)).json();
    const revoke = await admin.request.post(API + pdf.endpoint + "/actions/revoke", {
      data: { expected_revision: prior.revision },
    });
    expect(revoke.status(), await revoke.text()).toBe(204);
    const stale = await second.request.post(API + "/actions/" + pendingBody.id + "/confirm", {
      data: { expected_revision: pendingBody.revision },
    });
    expect(stale.status()).toBe(409);
    expect(await stale.json()).toEqual({ detail: "source_unavailable" });
    expect((await second.request.post(API + "/actions", { data: intent })).status()).toBe(409);
    const retry = await second.request.post(confirm, { data });
    expect(retry.status()).toBe(200);
    expect(await retry.json()).toEqual(first.body);
    expect(await notes(second.request)).toEqual([{ id: first.body.note_id, title: englishQuestion }]);
    await fresh.reload();
    await expect(fresh.getByRole("alert")).toContainText("This source or page is unavailable");
    await expect(fresh).toHaveURL(readPath(pdf.id));
    await fresh.goto(note);
    await expect(fresh.locator(".note-text")).toHaveText(answer.text);
    await expect(fresh.getByText("Original source unavailable.", { exact: false })).toBeVisible();
    await expect(fresh.locator(".source-chip")).toHaveCount(0);
    await capture(fresh, info, "withdrawn-source");
  } finally {
    await Promise.all([admin.close(), second.close(), stranger.close(), fresh.close()]);
  }
});

for (const [size, preset] of [
  ["desktop", screenFor("03-reader")],
  ["mobile", screenFor("12-mobile-note")],
  ["narrow", { viewport: { width: 360, height: 740 }, deviceScaleFactor: 1 }],
] as const) {
  test.describe("P05 " + size, () => {
    test.use(preset);
    test("exact preview, keyboard dismissal and private notes", async ({ browser, page: admin }, info) => {
      test.setTimeout(120000);
      const pdf = await studySource(admin);
      for (const [ar, dark] of [[true, true], [false, false], [false, true], [true, false]]) {
        const t = (en: string, arabic: string) => ar ? arabic : en;
        const variant = t("en", "ar") + (dark ? "-dark" : "-light");
        const page = await browser.newPage({ ...preset, baseURL: info.project.use.baseURL });
        try {
          await registerReader(page);
          await page.goto(readPath(pdf.id));
          await expect(page.getByRole("img", { name: /Physical page 2|الصفحة الفعلية 2/ })).toBeVisible();
          await appearance(page, ar, dark);
          if (size === "desktop") await page.locator(".paper-highlight").first().click();
          if (size !== "desktop") await page.locator(".chat-mobile-open").click();
          const { answer } = await ask(page, t(englishQuestion, arabicQuestion));
          const save = page.getByRole("button", { name: t("Save as note", "حفظ كملاحظة"), exact: true });
          if (size === "desktop") {
            expect(await page.locator(".reader-chat").boundingBox()).toMatchObject({ x: 978, width: 464 });
            await capture(page, info, "reader-" + variant);
          } else {
            expect(await page.locator(".chat-heading").boundingBox()).toMatchObject({ height: 68 });
          }
          const initial = await openPreview(page, ar);
          const preview = page.getByRole("region", { name: t("Private note preview", "معاينة ملاحظة خاصة") });
          const confirm = preview.getByRole("button", { name: t("Confirm save", "تأكيد الحفظ") });
          const cancel = preview.getByRole("button", { name: t("Cancel", "إلغاء"), exact: true });
          await expect(preview.locator(".note-title")).toHaveText(initial.payload.title);
          await expect(preview.locator(".note-text")).toHaveJSProperty("textContent", answer.text);
          await expect(preview.locator(".source-chip")).toHaveAttribute("href", readPath(pdf.id));
          await expect(preview.locator(".source-chip")).toContainText(t("Page 2", "صفحة 2"));
          await expect(preview.locator(".source-chip")).toContainText("v1");
          await expect(preview).toHaveCSS("padding", "16px");
          await expect(preview).toHaveCSS("border-radius", "18px");
          expect(await preview.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
          if (dark) {
            await expect(preview).toHaveCSS("background-color", "rgb(24, 45, 67)");
            await expect(preview).toHaveCSS("border-color", "rgb(56, 97, 95)");
          }
          await expect(confirm).toHaveCSS("min-height", "44px");
          await expect(cancel).toHaveCSS("min-height", "44px");
          await expect(preview.locator(".note-preview-actions")).toHaveCSS("gap", "10px");
          if (size === "mobile") expect((await preview.boundingBox())?.width).toBe(376);
          await confirm.scrollIntoViewIfNeeded();
          await capture(page, info, "preview-" + variant, false);
          expect(await notes(page.request)).toEqual([]);

          // Escape returns to the initiating control without closing the assistant.
          await page.keyboard.press("Escape");
          await expect(preview).toHaveCount(0);
          await expect(save).toBeFocused();
          if (size !== "desktop") await expect(page.getByRole("dialog")).toBeVisible();
          expect((await page.request.post(API + "/actions/" + initial.id + "/confirm", {
            data: { expected_revision: initial.revision },
          })).status()).toBe(409);
          expect(await notes(page.request)).toEqual([]);

          await openPreview(page, ar);
          await preview.getByRole("button", { name: t("Dismiss preview", "اقفل المعاينة") }).click();
          await expect(preview).toHaveCount(0);
          await openPreview(page, ar);
          await cancel.click();
          await expect(preview).toHaveCount(0);
          expect(await notes(page.request)).toEqual([]);

          const pending = await openPreview(page, ar);
          await preview.getByRole("button", { name: t("Edit note title", "عدّل عنوان الملاحظة") }).click();
          await expect(confirm).toBeDisabled();
          const title = t("Circular wait", "الانتظار الدائري");
          await preview.getByRole("textbox", { name: t("Title", "العنوان") }).fill(title);
          await preview.getByRole("button", { name: t("Update preview", "حدّث المعاينة") }).click();
          await expect(preview.locator(".note-title")).toHaveText(title);
          await expect(preview.getByRole("heading", {
            name: t("Private note preview", "معاينة ملاحظة خاصة"),
          })).toBeFocused();
          const fitsLog = await preview.evaluate(node =>
            node.clientHeight <= node.closest(".chat-log")!.clientHeight);
          if (!fitsLog) {
            // From the preview heading, tab past dismiss, edit and every source.
            for (let i = 0; i < 3 + initial.payload.citations.length; i++) {
              await page.keyboard.press("Tab");
            }
            await expect(confirm).toBeFocused();
          }
          await expect(confirm).toBeInViewport({ ratio: 1 });
          await expect(cancel).toBeInViewport({ ratio: 1 });
          expect((await page.request.post(API + "/actions/" + pending.id + "/confirm", {
            data: { expected_revision: pending.revision },
          })).status()).toBe(409);
          await capture(page, info, "edited-preview-" + variant, false);
          await confirm.click();
          const saved = page.getByRole("link", { name: t("Open note", "افتح الملاحظة") });
          await expect(saved).toBeFocused();
          await capture(page, info, "saved-" + variant, false);
          await saved.click();
          await expect(page.getByRole("heading", { name: title })).toBeVisible();
          await expect(page.locator(".note-text")).toHaveJSProperty("textContent", answer.text);
          await capture(page, info, "detail-" + variant);
          await page.locator(".notes-workspace").getByRole("link", { name: t("My notes", "ملاحظاتي") }).click();
          await expect(page.locator(".notes-list a")).toHaveText(title);
          await capture(page, info, "list-" + variant);
        } finally { await page.close(); }
      }
    });
  });
}
