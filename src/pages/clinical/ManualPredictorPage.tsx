import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ClipboardList, Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useI18n } from "../../i18n";
import Panel from "../../components/clinical/Panel";
import StatusPill from "../../components/clinical/StatusPill";
import { ErrorState, LoadingBlock } from "../../components/clinical/States";
import Button from "../../components/common/Button";
import ClinicalResultCard from "../../components/clinical/ClinicalResultCard";
import { TextInput } from "../../components/ui/FormControls";
import { useToast } from "../../context/ToastContext";
import { assessVitals, loadDataset, overallSeverity, REFERENCE_BANDS } from "../../data/dataset";
import type { Dataset, VitalsInput } from "../../data/dataset";
import { ApiError, predictions as predictionsApi } from "../../api/client";
import type { ApiModelStatus, ApiTriage } from "../../api/client";
import { cn } from "../../utils/cn";

type Key = keyof VitalsInput;

interface Param {
  key: Key;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  digits: number;
}

const PARAMS: Param[] = [
  { key: "hr", label: "Heart Rate", unit: "bpm", min: 30, max: 220, step: 1, digits: 0 },
  { key: "spo2", label: "SpO2", unit: "%", min: 50, max: 100, step: 0.5, digits: 1 },
  { key: "sys", label: "Systolic BP", unit: "mmHg", min: 60, max: 260, step: 1, digits: 0 },
  { key: "dia", label: "Diastolic BP", unit: "mmHg", min: 30, max: 160, step: 1, digits: 0 },
  { key: "temp", label: "Body Temperature", unit: "°C", min: 30, max: 45, step: 0.1, digits: 1 },
];

const EMPTY: Record<Key, string> = { hr: "", spo2: "", sys: "", dia: "", temp: "" };

function validate(values: Record<Key, string>): Partial<Record<Key, string>> {
  const errors: Partial<Record<Key, string>> = {};
  PARAMS.forEach((param) => {
    const raw = values[param.key].trim();
    const value = Number(raw);
    if (raw === "" || Number.isNaN(value)) errors[param.key] = "Enter a number.";
    else if (value < param.min || value > param.max) errors[param.key] = `Use a value from ${param.min} to ${param.max} ${param.unit}.`;
  });
  if (!errors.sys && !errors.dia && Number(values.dia) >= Number(values.sys)) errors.dia = "Diastolic must be lower than systolic.";
  return errors;
}

const SEVERITY_TONE = { normal: "normal", warning: "warning", critical: "critical" } as const;

