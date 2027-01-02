import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icons";
import { Button } from "./ui";
import type { Translate } from "./academic";

// Keep this breakpoint aligned with the compact header in style.css.
const compactLayout = window.matchMedia("(max-width: 760px)");

type ShellProps = {
  t: Translate;
  direction: "ltr" | "rtl";
  dark: boolean;
  title: string;
  path: string;
  user: { display_name: string; home: "/admin" | "/dashboard" } | null;
  busy: boolean;
  onLanguage: () => void;
  onTheme: () => void;
  onLogout: () => void;
  children: ReactNode;
};

function Brand({ href }: { href: string }) {
  return (
    <a className="brand" href={href} aria-label="UniHub" lang="en" dir="ltr">
      <span className="mark" aria-hidden="true">U</span>
      <strong className="wordmark">UniHub</strong>
    </a>
  );
}

function Avatar({ name }: { name: string }) {
  const initial = Array.from(name.trim())[0]?.toUpperCase();
  return <span className="avatar" aria-hidden="true">{initial}</span>;
}

function NavigationItem({ href, label, current, icon }: {
  href: string;
  label: string;
  current: boolean;
  icon: "home" | "dashboard" | "book" | "cap" | "library" | "policy" | "note" | "target";
}) {
  return (
    <a className="nav-item" href={href} aria-label={label} aria-current={current ? "page" : undefined}>
      <Icon name={icon} />
      <span className="rail-label">{label}</span>
    </a>
  );
}

type RailProps = Pick<ShellProps, "t" | "direction" | "user" | "path" | "busy" | "onLogout"> & {
  folded: boolean;
  onFold: () => void;
  compact: boolean;
};

