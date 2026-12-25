import { useMemo, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarRange, FileDown, FileText, Filter, Info, Pencil, Plus, Search, Trash2, TrendingUp, Users } from "lucide-react";
import { useI18n } from "../../i18n";
import Panel from "../../components/clinical/Panel";
import StatusPill from "../../components/clinical/StatusPill";
import ConfirmDialog from "../../components/clinical/ConfirmDialog";
import PatientDialog from "../../components/clinical/PatientDialog";
import { EmptyState, ErrorState, LoadingBlock } from "../../components/clinical/States";
import Button from "../../components/common/Button";
import InfoGrid from "../../components/clinical/InfoGrid";
import ChartCard from "../../components/ui/ChartCard";
import DataTable from "../../components/ui/DataTable";
import type { Column } from "../../components/ui/DataTable";
import { FilterGrid } from "../../components/ui/FilterBar";
import { FormField, SelectInput, TextInput } from "../../components/ui/FormControls";
import { CHART_AXIS, CHART_COLORS, CHART_GRID, CHART_TOOLTIP } from "../../components/ui/chartTheme";
import { useToast } from "../../context/ToastContext";
import { FLAG_LABEL } from "../../data/clinical";
import type { ClinicalRecord, Patient } from "../../data/clinical";
import { useClinical } from "../../context/ClinicalContext";
import type { PatientDraft } from "../../context/ClinicalContext";
import { ApiError, reports as reportsApi } from "../../api/client";
import { generateReportFromSnapshot } from "../../utils/pdfReport";
import { dash, formatShortDate, formatTimestamp } from "../../utils/format";

function dayInput(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function daysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return dayInput(date);
}

