import { expect, type Page, type TestInfo } from "@playwright/test";
import { API, adminPath, attribution } from "../library-support";

export async function appearance(page: Page, ar: boolean, dark: boolean) {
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

export async function capture(page: Page, info: TestInfo, name: string, fullPage = true) {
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

export async function add(admin: Page, course: { id: number }, title: string, body: Buffer) {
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
