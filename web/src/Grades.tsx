import { useEffect, useState } from "react";
import { explain, json, seasons, type Translate } from "./academic";
import { FinalCalculator } from "./FinalCalculator";
import { Icon } from "./Icons";
import { MarkEditor } from "./MarkEditor";
import { marksPath, type GradeProps, type Sheet } from "./marks";
import { Badge, Button, Card, PageHeading, StatusMessage } from "./ui";
import "./grades.css";

function Marks({ sheet, t, edit }: GradeProps & { edit: () => void }) {
  const { summary } = sheet;
  return (
    <Card className="marks">
      <div className="split">
        <h2>{t("Course marks", "درجات المادة")}</h2>
        <Button compact onClick={edit}>
          <Icon name="edit" size={18} />
          {sheet.components.length ? t("Edit marks", "تعديل الدرجات") : t("Enter marks", "تسجيل الدرجات")}
        </Button>
      </div>
      {!sheet.components.length && <p className="mark-row">
        {t("No marks saved. Enter the course total, coursework and one final exam.",
          "لسه مفيش درجات. سجّل مجموع المادة وأعمال السنة وامتحان نهائي واحد.")}
      </p>}
      <div>
        {sheet.components.map(c => (
          <div key={c.id} className={"mark-row" + (c.is_final ? " final-row" : "")}>
            <div className="split">
              <strong><bdi>{c.name}</bdi></strong>
              {c.earned !== null
                ? <bdi dir="ltr">{c.earned} / {c.maximum}</bdi>
                : <Badge muted>{c.state === "exempt" ? t("Exempt", "إعفاء") : t("Pending", "لسه مفيش درجة")}</Badge>}
            </div>
            <progress className="progress-track" dir="ltr" aria-label={c.name} value={c.earned ?? "0"}
              max={c.maximum} aria-hidden="true" />
          </div>
        ))}
      </div>
      {"earned" in summary && summary.courseworkMax !== "0" && <div className="split work-total">
        <strong>{summary.missing.length || summary.exempt.length
          ? t("Recorded coursework", "أعمال السنة المرصودة") : t("Coursework total", "مجموع أعمال السنة")}</strong>
        <bdi dir="ltr">{summary.earned} / {summary.courseworkMax}</bdi>
      </div>}
      <div className="grade-note">
        <Icon name="lock" size={16} />
        <small>{t("Your marks are private. Practice never changes your GPA.", "درجاتك خاصة بيك. التدريب مش بيغيّر معدلك.")}</small>
      </div>
    </Card>
  );
}

const id = Number(new URLSearchParams(window.location.search).get("enrollment"));

export function Grades({ t }: { t: Translate }) {
  const [sheet, setSheet] = useState<Sheet>();
  const [error, setError] = useState("");
  const [focus, edit] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    json<Sheet>(marksPath(id) + "/marks")
      .then(data => { if (active) setSheet(data); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, []);

  if (error) return <StatusMessage tone="error">
    {["unknown_enrollment", "official_only", "invalid_input"].includes(error)
      ? t("This course is unavailable. Choose an official enrollment.", "المادة دي مش متاحة. اختار مادة مسجلة رسمي.")
      : explain(error, t)}{" "}
    <a href="/dashboard">{t("Student dashboard", "لوحة الطالب")}</a>
  </StatusMessage>;
  if (!sheet) return <StatusMessage live>{t("Loading marks…", "جاري تحميل الدرجات…")}</StatusMessage>;
  const course = sheet.enrollment;
  return (
    <section className="grades">
      <div className="split grade-heading">
        <div>
          <PageHeading><bdi>{course.title}</bdi></PageHeading>
          <p>{seasons(t)[sheet.season]} · <bdi dir="ltr">{course.credits}</bdi> {t("credits", "ساعات معتمدة")} ·{" "}
            {course.requirement === "mandatory" ? t("Mandatory", "مادة إجبارية") : t("Elective", "مادة اختيارية")}</p>
        </div>
        <Badge><Icon name="policy" size={15} /> {t("Policy", "اللائحة")} <bdi dir="ltr">v{course.policy_snapshot.version}</bdi></Badge>
      </div>
      <div className="grade-section">
        <a href="/dashboard">{t("Dashboard", "لوحة الطالب")}</a>
        <strong>{t("Marks and target", "الدرجات والهدف")}</strong>
        <a href={"/library?course_id=" + course.course_id}>{t("Course resources", "مصادر المادة")}</a>
      </div>
      {focus === null ? <div className="grade-grid">
        <Marks sheet={sheet} t={t} edit={() => edit(0)} />
        <FinalCalculator key={sheet.revision} sheet={sheet} t={t} edit={edit} onSaved={setSheet} />
      </div> : <MarkEditor t={t} sheet={sheet} focus={focus} close={saved => {
        if (saved) setSheet(saved);
        edit(null);
        window.scrollTo(0, 0);
      }} />}
    </section>
  );
}
