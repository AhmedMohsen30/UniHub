import { useEffect, useState, type FormEvent } from "react";
import { ActionLink, Badge, Button, Card, Field, StatusMessage } from "./ui";
import { Icon } from "./Icons";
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
        <Field label={t("Course code", "كود المادة")}>
          <input
            name="code"
            dir="ltr"
            required
            maxLength={24}
            defaultValue={course?.code}
          />
        </Field>
        <Field label={t("Course title", "اسم المادة")}>
          <input
            name="title"
            dir="auto"
            required
            maxLength={160}
            defaultValue={course?.title}
          />
        </Field>
        <Field label={t("Department", "القسم")}>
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
        </Field>
        <Field label={t("Credit hours", "الساعات المعتمدة")}>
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
        </Field>
      </div>
      <div className="actions">
        <Button disabled={busy} variant="primary">
          <Icon name="check" size={18} />
          {course
            ? t("Save changes", "حفظ التعديلات")
            : t("Publish course", "نشر المادة")}
        </Button>
        <Button type="button" onClick={close}>
          {t("Cancel", "إلغاء")}
        </Button>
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
  const available = data.terms.filter(term =>
    !data.enrollments.some(e => e.term_id === term.id && e.course_id === course.id));
  const credits = kind === "official" ? course.credits : "0";
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const requirement = fields.get("requirement");
    if (
      await save("/me/enrollments", "POST", {
        course_id: course.id,
        course_revision: course.revision,
        term_id: Number(fields.get("term")) || data.profile?.current_term_id,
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
        <bdi dir="ltr">{course.code}</bdi> · <bdi>{course.title}</bdi>
      </strong>
      <div className="fields">
        <Field label={t("Study mode", "نوع الدراسة")}>
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="official">{t("Official", "رسمي")}</option>
            <option value="self_study">{t("Self-study", "دراسة ذاتية")}</option>
          </select>
        </Field>
        <Field label={t("Requirement", "تصنيف المادة")}>
          <select name="requirement">
            <option value="mandatory">{t("Mandatory", "إجباري")}</option>
            <option value="elective">{t("Elective", "اختياري")}</option>
          </select>
        </Field>
        {data.terms.length > 1 && (
          <Field label={t("Enrollment term", "ترم التسجيل")}>
            <select name="term" defaultValue={available.find(term => term.id === data.profile?.current_term_id)?.id ?? available[0]?.id}>
              {available.map(term => <option key={term.id} value={term.id}>
                {seasons(t)[term.season]} · {term.academic_year}
              </option>)}
            </select>
          </Field>
        )}
      </div>
      <p>
        {t("Credit hours", "الساعات المعتمدة")} · <bdi dir="ltr">{credits}</bdi>
        {kind === "self_study" && t(" · Excluded from GPA", " · خارج المعدل")}
      </p>
      <div className="actions">
        <Button variant="primary" disabled={busy}>
          <Icon name="check" size={18} />
          {t("Enroll", "تسجيل المادة")}
        </Button>
        <Button type="button" onClick={close}>
          {t("Cancel", "إلغاء")}
        </Button>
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
    <Card className="academic-card">
      <div className="split">
        <h2>{t("Course catalog", "دليل المواد")}</h2>
        {admin && !editing && (
          <Button
            disabled={!data.departments.length}
            variant="primary"
            onClick={() => edit("new")}
          >
            <Icon name="plus" size={18} />
            {t("Add course", "إضافة مادة")}
          </Button>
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
      <Field label={t("Search by title or code", "ابحث بالاسم أو الكود")}>
        <input
          type="search"
          dir="auto"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            close();
          }}
        />
      </Field>
      {!matches.length && <StatusMessage live>{t("No courses found.", "مفيش مواد مطابقة.")}</StatusMessage>}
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
                  <bdi>{dept?.name}</bdi> · <bdi dir="ltr">{course.credits}</bdi>{" "}
                  {t("credits", "ساعة")} · {course.resource_count ? (
                    <a href="/admin/resources"><bdi>{course.resource_count}</bdi> {t("published resources", "مصدر منشور")}</a>
                  ) : t("No files yet", "لسه مفيش ملفات")}
                </small>
              </div>
              {course.archived ? (
                <Badge muted>{t("Archived", "مؤرشفة")}</Badge>
              ) : admin ? (
                <div className="actions">
                  <Button compact disabled={busy} onClick={() => edit(course)}>
                    <Icon name="edit" size={16} />
                    {t("Edit", "تعديل")}
                  </Button>
                  <Button
                    compact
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
                    <Icon name="archive" size={16} />
                    {t("Archive", "أرشفة")}
                  </Button>
                </div>
              ) : registered && data.terms.every(term =>
                data.enrollments.some(e => e.term_id === term.id && e.course_id === course.id)) ? (
                <Badge>{t("Enrolled", "مسجلة")}</Badge>
              ) : (
                <div className="actions">
                  {registered && <Badge>{t("Enrolled", "مسجلة")}</Badge>}
                  <Button compact disabled={busy} onClick={() => edit(course)}>
                    {registered ? t("Choose another term", "اختار ترم تاني") : t("Choose", "اختيار")}
                  </Button>
                </div>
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
    </Card>
  );
}

function History({ data, t }: Props) {
  const { terms, enrollments, profile, departments } = data;
  const active = terms.find((term) => term.id === profile?.current_term_id);
  if (!active)
    return (
      <Card className="academic-card">
        <h2>{t("Set up your first term", "جهّز أول ترم")}</h2>
        <p>
          {t(
            "Choose your university and grading rules, then enroll from the catalog.",
            "اختار الجامعة ولائحة الدرجات وبعدها سجّل موادك من الدليل.",
          )}
        </p>
        <div className="actions"><ActionLink primary href="/onboarding">
          {t("Set up profile", "إعداد الملف الدراسي")}
        </ActionLink></div>
      </Card>
    );

  function termDetails(term: (typeof terms)[number]) {
    const university = departments.find(
      (d) => d.university_id === term.university_id,
    );
    const rows = enrollments.filter((e) => e.term_id === term.id);
    return (
      <div className="term-details" key={term.id}>
        <h2>
          {seasons(t)[term.season]}{" "}
          <bdi dir="ltr">
            {term.academic_year}–{term.academic_year + 1}
          </bdi>
        </h2>
        <p>
          <bdi>
            {term.university_id
              ? (university?.university ?? t("Unavailable", "غير متاحة"))
              : t("Other", "أخرى")}
          </bdi>{" "}
          · {t("Policy", "اللائحة")} <bdi dir="ltr">v{term.version}</bdi> ·{" "}
          {t("Pass", "النجاح")} <bdi dir="ltr">{term.rules.pass_percent}%</bdi>
        </p>
        {!rows.length && (
          <p>
            {t("No courses in this term yet.", "لسه مفيش مواد في الترم ده.")}
          </p>
        )}
        {rows.map((e) => (
          <article key={e.id}>
            <strong>
              <bdi dir="ltr">{e.code}</bdi> · <bdi>{e.title}</bdi>
            </strong>
            <small>
              {e.kind === "official"
                ? t("Official", "رسمي")
                : t("Self-study", "دراسة ذاتية")}{" "}
              ·{" "}
              {e.requirement === "mandatory"
                ? t("Mandatory", "إجباري")
                : t("Elective", "اختياري")}{" "}
              · <bdi dir="ltr">{e.credits}</bdi> {t("credits", "ساعة")} ·{" "}
              {t("Attempt", "المحاولة")} <bdi dir="ltr">{e.attempt}</bdi>{" "}
              {e.official_grade && <bdi dir="ltr">{e.official_grade}</bdi>}
            </small>
            {e.kind === "official" && (
              <a className="calculator-link" href={"/grades?enrollment=" + e.id}>
                {t("Calculator", "الحاسبة")} <Icon name="arrow" size={17} />
              </a>
            )}
          </article>
        ))}
      </div>
    );
  }
  return (
    <Card className="academic-card">
      <div className="split">
        <Badge>{t("Current term", "الترم الحالي")}</Badge>
        <ActionLink href="/onboarding">
          {t("Edit profile or start term", "تعديل الملف أو بدء ترم")}
        </ActionLink>
      </div>
      {termDetails(active)}
      {terms.length > 1 && (
        <details>
          <summary>{t("Other terms", "باقي الترمات")}</summary>
          {terms.filter((term) => term !== active).map(termDetails)}
        </details>
      )}
    </Card>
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
        window.location.replace("/academics");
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
        <StatusMessage tone="error">
          {explain(error, t)}{" "}
          <Button compact onClick={() => window.location.reload()}>
            {t("Reload", "تحديث")}
          </Button>
        </StatusMessage>
      )}
      {busy || (!data && !error) ? (
        <StatusMessage live>{t("Please wait…", "لحظة…")}</StatusMessage>
      ) : (
        saved && <StatusMessage live tone="success">{t("Saved", "تم الحفظ")}</StatusMessage>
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
