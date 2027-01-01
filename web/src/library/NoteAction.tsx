import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Translate } from "../academic";
import { Icon } from "../Icons";
import { request } from "../request";
import { Button, Card, Field, StatusMessage } from "../ui";
import { readerPath } from "./data";

export type Citation = { resourceId: number; version: number; page: number; title?: string };
export type NotePayload = { title: string; text: string; language: "en" | "ar"; citations: Citation[] };
type Preview = { id: number; revision: number; payload: NotePayload };

export const notePath = (id: number) => "/notes/" + id;

export function SourceChip({ t, source, newTab = false }: {
  t: Translate; source: Citation; newTab?: boolean;
}) {
  return <a className="source-chip badge" href={readerPath({
    id: source.resourceId, version: source.version,
  }, source.page)} target={newTab ? "_blank" : undefined} rel={newTab ? "noopener" : undefined}>
    <Icon name="policy" size={15} />
    <span><bdi>{source.title ?? t("Source", "المصدر")}</bdi> · <bdi>v{source.version}</bdi>
      {" · "}{t("Page", "صفحة")} <bdi>{source.page}</bdi> ↗</span>
  </a>;
}

export function useNoteAction(conversation: number | null) {
  const [message, select] = useState<number | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [saved, setSaved] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const lock = useRef(false);

  async function run<T>(path: string, method: string, body: object, accept: (value: T) => void) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    fail("");
    try {
      const response = await request(path, method, body);
      if (!response.ok) {
        if (response.status === 401) window.location.replace("/sign-in");
        const { detail } = await response.json();
        if (response.status === 404 || response.status === 409) setPreview(null);
        fail(detail);
        return;
      }
      accept(response.status === 204 ? undefined : await response.json());
    } catch { fail("network"); }
    finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function open(id: number) {
    if (lock.current || preview || conversation === null) return;
    select(id);
    return run<Preview>("/actions", "POST", {
      kind: "save_note", conversation_id: conversation, message_id: id,
    }, setPreview);
  }

  function edit(title: string) {
    if (!preview) return;
    return run<Preview>("/actions/" + preview.id, "PATCH", {
      title, expected_revision: preview.revision,
    }, setPreview);
  }

  function cancel(after?: () => void) {
    if (!preview) return;
    return run<void>("/actions/" + preview.id + "/cancel", "POST", {
      expected_revision: preview.revision,
    }, () => { setPreview(null); after?.(); });
  }

  function confirm() {
    if (!preview || message === null) return;
    return run<{ note_id: number }>("/actions/" + preview.id + "/confirm", "POST", {
      expected_revision: preview.revision,
    }, ({ note_id }) => {
      setSaved(current => ({ ...current, [message]: note_id }));
      setPreview(null);
    });
  }

  return { message, preview, busy, error, open, edit, cancel, confirm, saved };
}

export function NoteAction({ t, id, action }: {
  t: Translate; id: number; action: ReturnType<typeof useNoteAction>;
}) {
  const current = action.message === id;
  const preview = current ? action.preview : null;
  const [draft, setDraft] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const savedLink = useRef<HTMLAnchorElement>(null);
  const hadPreview = useRef(false);
  const note = action.saved[id];
  const error = current && action.error;
  const label = t("Private note preview", "معاينة ملاحظة خاصة");

  useEffect(() => {
    if (preview && heading.current) {
      heading.current.focus();
      const card = heading.current.closest<HTMLElement>(".note-preview");
      const log = card?.closest<HTMLElement>(".chat-log");
      if (card && log && card.offsetHeight <= log.clientHeight) {
        card.scrollIntoView({ block: "nearest" });
      }
    }
    else if (hadPreview.current) (savedLink.current ?? opener.current)?.focus();
    hadPreview.current = !!preview;
  }, [preview]);

  async function update(event: FormEvent) {
    event.preventDefault();
    if (draft?.trim()) await action.edit(draft);
    setDraft(null);
  }

  return <>
    {error && <StatusMessage tone="error">
      {error === "source_unavailable" ? t("The original source is unavailable.", "المصدر الأصلي مش متاح.")
        : error === "preview_expired" || error === "stale_preview" || error === "preview_closed"
          ? t("Open a new preview to save this answer.", "افتح معاينة جديدة عشان تحفظ الإجابة.")
          : error === "answer_unsupported" ? t("Only a cited answer can be saved.", "تقدر تحفظ إجابة فيها مصدر بس.")
          : t("Could not complete the action. Try again.", "الإجراء ما تمّش. حاول تاني.")}
    </StatusMessage>}
    {note ? <StatusMessage live tone="success">
      {t("Private note saved.", "اتحفظت الملاحظة الخاصة.")}{" "}
      <a href={notePath(note)} ref={savedLink}>{t("Open note", "افتح الملاحظة")}</a>
    </StatusMessage> : preview ? <>
      <strong className="note-prompt">{t("Save this answer as a note?", "تحفظ الإجابة دي كملاحظة؟")}</strong>
      <Card className="note-preview" aria-label={label} aria-busy={action.busy}>
        <header className="note-preview-header library-between">
          <h3 ref={heading} tabIndex={-1} className="library-identity"><Icon name="note" />{label}</h3>
          <Button variant="icon" compact type="button" disabled={action.busy}
            aria-label={t("Dismiss preview", "اقفل المعاينة")}
            onClick={() => { setDraft(null); void action.cancel(); }}><Icon name="close" size={17} /></Button>
        </header>
        {draft !== null ? <form className="library-stack" onSubmit={update}>
          <Field label={t("Title", "العنوان")}>
            <input autoFocus dir="auto" required maxLength={180} value={draft}
              disabled={action.busy} onChange={event => setDraft(event.target.value)} />
          </Field>
          <Button type="submit" disabled={action.busy || !draft.trim()}>
            {t("Update preview", "حدّث المعاينة")}</Button>
        </form> : <div className="library-between note-title">
          <h3 dir="auto">{preview.payload.title}</h3>
          <Button variant="icon" compact type="button" disabled={action.busy}
            aria-label={t("Edit note title", "عدّل عنوان الملاحظة")}
            onClick={() => setDraft(preview.payload.title)}><Icon name="edit" size={16} /></Button>
        </div>}
        <p className="note-text" dir={preview.payload.language === "ar" ? "rtl" : "ltr"}
          lang={preview.payload.language}>{preview.payload.text}</p>
        <div className="library-actions">
          {preview.payload.citations.map((source, i) => <SourceChip t={t} source={source} newTab key={i} />)}
        </div>
        <div className="note-preview-actions">
          <Button type="button" variant="primary" disabled={action.busy || draft !== null}
            onClick={() => void action.confirm()}>
            <Icon name="check" size={17} />{t("Confirm save", "تأكيد الحفظ")}</Button>
          <Button type="button" disabled={action.busy} onClick={() => { setDraft(null); void action.cancel(); }}>
            {t("Cancel", "إلغاء")}</Button>
        </div>
      </Card>
    </> : <div className="library-actions">
      <Button type="button" compact ref={opener}
        disabled={action.busy || action.preview !== null} onClick={() => { setDraft(null); void action.open(id); }}>
        <Icon name="note" size={17} />{current && action.busy ? t("Opening preview…", "بفتح المعاينة…")
          : t("Save as note", "حفظ كملاحظة")}
      </Button>
    </div>}
  </>;
}
