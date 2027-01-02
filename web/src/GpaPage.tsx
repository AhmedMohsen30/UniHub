import { useState, type FormEvent } from "react";
import { explain, json, seasons, type Term, type Translate } from "./academic";
import { describe, GpaMetric, type Summary } from "./GpaMetric";
import { Icon } from "./Icons";
import { useLibraryData } from "./library/data";
import { ActionLink, Badge, Button, Card, Field, PageHeading, StatusMessage } from "./ui";

type Source = { origin: string; source: string | null; version: number; university_id: number | null };
type Attempt = Source & {
  id: number; title: string; code: string; year: number; season: Term["season"];
  starts_on: string | null; ends_on: string | null;
  university: string | null; credits: string; points: string | null; included: boolean;
  revision: number; bands: string[]; grade: string | null; status: string; reason: string;
  retake: boolean; repeat: string; selection?: string; preview: boolean;
  calculated: { status: string; actualBand?: string; actualPoints?: string; total?: string;
    passed?: boolean; finalMinimum?: string; finalShortfall?: string };
};
type Report = {
  summary: Summary; attempts: Attempt[]; current: (Source & { bands: string[] }) | null;
  opening: { credits: string; points: string | null; gpa: string | null;
    cutoff: string | null; year: number; season: Term["season"] } | null;
  policies: { term_id: number; university_id: number | null; version: number }[];
  guidance: { limit: string; registered: string; over_limit: boolean; required: string[];
    reserved: string; elective_room: string; blocked: { course: string; needs: string[] }[] } | null;
};
type Audit = {
  legacy_unavailable: boolean;
  history: { revision: number; replaced_at: string; change: string;
    previous: { status: string | null; grade: string | null; policy: { version: number };
      components: { name: string; earned: string | null; maximum: string }[] } }[];
};

function label(row: Attempt, t: Translate) {
  return row.code + " · " + (row.retake ? t("Next retake", "إعادة قادمة") :
    seasons(t)[row.season] + " " + row.year);
}

function OutcomeFields({ row, t, preview = false }: { row: Attempt; t: Translate; preview?: boolean }) {
  const [status, setStatus] = useState(preview ? "passed" : row.status);
  return <div className="fields">
    <Field label={preview ? t("Assumed status", "الحالة المفترضة") : t("Official status", "الحالة الرسمية")}>
      <select name="status" value={status} onChange={e => setStatus(e.target.value)}>
        {["pending", "passed", "failed", "withdrawn", "incomplete"].map(s =>
          <option key={s} value={s}>{describe(s, t)}</option>)}
      </select>
    </Field>
    {["passed", "failed"].includes(status) && <Field label={preview ?
      t("Assumed grade", "التقدير المفترض") : t("Official grade", "التقدير الرسمي")}>
      <select name="grade" required={status === "passed"} defaultValue={preview ? "" : row.grade ?? ""}>
        <option value="">—</option>
        {row.bands.map(b => <option key={b} dir="auto">{b}</option>)}
      </select>
    </Field>}
  </div>;
}

function Versions({ id, t }: { id: number; t: Translate }) {
  const { data, error } = useLibraryData<Audit>("/me/enrollments/" + id + "/revisions");
  if (error) return <StatusMessage tone="error">{explain(error, t)}</StatusMessage>;
  if (!data) return <p>{t("Loading…", "جاري التحميل…")}</p>;
  return <>
    {data.legacy_unavailable && <p>{t("Earlier versions unavailable.", "النسخ الأقدم غير متاحة.")}</p>}
    {!data.history.length && <p>{t("No recorded edits.", "مفيش تعديلات مسجلة.")}</p>}
    <ol className="gpa-audit">{data.history.map(({ revision, replaced_at, previous: p, change }) =>
      <li key={revision}>
        <strong>{change === "marks" ? t("Before marks edit", "قبل تعديل الدرجات") :
          t("Before correction", "قبل تصحيح النتيجة")}</strong>{" · "}
        <bdi dir="ltr">{new Date(replaced_at).toLocaleString()}</bdi>
        <p>{describe(p.status ?? "pending", t)} <bdi>{p.grade}</bdi> · {t("Policy", "اللائحة")} <bdi>v{p.policy.version}</bdi></p>
        {p.components.map((part, i) => <small key={i}><bdi>{part.name}</bdi>{" "}
          <bdi dir="ltr">{part.earned ?? "—"} / {part.maximum}</bdi></small>)}
      </li>)}</ol>
  </>;
}

