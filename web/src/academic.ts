import { request } from "./request";

export type Translate = (en: string, ar: string) => string;
export type Rules = {
  transcript?: {
    failure?: string; withdrawn?: string; incomplete?: string; compensation?: string;
    provenance?: string; source?: string;
  };
  scale: string;
  pass_percent: string;
  final_min_percent: string;
  repeat: string;
  rounding: string;
  bands: { minimum: string; label: string; points: string }[];
};
export type Department = {
  id: number;
  name: string;
  university: string;
  university_id: number;
  faculty: string;
  policy: { version: number; rules: Rules } | null;
};
export type Term = {
  starts_on: string | null;
  ends_on: string | null;
  id: number;
  academic_year: number;
  season: "fall" | "spring" | "summer";
  university_id: number | null;
  version: number;
  rules: Rules;
};
export type Profile = {
  revision: number;
  year: number;
  department_id: number | null;
  other_department: string | null;
  current_term_id: number;
  target_gpa: string | null;
  opening_gpa: string | null;
  opening_cutoff: string | null;
  opening_points: string | null;
  opening_credits: string;
};
export type Course = {
  id: number;
  code: string;
  title: string;
  department_id: number;
  revision: number;
  credits: string;
  archived: boolean;
  resource_count: number;
};
export type Enrollment = {
  id: number;
  code: string;
  title: string;
  course_id: number;
  term_id: number;
  credits: string;
  kind: string;
  requirement: string;
  attempt: number;
  official_grade: string | null;
};
export type AcademicData = {
  courses: Course[];
  departments: Department[];
  profile: Profile | null;
  terms: Term[];
  enrollments: Enrollment[];
};
export type Save = (
  url: string,
  method: string,
  body: object,
) => Promise<boolean>;

export function seasons(t: Translate) {
  return {
    fall: t("Fall", "الخريف"),
    spring: t("Spring", "الربيع"),
    summer: t("Summer", "الصيف"),
  };
}

export async function json<T>(
  url: string,
  method = "GET",
  body?: object,
): Promise<T> {
  const response = await request(url, method, body);
  if (response.status === 401) window.location.replace("/sign-in");
  const result = await response.json();
  if (!response.ok) throw new Error(result.detail);
  return result;
}

export async function loadAcademics(admin: boolean): Promise<AcademicData> {
  const [courses, departments, profile, terms, enrollments] = await Promise.all(
    [
      json<Course[]>("/courses"),
      json<Department[]>("/catalog"),
      admin ? null : json<Profile | null>("/me/academics"),
      admin ? [] : json<Term[]>("/me/terms"),
      admin ? [] : json<Enrollment[]>("/me/enrollments"),
    ],
  );
  return { courses, departments, profile, terms, enrollments };
}

export function explain(error: string, t: Translate) {
  const messages: Record<string, string> = {
    duplicate_term: t("You already have this term. Choose it from the catalog.", "الترم ده موجود. اختاره من دليل المواد."),
    term_overlap: t("Check the dates against your other terms.", "راجع التواريخ مع باقي الترمات."),
    invalid_retake: t("Use a course from the current institution.", "اختار مادة من الجامعة الحالية."),
    unknown_band: t("Use a grade from this policy.", "اختار تقدير من اللائحة دي."),
    duplicate_code: t(
      "This department already uses that code.",
      "الكود ده مستخدم في القسم.",
    ),
    stale: t(
      "Another change was saved. Refresh before trying again.",
      "البيانات اتغيرت. حدّث الصفحة الأول.",
    ),
    locked_term: t(
      "Choose a new term to change university or rules.",
      "اختار ترم جديد لتغيير الجامعة أو اللائحة.",
    ),
    opening_overlap: t(
      "Check both term dates. The term must follow your opening balance.",
      "راجع تاريخ بداية ونهاية الترم. لازم الترم يبدأ بعد تاريخ الرصيد السابق.",
    ),
    invalid_opening: t(
      "Check prior credits, GPA and quality points against the scale.",
      "راجع الساعات السابقة والمعدل والنقاط حسب السلم.",
    ),
    invalid_goal: t(
      "Target GPA exceeds the scale.",
      "المعدل المستهدف أعلى من السلم.",
    ),
    duplicate_attempt: t(
      "Already enrolled in this term. Refresh the list.",
      "المادة متسجلة في الترم ده. حدّث القائمة.",
    ),
    unknown_course: t(
      "Course unavailable. Refresh the list.",
      "المادة مش متاحة. حدّث القائمة.",
    ),
    policy_unavailable: t(
      "No policy available. Choose another institution.",
      "اللائحة مش متاحة. اختار جامعة تانية.",
    ),
    invalid_input: t(
      "Check your entries and grading thresholds.",
      "راجع البيانات وحدود التقديرات.",
    ),
  };
  return (
    messages[error] ??
    t(
      "Could not connect. Check the local service and retry.",
      "الاتصال فشل. راجع الخدمة وحاول تاني.",
    )
  );
}
