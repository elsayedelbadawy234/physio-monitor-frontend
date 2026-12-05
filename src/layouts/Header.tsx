import PreferenceToggles from "../components/common/PreferenceToggles";
import { useI18n, tx } from "../i18n";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, Globe, LogOut, Menu, Plus, UserRound } from "lucide-react";
import Breadcrumbs from "./Breadcrumbs";
import StatusPill from "../components/clinical/StatusPill";
import Tooltip from "../components/ui/Tooltip";
import { APP_NAV } from "../data/appNav";
import { useAuth } from "../context/AuthContext";
import { useClinical } from "../context/ClinicalContext";
import { useOutsideClose } from "../hooks/useOutsideClose";
import { cn } from "../utils/cn";

export default function Header({ onMenu }: { onMenu: () => void }) {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { patient, patients, setPatientId, monitorStatus, notifications, unreadCount, markAllRead } = useClinical();
  const current = tx(t, APP_NAV.find((i) => pathname.startsWith(i.to)) ?? APP_NAV[0]);

  const [patientOpen, setPatientOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const patientRef = useOutsideClose(patientOpen, () => setPatientOpen(false));
  const bellRef = useOutsideClose(bellOpen, () => setBellOpen(false));
  const profileRef = useOutsideClose(profileOpen, () => setProfileOpen(false));

  const status =
    monitorStatus === "live"
      ? { tone: "normal" as const, label: t("Live monitoring") }
      : monitorStatus === "waiting"
        ? { tone: "warning" as const, label: t("Waiting for data") }
        : monitorStatus === "paused"
          ? { tone: "neutral" as const, label: t("Monitor paused") }
          : { tone: "neutral" as const, label: t("Monitor idle") };

  const name = user?.name ?? "";

  return (
    <header className="glass-bar sticky top-0 z-30 border-b border-white/10">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 basis-full items-center gap-3 sm:basis-auto sm:flex-1">
          <button
            type="button"
            onClick={onMenu}
            aria-label={t("Open navigation menu")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-muted hover:text-ink md:hidden"
          >
            <Menu aria-hidden="true" className="icon-lg" />
          </button>
          <div className="min-w-0 flex-1">
            <Breadcrumbs title={current.short} />
            <h1 className="type-page-title truncate">{current.title}</h1>
            <p className="hidden truncate text-[12px] text-muted md:block">{current.subtitle}</p>
          </div>

          <div className="hidden xl:block">
            <StatusPill tone={status.tone} dot={monitorStatus === "live"}>
              {status.label}
            </StatusPill>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PreferenceToggles />
          <div ref={patientRef} className="relative">
            <button
              type="button"
              onClick={() => setPatientOpen((open) => !open)}
              aria-haspopup="listbox"
              aria-expanded={patientOpen}
              aria-label={patient ? t("Patient context: {id} {name}. Change patient", { id: patient.id, name: patient.name }) : t("No patient selected. Choose a patient")}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-start text-[13px] hover:border-cyan-bright/40"
            >
              <UserRound aria-hidden="true" className="h-4 w-4 text-cyan-bright" />
              <span className="leading-tight">
                <span className="block text-[10px] uppercase tracking-[0.12em] text-muted">{t("Patient")}</span>
                <span className="block max-w-[150px] truncate font-semibold text-ink">{patient ? `${patient.id} · ${patient.name}` : t("None selected")}</span>
              </span>
              <ChevronDown aria-hidden="true" className="h-4 w-4 text-muted" />
            </button>
            {patientOpen && (
              <ul role="listbox" aria-label={t("Select patient context")} className="surface-card absolute end-0 z-40 mt-2 w-72 max-w-[85vw] space-y-0.5 rounded-card-sm p-1.5">
                {patients.length === 0 && <li className="px-3 py-2 text-[12.5px] text-muted">{t("No patients yet.")}</li>}
                {patients.map((entry) => (
                  <li key={entry.id} role="option" aria-selected={entry.id === patient?.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setPatientId(entry.id);
                        setPatientOpen(false);
                      }}
                      className={cn("w-full rounded-lg px-3 py-2 text-start text-[13px] hover:bg-white/5", entry.id === patient?.id && "bg-cyan-bright/10")}
                    >
                      <span className="block font-semibold text-ink">{entry.id} · {entry.name}</span>
                      <span className="block text-[11.5px] text-muted">{entry.condition || t("No condition recorded")}</span>
                    </button>
                  </li>
                ))}
                <li className="border-t border-white/10 pt-1">
                  <Link
                    to="/app/patient-records"
                    onClick={() => setPatientOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-[12.5px] font-medium text-cyan-bright hover:bg-white/5"
                  >
                    <Plus aria-hidden="true" className="h-3.5 w-3.5" /> {t("Manage patients")}
                  </Link>
                </li>
              </ul>
            )}
          </div>

          <div ref={bellRef} className="relative">
            <Tooltip text={t("Notifications")} side="bottom">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                aria-label={t("Notifications, {unreadCount} unread", { unreadCount })}
                aria-expanded={bellOpen}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-muted hover:text-ink"
              >
                <Bell aria-hidden="true" className="icon-lg" />
                {unreadCount > 0 && (
                  <span className="absolute -end-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-pink-hot px-1 text-[10px] font-bold text-[#fff]">{unreadCount}</span>
                )}
              </button>
            </Tooltip>
            {bellOpen && (
              <div className="surface-card absolute end-0 z-40 mt-2 w-80 max-w-[88vw] rounded-card-sm p-3">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-ink">{t("Notifications")}</p>
                  <button type="button" onClick={markAllRead} className="text-[12px] font-medium text-cyan-bright hover:underline">
                    {t("Mark all read")}
                  </button>
                </div>
                <ul className="space-y-2">
                  {notifications.map((n) => (
                    <li key={n.id} className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
                      <p className={cn("text-[12.5px] font-semibold", n.tone === "warning" ? "text-warning" : n.tone === "critical" ? "text-danger" : "text-ink")}>{t(n.title)}</p>
                      <p className="mt-0.5 text-[11.5px] text-muted">{t(n.detail)}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-1.5 ps-1.5 pe-2.5 hover:border-cyan-bright/40"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-cyan-bright to-electric text-[12px] font-bold text-on-accent">
                {name.replace(/^Dr\.?\s*/i, "").charAt(0).toUpperCase()}
              </span>
              <span className="hidden max-w-[130px] truncate text-[13px] font-medium text-ink md:block">{name}</span>
              <ChevronDown aria-hidden="true" className="h-4 w-4 text-muted" />
            </button>
            {profileOpen && (
              <div role="menu" className="surface-card absolute end-0 z-40 mt-2 w-60 rounded-card-sm p-1.5">
                <div className="border-b border-white/10 px-3 py-2">
                  <p className="truncate text-[13px] font-semibold text-ink">{name}</p>
                  <p className="truncate text-[11.5px] text-muted">{user?.email}</p>
                </div>
                <Link role="menuitem" to="/" onClick={() => setProfileOpen(false)} className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-muted hover:bg-white/5 hover:text-ink">
                  <Globe aria-hidden="true" className="h-4 w-4" /> {t("Back to website")}
                </Link>
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    signOut();
                    navigate("/login");
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[13px] text-muted hover:bg-white/5 hover:text-danger"
                >
                  <LogOut aria-hidden="true" className="h-4 w-4" /> {t("Sign out")}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="px-4 pb-2.5 xl:hidden">
        <StatusPill tone={status.tone} dot={monitorStatus === "live"}>
          {status.label}
        </StatusPill>
      </div>
    </header>
  );
}

