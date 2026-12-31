import { useState, type FormEvent } from "react";
import { explain, json } from "./academic";
import { marksPath, type Component, type GradeProps, type Sheet } from "./marks";
import { Button, Card, Field, StatusMessage } from "./ui";
import { Icon } from "./Icons";

function blank(name: string, final = false): Component {
  return { name, is_final: final, earned: null, state: final ? "pending" : "graded",
    maximum: "", step: "1", minimum: "0" };
}

export function MarkEditor({ sheet, t, focus, close }: GradeProps & {
  focus: number;
  close: (saved?: Sheet) => void;
}) {
  const [rows, setRows] = useState<Component[]>(() => sheet.components.length
    ? sheet.components.map(({ name, is_final, earned, maximum, step, minimum, state }) =>
        ({ name, is_final, earned, maximum, step, minimum, state }))
    : [blank(t("Coursework", "أعمال السنة")), blank(t("Final exam", "الامتحان النهائي"), true)]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const total = new FormData(event.currentTarget).get("total");
    setBusy(true);
    setError("");
    try {
      const saved = await json<Sheet>(marksPath(sheet.enrollment.id) + "/marks", "PUT",
        { expected_revision: sheet.revision, total, components: rows });
      close(saved);
    } catch (e) {
      setError(e instanceof Error ? e.message : "offline");
    } finally {
      setBusy(false);
    }
  }

  const numeric = { type: "number", dir: "ltr", step: "0.0001", required: true, max: "99999999.9999" };
  return (
    <Card className="mark-editor">
      <h2>{t("Edit marks", "تعديل الدرجات")}</h2>
      <p>{t("Maxima must add up to the course total. Use multiples of the step for earned and maximum marks.",
        "مجموع الدرجات العظمى لازم يساوي مجموع المادة. الدرجة والعظمى لازم يكونوا من مضاعفات الخطوة.")}</p>
      <form onSubmit={save}>
        <Field label={t("Course total", "مجموع المادة")}>
          <input {...numeric} name="total" min="0.0001" defaultValue={sheet.total ?? ""} autoFocus={!focus} />
        </Field>
        {rows.map((row, i) => {
          const update = (values: Partial<Component>) =>
            setRows(rows.map((r, j) => j === i ? { ...r, ...values } : r));
          return (
            <fieldset key={i} disabled={busy}>
              <legend>{row.is_final ? t("Final exam", "الامتحان النهائي")
                : t("Component", "بند") + " " + (i + 1)}</legend>
              <div className="mark-fields">
                <Field label={t("Name", "الاسم")}>
                  <input dir="auto" required maxLength={100} value={row.name}
                    onChange={e => update({ name: e.target.value })} />
                </Field>
                <Field label={t("Status", "الحالة")}>
                  <select value={row.state} autoFocus={sheet.components[i]?.id === focus}
                    onChange={e => update({ state: e.target.value as Component["state"], earned: null })}>
                    <option value="graded">{t("Graded", "مرصودة")}</option>
                    <option value="pending">{t("Pending", "لسه مفيش درجة")}</option>
                    <option value="exempt">{t("Exempt", "إعفاء")}</option>
                  </select>
                </Field>
                <Field label={t("Earned", "الدرجة")}>
                  <input {...numeric} min="0" max={row.maximum} step={row.step || "any"}
                    disabled={row.state !== "graded"} value={row.earned ?? ""}
                    onChange={e => update({ earned: e.target.value })} />
                </Field>
                <Field label={t("Maximum", "العظمى")}>
                  <input {...numeric} min="0.0001" value={row.maximum}
                    onChange={e => update({ maximum: e.target.value })} />
                </Field>
                <Field label={t("Step", "الخطوة")}>
                  <input {...numeric} min="0.0001" max={row.maximum} value={row.step}
                    onChange={e => update({ step: e.target.value })} />
                </Field>
                <Field label={t("Minimum", "الحد الأدنى")}>
                  <input {...numeric} min="0" max={row.maximum} value={row.minimum}
                    onChange={e => update({ minimum: e.target.value })} />
                </Field>
                {!row.is_final && <Button type="button" compact onClick={() => setRows(rows.filter(r => r !== row))}>
                  {t("Remove", "حذف")}
                </Button>}
              </div>
            </fieldset>
          );
        })}
        {error && <StatusMessage tone="error">{error === "invalid_input"
          ? t("Check the total, steps, names and limits. No changes saved.",
              "راجع مجموع المادة والخطوات والأسماء وحدود الدرجات. التعديلات ماتحفظتش.")
          : explain(error, t)}</StatusMessage>}
        <div className="actions">
          <Button type="button" disabled={busy || rows.length >= 100}
            onClick={() => setRows([...rows.filter(r => !r.is_final), blank(""), ...rows.filter(r => r.is_final)])}>
            <Icon name="plus" size={18} />{t("Add component", "إضافة بند")}
          </Button>
          <Button disabled={busy} variant="primary">
            {busy ? t("Saving…", "جاري الحفظ…") : t("Save marks", "حفظ الدرجات")}
          </Button>
          <Button type="button" disabled={busy} onClick={() => close()}>{t("Cancel", "إلغاء")}</Button>
        </div>
      </form>
    </Card>
  );
}
