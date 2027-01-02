import { expect, type Page } from "@playwright/test";
import { API, registerReader } from "./library-support";

export async function transcript(page: Page, opening?: "missing" | "estimated") {
  await registerReader(page);
  const [dept] = await (await page.request.get(API + "/catalog")).json();
  const profile = await page.request.patch(API + "/me", { data: {
    department_id: dept.id, university_id: dept.university_id, academic_year: 2026,
    season: "spring", year: 2, expected_revision: 0, target_gpa: "3.70",
    ...(opening && { opening_credits: "5", opening_cutoff: "2027-01-15",
      starts_on: "2027-02-01", ends_on: "2027-06-01",
      opening_gpa: opening === "estimated" ? "3.6" : null }),
  } });
  expect(profile.status(), await profile.text()).toBe(200);
  if (opening) return;
  const term = (await profile.json()).current_term_id;
  for (const code of ["CS301", "CS302"]) {
    const [course] = await (await page.request.get(API + "/courses?q=" + code)).json();
    const res = await page.request.post(API + "/me/enrollments", { data: {
      term_id: term, course_id: course.id, course_revision: course.revision, credits: course.credits,
      requirement: code === "CS301" ? "mandatory" : "elective", kind: "official",
    } });
    expect(res.status(), await res.text()).toBe(201);
  }
  await page.goto("/gpa");
  for (const [code, grade] of [["CS301", "A"], ["CS302", "B"]]) {
    const row = page.locator(".gpa-row").filter({ hasText: code });
    await row.getByText("Record or correct result").click();
    await row.getByLabel("Official status").selectOption("passed");
    await row.getByLabel("Official grade").selectOption(grade);
    await row.getByRole("button", { name: "Save result" }).click();
    await expect(row.getByText("Included", { exact: true })).toBeVisible();
  }
  await expect(page.locator(".gpa-current .gpa-metric strong")).toHaveText("3.60");
}