function ResultRow({ row: r, t, reload }: { row: Attempt; t: Translate; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [versions, toggle] = useState(false);
  const calc = r.calculated;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await json("/me/enrollments/" + r.id + "/result", "PUT", {
        expected_revision: r.revision, status: fields.get("status"), grade: fields.get("grade") || null,
      });
      reload();
    } catch (problem) {
      setError((problem as Error).message);
    } finally { setBusy(false); }
  }
  return <article className="gpa-row">
    <div className="split">
      <h3><bdi>{label(r, t)}</bdi> · <bdi>{r.title}</bdi></h3>
      <Badge muted={!r.included}>{r.included ? t("Included", "محسوبة") : t("Excluded", "مستبعدة")}</Badge>
    </div>
      <p>{r.starts_on && <><bdi dir="ltr">{r.starts_on} – {r.ends_on}</bdi> · </>}
        <bdi>{r.university ?? t("Other", "أخرى")}</bdi> · {describe(r.origin, t)} <bdi>v{r.version}</bdi>
      {r.source && <> · <bdi>{r.source}</bdi></>} · {describe(r.selection ?? r.repeat, t)}</p>
    <div className="split">
      <span>{describe(r.reason, t)}</span>
        <strong>{r.points !== null ? <>{t("Credits × points", "الساعات × النقاط")}{" "}
          <bdi dir="ltr">{r.credits} × {r.points}</bdi></> : <><bdi>{r.credits}</bdi> {t("credits", "ساعة")}</>}</strong>
    </div>
    {r.reason !== "self_study" && <>
      <small>{t("Recorded result", "النتيجة المسجلة")} · {describe(r.status, t)} <bdi>{r.grade}</bdi></small>
      {calc.status === "complete" ? <small>{t("From marks", "من الدرجات")} ·{" "}
        <bdi dir="ltr">{calc.actualPoints} / {calc.total} · {calc.actualBand}</bdi> · {describe(calc.passed ? "passed" : "failed", t)}
        {Number(calc.finalShortfall) > 0 && <> · {t("Final minimum", "حد الفاينل")} <bdi>{calc.finalMinimum}</bdi>
          {" · "}{t("Short by", "العجز")} <bdi>{calc.finalShortfall}</bdi></>}</small> :
        <small>{calc.status === "empty" ? t("No component marks", "من غير درجات تفصيلية") :
          t("Calculation incomplete", "الحساب غير مكتمل")}</small>}
      <details>
        <summary>{t("Record or correct result", "سجّل أو صحّح النتيجة")}</summary>
        <form className="editor" onSubmit={submit}>
          <p>{t("Copy your university result. For an older grade, enter its status and grade without component marks.",
            "انقل النتيجة الرسمية من جامعتك. للتقديرات القديمة اختار الحالة والتقدير من غير درجات تفصيلية.")}</p>
          <OutcomeFields row={r} t={t} />
          <div className="actions">
            <Button variant="primary" disabled={busy}>{t("Save result", "احفظ النتيجة")}</Button>
            <ActionLink href={"/grades?enrollment=" + r.id}>{t("Review marks", "راجع الدرجات")}</ActionLink>
            <Button type="button" onClick={() => toggle(!versions)} aria-expanded={versions}>
              {t("Revision history", "سجل التعديلات")}</Button>
          </div>
          {error && <StatusMessage tone="error">{explain(error, t)}</StatusMessage>}
          {versions && <Versions t={t} id={r.id} />}
        </form>
      </details>
    </>}
  </article>;
}