function Rail({ t, direction, user, path, busy, onLogout, folded, onFold, compact }: RailProps) {
  const href = user?.home ?? "/";
  const admin = user?.home === "/admin";
  const label = user
    ? admin ? t("Course catalog", "دليل المواد") : t("Student dashboard", "لوحة الطالب")
    : t("Home", "الرئيسية");

  return (
    <aside className="rail" dir={direction}>
      <div className="rail-brand" dir="ltr">
        {!compact && <Brand href={href} />}
        <Button
          variant="icon"
          className="fold-control"
          aria-label={folded ? t("Expand navigation", "توسيع القائمة") : t("Collapse navigation", "طي القائمة")}
          aria-expanded={!folded}
          aria-controls="workspace-nav"
          onClick={onFold}
        >
          <Icon name={folded ? "expand" : "collapse"} />
        </Button>
      </div>
      <nav id="workspace-nav" aria-label={t("Workspace", "مساحة العمل")}>
        <p className="rail-caption rail-label" aria-hidden="true">{t("Workspace", "مساحتي")}</p>
        <NavigationItem href={href} current={path === href} label={label} icon={admin ? "book" : user ? "dashboard" : "home"} />
        {user && !admin && (
          <NavigationItem href={path === "/grades" ? "#main" : "/academics"}
            current={["/academics", "/grades", "/onboarding"].includes(path)}
            label={t("Courses and grades", "المواد والدرجات")} icon="cap" />
        )}
        {user && !admin && <NavigationItem href="/gpa" current={path === "/gpa"}
          label={t("GPA and history", "المعدل والسجل الدراسي")} icon="target" />}
        {user && (admin
          ? <NavigationItem href="/admin/resources" current={path.startsWith("/admin/resources")}
            label={t("Resources", "المصادر")} icon="policy" />
          : <NavigationItem href="/library" current={path.startsWith("/library")}
            label={t("Library", "المكتبة")} icon="library" />
        )}
        {user && !admin && <NavigationItem href="/notes" current={path === "/notes" || path.startsWith("/notes/")}
          label={t("My notes", "ملاحظاتي")} icon="note" />}
      </nav>
      {user && (
        <div className="rail-footer">
          <Button className="nav-item" disabled={busy} onClick={onLogout} aria-label={t("Sign out", "خروج")}>
            <Icon name="logout" />
            <span className="rail-label">{t("Sign out", "خروج")}</span>
          </Button>
          {!compact && (
            <div className="account">
              <Avatar name={user.display_name} />
              <div className="rail-label">
                <bdi>{user.display_name}</bdi>
                <small>{admin ? t("Super Admin", "المشرف العام") : t("Student", "طالب")}</small>
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}

function Header({ t, user, title, direction, dark, onLanguage, onTheme, compact, drawerControl }:
  Pick<ShellProps, "t" | "user" | "title" | "direction" | "dark" | "onLanguage" | "onTheme"> & {
    compact: boolean;
    drawerControl: ReactNode;
  }) {
  return (
    <header className="workspace-header" dir={compact ? "ltr" : direction}>
      {compact ? (
        <div className="mobile-brand">{drawerControl}<Brand href={user?.home ?? "/"} /></div>
      ) : (
        <div className="header-title"><Icon name="rail" /><strong>{title}</strong></div>
      )}
      <div className="preferences">
        <Button variant="icon" lang={direction === "rtl" ? "en" : "ar"} onClick={onLanguage}>
          <Icon name="languages" size={18} />
          <span>{direction === "rtl" ? "English" : "العربية"}</span>
        </Button>
        <Button variant="icon" aria-label={dark ? t("Light theme", "المظهر الفاتح") : t("Dark theme", "المظهر الداكن")} onClick={onTheme}>
          <Icon name={dark ? "sun" : "moon"} />
        </Button>
        {compact && user && <Avatar name={user.display_name} />}
      </div>
    </header>
  );
}

export function WorkspaceShell(props: ShellProps) {
  const { t, user, direction, children } = props;
  const [compact, setCompact] = useState(compactLayout.matches);
  const [folded, setFolded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const drawerLabel = t("Navigation menu", "قائمة التنقل");

  useEffect(() => {
    function updateLayout(event: MediaQueryListEvent) {
      setCompact(event.matches);
      if (!event.matches) setMenuOpen(false);
    }
    compactLayout.addEventListener("change", updateLayout);
    return () => compactLayout.removeEventListener("change", updateLayout);
  }, []);

  function openMenu() {
    drawer.current?.showModal();
    setMenuOpen(true);
    closeButton.current?.focus();
  }

  return (
    <div className={`shell${folded ? " folded" : ""}`}>
      <a className="skip" href="#main">{t("Skip to content", "انتقل للمحتوى")}</a>
      {!compact && <Rail {...props} compact={false} folded={folded} onFold={() => setFolded(!folded)} />}
      <div className="workspace">
        <Header {...props} compact={compact} drawerControl={
          <button ref={openButton} type="button" className="button button-icon menu-control"
            aria-label={t("Open navigation", "افتح قائمة التنقل")} aria-expanded={compact && menuOpen}
            aria-controls="workspace-menu" onClick={openMenu}>
            <Icon name="menu" />
          </button>
        } />
        <main id="main" tabIndex={-1} dir={direction}>
          {compact && user && props.path !== "/dashboard" &&
            <p className="mobile-account"><bdi>{user.display_name}</bdi></p>}
          {children}
        </main>
      </div>
      {compact && (
        <dialog id="workspace-menu" className="navigation-drawer" ref={drawer} aria-label={drawerLabel}
          onClose={() => { setMenuOpen(false); openButton.current?.focus(); }}
          onClick={(event) => {
            if (event.target === event.currentTarget ||
                (event.target instanceof Element && event.target.closest('a[href="#main"]'))) {
              event.currentTarget.close();
            }
          }}>
          <button ref={closeButton} type="button" className="button button-icon drawer-close"
            aria-label={t("Close navigation", "اقفل قائمة التنقل")} onClick={() => drawer.current?.close()}>
            <Icon name="close" />
          </button>
          <Rail
            {...props}
            compact
            folded={folded}
            onFold={() => setFolded(!folded)}
            onLogout={() => { drawer.current?.close(); props.onLogout(); }}
          />
        </dialog>
      )}
    </div>
  );
}
