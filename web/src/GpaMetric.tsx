import type { Translate } from "./academic";
import { Badge, StatusMessage } from "./ui";
import "./gpa.css";

export type Summary = {
  gpa: string | null; goal: string | null; scale: string | null;
  credits: string; quality_points: string; earned_detailed: string; count: number;
  estimated: boolean; issues: string[]; origins: string[];
  target: { state: string; average?: string };
};

export function describe(key: string, t: Translate) {
  const words: Record<string, string> = {
    demo: t("Demo policy", "لائحة تجريبية"),
    verified: t("Verified policy", "لائحة موثّقة"),
    personal: t("Personal rules", "قواعد شخصية"),
    unknown: t("Unverified policy", "لائحة غير موثّقة"),
    unknown_result: t("Confirm the official grade and status", "أكّد التقدير والحالة الرسمية"),
    missing_rule: t("Policy incomplete", "قواعد الاحتساب ناقصة"),
    missing_opening: t("Prior credits have no GPA or points", "الساعات السابقة من غير معدل أو نقاط"),
    incompatible_scale: t("Different GPA scales need a conversion rule", "سلالم المعدل مختلفة ومحتاجة قاعدة تحويل"),
    grade_conflict: t("Grade and result disagree", "التقدير والنتيجة مش متوافقين"),
    unresolved_marks: t("Resolve the incomplete marks", "راجع الدرجات الناقصة"),
    unknown_compensation: t("Compensation rule unknown", "قاعدة التعويض غير معروفة"),
    hurdle: t("Required minimum missed", "الحد الأدنى مش متحقق"),
    pending: t("Awaiting official result", "في انتظار النتيجة الرسمية"),
    passed: t("Passed", "ناجح"), failed: t("Failed", "راسب"),
    withdrawn: t("Withdrawn", "منسحب"), incomplete: t("Incomplete", "غير مكتمل"),
    self_study: t("Self-study", "دراسة ذاتية"),
    compensated: t("Official compensation", "تعويض رسمي"),
    counted: t("Passing grade", "تقدير نجاح"),
    zero: t("Policy counts zero points", "اللائحة بتحسبها بصفر"),
    lower: t("Higher or later tied grade kept", "اتحسب الأعلى أو الأحدث عند التساوي"),
    replaced: t("Later result kept", "اتحسبت النتيجة الأحدث"),
    latest: t("Latest attempt", "المحاولة الأحدث"),
    highest: t("Highest points", "أعلى نقاط"),
    all: t("All attempts", "كل المحاولات"),
    required: t("Average needed", "المتوسط المطلوب"),
    met: t("Target met", "الهدف اتحقق"),
    infeasible: t("Target out of reach for these credits", "الهدف مش ممكن بالساعات دي"),
    unavailable: t("Unavailable", "غير متاح"),
  };
  return words[key] ?? words.unknown;
}

const display = (value: string) => value.split(".")[1]?.length > 2 ? value : Number(value).toFixed(2);

export function GpaMetric({ summary: s, t }: { summary: Summary; t: Translate }) {
  return <div className="gpa-metric">
    {s.gpa && s.scale ? <>
      <p><bdi dir="ltr"><strong>{s.gpa}</strong> / {display(s.scale)}</bdi></p>
      {s.goal && <div className="split"><span>{t("Target GPA", "المعدل المستهدف")}</span>
        <bdi dir="ltr">{display(s.goal)}</bdi></div>}
      <progress className="progress-track" dir="ltr" value={s.gpa} max={s.scale}
        aria-label={t("GPA on grading scale", "المعدل على سلم التقديرات")} />
    </> : s.issues.length ? <StatusMessage>
      <strong>{t("Review needed", "محتاج مراجعة")}</strong>
      {s.issues.map(issue => <div key={issue}>{describe(issue, t)}</div>)}
    </StatusMessage> : <p>{t("No counted credits yet.", "لسه مفيش ساعات محسوبة.")}</p>}
    {s.estimated && <Badge>{t("Estimate from entry GPA", "تقدير من معدل البداية")}</Badge>}
    <small>{t("Counted credits", "الساعات المحسوبة")} <bdi>{s.credits}</bdi>
      {" · "}{t("Quality points", "النقاط التراكمية")} <bdi>{s.quality_points}</bdi></small>
    {!!s.origins.length && <small>{s.origins.map(origin => describe(origin, t)).join(" · ")}</small>}
  </div>;
}