export default function PatientRecordsPage() {
  const { t } = useI18n();
  const { records, patients, patient: activePatient, setPatientId, addPatient, updatePatient, deletePatient, loading, error, refresh } = useClinical();
  const toast = useToast();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [deletePatientTarget, setDeletePatientTarget] = useState<Patient | null>(null);

  const [patientSel, setPatientSel] = useState("");
  const [recordSel, setRecordSel] = useState("");
  const [sourceSel, setSourceSel] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [periodFrom, setPeriodFrom] = useState(() => daysAgo(7));
  const [periodTo, setPeriodTo] = useState(() => dayInput(new Date()));
  const [periodPatient, setPeriodPatient] = useState("");
  const [includeModel, setIncludeModel] = useState(false);
  const [periodBusy, setPeriodBusy] = useState(false);

  const recordOptions = useMemo(() => records.filter((record) => !patientSel || record.patientId === patientSel), [records, patientSel]);

  const sources = useMemo(() => Array.from(new Set(records.map((record) => record.source))).sort(), [records]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return records.filter((record) => {
      if (patientSel && record.patientId !== patientSel) return false;
      if (recordSel && record.id !== recordSel) return false;
      if (sourceSel && record.source !== sourceSel) return false;
      if (query && !`${record.id} ${record.patientId} ${record.patientName} ${record.source} ${record.exercise} ${record.notes} ${record.flags.join(" ")}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [records, patientSel, recordSel, sourceSel, search]);

  const filtersActive = !!(patientSel || recordSel || sourceSel || search);
  const clearFilters = () => {
    setPatientSel("");
    setRecordSel("");
    setSourceSel("");
    setSearch("");
  };

  const selected = filtered.find((record) => record.id === selectedId) ?? filtered[0] ?? null;

  const savePatient = async (draft: PatientDraft) => {
    try {
      if (editing) {
        await updatePatient(editing.id, draft);
        toast.success(t("Patient updated"), draft.name);
      } else {
        const created = await addPatient(draft);
        toast.success(t("Patient added"), created.name);
      }
      setEditing(null);
    } catch (err) {
      toast.error(t("The patient could not be saved"), err instanceof ApiError ? err.message : t("Unknown error. Try again."));
    }
  };

  const removePatient = async () => {
    if (!deletePatientTarget) return;
    const name = deletePatientTarget.name;
    try {
      await deletePatient(deletePatientTarget.id);
      toast.success(t("Patient archived"), t("{name} is archived; their readings stay in the database.", { name }));
    } catch (err) {
      toast.error(t("The patient could not be archived"), err instanceof ApiError ? err.message : t("Unknown error. Try again."));
    } finally {
      setDeletePatientTarget(null);
    }
  };

  const chartPatientId = patientSel || activePatient?.id || patients[0]?.id || "";
  const chartPatient = patients.find((patient) => patient.id === chartPatientId);
  const series = useMemo(
    () =>
      records
        .filter((record) => record.patientId === chartPatientId)
        .slice()
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
        .map((record) => ({
          date: formatShortDate(record.timestamp),
          hr: record.hr,
          pain: record.pain,
          reps: record.reps,
        })),
    [records, chartPatientId],
  );
  const has = (key: "hr" | "pain" | "reps") => series.some((point) => point[key] !== null);

  const makePdf = async () => {
    if (!selected) return;
    setPdfBusy(true);
    try {
      const report =
        selected.kind === "session" && selected.sessionId
          ? await reportsApi.forSession(selected.sessionId)
          : await reportsApi.create({
              patient_id: selected.patientId,
              period_start: new Date(new Date(selected.timestamp).getTime() - 60_000).toISOString(),
              period_end: new Date(new Date(selected.timestamp).getTime() + 60_000).toISOString(),
            });
      const name = await generateReportFromSnapshot(report);
      toast.success(t("Report exported"), name);
    } catch (err) {
      toast.error(t("PDF export failed"), err instanceof ApiError ? err.message : t("Unknown error. Try again."));
    } finally {
      setPdfBusy(false);
    }
  };

  const generatePeriodReport = async () => {
    const patientId = periodPatient || activePatient?.id || patients[0]?.id;
    if (!patientId) {
      toast.warning(t("No patient selected"), t("Add a patient before generating a report."));
      return;
    }
    const start = new Date(`${periodFrom}T00:00:00`);
    const end = new Date(`${periodTo}T23:59:59`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      toast.warning(t("Check the period"), t("Pick a start date and an end date."));
      return;
    }
    if (end < start) {
      toast.warning(t("The period ends before it starts"), t("Pick an end date on or after the start date."));
      return;
    }
    setPeriodBusy(true);
    try {
      const report = await reportsApi.create({
        patient_id: patientId,
        period_start: start.toISOString(),
        period_end: end.toISOString(),
        include_model_output: includeModel,
      });
      const name = await generateReportFromSnapshot(report);
      toast.success(t("Report exported"), name);
    } catch (err) {
      toast.error(t("PDF export failed"), err instanceof ApiError ? err.message : t("Unknown error. Try again."));
    } finally {
      setPeriodBusy(false);
    }
  };

  const patientColumns: Column<Patient>[] = [
    { key: "id", header: t("Patient ID"), cell: (row) => <span className="font-mono text-[11px] text-cyan-bright" dir="ltr">{row.id.slice(0, 8)}</span> },
    { key: "name", header: t("Name"), cell: (row) => row.name },
    { key: "age", header: t("Age"), cell: (row) => (row.age === null ? "--" : String(row.age)) },
    { key: "sex", header: t("Sex"), cell: (row) => (row.sex ? t(row.sex) : "--") },
    { key: "condition", header: t("Condition"), cell: (row) => row.condition || "--" },
    { key: "records", header: t("Records"), cell: (row) => String(records.filter((record) => record.patientId === row.id).length) },
    {
      key: "actions",
      header: "",
      cell: (row) => (
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => { setPatientId(row.id); toast.info(t("Active patient set to {name}", { name: row.name })); }} className="rounded-md px-2 py-1 text-[11.5px] font-medium text-cyan-bright hover:bg-cyan-bright/10">
            {row.id === activePatient?.id ? t("Active") : t("Select")}
          </button>
          <button type="button" aria-label={t("Edit {name}", { name: row.name })} onClick={() => { setEditing(row); setDialogOpen(true); }} className="rounded-md p-1.5 text-muted hover:text-ink">
            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
          <button type="button" aria-label={t("Archive {name}", { name: row.name })} onClick={() => setDeletePatientTarget(row)} className="rounded-md p-1.5 text-muted hover:text-danger">
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  const columns: Column<ClinicalRecord>[] = [
    { key: "id", header: t("Record"), className: "whitespace-nowrap", cell: (row) => <button type="button" onClick={() => setSelectedId(row.id)} aria-pressed={selected?.id === row.id} className="font-mono text-[11px] font-semibold text-cyan-bright underline-offset-2 hover:underline" dir="ltr">{row.id.slice(0, 8)}</button> },
    { key: "kind", header: t("Type"), cell: (row) => <StatusPill tone={row.kind === "reading" ? "info" : "neutral"}>{row.kind === "reading" ? t("Reading") : t("Session")}</StatusPill> },
    { key: "ts", header: t("Timestamp"), className: "whitespace-nowrap text-muted", cell: (row) => formatTimestamp(row.timestamp) },
    { key: "pname", header: t("Patient Name"), className: "whitespace-nowrap", cell: (row) => row.patientName },
    { key: "hr", header: "HR", cell: (row) => dash(row.hr, 1) },
    { key: "spo2", header: "SpO2", cell: (row) => dash(row.spo2, 1, "%") },
    { key: "bp", header: t("Blood pressure"), cell: (row) => (row.sys === null || row.dia === null ? <span className="text-muted">{t("Not measured")}</span> : `${Math.round(row.sys)}/${Math.round(row.dia)}`) },
    { key: "temp", header: t("Temp"), cell: (row) => dash(row.temp, 1, "°C") },
    {
      key: "flags",
      header: t("Quality"),
      className: "max-w-[220px]",
      cell: (row) => {
        if (!row.flags.length) return <span className="text-muted">--</span>;
        const labels = row.flags.map((flag) => t(FLAG_LABEL[flag] ?? flag));
        const shown = labels.slice(0, 2).join(" · ");
        const extra = labels.length - 2;
        return (
          <span className="text-[11px] text-muted" title={labels.join(" · ")}>
            {shown}
            {extra > 0 ? ` · +${extra}` : ""}
          </span>
        );
      },
    },
    { key: "reps", header: t("Reps"), cell: (row) => (row.reps === null ? "--" : String(row.reps)) },
    { key: "pain", header: t("Pain"), cell: (row) => (row.pain === null ? "--" : `${row.pain} / 10`) },
    { key: "notes", header: t("Notes"), className: "max-w-[240px] truncate text-muted", cell: (row) => <span title={row.notes}>{row.notes || "--"}</span> },
  ];

  return (
    <div className="space-y-4">
      <Panel
        title={t("Patients")}
        icon={Users}
        action={
          <Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }} iconLeft={<Plus aria-hidden="true" className="h-4 w-4" />}>
            {t("Add patient")}
          </Button>
        }
      >
        {loading ? (
          <LoadingBlock label={t("Loading patients from the API")} />
        ) : error ? (
          <ErrorState title={t("The patient list could not be loaded")} onRetry={() => void refresh()}>{error}</ErrorState>
        ) : patients.length === 0 ? (
          <EmptyState
            title={t("No patients yet")}
            action={<Button size="sm" onClick={() => { setEditing(null); setDialogOpen(true); }} iconLeft={<Plus aria-hidden="true" className="h-4 w-4" />}>{t("Add the first patient")}</Button>}
          >
            {t("Patients you add are stored in the database and appear in the patient selector of every clinical page.")}
          </EmptyState>
        ) : (
          <DataTable caption={t("Patient list")} columns={patientColumns} rows={patients} rowKey={(row) => row.id} minWidth={720} compact />
        )}
      </Panel>

      <Panel
        title={t("Period report")}
        icon={CalendarRange}
        action={<span className="text-[11.5px] text-muted">{t("Measured values and threshold flags only")}</span>}
      >
        <div className="grid gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
          <FormField id="r-patient" label={t("Patient")}>
            <SelectInput id="r-patient" value={periodPatient || activePatient?.id || patients[0]?.id || ""} onChange={(event) => setPeriodPatient(event.target.value)}>
              {patients.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
            </SelectInput>
          </FormField>
          <FormField id="r-from" label={t("From")}>
            <TextInput id="r-from" type="date" value={periodFrom} onChange={(event) => setPeriodFrom(event.target.value)} />
          </FormField>
          <FormField id="r-to" label={t("To")}>
            <TextInput id="r-to" type="date" value={periodTo} onChange={(event) => setPeriodTo(event.target.value)} />
          </FormField>
          <div className="flex flex-col justify-end gap-1.5">
            <span className="text-[12px] font-medium text-muted">{t("Quick range")}</span>
            <div className="flex flex-wrap gap-1.5">
              {[7, 30, 90].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => { setPeriodFrom(daysAgo(days)); setPeriodTo(dayInput(new Date())); }}
                  className="rounded-lg border border-white/12 px-2.5 py-1.5 text-[11.5px] text-muted transition-colors hover:border-cyan-bright/40 hover:text-ink"
                >
                  {t("{n} days", { n: days })}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col justify-end">
            <Button onClick={() => void generatePeriodReport()} loading={periodBusy} iconLeft={<FileDown aria-hidden="true" className="h-4 w-4" />}>
              {t("Generate PDF Report")}
            </Button>
          </div>
        </div>
        <label className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-muted">
          <input type="checkbox" checked={includeModel} onChange={(event) => setIncludeModel(event.target.checked)} className="mt-0.5 accent-cyan-400" />
          <span>
            {t("Add the model output as an appendix")}
            <span className="block text-[11.5px] text-muted/80">
              {t("Off by default. The report lists what was measured; the appendix adds the served model's label per reading and states that it was trained on synthetic data and is not a diagnosis.")}
            </span>
          </span>
        </label>
      </Panel>

      <Panel
        title={t("Filters")}
        icon={Filter}
        action={filtersActive ? <button type="button" onClick={clearFilters} className="text-[12px] font-medium text-cyan-bright hover:underline">{t("Clear filters")}</button> : undefined}
      >
        <FilterGrid columns={4}>
          <FormField id="f-patient" label={t("Patient")}>
            <SelectInput id="f-patient" value={patientSel} onChange={(event) => { setPatientSel(event.target.value); setRecordSel(""); }}>
              <option value="">{t("All patients")}</option>
              {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
            </SelectInput>
          </FormField>
          <FormField id="f-record" label={t("Record")}>
            <SelectInput id="f-record" value={recordSel} onChange={(event) => { setRecordSel(event.target.value); if (event.target.value) setSelectedId(event.target.value); }}>
              <option value="">{t("All records")}</option>
              {recordOptions.map((record) => <option key={record.id} value={record.id}>{record.id.slice(0, 8)} · {formatShortDate(record.timestamp)}</option>)}
            </SelectInput>
          </FormField>
          <FormField id="f-source" label={t("Type")}>
            <SelectInput id="f-source" value={sourceSel} onChange={(event) => setSourceSel(event.target.value)}>
              <option value="">{t("All")}</option>
              {sources.map((source) => <option key={source} value={source}>{t(source)}</option>)}
            </SelectInput>
          </FormField>
          <FormField id="f-search" label={t("Search")}>
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 icon-sm -translate-y-1/2 text-muted/60" />
              <TextInput id="f-search" type="search" className="ps-9" placeholder={t("Name, notes, flags")} value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
          </FormField>
        </FilterGrid>
      </Panel>

      <Panel
        title={t("Patient Records")}
        icon={FileText}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-muted">{t("{a} of {b}", { a: filtered.length, b: records.length })}</span>
            <Button size="sm" variant="secondary" disabled iconLeft={<Trash2 aria-hidden="true" className="h-4 w-4" />}>
              {t("Delete")}
            </Button>
          </div>
        }
      >
        {filtered.length === 0 ? (
          <EmptyState title={records.length === 0 ? t("No records stored yet") : t("No records match these filters")}>
            {records.length === 0
              ? t("Readings arrive from the device endpoint or a manual entry; rehabilitation sessions are saved from AI Vision.")
              : t("Try a different patient, record or search term.")}
          </EmptyState>
        ) : (
          <DataTable
            caption={t("Patient records")}
            columns={columns}
            rows={filtered}
            rowKey={(row) => row.id}
            minWidth={1180}
            maxHeight={420}
            compact
            rowClassName={(row) => (selected?.id === row.id ? "bg-cyan-bright/[0.08]" : undefined)}
          />
        )}
        <p className="mt-2 flex items-start gap-1.5 text-[11.5px] text-muted">
          <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {t("Readings are append-only in the backend: there is no delete endpoint, so the record of what a sensor measured cannot be rewritten.")}
        </p>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-12">
        <Panel title={t("Record Details")} icon={FileText} className="xl:col-span-5">
          {!selected ? (
            <EmptyState title={t("No record selected")}>{t("Choose a record from the table to see its details.")}</EmptyState>
          ) : (
            <div className="space-y-3">
              <InfoGrid
                className="grid grid-cols-2 gap-2.5"
                items={[
                  { label: t("Patient"), value: selected.patientName },
                  { label: t("Type"), value: selected.kind === "reading" ? t("Reading") : t("Session") },
                  { label: t("Timestamp"), value: formatTimestamp(selected.timestamp) },
                  { label: t("Source"), value: t(selected.source) },
                  { label: t("Heart rate"), value: dash(selected.hr, 1, " bpm") },
                  { label: "SpO2", value: dash(selected.spo2, 1, " %") },
                  { label: t("Blood pressure"), value: selected.sys === null || selected.dia === null ? t("Not measured") : `${Math.round(selected.sys)}/${Math.round(selected.dia)} mmHg` },
                  { label: t("Temperature"), value: selected.temp === null ? t("Not measured") : `${selected.temp.toFixed(1)} °C` },
                  { label: t("Reps"), value: selected.reps === null ? "--" : String(selected.reps) },
                  { label: t("Pain score"), value: selected.pain === null ? "--" : `${selected.pain} / 10` },
                  { label: t("Exercise"), value: selected.exercise || "--" },
                  { label: t("Synthetic"), value: selected.isSynthetic ? t("Yes") : t("No") },
                ]}
              />
              {selected.flags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selected.flags.map((flag) => (
                    <StatusPill key={flag} tone="neutral">{t(FLAG_LABEL[flag] ?? flag)}</StatusPill>
                  ))}
                </div>
              )}
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
                <p className="text-[11px] text-muted">{t("Notes")}</p>
                <p className="mt-0.5 text-[13px] text-ink">{selected.notes || "--"}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => void makePdf()} loading={pdfBusy} iconLeft={<FileDown aria-hidden="true" className="h-4 w-4" />}>{t("Generate PDF Report")}</Button>
              </div>
              <p className="text-[11px] leading-relaxed text-muted">
                {t("The PDF is built from the report snapshot the backend returns, so it contains exactly the stored values and no model output.")}
              </p>
            </div>
          )}
        </Panel>

        <Panel title={t("Patient Progress{id}", { id: chartPatient ? `: ${chartPatient.name}` : "" })} icon={TrendingUp} className="xl:col-span-7">
          {series.length === 0 ? (
            <EmptyState title={t("No records for this patient yet")}>{t("Stored readings and sessions for the selected patient are charted here.")}</EmptyState>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              <ChartCard title={t("Heart Rate (bpm)")} empty={!has("hr")}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={series} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
                    <CartesianGrid stroke={CHART_GRID} vertical={false} />
                    <XAxis dataKey="date" tick={CHART_AXIS} tickLine={false} axisLine={false} />
                    <YAxis tick={CHART_AXIS} tickLine={false} axisLine={false} domain={["dataMin - 5", "dataMax + 5"]} />
                    <Tooltip contentStyle={CHART_TOOLTIP} />
                    <Line type="monotone" dataKey="hr" name={t("HR")} stroke={CHART_COLORS.pink} strokeWidth={2.2} dot={{ r: 3 }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title={t("Pain score (0 to 10)")} empty={!has("pain")}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
                    <defs><linearGradient id="painFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A855F7" stopOpacity={0.5} /><stop offset="1" stopColor="#A855F7" stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid stroke={CHART_GRID} vertical={false} />
                    <XAxis dataKey="date" tick={CHART_AXIS} tickLine={false} axisLine={false} />
                    <YAxis tick={CHART_AXIS} tickLine={false} axisLine={false} domain={[0, 10]} />
                    <Tooltip contentStyle={CHART_TOOLTIP} />
                    <Area type="monotone" dataKey="pain" name={t("Pain")} stroke={CHART_COLORS.purple} strokeWidth={2.2} fill="url(#painFill)" connectNulls />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title={t("Repetitions per session")} empty={!has("reps")}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={series} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
                    <CartesianGrid stroke={CHART_GRID} vertical={false} />
                    <XAxis dataKey="date" tick={CHART_AXIS} tickLine={false} axisLine={false} />
                    <YAxis tick={CHART_AXIS} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={CHART_TOOLTIP} />
                    <Bar dataKey="reps" name={t("Reps")} fill={CHART_COLORS.electric} fillOpacity={0.55} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          )}
        </Panel>
      </div>

      <PatientDialog open={dialogOpen} patient={editing} onClose={() => { setDialogOpen(false); setEditing(null); }} onSave={(draft) => void savePatient(draft)} />

      <ConfirmDialog
        open={!!deletePatientTarget}
        title={t("Archive this patient?")}
        message={deletePatientTarget ? t("{name} is archived and hidden from the patient list. Their readings stay in the database.", { name: deletePatientTarget.name }) : ""}
        confirmLabel={t("Archive")}
        onCancel={() => setDeletePatientTarget(null)}
        onConfirm={() => void removePatient()}
      />
    </div>
  );
}
