import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowRight, Bot, Check, ClipboardList, FileDown, ListChecks, Play, ShieldCheck, Sparkles, X,
} from "lucide-react";
import { useI18n } from "../../i18n";
import Panel from "../../components/clinical/Panel";
import StatusPill from "../../components/clinical/StatusPill";
import Button from "../../components/common/Button";
import InfoGrid from "../../components/clinical/InfoGrid";
import { EmptyState, ErrorState, LoadingBlock } from "../../components/clinical/States";
import { useClinical } from "../../context/ClinicalContext";
import { useToast } from "../../context/ToastContext";
import { ApiError, agent as agentApi, reports as reportsApi } from "../../api/client";
import type { ApiAgentProposal, ApiAgentRun } from "../../api/client";
import { generateReportFromSnapshot } from "../../utils/pdfReport";
import { formatTimestamp } from "../../utils/format";
import { cn } from "../../utils/cn";

const ALERT_TONE: Record<string, "normal" | "warning" | "critical" | "info" | "neutral"> = {
  info: "info",
  attention: "warning",
  urgent: "critical",
};

const ALERT_LABEL: Record<string, string> = {
  info: "Nothing needs attention",
  attention: "Worth a look",
  urgent: "Needs attention",
};

const PROPOSAL_ICON = {
  follow_up: Activity,
  session_plan: ClipboardList,
  report_draft: FileDown,
  complete_reading: ListChecks,
};

