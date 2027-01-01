import { type FormEvent, useState } from "react";
import type { Course, Department, Translate } from "../academic";
import { ActionLink, Badge, Button, Card, Field, PageHeading, StatusMessage } from "../ui";
import { LibrarySelect, SourceStatus, institutions } from "./controls";
import {
  type Bookmark, type SearchResults, type Source, bookmarkPath, changeSource,
  libraryError, options, readerPath, revisionPath, url, useLibraryData,
} from "./data";

const filters = ["q", "course_id", "institution_id", "format", "level", "language", "kind", "offset"];
const current = new URLSearchParams(window.location.search);

function libraryParams(offset?: number) {
  const params = new URLSearchParams();
  for (const field of filters) {
    const value = current.get(field);
    if (value) params.set(field, value);
  }
  if (offset !== undefined) params.set("offset", String(offset));
  return params;
}

function versionLabel(t: Translate, version: number) {
  return <>{t("Version", "الإصدار")} <bdi>{version}</bdi></>;
}

function SourceActions({ t, source, page = 1 }: { t: Translate; source: Source; page?: number }) {
  return <div className="library-actions">
    {source.format === "pdf" && <ActionLink primary href={readerPath(source, page)}>{t("Open reader", "افتح القارئ")}</ActionLink>}
    {source.external_url && <ActionLink href={source.external_url} target="_blank" rel="noreferrer">
      {t("Open external link", "افتح الرابط الخارجي")}
    </ActionLink>}
    {source.download && <ActionLink href={url(revisionPath(source) + "/download")}>{t("Download PDF", "نزّل الملف")}</ActionLink>}
  </div>;
}

function SourceFacts({ t, source }: { t: Translate; source: Source }) {
  const names = options(t);
  return <>
    <p className="library-source-facts">
      <bdi>{source.code}</bdi> · <bdi>{source.course}</bdi> · {versionLabel(t, source.version)}
      {" · "}{names.format[source.format]}{" · "}
      {(names.level as Record<string, string>)[source.level]}{" · "}
      {(names.language as Record<string, string>)[source.language]}
    </p>
    <small dir="auto">{source.institution ? `${source.institution} · ` : ""}{source.attribution}</small>
  </>;
}

function SaveLink({ t, source, saved, reload }: { t: Translate; source: Source; saved: boolean; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    setError("");
    setBusy(true);
    try {
      await changeSource(bookmarkPath(source, 0), saved ? "DELETE" : "PUT");
      reload();
    } catch (problem) { setError((problem as Error).message); }
    finally { setBusy(false); }
  }
  return <>
    <Button type="button" aria-pressed={saved} disabled={busy} onClick={() => void save()}>
      {saved ? t("Remove bookmark", "احذف العلامة") : t("Bookmark link", "احفظ الرابط")}
    </Button>
    {error && <SourceStatus t={t} error={error} />}
  </>;
}