export default function ManualPredictorPage() {
  const { t } = useI18n();
  const toast = useToast();
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [datasetError, setDatasetError] = useState("");
  const [values, setValues] = useState<Record<Key, string>>(EMPTY);
  const [fall, setFall] = useState(false);
  const [touched, setTouched] = useState(false);
  const [result, setResult] = useState<{ input: VitalsInput; model: ApiModelStatus; triage: ApiTriage } | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState("");
  const [showMethod, setShowMethod] = useState(false);

  const load = useCallback(() => {
    setDatasetError("");
    loadDataset()
      .then(setDataset)
      .catch((error: unknown) => setDatasetError(error instanceof Error ? error.message : String(error)));
  }, []);

  useEffect(load, [load]);

  const errors = validate(values);
  const hasErrors = Object.keys(errors).length > 0;

  const setValue = (key: Key, next: string) => {
    setValues((current) => ({ ...current, [key]: next }));
    setResult(null);
  };

  const run = async () => {
    setTouched(true);
    if (hasErrors) {
      toast.error(t("Check the highlighted fields"), t("Every parameter needs a value inside its range."));
      return;
    }
    const input: VitalsInput = {
      hr: Number(values.hr),
      spo2: Number(values.spo2),
      sys: Number(values.sys),
      dia: Number(values.dia),
      temp: Number(values.temp),
    };
    setRunning(true);
    setRunError("");
    try {
      const answer = await predictionsApi.estimate({
        heart_rate: input.hr,
        spo2: input.spo2,
        systolic_bp: Math.round(input.sys),
        diastolic_bp: Math.round(input.dia),
        temperature_c: input.temp,
        temperature_source: "external_thermometer",
        fall_detected: fall,
      });
      setResult({ input, model: answer.model, triage: answer.triage });
    } catch (error) {
      setRunError(error instanceof ApiError ? error.message : t("The model could not be reached. Try again."));
    } finally {
      setRunning(false);
    }
  };

  const reset = () => {
    setValues(EMPTY);
    setFall(false);
    setTouched(false);
    setResult(null);
    toast.info(t("Values cleared"));
  };

  const findings = useMemo(() => (result ? assessVitals({ ...result.input, fall }) : []), [result, fall]);
  const severity = findings.length ? overallSeverity(findings) : "normal";

  return (
    <div className="space-y-4">
      {datasetError && (
        <Panel title={t("Manual Clinical Predictor")} icon={SlidersHorizontal}>
          <ErrorState title={t("The dataset could not be loaded")} onRetry={load}>{datasetError}</ErrorState>
        </Panel>
      )}

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title={t("Clinical Parameters")} icon={SlidersHorizontal} className="xl:col-span-7">
          <div className="grid gap-4 md:grid-cols-2">
            {PARAMS.map((param) => {
              const error = touched ? errors[param.key] : undefined;
              const numeric = Number(values[param.key]);
              const slider = values[param.key] === "" || Number.isNaN(numeric) ? param.min : Math.min(param.max, Math.max(param.min, numeric));
              const band = REFERENCE_BANDS[param.key];
              return (
                <div key={param.key} className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor={`pp-${param.key}`} className="text-[13px] font-medium text-ink">{t(param.label)}</label>
                    <span className="text-[11px] text-muted">{t("{min} to {max} {unit}", { min: param.min, max: param.max, unit: t(param.unit) })}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <input
                      type="range"
                      aria-label={t("{label} slider", { label: param.label })}
                      min={param.min}
                      max={param.max}
                      step={param.step}
                      value={slider}
                      onChange={(event) => setValue(param.key, event.target.value)}
                      className="h-2 min-w-0 flex-1 cursor-pointer accent-cyan-400"
                    />
                    <div className="relative w-24 shrink-0">
                      <TextInput
                        id={`pp-${param.key}`}
                        inputMode="decimal"
                        value={values[param.key]}
                        onChange={(event) => setValue(param.key, event.target.value)}
                        invalid={!!error}
                        className="ps-3 pe-10"
                        placeholder="--"
                      />
                      <span className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-[11px] text-muted">{param.unit}</span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-muted">{t("Reference {min} to {max}", { min: band.min, max: band.max })}</p>
                  {error && <p role="alert" className="mt-1.5 flex items-center gap-1 text-[11.5px] text-danger"><AlertTriangle aria-hidden="true" className="h-3 w-3" />{error}</p>}
                </div>
              );
            })}
            <fieldset className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
              <legend className="px-1 text-[13px] font-medium text-ink">{t("Fall Event Detected")}</legend>
              <div className="mt-1 flex gap-2" role="radiogroup" aria-label={t("Fall event detected")}>
                {([[false, t("No")], [true, t("Yes")]] as const).map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    role="radio"
                    aria-checked={fall === value}
                    onClick={() => { setFall(value); setResult(null); }}
                    className={cn("h-10 flex-1 rounded-lg border text-[13px] font-medium transition-colors", fall === value ? (value ? "border-danger/60 bg-danger/15 text-danger" : "border-cyan-bright/50 bg-cyan-bright/10 text-cyan-bright") : "border-white/10 text-muted hover:border-white/25")}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button onClick={() => void run()} loading={running} iconLeft={<Play aria-hidden="true" className="h-4 w-4" />}>{t("Run Prediction")}</Button>
            <Button variant="secondary" onClick={reset} iconLeft={<RotateCcw aria-hidden="true" className="h-4 w-4" />}>{t("Clear Values")}</Button>
            {touched && hasErrors && <span className="text-[12px] text-danger">{t("Fix the highlighted fields to continue.")}</span>}
          </div>
        </Panel>

        <Panel title={t("Result")} icon={ClipboardList} className="xl:col-span-5">
          {running ? (
            <LoadingBlock label={t("Running the model on the server")} className="min-h-[260px]" />
          ) : runError ? (
            <ErrorState title={t("The model did not answer")} onRetry={() => void run()}>{runError}</ErrorState>
          ) : !result ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 text-center">
              <ClipboardList aria-hidden="true" className="h-10 w-10 text-muted/50" />
              <p className="text-sm font-semibold text-ink">{t("No result yet")}</p>
              <p className="max-w-xs text-[13px] text-muted">{t("Enter the vitals and choose Run Prediction.")}</p>
            </div>
          ) : result.model.available ? (
            <div className="space-y-4" aria-live="polite">
              <ClinicalResultCard
                eyebrow={t("Predicted disease")}
                headline={result.model.label ?? "--"}
                tone={severity === "critical" ? "critical" : severity === "warning" ? "warning" : "normal"}
                headlineSize="md"
                confidenceLabel={t("Model probability: {value}%", { value: ((result.model.confidence ?? 0) * 100).toFixed(1) })}
                confidence={(result.model.confidence ?? 0) * 100}
                badges={[
                  { tone: severity === "critical" ? "critical" : severity === "warning" ? "warning" : "normal", label: severity === "critical" ? t("Needs attention") : severity === "warning" ? t("Monitor closely") : t("Stable") },
                ]}
                message={t("Served by the {name} v{version} running on the server, from the five values you entered.", { name: result.model.name ?? "model", version: result.model.version ?? "1.0.0" })}
                footnote={result.model.disclaimer}
              />
              <ul className="space-y-1.5">
                {Object.entries(result.model.probabilities ?? {})
                  .map(([cls, share]) => ({ cls, share: share * 100 }))
                  .sort((a, b) => b.share - a.share)
                  .map((vote) => (
                    <li key={vote.cls} className="flex items-center gap-2 text-[12px]">
                      <span className="w-32 shrink-0 truncate text-muted">{t(vote.cls)}</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                        <span className="block h-full rounded-full bg-cyan-bright/70" style={{ width: `${Math.max(2, vote.share)}%` }} />
                      </span>
                      <span className="w-12 shrink-0 text-end tabular-nums text-ink">{vote.share.toFixed(1)}%</span>
                    </li>
                  ))}
              </ul>
            </div>
          ) : (
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 text-center">
              <ClipboardList aria-hidden="true" className="h-10 w-10 text-muted/50" />
              <p className="text-sm font-semibold text-ink">{t("No model output for these values")}</p>
              <p className="max-w-xs text-[13px] text-muted">{result.model.message ?? t("The model did not return a result.")}</p>
            </div>
          )}
        </Panel>
      </div>

      {result && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Panel title={t("Parameter Assessment")} icon={ClipboardList}>
            <ul className="space-y-1.5">
              {findings.map((finding) => (
                <li key={finding.key} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[12.5px]">
                  <span className="min-w-0">
                    <span className="block font-medium text-ink">{t(finding.label)}: {finding.value}</span>
                    <span className="block truncate text-[11px] text-muted">{t(finding.note)}</span>
                  </span>
                  <StatusPill tone={SEVERITY_TONE[finding.severity]}>
                    {finding.severity === "normal" ? t("Normal") : finding.severity === "warning" ? t("Watch") : t("Critical")}
                  </StatusPill>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title={t("The served model")} icon={ClipboardList}>
            <ul className="space-y-1.5 text-[12.5px] text-muted">
              <li>{t("Model: {name} v{version}", { name: result.model.name ?? "--", version: result.model.version ?? "--" })}</li>
              <li>{t("Inputs: heart rate, SpO2, systolic and diastolic blood pressure, temperature, fall flag, and the four alert columns the model derives from them.")}</li>
              <li>{t("Training data: a synthetic dataset whose labels were generated from the same vital signs, so a high probability means the reading resembles the training rows, not that a disease was found.")}</li>
              <li>{t("Triage flags on this reading: {flags}", { flags: result.triage.flags.length ? result.triage.flags.map((f) => t(f.code)).join(", ") : t("none") })}</li>
            </ul>
            {result.model.method && <p className="mt-2 text-[11.5px] leading-relaxed text-muted/80">{result.model.method}</p>}
          </Panel>
        </div>
      )}

      <Panel title={t("How the prediction works")} icon={SlidersHorizontal}>
        <button type="button" onClick={() => setShowMethod((value) => !value)} aria-expanded={showMethod} className="text-[12.5px] font-medium text-cyan-bright hover:underline">
          {showMethod ? t("Hide the method") : t("Show the method")}
        </button>
        {showMethod && (
          <ul className="mt-2 list-disc space-y-1 ps-5 text-[12.5px] text-muted">
            <li>{t("The five values are sent to the server, which runs the stored Random Forest and returns a label with its probabilities.")}</li>
            <li>{t("Nothing is stored: the values are not saved as a reading for any patient.")}</li>
            <li>{t("The model was trained on a synthetic dataset of {total} rows whose label column was generated from the same vital signs.", { total: dataset ? dataset.size.toLocaleString() : "60,000" })}</li>
            <li>{t("Reference bands are the ranges covered by the records whose alert columns read normal.")}</li>
            <li>{t("The output is not a diagnosis and must not be used for clinical decisions.")}</li>
          </ul>
        )}
      </Panel>
    </div>
  );
}
