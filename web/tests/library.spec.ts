import { expect, test, type Page } from "@playwright/test";
import { API, adminPath, attribution, createCourse, demoPdf, readPath, registerReader, scanPdf, signInAdmin } from "./library-support";

async function draft(admin: Page, course: number, title: string, file?: typeof demoPdf | {
  name: string; mimeType: string; buffer: Buffer;
}) {
  await admin.getByRole("link", { name: "Resources", exact: true }).click();
  await admin.getByRole("button", { name: "Add resource" }).click();
  await admin.getByLabel("Source title").fill(title);
  await admin.getByLabel("Course", { exact: true }).selectOption(String(course));
  await admin.getByLabel("Attribution").fill(file ? attribution : "Synthetic link metadata for filter checks.");
  if (file) await admin.getByLabel("Academic PDF").setInputFiles(file);
  else {
    await admin.getByLabel("External URL").fill("https://example.invalid/study-reference");
    await admin.getByLabel("Source institution").selectOption({ index: 1 });
  }
  if (typeof file === "string") await admin.getByText("Allow PDF download after publication").click();
  await admin.getByRole("button", { name: "Create draft" }).click();
  await expect(admin.getByRole("heading", { name: "Resource review", exact: true })).toBeVisible();
  return Number(new URL(admin.url()).pathname.split("/")[3]);
}

