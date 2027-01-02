import { useState, type ReactNode } from "react";
import { explain, json, seasons, type Enrollment, type Term, type Translate } from "./academic";
import { CampusArt } from "./CampusArt";
import { Icon } from "./Icons";
import { describe, GpaMetric, type Summary } from "./GpaMetric";
import { readerPath, useLibraryData, type Source } from "./library/data";
import { notePath } from "./library/NoteAction";
import { targetLabel, targetStatus, type SavedTarget } from "./marks";
import { ActionLink, Button, Card, StatusMessage } from "./ui";
import "./dashboard.css";

type Widget = "current-term" | "course-target" | "latest-resource" | "saved-notes" | "gpa";
type Layout = { revision: number; order: Widget[]; hidden: Widget[]; defaults: Widget[] };
type RecentSource = Source & { page?: number };
type Data = {
  gpa: Summary;
  gpa_exclusions: string[];
  layout: Layout;
  term: Term | null;
  enrollments: Enrollment[];
  targets: (SavedTarget & { enrollment_id: number; blocked_components: string[] })[];
  resource: Source | null;
  resume: RecentSource | null;
  notes: { id: number; title: string }[];
};

function titles(t: Translate): Record<Widget, string> {
  return {
    gpa: t("Cumulative GPA", "المعدل التراكمي"),
    "current-term": t("Current term", "الترم الحالي"),
    "course-target": t("Course target", "هدف المادة"),
    "latest-resource": t("Latest approved resource", "أحدث مصدر معتمد"),
    "saved-notes": t("Saved notes", "الملاحظات المحفوظة"),
  };
}

function LayoutEditor({ initial, t, onSave, onClose }: {
  initial: Layout; t: Translate; onSave: (layout: Layout) => void; onClose: () => void;
}) {
  const [order, setOrder] = useState(initial.order);
  const [hidden, setHidden] = useState(initial.hidden);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const labels = titles(t);
  function move(index: number, step: number) {
    const next = [...order];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    setOrder(next);
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      onSave(await json<Layout>("/me/dashboard", "PUT", {
        expected_revision: initial.revision, order, hidden,
      }));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "offline");
    } finally {
      setBusy(false);
    }
  }

  return <Card className="dashboard-editor" id="widget-editor" aria-labelledby="widget-editor-title">
    <h2 id="widget-editor-title">{t("Customize dashboard", "تخصيص اللوحة")}</h2>
    <ol>
      {order.map((id, index) => <li className="split" key={id}>
        <label className="widget-checkbox">
          <input type="checkbox" checked={!hidden.includes(id)} disabled={busy}
            onChange={e => setHidden(e.target.checked ? hidden.filter(key => key !== id) : [...hidden, id])} />
          {labels[id]}
        </label>
        <div className="actions">
          <Button compact type="button" disabled={busy} aria-disabled={index === 0}
            aria-label={t("Move up", "طلّع لفوق") + " · " + labels[id]}
            onClick={() => { if (index > 0) move(index, -1); }}>{t("Move up", "لفوق")}</Button>
          <Button compact type="button" disabled={busy} aria-disabled={index === order.length - 1}
            aria-label={t("Move down", "نزّل لتحت") + " · " + labels[id]}
            onClick={() => { if (index < order.length - 1) move(index, 1); }}>{t("Move down", "لتحت")}</Button>
        </div>
      </li>)}
    </ol>
    <div className="actions">
      <Button variant="primary" disabled={busy} onClick={() => void save()}>{t("Save layout", "احفظ ترتيب اللوحة")}</Button>
      <Button disabled={busy} onClick={() => { setOrder(initial.defaults); setHidden([]); }}>
        {t("Restore defaults", "رجّع الترتيب الأصلي")}
      </Button>
      <Button disabled={busy} onClick={onClose}>{t("Cancel", "إلغاء")}</Button>
    </div>
    {error && <StatusMessage tone="error">
      {explain(error, t)}{" "}
      {error === "stale" && <Button compact onClick={() => window.location.reload()}>{t("Reload", "تحديث")}</Button>}
    </StatusMessage>}
  </Card>;
}

const gradesLink = (id: number) => "/grades?enrollment=" + id;
const libraryLink = (course?: number) => course ? "/library?course_id=" + course : "/library";
const sourceLink = (source: RecentSource) =>
  source.format === "pdf" ? readerPath(source, source.page ?? 1) : libraryLink(source.course_id);

function WidgetLink({ href, children, calculator = false }: { href: string; children: ReactNode; calculator?: boolean }) {
  return <a className={calculator ? "calculator-link" : "widget-link"} href={href}>
    {children}<Icon name="arrow" size={17} />
  </a>;
}

