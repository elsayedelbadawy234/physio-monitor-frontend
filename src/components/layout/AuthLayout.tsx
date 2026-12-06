import PreferenceToggles from "../common/PreferenceToggles";
import { useI18n } from "../../i18n";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import Logo from "../common/Logo";
import EcgLine from "../medical/EcgLine";
import SafeImage from "../ui/SafeImage";

interface AuthLayoutProps {
  children: ReactNode;
  image: string;
  imageAlt: string;
  panelTitle: string;
  panelPoints: string[];
}

/** Split-screen shell shared by login, registration and password screens. */
export default function AuthLayout({
  children,
  image,
  imageAlt,
  panelTitle,
  panelPoints,
}: AuthLayoutProps) {
  const { t } = useI18n();
  return (
    <div className="relative min-h-screen bg-navy-950">
      <a href="#auth-form" className="skip-link">
        {t("Skip to form")}
      </a>

      <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)]">
        <div className="relative flex flex-col px-4 py-8 sm:px-8 lg:px-14 lg:py-10">
          <div className="flex items-center justify-between gap-4">
            <Logo size="md" />
            <PreferenceToggles />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-white/5 hover:text-ink"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              {t("Back to site")}
            </Link>
          </div>

          <div className="flex flex-1 items-center justify-center py-10">
            <div id="auth-form" className="w-full max-w-[440px]">
              {children}
            </div>
          </div>

          <p className="mx-auto flex max-w-[440px] items-center justify-center gap-2 text-center text-[11px] leading-relaxed text-muted/60">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            {t("Your account and clinical data are stored on our server, in your account.")}
          </p>
        </div>

        <aside className="relative hidden overflow-hidden border-s border-white/10 lg:block">
          <div className="absolute inset-0">
            <SafeImage
              src={image}
              alt={imageAlt}
              className="h-full w-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/85 to-navy-950/45" />
            <div className="absolute inset-0 grid-backdrop opacity-25" />
          </div>

          <div className="relative flex h-full flex-col justify-between p-10">
            <div>
              <EcgLine className="mb-6 h-12 text-cyan-bright/70" beats={5} />
              <h2 className="max-w-sm text-2xl font-semibold leading-snug text-ink">{panelTitle}</h2>
              <ul className="mt-6 space-y-3">
                {panelPoints.map((point) => (
                  <li key={point} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted">
                    <span
                      aria-hidden="true"
                      className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-bright"
                    />
                    {point}
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-[11px] uppercase tracking-[0.22em] text-muted/50">
              {t("Physio Monitor AI - Clinical Platform")}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
