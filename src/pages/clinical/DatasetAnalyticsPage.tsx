import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, Database, Gauge, Layers, ListChecks, ShieldAlert, Table2 } from "lucide-react";
import { useI18n } from "../../i18n";
import Panel from "../../components/clinical/Panel";
import { ErrorState, LoadingBlock } from "../../components/clinical/States";
import DataTable from "../../components/ui/DataTable";
import type { Column } from "../../components/ui/DataTable";
import { FilterChips } from "../../components/ui/FilterBar";
import ScatterCanvas from "../../components/ui/ScatterCanvas";
import { SelectInput, TextInput } from "../../components/ui/FormControls";
import { CHART_AXIS, CHART_COLORS, CHART_GRID, CHART_LEGEND, CHART_TOOLTIP } from "../../components/ui/chartTheme";
import { ALERT_LABEL, CLASS_COLORS, DISEASE_CLASSES, FEATURE_KEYS, FEATURE_LABEL, loadDataset } from "../../data/dataset";
import type { Dataset, DiseaseClass } from "../../data/dataset";

type ClassFilter = "all" | DiseaseClass;

const ROW_LIMIT = 50;

interface DatasetRowView {
  n: number;
  hr: number;
  spo2: number;
  sys: number;
  dia: number;
  temp: number;
  disease: DiseaseClass;
  fall: boolean;
  accuracy: number;
}

