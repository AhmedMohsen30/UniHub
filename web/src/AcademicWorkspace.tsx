import { useEffect, useState, type FormEvent } from "react";
import {
  explain,
  json,
  loadAcademics,
  seasons,
  type AcademicData,
  type Course,
  type Save,
  type Translate,
} from "./academic";
import { Onboarding } from "./Onboarding";

type Props = { data: AcademicData; t: Translate; busy: boolean; save: Save };

function CourseEditor({
  data,
  t,
  save,
  busy,
  course,
  close,
}: Props & { course?: Course; close: () => void }) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    const ok = await save(
      course ? "/admin/courses/" + course.id : "/admin/courses",
      course ? "PATCH" : "POST",
      {
        ...fields,
        department_id: Number(fields.department_id),
        expected_revision: course?.revision,
      },
    );
    if (ok) close();
  }
  return (
    <form className="editor" onSubmit={submit}>
      <h2>
        {course
          ? t("Edit course", "تعديل المادة")
          : t("New course", "مادة جديدة")}
      </h2>
      <div className="fields">
        <label>
          {t("Course code", "كود المادة")}
          <input
            name="code"
            dir="ltr"
            required
            maxLength={24}
            defaultValue={course?.code}
          />
        </label>
        <label>
          {t("Course title", "اسم المادة")}
          <input
            name="title"
            dir="auto"
            required
            maxLength={160}
            defaultValue={course?.title}
          />
        </label>
        <label>
          {t("Department", "القسم")}
          <select
            name="department_id"
            required
            defaultValue={course?.department_id}
          >
            {data.departments.map((d) => (
              <option key={d.id} value={d.id} dir="auto">
                {d.university} · {d.faculty} · {d.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Credit hours", "الساعات المعتمدة")}
          <input
            name="credits"
            dir="ltr"
            type="number"
            min="0.01"
            max="9999.99"
            step="0.01"
            defaultValue={course?.credits ?? "3"}
            required
          />
        </label>
      </div>
      <div className="actions">
        <button disabled={busy} className="primary">
          {course
            ? t("Save changes", "حفظ التعديلات")
            : t("Publish course", "نشر المادة")}
        </button>
        <button type="button" onClick={close}>
          {t("Cancel", "إلغاء")}
        </button>
      </div>
    </form>
  );
}

function Selection({
  course,
  data,
  t,
  save,
  busy,
  close,
}: Props & { course: Course; close: () => void }) {
  const [kind, setKind] = useState("official");
  const credits = kind === "official" ? course.credits : "0";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const requirement = new FormData(e.currentTarget).get("requirement");
    if (
      await save("/me/enrollments", "POST", {
        course_id: course.id,
        course_revision: course.revision,
        term_id: data.profile?.current_term_id,
        kind,
        requirement,
        credits,
      })
    )
      close();
  }
  return (
    <form className="editor" onSubmit={submit}>
      <strong>
        <bdi>{course.code}</bdi> · <bdi>{course.title}</bdi>
      </strong>
      <div className="fields">
        <label>
          {t("Study mode", "نوع الدراسة")}
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="official">{t("Official", "رسمي")}</option>
            <option value="self_study">{t("Self-study", "دراسة ذاتية")}</option>
          </select>
        </label>
        <label>
          {t("Requirement", "تصنيف المادة")}
          <select name="requirement">
            <option value="mandatory">{t("Mandatory", "إجباري")}</option>
            <option value="elective">{t("Elective", "اختياري")}</option>
          </select>
        </label>
      </div>
      <p>
        {t("Credit hours", "الساعات المعتمدة")} · <bdi dir="ltr">{credits}</bdi>
        {kind === "self_study" && t(" · Excluded from GPA", " · خارج المعدل")}
      </p>
      <div className="actions">
        <button className="primary" disabled={busy}>
          {t("Enroll", "تسجيل المادة")}
        </button>
        <button type="button" onClick={close}>
          {t("Cancel", "إلغاء")}
        </button>
      </div>
    </form>
  );
}

function Catalog(props: Props & { admin: boolean }) {
  const { data, admin, busy, t, save } = props;
  const [editing, edit] = useState<Course | "new" | null>(null);
  const [query, search] = useState("");
  const close = () => edit(null);
  const matches = data.courses.filter((c) =>
    (c.code + " " + c.title).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className="panel">
      <div className="split">
        <h2>{t("Course catalog", "دليل المواد")}</h2>
        {admin && !editing && (
          <button
            disabled={!data.departments.length}
            className="primary"
            onClick={() => edit("new")}
          >
            {t("Add course", "إضافة مادة")}
          </button>
        )}
      </div>
      <p>
        {admin
          ? t(
              "Publish courses before the files are ready.",
              "تقدر تنشر المواد قبل تجهيز الملفات.",
            )
          : t(
              "Choose from any department, even if materials are still being collected.",
              "اختار من أي قسم حتى لو الملفات لسه بتتجمع.",
            )}
      </p>
      {editing === "new" && <CourseEditor {...props} close={close} />}
      <label>
        {t("Search by title or code", "ابحث بالاسم أو الكود")}
        <input
          type="search"
          dir="auto"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            close();
          }}
        />
      </label>
      {!matches.length && <p>{t("No courses found.", "مفيش مواد مطابقة.")}</p>}
      {matches.map((course) => {
        const registered = data.enrollments.some(
          (e) =>
            e.term_id === data.profile?.current_term_id &&
            e.course_id === course.id,
        );
        const dept = data.departments.find(
          (d) => d.id === course.department_id,
        );
        return (
          <article key={course.id}>
            <div className="split">
              <div>
                <strong>
                  <bdi dir="ltr">{course.code}</bdi> · <bdi>{course.title}</bdi>
                </strong>
                <small>
                  <bdi>{dept?.name}</bdi> · <bdi>{course.credits}</bdi>{" "}
                  {t("credits", "ساعة")} · {t("No files yet", "لسه مفيش ملفات")}
                </small>
              </div>
              {course.archived ? (
                <strong>{t("Archived", "مؤرشفة")}</strong>
              ) : admin ? (
                <div className="actions">
                  <button disabled={busy} onClick={() => edit(course)}>
                    {t("Edit", "تعديل")}
                  </button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      if (
                        window.confirm(
                          t(
                            "Archive this course? Existing enrollments will be preserved.",
                            "أرشفة المادة؟ التسجيلات السابقة هتفضل محفوظة.",
                          ),
                        )
                      ) {
                        if (
                          await save(
                            "/admin/courses/" + course.id + "/archive",
                            "POST",
                            { expected_revision: course.revision },
                          )
                        )
                          close();
                      }
                    }}
                  >
                    {t("Archive", "أرشفة")}
                  </button>
                </div>
              ) : registered ? (
                <strong className="eyebrow">{t("Enrolled", "مسجلة")}</strong>
              ) : (
                <button disabled={busy} onClick={() => edit(course)}>
                  {t("Choose", "اختيار")}
                </button>
              )}
            </div>
            {editing === course &&
              (admin ? (
                <CourseEditor {...props} close={close} course={course} />
              ) : (
                <Selection {...props} close={close} course={course} />
              ))}
          </article>
        );
      })}
    </section>
  );
}

