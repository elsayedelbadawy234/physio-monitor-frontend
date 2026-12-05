/**
 * The clinical dataset shipped with the platform: 60,000 vitals records with a
 * predicted disease class and four alert flags per record.
 *
 * Everything the analytics and prediction screens show is computed from this
 * file at runtime. Nothing is precomputed or hardcoded.
 */

export type DiseaseClass = "Healthy" | "Heart Disease" | "Diabetes Mellitus" | "Asthma" | "Hypertension";

export const DISEASE_CLASSES: DiseaseClass[] = ["Healthy", "Heart Disease", "Diabetes Mellitus", "Asthma", "Hypertension"];

export const CLASS_COLORS: Record<DiseaseClass, string> = {
  Healthy: "#16D9A0",
  "Heart Disease": "#FF4D65",
  "Diabetes Mellitus": "#F02F91",
  Asthma: "#00D9FF",
  Hypertension: "#A855F7",
};

export type FeatureKey = "hr" | "spo2" | "sys" | "dia" | "temp";

export const FEATURE_KEYS: FeatureKey[] = ["hr", "spo2", "sys", "dia", "temp"];

export const FEATURE_LABEL: Record<FeatureKey, string> = {
  hr: "Heart Rate (bpm)",
  spo2: "SpO2 (%)",
  sys: "Systolic BP (mmHg)",
  dia: "Diastolic BP (mmHg)",
  temp: "Body Temperature (°C)",
};

export const FEATURE_SHORT: Record<FeatureKey, string> = {
  hr: "HR",
  spo2: "SpO2",
  sys: "Sys BP",
  dia: "Dia BP",
  temp: "Temp",
};

export type AlertKey = "hr" | "spo2" | "bp" | "temp";

export const ALERT_LABEL: Record<AlertKey, string> = {
  hr: "Heart Rate Alert",
  spo2: "SpO2 Level Alert",
  bp: "Blood Pressure Alert",
  temp: "Temperature Alert",
};

export interface VitalsInput {
  hr: number;
  spo2: number;
  sys: number;
  dia: number;
  temp: number;
}

export interface DatasetRecord extends VitalsInput {
  n: number;
  fall: boolean;
  disease: DiseaseClass;
  accuracy: number;
  alerts: Record<AlertKey, boolean>;
}

export interface FeatureRange {
  min: number;
  max: number;
  mean: number;
}

export interface DatasetStats {
  total: number;
  byClass: { cls: DiseaseClass; count: number }[];
  falls: number;
  alerts: { key: AlertKey; count: number }[];
  accuracy: { mean: number; min: number; max: number; buckets: { bin: string; count: number }[] };
  ranges: Record<FeatureKey, FeatureRange>;
  meansByClass: { cls: DiseaseClass; count: number; values: Record<FeatureKey, number> }[];
  hrHistogram: { bin: string; lo: number; hi: number; counts: number[] }[];
  fallsByClass: { cls: DiseaseClass; count: number }[];
}

export interface PredictionVote {
  cls: DiseaseClass;
  share: number;
}

export interface Neighbour {
  index: number;
  n: number;
  distance: number;
  disease: DiseaseClass;
}

export interface Prediction {
  disease: DiseaseClass;
  /** Share of the weighted neighbour vote held by the winning class, 0 to 100. */
  confidence: number;
  votes: PredictionVote[];
  k: number;
  neighbours: Neighbour[];
}

export const DATASET_URL = `${import.meta.env.BASE_URL}data/vitals-dataset.csv`;

/**
 * Reference bands used by the alert flags in the dataset. Each band is the
 * range covered by the records whose matching alert column reads NORMAL.
 */
export const REFERENCE_BANDS: Record<FeatureKey, { min: number; max: number }> = {
  hr: { min: 60, max: 100 },
  spo2: { min: 95, max: 100 },
  sys: { min: 90, max: 140 },
  dia: { min: 50, max: 90 },
  temp: { min: 35, max: 37.5 },
};

const CLASS_INDEX = new Map<DiseaseClass, number>(DISEASE_CLASSES.map((c, i) => [c, i]));

function toNumber(raw: string): number {
  const value = Number(raw);
  return Number.isFinite(value) ? value : Number.NaN;
}

/** Column lookup by header name, so a re-ordered sheet still parses. */
function columnIndex(header: string[], name: string): number {
  const i = header.findIndex((h) => h.trim().toLowerCase() === name.toLowerCase());
  return i;
}

