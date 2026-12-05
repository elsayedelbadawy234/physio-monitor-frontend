import { useI18n, tx } from "../../i18n";
import { Link } from "react-router-dom";
import Logo from "../common/Logo";
import { CLINICAL_MODULES } from "../../data/modules";

const ACCOUNT_LINKS = [
  { label: "Login", to: "/login" },
  { label: "Create account", to: "/register" },
  { label: "Forgot password", to: "/forgot-password" },
  { label: "Reset password", to: "/reset-password" },
];

const SITE_LINKS = [
  { label: "Home", to: "/#home" },
  { label: "Features", to: "/#features" },
  { label: "How it works", to: "/#how-it-works" },
  { label: "About", to: "/#about" },
];

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="relative border-t border-white/10 bg-navy-900/40">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo size="md" />
            <p className="mt-4 max-w-xs text-[13px] leading-relaxed text-muted">
              {t("AI-powered clinical monitoring and rehabilitation platform.")}
            </p>
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] text-muted">
              {t("Smart Healthcare")}
            </p>
          </div>

          <nav aria-label={t("Platform")}>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/80">{t("Platform")}</h2>
            <ul className="mt-4 space-y-2.5">
              {tx(t, CLINICAL_MODULES).map((module) => (
                <li key={module.key}>
                  <Link
                    to="/#features"
                    className="text-[13px] text-muted transition-colors hover:text-cyan-bright"
                  >
                    {module.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t("Site")}>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/80">{t("Site")}</h2>
            <ul className="mt-4 space-y-2.5">
              {SITE_LINKS.map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className="text-[13px] text-muted transition-colors hover:text-cyan-bright">
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t("Account")}>
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink/80">{t("Account")}</h2>
            <ul className="mt-4 space-y-2.5">
              {ACCOUNT_LINKS.map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className="text-[13px] text-muted transition-colors hover:text-cyan-bright">
                    {t(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-[12px] text-muted/70 sm:flex-row sm:items-center sm:justify-between">
          <p>{t("Physio Monitor AI. Not a medical device.")}</p>
        </div>
      </div>
    </footer>
  );
}
