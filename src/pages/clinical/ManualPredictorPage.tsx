import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ClipboardList, Play, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useI18n } from "../../i18n";
import Panel from "../../components/clinical/Panel";
import StatusPill from "../../components/clinical/StatusPill";
import { ErrorState, LoadingBlock } from "../../components/clinical/States";
import Button from "../../components/common/Button";
import ClinicalResultCard from "../../components/clinical/ClinicalResultCard";
import DataTable from "../../components/ui/DataTable";
import type { Column } from "../../components/ui/DataTable";
import { TextInput } from "../../components/ui/FormControls";
import { useToast } from "../../context/ToastContext";
import { assessVitals, loadDataset, overallSeverity, REFERENCE_BANDS } from "../../data/dataset";
import type { Dataset, Prediction, VitalsInput } from "../../data/dataset";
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
  const [result, setResult] = useState<{ input: VitalsInput; prediction: Prediction } | null>(null);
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

  const run = () => {
    setTouched(true);
    if (hasErrors) {
      toast.error(t("Check the highlighted fields"), t("Every parameter needs a value inside its range."));
      return;
    }
    if (!dataset) return;
    const input: VitalsInput = {
      hr: Number(values.hr),
      spo2: Number(values.spo2),
      sys: Number(values.sys),
      dia: Number(values.dia),
      temp: Number(values.temp),
    };
    setResult({ input, prediction: dataset.predict(input) });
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

  const neighbourColumns: Column<{ n: number; disease: string; hr: number; spo2: number; sys: number; dia: number; temp: number; distance: number }>[] = [
    { key: "n", header: t("Record"), cell: (row) => row.n },
    { key: "disease", header: t("Class"), cell: (row) => t(row.disease) },
    { key: "hr", header: "HR", cell: (row) => row.hr.toFixed(0) },
    { key: "spo2", header: "SpO2", cell: (row) => row.spo2.toFixed(0) },
    { key: "bp", header: t("Blood pressure"), cell: (row) => `${row.sys.toFixed(0)}/${row.dia.toFixed(0)}` },
    { key: "temp", header: t("Temperature"), cell: (row) => row.temp.toFixed(1) },
    { key: "distance", header: t("Distance"), cell: (row) => row.distance.toFixed(2) },
  ];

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
            <Button onClick={run} loading={!dataset && !datasetError} disabled={!dataset} iconLeft={<Play aria-hidden="true" className="h-4 w-4" />}>{t("Run Prediction")}</Button>
            <Button variant="secondary" onClick={reset} iconLeft={<RotateCcw aria-hidden="true" className="h-4 w-4" />}>{t("Clear Values")}</Button>
            {touched && hasErrors && <span className="text-[12px] text-danger">{t("Fix the highlighted fields to continue.")}</span>}
          </div>
        </Panel>

        <Panel title={t("Result")} icon={ClipboardList} className="xl:col-span-5">
          {!dataset && !datasetError ? (
            <LoadingBlock label={t("Loading the dataset")} className="min-h-[260px]" />
          ) : !result ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 text-center">
              <ClipboardList aria-hidden="true" className="h-10 w-10 text-muted/50" />
              <p className="text-sm font-semibold text-ink">{t("No result yet")}</p>
              <p className="max-w-xs text-[13px] text-muted">{t("Enter the vitals and choose Run Prediction.")}</p>
            </div>
          ) : (
            <div className="space-y-4" aria-live="polite">
              <ClinicalResultCard
                eyebrow={t("Predicted disease")}
                headline={result.prediction.disease}
                tone={severity === "critical" ? "critical" : severity === "warning" ? "warning" : "normal"}
                headlineSize="md"
                confidenceLabel={t("Neighbour agreement: {value}%", { value: result.prediction.confidence.toFixed(1) })}
                confidence={result.prediction.confidence}
                badges={[
                  { tone: severity === "critical" ? "critical" : severity === "warning" ? "warning" : "normal", label: severity === "critical" ? t("Needs attention") : severity === "warning" ? t("Monitor closely") : t("Stable") },
                ]}
                message={t("Matched against the {k} nearest records in the dataset.", { k: result.prediction.k })}
              />
              <ul className="space-y-1.5">
                {result.prediction.votes.slice(0, 4).map((vote) => (
                  <li key={vote.cls} className="flex items-center gap-2 text-[12px]">
                    <span className="w-32 shrink-0 truncate text-muted">{t(vote.cls)}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <span className="block h-full rounded-full bg-cyan-bright/70" style={{ width: `${Math.max(2, vote.share)}%` }} />
                    </span>
                    <span className="w-12 shrink-0 text-end tabular-nums text-ink">{vote.share.toFixed(0)}%</span>
                  </li>
                ))}
              </ul>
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

          <Panel title={t("Closest Records")} icon={ClipboardList}>
            <DataTable
              caption={t("Nearest records used for this prediction")}
              columns={neighbourColumns}
              rows={result.prediction.neighbours.map((neighbour) => ({
                n: neighbour.n,
                disease: neighbour.disease,
                hr: dataset?.hr[neighbour.index] ?? 0,
                spo2: dataset?.spo2[neighbour.index] ?? 0,
                sys: dataset?.sys[neighbour.index] ?? 0,
                dia: dataset?.dia[neighbour.index] ?? 0,
                temp: dataset?.temp[neighbour.index] ?? 0,
                distance: neighbour.distance,
              }))}
              rowKey={(row) => String(row.n)}
              minWidth={520}
              compact
            />
            <p className="mt-2 text-[12px] text-muted">{t("Distance is measured on the five standardised vitals, so a smaller number means a closer record.")}</p>
          </Panel>
        </div>
      )}

      <Panel title={t("How the prediction works")} icon={SlidersHorizontal}>
        <button type="button" onClick={() => setShowMethod((value) => !value)} aria-expanded={showMethod} className="text-[12.5px] font-medium text-cyan-bright hover:underline">
          {showMethod ? t("Hide the method") : t("Show the method")}
        </button>
        {showMethod && (
          <ul className="mt-2 list-disc space-y-1 ps-5 text-[12.5px] text-muted">
            <li>{t("Each reading is compared with all {total} records in the dataset.", { total: dataset ? dataset.size.toLocaleString() : "60,000" })}</li>
            <li>{t("The five vitals are standardised, then the 25 nearest records are collected.")}</li>
            <li>{t("Their classes are weighted by distance and the strongest class becomes the prediction.")}</li>
            <li>{t("Neighbour agreement is the share of that weighted vote the winning class holds.")}</li>
            <li>{t("Reference bands are the ranges covered by the records whose alert columns read normal.")}</li>
          </ul>
        )}
      </Panel>
    </div>
  );
}
