import { useEffect, useRef, useState, type FormEvent } from "react";
import { json, type Translate } from "../academic";
import { Icon } from "../Icons";
import { Button, Card, StatusMessage } from "../ui";
import type { ReaderData } from "./data";
import { NoteAction, SourceChip, useNoteAction, type Citation } from "./NoteAction";
import "./assistant.css";

type Message = {
  messageId: number;
  question: { text: string; language: string; context: { selection: string | null } };
  state: "grounded" | "insufficient_evidence" | "generation_unavailable" | "source_unavailable";
  text: string;
  citations: Citation[];
  excerpts: { quote: string; title: string; source: Citation }[];
};
type History = { items: Message[]; before: number | null };

function Turn({ t, message, action }: {
  t: Translate; message: Message; action: ReturnType<typeof useNoteAction>;
}) {
  function source(ref: Citation, index: number) {
    return <SourceChip key={index} t={t} source={ref} />;
  }
  return <article className="chat-turn">
    <div className="chat-question"><bdi>{message.question.text}</bdi></div>
    <strong className="chat-byline"><Icon name="sparkles" size={19} />{t("UniHub Assistant", "مساعد UniHub")}</strong>
    {message.state === "source_unavailable"
      ? <StatusMessage>{t("This source is no longer available.", "المصدر ده مبقاش متاح.")} <a href="/library">{t("Library", "المكتبة")}</a></StatusMessage>
      : <div className="chat-answer" lang={message.question.language}
          dir={message.question.language === "ar" ? "rtl" : "ltr"}>
          {message.text.split("\n").map((line, i) => {
            const actor = /^([A-Z]) (مستنية .+)$/.exec(line);
            return actor ? <div className="chat-example" key={i}>
              <bdi className="avatar">{actor[1]}</bdi><span>{actor[2]}</span>
            </div> : <div key={i}>{line}</div>;
          })}
        </div>}
    {message.citations.map(source)}
    {message.state === "grounded" && message.citations.length > 0 &&
      <NoteAction t={t} id={message.messageId} action={action} />}
    {message.state === "generation_unavailable" && <>
      <strong>{t("Search excerpts", "مقتطفات من نتائج البحث")}</strong>
      {message.excerpts.map((item, index) => <div className="library-stack" key={index}>
        <q dir="auto">{item.quote}</q>{source({ ...item.source, title: item.title }, index)}
      </div>)}
    </>}
  </article>;
}

