import { useState, type FormEvent } from "react";
import { ActionLink, Button, Card, Field, StatusMessage } from "./ui";
import { Icon } from "./Icons";
import {
  seasons,
  type AcademicData,
  type Rules,
  type Save,
  type Translate,
} from "./academic";

const example: Rules = {
  scale: "4",
  pass_percent: "50",
  final_min_percent: "0",
  repeat: "latest",
  rounding: "none",
  bands: [
    { label: "F", minimum: "0", points: "0" },
    { label: "P", minimum: "50", points: "4" },
  ],
};

function PrivateRules({ rules, t }: { rules: Rules; t: Translate }) {
  const [bands, setBands] = useState(rules.bands);
  const [pass, setPass] = useState(rules.pass_percent);
  function change(index: number, field: string, value: string) {
    setBands(
      bands.map((band, i) =>
        i === index ? { ...band, [field]: value } : band,
      ),
    );
  }
  return (
    <fieldset>
      <legend>{t("Private grading rules", "لائحتك الخاصة")}</legend>
      <p>
        {t(
          "Check the example against your own scale. Only you can see these rules.",
          "راجع المثال حسب لائحتك. القواعد دي ظاهرة ليك بس.",
        )}
      </p>
      <div className="fields">
        <Field label={t("GPA scale", "سلم المعدل")}>
          <input
            name="scale"
            type="number"
            dir="ltr"
            required
            min="0.0001"
            step="0.0001"
            defaultValue={rules.scale}
          />
        </Field>
        <Field label={t("Pass %", "نسبة النجاح")}>
          <input
            name="pass_percent"
            type="number"
            dir="ltr"
            required
            min="0.01"
            max="100"
            step="0.01"
            value={pass}
            onChange={(e) => {
              const index = bands.findIndex((b) => b.minimum === pass);
              if (index > 0) change(index, "minimum", e.target.value);
              setPass(e.target.value);
            }}
          />
        </Field>
        <Field label={t("Final minimum %", "الحد الأدنى للنهائي ٪")}>
          <input
            name="final_min_percent"
            type="number"
            dir="ltr"
            required
            min="0"
            max="100"
            step="0.01"
            defaultValue={rules.final_min_percent}
          />
        </Field>
        <Field label={t("Retakes", "الإعادة")}>
          <select name="repeat" defaultValue={rules.repeat}>
            <option value="latest">{t("Latest", "الأحدث")}</option>
            <option value="highest">{t("Highest", "الأعلى")}</option>
            <option value="all">{t("All attempts", "كل المحاولات")}</option>
          </select>
        </Field>
        <Field label={t("Rounding", "التقريب")}>
          <select name="rounding" defaultValue={rules.rounding}>
            <option value="none">{t("None", "بدون")}</option>
            <option value="half_up">{t("Half up", "النصف لأعلى")}</option>
          </select>
        </Field>
        {(["failure", "withdrawn", "incomplete"] as const).map((key, i) => (
          <Field key={key} label={[t("Failed credits", "ساعات الرسوب"), t("Withdrawals", "الانسحاب"),
            t("Incomplete courses", "المواد غير المكتملة")][i]}>
            <select name={key} defaultValue={rules.transcript?.[key] ?? ""}>
              <option value="">{t("Unknown", "غير محدد")}</option>
              <option value="exclude">{t("Exclude", "استبعاد")}</option>
              <option value="zero">{t("Count at zero", "احتساب بصفر")}</option>
            </select>
          </Field>
        ))}
        <Field label={t("Hurdle compensation", "تعويض الحد الأدنى")}>
          <select name="compensation" defaultValue={rules.transcript?.compensation ?? ""}>
            <option value="">{t("Unknown", "غير محدد")}</option>
            <option value="none">{t("Not allowed", "غير مسموح")}</option>
            <option value="official">{t("Official pass required", "بنجاح رسمي فقط")}</option>
          </select>
        </Field>
      </div>
      <p>
        {t(
          "Use unique grades and lower limits, including zero and the pass mark.",
          "اكتب تقديرات وحدود مختلفة، ومنها الصفر ودرجة النجاح.",
        )}
      </p>
      {bands.map((band, i) => (
        <div className="band" key={i}>
          <Field label={t("Grade", "التقدير")}>
            <input
              name="label"
              required
              dir="auto"
              maxLength={16}
              value={band.label}
              onChange={(e) => change(i, "label", e.target.value)}
            />
          </Field>
          <Field label={t("From %", "من ٪")}>
            <input
              name="minimum"
              required
              dir="ltr"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={band.minimum}
              onChange={(e) => change(i, "minimum", e.target.value)}
            />
          </Field>
          <Field label={t("Points", "النقاط")}>
            <input
              name="points"
              required
              dir="ltr"
              type="number"
              min="0"
              step="0.0001"
              value={band.points}
              onChange={(e) => change(i, "points", e.target.value)}
            />
          </Field>
          {bands.length > 2 && (
            <Button
              type="button"
              aria-label={t("Remove grade ", "احذف التقدير ") + band.label}
              onClick={() => setBands(bands.filter((_, j) => j !== i))}
            >
              <Icon name="close" size={18} />
            </Button>
          )}
        </div>
      ))}
      <Button
        type="button"
        disabled={bands.length >= 40}
        onClick={() =>
          setBands([...bands, { label: "", minimum: "", points: "" }])
        }
      >
        <Icon name="plus" size={18} />
        {t("Add grade", "أضف تقدير")}
      </Button>
    </fieldset>
  );
}

