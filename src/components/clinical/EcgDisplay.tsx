import { useI18n } from "../../i18n";
import { Activity, Pause, Play } from "lucide-react";
import Panel from "./Panel";
import StatusPill from "./StatusPill";
import EcgCanvas from "./EcgCanvas";
import Button from "../common/Button";

interface EcgDisplayProps {
  /** Stream setting (the user's Start/Stop choice). */
  enabled: boolean;
  onToggle: () => void;
  /** True when the trace should actually animate. */
  running: boolean;
  bpm: number;
  /** When set, the trace is replaced by this message (no signal, waiting for finger). */
  blockedMessage?: string;
  /** Disables Start/Stop, e.g. when there is no signal. */
  controlsDisabled?: boolean;
}

/** Panel with the Lead II trace and its controls. */
export default function EcgDisplay({ enabled, onToggle, running, bpm, blockedMessage, controlsDisabled }: EcgDisplayProps) {
  const { t } = useI18n();
  return (
    <Panel
      title={t("Real-Time ECG")}
      icon={Activity}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill tone="info">{t("Lead II")}</StatusPill>
          <StatusPill tone={running ? "normal" : "neutral"} dot={running}>{running ? t("Live") : t("Stopped")}</StatusPill>
          <StatusPill tone="neutral">{t("25 mm/s | 10 mm/mV")}</StatusPill>
          <Button size="sm" variant="secondary" onClick={onToggle} disabled={controlsDisabled} iconLeft={enabled ? <Pause aria-hidden="true" className="icon-sm" /> : <Play aria-hidden="true" className="icon-sm" />}>
            {enabled ? t("Stop") : t("Start")}
          </Button>
        </div>
      }
    >
      <div className="relative h-[180px] overflow-hidden rounded-card-sm border border-white/10 bg-navy-950/70 sm:h-[220px]">
        {blockedMessage ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-[13px] text-muted">{blockedMessage}</div>
        ) : (
          <EcgCanvas running={running} bpm={bpm} />
        )}
      </div>
      <p className="mt-2 text-[11.5px] text-muted">{t("The waveform is drawn at the measured heart rate.")}</p>
    </Panel>
  );
}
