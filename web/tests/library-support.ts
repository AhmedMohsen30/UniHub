import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { loadEnvFile } from "node:process";

loadEnvFile("../.env.test");
export const API = "/api/v1";
export const demoPdf = fileURLToPath(new URL("../../examples/p03-circular-wait.pdf", import.meta.url));
export const attribution = "Original UniHub synthetic example. No university affiliation.";

export const adminPath = (id: number, version = 1) => `/admin/resources/${id}/versions/${version}`;
export const readPath = (id: number, version = 1, page = 2) =>
  `/library/${id}/versions/${version}/pages/${page}`;

export async function signInAdmin(page: Page) {
  const session = await page.request.post(API + "/sessions", { data: {
    email: "admin@unihub.example", password: process.env.UNIHUB_SEED_PASSWORD!,
  } });
  expect(session.status(), await session.text()).toBe(200);
}

export async function registerReader(page: Page) {
  const session = await page.request.post(API + "/register", { data: {
    display_name: "سلمى Hassan", email: randomUUID() + "@demo.example", password: "disposable-library",
  } });
  expect(session.status(), await session.text()).toBe(201);
}

export async function createCourse(request: APIRequestContext) {
  const catalog = await request.get(API + "/catalog");
  expect(catalog.status()).toBe(200);
  const [department] = await catalog.json();
  const code = "P03-" + randomUUID().slice(0, 8).toUpperCase();
  const response = await request.post(API + "/admin/courses", { data: {
    title: "Operating Systems", code, department_id: department.id, credits: "3.00",
  } });
  expect(response.status(), await response.text()).toBe(201);
  const course = await response.json();
  return { id: course.id as number, code, institution: department.university as string,
    institutionId: department.university_id as number };
}

export async function publishViaApi(request: APIRequestContext, endpoint: string) {
  for (const action of ["approve", "publish"]) {
    const preview = await request.get(API + endpoint);
    expect(preview.status()).toBe(200);
    const { revision } = await preview.json();
    const response = await request.post(API + endpoint + "/actions/" + action, {
      data: { expected_revision: revision },
    });
    expect(response.status(), await response.text()).toBe(204);
  }
}

export function scanPdf() {
  const marks = "20 20 100 100 re f";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Contents 4 0 R >>",
    `<< /Length ${marks.length} >>\nstream\n${marks}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const entries = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return String(offset).padStart(10, "0") + " 00000 n \n";
  });
  const offset = pdf.length;
  pdf += "xref\n0 5\n0000000000 65535 f \n" + entries.join("") +
    `trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`;
  return Buffer.from(pdf);
}