export class Dataset {
  readonly size: number;
  readonly n: Uint32Array;
  readonly hr: Float32Array;
  readonly spo2: Float32Array;
  readonly sys: Float32Array;
  readonly dia: Float32Array;
  readonly temp: Float32Array;
  readonly accuracy: Float32Array;
  readonly fall: Uint8Array;
  readonly cls: Uint8Array;
  /** Bit 0 heart rate, bit 1 SpO2, bit 2 blood pressure, bit 3 temperature. */
  readonly alertBits: Uint8Array;
  private readonly indexByNumber: Map<number, number>;
  private normalized: Float32Array | null = null;
  private mean: Float32Array | null = null;
  private std: Float32Array | null = null;

  private constructor(fields: {
    n: Uint32Array;
    hr: Float32Array;
    spo2: Float32Array;
    sys: Float32Array;
    dia: Float32Array;
    temp: Float32Array;
    accuracy: Float32Array;
    fall: Uint8Array;
    cls: Uint8Array;
    alertBits: Uint8Array;
  }) {
    this.size = fields.n.length;
    this.n = fields.n;
    this.hr = fields.hr;
    this.spo2 = fields.spo2;
    this.sys = fields.sys;
    this.dia = fields.dia;
    this.temp = fields.temp;
    this.accuracy = fields.accuracy;
    this.fall = fields.fall;
    this.cls = fields.cls;
    this.alertBits = fields.alertBits;
    this.indexByNumber = new Map();
    for (let i = 0; i < this.size; i += 1) this.indexByNumber.set(this.n[i], i);
  }

  static parse(csv: string): Dataset {
    const lines = csv.split(/\r?\n/);
    if (lines.length < 2) throw new Error("The dataset file is empty.");
    const header = lines[0].split(",").map((h) => h.trim());
    const cN = columnIndex(header, "Patient Number");
    const cHr = columnIndex(header, "Heart Rate (bpm)");
    const cSp = columnIndex(header, "SpO2 Level (%)");
    const cSys = columnIndex(header, "Systolic Blood Pressure (mmHg)");
    const cDia = columnIndex(header, "Diastolic Blood Pressure (mmHg)");
    const cTmp = columnIndex(header, "Body Temperature (°C)");
    const cFall = columnIndex(header, "Fall Detection");
    const cDis = columnIndex(header, "Predicted Disease");
    const cAcc = columnIndex(header, "Data Accuracy (%)");
    const cAlerts = (["Heart Rate Alert", "SpO2 Level Alert", "Blood Pressure Alert", "Temperature Alert"] as const).map((name) =>
      columnIndex(header, name),
    );
    if ([cN, cHr, cSp, cSys, cDia, cTmp, cFall, cDis, cAcc].some((i) => i < 0) || cAlerts.some((i) => i < 0)) {
      throw new Error("The dataset file does not have the expected columns.");
    }

    const rows: number[][] = [];
    const classes: number[] = [];
    const fallFlags: number[] = [];
    const alerts: number[] = [];

    for (let lineIndex = 1; lineIndex < lines.length; lineIndex += 1) {
      const line = lines[lineIndex];
      if (!line || line.trim() === "") continue;
      const cells = line.split(",");
      const n = toNumber(cells[cN]);
      const hr = toNumber(cells[cHr]);
      const spo2 = toNumber(cells[cSp]);
      const sys = toNumber(cells[cSys]);
      const dia = toNumber(cells[cDia]);
      const temp = toNumber(cells[cTmp]);
      const accuracy = toNumber(cells[cAcc]);
      if (!Number.isFinite(n) || !Number.isFinite(hr) || !Number.isFinite(spo2) || !Number.isFinite(sys) || !Number.isFinite(dia) || !Number.isFinite(temp)) {
        continue;
      }
      const disease = (cells[cDis] ?? "").trim() as DiseaseClass;
      rows.push([n, hr, spo2, sys, dia, temp, Number.isFinite(accuracy) ? accuracy : 0]);
      classes.push(CLASS_INDEX.get(disease) ?? 0);
      fallFlags.push((cells[cFall] ?? "").trim().toLowerCase() === "yes" ? 1 : 0);
      let bits = 0;
      cAlerts.forEach((column, bit) => {
        if ((cells[column] ?? "").trim().toUpperCase() === "ABNORMAL") bits |= 1 << bit;
      });
      alerts.push(bits);
    }

    if (rows.length === 0) throw new Error("The dataset file has no usable rows.");

    const size = rows.length;
    const fields = {
      n: new Uint32Array(size),
      hr: new Float32Array(size),
      spo2: new Float32Array(size),
      sys: new Float32Array(size),
      dia: new Float32Array(size),
      temp: new Float32Array(size),
      accuracy: new Float32Array(size),
      fall: new Uint8Array(size),
      cls: new Uint8Array(size),
      alertBits: new Uint8Array(size),
    };
    rows.forEach((r, i) => {
      fields.n[i] = r[0];
      fields.hr[i] = r[1];
      fields.spo2[i] = r[2];
      fields.sys[i] = r[3];
      fields.dia[i] = r[4];
      fields.temp[i] = r[5];
      fields.accuracy[i] = r[6];
      fields.fall[i] = fallFlags[i];
      fields.cls[i] = classes[i];
      fields.alertBits[i] = alerts[i];
    });
    return new Dataset(fields);
  }

