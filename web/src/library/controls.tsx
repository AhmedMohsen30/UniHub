import { useState, type ComponentProps, type ReactNode } from "react";
import { Icon } from "../Icons";
import { Button, Field, StatusMessage } from "../ui";
import type { Department, Translate } from "../academic";
import { libraryError } from "./data";

export function LibrarySelect({ label, choices, first, ...props }: ComponentProps<"select"> & {
  label: string;
  choices: [string | number, string][];
  first?: string;
}) {
  return <Field label={label}><select {...props}>
    {first && <option value="">{first}</option>}
    {choices.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
  </select></Field>;
}

export function institutions(departments: Department[]): [number, string][] {
  return Array.from(new Map(departments.map(row => [row.university_id, row.university])));
}

export function SourceStatus({ t, error, reload }: { t: Translate; error?: string; reload?: () => void }) {
  return <StatusMessage tone={error ? "error" : "neutral"} live>
    {error ? libraryError(t, error) : t("Loading library…", "جاري تحميل المكتبة…")}
    {error && reload && <Button className="library-reload" type="button" compact onClick={reload}>{t("Retry", "حاول تاني")}</Button>}
  </StatusMessage>;
}

export function PageStepper({ t, page, count, change }: {
  t: Translate; page: number; count: number; change: (page: number) => void;
}) {
  return <div className="library-pages" dir="ltr">
    <Button type="button" variant="icon" compact aria-label={t("Previous page", "الصفحة السابقة")}
      disabled={page <= 1} onClick={() => change(page - 1)}><Icon name="previous" size={17} /></Button>
    <bdi aria-live="polite">{page} / {count}</bdi>
    <Button type="button" variant="icon" compact aria-label={t("Next page", "الصفحة التالية")}
      disabled={page >= count} onClick={() => change(page + 1)}><Icon name="next" size={17} /></Button>
  </div>;
}

export function PagePaper({ t, image, text, language, page, zoom = 100, readText = false, transcript = false, className = "", overlay, selectText }: {
  t: Translate; image: string; text?: string; language: string; page: number;
  overlay?: ReactNode; selectText?: (value: string) => void;
  zoom?: number; readText?: boolean; transcript?: boolean; className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const describe = t("Physical page", "الصفحة الفعلية") + " " + page;
  function capture() {
    const value = window.getSelection()?.toString().trim();
    if (value && text?.includes(value)) selectText?.(value);
  }
  const textContent: ReactNode = text
    ? <p lang={language} dir={language === "ar" ? "rtl" : "ltr"} className="library-page-text"
      onMouseUp={capture} onKeyUp={capture} onTouchEnd={capture}>{text}</p>
    : <StatusMessage>{t("No usable text on this page.", "الصفحة دي مفيهاش نص قابل للاستخدام.")}</StatusMessage>;
  if (readText || failed) {
    return <div className={className}>
      {failed && <SourceStatus t={t} error="source_unavailable" />}
      {textContent}
    </div>;
  }
  return <div className={className}>
    <div className="library-paper-scroll" dir="ltr" tabIndex={zoom > 100 ? 0 : undefined}
      role={zoom > 100 ? "region" : undefined} aria-label={zoom > 100 ? describe : undefined}>
      <div className="paper-layer" style={{ width: zoom + "%" }}>
        <img src={image} alt={describe} style={{ width: "100%" }} onError={() => setFailed(true)} />
        {overlay}
      </div>
    </div>
    {transcript && <details className="library-page-transcript">
      <summary>{t("Extracted page text", "النص المستخرج من الصفحة")}</summary>
      {textContent}
    </details>}
  </div>;
}
