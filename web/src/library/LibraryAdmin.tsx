import { useEffect, useState, type FormEvent } from "react";
import type { Course, Department, Translate } from "../academic";
import { Icon } from "../Icons";
import { ActionLink, Badge, Button, Card, Field, PageHeading, StatusMessage } from "../ui";
import { LibrarySelect, PagePaper, PageStepper, SourceStatus, institutions } from "./controls";
import {
  type Passage, type QueueItem, type ReviewData, type Source, changeSource, labels, libraryError,
  options, revisionPath, sourcePath, url, useLibraryData,
} from "./data";

const queuePath = "/admin/resources";
type Reference = Pick<Source, "id" | "version">;

function versionLabel(t: Translate, version: number) {
  return <>{t("Version", "الإصدار")} <bdi>{version}</bdi></>;
}

function goToReview(source: Reference) {
  window.location.assign("/admin" + revisionPath(source));
}

function Draft({ t }: { t: Translate }) {
  const courses = useLibraryData<Course[]>("/courses");
  const departments = useLibraryData<Department[]>("/catalog");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const names = options(t);
  const loadingError = courses.error || departments.error;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const fields = new FormData(event.currentTarget);
    const body = new FormData();
    const file = fields.get("file");
    if (file instanceof File && file.name) body.set("file", file);
    const fieldsObject = Object.fromEntries(fields);
    body.set("metadata", JSON.stringify({
      title: fieldsObject.title,
      course_id: Number(fieldsObject.course_id),
      institution_id: fieldsObject.institution_id ? Number(fieldsObject.institution_id) : null,
      language: fieldsObject.language, level: fieldsObject.level, kind: fieldsObject.kind,
      external_url: String(fieldsObject.external_url).trim() || null,
      attribution: fieldsObject.attribution,
      allow_download: fields.has("allow_download"),
    }));
    try { goToReview(await changeSource<Reference>(queuePath, "POST", body)); }
    catch (problem) { setError((problem as Error).message); setBusy(false); }
  }
  return <Card as="form" className="library-stack" onSubmit={submit}>
    <h2>{t("New resource draft", "مسودة مصدر جديدة")}</h2>
    {loadingError || !courses.data || !departments.data
      ? <SourceStatus t={t} error={loadingError} reload={() => {
        courses.refresh(n => n + 1);
        departments.refresh(n => n + 1);
      }} />
      : <>
        <div className="library-filter-grid">
          <Field label={t("Source title", "عنوان المصدر")}><input name="title" dir="auto" maxLength={180} required /></Field>
          <LibrarySelect label={t("Course", "المادة")} name="course_id" required
            choices={courses.data.filter(row => !row.archived).map(row => [row.id, row.code + " · " + row.title])}
            first={t("Choose a course", "اختار مادة")} />
          <LibrarySelect label={t("Source institution", "جامعة المصدر")} name="institution_id"
            choices={institutions(departments.data)} first={t("Independent source", "مصدر مستقل")} />
          <LibrarySelect label={t("Language", "اللغة")} name="language" choices={Object.entries(names.language)} />
          <LibrarySelect label={t("Level", "المستوى")} name="level" choices={Object.entries(names.level)} />
          <LibrarySelect label={t("Resource type", "نوع المصدر")} name="kind" choices={Object.entries(names.kind)} />
          <Field label={t("Attribution", "بيانات النسبة للمصدر")}>
            <input name="attribution" dir="auto" maxLength={500} required />
          </Field>
          <Field label={t("Academic PDF", "ملف PDF دراسي")} hint={t("Up to 20 MB and 300 pages", "لحد ٢٠ ميجابايت و٣٠٠ صفحة")}>
            <input type="file" name="file" accept="application/pdf,.pdf" />
          </Field>
          <Field label={t("External URL", "رابط خارجي")} hint={t("A link by itself is browse-only.", "الرابط لوحده هيكون للتصفح فقط.")}>
            <input name="external_url" type="url" dir="ltr" maxLength={2083} />
          </Field>
        </div>
        <label className="library-checkbox"><input type="checkbox" name="allow_download" />
          {t("Allow PDF download after publication", "اسمح بتنزيل الملف بعد النشر")}
        </label>
        {error && <StatusMessage tone="error">{libraryError(t, error)}</StatusMessage>}
        <div className="library-actions"><Button variant="primary" disabled={busy}>{t("Create draft", "أنشئ المسودة")}</Button></div>
      </>}
  </Card>;
}

