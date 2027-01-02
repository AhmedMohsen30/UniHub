import { useState } from "react";
import { explain, json, type Translate } from "./academic";
import { marksPath, targetLabel, targetStatus, type GradeProps, type Preview, type Sheet,
  type TargetChoice, type TargetResult } from "./marks";
import { Badge, Button, Card, Field, StatusMessage } from "./ui";
import { Icon } from "./Icons";

function Answer({ result, t }: { result: Preview; t: Translate }) {
  if (result.status === "impossible") return (
    <StatusMessage tone="error">
      <strong>{t("Target impossible", "الهدف غير ممكن")}</strong>
      <div>{t("Required", "المطلوب")} <bdi dir="ltr">{result.requiredFinal} / {result.finalMax}</bdi>
        {" · "}{t("Short by", "العجز")} <bdi dir="ltr">{result.shortfall}</bdi></div>
      {t("Choose a lower target or Just Pass.", "اختار هدف أقل أو النجاح بس.")}
    </StatusMessage>
  );
  return (
    <div className="score-panel">
      <b>{t("Required on the final exam", "المطلوب في الامتحان النهائي")}</b>
      <div className="score" dir="ltr">{result.requiredFinal} <span>/ {result.finalMax}</span></div>
      <div className="formula" dir="ltr">
        {result.targetPoints} − {result.earned} = <b>{result.gap}</b>
      </div>
      {result.passFloorApplied && <div>{t("The pass threshold takes priority.", "لازم تحقق درجة النجاح الأول.")}</div>}
      {result.minimumBinding ? <div>
        {t("The exam itself requires at least", "الحد الأدنى للفاينل نفسه")} <bdi dir="ltr">{result.finalMinimum}</bdi>
      </div> : result.requiredFinal !== result.gap && <div>{result.requiredFinal === "0"
        ? t("The target is already covered.", "درجاتك الحالية تكفي للهدف.")
        : t("The exam minimum, step and rounding apply.", "الحساب بيراعي الحد الأدنى والخطوة والتقريب.")}</div>}
    </div>
  );
}

function TargetAnswer({ result, t }: { result: TargetResult; t: GradeProps["t"] }) {
  return "requiredFinal" in result ? <Answer result={result} t={t} />
    : <StatusMessage>{targetStatus(result, t)}</StatusMessage>;
}

