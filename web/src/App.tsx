import { useEffect, useState, type FormEvent } from "react";
import "./style.css";
import { AcademicWorkspace } from "./AcademicWorkspace";
import { Grades } from "./Grades";
import { CampusArt } from "./CampusArt";
import { WorkspaceShell } from "./WorkspaceShell";
import { ActionLink, Button, Card, Field, PageHeading, StatusMessage } from "./ui";
import { request } from "./request";

type Account = {
  id: number;
  display_name: string;
  email: string;
  home: "/admin" | "/dashboard";
};
type Status = "loading" | "ready" | "offline";
const path = window.location.pathname;
const protectedPage = ["/dashboard", "/admin", "/onboarding", "/grades"].includes(path);
const registering = path === "/register";

function go(url: string) {
  window.location.replace(url);
}

export default function App() {
  const [user, setUser] = useState<Account | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const scope = "unihub." + (user?.id ?? "guest") + ".";
  const [, redraw] = useState(0);
  const pref = (name: string) => localStorage.getItem(scope + name);
  const ar = pref("language") === "ar";
  const dark = pref("theme") === "dark";
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  function change(name: string, value: string) {
    localStorage.setItem(scope + name, value);
    redraw((n) => n + 1);
  }
  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [ar, dark]);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const session = await request("/me");
        if (session.status === 401) {
          if (protectedPage) return go("/sign-in");
        } else {
          if (!session.ok) throw Error();
          const account: Account = await session.json();
          if (
            path !== account.home &&
            !(["/onboarding", "/grades"].includes(path) && account.home === "/dashboard")
          )
            return go(account.home);
          const home = await request(account.home);
          if (home.status === 401) return go("/sign-in");
          if (!home.ok) throw Error();
          if (active) {
            for (const [name, fallback] of [
              ["language", "en"],
              ["theme", "light"],
            ]) {
              const key = "unihub." + account.id + "." + name;
              if (localStorage.getItem(key) === null) {
                localStorage.setItem(
                  key,
                  localStorage.getItem("unihub.guest." + name) ?? fallback,
                );
              }
            }
            setUser(account);
          }
        }
        if (active) setStatus("ready");
      } catch {
        if (active) setStatus("offline");
      }
    }
    void load();
    function restore(event: PageTransitionEvent) {
      if (event.persisted) window.location.reload();
    }
    window.addEventListener("pageshow", restore);
    return () => {
      active = false;
      window.removeEventListener("pageshow", restore);
    };
  }, [attempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      const result = await request(
        registering ? "/register" : "/sessions",
        "POST",
        fields,
      );
      if (result.ok) return go((await result.json()).home);
      setError(
        (
          { 401: "credentials", 409: "duplicate", 422: "invalid" } as Record<
            number,
            string
          >
        )[result.status] ?? "offline",
      );
    } catch {
      setError("offline");
    }
    setBusy(false);
  }
  async function logout() {
    setBusy(true);
    try {
      if (!(await request("/sessions", "DELETE")).ok) throw Error();
      return go("/sign-in");
    } catch {
      setError("offline");
      setBusy(false);
    }
  }
  const homeTitle =
    user?.home === "/admin"
      ? t("Administration", "الإدارة")
      : t("Student dashboard", "لوحة الطالب");
  const offline = t(
    "Connection unavailable. Check the local API and database.",
    "الاتصال مش متاح. اتأكد إن الخدمة وقاعدة البيانات شغّالين.",
  );
  const message = {
    credentials: t(
      "Email or password is incorrect.",
      "البريد أو كلمة السر غلط.",
    ),
    duplicate: t(
      "This email already has an account.",
      "البريد ده متسجّل بالفعل.",
    ),
    invalid: t(
      "Check your name, email and password.",
      "راجع الاسم والبريد وكلمة السر.",
    ),
    offline,
  }[error];
  const direction = ar ? "rtl" : "ltr";
  const signin = t("Sign in", "تسجيل الدخول");
  const register = t("Create student account", "إنشاء حساب طالب");
  const homeLink = t("Home", "الرئيسية");
  const title = user
    ? path === "/onboarding"
      ? t("Academic profile", "الملف الدراسي")
      : path === "/grades" ? t("Courses and grades › Final calculator", "المواد والدرجات ‹ حاسبة الفاينل") : homeTitle
    : t("University workspace", "مساحة الجامعة");

  return (
    <WorkspaceShell
      t={t}
      title={title}
      path={path}
      direction={direction}
      dark={dark}
      user={user}
      busy={busy}
      onLanguage={() => change("language", ar ? "en" : "ar")}
      onTheme={() => change("theme", dark ? "light" : "dark")}
      onLogout={logout}
    >
      {message && user && <StatusMessage tone="error">{message}</StatusMessage>}
      {status === "loading" ? (
        <StatusMessage live>{t("Opening workspace…", "جاري فتح المساحة…")}</StatusMessage>
      ) : status === "offline" ? (
        <Card className="public-card">
          <PageHeading>{t("Workspace unavailable", "المساحة مش متاحة")}</PageHeading>
          <p>{offline}</p>
          <Button onClick={() => { setStatus("loading"); retry((n) => n + 1); }}>
            {t("Retry", "حاول تاني")}
          </Button>
        </Card>
      ) : user && path === "/grades" ? (
        <Grades t={t} />
      ) : user ? (
        <section>
          <PageHeading>{title}</PageHeading>
          <AcademicWorkspace
            admin={user.home === "/admin"}
            onboarding={path === "/onboarding"}
            t={t}
          />
        </section>
      ) : path === "/" ? (
        <section className="landing">
          <div className="landing-copy">
            <p className="eyebrow">{t("Student & admin access", "دخول الطلبة والإدارة")}</p>
            <PageHeading>{t("Your university workspace", "مساحتك الجامعية")}</PageHeading>
            <p>
              {t(
                "Sign in to open your dashboard, or create a student account to get started.",
                "ادخل علشان تفتح لوحتك، أو اعمل حساب طالب وابدأ.",
              )}
            </p>
            <div className="actions">
              <ActionLink href="/sign-in" primary>{signin}</ActionLink>
              <ActionLink href="/register">{register}</ActionLink>
            </div>
          </div>
          <div className="landing-art"><CampusArt /></div>
        </section>
      ) : path === "/sign-in" || registering ? (
        <Card className="public-card">
          <PageHeading>{registering ? register : signin}</PageHeading>
          <form onSubmit={submit} className="account-form">
            {registering && (
              <Field label={t("Display name", "الاسم")}>
                <input name="display_name" autoComplete="name" dir="auto" required maxLength={80} />
              </Field>
            )}
            <Field label={t("Email", "البريد الإلكتروني")}>
              <input type="email" name="email" dir="ltr" autoComplete="username" required maxLength={254} />
            </Field>
            <Field
              label={t("Password", "كلمة السر")}
              hint={registering && t("At least 10 characters", "١٠ حروف على الأقل")}
            >
              <input
                type="password"
                name="password"
                dir="auto"
                autoComplete={registering ? "new-password" : "current-password"}
                minLength={registering ? 10 : 1}
                maxLength={128}
                required
              />
            </Field>
            <Button variant="primary" disabled={busy}>
              {busy ? t("Please wait…", "لحظة…") : registering ? register : signin}
            </Button>
          </form>
          {message && <StatusMessage tone="error">{message}</StatusMessage>}
          <a href={registering ? "/sign-in" : "/register"}>{registering ? signin : register}</a>
        </Card>
      ) : (
        <Card className="public-card">
          <PageHeading>{t("Page not found", "الصفحة مش موجودة")}</PageHeading>
          <a href="/">{homeLink}</a>
        </Card>
      )}
    </WorkspaceShell>
  );
}