export function LibraryAdmin({ t }: { t: Translate }) {
  const queue = useLibraryData<QueueItem[]>(queuePath);
  const [adding, setAdding] = useState(false);
  const names = labels(t);
  return <section className="library-stack">
    <div className="library-heading library-between">
      <div><PageHeading>{t("Resource review queue", "طابور مراجعة المصادر")}</PageHeading></div>
      <Button variant="primary" type="button" onClick={() => setAdding(!adding)} aria-expanded={adding}>
        <Icon name={adding ? "close" : "plus"} size={18} />{adding ? t("Close draft form", "اقفل نموذج المسودة") : t("Add resource", "ضيف مصدر")}
      </Button>
    </div>
    {adding && <Draft t={t} />}
    {queue.error || !queue.data
      ? <SourceStatus t={t} error={queue.error} reload={() => queue.refresh(n => n + 1)} />
      : <Card className="library-stack">
        {!queue.data.length && <StatusMessage>{t("No resources have been added.", "لسه مفيش مصادر مضافة.")}</StatusMessage>}
        {queue.data.map(item => <article className="library-between library-queue-item" key={`${item.id}-${item.version}`}>
          <div className="library-identity">
            <span className="library-tile library-tile-blue"><Icon name="policy" size={23} /></span>
            <div><h2 dir="auto">{item.title}</h2><p><bdi>{item.course}</bdi> · {versionLabel(t, item.version)}</p></div>
          </div>
          <div className="library-actions">
            <Badge muted>{names[item.status]}</Badge>
            {item.job_status !== "ready" && <Badge muted>{names[item.job_status]}</Badge>}
            <ActionLink href={"/admin" + revisionPath(item)}>{t("Open review", "افتح المراجعة")}</ActionLink>
          </div>
        </article>)}
      </Card>}
  </section>;
}

function OutlineEditor({ t, passage, onSave }: {
  t: Translate; passage: Passage; onSave: (fields: FormData) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    if (await onSave(new FormData(event.currentTarget))) setEditing(false);
    setBusy(false);
  }
  return <>
    <div className="library-between">
      <h3>{t("Suggested topics", "الموضوعات المقترحة")}</h3>
      <Button type="button" variant="icon" compact className="library-inline-action" onClick={() => setEditing(!editing)}
        aria-expanded={editing}>{editing ? t("Cancel", "إلغاء") : t("Edit", "عدّل")}<Icon name="edit" size={17} /></Button>
    </div>
    <div className="library-actions library-outline-tags">
      {Array.from(new Set([passage.chapter, passage.topic, passage.lesson])).map(label =>
        <Badge key={label}><bdi>{label}</bdi></Badge>
      )}
    </div>
    {editing && <form className="library-stack" onSubmit={submit}>
      <Field label={t("Chapter", "الفصل")}><input name="chapter" dir="auto" maxLength={180} defaultValue={passage.chapter} required /></Field>
      <Field label={t("Topic", "الموضوع")}><input name="topic" dir="auto" maxLength={180} defaultValue={passage.topic} required /></Field>
      <Field label={t("Lesson", "الدرس")}><input name="lesson" dir="auto" maxLength={180} defaultValue={passage.lesson} required /></Field>
      <Button variant="primary" disabled={busy}>{t("Save outline", "احفظ الفهرس")}</Button>
    </form>}
  </>;
}