function Widgets({ data, layout, t }: { data: Data; layout: Layout; t: Translate }) {
  const { term, enrollments, targets, resource, notes } = data;
  const firstOfficial = enrollments.find(row => row.kind === "official");
  const labels = titles(t);
  const contents: Record<Widget, ReactNode> = {
    gpa: <>
      <GpaMetric summary={data.gpa} t={t} />
      {!!data.gpa_exclusions.length && <small>{t("Excluded", "مستبعدة")} ·{" "}
        {data.gpa_exclusions.map(reason => describe(reason, t)).join(" · ")}</small>}
      <WidgetLink href="/gpa">{t("Review history and scenarios", "راجع السجل والسيناريوهات")}</WidgetLink>
    </>,
    "current-term": term ? <>
      <div className="split">
        <div className="widget-term-summary">
          <p className="widget-metric"><strong><bdi>{enrollments.length}</bdi></strong> {t("courses", "مواد")}</p>
          <p>{seasons(t)[term.season]} · <bdi dir="ltr">{term.academic_year}–{term.academic_year + 1}</bdi></p>
        </div>
        <WidgetLink href="/academics">{t("Manage courses", "إدارة المواد")}</WidgetLink>
      </div>
      {enrollments.length ? <ul className="widget-list">
        {enrollments.map(row => <li className="split" key={row.id}>
          <span><bdi dir="ltr">{row.code}</bdi> · <bdi>{row.title}</bdi></span>
          {row.kind === "official"
            ? <WidgetLink calculator href={gradesLink(row.id)}>{t("Calculator", "الحاسبة")}</WidgetLink>
            : <WidgetLink href={libraryLink(row.course_id)}>{t("Course resources", "مصادر المادة")}</WidgetLink>}
        </li>)}
      </ul> : <p>{t("No courses in this term yet.", "لسه مفيش مواد في الترم ده.")}</p>}
    </> : <>
      <p>{t("Set up your first term to see your courses.", "جهّز أول ترم علشان تشوف موادك.")}</p>
      <WidgetLink href="/onboarding">{t("Set up profile", "إعداد الملف الدراسي")}</WidgetLink>
    </>,
    "course-target": targets.length ? <ul className="widget-list target-list">
      {targets.map(({ enrollment_id, choice, result, blocked_components }) => <li key={enrollment_id}>
        <div className="split">
          <strong><bdi>{enrollments.find(row => row.id === enrollment_id)?.title}</bdi></strong>
          <WidgetLink href={gradesLink(enrollment_id)}>{t("Open calculator", "افتح الحاسبة")}</WidgetLink>
        </div>
        <div className="split widget-target-score">
          <div><p><bdi>{targetLabel(choice, t)}</bdi></p><strong>{targetStatus(result, t)}</strong></div>
          {"requiredFinal" in result && <bdi dir="ltr" className="widget-metric">
            <strong>{result.requiredFinal}</strong> / {result.finalMax}
          </bdi>}
          {result.status === "complete" && <bdi dir="ltr" className="widget-metric">
            <strong>{result.actualPoints}</strong> / {result.total} · {result.actualBand}
          </bdi>}
        </div>
        {result.status === "attainable" && <progress className="progress-track" max={result.finalMax} value={result.requiredFinal}
          aria-label={t("Required share of final points", "النسبة المطلوبة من درجة الفاينل")} />}
        {result.status === "impossible" && result.reason === "maximum" && <p>
          {t("Short by", "العجز")} <bdi dir="ltr">{result.shortfall}</bdi>
        </p>}
        {!!blocked_components.length && <p><bdi>{blocked_components.join(t(", ", "، "))}</bdi></p>}
      </li>)}
    </ul> : <>
      <p>{t("No course target saved.", "لسه مفيش هدف محفوظ لمادة.")}</p>
      <WidgetLink href={firstOfficial ? gradesLink(firstOfficial.id) : term ? "/academics" : "/onboarding"}>
        {firstOfficial ? t("Choose a target", "اختار هدف") :
          term ? t("Choose official courses", "اختار مواد رسمية") : t("Set up your term", "جهّز الترم")}
      </WidgetLink>
    </>,
    "latest-resource": resource ? <div className="widget-resource">
      <span className="widget-cover"><bdi>{resource.code}</bdi><Icon name="book" size={26} /></span>
      <div>
        <strong><bdi>{resource.title}</bdi></strong>
        <p><bdi>{resource.course}</bdi> · {t("Version", "الإصدار")} <bdi>{resource.version}</bdi></p>
        {resource.format === "link" && resource.external_url
          ? <a className="widget-link" href={resource.external_url} target="_blank" rel="noreferrer">
            {t("Open external link", "افتح الرابط الخارجي")} <span aria-hidden="true">↗</span>
          </a>
          : <WidgetLink href={sourceLink(resource)}>{t("Open reader", "افتح القارئ")}</WidgetLink>}
      </div>
    </div> : <>
      <p>{t("No published resources for this term yet.", "لسه مفيش مصادر منشورة للترم ده.")}</p>
      <WidgetLink href={libraryLink(enrollments[0]?.course_id)}>{t("Browse the library", "تصفّح المكتبة")}</WidgetLink>
    </>,
    "saved-notes": notes.length ? <>
      <ul className="widget-list">{notes.map(note => <li key={note.id}>
        <a href={notePath(note.id)}><bdi>{note.title}</bdi></a>
      </li>)}</ul>
      <WidgetLink href="/notes">{t("See all notes", "شوف كل الملاحظات")}</WidgetLink>
    </> : <>
      <p>{t("No private notes here yet.", "مفيش ملاحظات خاصة هنا لسه.")}</p>
      <WidgetLink href={resource ? sourceLink(resource) : "/library"}>
        {t("Find a source to study", "اختار مصدر تذاكر منه")}
      </WidgetLink>
    </>,
  };
  const icons = { "current-term": "book", "course-target": "target",
    "latest-resource": "bookmark", "saved-notes": "note", gpa: "cap" } as const;
  const visible = layout.order.filter(id => !layout.hidden.includes(id));
  return visible.length ? <div className="dashboard-grid">
    {visible.map(id => <Card key={id} data-widget={id} className="dashboard-widget" aria-labelledby={id + "-title"}>
      <h2 id={id + "-title"}><span className="widget-icon"><Icon name={icons[id]} /></span>{labels[id]}</h2>
      {contents[id]}
    </Card>)}
  </div> : <StatusMessage>{t("All widgets are hidden. Open Customize dashboard to show one.",
    "كل الأقسام مخفية. افتح تخصيص اللوحة علشان تظهر أي قسم.")}</StatusMessage>;
}