function WhatIf({ data, t }: { data: Report; t: Translate }) {
  const [id, choose] = useState(0);
  const [mode, change] = useState("replace");
  const [preview, show] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const options = data.attempts.filter(r => r.reason !== "self_study");
  const row = options.find(r => r.id === id);
  const policies = data.policies.filter(p => p.university_id === row?.university_id && p.version !== row?.version);
  async function run(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    show(null);
    try {
      show(await json<Report>("/me/gpa/scenarios", "POST", {
        goal: fields.get("goal") || null, future_credits: fields.get("credits"),
        attempts: row && mode !== "policy" ? [{ enrollment_id: row.id, retake: mode === "retake",
          status: fields.get("status"), grade: fields.get("grade") || null }] : [],
        policy_preview: row && mode === "policy" ? { enrollment_id: row.id, term_id: Number(fields.get("policy")) } : null,
      }));
    } catch (problem) { setError((problem as Error).message); }
    finally { setBusy(false); }
  }
  return <Card className="academic-card">
    <h2>{t("What if?", "ماذا لو؟")}</h2>
    <p>{t("Preview a goal or a different result. Your records stay unchanged.",
      "جرّب هدف أو نتيجة مختلفة. السجل المحفوظ هيفضل زي ما هو.")}</p>
    <form className="academic-card" onSubmit={run} onChange={() => { show(null); setError(""); }}>
      <fieldset disabled={busy}>
        <div className="fields">
          <Field label={t("GPA goal", "هدف المعدل")}>
            <input type="number" name="goal" dir="ltr" step=".0001" min="0" defaultValue={data.summary.goal ?? ""} />
          </Field>
          <Field label={t("New credits excluding retakes", "ساعات جديدة بدون الإعادات")}>
            <input type="number" name="credits" dir="ltr" step=".01" min="0" required defaultValue="0" />
          </Field>
        </div>
        {!!options.length && <Field label={t("Change an attempt (optional)", "تغيير محاولة (اختياري)")}>
          <select value={id} onChange={e => { choose(Number(e.target.value)); change("replace"); }}>
            <option value="0">{t("Keep current results", "احتفظ بالنتائج الحالية")}</option>
            {options.map(r => <option key={r.id} value={r.id}>{label(r, t)}</option>)}
          </select>
        </Field>}
        {row && <>
          <Field label={t("Scenario", "السيناريو")}>
            <select value={mode} onChange={e => change(e.target.value)}>
              <option value="replace">{t("Change this result", "تغيير النتيجة دي")}</option>
              {row.university_id === data.current?.university_id &&
                <option value="retake">{t("Retake under current rules", "إعادة باللائحة الحالية")}</option>}
              {!!policies.length && <option value="policy">{t("Preview a different policy", "معاينة لائحة تانية")}</option>}
            </select>
          </Field>
          {mode === "policy" ? <Field label={t("Policy version", "إصدار اللائحة")}>
            <select name="policy">{policies.map(p => <option key={p.term_id} value={p.term_id}>v{p.version}</option>)}</select>
          </Field> : <OutcomeFields key={id + mode} row={mode === "retake" ?
            { ...row, bands: data.current?.bands ?? [] } : row} t={t} preview />}
        </>}
      </fieldset>
      <Button variant="primary" disabled={busy}><Icon name="target" size={18} />{t("Preview scenario", "عاين السيناريو")}</Button>
    </form>
    {error && <StatusMessage tone="error">{explain(error, t)}</StatusMessage>}
    {preview && <div className="gpa-preview" role="status">
      <h3>{t("Preview only", "معاينة فقط")}</h3>
      {preview.summary.goal && <strong className="split">{describe(preview.summary.target.state, t)}{" "}
        <bdi dir="ltr">{preview.summary.target.average}</bdi></strong>}
      {row ? <GpaMetric summary={preview.summary} t={t} /> : <>
        {preview.summary.estimated && <Badge>{t("Estimate from entry GPA", "تقدير من معدل البداية")}</Badge>}
        <small>{t("Based on the counted results in your history.", "بناءً على النتائج المحسوبة في سجلك.")}</small>
      </>}
      {row && preview.attempts.map(r => <small key={r.id + String(r.retake)}>
        <bdi>{label(r, t)}</bdi> · <bdi>v{r.version}</bdi> · {describe(r.status, t)} <bdi>{r.grade}</bdi> ·{" "}
        {r.included ? t("Included", "محسوبة") : t("Excluded", "مستبعدة")} · {describe(r.reason, t)}
      </small>)}
    </div>}
  </Card>;
}

