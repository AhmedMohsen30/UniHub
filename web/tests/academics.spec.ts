import { expect, test, type Page } from "@playwright/test";
import { loadEnvFile } from "node:process";

loadEnvFile("../.env.test");

async function register(page: Page, id: string) {
  await page.goto("/register");
  await page.getByLabel("Display name").fill("طالب Demo");
  await page.getByLabel("Email").fill(id + "@demo.example");
  await page.getByLabel("Password").fill("disposable-" + id);
  await page.getByRole("button", { name: "Create student account" }).click();
  await page.getByText("Set up profile").click();
}

test("empty publication, Other in summer, reload, transfer and archive", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  const id = "P01-" + Date.now();
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("admin@unihub.example");
  await page.getByLabel("Password").fill(process.env.UNIHUB_SEED_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Add course" }).click();
  await page.getByLabel("Course code").fill(id);
  await page.getByLabel("Course title").fill("Empty catalog course");
  await page.getByRole("button", { name: "Publish course" }).click();
  const course = page.locator("article").filter({ hasText: id });
  await expect(course).toContainText("No files yet");
  await course.getByText("Edit", { exact: true }).click();
  await page.getByLabel("Credit hours").fill("2.5");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(course).toContainText("2.50 credits");

  const student = await browser.newPage({
    viewport: { width: 360, height: 740 },
  });
  await register(student, id);
  await student.getByLabel("University").selectOption({ label: "Other" });
  await student.getByLabel("Department").fill("Design");
  await student.getByRole("combobox", { name: "Term" }).selectOption("summer");
  await student.getByLabel("Pass %").fill("57");
  await student.getByLabel("Prior credits").fill("12");
  await student.getByLabel("Current GPA").fill("3.2");
  await student.getByLabel("Target GPA").fill("3.5");
  await student.getByRole("button", { name: "Dark theme" }).click();
  await student.getByRole("button", { name: "العربية" }).click();
  await expect(student.getByText("لائحتك الخاصة")).toBeVisible();
  expect(
    await student.evaluate(() => document.documentElement.scrollWidth),
  ).toBe(360);
  await student.getByRole("button", { name: "English" }).click();
  await student.getByText("Save and choose courses").click();
  await student.getByLabel("Search by title or code").fill(id);
  await student.getByRole("button", { name: "Choose" }).click();
  await student.getByLabel("Requirement").selectOption("elective");
  await student.getByRole("button", { name: "Enroll" }).click();
  await expect(student.getByText("Enrolled", { exact: true })).toBeVisible();
  await student.reload();
  await expect(student.getByRole("heading", { name: /Summer/ })).toBeVisible();
  await expect(
    student.getByText(/Official · Elective · 2.50 credits/),
  ).toHaveCount(1);
  await expect(student.getByText("Enrolled", { exact: true })).toHaveCount(1);
  await expect(student.getByText("Add course")).toHaveCount(0);
  await student.getByText("Edit profile or start term").click();
  await student.getByLabel("University").selectOption({ index: 0 });
  await student.getByLabel("Department").selectOption({ index: 1 });
  await student.getByLabel("Academic year starts in").fill("2030");
  await student.getByRole("combobox", { name: "Term" }).selectOption("fall");
  await student.getByText("Save and choose courses").click();
  await student.getByText("Other terms").click();
  await expect(student.getByText("57%")).toBeVisible();
  await student.getByLabel("Search by title or code").fill("Operating Systems");
  await student.locator("article").filter({ hasText: "CS301" }).getByRole("button", { name: "Choose" }).click();
  await student.getByLabel("Study mode").selectOption("self_study");
  await student.getByRole("button", { name: "Enroll" }).click();
  await expect(
    student.getByText(/Self-study · Mandatory · 0.00 credits/),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await course.getByText("Archive", { exact: true }).click();
  await expect(course.getByText("Archived")).toBeVisible();
  await student.reload();
  await student.getByLabel("Search by title or code").fill(id);
  await expect(student.getByText("No courses found.")).toBeVisible();
  await student.getByText("Other terms").click();
  await expect(student.getByText(id)).toBeVisible();
  await student.getByRole("button", { name: "العربية" }).click();
  await expect(student.getByText("الترم الحالي")).toBeVisible();
  expect(
    await student.evaluate(() => document.documentElement.scrollWidth),
  ).toBe(360);
  await student.close();
});