function dashboardQuery() {
  const current = new URLSearchParams(window.location.search);
  const query = new URLSearchParams();
  for (const key of ["resource_id", "version", "page"]) {
    const value = Number(current.get(key));
    if (!Number.isInteger(value) || value < 1 || value > 2147483647) return "";
    query.set(key, String(value));
  }
  return "?" + query;
}

export function Dashboard({ t, name }: { t: Translate; name: string }) {
  const { data, error, refresh } = useLibraryData<Data>("/me/dashboard" + dashboardQuery());
  const [layout, setLayout] = useState<Layout>();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const activeLayout = layout ?? data?.layout;
  const resume = data?.resume;
  const welcomeSource = resume ?? data?.resource;
  const date = new Date();
  const dateLabel = new Intl.DateTimeFormat(t("en", "ar-EG-u-nu-latn"), {
    weekday: "long", month: "long", day: "numeric",
  }).format(date);
  return <section className="student-dashboard">
    <div className="split dashboard-bar">
      <div className="dashboard-date">
        <Icon name="calendar" size={18} /><strong>{dateLabel}</strong>
        {data?.term && <span>{seasons(t)[data.term.season]}</span>}
      </div>
      {activeLayout && <Button id="customize-dashboard" compact aria-expanded={editing}
        aria-controls={editing ? "widget-editor" : undefined}
        onClick={() => { setEditing(!editing); setSaved(false); }}>
        <Icon name="settings" size={18} />{t("Customize dashboard", "تخصيص اللوحة")}
      </Button>}
    </div>
    <div className="dashboard-welcome">
      <CampusArt />
      <div className="dashboard-greeting">
        <h1>{t("Welcome,", "أهلًا،")} <bdi>{name}</bdi></h1>
        <p>{resume ? <><bdi>{resume.title}</bdi> · {t("Page", "صفحة")} <bdi>{resume.page}</bdi></>
          : welcomeSource ? <bdi>{welcomeSource.course}</bdi>
            : t("Pick up your university work here.", "كمّل دراستك من هنا.")}</p>
        <ActionLink primary href={welcomeSource ? sourceLink(welcomeSource) : "/library"}>
          <Icon name="book" size={18} />
          {resume ? t("Resume reading", "كمّل القراءة") : welcomeSource
            ? t("Study this course", "ذاكر المادة") : t("Open the library", "افتح المكتبة")}
        </ActionLink>
      </div>
    </div>
    {error && <StatusMessage tone="error">
      {t("Dashboard data could not load.", "بيانات اللوحة ما اتحمّلتش.")}{" "}
      <Button compact onClick={() => refresh(n => n + 1)}>{t("Retry", "حاول تاني")}</Button>
    </StatusMessage>}
    {!data && !error && <StatusMessage live>{t("Loading widgets…", "جاري تحميل اللوحة…")}</StatusMessage>}
    {activeLayout && editing && <LayoutEditor initial={activeLayout} t={t}
      onClose={() => { setEditing(false); document.getElementById("customize-dashboard")?.focus(); }}
      onSave={next => {
        setLayout(next); setEditing(false); setSaved(true);
        document.getElementById("customize-dashboard")?.focus();
      }} />}
    {saved && <StatusMessage live tone="success">{t("Layout saved", "تم حفظ ترتيب اللوحة")}</StatusMessage>}
    {data && activeLayout && !error && <Widgets data={data} layout={activeLayout} t={t} />}
  </section>;
}