export function ResourceReview({ t, resourceId, version }: { t: Translate; resourceId: number; version: number }) {
  const api = "/admin" + sourcePath(resourceId, version);
  const { data, error, refresh } = useLibraryData<ReviewData>(api);
  const [page, setPage] = useState(() => Number(new URLSearchParams(window.location.search).get("page")) || 1);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = data?.job.status === "running" || data?.job.status === "queued";
  useEffect(() => {
    if (!pending || busy || error) return;
    const timer = window.setInterval(() => refresh(n => n + 1), 1200);
    return () => window.clearInterval(timer);
  }, [pending, busy, error, refresh]);
  const names = labels(t);
  const namesByLanguage = options(t).language as Record<string, string>;
  const physical = Math.min(Math.max(1, Math.trunc(page)), Math.max(data?.page_count ?? 0, 1));
  const passage = data?.pages.find(row => row.page === physical);
  const warnings = Object.entries(data?.warnings ?? {});
  function turn(number: number) {
    setPage(number);
    window.history.replaceState(null, "", "?page=" + number);
  }
  async function mutate(path: string, method: string, payload?: object) {
    setBusy(true);
    setProblem("");
    try {
      await changeSource(api + path, method, payload);
      refresh(n => n + 1);
      return true;
    } catch (failure) {
      const message = (failure as Error).message;
      setProblem(message);
      if (message === "stale") refresh(n => n + 1);
      return false;
    } finally { setBusy(false); }
  }
  const action = (name: string) => void mutate("/actions/" + name, "POST", { expected_revision: data?.revision });
  async function reprocess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    const body = new FormData(event.currentTarget);
    const file = body.get("file");
    if (file instanceof File && !file.name) body.delete("file");
    body.set("expected_revision", String(data.revision));
    setBusy(true);
    setProblem("");
    try { goToReview(await changeSource<Reference>(api + "/reprocess", "POST", body)); }
    catch (failure) { setProblem((failure as Error).message); setBusy(false); }
  }
  return <section className="library-stack">
    <div className="library-heading library-between">
      <div><PageHeading>{t("Resource review", "مراجعة المصدر")}</PageHeading>
        <p>{t("Check the source text and topics before approval.", "راجع نص المصدر والموضوعات قبل الموافقة.")}</p>
      </div>
      <ActionLink href={queuePath} className="library-back"><Icon name="arrow" size={18} />{t("Back to queue", "ارجع للطابور")}</ActionLink>
    </div>
    {error || !data ? <SourceStatus t={t} error={error} reload={() => refresh(n => n + 1)} /> :
      <div className="library-review-grid">
        <Card className="library-review-source">
          <div className="library-between library-review-divider">
            <div className="library-identity">
              <span className="library-tile library-tile-blue"><Icon name="policy" size={23} /></span>
              <div><h2 dir="auto">{data.title}</h2>
                <small><bdi>{data.course}</bdi> / {options(t).format[data.format]} / {versionLabel(t, data.version)}</small>
              </div>
            </div>
            <span className={data.status === "review" ? "library-review-badge" : "badge badge-muted"}>
              {data.status === "review" && <Icon name="clock" size={15} />}{names[data.status]}
            </span>
          </div>
          {(warnings.length > 0 || data.job.error) && <StatusMessage tone="error">
            {libraryError(t, data.job.error ?? "text_missing")}
            {warnings.length > 0 && <>
              <p>{t("These pages cannot support answers until readable text is reviewed and published.",
                "الصفحات دي مش هتستخدم في الإجابات لحد ما يتراجع نص مقروء ويتنشر.")}</p>
              {(["boilerplate", "text_missing"] as const).map(reason => {
                const pages = warnings.filter(([, value]) => value === reason).map(([page]) => page);
                return pages.length > 0 && <p key={reason}>
                  {reason === "boilerplate"
                    ? t("Only repeated headers, footers or page numbers", "عناوين أو تذييل متكرر أو أرقام صفحات بس")
                    : t("Missing or too little text", "النص مفقود أو غير كافي")}
                  {" · "}{t("Pages", "الصفحات")} <bdi>{pages.join(", ")}</bdi>
                </p>;
              })}
            </>}
          </StatusMessage>}
          {data.page_count > 0 && <>
            <div className="library-between">
              <strong>{t("Extracted page", "الصفحة المستخرجة")}</strong>
              <PageStepper t={t} page={physical} count={data.page_count} change={turn} />
            </div>
            <PagePaper key={physical + ":" + data.revision} t={t} page={physical}
              image={url(api + `/pages/${physical}/image`)} language={data.language}
              text={passage?.text} transcript className="library-review-paper" />
            {data.page_labels[physical - 1] && data.page_labels[physical - 1] !== String(physical) &&
              <small>{t("Printed label", "رقم الصفحة المطبوع")} <bdi>{data.page_labels[physical - 1]}</bdi></small>}
          </>}
          {data.external_url && <div className="library-stack">
            <a className="library-url" href={data.external_url} target="_blank" rel="noreferrer" dir="ltr">{data.external_url}</a>
            {data.format === "link" && <StatusMessage>{t("Browse only. There is no reviewed page text.", "للتصفح فقط. مفيش نص صفحات مُراجع.")}</StatusMessage>}
          </div>}
          {pending && <StatusMessage live>{names[data.job.status]}</StatusMessage>}
          <div className="library-identity library-provenance"><Icon name="info" size={18} />
            <small><bdi>{[data.institution, data.attribution].filter(Boolean).join(" · ")}</bdi></small>
          </div>
        </Card>
        <Card className="library-publication">
          <h2>{t("Publication review", "مراجعة النشر")}</h2>
          <dl className="library-review-facts">
            <div><dt>{t("Course", "المادة")}</dt><dd><bdi>{data.course}</bdi></dd></div>
            <div><dt>{t("Language", "اللغة")}</dt><dd>{namesByLanguage[data.language]}</dd></div>
            <div><dt>{t("Text extraction", "استخراج النص")}</dt><dd>
              <Badge muted={data.job.status !== "ready" || !data.page_count || !!warnings.length}>
                {data.job.status === "ready" && data.page_count > 0 && !warnings.length && <Icon name="available" size={14} />}
                {data.page_count ? <><bdi>{data.page_count - warnings.length}</bdi> {t("of", "من")} <bdi>{data.page_count}</bdi> {t("pages", "صفحة")}</>
                  : data.format === "link" ? t("Browse only", "للتصفح فقط") : names[data.job.status]}
              </Badge>
            </dd></div>
            {data.job.attempts > 1 && <div><dt>{t("Extraction attempts", "محاولات الاستخراج")}</dt><dd><bdi>{data.job.attempts}</bdi></dd></div>}
            <div><dt>{t("Student access", "وصول الطلاب")}</dt><dd><Badge muted={!["published", "superseded"].includes(data.status)}>
              {!["published", "superseded"].includes(data.status) && <Icon name="lock" size={13} />}
              {data.status === "published" || data.status === "superseded" ? names[data.status] : t("Hidden", "مخفي")}
            </Badge></dd></div>
          </dl>
          {problem && <StatusMessage tone="error">{libraryError(t, problem)}</StatusMessage>}
          {data.status === "review" && !warnings.length && <>
            {passage && <OutlineEditor key={physical} passage={passage} t={t}
              onSave={fields => mutate(`/pages/${physical}/outline`, "PUT", {
                ...Object.fromEntries(fields), expected_revision: data.revision,
              })} />}
            <div className="library-approval-note">
              <strong>{t("What changes on approval?", "إيه اللي بيتغيّر بعد الموافقة؟")}</strong>
              <p>{t("This version becomes eligible for publication. Students can only find it after you publish it.",
                "الإصدار ده يبقى جاهز للنشر. الطلاب هيشوفوه لما تنشره.")}</p>
            </div>
            <Button variant="primary" disabled={busy} onClick={() => action("approve")}><Icon name="check" size={18} />
              {t("Approve version", "وافق على الإصدار")} <bdi>{data.version}</bdi>
            </Button>
          </>}
          {data.status === "approved" && !warnings.length && <Button variant="primary" disabled={busy} onClick={() => action("publish")}>
            {t("Publish version", "انشر الإصدار")} <bdi>{data.version}</bdi>
          </Button>}
          {["review", "approved"].includes(data.status) && <Button disabled={busy} onClick={() => action("return")}>{t("Return to draft", "رجّع للمسودة")}</Button>}
          {data.status === "draft" && data.job.status === "ready" && !warnings.length && <Button variant="primary" disabled={busy} onClick={() => action("review")}>{t("Send to review", "ابعته للمراجعة")}</Button>}
          {data.format === "pdf" && data.job.retryable && <Button disabled={busy} onClick={() => action("retry")}>{t("Retry extraction", "أعد الاستخراج")}</Button>}
          {(data.status === "published" || data.status === "superseded") && <Button disabled={busy} onClick={() => action("revoke")}>{t("Revoke student access", "الغي وصول الطلاب")}</Button>}
          {data.latest && data.format === "pdf" && !pending && data.status !== "review" && <details className="library-reprocess">
            <summary>{t("Create a new version", "أنشئ إصدار جديد")}</summary>
            <form className="library-stack" onSubmit={reprocess}>
              <Field label={t("Replacement PDF (optional)", "ملف بديل (اختياري)")} hint={t("Leave empty to reprocess the current PDF.", "سيبه فاضي لإعادة معالجة نفس الملف.")}>
                <input type="file" name="file" accept="application/pdf,.pdf" />
              </Field>
              <label className="library-checkbox"><input type="checkbox" name="allow_download" value="true" />{t("Allow download for replacement PDF", "اسمح بتنزيل الملف البديل")}</label>
              <Button disabled={busy}>{t("Process new version", "عالج الإصدار الجديد")}</Button>
            </form>
          </details>}
        </Card>
      </div>}
  </section>;
}
