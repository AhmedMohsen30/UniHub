import { useEffect, useState, type FormEvent } from "react";
import "./style.css";

type Account = {
  id: number;
  display_name: string;
  email: string;
  home: "/admin" | "/dashboard";
};
type Status = "loading" | "ready" | "offline";
const path = window.location.pathname;
const protectedPage = ["/dashboard", "/admin"].includes(path);
const registering = path === "/register";

function go(url: string) {
  window.location.replace(url);
}

async function request(url: string, method = "GET", body?: object) {
  return fetch("/api/v1" + url, {
    method,
    cache: "no-store",
    credentials: "same-origin",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
}

export default function App() {
  const [user, setUser] = useState<Account | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [folded, fold] = useState(false);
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
          if (path !== account.home) return go(account.home);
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
  return (
    <div className={"shell " + (folded ? "folded" : "")}>
      <a className="skip" href="#main">
        {t("Skip to content", "انتقل للمحتوى")}
      </a>
      <aside>
        <a className="brand" href={user?.home ?? "/"} aria-label="UniHub">
          <span className="mark" aria-hidden="true">
            U
          </span>
          <strong>UniHub</strong>
        </a>
        <button
          className="fold"
          aria-label={
            folded
              ? t("Expand navigation", "توسيع القائمة")
              : t("Collapse navigation", "طي القائمة")
          }
          aria-expanded={!folded}
          onClick={() => fold(!folded)}
        >
          {folded ? "»" : "«"}
        </button>
        <nav>
          <a href={user?.home ?? "/"} aria-label={user ? homeTitle : homeLink}>
            <span aria-hidden="true">⌂</span>
            <span>{user ? homeTitle : homeLink}</span>
          </a>
        </nav>
        {user && (
          <button
            className="logout"
            disabled={busy}
            onClick={logout}
            aria-label={t("Sign out", "خروج")}
          >
            <span aria-hidden="true">↪</span>
            <span>{t("Sign out", "خروج")}</span>
          </button>
        )}
      </aside>
      <div className="workspace">
        <header>
          <span dir="auto">{t("University workspace", "مساحة الجامعة")}</span>
          <div className="controls">
            <button
              lang={ar ? "en" : "ar"}
              onClick={() => change("language", ar ? "en" : "ar")}
            >
              {ar ? "English" : "العربية"}
            </button>
            <button
              aria-label={
                dark
                  ? t("Light theme", "المظهر الفاتح")
                  : t("Dark theme", "المظهر الداكن")
              }
              onClick={() => change("theme", dark ? "light" : "dark")}
            >
              {dark ? "☀" : "☾"}
            </button>
          </div>
        </header>
        <main id="main" tabIndex={-1} dir={direction}>
          {status === "loading" ? (
            <p role="status">{t("Opening workspace…", "جاري فتح المساحة…")}</p>
          ) : status === "offline" ? (
            <section>
              <h1>{t("Workspace unavailable", "المساحة مش متاحة")}</h1>
              <p>{offline}</p>
              <button
                onClick={() => {
                  setStatus("loading");
                  retry((n) => n + 1);
                }}
              >
                {t("Retry", "حاول تاني")}
              </button>
            </section>
          ) : user ? (
            <section>
              <p className="eyebrow">
                <bdi>{user.display_name}</bdi>
              </p>
              <h1>{homeTitle}</h1>
              <div className="panel">
                <h2>
                  {user.home === "/admin"
                    ? t("Admin activity", "نشاط الإدارة")
                    : t("Your workspace", "مساحتك")}
                </h2>
                <p>
                  {user.home === "/admin"
                    ? t(
                        "No administrative items to review.",
                        "مفيش عناصر إدارية للمراجعة.",
                      )
                    : t("Your dashboard is empty.", "لوحتك فاضية حاليًا.")}
                </p>
              </div>
            </section>
          ) : path === "/" ? (
            <section className="landing">
              <div className="hero">
                <p className="eyebrow">
                  {t("Student & admin access", "دخول الطلبة والإدارة")}
                </p>
                <h1>{t("Your university workspace", "مساحتك الجامعية")}</h1>
                <p>
                  {t(
                    "Sign in to open your dashboard, or create a student account to get started.",
                    "ادخل علشان تفتح لوحتك، أو اعمل حساب طالب وابدأ.",
                  )}
                </p>
                <div className="actions">
                  <a className="primary" href="/sign-in">
                    {signin}
                  </a>
                  <a className="secondary" href="/register">
                    {register}
                  </a>
                </div>
              </div>
              <div className="drawing" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
              </div>
            </section>
          ) : path === "/sign-in" || registering ? (
            <section className="form-panel">
              <h1>{registering ? register : signin}</h1>
              <form onSubmit={submit}>
                {registering && (
                  <label>
                    {t("Display name", "الاسم")}
                    <input
                      name="display_name"
                      autoComplete="name"
                      dir="auto"
                      required
                      maxLength={80}
                    />
                  </label>
                )}
                <label>
                  {t("Email", "البريد الإلكتروني")}
                  <input
                    type="email"
                    name="email"
                    dir="ltr"
                    autoComplete="username"
                    required
                    maxLength={254}
                  />
                </label>
                <label>
                  {t("Password", "كلمة السر")}
                  <input
                    type="password"
                    name="password"
                    dir="auto"
                    autoComplete={
                      registering ? "new-password" : "current-password"
                    }
                    minLength={registering ? 10 : 1}
                    maxLength={128}
                    required
                  />
                  {registering && (
                    <small>
                      {t("At least 10 characters", "١٠ حروف على الأقل")}
                    </small>
                  )}
                </label>
                <button className="primary" disabled={busy}>
                  {busy
                    ? t("Please wait…", "لحظة…")
                    : registering
                      ? register
                      : signin}
                </button>
              </form>
              <a href={registering ? "/sign-in" : "/register"}>
                {registering ? signin : register}
              </a>
            </section>
          ) : (
            <section>
              <h1>{t("Page not found", "الصفحة مش موجودة")}</h1>
              <a href="/">{homeLink}</a>
            </section>
          )}
          {message && <p role="alert">{message}</p>}
        </main>
      </div>
    </div>
  );
}