function Search({ t }: { t: Translate }) {
  const result = useLibraryData<SearchResults>("/resources?" + libraryParams());
  const courses = useLibraryData<Course[]>("/courses");
  const departments = useLibraryData<Department[]>("/catalog");
  const saved = useLibraryData<Bookmark[]>("/me/library/bookmarks");
  const names = options(t);
  const get = (name: string) => current.get(name) ?? "";
  const error = result.error || courses.error || departments.error || saved.error;
  const reload = () => {
    for (const load of [result, courses, departments, saved]) load.refresh(n => n + 1);
  };
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) params.set(key, value.trim());
    }
    window.location.assign("/library?" + params);
  }
  return <>
    <Card as="form" className="library-stack" onSubmit={search} aria-label={t("Library filters", "فلاتر المكتبة")}>
      <div className="library-filter-grid">
        <LibrarySelect key={String(!!courses.data)} label={t("Subject", "المادة")} name="course_id" defaultValue={get("course_id")}
          choices={(courses.data ?? []).map(row => [row.id, row.code + " · " + row.title])}
          first={t("All subjects", "كل المواد")} />
        <Field label={t("Search title or source text", "ابحث في العنوان أو نص المصدر")}>
          <input type="search" name="q" defaultValue={get("q")} maxLength={160} dir="auto" />
        </Field>
        <LibrarySelect key={"origin" + !!departments.data} label={t("Source institution", "جامعة المصدر")} name="institution_id" defaultValue={get("institution_id")}
          choices={[[0, t("Independent sources", "مصادر مستقلة")], ...institutions(departments.data ?? [])]}
          first={t("All origins", "كل المصادر")} />
        <LibrarySelect label={t("Format", "الصيغة")} name="format" defaultValue={get("format")}
          choices={Object.entries(names.format)} first={t("All formats", "كل الصيغ")} />
        <LibrarySelect label={t("Level", "المستوى")} name="level" defaultValue={get("level")}
          choices={Object.entries(names.level)} first={t("All levels", "كل المستويات")} />
        <LibrarySelect label={t("Language", "اللغة")} name="language" defaultValue={get("language")}
          choices={Object.entries(names.language)} first={t("All languages", "كل اللغات")} />
        <LibrarySelect label={t("Resource type", "نوع المصدر")} name="kind" defaultValue={get("kind")}
          choices={Object.entries(names.kind)} first={t("All types", "كل الأنواع")} />
      </div>
      <div className="library-actions"><Button variant="primary" disabled={!courses.data || !departments.data}>
        {t("Search library", "ابحث في المكتبة")}
      </Button><ActionLink href="/library">{t("Clear filters", "امسح الفلاتر")}</ActionLink></div>
    </Card>
    {error || !result.data || !courses.data || !departments.data || !saved.data
      ? <SourceStatus t={t} error={error} reload={reload} />
      : <>
        {!result.data.items.length && <StatusMessage>{t("No published sources match these filters.", "مفيش مصادر منشورة مطابقة للفلاتر دي.")}</StatusMessage>}
        {result.data.items.map(source => <Card className="library-stack" key={source.id}>
          <div className="library-between">
            <h2 dir="auto">{source.title}</h2>
            {source.format === "link" && <Badge muted>{t("Browse only", "للتصفح فقط")}</Badge>}
          </div>
          <SourceFacts t={t} source={source} />
          {source.matches.length > 0 && <ul className="library-locations">
            {source.matches.map(match => <li key={match.ordinal}>
              <a href={readerPath(source, match.page)}>
                <bdi>{match.lesson}</bdi> · {t("Page", "صفحة")} <bdi>{match.page}</bdi>
              </a>
              <p dir="auto">{match.excerpt}</p>
            </li>)}
          </ul>}
          <div className="library-actions">
            <SourceActions t={t} source={source} page={source.matches[0]?.page} />
            {source.format === "link" && <SaveLink t={t} source={source}
              saved={saved.data!.some(row => row.id === source.id && row.version === source.version && row.page === 0)}
              reload={() => saved.refresh(n => n + 1)} />}
          </div>
        </Card>)}
        <div className="library-actions">
          {Number(get("offset")) > 0 && <ActionLink href={"/library?" + libraryParams(Math.max(0, Number(get("offset")) - 20))}>{t("Previous results", "النتائج السابقة")}</ActionLink>}
          {result.data.next_offset !== null && <ActionLink href={"/library?" + libraryParams(result.data.next_offset)}>{t("More results", "نتائج أكتر")}</ActionLink>}
        </div>
      </>}
  </>;
}

function Saved({ t }: { t: Translate }) {
  const saved = useLibraryData<Bookmark[]>("/me/library/bookmarks");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function remove(row: Bookmark) {
    setBusy(true);
    setError("");
    try {
      await changeSource(bookmarkPath(row, row.page), "DELETE");
      saved.refresh(n => n + 1);
    } catch (problem) { setError((problem as Error).message); }
    finally { setBusy(false); }
  }
  if (saved.error || !saved.data) return <SourceStatus t={t} error={saved.error} reload={() => saved.refresh(n => n + 1)} />;
  return <>
    {error && <StatusMessage tone="error">{libraryError(t, error)}</StatusMessage>}
    {!saved.data.length && <StatusMessage>{t("Your bookmarks will appear here.", "العلامات اللي هتحفظها هتظهر هنا.")}</StatusMessage>}
    {saved.data.map(row => <Card className="library-stack" key={`${row.id}-${row.version}-${row.page}`}>
      <h2 dir="auto">{"title" in row ? row.title : t("Unavailable source", "المصدر مش متاح")}</h2>
      {"title" in row && <SourceFacts t={t} source={row} />}
      {row.page > 0 && <p>{t("Bookmarked page", "الصفحة المحفوظة")} <bdi>{row.page}</bdi></p>}
      <div className="library-actions">
        {"title" in row && <SourceActions t={t} source={row} page={row.page} />}
        <Button disabled={busy} type="button" onClick={() => void remove(row)}>{t("Remove bookmark", "احذف العلامة")}</Button>
      </div>
    </Card>)}
  </>;
}

export function Library({ t }: { t: Translate }) {
  const saved = current.has("saved");
  return <section className="library-stack">
    <div className="library-heading library-between">
      <PageHeading>{saved ? t("Bookmarks", "العلامات المحفوظة") : t("Library", "المكتبة")}</PageHeading>
      <ActionLink href={saved ? "/library" : "/library?saved=1"}>
        {saved ? t("Back to library", "ارجع للمكتبة") : t("Bookmarks", "العلامات المحفوظة")}
      </ActionLink>
    </div>
    {saved ? <Saved t={t} /> : <Search t={t} />}
  </section>;
}