  classOf(index: number): DiseaseClass {
    return DISEASE_CLASSES[this.cls[index]] ?? "Healthy";
  }

  /** Index of the record with this patient number, or -1. */
  indexOfNumber(n: number): number {
    return this.indexByNumber.get(n) ?? -1;
  }

  get minNumber(): number {
    return this.n[0];
  }

  get maxNumber(): number {
    return this.n[this.size - 1];
  }

  record(index: number): DatasetRecord {
    const bits = this.alertBits[index];
    return {
      n: this.n[index],
      hr: this.hr[index],
      spo2: this.spo2[index],
      sys: this.sys[index],
      dia: this.dia[index],
      temp: this.temp[index],
      accuracy: this.accuracy[index],
      fall: this.fall[index] === 1,
      disease: this.classOf(index),
      alerts: { hr: (bits & 1) !== 0, spo2: (bits & 2) !== 0, bp: (bits & 4) !== 0, temp: (bits & 8) !== 0 },
    };
  }

  private ensureNormalized(): void {
    if (this.normalized) return;
    const size = this.size;
    const mean = new Float32Array(5);
    const std = new Float32Array(5);
    const cols = [this.hr, this.spo2, this.sys, this.dia, this.temp];
    cols.forEach((col, f) => {
      let sum = 0;
      for (let i = 0; i < size; i += 1) sum += col[i];
      const m = sum / size;
      let variance = 0;
      for (let i = 0; i < size; i += 1) variance += (col[i] - m) ** 2;
      mean[f] = m;
      std[f] = Math.sqrt(variance / size) || 1;
    });
    const normalized = new Float32Array(size * 5);
    for (let i = 0; i < size; i += 1) {
      normalized[i * 5] = (this.hr[i] - mean[0]) / std[0];
      normalized[i * 5 + 1] = (this.spo2[i] - mean[1]) / std[1];
      normalized[i * 5 + 2] = (this.sys[i] - mean[2]) / std[2];
      normalized[i * 5 + 3] = (this.dia[i] - mean[3]) / std[3];
      normalized[i * 5 + 4] = (this.temp[i] - mean[4]) / std[4];
    }
    this.normalized = normalized;
    this.mean = mean;
    this.std = std;
  }

  /**
   * Nearest-neighbour classification over every record in the sheet.
   * Distances are inverse-weighted, so a very close record counts for more
   * than one at the edge of the neighbourhood.
   */
  predict(input: VitalsInput, k = 25): Prediction {
    this.ensureNormalized();
    const normalized = this.normalized!;
    const mean = this.mean!;
    const std = this.std!;
    const values = [input.hr, input.spo2, input.sys, input.dia, input.temp];
    const z = values.map((v, f) => (v - mean[f]) / std[f]);

    const bestDistance = new Float64Array(k).fill(Number.POSITIVE_INFINITY);
    const bestIndex = new Int32Array(k).fill(-1);
    let filled = 0;

    for (let i = 0; i < this.size; i += 1) {
      const base = i * 5;
      const d0 = z[0] - normalized[base];
      const d1 = z[1] - normalized[base + 1];
      const d2 = z[2] - normalized[base + 2];
      const d3 = z[3] - normalized[base + 3];
      const d4 = z[4] - normalized[base + 4];
      const distance = d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3 + d4 * d4;
      if (filled === k && distance >= bestDistance[k - 1]) continue;
      let slot = filled < k ? filled : k - 1;
      if (filled < k) filled += 1;
      while (slot > 0 && bestDistance[slot - 1] > distance) {
        bestDistance[slot] = bestDistance[slot - 1];
        bestIndex[slot] = bestIndex[slot - 1];
        slot -= 1;
      }
      bestDistance[slot] = distance;
      bestIndex[slot] = i;
    }

    const weights = DISEASE_CLASSES.map(() => 0);
    const neighbours: Neighbour[] = [];
    for (let i = 0; i < filled; i += 1) {
      const index = bestIndex[i];
      if (index < 0) continue;
      const weight = 1 / (bestDistance[i] + 0.05);
      weights[this.cls[index]] += weight;
      neighbours.push({ index, n: this.n[index], distance: Math.sqrt(bestDistance[i]), disease: this.classOf(index) });
    }
    const total = weights.reduce((a, b) => a + b, 0) || 1;
    const votes: PredictionVote[] = DISEASE_CLASSES.map((cls, i) => ({ cls, share: (weights[i] / total) * 100 })).sort((a, b) => b.share - a.share);

    return {
      disease: votes[0].cls,
      confidence: votes[0].share,
      votes,
      k: filled,
      neighbours: neighbours.slice(0, 6),
    };
  }

