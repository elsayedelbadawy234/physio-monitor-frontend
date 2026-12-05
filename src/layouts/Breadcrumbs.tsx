import { useI18n } from "../i18n";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

/** Two-level breadcrumb: Clinical platform / current page. */
export default function Breadcrumbs({ title }: { title: string }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t("Breadcrumb")} className="hidden sm:block">
      <ol className="flex items-center gap-1 text-[11px] text-muted">
        <li>
          <Link to="/app/live-monitor" className="hover:text-ink">{t("Clinical platform")}</Link>
        </li>
        <li aria-hidden="true"><ChevronRight className="icon-sm !h-3 !w-3" /></li>
        <li aria-current="page" className="font-medium text-cyan-bright">{title}</li>
      </ol>
    </nav>
  );
}
