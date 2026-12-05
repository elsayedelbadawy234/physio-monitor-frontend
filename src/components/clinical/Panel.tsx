import { useI18n } from "../../i18n";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "../../utils/cn";

interface PanelProps {
  title?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

/** Standard dark card used across every clinical page. */
export default function Panel({ title, icon: Icon, action, children, className, bodyClassName }: PanelProps) {
  const { t } = useI18n();
  return (
    <section className={cn("surface-card flex min-w-0 flex-col rounded-card p-4 sm:p-5", className)}>
      {(title || action) && (
        <header className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          {title && (
            <h2 className="type-section-title flex items-center gap-2">
              {Icon && <Icon aria-hidden="true" className="icon-md text-cyan-bright" />}
              {t(title)}
            </h2>
          )}
          {action}
        </header>
      )}
      <div className={cn("min-w-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}