export default function AgentPage() {
  const { t } = useI18n();
  const { patient, refresh } = useClinical();
  const toast = useToast();

  const [runs, setRuns] = useState<ApiAgentRun[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [busyProposal, setBusyProposal] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!patient) {
      setRuns([]);
      setLoading(false);
      return;
    }
    try {
      const page = await agentApi.runs(patient.id);
      setRuns(page.items);
      setSelectedId((current) => current ?? page.items[0]?.id ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("The agent history could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [patient, t]);

  useEffect(() => {
    setLoading(true);
    setSelectedId(null);
    void load();
  }, [load]);

  const selected = useMemo(() => runs.find((run) => run.id === selectedId) ?? runs[0] ?? null, [runs, selectedId]);
  const pending = useMemo(
    () => (selected?.proposals ?? []).filter((proposal) => proposal.status === "pending"),
    [selected],
  );

  const runNow = async () => {
    if (!patient) return;
    setRunning(true);
    try {
      const run = await agentApi.run(patient.id);
      setRuns((current) => [run, ...current.filter((item) => item.id !== run.id)]);
      setSelectedId(run.id);
      toast.success(
        t("The agent finished its review"),
        t("{findings} finding(s), {proposals} draft(s) waiting for you.", {
          findings: run.findings.length,
          proposals: run.proposals?.length ?? 0,
        }),
      );
    } catch (err) {
      toast.error(t("The agent could not run"), err instanceof ApiError ? err.message : t("Unknown error. Try again."));
    } finally {
      setRunning(false);
    }
  };

  const decide = async (proposal: ApiAgentProposal, decision: "approve" | "dismiss") => {
    setBusyProposal(proposal.id);
    try {
      const updated = decision === "approve" ? await agentApi.approve(proposal.id) : await agentApi.dismiss(proposal.id);
      setRuns((current) =>
        current.map((run) =>
          run.id === updated.run_id
            ? { ...run, proposals: (run.proposals ?? []).map((item) => (item.id === updated.id ? updated : item)) }
            : run,
        ),
      );
      toast.success(
        decision === "approve" ? t("Approved") : t("Dismissed"),
        decision === "approve" ? t("It is now part of the patient's record.") : t("It stays in the run history as dismissed."),
      );
      if (updated.report_id) await refresh();
    } catch (err) {
      toast.error(t("The decision could not be saved"), err instanceof ApiError ? err.message : t("Unknown error. Try again."));
    } finally {
      setBusyProposal(null);
    }
  };

  const downloadReport = async (reportId: string) => {
    try {
      const report = await reportsApi.get(reportId);
      const name = await generateReportFromSnapshot(report);
      toast.success(t("Report exported"), name);
    } catch (err) {
      toast.error(t("PDF export failed"), err instanceof ApiError ? err.message : t("Unknown error. Try again."));
    }
  };

  if (!patient) {
    return (
      <Panel title={t("Rehabilitation agent")} icon={Bot}>
        <EmptyState
          title={t("No patient selected")}
          action={<Button size="sm" to="/app/patient-records" iconLeft={<ArrowRight aria-hidden="true" className="h-4 w-4" />}>{t("Open Patient Records")}</Button>}
        >
          {t("The agent reviews one patient at a time. Pick a patient in Patient Records, then come back.")}
        </EmptyState>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <Panel
        title={t("Rehabilitation agent")}
        icon={Bot}
        action={
          <Button size="sm" onClick={() => void runNow()} loading={running} iconLeft={<Play aria-hidden="true" className="h-4 w-4" />}>
            {t("Run agent now")}
          </Button>
        }
      >
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-2.5">
            <InfoGrid
              className="grid gap-2.5 sm:grid-cols-2"
              items={[
                { label: t("Patient"), value: patient.name },
                { label: t("Condition"), value: patient.condition || "--" },
                { label: t("Age and sex"), value: [patient.age !== null ? String(patient.age) : null, patient.sex].filter(Boolean).join(" · ") || "--" },
                { label: t("Runs recorded"), value: String(runs.length) },
              ]}
            />
            <p className="text-[12px] leading-relaxed text-muted">
              {t("The agent reads this patient's readings and sessions, asks the served model for its label, compares the latest values with the earlier ones and drafts what it thinks should happen next. It cannot apply anything medical: every draft waits for your approval.")}
            </p>
          </div>
          <div className="rounded-xl border border-cyan-bright/20 bg-cyan-bright/[0.05] p-3">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
              <ShieldCheck aria-hidden="true" className="h-4 w-4 text-teal-glow" />
              {t("How it runs")}
            </p>
            <ul className="mt-2 space-y-1.5 text-[11.5px] leading-relaxed text-muted">
              <li>{t("Started by you, by a closed rehabilitation session, or by completing a device reading.")}</li>
              <li>{t("Every step it takes is recorded with the run and kept in the audit log.")}</li>
              <li>{t("Model output is reported as a match to synthetic training data, never as a diagnosis.")}</li>
            </ul>
          </div>
        </div>
      </Panel>

      {loading ? (
        <Panel><LoadingBlock label={t("Loading the agent history")} /></Panel>
      ) : error ? (
        <Panel><ErrorState title={t("The agent history could not be loaded")} onRetry={() => void load()}>{error}</ErrorState></Panel>
      ) : runs.length === 0 ? (
        <Panel>
          <EmptyState
            title={t("The agent has not run for this patient yet")}
            action={<Button size="sm" onClick={() => void runNow()} loading={running} iconLeft={<Sparkles aria-hidden="true" className="h-4 w-4" />}>{t("Run the first review")}</Button>}
          >
            {t("It works from the stored readings and sessions, so it is worth running once this patient has at least one reading.")}
          </EmptyState>
        </Panel>
      ) : (
        <div className="grid gap-4 xl:grid-cols-12">
          <Panel title={t("Runs")} icon={ListChecks} className="xl:col-span-4">
            <ul className="space-y-2">
              {runs.map((run) => (
                <li key={run.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(run.id)}
                    aria-pressed={selected?.id === run.id}
                    className={cn(
                      "w-full rounded-xl border px-3 py-2.5 text-start transition-colors",
                      selected?.id === run.id
                        ? "border-cyan-bright/50 bg-cyan-bright/10"
                        : "border-white/10 hover:border-white/25",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-ink">{t(run.trigger_label)}</span>
                      <StatusPill tone={ALERT_TONE[run.alert_level ?? "info"] ?? "neutral"}>
                        {t(ALERT_LABEL[run.alert_level ?? "info"])}
                      </StatusPill>
                    </div>
                    <p className="mt-1 text-[11px] text-muted">{formatTimestamp(run.created_at)}</p>
                    {run.summary && <p className="mt-1 line-clamp-2 text-[11.5px] text-muted">{run.summary}</p>}
                    {(run.proposals ?? []).some((proposal) => proposal.status === "pending") && (
                      <p className="mt-1 text-[11px] font-medium text-warning">
                        {t("{n} draft(s) waiting", { n: (run.proposals ?? []).filter((p) => p.status === "pending").length })}
                      </p>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          <div className="space-y-4 xl:col-span-8">
            {selected && (
              <>
                <Panel
                  title={t("What it found")}
                  icon={Activity}
                  action={
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill tone={ALERT_TONE[selected.alert_level ?? "info"] ?? "neutral"} dot>
                        {t(ALERT_LABEL[selected.alert_level ?? "info"])}
                      </StatusPill>
                      <span className="text-[11.5px] text-muted">{formatTimestamp(selected.created_at)}</span>
                    </div>
                  }
                >
                  {selected.findings.length === 0 ? (
                    <EmptyState title={t("No finding in this run")}>{t("The agent reviewed the record and had nothing to raise.")}</EmptyState>
                  ) : (
                    <ul className="space-y-2">
                      {selected.findings.map((finding) => (
                        <li key={finding.code} className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-[12.5px] font-semibold text-ink">{t(finding.title)}</p>
                            <StatusPill tone={ALERT_TONE[finding.severity] ?? "neutral"}>{t(finding.severity)}</StatusPill>
                          </div>
                          <p className="mt-1 text-[12px] leading-relaxed text-muted">{finding.detail}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                  {selected.metrics.model && (
                    <p className="mt-3 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-[11.5px] leading-relaxed text-muted">
                      {selected.metrics.model.available
                        ? t("Served model: {label} at {value}% probability. {note}", {
                            label: selected.metrics.model.label ?? "--",
                            value: selected.metrics.model.confidence != null ? (selected.metrics.model.confidence * 100).toFixed(1) : "--",
                            note: selected.metrics.model_disclaimer ?? "",
                          })
                        : t("Served model: not run for this reading ({reason}).", { reason: selected.metrics.model.reason ?? "--" })}
                    </p>
                  )}
                </Panel>

                <Panel title={t("Drafts waiting for you")} icon={ClipboardList} action={<span className="text-[11.5px] text-muted">{t("{n} pending", { n: pending.length })}</span>}>
                  {(selected.proposals ?? []).length === 0 ? (
                    <EmptyState title={t("Nothing was proposed in this run")} />
                  ) : (
                    <ul className="space-y-2.5">
                      {(selected.proposals ?? []).map((proposal) => {
                        const Icon = PROPOSAL_ICON[proposal.kind] ?? ClipboardList;
                        const decided = proposal.status !== "pending";
                        return (
                          <li key={proposal.id} className={cn("rounded-xl border px-3 py-3", decided ? "border-white/10 bg-white/[0.02]" : "border-cyan-bright/25 bg-cyan-bright/[0.06]")}>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                                  <Icon aria-hidden="true" className="h-4 w-4 text-cyan-bright" />
                                  {t(proposal.title)}
                                </p>
                                <p className="mt-1 text-[12px] leading-relaxed text-muted">{proposal.body}</p>
                              </div>
                              {decided && (
                                <StatusPill tone={proposal.status === "approved" ? "normal" : "neutral"}>
                                  {t(proposal.status === "approved" ? "Approved" : "Dismissed")}
                                </StatusPill>
                              )}
                            </div>
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              {!decided && (
                                <>
                                  <Button size="sm" onClick={() => void decide(proposal, "approve")} loading={busyProposal === proposal.id} iconLeft={<Check aria-hidden="true" className="h-4 w-4" />}>
                                    {t("Approve")}
                                  </Button>
                                  <Button size="sm" variant="secondary" onClick={() => void decide(proposal, "dismiss")} disabled={busyProposal === proposal.id} iconLeft={<X aria-hidden="true" className="h-4 w-4" />}>
                                    {t("Dismiss")}
                                  </Button>
                                </>
                              )}
                              {proposal.status === "approved" && proposal.report_id && (
                                <Button size="sm" variant="outline" onClick={() => void downloadReport(proposal.report_id as string)} iconLeft={<FileDown aria-hidden="true" className="h-4 w-4" />}>
                                  {t("Download the report")}
                                </Button>
                              )}
                              {proposal.kind === "complete_reading" && !decided && (
                                <Link to="/app/live-monitor" className="text-[12px] font-medium text-cyan-bright hover:underline">
                                  {t("Open Live Monitor")}
                                </Link>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Panel>

                <Panel title={t("What it did, step by step")} icon={ListChecks}>
                  <ol className="space-y-2">
                    {(selected.steps ?? []).map((step) => (
                      <li key={step.id} className="flex gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2.5">
                        <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-cyan-bright/30 bg-cyan-bright/10 font-mono text-[11px] font-semibold text-cyan-bright">
                          {step.position + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2 text-[12.5px] font-semibold text-ink">
                            {t(step.title)}
                            <span className="font-mono text-[10.5px] font-normal text-muted/80">{step.tool}</span>
                            {step.status === "skipped" && <StatusPill tone="neutral">{t("Skipped")}</StatusPill>}
                          </p>
                          <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{step.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </Panel>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