type Props = { data: AcademicData; t: Translate; save: Save; busy: boolean };

export function Onboarding({ data, t, save, busy }: Props) {
  const { departments, profile, terms } = data;
  const current = terms.find((term) => term.id === profile?.current_term_id);
  const universities = new Map(departments.map((d) => [d.university_id, d]));
  const [university, choose] = useState(
    current ? current.university_id : (departments[0]?.university_id ?? null),
  );
  const policy = university && universities.get(university)?.policy;
  const rules = current?.university_id === null ? current.rules : example;
  const date = new Date();
  const year = date.getFullYear() - Number(date.getMonth() < 8);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    const value = (name: string) => fields.get(name) || null;
    const points = fields.getAll("points");
    const minima = fields.getAll("minimum");
    const treatment = Object.fromEntries(["failure", "withdrawn", "incomplete", "compensation"]
      .map(key => [key, value(key)]));
    const personal = {
      transcript: rules.transcript || Object.values(treatment).some(Boolean)
        ? { ...rules.transcript, ...treatment } : null,
      scale: value("scale"),
      pass_percent: value("pass_percent"),
      final_min_percent: value("final_min_percent"),
      repeat: value("repeat"),
      rounding: value("rounding"),
      bands: fields.getAll("label").map((label, i) => ({
        label,
        points: points[i],
        minimum: minima[i],
      })),
    };
    const term = {
      university_id: university,
      academic_year: Number(value("academic_year")),
      season: value("season"),
      starts_on: value("starts_on"),
      ends_on: value("ends_on"),
      personal_rules: university ? null : personal,
    };
    if ((e.nativeEvent as SubmitEvent).submitter?.id === "prior-term") {
      await save("/me/terms", "POST", term);
      return;
    }
    await save("/me", "PATCH", {
      ...term,
      expected_revision: profile?.revision ?? 0,
      department_id: university ? Number(value("department")) : null,
      other_department: value("other"),
      year: Number(value("year")),
      target_gpa: value("target_gpa"),
      ...(!profile && {
        opening_credits: value("opening_credits") ?? "0",
        opening_gpa: value("opening_gpa"),
        opening_points: value("opening_points"),
        opening_cutoff: value("opening_cutoff"),
      }),
    });
  }

  return (
    <Card as="form" className="academic-card" onSubmit={submit}>
      {profile && (
        <p>
          {t(
            "Choose a new term when changing university or rules. Previous terms keep their grades and policies.",
            "اختار ترم جديد لو هتغيّر الجامعة أو اللائحة. درجات ولوائح الترمات السابقة محفوظة.",
          )}
        </p>
      )}
      <div className="fields">
        <Field label={t("University", "الجامعة")}>
          <select
            value={university ?? ""}
            onChange={(e) => choose(Number(e.target.value) || null)}
          >
            {[...universities.values()].map((d) => (
              <option key={d.university_id} value={d.university_id} dir="auto">
                {d.university}
              </option>
            ))}
            <option value="">{t("Other", "أخرى")}</option>
          </select>
        </Field>
        {university ? (
          <Field label={t("Department", "القسم")}>
            <select
              key={university}
              name="department"
              defaultValue={profile?.department_id ?? undefined}
            >
              {departments
                .filter((d) => d.university_id === university)
                .map((d) => (
                  <option key={d.id} value={d.id} dir="auto">
                    {d.faculty} · {d.name}
                  </option>
                ))}
            </select>
          </Field>
        ) : (
          <Field label={t("Department", "القسم")}>
            <input
              dir="auto"
              name="other"
              required
              maxLength={100}
              defaultValue={profile?.other_department ?? ""}
            />
          </Field>
        )}
        <Field label={t("Year of study", "الفرقة")}>
          <input
            name="year"
            type="number"
            dir="ltr"
            min="1"
            max="99"
            required
            defaultValue={profile?.year ?? 1}
          />
        </Field>
        <Field label={t("Academic year starts in", "سنة بداية العام الدراسي")}>
          <input
            name="academic_year"
            type="number"
            dir="ltr"
            min="1900"
            max="9999"
            required
            defaultValue={current?.academic_year ?? year}
          />
        </Field>
        <Field label={t("Term", "الترم")}>
          <select name="season" defaultValue={current?.season ?? "fall"}>
            {Object.entries(seasons(t)).map(([key, title]) => (
              <option key={key} value={key}>
                {title}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("Target GPA (optional)", "المعدل المستهدف (اختياري)")}>
          <input
            name="target_gpa"
            type="number"
            dir="ltr"
            min="0"
            step="0.0001"
            defaultValue={profile?.target_gpa ?? ""}
          />
        </Field>
      </div>
      {university ? (
        policy ? (
          <p>
            {policy.rules.transcript?.provenance === "demo" ? t("Demo policy", "لائحة تجريبية") :
              t("Institution policy", "لائحة الجامعة")} <bdi dir="ltr">v{policy.version}</bdi> ·{" "}
            {t("Scale", "السلم")} <bdi dir="ltr">{policy.rules.scale}</bdi> ·{" "}
            {t("Pass", "النجاح")} <bdi dir="ltr">{policy.rules.pass_percent}%</bdi>
          </p>
        ) : (
          <StatusMessage tone="error">{t("Policy unavailable", "اللائحة غير متاحة")}</StatusMessage>
        )
      ) : (
        <PrivateRules t={t} rules={rules} />
      )}
      <details open={!!profile?.opening_cutoff || window.location.hash === "#prior"}>
        <summary>{t("Term dates and prior terms", "تواريخ الترم وإضافة ترم سابق")}</summary>
        <p>{t("Enter both dates when using a balance cutoff. To add a prior term, choose its year, season and rules above.",
          "لو حددت تاريخ للرصيد، اكتب تاريخ البداية والنهاية. لإضافة ترم سابق اختار السنة والترم واللائحة فوق.")}</p>
        <div className="fields">
          <Field label={t("Term start", "بداية الترم")}><input type="date" dir="ltr" name="starts_on" /></Field>
          <Field label={t("Term end", "نهاية الترم")}><input type="date" dir="ltr" name="ends_on" /></Field>
          <Field label={t("Balance through", "الرصيد حتى تاريخ")}>
            <input type="date" dir="ltr" name="opening_cutoff" readOnly={!!profile} defaultValue={profile?.opening_cutoff ?? ""} />
          </Field>
        </div>
      </details>
      <fieldset>
        <legend>{t("Opening history", "الرصيد السابق")}</legend>
        <p>
          {t(
            "Optional totals before your first term. Saved once. A reported GPA is an estimate.",
            "إجماليات اختيارية قبل أول ترم. بتتحفظ مرة واحدة. المعدل المُدخل تقديري.",
          )}
        </p>
        <div className="fields">
          <Field label={t("Prior credits", "الساعات السابقة")}>
            <input
              readOnly={!!profile}
              name="opening_credits"
              type="number"
              dir="ltr"
              min="0"
              step="0.01"
              defaultValue={profile?.opening_credits ?? "0"}
            />
          </Field>
          <Field label={t("Current GPA at entry", "المعدل عند البداية")}>
            <input
              readOnly={!!profile}
              name="opening_gpa"
              type="number"
              dir="ltr"
              min="0"
              step="0.0001"
              defaultValue={profile?.opening_gpa ?? ""}
            />
          </Field>
          <Field label={t("Exact quality points", "النقاط التراكمية الدقيقة")}>
            <input
              readOnly={!!profile}
              name="opening_points"
              type="number"
              dir="ltr"
              min="0"
              step="0.000001"
              defaultValue={profile?.opening_points ?? ""}
            />
          </Field>
        </div>
      </fieldset>
      <div className="actions">
        <Button
          variant="primary"
          disabled={busy || (!!university && !policy)}
        >
          {t("Save and choose courses", "احفظ واختار المواد")}
        </Button>
        {profile && <Button id="prior-term" disabled={busy || (!!university && !policy)}>
          {t("Add term without changing profile", "أضف الترم من غير تغيير الملف")}
        </Button>}
        <ActionLink href="/dashboard">{t("Cancel", "إلغاء")}</ActionLink>
      </div>
    </Card>
  );
}
