import { useI18n } from "../i18n";
import { Link } from "react-router-dom";
import { ArrowLeft, Compass } from "lucide-react";
import Button from "../components/common/Button";
import Logo from "../components/common/Logo";

export default function NotFoundPage() {
  const { t } = useI18n();
  return (
    <div className="relative flex min-h-[80vh] items-center justify-center px-4 py-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid-backdrop opacity-30" />

      <div className="relative w-full max-w-md text-center">
        <div className="flex justify-center">
          <Logo size="lg" showWordmark={false} />
        </div>
        <p className="mt-6 font-display text-[64px] font-semibold leading-none text-gradient">404</p>
        <h1 className="mt-3 text-xl font-semibold text-ink">{t("This page could not be found")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t("The link may be out of date, or the page has moved.")}
        </p>

        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Button to="/" iconLeft={<ArrowLeft aria-hidden="true" className="h-4 w-4" />}>
            {t("Back to home")}
          </Button>
          <Button to="/login" variant="secondary" iconLeft={<Compass aria-hidden="true" className="h-4 w-4" />}>
            {t("Go to login")}
          </Button>
        </div>

        <p className="mt-6 text-[12px] text-muted/60">
          {t("Looking for a section?")}{" "}
          <Link to="/#features" className="text-cyan-bright underline-offset-2 hover:underline">
            {t("Features")}
          </Link>
        </p>
      </div>
    </div>
  );
}
