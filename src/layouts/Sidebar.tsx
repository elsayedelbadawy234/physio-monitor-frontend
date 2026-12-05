import { useI18n, tx } from "../i18n";
import { NavLink } from "react-router-dom";
import { PanelLeftClose, PanelLeftOpen, ShieldCheck } from "lucide-react";
import Logo from "../components/common/Logo";
import Tooltip from "../components/ui/Tooltip";
import { APP_NAV } from "../data/appNav";
import { cn } from "../utils/cn";

export default function Sidebar({ collapsed, onToggle, onNavigate, mobile }: { collapsed: boolean; onToggle: () => void; onNavigate?: () => void; mobile?: boolean }) {
  const { t } = useI18n();
  const slim = collapsed && !mobile;
  return (
    <div className="flex h-full flex-col bg-navy-900/95 px-3 py-4">
      <div className={cn("flex items-center", slim ? "justify-center" : "justify-between px-1")}>
        {slim ? <Logo size="md" showWordmark={false} to="/app/live-monitor" /> : <Logo size="md" to="/app/live-monitor" />}
      </div>

      <nav aria-label={t("Clinical navigation")} className="mt-7 flex-1">
        <ul className="space-y-1.5">
          {tx(t, APP_NAV).map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                onClick={onNavigate}
                title={slim ? item.label : undefined}
                aria-label={slim ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    "group flex items-center gap-3 rounded-xl border px-3 py-3 text-[14px] font-medium transition-colors",
                    slim && "justify-center px-0",
                    isActive
                      ? "border-cyan-bright/50 bg-cyan-bright/10 text-ink shadow-[0_0_28px_-14px_rgba(0,217,255,0.9)]"
                      : "border-transparent text-muted hover:bg-white/5 hover:text-ink",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon aria-hidden="true" className={cn("icon-lg shrink-0", isActive ? "text-cyan-bright" : "text-muted group-hover:text-cyan-bright")} />
                    {!slim && <span className="truncate">{item.short}</span>}
                    {!slim && isActive && <span aria-hidden="true" className="ms-auto h-1.5 w-1.5 rounded-full bg-cyan-bright" />}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {!slim && (
        <div className="mb-3 rounded-xl border border-cyan-bright/20 bg-cyan-bright/[0.05] p-4 text-center">
          <ShieldCheck aria-hidden="true" className="mx-auto h-7 w-7 text-teal-glow" />
          <p className="mt-2 text-[13px] font-semibold leading-snug text-ink">{t("Smart Healthcare")}<br />{t("Better Care")}</p>
        </div>
      )}

      <div className={cn("flex items-center", slim ? "justify-center" : "justify-between px-1")}>
        {!slim && <span className="text-[12px] text-muted/70">v1.0.0</span>}
        {!mobile && (
          <Tooltip text={collapsed ? t("Expand sidebar") : t("Collapse sidebar")} side="top">
            <button
              type="button"
              onClick={onToggle}
              aria-label={collapsed ? t("Expand sidebar") : t("Collapse sidebar")}
              aria-pressed={collapsed}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-white/5 hover:text-ink"
            >
              {collapsed ? <PanelLeftOpen aria-hidden="true" className="icon-md" /> : <PanelLeftClose aria-hidden="true" className="icon-md" />}
            </button>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

