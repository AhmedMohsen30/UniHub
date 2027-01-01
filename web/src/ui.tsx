import { cloneElement, useId, type ComponentPropsWithRef, type ComponentPropsWithoutRef, type ReactElement, type ReactNode } from "react";

export function Button({
  variant = "secondary",
  compact = false,
  className = "",
  ...props
}: ComponentPropsWithRef<"button"> & {
  variant?: "primary" | "secondary" | "icon";
  compact?: boolean;
}) {
  return (
    <button
      className={`button button-${variant}${compact ? " button-compact" : ""} ${className}`}
      {...props}
    />
  );
}

export function ActionLink({
  primary = false,
  className = "",
  ...props
}: ComponentPropsWithoutRef<"a"> & { primary?: boolean }) {
  return <a className={`button button-${primary ? "primary" : "secondary"} ${className}`} {...props} />;
}

export function Card({
  as: Element = "section",
  className = "",
  ...props
}: ComponentPropsWithoutRef<"form"> & { as?: "section" | "form" }) {
  return <Element className={`card ${className}`} {...props} />;
}

export function PageHeading({ children }: { children: ReactNode }) {
  return <h1 className="page-heading">{children}</h1>;
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactElement<{ id?: string; "aria-describedby"?: string }>;
  hint?: ReactNode;
}) {
  const id = useId();
  const hintId = id + "-hint";
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, ...(hint ? { "aria-describedby": hintId } : {}) })}
      {hint && <small id={hintId}>{hint}</small>}
    </div>
  );
}

export function Badge({ children, muted = false }: { children: ReactNode; muted?: boolean }) {
  return <strong className={muted ? "badge badge-muted" : "badge"}>{children}</strong>;
}

export function StatusMessage({
  children,
  tone = "neutral",
  live = false,
}: {
  children: ReactNode;
  tone?: "neutral" | "success" | "error";
  live?: boolean;
}) {
  const role = tone === "error" ? "alert" : live ? "status" : undefined;
  return <div className={`status-message status-${tone}`} role={role}>{children}</div>;
}