  stats(): DatasetStats {
    const size = this.size;
    const byClass = DISEASE_CLASSES.map((cls) => ({ cls, count: 0 }));
    const alertCounts: Record<AlertKey, number> = { hr: 0, spo2: 0, bp: 0, temp: 0 };
    const fallsByClass = DISEASE_CLASSES.map((cls) => ({ cls, count: 0 }));
    const sums = DISEASE_CLASSES.map(() => ({ hr: 0, spo2: 0, sys: 0, dia: 0, temp: 0, count: 0 }));
    const ranges: Record<FeatureKey, FeatureRange> = {
      hr: { min: Infinity, max: -Infinity, mean: 0 },
      spo2: { min: Infinity, max: -Infinity, mean: 0 },
      sys: { min: Infinity, max: -Infinity, mean: 0 },
      dia: { min: Infinity, max: -Infinity, mean: 0 },
      temp: { min: Infinity, max: -Infinity, mean: 0 },
    };
    const totals: Record<FeatureKey, number> = { hr: 0, spo2: 0, sys: 0, dia: 0, temp: 0 };
    const accuracyBuckets = new Map<number, number>();
    let falls = 0;
    let accuracySum = 0;
    let accuracyMin = Infinity;
    let accuracyMax = -Infinity;

    for (let i = 0; i < size; i += 1) {
      const c = this.cls[i];
      byClass[c].count += 1;
      const bits = this.alertBits[i];
      if (bits & 1) alertCounts.hr += 1;
      if (bits & 2) alertCounts.spo2 += 1;
      if (bits & 4) alertCounts.bp += 1;
      if (bits & 8) alertCounts.temp += 1;
      if (this.fall[i] === 1) {
        falls += 1;
        fallsByClass[c].count += 1;
      }
      const hr = this.hr[i];
      const spo2 = this.spo2[i];
      const sys = this.sys[i];
      const dia = this.dia[i];
      const temp = this.temp[i];
      sums[c].hr += hr;
      sums[c].spo2 += spo2;
      sums[c].sys += sys;
      sums[c].dia += dia;
      sums[c].temp += temp;
      sums[c].count += 1;
      totals.hr += hr;
      totals.spo2 += spo2;
      totals.sys += sys;
      totals.dia += dia;
      totals.temp += temp;
      if (hr < ranges.hr.min) ranges.hr.min = hr;
      if (hr > ranges.hr.max) ranges.hr.max = hr;
      if (spo2 < ranges.spo2.min) ranges.spo2.min = spo2;
      if (spo2 > ranges.spo2.max) ranges.spo2.max = spo2;
      if (sys < ranges.sys.min) ranges.sys.min = sys;
      if (sys > ranges.sys.max) ranges.sys.max = sys;
      if (dia < ranges.dia.min) ranges.dia.min = dia;
      if (dia > ranges.dia.max) ranges.dia.max = dia;
      if (temp < ranges.temp.min) ranges.temp.min = temp;
      if (temp > ranges.temp.max) ranges.temp.max = temp;
      const accuracy = this.accuracy[i];
      accuracySum += accuracy;
      if (accuracy < accuracyMin) accuracyMin = accuracy;
      if (accuracy > accuracyMax) accuracyMax = accuracy;
      const bucket = Math.min(100, Math.floor(accuracy / 5) * 5);
      accuracyBuckets.set(bucket, (accuracyBuckets.get(bucket) ?? 0) + 1);
    }

    (Object.keys(totals) as FeatureKey[]).forEach((key) => {
      ranges[key].mean = totals[key] / size;
    });

    const hrBins: { bin: string; lo: number; hi: number; counts: number[] }[] = [];
    const binWidth = 10;
    const lo = Math.floor(ranges.hr.min / binWidth) * binWidth;
    const hi = Math.ceil(ranges.hr.max / binWidth) * binWidth;
    for (let start = lo; start < hi; start += binWidth) {
      hrBins.push({ bin: `${start}-${start + binWidth - 1}`, lo: start, hi: start + binWidth, counts: DISEASE_CLASSES.map(() => 0) });
    }
    for (let i = 0; i < size; i += 1) {
      const bin = hrBins.find((b) => this.hr[i] >= b.lo && this.hr[i] < b.hi);
      if (bin) bin.counts[this.cls[i]] += 1;
    }

    return {
      total: size,
      byClass,
      falls,
      alerts: (Object.keys(alertCounts) as AlertKey[]).map((key) => ({ key, count: alertCounts[key] })),
      accuracy: {
        mean: accuracySum / size,
        min: accuracyMin,
        max: accuracyMax,
        buckets: [...accuracyBuckets.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([start, count]) => ({ bin: `${start}-${Math.min(100, start + 4)}%`, count })),
      },
      ranges,
      meansByClass: DISEASE_CLASSES.map((cls, i) => ({
        cls,
        count: sums[i].count,
        values: {
          hr: sums[i].hr / (sums[i].count || 1),
          spo2: sums[i].spo2 / (sums[i].count || 1),
          sys: sums[i].sys / (sums[i].count || 1),
          dia: sums[i].dia / (sums[i].count || 1),
          temp: sums[i].temp / (sums[i].count || 1),
        },
      })),
      hrHistogram: hrBins,
      fallsByClass,
    };
  }
}