export function FinalCalculator({ sheet, t, edit, onSaved }: GradeProps & {
  edit: (id: number) => void; onSaved: (sheet: Sheet) => void;
}) {
  const [choice, setChoice] = useState("");
  const [option, setOption] = useState("");
  const [previewed, setPreviewed] = useState<{ target: TargetChoice; result: TargetResult }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { enrollment, summary, saved_target: saved } = sheet;
  const [changing, setChanging] = useState(!saved);
  const result = changing ? previewed?.result : saved?.result;
  const name = (id: number) => sheet.components.find(c => c.id === id)?.name;
  const clear = () => { setError(""); setPreviewed(undefined); };

  async function preview(target: TargetChoice) {
    clear();
    setBusy(true);
    try {
      const answer = await json<TargetResult>(marksPath(enrollment.id) + "/target", "POST",
        { ...target, revision: sheet.revision });
      setPreviewed({ target, result: answer });
    } catch (e) {
      setError(e instanceof Error ? e.message : "offline");
    } finally {
      setBusy(false);
    }
  }

  async function persist(method: "PUT" | "DELETE") {
    setError("");
    setBusy(true);
    try {
      const body = method === "PUT" && previewed
        ? { ...previewed.target, revision: sheet.revision }
        : { expected_revision: sheet.revision };
      onSaved(await json<Sheet>(marksPath(enrollment.id) + "/target", method, body));
    } catch (e) {
      setError(e instanceof Error ? e.message : "offline");
    } finally {
      setBusy(false);
    }
  }

  const goals = t("Target % or band", "النسبة أو التقدير");
  const pass = t("Just Pass", "النجاح بس");
  const s = "earned" in summary ? summary : null;
  return (
    <Card className="calculator">
      <div className="split">
        <h2>{t("Final calculator", "حاسبة الفاينل")}</h2>
        {result?.status === "attainable" && <Badge>
          <Icon name="available" size={15} /> {t("Target attainable", "الهدف متاح")}
        </Badge>}
      </div>
      {summary.status === "empty" && <p>{t("Enter your marks to calculate a final score.", "سجّل درجاتك علشان تحسب المطلوب في الفاينل.")}</p>}
      {summary.status === "unsupported" && <StatusMessage tone="error">
        {t("This grading policy is not supported.", "الحاسبة مش بتدعم اللائحة دي.")}
      </StatusMessage>}
      {s?.status === "complete" && <StatusMessage tone={s.passed ? "success" : "error"} live>
        <strong>{t("Actual result", "النتيجة الفعلية")} · {s.passed ? t("Passed", "ناجح") : t("Failed", "راسب")}</strong>
        <div><bdi dir="ltr">{s.actualPoints} / {sheet.total}</bdi> · {t("Points band", "تقدير المجموع")} <bdi>{s.actualBand}</bdi></div>
        {s.finalShortfall !== "0" && <div>{t("Below the final minimum by", "ناقص عن الحد الأدنى للفاينل")}
          {" "}<bdi dir="ltr">{s.finalShortfall}</bdi></div>}
      </StatusMessage>}
      {!!s?.exempt.length && <StatusMessage>
        {t("Revise the distribution for exempt components before calculating.",
          "عدّل توزيع الدرجات للبنود المعفاة قبل الحساب.")}
        {s.exempt.map(id => <Button key={id} compact onClick={() => edit(id)}><bdi>{name(id)}</bdi></Button>)}
      </StatusMessage>}
      {!!s?.missing.length && <StatusMessage live>
        {t("Missing marks. Enter the pending results first.", "في درجات ناقصة. سجّل النتائج المعلّقة الأول.")}
        <div className="actions">{s.missing.map(id => <Button key={id} compact onClick={() => edit(id)}>
          <Icon name="edit" size={16} /><bdi>{name(id)}</bdi>
        </Button>)}</div>
      </StatusMessage>}
      {s?.hurdles.map(h => <StatusMessage tone="error" key={h.id}>
        {s.status === "impossible" && <strong>{t("Target impossible", "الهدف غير ممكن")} · </strong>}
        <bdi>{name(h.id)}</bdi> · {t("Below the mandatory minimum by", "ناقص عن الحد الأدنى الإجباري")}
        {" "}<bdi dir="ltr">{h.shortfall}</bdi>. {t("The final cannot compensate.", "الفاينل مش هيعوّض النقص.")}
      </StatusMessage>)}
      {saved && !changing && <>
        <div className="split">
          <strong>{t("Saved target", "الهدف المحفوظ")} · <bdi>{targetLabel(saved.choice, t)}</bdi></strong>
          <div className="actions">
            {summary.status !== "unsupported" && <Button compact disabled={busy} onClick={() => {
              setChoice(""); setOption(""); clear(); setChanging(true);
            }}>{t("Change target", "غيّر الهدف")}</Button>}
            <Button compact disabled={busy} onClick={() => void persist("DELETE")}>{t("Clear target", "امسح الهدف")}</Button>
          </div>
        </div>
        <div role="status"><TargetAnswer result={saved.result} t={t} /></div>
      </>}
      {changing && summary.status !== "unsupported" && (summary.status !== "complete" || saved) && <>
        <div className="target-buttons">
          <Button disabled={busy} aria-pressed={choice === "target"} onClick={() => {
            setChoice("target"); setOption(""); clear();
          }}>{goals}</Button>
          <Button disabled={busy} aria-pressed={choice === "pass"} onClick={() => {
            setChoice("pass"); void preview({ kind: "just_pass" });
          }}>{pass}</Button>
        </div>
        {!choice && <p>{t("Choose a target or Just Pass to calculate.", "اختار هدف أو النجاح بس علشان تحسب المطلوب.")}</p>}
        {choice === "target" && <div className="goal">
          <Field label={t("Course target", "هدفك في المادة")}>
            <select disabled={busy} value={option} onChange={e => {
              const next = e.target.value;
              setOption(next);
              clear();
              if (next.startsWith("band:")) void preview({ kind: "band", value: next.slice(5) });
              else if (next && next !== "custom") void preview({ kind: "percent", value: next });
            }}>
              <option value="">{t("Choose", "اختار")}</option>
              <option value="custom">{t("Custom %", "نسبة تانية")}</option>
              <optgroup label={t("Percentage", "النسبة المستهدفة")}>
                {Array.from({ length: 11 }, (_, i) => 50 + 5 * i).map(n =>
                  <option key={n} value={n} dir="ltr">{n}%</option>)}
              </optgroup>
              <optgroup label={t("Grade band", "التقدير")}>
                {"bands" in summary && summary.bands.map(b => <option key={b} value={"band:" + b} dir="auto">{b}</option>)}
              </optgroup>
            </select>
          </Field>
          {option === "custom" && <form className="custom-goal" onSubmit={e => {
            e.preventDefault();
            void preview({ kind: "percent", value: String(new FormData(e.currentTarget).get("percent")) });
          }}>
            <Field label={t("Target %", "النسبة المطلوبة")}>
              <input name="percent" type="number" dir="ltr" min="0" max="100" step="0.01"
                required disabled={busy} onChange={clear} />
            </Field>
            <Button disabled={busy} variant="primary">{t("Calculate", "احسب")}</Button>
          </form>}
        </div>}
        {previewed && <div role="status"><TargetAnswer result={previewed.result} t={t} /></div>}
        {(previewed || saved) && <div className="actions">
          {previewed && <Button variant="primary" disabled={busy} onClick={() => void persist("PUT")}>
            {t("Save target", "احفظ الهدف")}
          </Button>}
          {saved && <Button disabled={busy} onClick={() => { clear(); setChanging(false); }}>
            {t("Cancel change", "إلغاء التغيير")}
          </Button>}
        </div>}
      </>}
      {busy && <StatusMessage live>{t("Please wait…", "لحظة…")}</StatusMessage>}
      {error && <StatusMessage tone="error">{explain(error, t)}{" "}
        {error === "stale" && <Button compact onClick={() => window.location.reload()}>{t("Reload", "تحديث")}</Button>}
      </StatusMessage>}
      {s && <div className="grade-note">
        <Icon name="info" size={18} />
        <small><span>{t("Pass", "درجة النجاح")} <bdi dir="ltr">{s.passPoints} / {sheet.total}</bdi></span>
          {" · "}<span>{t("Final minimum", "الحد الأدنى للفاينل")} <bdi dir="ltr">{s.finalMinimum} / {s.finalMax}</bdi></span>
          <br />{t("Step", "الخطوة")} <bdi dir="ltr">{s.step}</bdi>
          {" · "}{s.rounding === "none" ? t("No rounding", "من غير تقريب")
            : t("Total rounded to whole points, half up", "المجموع لأقرب درجة صحيحة، والنصف لأعلى")}</small>
      </div>}
    </Card>
  );
}
