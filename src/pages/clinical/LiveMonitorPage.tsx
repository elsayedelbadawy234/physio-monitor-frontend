import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, Brain, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList, Droplets, Gauge, HeartPulse, Pause, Play, PlugZap, Save, ShieldAlert, Table2, Thermometer, Unplug, Usb, UserRound,
} from "lucide-react";
import { useI18n } from "../../i18n";
import Panel from "../../components/clinical/Panel";
import MetricCard from "../../components/clinical/MetricCard";
import StatusPill from "../../components/clinical/StatusPill";
import EcgDisplay from "../../components/clinical/EcgDisplay";
import InfoGrid from "../../components/clinical/InfoGrid";
import StatusBanner from "../../components/clinical/StatusBanner";
import ClinicalResultCard from "../../components/clinical/ClinicalResultCard";
import Heart3D from "../../components/medical/Heart3D";
import { EmptyState } from "../../components/clinical/States";
import { FormField, TextArea, TextInput } from "../../components/ui/FormControls";
import Button from "../../components/common/Button";
import { useToast } from "../../context/ToastContext";
import { useClinical } from "../../context/ClinicalContext";
import { assessVitals, loadDataset, overallSeverity } from "../../data/dataset";
import type { Dataset, VitalsInput } from "../../data/dataset";
import { ApiError, predictions as predictionsApi, readings as readingsApi } from "../../api/client";
import type { ApiAgentRun, ApiModelStatus, ApiReading, ApiTriage } from "../../api/client";
import { cn } from "../../utils/cn";
import { formatTimestamp as formatWhen } from "../../utils/format";

type Source = "device" | "dataset";

const PLAY_INTERVAL_MS = 1800;
const HISTORY_POINTS = 18;
const POLL_INTERVAL_MS = 4000;

interface Reading extends VitalsInput {
  fall?: boolean;
}

/** The newest reading the device posted to the API, in the shape this page renders. */
function fromApi(row: ApiReading): Reading {
  return {
    hr: row.heart_rate ?? Number.NaN,
    spo2: row.spo2 ?? Number.NaN,
    sys: row.systolic_bp ?? Number.NaN,
    dia: row.diastolic_bp ?? Number.NaN,
    temp: row.temperature_c ?? Number.NaN,
    fall: row.fall_detected ?? undefined,
  };
}