export default function DatasetAnalyticsPage() {
  const { t, locale } = useI18n();
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<ClassFilter>("all");
  const [search, setSearch] = useState("");
  const [fallOnly, setFallOnly] = useState("all");

  const load = useCallback(() => {
    setError("");
    setDataset(null);
    loadDataset()
      .then(setDataset)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)));
  }, []);

  useEffect(load, [load]);

  const stats = useMemo(() => dataset?.stats() ?? null, [dataset]);

  const filtered = useMemo(() => {
    if (!dataset) return { xs: new Float32Array(0), ys: new Float32Array(0), cls: new Uint8Array(0), count: 0 };
    const wanted = filter === "all" ? -1 : DISEASE_CLASSES.indexOf(filter);
    let count = 0;
    for (let i = 0; i < dataset.size; i += 1) if (wanted < 0 || dataset.cls[i] === wanted) count += 1;
    const xs = new Float32Array(count);
    const ys = new Float32Array(count);
    const cls = new Uint8Array(count);
    let cursor = 0;
    for (let i = 0; i < dataset.size; i += 1) {
      if (wanted >= 0 && dataset.cls[i] !== wanted) continue;
      xs[cursor] = dataset.n[i];
      ys[cursor] = dataset.hr[i];
      cls[cursor] = dataset.cls[i];
      cursor += 1;
    }
    return { xs, ys, cls, count };
  }, [dataset, filter]);

  const pressure = useMemo(() => {
    if (!dataset) return { xs: new Float32Array(0), ys: new Float32Array(0), cls: new Uint8Array(0) };
    const wanted = filter === "all" ? -1 : DISEASE_CLASSES.indexOf(filter);
    let count = 0;
    for (let i = 0; i < dataset.size; i += 1) if (wanted < 0 || dataset.cls[i] === wanted) count += 1;
    const xs = new Float32Array(count);
    const ys = new Float32Array(count);
    const cls = new Uint8Array(count);
    let cursor = 0;
    for (let i = 0; i < dataset.size; i += 1) {
      if (wanted >= 0 && dataset.cls[i] !== wanted) continue;
      xs[cursor] = dataset.sys[i];
      ys[cursor] = dataset.dia[i];
      cls[cursor] = dataset.cls[i];
      cursor += 1;
    }
    return { xs, ys, cls };
  }, [dataset, filter]);

  const classChart = useMemo(
    () =>
      stats?.byClass.map((entry) => ({
        name: entry.cls,
        count: entry.count,
        fill: CLASS_COLORS[entry.cls],
      })) ?? [],
    [stats],
  );

  const histogram = useMemo(
    () =>
      stats?.hrHistogram.map((bin) => ({
        bin: bin.bin,
        ...Object.fromEntries(DISEASE_CLASSES.map((cls, index) => [cls, bin.counts[index]])),
      })) ?? [],
    [stats],
  );

  const accuracyChart = useMemo(() => stats?.accuracy.buckets ?? [], [stats]);

  const rows = useMemo<DatasetRowView[]>(() => {
    if (!dataset) return [];
    const wanted = filter === "all" ? -1 : DISEASE_CLASSES.indexOf(filter);
    const query = search.trim();
    const rowsOut: DatasetRowView[] = [];
    for (let i = 0; i < dataset.size && rowsOut.length < ROW_LIMIT; i += 1) {
      if (wanted >= 0 && dataset.cls[i] !== wanted) continue;
      if (fallOnly === "yes" && dataset.fall[i] !== 1) continue;
      if (fallOnly === "no" && dataset.fall[i] === 1) continue;
      if (query && !String(dataset.n[i]).includes(query)) continue;
      rowsOut.push({
        n: dataset.n[i],
        hr: dataset.hr[i],
        spo2: dataset.spo2[i],
        sys: dataset.sys[i],
        dia: dataset.dia[i],
        temp: dataset.temp[i],
        disease: dataset.classOf(i),
        fall: dataset.fall[i] === 1,
        accuracy: dataset.accuracy[i],
      });
    }
    return rowsOut;
  }, [dataset, filter, search, fallOnly]);

  const number = (value: number, digits = 0) => value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });

  if (error) {
    return (
      <Panel title={t("Dataset Analytics")} icon={BarChart3}>
        <ErrorState title={t("The dataset could not be loaded")} onRetry={load}>{error}</ErrorState>
      </Panel>
    );
  }

  if (!dataset || !stats) {
    return (
      <Panel title={t("Dataset Analytics")} icon={BarChart3}>
        <LoadingBlock label={t("Reading 60,000 records")} className="min-h-[320px]" />
      </Panel>
    );
  }

  const columns: Column<DatasetRowView>[] = [
    { key: "n", header: t("Patient number"), cell: (row) => <span className="font-semibold text-cyan-bright">{row.n}</span> },
    { key: "hr", header: "HR", cell: (row) => `${number(row.hr)} bpm` },
    { key: "spo2", header: "SpO2", cell: (row) => `${number(row.spo2)} %` },
    { key: "bp", header: t("Blood pressure"), cell: (row) => `${number(row.sys)}/${number(row.dia)}` },
    { key: "temp", header: t("Temperature"), cell: (row) => `${row.temp.toFixed(1)} °C` },
    { key: "disease", header: t("Predicted disease"), cell: (row) => <span style={{ color: CLASS_COLORS[row.disease] }}>{t(row.disease)}</span> },
    { key: "fall", header: t("Fall"), cell: (row) => (row.fall ? <span className="text-danger">{t("Yes")}</span> : t("No")) },
    { key: "accuracy", header: t("Data accuracy"), cell: (row) => `${number(row.accuracy)} %` },
  ];

  const alertColumns: Column<{ key: string; label: string; count: number; share: number }>[] = [
    { key: "param", header: t("Parameter"), rowHeader: true, cell: (row) => t(row.label) },
    { key: "count", header: t("Abnormal records"), cell: (row) => number(row.count) },
    { key: "share", header: t("Share of dataset"), cell: (row) => `${row.share.toFixed(1)} %` },
  ];

  const meanColumns: Column<{ key: string; label: string; values: Record<string, number>; digits: number }>[] = [
    { key: "feature", header: t("Feature"), rowHeader: true, cell: (row) => t(row.label) },
    ...DISEASE_CLASSES.map((cls) => ({
      key: cls,
      header: <span style={{ color: CLASS_COLORS[cls] }}>{t(cls)}</span>,
      cell: (row: { values: Record<string, number>; digits: number }) => row.values[cls].toFixed(row.digits),
    })),
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: t("Records in the dataset"), value: number(stats.total), icon: Database, hint: t("vitals-dataset.csv") },
          { label: t("Disease classes"), value: String(stats.byClass.length), icon: Layers, hint: DISEASE_CLASSES.map((c) => t(c)).join(", ") },
          { label: t("Fall events"), value: number(stats.falls), icon: ShieldAlert, hint: t("{share}% of all records", { share: ((stats.falls / stats.total) * 100).toFixed(1) }) },
          { label: t("Mean data accuracy"), value: `${stats.accuracy.mean.toFixed(1)}%`, icon: Gauge, hint: t("{min}% to {max}%", { min: stats.accuracy.min.toFixed(0), max: stats.accuracy.max.toFixed(0) }) },
        ].map((card) => (
          <div key={card.label} className="surface-card flex min-w-0 items-center gap-4 rounded-card-sm p-4">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-bright/25 bg-cyan-bright/10 text-cyan-bright">
              <card.icon aria-hidden="true" className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[12px] text-muted">{card.label}</p>
              <p className="font-display text-[26px] font-semibold leading-tight text-ink">{card.value}</p>
              <p className="truncate text-[11px] text-muted/80" title={card.hint}>{card.hint}</p>
            </div>
          </div>
        ))}
      </div>

      <FilterChips
        label={t("Class shown in the charts:")}
        value={filter}
        onChange={setFilter}
        options={[{ value: "all" as ClassFilter, label: t("All classes") }, ...DISEASE_CLASSES.map((cls) => ({ value: cls as ClassFilter, label: t(cls) }))]}
        trailing={t("{count} records", { count: number(filtered.count) })}
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={t("Clinical Class Distribution")} icon={BarChart3}>
          <div className="h-[280px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={classChart} margin={{ top: 14, right: 12, bottom: 0, left: -8 }}>
                <CartesianGrid stroke={CHART_GRID} vertical={false} />
                <XAxis dataKey="name" tick={{ ...CHART_AXIS, fontSize: 10 }} tickLine={false} axisLine={false} interval={0} tickFormatter={(value: string) => t(value)} />
                <YAxis tick={CHART_AXIS} tickLine={false} axisLine={false} tickFormatter={(value: number) => number(value)} />
                <Tooltip contentStyle={CHART_TOOLTIP} cursor={{ fill: "var(--chart-grid)" }} formatter={(value) => [number(Number(value)), t("Records")]} labelFormatter={(label) => t(String(label))} />
                <Bar dataKey="count" name={t("Records")} radius={[8, 8, 0, 0]}>
                  {classChart.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] text-muted">
            {stats.byClass.map((entry) => `${t(entry.cls)} ${number(entry.count)} (${((entry.count / stats.total) * 100).toFixed(1)}%)`).join(" · ")}
          </p>
        </Panel>

        <Panel title={t("Alert Summary")} icon={ShieldAlert}>
          <DataTable
            caption={t("Records whose alert column reads abnormal")}
            columns={alertColumns}
            rows={stats.alerts.map((alert) => ({ key: alert.key, label: t(ALERT_LABEL[alert.key]), count: alert.count, share: (alert.count / stats.total) * 100 }))}
            rowKey={(row) => row.key}
            minWidth={420}
          />
          <p className="mt-2 text-[12px] text-muted">{t("Each column is one alert flag from the sheet, counted across all {total} records.", { total: number(stats.total) })}</p>
        </Panel>

        <Panel title={t("Patient Number vs Heart Rate")} icon={BarChart3}>
          <ScatterCanvas
            xs={filtered.xs}
            ys={filtered.ys}
            cls={filtered.cls}
            colors={DISEASE_CLASSES.map((cls) => CLASS_COLORS[cls])}
            xLabel={t("Patient number")}
            yLabel={t("Heart rate")}
            yUnit="bpm"
            height={280}
          />
        </Panel>

        <Panel title={t("Systolic vs Diastolic Blood Pressure")} icon={BarChart3}>
          <ScatterCanvas
            xs={pressure.xs}
            ys={pressure.ys}
            cls={pressure.cls}
            colors={DISEASE_CLASSES.map((cls) => CLASS_COLORS[cls])}
            xLabel={t("Systolic")}
            yLabel={t("Diastolic")}
            yUnit="mmHg"
            xUnit="mmHg"
            height={280}
          />
        </Panel>

        <Panel title={t("Heart Rate Distribution by Class")} icon={BarChart3}>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogram} margin={{ top: 10, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid stroke={CHART_GRID} vertical={false} />
                <XAxis dataKey="bin" tick={CHART_AXIS} tickLine={false} axisLine={false} />
                <YAxis tick={CHART_AXIS} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(value: number) => number(value)} />
                <Tooltip contentStyle={CHART_TOOLTIP} cursor={{ fill: "var(--chart-grid)" }} formatter={(value) => number(Number(value))} />
                <Legend wrapperStyle={CHART_LEGEND} formatter={(value) => t(String(value))} />
                {DISEASE_CLASSES.map((cls) => (
                  <Bar key={cls} dataKey={cls} name={cls} stackId="hr" fill={CLASS_COLORS[cls]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] text-muted">{t("Heart rate in 10 bpm bins, stacked by predicted class.")}</p>
        </Panel>

        <Panel title={t("Data Accuracy Distribution")} icon={Gauge}>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={accuracyChart} margin={{ top: 10, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid stroke={CHART_GRID} vertical={false} />
                <XAxis dataKey="bin" tick={CHART_AXIS} tickLine={false} axisLine={false} interval={0} tickFormatter={(value: string) => value.replace("%", "")} />
                <YAxis tick={CHART_AXIS} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={(value: number) => number(value)} />
                <Tooltip contentStyle={CHART_TOOLTIP} cursor={{ fill: "var(--chart-grid)" }} formatter={(value) => [number(Number(value)), t("Records")]} />
                <Bar dataKey="count" name={t("Records")} fill={CHART_COLORS.cyan} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-[12px] text-muted">{t("Sensor data accuracy in 5 percent buckets.")}</p>
        </Panel>
      </div>

      <Panel title={t("Feature Means by Class")} icon={ListChecks}>
        <DataTable
          caption={t("Mean value of each monitored feature for every disease class")}
          columns={meanColumns}
          rows={FEATURE_KEYS.map((key) => ({
            key,
            label: FEATURE_LABEL[key],
            digits: key === "temp" ? 2 : 1,
            values: Object.fromEntries(stats.meansByClass.map((entry) => [entry.cls, entry.values[key]])),
          }))}
          rowKey={(row) => row.key}
          minWidth={720}
        />
        <p className="mt-2 text-[12px] text-muted">
          {stats.meansByClass.map((entry) => `${t(entry.cls)}: ${number(entry.count)}`).join(" · ")}
        </p>
      </Panel>

      <Panel
        title={t("Records")}
        icon={Table2}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <TextInput
              aria-label={t("Search by patient number")}
              placeholder={t("Patient number")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="!h-9 !w-36"
            />
            <SelectInput aria-label={t("Fall filter")} value={fallOnly} onChange={(event) => setFallOnly(event.target.value)} className="!h-9 !w-auto">
              <option value="all">{t("All records")}</option>
              <option value="yes">{t("Fall detected")}</option>
              <option value="no">{t("No fall")}</option>
            </SelectInput>
            <span className="text-[12px] text-muted">{t("First {count} matching rows", { count: rows.length })}</span>
          </div>
        }
      >
        <DataTable caption={t("Dataset records")} columns={columns} rows={rows} rowKey={(row) => String(row.n)} minWidth={760} maxHeight={420} compact />
      </Panel>
    </div>
  );
}
