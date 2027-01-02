import { useState } from "react";
import type { Translate } from "../academic";
import { Icon } from "../Icons";
import { ActionLink, Badge, Button, Card } from "../ui";
import { PagePaper, PageStepper, SourceStatus } from "./controls";
import { Assistant } from "./Assistant";
import {
  type Locator, type ReaderData, bookmarkPath, changeSource, dashboardPath, readerPath, revisionPath,
  sourcePath, url, useLibraryData,
} from "./data";

function Outline({ t, data, href }: { t: Translate; data: ReaderData; href: (page: number) => string }) {
  const chapters = new Map<string, Map<string, Locator[]>>();
  for (const anchor of data.outline) {
    const topics = chapters.get(anchor.chapter) ?? new Map<string, Locator[]>();
    const lessons = topics.get(anchor.topic) ?? [];
    topics.set(anchor.topic, [...lessons, anchor]);
    chapters.set(anchor.chapter, topics);
  }
  return <nav id="reader-contents" aria-labelledby="reader-contents-title">
    <h2 id="reader-contents-title">{t("Contents", "فهرس الملف")}</h2>
    {Array.from(chapters, ([chapter, topics]) => <div key={chapter} className="library-outline-chapter">
      <h3 dir="auto">{chapter}</h3>
      {Array.from(topics, ([topic, lessons]) => <div key={topic}>
        <h4 dir="auto">{topic}</h4>
        <ul>{lessons.map(lesson => <li key={lesson.ordinal}>
          <a href={href(lesson.page)} aria-current={lesson.page === data.page ? "page" : undefined}>
            <bdi>{lesson.lesson}</bdi><bdi>{lesson.page}</bdi>
          </a>
        </li>)}</ul>
      </div>)}
    </div>)}
  </nav>;
}