export default function LiveMonitorPage() {
  const { t } = useI18n();
  const { patient, setMonitorStatus, pushNotification, refresh } = useClinical();
  const toast = useToast();

  const [source, setSource] = useState<Source>("device");
  const [connected, setConnected] = useState(false);
  const [deviceError, setDeviceError] = useState("");
  const [deviceReading, setDeviceReading] = useState<Reading | null>(null);
  const [deviceReadingId, setDeviceReadingId] = useState<string | null>(null);
  const [deviceRow, setDeviceRow] = useState<ApiReading | null>(null);
  const [completion, setCompletion] = useState({ systolic: "", diastolic: "", temperature: "", notes: "" });
  const [completing, setCompleting] = useState(false);
  const [completionRun, setCompletionRun] = useState<ApiAgentRun | null>(null);
  const [deviceHistory, setDeviceHistory] = useState<number[]>([]);
  const [apiPrediction, setApiPrediction] = useState<{ triage: ApiTriage; model: ApiModelStatus } | null>(null);
  const [predicting, setPredicting] = useState(false);

  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [datasetError, setDatasetError] = useState("");
  const [recordNumber, setRecordNumber] = useState(1);
  const [recordText, setRecordText] = useState("1");
  const [playing, setPlaying] = useState(false);

  const [ecgOn, setEcgOn] = useState(true);
  const [paused, setPaused] = useState(false);
  const [notes, setNotes] = useState("");

  const lastReadingRef = useRef<string | null>(null);

  /* ---------------- dataset ---------------- */
  const ensureDataset = useCallback(async () => {
    if (dataset) return dataset;
    try {
      const loaded = await loadDataset();
      setDataset(loaded);
      setDatasetError("");
      setRecordNumber(loaded.minNumber);
      setRecordText(String(loaded.minNumber));
      return loaded;
    } catch (error) {
      setDatasetError(error instanceof Error ? error.message : String(error));
      return null;
    }
  }, [dataset]);

  useEffect(() => {
    if (source === "dataset") void ensureDataset();
  }, [source, ensureDataset]);

  const datasetIndex = dataset ? dataset.indexOfNumber(recordNumber) : -1;
  const datasetRecord = dataset && datasetIndex >= 0 ? dataset.record(datasetIndex) : null;

  useEffect(() => {
    if (!playing || !dataset) return;
    const id = window.setInterval(() => {
      setRecordNumber((current) => {
        const next = current + 1 > dataset.maxNumber ? dataset.minNumber : current + 1;
        setRecordText(String(next));
        return next;
      });
    }, PLAY_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [playing, dataset]);

  /* ---------------- reading ---------------- */
  const reading: Reading | null = source === "device" ? deviceReading : datasetRecord;

  const history = useMemo(() => {
    if (source === "dataset" && dataset && datasetIndex >= 0) {
      const values: number[] = [];
      for (let i = Math.max(0, datasetIndex - HISTORY_POINTS + 1); i <= datasetIndex; i += 1) values.push(dataset.hr[i]);
      return values;
    }
    return deviceHistory;
  }, [source, dataset, datasetIndex, deviceHistory]);

  const findings = useMemo(() => (reading ? assessVitals(reading) : []), [reading]);
  const severity = findings.length ? overallSeverity(findings) : undefined;

  const hasSignal = !!reading && [reading.hr, reading.spo2, reading.sys, reading.dia, reading.temp].some((v) => Number.isFinite(v));
  const status = !hasSignal ? "idle" : paused ? "paused" : "live";

  useEffect(() => {
    setMonitorStatus(status);
    return () => setMonitorStatus("idle");
  }, [status, setMonitorStatus]);

  /* ---------------- device (through the API) ---------------- */
  const fetchLatest = useCallback(async () => {
    if (!patient) return;
    try {
      const { reading: row } = await readingsApi.latest(patient.id);
      setDeviceError("");
      if (!row || row.id === lastReadingRef.current) return;
      lastReadingRef.current = row.id;
      const mapped = fromApi(row);
      setDeviceReading(mapped);
      setDeviceReadingId(row.id);
      setDeviceRow(row);
      if (Number.isFinite(mapped.hr)) setDeviceHistory((values) => [...values, mapped.hr].slice(-HISTORY_POINTS));
      setPredicting(true);
      try {
        setApiPrediction(await readingsApi.predict(row.id));
      } catch {
        setApiPrediction(null);
      } finally {
        setPredicting(false);
      }
    } catch (error) {
      setDeviceError(error instanceof ApiError ? error.message : error instanceof Error ? error.message : String(error));
    }
  }, [patient]);

  useEffect(() => {
    if (!connected || source !== "device") return;
    void fetchLatest();
    const id = window.setInterval(() => void fetchLatest(), POLL_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [connected, source, fetchLatest]);

  /* ---------------- dataset record -> served model ---------------- */
  useEffect(() => {
    if (source !== "dataset" || !dataset || datasetIndex < 0) {
      setApiPrediction(null);
      return;
    }
    const row = dataset.record(datasetIndex);
    let cancelled = false;
    setPredicting(true);
    predictionsApi
      .estimate({
        heart_rate: row.hr,
        spo2: row.spo2,
        systolic_bp: Math.round(row.sys),
        diastolic_bp: Math.round(row.dia),
        temperature_c: row.temp,
        temperature_source: "external_thermometer",
        fall_detected: false,
      })
      .then((answer) => {
        if (!cancelled) setApiPrediction(answer);
      })
      .catch(() => {
        if (!cancelled) setApiPrediction(null);
      })
      .finally(() => {
        if (!cancelled) setPredicting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [source, dataset, datasetIndex]);

  const connect = () => {
    if (!patient) {
      toast.warning(t("No patient selected"), t("Choose a patient first, then connect to their device."));
      return;
    }
    lastReadingRef.current = null;
    setConnected(true);
    setDeviceError("");
    void fetchLatest();
  };

  const disconnect = () => {
    setConnected(false);
    setDeviceReading(null);
    setDeviceReadingId(null);
    setDeviceRow(null);
    setCompletionRun(null);
    setDeviceHistory([]);
    setApiPrediction(null);
    setDeviceError("");
    lastReadingRef.current = null;
    toast.info(t("Device disconnected"));
  };

  /* ---------------- record actions ---------------- */
  const stepRecord = (delta: number) => {
    if (!dataset) return;
    const next = Math.min(dataset.maxNumber, Math.max(dataset.minNumber, recordNumber + delta));
    setRecordNumber(next);
    setRecordText(String(next));
  };

  const applyRecordText = (text: string) => {
    setRecordText(text);
    const value = Number(text);
    if (dataset && Number.isFinite(value)) {
      const index = dataset.indexOfNumber(Math.trunc(value));
      if (index >= 0) setRecordNumber(Math.trunc(value));
    }
  };

  const saveSnapshot = async () => {
    if (!reading) {
      toast.warning(t("Nothing to save"), t("Connect the sensor or choose a dataset record first."));
      return;
    }
    if (!patient) {
      toast.warning(t("No patient selected"), t("Add a patient in Patient Records, then save the snapshot."));
      return;
    }
    if (source === "device" && deviceReadingId) {
      toast.info(t("This reading is already saved"), t("Device readings arrive on the server, so it is already in Patient Records for {patient}.", { patient: patient.name }));
      return;
    }
    try {
      await readingsApi.createManual(patient.id, {
        recorded_at: new Date().toISOString(),
        heart_rate: Number.isFinite(reading.hr) ? reading.hr : null,
        spo2: Number.isFinite(reading.spo2) ? reading.spo2 : null,
        systolic_bp: Number.isFinite(reading.sys) ? Math.round(reading.sys) : null,
        diastolic_bp: Number.isFinite(reading.dia) ? Math.round(reading.dia) : null,
        temperature_c: Number.isFinite(reading.temp) ? reading.temp : null,
        fall_detected: reading.fall ?? null,
        notes: notes.trim() || null,
      });
      setNotes("");
      toast.success(t("Snapshot saved"), t("It is now in Patient Records for {patient}.", { patient: patient.name }));
      pushNotification({ title: t("Snapshot saved"), detail: t("{patient}: heart rate {hr} bpm.", { patient: patient.name, hr: reading.hr.toFixed(0) }), tone: severity === "critical" ? "critical" : severity === "warning" ? "warning" : "normal" });
    } catch (error) {
      toast.error(t("The snapshot could not be saved"), error instanceof ApiError ? error.message : t("Unknown error. Try again."));
    }
  };

  const needsCompletion = Boolean(
    source === "device" &&
      deviceRow &&
      deviceRow.source === "device" &&
      !deviceRow.completion &&
      (deviceRow.systolic_bp === null || deviceRow.temperature_c === null),
  );

  const submitCompletion = async () => {
    if (!deviceRow || !patient) return;
    const systolic = Number(completion.systolic);
    const diastolic = Number(completion.diastolic);
    const temperature = completion.temperature.trim() === "" ? null : Number(completion.temperature);
    if (!Number.isFinite(systolic) || !Number.isFinite(diastolic)) {
      toast.warning(t("Blood pressure is needed"), t("Enter both the systolic and the diastolic value from the cuff."));
      return;
    }
    if (temperature !== null && !Number.isFinite(temperature)) {
      toast.warning(t("Check the temperature"), t("Enter the temperature in degrees Celsius, or leave it empty."));
      return;
    }
    setCompleting(true);
    try {
      const result = await readingsApi.complete(deviceRow.id, {
        systolic_bp: Math.round(systolic),
        diastolic_bp: Math.round(diastolic),
        temperature_c: temperature,
        temperature_source: temperature === null ? null : "external_thermometer",
        notes: completion.notes.trim() || null,
      });
      setDeviceRow(result.reading);
      setCompletionRun(result.agent_run);
      setCompletion({ systolic: "", diastolic: "", temperature: "", notes: "" });
      toast.success(
        t("Reading completed"),
        t("Blood pressure and temperature are stored beside the device reading, and the agent reviewed it."),
      );
      pushNotification({
        title: t("Reading completed"),
        detail: t("{patient}: the agent finished a review of the completed reading.", { patient: patient.name }),
        tone: result.agent_run.alert_level === "urgent" ? "critical" : result.agent_run.alert_level === "attention" ? "warning" : "normal",
      });
      try {
        setApiPrediction(await readingsApi.predict(result.reading.id));
      } catch {
        /* the prediction card keeps its previous state */
      }
      await refresh();
    } catch (error) {
      toast.error(t("The reading could not be completed"), error instanceof ApiError ? error.message : t("Unknown error. Try again."));
    } finally {
      setCompleting(false);
    }
  };

  const hrValue = reading && Number.isFinite(reading.hr) ? reading.hr.toFixed(1) : "--";
  const spo2Value = reading && Number.isFinite(reading.spo2) ? reading.spo2.toFixed(1) : "--";
  const tempValue = reading && Number.isFinite(reading.temp) ? reading.temp.toFixed(1) : "--";
  const sysValue = reading && Number.isFinite(reading.sys) ? String(Math.round(reading.sys)) : "--";
  const diaValue = reading && Number.isFinite(reading.dia) ? String(Math.round(reading.dia)) : "--";
  const fallValue = reading ? (reading.fall ? t("Detected") : t("No")) : "--";
  const ecgBpm = reading && Number.isFinite(reading.hr) ? reading.hr : 0;

  const model = apiPrediction?.model ?? null;
  const modelConfidence = model?.confidence != null ? model.confidence * 100 : 0;
  const modelVotes = Object.entries(model?.probabilities ?? {})
    .map(([cls, share]) => ({ cls, share: share * 100 }))
    .sort((a, b) => b.share - a.share);
  const panelTone = severity === "critical" ? "critical" : severity === "warning" ? "warning" : "normal";

  return (
    <div className="space-y-4">
      <Panel
        title={t("Patient Information")}
        icon={Activity}
        action={
          patient ? (
            <StatusPill tone="normal" dot>{t("Selected")}</StatusPill>
          ) : (
            <Link to="/app/patient-records" className="text-[12px] font-medium text-cyan-bright hover:underline">{t("Add a patient")}</Link>
          )
        }
      >
        {patient ? (
          <InfoGrid
            className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
            items={[
              { label: t("Patient ID"), value: patient.id },
              { label: t("Patient Name"), value: patient.name },
              { label: t("Age and sex"), value: [patient.age !== null ? `${patient.age}` : null, patient.sex].filter(Boolean).join(" · ") || "--" },
              { label: t("Condition"), value: patient.condition || "--" },
            ]}
          />
        ) : (
          <EmptyState
            title={t("No patient selected")}
            action={<Button size="sm" to="/app/patient-records" iconLeft={<UserRound aria-hidden="true" className="h-4 w-4" />}>{t("Open Patient Records")}</Button>}
          >
            {t("Readings can be watched without a patient. Add one to save snapshots against a record.")}
          </EmptyState>
        )}
      </Panel>

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title={t("Data Source")} icon={Usb} className="xl:col-span-4">
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-[12px] font-medium text-muted">{t("Select input mode")}</legend>
            {([
              ["device", t("Sensor device"), Usb],
              ["dataset", t("Dataset record"), Table2],
            ] as const).map(([value, label, Icon]) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] transition-colors",
                  source === value ? "border-cyan-bright/50 bg-cyan-bright/10 text-ink" : "border-white/10 text-muted hover:border-white/25",
                )}
              >
                <input
                  type="radio"
                  name="source"
                  value={value}
                  checked={source === value}
                  onChange={() => {
                    setSource(value);
                    setPaused(false);
                    if (value === "dataset") void ensureDataset();
                  }}
                  className="accent-cyan-400"
                />
                <Icon aria-hidden="true" className="h-4 w-4" />
                {label}
              </label>
            ))}
          </fieldset>

          {source === "device" ? (
            <div className="mt-3 space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={connect}
                  disabled={connected}
                  iconLeft={<PlugZap aria-hidden="true" className="h-4 w-4" />}
                >
                  {t("Connect")}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={disconnect}
                  disabled={!connected}
                  iconLeft={<Unplug aria-hidden="true" className="h-4 w-4" />}
                >
                  {t("Disconnect")}
                </Button>
              </div>
              <StatusPill tone={connected ? "normal" : "neutral"} dot={connected}>
                {connected ? t("Connected") : t("Not connected")}
              </StatusPill>
              {deviceError && (
                <p className="font-mono text-[11px] leading-relaxed text-muted">{deviceError}</p>
              )}
              <p className="text-[11.5px] leading-relaxed text-muted">
                {t("The device posts each reading to the server. The newest reading appears here within a few seconds.")}
              </p>
            </div>
          ) : (
            <div className="mt-3 space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              {datasetError ? (
                <div className="space-y-2">
                  <p className="text-[12px] text-danger">{datasetError}</p>
                  <Button size="sm" variant="secondary" onClick={() => { setDataset(null); void ensureDataset(); }}>{t("Try again")}</Button>
                </div>
              ) : !dataset ? (
                <p className="text-[12px] text-muted">{t("Loading the dataset")}…</p>
              ) : (
                <>
                  <FormField id="record-number" label={t("Patient number in the dataset")} hint={`${dataset.minNumber} – ${dataset.maxNumber}`}>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => stepRecord(-1)} aria-label={t("Previous record")} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 text-ink hover:border-cyan-bright/40">
                        <ChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
                      </button>
                      <input
                        id="record-number"
                        inputMode="numeric"
                        value={recordText}
                        onChange={(event) => applyRecordText(event.target.value)}
                        className="h-10 w-full min-w-0 rounded-lg border border-white/12 bg-field px-3 text-center text-[13px] text-ink outline-none focus:border-cyan-bright/60"
                      />
                      <button type="button" onClick={() => stepRecord(1)} aria-label={t("Next record")} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/10 text-ink hover:border-cyan-bright/40">
                        <ChevronRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
                      </button>
                    </div>
                  </FormField>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPlaying((value) => !value)}
                    iconLeft={playing ? <Pause aria-hidden="true" className="h-4 w-4" /> : <Play aria-hidden="true" className="h-4 w-4" />}
                  >
                    {playing ? t("Pause") : t("Step through records")}
                  </Button>
                  {datasetIndex < 0 && <p className="text-[11.5px] text-warning">{t("That patient number is not in the dataset.")}</p>}
                  {datasetRecord && (
                    <div className="space-y-1 text-[11.5px] text-muted">
                      <p>{t("Record {n} of {total}", { n: datasetRecord.n, total: dataset?.size })}</p>
                      <p>{t("Sheet label")}: <span className="font-medium text-ink">{t(datasetRecord.disease)}</span></p>
                      <p>{t("Data accuracy {value}%", { value: datasetRecord.accuracy.toFixed(0) })}</p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setPaused((value) => !value)}
              disabled={!hasSignal}
              iconLeft={paused ? <Play aria-hidden="true" className="h-4 w-4" /> : <Pause aria-hidden="true" className="h-4 w-4" />}
            >
              {paused ? t("Resume") : t("Pause")}
            </Button>
            <span className="inline-flex items-center gap-2 text-[12px] text-muted">
              <input id="ecg-toggle" type="checkbox" checked={ecgOn} onChange={(event) => setEcgOn(event.target.checked)} className="accent-cyan-400" />
              <label htmlFor="ecg-toggle">{t("ECG trace")}</label>
            </span>
          </div>
        </Panel>

        <div className="flex flex-col gap-4 xl:col-span-8">
          {!hasSignal && (
            <StatusBanner tone="neutral" icon={Unplug}>
              {source === "device"
                ? t("No reading yet. Connect the sensor and the values fill in as data arrives.")
                : t("Pick a patient number from the dataset to show its recorded values.")}
            </StatusBanner>
          )}
          {hasSignal && paused && (
            <StatusBanner tone="warning" icon={Pause}>{t("Paused. The values stay as they were until you resume.")}</StatusBanner>
          )}
          <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:auto-rows-fr 2xl:grid-cols-3">
            <MetricCard
              label={t("Heart Rate")}
              value={hrValue}
              unit={t("bpm")}
              icon={HeartPulse}
              accent="pink"
              sparkline={hasSignal && !paused ? history : undefined}
              severity={severity === "normal" ? "normal" : findings[0]?.severity}
            />
            <MetricCard label={t("SpO2")} value={spo2Value} unit="%" icon={Droplets} accent="cyan" sparkline={hasSignal && !paused ? history.map((v) => Math.min(100, Math.max(0, v))) : undefined} severity={findings[1]?.severity} />
            <MetricCard label={t("Body Temperature")} value={tempValue} unit="°C" icon={Thermometer} accent="teal" severity={findings[4]?.severity} />
            <MetricCard label={t("Systolic BP")} value={sysValue} unit={t("mmHg")} icon={Gauge} accent="purple" severity={findings[2]?.severity} />
            <MetricCard label={t("Diastolic BP")} value={diaValue} unit={t("mmHg")} icon={Gauge} accent="purple" severity={findings[3]?.severity} />
            <MetricCard label={t("Fall Detection")} value={fallValue} icon={ShieldAlert} accent={reading?.fall ? "danger" : "success"} severity={reading?.fall ? "critical" : undefined} />
          </div>
        </div>
      </div>

      {source === "device" && deviceRow && (
        <Panel
          title={t("Complete this reading")}
          icon={ClipboardList}
          action={
            deviceRow.completion ? (
              <StatusPill tone="normal" dot>{t("Completed by hand")}</StatusPill>
            ) : needsCompletion ? (
              <StatusPill tone="warning">{t("Missing blood pressure or temperature")}</StatusPill>
            ) : undefined
          }
        >
          {deviceRow.completion ? (
            <div className="space-y-3">
              <InfoGrid
                className="grid gap-2.5 sm:grid-cols-3"
                items={[
                  { label: t("Blood pressure"), value: `${Math.round(deviceRow.completion.systolic_bp ?? 0)}/${Math.round(deviceRow.completion.diastolic_bp ?? 0)} mmHg` },
                  { label: t("Temperature"), value: deviceRow.completion.temperature_c === null ? t("Not measured") : `${deviceRow.completion.temperature_c.toFixed(1)} °C` },
                  { label: t("Entered"), value: formatWhen(deviceRow.completion.entered_at) },
                ]}
              />
              <p className="text-[11.5px] leading-relaxed text-muted">
                {t("These values were entered by hand from a cuff and a thermometer. They are stored beside the device reading, which keeps exactly what the sensor sent.")}
              </p>
              {completionRun && (
                <div className="rounded-xl border border-cyan-bright/25 bg-cyan-bright/[0.06] px-3 py-2.5">
                  <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                    <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-teal-glow" />
                    {t("The agent reviewed this reading")}
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-muted">{completionRun.summary}</p>
                  <Link to="/app/agent" className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-cyan-bright hover:underline">
                    {t("Open the agent review")}
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[12px] leading-relaxed text-muted">
                {t("The device measures heart rate and SpO2 only. Add the cuff reading and the thermometer reading so the model has all of its inputs; the device values are not changed.")}
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField id="completion-sys" label={t("Systolic BP")} hint={t("mmHg")}>
                  <TextInput
                    id="completion-sys"
                    inputMode="numeric"
                    value={completion.systolic}
                    onChange={(event) => setCompletion((current) => ({ ...current, systolic: event.target.value }))}
                    placeholder="120"
                  />
                </FormField>
                <FormField id="completion-dia" label={t("Diastolic BP")} hint={t("mmHg")}>
                  <TextInput
                    id="completion-dia"
                    inputMode="numeric"
                    value={completion.diastolic}
                    onChange={(event) => setCompletion((current) => ({ ...current, diastolic: event.target.value }))}
                    placeholder="80"
                  />
                </FormField>
                <FormField id="completion-temp" label={t("Body Temperature")} hint={t("°C, optional")}>
                  <TextInput
                    id="completion-temp"
                    inputMode="decimal"
                    value={completion.temperature}
                    onChange={(event) => setCompletion((current) => ({ ...current, temperature: event.target.value }))}
                    placeholder="36.8"
                  />
                </FormField>
              </div>
              <FormField id="completion-notes" label={t("Note for this completion")} hint={`${completion.notes.length}/200`}>
                <TextInput
                  id="completion-notes"
                  maxLength={200}
                  value={completion.notes}
                  onChange={(event) => setCompletion((current) => ({ ...current, notes: event.target.value }))}
                  placeholder={t("Cuff used, arm, anything worth recording")}
                />
              </FormField>
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => void submitCompletion()} loading={completing} iconLeft={<Save aria-hidden="true" className="h-4 w-4" />}>
                  {t("Save completion")}
                </Button>
                <span className="text-[11.5px] text-muted">
                  {t("The agent runs on the completed reading as soon as it is saved.")}
                </span>
              </div>
            </div>
          )}
        </Panel>
      )}
      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title={t("3D Heart")} className="xl:col-span-7">
          <div className="relative h-[300px] overflow-hidden rounded-xl border border-white/10 bg-navy-950/60 sm:h-[400px]">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_55%,rgba(22,139,255,0.22),transparent_62%)]" aria-hidden="true" />
            <Heart3D className="absolute inset-0 h-full w-full" bpm={hasSignal && !paused ? reading?.hr : 72} />
          </div>
          <p className="mt-2 text-[11.5px] text-muted">{t("Interactive 3D heart. It turns continuously and beats at the measured rate; drag to rotate it yourself.")}</p>
        </Panel>

        <Panel title={t("Clinical Prediction")} icon={Brain} className="xl:col-span-5">
          {!hasSignal ? (
            <EmptyState title={t("Waiting for a reading")}>{t("A prediction from the served model appears as soon as values arrive.")}</EmptyState>
          ) : model && model.available ? (
            <div className="space-y-3">
              <ClinicalResultCard
                eyebrow={t("Predicted disease")}
                headline={model.label ?? "--"}
                tone={panelTone}
                confidenceLabel={t("Model probability: {value}%", { value: modelConfidence.toFixed(1) })}
                confidence={modelConfidence}
                badges={[
                  { tone: panelTone, label: severity === "critical" ? t("Needs attention") : severity === "warning" ? t("Monitor closely") : t("Stable") },
                ]}
                message={model.message ?? t("Served by the model on this reading. It is a demo model, not a diagnosis.")}
                footnote={model.disclaimer}
              />
              <ul className="space-y-1.5">
                {modelVotes.slice(0, 4).map((vote) => (
                  <li key={vote.cls} className="flex items-center gap-2 text-[12px]">
                    <span className="w-32 shrink-0 truncate text-muted">{t(vote.cls)}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <span className="block h-full rounded-full bg-cyan-bright/70" style={{ width: `${Math.max(2, vote.share)}%` }} />
                    </span>
                    <span className="w-12 shrink-0 text-end tabular-nums text-ink">{vote.share.toFixed(0)}%</span>
                  </li>
                ))}
              </ul>
              <ul className="space-y-1 border-t border-white/10 pt-2">
                {findings.map((finding) => (
                  <li key={finding.key} className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="text-muted">{t(finding.label)}</span>
                    <span className={cn("font-medium", finding.severity === "critical" ? "text-danger" : finding.severity === "warning" ? "text-warning" : "text-ink")}>{t(finding.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <EmptyState title={t("No model output for this reading")}>
              {predicting ? t("Running the model") : model?.message ?? t("The model did not return a result for this reading.")}
            </EmptyState>
          )}
        </Panel>
      </div>

      <EcgDisplay
        enabled={ecgOn}
        onToggle={() => setEcgOn((value) => !value)}
        running={ecgOn && hasSignal && !paused}
        bpm={ecgBpm}
        controlsDisabled={!hasSignal}
        blockedMessage={!hasSignal ? t("No signal yet.") : undefined}
      />

      <Panel title={t("Clinical Snapshot")} icon={Save}>
        <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
          <FormField id="snap-notes" label={t("Clinical notes")} hint={`${notes.length}/400`}>
            <TextArea id="snap-notes" rows={3} maxLength={400} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={t("Add a note for this snapshot")} />
          </FormField>
          <div className="flex flex-col justify-end gap-2 lg:w-60">
            <Button onClick={() => void saveSnapshot()} disabled={!hasSignal} iconLeft={<Save aria-hidden="true" className="h-4 w-4" />}>{t("Save Snapshot")}</Button>
            <p className="text-[11.5px] text-muted">
              {patient ? t("Saved to Patient Records for {patient}.", { patient: patient.name }) : t("Select a patient to save this snapshot.")}
            </p>
          </div>
        </div>
      </Panel>

    </div>
  );
}
