import { useEffect, useState } from "react";
import type { Translate } from "../academic";
import { json } from "../academic";
import { request } from "../request";

export type Source = {
  id: number; version: number; course_id: number; course: string; code: string;
  title: string; attribution: string; institution: string | null; institution_id: number | null;
  language: string; kind: string; level: string; format: "pdf" | "link";
  external_url: string | null; download: boolean; page_count: number;
  status: "draft" | "review" | "approved" | "published" | "superseded" | "revoked";
};
export type Locator = {
  page: number; ordinal: number; printed_label: string | null;
  chapter: string; topic: string; lesson: string;
};
export type Passage = Locator & { text: string };
export type Result = Source & { matches: (Locator & { excerpt: string })[] };
export type SearchResults = { items: Result[]; next_offset: number | null };
export type ReaderData = Source & {
  highlights: { text: string; boxes: number[][] }[];
  page: number; passage: Passage; outline: Locator[]; bookmarked: boolean;
};
export type JobStatus = "queued" | "running" | "ready" | "held" | "failed";
export type QueueItem = Source & { job_status: JobStatus; job_error: string | null };
export type ReviewData = Source & {
  warnings: Record<string, "text_missing" | "boilerplate">;
  revision: number; latest: boolean; pages: Passage[]; page_labels: (string | null)[];
  job: { status: JobStatus; error: string | null; attempts: number; retryable: boolean };
};
export type Bookmark = (Source | Pick<Source, "id" | "version" | "status">) & { page: number };

export const readerRoute = /^\/library\/(\d+)\/versions\/(\d+)\/pages\/(\d+)$/;
export const reviewRoute = /^\/admin\/resources\/(\d+)\/versions\/(\d+)$/;
export const sourcePath = (id: number, version: number) => `/resources/${id}/versions/${version}`;
export const revisionPath = (source: Pick<Source, "id" | "version">) => sourcePath(source.id, source.version);
export const bookmarkPath = (source: Pick<Source, "id" | "version">, page: number) =>
  "/me/library/bookmarks" + revisionPath(source).slice("/resources".length) + "/pages/" + page;
export const readerPath = (source: Pick<Source, "id" | "version">, page: number) =>
  "/library" + revisionPath(source).slice("/resources".length) + "/pages/" + page;
export const dashboardPath = (source: Pick<Source, "id" | "version">, page: number) =>
  "/dashboard?resource_id=" + source.id + "&version=" + source.version + "&page=" + page;
export const url = (path: string) => "/api/v1" + path;

export function options(t: Translate) {
  return {
    language: { en: t("English", "الإنجليزية"), ar: t("Arabic", "العربية") },
    level: {
      introductory: t("Introductory", "تمهيدي"), intermediate: t("Intermediate", "متوسط"),
      advanced: t("Advanced", "متقدم"),
    },
    kind: {
      lecture: t("Lecture", "محاضرة"), book: t("Book", "كتاب"),
      handout: t("Handout", "ملزمة"), reference: t("Reference", "مرجع"),
    },
    format: { pdf: "PDF", link: t("External link", "رابط خارجي") },
  };
}

export function labels(t: Translate) {
  return {
    draft: t("Draft", "مسودة"), review: t("In review", "قيد المراجعة"),
    approved: t("Approved", "تمت الموافقة"), published: t("Published", "منشور"),
    superseded: t("Earlier published version", "إصدار منشور سابق"),
    revoked: t("Revoked", "تم إلغاء النشر"),
    queued: t("Waiting for extraction", "في انتظار الاستخراج"),
    running: t("Extracting pages…", "جاري استخراج الصفحات…"),
    ready: t("Ready", "جاهز"), held: t("Needs review", "محتاج مراجعة"),
    failed: t("Extraction failed", "الاستخراج فشل"),
  };
}

export function libraryError(t: Translate, error: string) {
  const messages: Record<string, string> = {
    source_unavailable: t("This source or page is unavailable.", "المصدر أو الصفحة دي مش متاحة."),
    stale: t("This version changed. Reload and review it again.", "الإصدار اتغيّر. حدّث الصفحة وراجعه تاني."),
    pdf_required: t("Choose a PDF file.", "اختار ملف PDF."),
    pdf_or_link_required: t("Add a PDF or a valid link. Downloads require a PDF.", "ضيف ملف PDF أو رابط صالح. التنزيل محتاج ملف PDF."),
    pdf_too_large: t("Choose a PDF up to 20 MB.", "اختار ملف PDF حجمه أقصاه ٢٠ ميجابايت."),
    pdf_unreadable: t("The PDF could not be read. Retry or upload a readable copy.", "الملف مش مقروء. جرّب تاني أو ارفع نسخة مقروءة."),
    pdf_page_limit: t("The PDF must contain 1–300 pages.", "الملف لازم يكون من صفحة لحد ٣٠٠ صفحة."),
    pdf_text_limit: t("A page exceeds the extraction limit.", "في صفحة النص فيها أكبر من حد الاستخراج."),
    file_storage_unavailable: t("Academic file storage is unavailable.", "مساحة تخزين الملفات الدراسية مش متاحة."),
    invalid_metadata: t("Check the source metadata and use a valid HTTP or HTTPS address.", "راجع بيانات المصدر واستخدم رابط HTTP أو HTTPS صالح."),
    invalid_course: t("Choose an active course.", "اختار مادة متاحة."),
    invalid_institution: t("Choose an active institution.", "اختار جامعة متاحة."),
    invalid_transition: t("This action is unavailable for the current version.", "الإجراء ده مش متاح للإصدار الحالي."),
    newer_version_published: t("A newer version was already published.", "في إصدار أحدث اتنشر بالفعل."),
    text_missing: t("Some pages have no usable text. Upload a searchable copy or retry extraction.", "في صفحات من غير نص قابل للاستخدام. ارفع نسخة قابلة للبحث أو جرّب الاستخراج تاني."),
  };
  return messages[error] ?? t("Could not load or save the source. Try again.", "المصدر ما اتحمّلش أو ما اتحفظش. جرّب تاني.");
}

export function useLibraryData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    json<T>(path).then(
      result => { if (active) { setData(result); setError(""); } },
      (problem: Error) => { if (active) setError(problem.message); },
    );
    return () => { active = false; };
  }, [path, revision]);
  return { data, error, refresh };
}

export async function changeSource<T = void>(path: string, method: string, payload?: object): Promise<T> {
  const response = await request(path, method, payload);
  if (response.status === 401) window.location.replace("/sign-in");
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail);
  }
  return response.status === 204 ? undefined as T : response.json();
}