test("reviews and publishes a physical PDF, browse-only link, and held scan", async ({ page: admin, browser }, info) => {
  test.setTimeout(90000);
  await signInAdmin(admin);
  const course = await createCourse(admin.request);
  await admin.goto("/admin");
  const student = await browser.newPage({ acceptDownloads: true });
  try {
    await registerReader(student);
    const title = "A circular wait " + course.code;
    const id = await draft(admin, course.id, title, demoPdf);
    await expect(admin.getByRole("button", { name: "Approve version 1" })).toBeVisible();
    await admin.getByRole("button", { name: "Next page" }).click();
    await expect(admin.getByAltText("Physical page 2")).toBeVisible();
    await admin.getByText("Extracted page text").click();
    await expect(admin.locator(".library-page-text")).toContainText("Circular wait means");
    await student.goto("/library?course_id=" + course.id + "&q=Circular+wait");
    await expect(student.getByText("No published sources match these filters.")).toBeVisible();
    await student.evaluate(() => document.fonts.ready);
    await student.screenshot({ path: info.outputPath("unpublished-search.png"), fullPage: true });
    const forbidden = await student.request.post(API + adminPath(id) + "/actions/publish",
      { data: { expected_revision: 2 } });
    expect(forbidden.status()).toBe(403);
    await admin.getByRole("button", { name: "Approve version 1" }).click();
    await expect(admin.getByRole("button", { name: "Publish version 1" })).toBeVisible();
    await student.reload();
    await expect(student.getByText("No published sources match these filters.")).toBeVisible();
    await admin.getByRole("button", { name: "Publish version 1" }).click();
    await expect(admin.getByRole("button", { name: "Revoke student access" })).toBeVisible();
    await student.reload();
    await expect(student.getByLabel("Subject")).toHaveValue(String(course.id));
    await student.getByRole("link", { name: /A circular wait · Page 2/ }).click();
    await expect(student).toHaveURL(readPath(id));
    await student.reload();
    const paper = student.getByAltText("Physical page 2");
    await expect.poll(() => paper.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await student.getByRole("textbox", { name: "Question" }).fill("Explain circular wait");
    await student.getByRole("button", { name: "Send", exact: true }).click();
    await expect(student.getByText("Generation is unavailable.")).toBeVisible();
    await expect(student.getByText("Search excerpts")).toBeVisible();
    await expect(student.locator(".chat-turn q")).toContainText("each process in a cycle");
    await expect(student.locator(".source-chip")).toHaveAttribute("href", readPath(id));
    await student.screenshot({ path: info.outputPath("search-excerpts.png"), fullPage: true });
    await student.getByRole("button", { name: "Text view" }).click();
    await expect(student.locator(".library-page-text")).toContainText("Circular wait means");
    await student.getByRole("button", { name: "Bookmark page" }).click();
    await expect(student.getByRole("button", { name: "Bookmark page" })).toHaveAttribute("aria-pressed", "true");
    const downloading = student.waitForEvent("download");
    await student.getByRole("link", { name: "Download PDF" }).click();
    expect((await downloading).suggestedFilename()).toBe(`unihub-${id}-v1.pdf`);
    await student.getByRole("button", { name: "Previous page" }).click();
    await expect(student.locator(".library-page-text")).toContainText("A process can hold a resource");
    await expect(student.getByText("Search excerpts")).toBeVisible();
    await student.getByRole("button", { name: "Next page" }).click();
    await expect(student.locator(".library-page-text")).toContainText("Circular wait means");

    await admin.getByText("Create a new version", { exact: true }).click();
    await admin.getByRole("button", { name: "Process new version" }).click();
    await expect(admin.getByRole("button", { name: "Approve version 2" })).toBeVisible();
    await admin.getByRole("button", { name: "Approve version 2" }).click();
    await admin.getByRole("button", { name: "Publish version 2" }).click();
    await expect(admin.getByRole("button", { name: "Revoke student access" })).toBeVisible();
    await student.goto("/library?saved=1");
    await student.getByRole("link", { name: "Open reader" }).click();
    await expect(student).toHaveURL(readPath(id));
    await expect(student.getByText("Earlier published version")).toBeVisible();
    await student.locator(".source-chip").click();
    await expect(student).toHaveURL(readPath(id));
    await expect(student.getByText("Earlier published version")).toBeVisible();
    await admin.goto(adminPath(id));
    await admin.getByRole("button", { name: "Revoke student access" }).click();
    await expect(admin.getByText("Revoked", { exact: true })).toBeVisible();
    await student.reload();
    await expect(student.getByRole("alert")).toContainText("This source or page is unavailable");
    await student.goto(readPath(id, 2));
    await expect(student.getByAltText("Physical page 2")).toBeVisible();
    await expect(student.getByText("This source is no longer available.")).toBeVisible();
    await expect(student.locator(".chat-turn q")).toHaveCount(0);
    await student.locator(".source-chip").click();
    await expect(student.getByRole("alert")).toContainText("This source or page is unavailable");

    const heldId = await draft(admin, course.id, "A scanned page " + course.code, {
      name: "scan.pdf", mimeType: "application/pdf", buffer: scanPdf(),
    });
    await expect(admin.getByRole("alert")).toContainText("Some pages have no usable text");
    await expect(admin.getByRole("button", { name: /Approve version/ })).toHaveCount(0);
    await admin.getByRole("button", { name: "Retry extraction" }).click();
    await expect(admin.getByText("Extraction attempts")).toBeVisible();
    await expect(admin.getByRole("alert")).toContainText("Some pages have no usable text");
    expect((await student.request.get(API + readPath(heldId, 1, 1).replace("/library", "/resources"))).status()).toBe(404);

    await draft(admin, course.id, "External reference " + course.code);
    await admin.getByRole("button", { name: "Send to review" }).click();
    await admin.getByRole("button", { name: "Approve version 1" }).click();
    await admin.getByRole("button", { name: "Publish version 1" }).click();
    await expect(admin.getByRole("button", { name: "Revoke student access" })).toBeVisible();
    await student.goto("/library");
    await student.getByLabel("Subject").selectOption(String(course.id));
    await student.getByLabel("Source institution").selectOption(String(course.institutionId));
    await student.getByLabel("Format", { exact: true }).selectOption("link");
    await student.getByLabel("Search title or source text").fill(course.code);
    await student.getByRole("button", { name: "Search library" }).click();
    await expect(student.getByText("Browse only", { exact: true })).toBeVisible();
    await expect(student.getByRole("link", { name: "Open external link" })).toHaveAttribute("href", "https://example.invalid/study-reference");
    await expect(student.getByRole("link", { name: "Open reader" })).toHaveCount(0);
    await student.reload();
    await expect(student.getByLabel("Source institution")).toHaveValue(String(course.institutionId));
    await student.evaluate(() => document.fonts.ready);
    await student.screenshot({ path: info.outputPath("browse-only-link.png"), fullPage: true });
    await student.getByRole("button", { name: "Bookmark link" }).click();
    await expect(student.getByRole("button", { name: "Remove bookmark" })).toBeVisible();
  } finally { await student.close(); }
});