let cached: Promise<Dataset> | null = null;

/** Loads the sheet once and keeps it for the rest of the session. */
export function loadDataset(): Promise<Dataset> {
  if (!cached) {
    cached = fetch(DATASET_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`The dataset could not be loaded (HTTP ${response.status}).`);
        return response.text();
      })
      .then((text) => Dataset.parse(text))
      .catch((error: unknown) => {
        cached = null;
        throw error;
      });
  }
  return cached;
}

export type Severity = "normal" | "warning" | "critical";

export interface BandFinding {
  key: FeatureKey | "fall";
  label: string;
  value: string;
  severity: Severity;
  note: string;
}

const spanOf = (band: { min: number; max: number }) => Math.max(1, band.max - band.min);

function severityFor(value: number, band: { min: number; max: number }): Severity {
  if (value < band.min) {
    const gap = band.min - value;
    return gap > spanOf(band) * 0.2 ? "critical" : "warning";
  }
  if (value > band.max) {
    const gap = value - band.max;
    return gap > spanOf(band) * 0.2 ? "critical" : "warning";
  }
  return "normal";
}

/** Compares a reading against the reference bands the dataset's alerts use. */
export function assessVitals(v: VitalsInput & { fall?: boolean }): BandFinding[] {
  const band = (key: FeatureKey, label: string, unit: string, digits: number): BandFinding => {
    const range = REFERENCE_BANDS[key];
    const severity = severityFor(v[key], range);
    return {
      key,
      label,
      value: `${v[key].toFixed(digits)}${unit}`,
      severity,
      note:
        severity === "normal"
          ? `Within ${range.min} to ${range.max}`
          : `Outside ${range.min} to ${range.max}`,
    };
  };
  const findings: BandFinding[] = [
    band("hr", "Heart Rate", " bpm", 0),
    band("spo2", "SpO2", " %", 1),
    band("sys", "Systolic BP", " mmHg", 0),
    band("dia", "Diastolic BP", " mmHg", 0),
    band("temp", "Body Temperature", " °C", 1),
  ];
  if (v.fall !== undefined) {
    findings.push({
      key: "fall",
      label: "Fall Event",
      value: v.fall ? "Detected" : "None",
      severity: v.fall ? "critical" : "normal",
      note: v.fall ? "A fall was recorded with this reading" : "No fall recorded",
    });
  }
  return findings;
}

export function overallSeverity(findings: BandFinding[]): Severity {
  if (findings.some((f) => f.severity === "critical")) return "critical";
  if (findings.some((f) => f.severity === "warning")) return "warning";
  return "normal";
}