function ReadingWorkspace({ t, data }: { t: Translate; data: ReaderData }) {
  const direction = t("ltr", "rtl") as "ltr" | "rtl";
  const prefs = new URLSearchParams(window.location.search);
  const [contents, showContents] = useState(false);
  const [selection, select] = useState("");
  const [readText, showText] = useState(() => prefs.get("view") === "text");
  const [zoom, setZoom] = useState(() => {
    const value = Number(prefs.get("zoom"));
    return value >= 50 && value <= 200 && value % 25 === 0 ? value : 100;
  });
  const [bookmarked, setBookmark] = useState(data.bookmarked);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { page: current, page_count: count, passage } = data;
  function pageLink(page: number) {
    const controls = new URLSearchParams();
    if (readText) controls.set("view", "text");
    if (zoom !== 100) controls.set("zoom", String(zoom));
    return readerPath(data, page) + (controls.size ? "?" + controls : "");
  }
  const api = revisionPath(data);

  async function bookmark() {
    setBusy(true);
    setError("");
    try {
      await changeSource(bookmarkPath(data, current), bookmarked ? "DELETE" : "PUT");
      setBookmark(!bookmarked);
    } catch (problem) { setError((problem as Error).message); }
    finally { setBusy(false); }
  }

  return <>
    <div className="library-heading library-between">
      <div className="library-identity">
        <span className="library-tile"><Icon name="book" size={23} /></span>
        <div><h1><bdi>{data.course}</bdi></h1><p><bdi>{data.title}</bdi></p></div>
      </div>
      <div className="library-actions">
        {data.download && <ActionLink href={url(api + "/download")}><Icon name="download" size={18} />{t("Download PDF", "نزّل الملف")}</ActionLink>}
        <ActionLink href={"/library?course_id=" + data.course_id}>{t("Back to library", "ارجع للمكتبة")}</ActionLink>
        <ActionLink href={dashboardPath(data, current)}>{t("Back to dashboard", "ارجع للوحة")}</ActionLink>
      </div>
    </div>
    <div className="library-reader-grid library-with-contents">
      <Card className="library-reader" dir={direction}>
        <div className="library-toolbar" role="group" aria-label={t("Reader controls", "أدوات القارئ")}>
          <div className="library-tool-group">
            <Button variant="icon" type="button" compact aria-label={t("Contents", "فهرس الملف")}
              aria-controls={contents ? "reader-contents" : undefined} aria-expanded={contents}
              onClick={() => showContents(!contents)}><Icon name="rail" /></Button>
            <PageStepper t={t} page={current} count={count} change={page => window.location.assign(pageLink(page))} />
          </div>
          <div className="library-tool-group" dir="ltr">
            <Button variant="icon" type="button" compact aria-label={t("Zoom out", "تصغير")}
              disabled={readText || zoom <= 50} onClick={() => setZoom(zoom - 25)}><Icon name="minus" size={17} /></Button>
            <bdi className="library-zoom">{zoom}%</bdi>
            <Button variant="icon" type="button" compact aria-label={t("Zoom in", "تكبير")}
              disabled={readText || zoom >= 200} onClick={() => setZoom(zoom + 25)}><Icon name="plus" size={17} /></Button>
          </div>
          <div className="library-tool-group">
            <Button variant="icon" type="button" compact aria-label={t("Bookmark page", "احفظ الصفحة")}
              title={t("Bookmark page", "احفظ الصفحة")} aria-pressed={bookmarked}
              disabled={busy} onClick={() => void bookmark()}><Icon name="bookmark" /></Button>
            <Button variant="icon" type="button" compact aria-label={t("Text view", "عرض النص")}
              title={t("Text view", "عرض النص")} aria-pressed={readText}
              onClick={() => showText(!readText)}><Icon name="text" /></Button>
          </div>
        </div>
        {error && <SourceStatus t={t} error={error} />}
        <PagePaper t={t} page={current} image={url(api + `/pages/${current}/image`)}
          text={passage.text} language={data.language} zoom={zoom} readText={readText}
          selectText={select}
          overlay={data.highlights.map(region => region.boxes.map(([x,y,w,h], index) =>
            <button type="button" className="paper-highlight" key={region.text + index}
              tabIndex={index ? -1 : 0} aria-label={t("Highlight", "حدّد") + " " + region.text}
              aria-pressed={selection === region.text}
              onClick={() => select(selection === region.text ? "" : region.text)}
              style={{ left: x+"%", top: (y-h*.2)+"%", width: w+"%", height: (h*1.4)+"%" }} />
          ))}
          className="library-reader-paper" />
        <footer className="library-provenance library-between">
          <div className="library-identity"><Icon name="policy" size={19} /><small>
            <bdi>{[data.institution, data.attribution].filter(Boolean).join(" · ")}</bdi>
            {" · "}{t("Version", "الإصدار")} <bdi>{data.version}</bdi>
          </small></div>
          {passage.printed_label && passage.printed_label !== String(current) &&
            <small>{t("Printed label", "رقم الصفحة المطبوع")} <bdi>{passage.printed_label}</bdi></small>}
          {data.status === "superseded" && <Badge muted>{t("Earlier published version", "إصدار منشور سابق")}</Badge>}
          <Button variant="icon" compact onClick={() => showContents(!contents)} aria-expanded={contents}>
            <Icon name="list" size={17} />{t("File contents", "فهرس الملف")}
          </Button>
        </footer>
        {contents && <Outline t={t} data={data} href={pageLink} />}
      </Card>
      <Assistant t={t} data={data} selection={selection} clear={() => select("")} />
    </div>
  </>;
}

export function Reader({ t, resourceId, version, page }: {
  t: Translate; resourceId: number; version: number; page: number;
}) {
  const source = useLibraryData<ReaderData>(sourcePath(resourceId, version) + "/pages/" + page);
  return <section className="library-stack library-reader-section">
    {source.error || !source.data
      ? <><SourceStatus t={t} error={source.error} reload={() => source.refresh(n => n + 1)} />
        <div className="library-actions"><ActionLink href="/library">{t("Back to library", "ارجع للمكتبة")}</ActionLink></div></>
      : <ReadingWorkspace t={t} data={source.data} />}
  </section>;
}