export function GpaPage({ t }: { t: Translate }) {
  const { data, error, refresh } = useLibraryData<Report>("/me/gpa");
  const [saved, setSaved] = useState(false);
  if (error) return <StatusMessage tone="error">{explain(error, t)}{" "}
    <Button onClick={() => refresh(n => n + 1)}>{t("Retry", "حاول تاني")}</Button></StatusMessage>;
  if (!data) return <StatusMessage live>{t("Loading history…", "جاري تحميل السجل…")}</StatusMessage>;
  const { current, opening, guidance: plan } = data;
  return <>
    <PageHeading>{t("GPA and history", "المعدل والسجل الدراسي")}</PageHeading>
    <div className="academics gpa-page">
      <div className="gpa-columns">
        <Card className="academic-card gpa-current">
          <div className="split"><h2>{t("Cumulative GPA", "المعدل التراكمي")}</h2>
            <span className="widget-icon"><Icon name="cap" /></span></div>
          <GpaMetric summary={data.summary} t={t} />
          {opening && <p>{t("Opening balance", "الرصيد السابق")} · {opening.cutoff ?
            <bdi dir="ltr">{opening.cutoff}</bdi> : <>{t("Before", "قبل")} {seasons(t)[opening.season]} <bdi>{opening.year}</bdi></>}
            {" · "}<bdi>{opening.credits}</bdi> {t("credits", "ساعة")} · {opening.points !== null ?
              <>{t("Exact points", "النقاط الدقيقة")} <bdi>{opening.points}</bdi></> :
              <>GPA <bdi>{opening.gpa ?? "—"}</bdi></>}</p>}
          <p>{t("Only recorded university results count. Practice and self-study are excluded.",
              "الحساب من النتائج الجامعية المسجلة بس. التدريب والدراسة الذاتية خارج المعدل.")}</p>
          <ActionLink primary href={current ? "#history" : "/onboarding"}>
            {current ? t("Review official results", "راجع النتائج الرسمية") : t("Set up profile", "إعداد الملف الدراسي")}
          </ActionLink>
        </Card>
        {current && <WhatIf data={data} t={t} key={data.attempts.map(r => r.revision).join("-")} />}
      </div>
      {current && <Card className="academic-card" id="history">
        <div className="split"><h2>{t("Attempt history", "سجل المحاولات")}</h2>
          <div className="actions">
            <ActionLink href="/onboarding#prior">{t("Add a prior term", "أضف ترم سابق")}</ActionLink>
            <ActionLink href="/academics">{t("Choose courses", "اختار المواد")}</ActionLink>
          </div>
        </div>
        {saved && <StatusMessage live tone="success">{t("Result saved", "تم حفظ النتيجة")}</StatusMessage>}
        {!data.attempts.length && <p>{t("No courses recorded yet.", "لسه مفيش مواد مسجلة.")}</p>}
        {data.attempts.map(r => <ResultRow key={r.id + "-" + r.revision} row={r} t={t}
          reload={() => { refresh(n => n + 1); setSaved(true); }} />)}
      </Card>}
      {current && <Card className="academic-card">
        <h2>{t("Current term credit guidance", "إرشادات ساعات الترم الحالي")}</h2>
        <p>{describe(current.origin, t)} <bdi>v{current.version}</bdi> · <bdi>{current.source}</bdi></p>
        {plan ? <>
          <div className="split"><strong>{t("Registered / limit", "المسجل / الحد الأقصى")} <bdi dir="ltr">{plan.registered} / {plan.limit}</bdi></strong>
            <strong>{t("Room for electives", "المتاح للاختياري")} <bdi>{plan.elective_room}</bdi></strong></div>
          {!!plan.required.length && <p>{t("Required courses", "مواد إجبارية")} · <bdi>{plan.required.join(", ")}</bdi>{" · "}
            {t("Credits reserved", "ساعات محجوزة")} <bdi>{plan.reserved}</bdi></p>}
          {plan.over_limit && <StatusMessage>{t("Above the limit including required courses.",
            "تخطيت الحد بعد حساب المواد الإجبارية.")}</StatusMessage>}
          {plan.blocked.map(b => <p key={b.course}><bdi>{b.course}</bdi> · {t("Prior pass needed in", "مطلوب نجاح سابق في")}{" "}
            <bdi>{b.needs.join(", ")}</bdi></p>)}
        </> : <p>{t("Prerequisites and credit limits unavailable.", "المتطلبات السابقة وحدود الساعات مش متاحة.")}</p>}
      </Card>}
    </div>
  </>;
}