function History({ data, t }: Props) {
  const { terms, enrollments, profile, departments } = data;
  const active = terms.find((term) => term.id === profile?.current_term_id);
  if (!active)
    return (
      <div className="panel">
        <h2>{t("Set up your first term", "جهّز أول ترم")}</h2>
        <p>
          {t(
            "Choose your university and grading rules, then enroll from the catalog.",
            "اختار الجامعة ولائحة الدرجات وبعدها سجّل موادك من الدليل.",
          )}
        </p>
        <a className="primary" href="/onboarding">
          {t("Set up profile", "إعداد الملف الدراسي")}
        </a>
      </div>
    );

  function termDetails(term: (typeof terms)[number]) {
    const university = departments.find(
      (d) => d.university_id === term.university_id,
    );
    const rows = enrollments.filter((e) => e.term_id === term.id);
    return (
      <div key={term.id}>
        <h2>
          {seasons(t)[term.season]}{" "}
          <bdi>
            {term.academic_year}–{term.academic_year + 1}
          </bdi>
        </h2>
        <p>
          <bdi>
            {term.university_id
              ? (university?.university ?? t("Unavailable", "غير متاحة"))
              : t("Other", "أخرى")}
          </bdi>{" "}
          · {t("Policy", "اللائحة")} <bdi>v{term.version}</bdi> ·{" "}
          {t("Pass", "النجاح")} <bdi>{term.rules.pass_percent}%</bdi>
        </p>
        {!rows.length && (
          <p>
            {t("No courses in this term yet.", "لسه مفيش مواد في الترم ده.")}
          </p>
        )}
        {rows.map((e) => (
          <article key={e.id}>
            <strong>
              <bdi>{e.code}</bdi> · <bdi>{e.title}</bdi>
            </strong>
            <small>
              {e.kind === "official"
                ? t("Official", "رسمي")
                : t("Self-study", "دراسة ذاتية")}{" "}
              ·{" "}
              {e.requirement === "mandatory"
                ? t("Mandatory", "إجباري")
                : t("Elective", "اختياري")}{" "}
              · <bdi>{e.credits}</bdi> {t("credits", "ساعة")} ·{" "}
              {t("Attempt", "المحاولة")} <bdi>{e.attempt}</bdi>{" "}
              {e.official_grade && <bdi>{e.official_grade}</bdi>}
            </small>
          </article>
        ))}
      </div>
    );
  }
  return (
    <section className="panel">
      <div className="split">
        <strong className="eyebrow">{t("Current term", "الترم الحالي")}</strong>
        <a href="/onboarding">
          {t("Edit profile or start term", "تعديل الملف أو بدء ترم")}
        </a>
      </div>
      {termDetails(active)}
      {terms.length > 1 && (
        <details>
          <summary>{t("Other terms", "باقي الترمات")}</summary>
          {terms.filter((term) => term !== active).map(termDetails)}
        </details>
      )}
    </section>
  );
}

export function AcademicWorkspace({
  admin,
  onboarding,
  t,
}: {
  admin: boolean;
  onboarding: boolean;
  t: Translate;
}) {
  const [data, setData] = useState<AcademicData | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    loadAcademics(admin)
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setError("offline");
      });
    return () => {
      active = false;
    };
  }, [admin]);

  const save: Save = async (url, method, body) => {
    setError("");
    setSaved(false);
    setBusy(true);
    try {
      await json(url, method, body);
      if (onboarding) {
        window.location.replace("/dashboard");
        return true;
      }
      setData(await loadAcademics(admin));
      setSaved(true);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "offline");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const props = data && { data, busy, t, save };
  return (
    <div className="academics">
      {error && (
        <div role="alert">
          {explain(error, t)}{" "}
          <button onClick={() => window.location.reload()}>
            {t("Reload", "تحديث")}
          </button>
        </div>
      )}
      {busy || (!data && !error) ? (
        <p role="status">{t("Please wait…", "لحظة…")}</p>
      ) : (
        saved && <p role="status">{t("Saved", "تم الحفظ")}</p>
      )}
      {props &&
        (onboarding ? (
          <Onboarding {...props} />
        ) : (
          <>
            {!admin && <History {...props} />}
            {(admin || data?.profile) && <Catalog {...props} admin={admin} />}
          </>
        ))}
    </div>
  );
}
