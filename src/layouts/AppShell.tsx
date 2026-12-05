import { useI18n } from "../i18n";
import { Suspense, useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { LoadingBlock } from "../components/clinical/States";
import { APP_NAV } from "../data/appNav";
import { useAuth } from "../context/AuthContext";
import { ClinicalProvider } from "../context/ClinicalContext";
import { cn } from "../utils/cn";
import useDocumentTitle from "../hooks/useDocumentTitle";

const COLLAPSE_KEY = "pmai.sidebar.collapsed";

/** Reads the saved sidebar choice. With no saved choice, tablets start with the slim rail. */
function initialCollapsed(): boolean {
  try {
    const saved = window.localStorage.getItem(COLLAPSE_KEY);
    if (saved === "1") return true;
    if (saved === "0") return false;
  } catch {
    /* storage unavailable */
  }
  return window.innerWidth < 1024;
}

function ShellBody() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobileOpen(false);
  }

  const toggle = () =>
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {
        /* storage unavailable */
      }
      return !c;
    });

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-navy-950">
      <a href="#app-main" className="skip-link">{t("Skip to content")}</a>
      <aside
        className={cn("fixed inset-y-0 start-0 z-40 hidden border-e border-white/10 transition-[width] duration-200 md:block", collapsed ? "w-[76px]" : "w-[264px]")}
      >
        <Sidebar collapsed={collapsed} onToggle={toggle} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-navy-950/80 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 start-0 w-[280px] max-w-[85vw] border-e border-white/10" role="dialog" aria-modal="true" aria-label={t("Navigation menu")}>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t("Close navigation menu")}
              className="absolute end-3 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:text-ink"
            >
              <X aria-hidden="true" className="icon-lg" />
            </button>
            <Sidebar collapsed={false} mobile onToggle={toggle} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className={cn("transition-[padding] duration-200", collapsed ? "md:ps-[76px]" : "md:ps-[264px]")}>
        <Header onMenu={() => setMobileOpen(true)} />
        <main id="app-main" className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6">
          <Suspense fallback={<LoadingBlock label={t("Loading page")} className="min-h-[50vh]" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}

/** Shared shell for every clinical page. Requires a signed-in clinician. */
export default function AppShell() {
  const { t } = useI18n();
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  useDocumentTitle(APP_NAV.find((i) => pathname.startsWith(i.to))?.title);

  // The token is checked against the API before the shell renders, so a stale
  // session lands on the login page instead of an empty workspace.
  if (loading) return <LoadingBlock label={t("Checking your session")} className="min-h-screen" />;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <ClinicalProvider>
      <ShellBody />
    </ClinicalProvider>
  );
}