export function Assistant({ t, data, selection, clear }: {
  t: Translate; data: ReaderData; selection: string; clear: () => void;
}) {
  const [full, expand] = useState(false);
  const [conversation, setConversation] = useState<number | null>(null);
  const path = "/conversations/" + conversation + "/messages";
  const noteAction = useNoteAction(conversation);
  const [history, setHistory] = useState<History | null>(null);
  const [revision, retry] = useState(0);
  const [failed, fail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [question, setQuestion] = useState("");
  const [language, setLanguage] = useState("");
  const [style, setStyle] = useState("simple");
  const [scope, setScope] = useState("page");
  const dialog = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const direction = t("ltr", "rtl") as "ltr" | "rtl";
  const name = t("Study assistant", "المساعد الذكي");
  const tooLong = selection.length > 1200;

  useEffect(() => {
    let active = true;
    async function load() {
      const { id } = await json<{ id: number }>("/conversations", "POST");
      const endpoint = "/conversations/" + id + "/messages";
      const messages = await json<History>(endpoint);
      if (active) {
        setConversation(id);
        setHistory(messages);
        fail(false);
      }
    }
    load().catch(() => { if (active) fail(true); });
    return () => { active = false; };
  }, [revision]);

  useEffect(() => {
    if (full) dialog.current?.showModal();
    else if (returnFocus.current) {
      const mobile = document.querySelector<HTMLButtonElement>(".chat-mobile-open");
      const desktop = document.querySelector<HTMLButtonElement>(".chat-expand");
      (mobile?.offsetWidth ? mobile : desktop)?.focus();
      returnFocus.current = false;
    }
  }, [full]);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [history?.items.at(-1)?.messageId, full, busy]);

  async function older() {
    setLoadingOlder(true);
    try {
      const batch = await json<History>(path + "?before=" + history?.before);
      setHistory(current => ({ ...batch, items: [...batch.items, ...(current?.items ?? [])] }));
    } catch { fail(true); }
    finally { setLoadingOlder(false); }
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || !history || !question.trim() || tooLong) return;
    setBusy(true);
    fail(false);
    try {
      const answer = await json<Message>(path, "POST", {
        text: question, language: language || t("en", "ar"), style,
        context: { courseId: data.course_id, resourceId: data.id, version: data.version,
          page: data.page, selection: selection || null, scope },
      });
      setHistory(current => current && ({ ...current, items: [...current.items, answer] }));
      setQuestion("");
    } catch { fail(true); }
    finally { setBusy(false); }
  }

  function returnToReader() {
    if (noteAction.busy) return;
    if (noteAction.preview) void noteAction.cancel(() => dialog.current?.close());
    else dialog.current?.close();
  }

  const body = <Card className="reader-chat" dir={direction} aria-label={name} onKeyDown={event => {
    if (event.key === "Escape" && (noteAction.preview || noteAction.busy)) {
      event.preventDefault();
      void noteAction.cancel();
    }
  }}>
    <div className="library-between chat-heading">
      <div className="library-identity">
        {full ? <Button variant="icon" compact aria-label={t("Return to page", "ارجع للصفحة")}
          onClick={returnToReader}><Icon name="arrow" /></Button>
          : <span className="library-tile"><Icon name="sparkles" size={19} /></span>}
        <h2>{name}</h2>
      </div>
      <div className="library-actions">
        <a className="chat-notes" href="/notes">{t("My notes", "ملاحظاتي")}</a>
        {!full && <Button variant="icon" compact className="chat-expand" aria-label={t("Full chat", "افتح المحادثة بالكامل")}
          disabled={noteAction.busy || !!noteAction.preview}
          onClick={() => expand(true)}><Icon name="enlarge" size={17} /></Button>}
      </div>
    </div>
    <div className="chat-context">
      <Icon name="book" size={18} />
      <span><bdi>{data.code}</bdi> / <bdi>{data.title}</bdi></span>
      <span>· <bdi>v{data.version}</bdi> / {t("Page", "صفحة")} <bdi>{data.page}</bdi></span>
    </div>
    <div className="chat-log" ref={log} role="log" tabIndex={0} aria-label={t("Conversation", "المحادثة")}>
      {history?.before && <Button compact disabled={loadingOlder} onClick={() => void older()}>
        {t("Earlier messages", "رسائل أقدم")}</Button>}
      {history?.items.length === 0 && !busy && <p>{t(
        "Ask about the page or select a sentence in the PDF. Use text view to select a shorter passage.",
        "اسأل عن الصفحة أو حدّد جملة في الملف. لو عايز تختار جزء أصغر استخدم عرض النص.")}</p>}
      {history?.items.map(message => <Turn key={message.messageId} message={message} t={t} action={noteAction} />)}
      {busy && <StatusMessage live>{t("Finding approved sources…", "بدوّر في المصادر المعتمدة…")}</StatusMessage>}
      {!history && !failed && <StatusMessage live>{t("Loading conversation…", "بحمّل المحادثة…")}</StatusMessage>}
      {failed && <StatusMessage tone="error">{t("Could not update the conversation.", "المحادثة ما اتحدّثتش.")}
        <Button compact onClick={() => retry(n => n + 1)}>{t("Reload", "حدّث")}</Button>
      </StatusMessage>}
    </div>
    {selection && <div className="library-identity chat-selection">
      <small dir="auto" title={selection}>{tooLong ? t("Select up to 1,200 characters.", "حدّد لحد ١٢٠٠ حرف.") : selection}</small>
      <Button variant="icon" compact aria-label={t("Clear highlight", "امسح التحديد")} onClick={clear}>
        <Icon name="close" size={16} /></Button>
    </div>}
    <form className="chat-compose" onSubmit={send}>
      <textarea aria-label={t("Question", "السؤال")} rows={full ? 1 : 2} disabled={busy} maxLength={1200} dir={question ? "auto" : direction}
        placeholder={selection ? t("Ask about the selection…", "اسأل عن الجزء المحدد…") : t("Ask about the page…", "اسأل عن الصفحة…")}
        value={question} onChange={event => setQuestion(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }} />
      <div className="library-actions">
        <select aria-label={t("Search scope", "نطاق البحث")} value={scope} onChange={e => setScope(e.target.value)}>
          <option value="page">{t("This page", "الصفحة الحالية")}</option>
          <option value="file">{t("This file", "الملف")}</option>
          <option value="course">{t("Course", "المادة")}</option>
          <option value="versions">{t("Versions", "الإصدارات")}</option>
        </select>
        <select aria-label={t("Answer language", "لغة الإجابة")} value={language || t("en", "ar")} onChange={e => setLanguage(e.target.value)}>
          <option value="ar">عربي</option><option value="en">EN</option>
        </select>
        <select aria-label={t("Style", "أسلوب الشرح")} value={style} onChange={e => setStyle(e.target.value)}>
          <option value="simple">{t("Simple", "مبسّط")}</option><option value="steps">{t("Steps", "خطوات")}</option>
        </select>
        <Button compact variant="primary" aria-label={t("Send", "ابعت")} disabled={!history || busy || tooLong || !question.trim()}>
          <Icon name="send" size={18} /></Button>
      </div>
    </form>
  </Card>;

  return <>
    <Button className="chat-mobile-open" variant="primary" onClick={() => expand(true)}>
      <Icon name="sparkles" />{name}</Button>
    {full ? <dialog ref={dialog} className="chat-sheet" aria-label={name} onCancel={event => {
      if (noteAction.preview || noteAction.busy) {
        event.preventDefault();
        void noteAction.cancel();
      }
    }} onClose={() => {
      returnFocus.current = true;
      expand(false);
    }}>
      {body}
    </dialog> : body}
  </>;
}
