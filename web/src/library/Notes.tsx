import type { Translate } from "../academic";
import { Icon } from "../Icons";
import { ActionLink, Button, Card, PageHeading, StatusMessage } from "../ui";
import { dashboardPath, useLibraryData } from "./data";
import { notePath, SourceChip, type Citation, type NotePayload } from "./NoteAction";

type NotesPage = { items: { id: number; title: string }[]; before: number | null };
type NoteDetail = Omit<NotePayload, "citations"> & { citations: (Citation & { available: boolean })[] };
export const notesRoute = /^\/notes(?:\/([1-9]\d*))?$/;

function LoadStatus({ t, error, retry }: { t: Translate; error: string; retry: () => void }) {
  if (!error) return <StatusMessage live>{t("Loading notes…", "بحمّل الملاحظات…")}</StatusMessage>;
  if (error === "note_unavailable") return <StatusMessage tone="error">
    {t("This note is unavailable.", "الملاحظة دي مش متاحة.")}
  </StatusMessage>;
  return <StatusMessage tone="error">
    {t("Could not load notes.", "الملاحظات ما اتحمّلتش.")}{" "}
    <Button compact onClick={retry}>{t("Retry", "حاول تاني")}</Button>
  </StatusMessage>;
}

export function Notes({ t }: { t: Translate }) {
  const before = new URLSearchParams(window.location.search).get("before");
  const page = useLibraryData<NotesPage>("/me/notes" + (before ? "?before=" + encodeURIComponent(before) : ""));
  return <section className="library-stack notes-workspace">
    <PageHeading>{t("My notes", "ملاحظاتي")}</PageHeading>
    {page.error || !page.data ? <LoadStatus t={t} error={page.error} retry={() => page.refresh(n => n + 1)} />
      : page.data.items.length ? <Card>
        <ul className="notes-list">
          {page.data.items.map(note => <li key={note.id}>
            <Icon name="note" size={18} /><a href={notePath(note.id)}><bdi>{note.title}</bdi></a>
          </li>)}
        </ul>
      </Card> : <Card><StatusMessage>{t("No private notes here yet.", "مفيش ملاحظات خاصة هنا لسه.")}{" "}
        <a href="/library">{t("Go to the library", "روح للمكتبة")}</a>
      </StatusMessage></Card>}
    <div className="library-actions">
      {before && <ActionLink href="/notes">{t("Newest notes", "أحدث الملاحظات")}</ActionLink>}
      {!page.error && page.data?.before && <ActionLink href={"/notes?before=" + page.data.before}>
        {t("Older notes", "ملاحظات أقدم")}</ActionLink>}
    </div>
  </section>;
}

export function PrivateNote({ t, id }: { t: Translate; id: string }) {
  const { data, error, refresh } = useLibraryData<NoteDetail>("/me/notes/" + id);
  const source = data?.citations.find(citation => citation.available);
  return <section className="library-stack notes-workspace">
    <div className="library-actions">
      <ActionLink href="/notes" className="library-back"><Icon name="arrow" size={18} />
        {t("My notes", "ملاحظاتي")}</ActionLink>
      {source && <ActionLink href={dashboardPath({ id: source.resourceId, version: source.version }, source.page)}>
        {t("Back to dashboard", "ارجع للوحة")}
      </ActionLink>}
    </div>
    {error || !data ? <LoadStatus t={t} error={error} retry={() => refresh(n => n + 1)} />
      : <Card className="library-stack">
        <div className="note-private-label library-identity">
          <Icon name="lock" size={17} />{t("Private note", "ملاحظة خاصة")}
        </div>
        <PageHeading><bdi>{data.title}</bdi></PageHeading>
        <p className="note-text" dir={data.language === "ar" ? "rtl" : "ltr"} lang={data.language}>{data.text}</p>
        <div className="library-stack">
          {data.citations.map((source, i) => source.available ? <div className="library-actions" key={i}>
            <SourceChip t={t} source={source} />
          </div> : <StatusMessage key={i}>
            {t("Original source unavailable.", "المصدر الأصلي مش متاح.")}{" "}
            <bdi>{source.title}</bdi> · <bdi>v{source.version}</bdi> · {t("Page", "صفحة")} <bdi>{source.page}</bdi>{" "}
            <a href="/library">{t("Back to library", "ارجع للمكتبة")}</a>
          </StatusMessage>)}
        </div>
      </Card>}
  </section>;
}
