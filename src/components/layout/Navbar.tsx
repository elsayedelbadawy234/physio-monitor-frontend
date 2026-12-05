import PreferenceToggles from "../common/PreferenceToggles";
import { useI18n, tx } from "../../i18n";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LogOut, Menu, X } from "lucide-react";
import Logo from "../common/Logo";
import Button from "../common/Button";
import { PRIMARY_NAV } from "../../data/navigation";
import { useAuth } from "../../context/AuthContext";
import { useScrollSpy } from "../../hooks/useScrollSpy";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { cn } from "../../utils/cn";
import type { NavItem } from "../../types";

const SECTION_IDS = PRIMARY_NAV.map((item) => item.sectionId ?? "").filter(Boolean);

export default function Navbar() {
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const routeKey = `${location.pathname}${location.hash}`;
  const [openKey, setOpenKey] = useState<string | null>(null);
  const open = openKey === routeKey;
  const setOpen = (next: boolean | ((current: boolean) => boolean)) => {
    const value = typeof next === "function" ? next(open) : next;
    setOpenKey(value ? routeKey : null);
  };
  const isLanding = location.pathname === "/";
  const activeSection = useScrollSpy(SECTION_IDS);

  useBodyScrollLock(open);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenKey(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const handleNavClick = (event: React.MouseEvent<HTMLAnchorElement>, item: NavItem) => {
    setOpen(false);
    if (!isLanding || !item.sectionId) return;

    const target = document.getElementById(item.sectionId);
    if (!target) return;

    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState(null, "", item.href);
  };

  const isActive = (item: NavItem) => isLanding && item.sectionId === activeSection;

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled || open
          ? "border-b border-white/10 bg-navy-950/95 shadow-[0_18px_40px_-32px_rgba(0,0,0,0.9)] backdrop-blur-xl"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo size="md" />

        <nav aria-label={t("Primary")} className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {tx(t, PRIMARY_NAV).map((item) => (
              <li key={item.label}>
                <Link
                  to={item.href}
                  onClick={(event) => handleNavClick(event, item)}
                  aria-current={isActive(item) ? "true" : undefined}
                  className={cn(
                    "relative rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors",
                    isActive(item) ? "text-ink" : "text-muted hover:text-ink",
                  )}
                >
                  {item.label}
                  {isActive(item) && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3 -bottom-[1px] h-[2px] rounded-full bg-gradient-to-r from-cyan-bright to-electric"
                    />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <PreferenceToggles />
          {user ? (
            <>
              <span className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-success">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-success pulse-soft" />
                {t("Signed in")}
              </span>
              <Button to="/app/live-monitor" size="sm">
                {t("Open platform")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  signOut();
                  navigate("/");
                }}
                iconLeft={<LogOut aria-hidden="true" className="h-4 w-4" />}
              >
                {t("Sign out")}
              </Button>
            </>
          ) : (
            <>
              <Button to="/login" variant="ghost" size="md">
                {t("Login")}
              </Button>
              <Button to="/register" variant="primary" size="md">
                {t("Get Started")}
              </Button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? t("Close menu") : t("Open menu")}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] text-ink transition-colors hover:bg-white/10 lg:hidden"
        >
          {open ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            key="mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-white/10 bg-navy-950/95 backdrop-blur-xl lg:hidden"
          >
            <nav aria-label={t("Mobile")} className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
              <ul className="space-y-1">
                {tx(t, PRIMARY_NAV).map((item) => (
                  <li key={item.label}>
                    <Link
                      to={item.href}
                      onClick={(event) => handleNavClick(event, item)}
                      className={cn(
                        "block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                        isActive(item) ? "bg-white/[0.06] text-ink" : "text-muted hover:bg-white/[0.04] hover:text-ink",
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-4 grid gap-2 border-t border-white/10 pt-4">
                <PreferenceToggles className="justify-center" />
                {user ? (
                  <>
                    <p className="px-1 text-xs text-muted">{user.name}</p>
                    <Button to="/app/live-monitor" fullWidth>
                      {t("Open platform")}
                    </Button>
                    <Button
                      variant="secondary"
                      fullWidth
                      onClick={() => {
                        signOut();
                        setOpen(false);
                        navigate("/");
                      }}
                      iconLeft={<LogOut aria-hidden="true" className="h-4 w-4" />}
                    >
                      {t("Sign out")}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button to="/login" variant="secondary" fullWidth>
                      {t("Login")}
                    </Button>
                    <Button to="/register" variant="primary" fullWidth>
                      {t("Get Started")}
                    </Button>
                  </>
                )}
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
