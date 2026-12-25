/**
 * Thin client for the Physio Monitor AI API (FastAPI, `/api/v1`).
 *
 * Everything the clinical pages show comes from here: accounts, patients,
 * readings, sessions and report snapshots. The browser keeps only the token.
 *
 * Set VITE_API_URL at build time (see .env.example). The default points at the
 * local backend from the repo README.
 */

export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") ?? "http://127.0.0.1:4000/api/v1";

const TOKEN_KEY = "physio.token.v1";

/* ------------------------------------------------------------------ types */

export type Role = "admin" | "physio" | "patient";

export interface ApiUser {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  is_active?: boolean;
  created_at?: string;
}

export interface ApiPatient {
  id: string;
  user_id: string | null;
  full_name: string;
  date_of_birth: string | null;
  sex: "male" | "female" | "other" | null;
  height_cm: number | null;
  weight_kg: number | null;
  primary_condition: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface ApiTriageFlag {
  code: string;
  severity: "normal" | "warn" | "critical";
  value?: number | string | null;
  unit?: string | null;
  message: string;
}

export interface ApiTriage {
  flags: ApiTriageFlag[];
  not_measured: string[];
  basis: string;
}

export interface ApiNotMeasuredNote {
  field: string;
  note: string;
}

export interface ApiReading {
  id: string;
  patient_id: string;
  device_id: string | null;
  source: "device" | "manual" | string;
  client_ref?: string | null;
  recorded_at: string;
  received_at: string;
  heart_rate: number | null;
  spo2: number | null;
  systolic_bp: number | null;
  diastolic_bp: number | null;
  temperature_c: number | null;
  temperature_source: string | null;
  sensor_accuracy_pct: number | null;
  fall_detected: boolean | null;
  finger_detected: boolean | null;
  quality_flags: string[];
  is_synthetic: boolean;
  /** Values a clinician added to this reading from a cuff or a thermometer. */
  completion?: ApiReadingCompletion | null;
  /** Which of this reading's values were entered by hand rather than measured. */
  values_completed_by_hand?: string[];
  triage: ApiTriage;
  not_measured_notes: ApiNotMeasuredNote[];
}

export interface ApiReadingCompletion {
  systolic_bp: number | null;
  diastolic_bp: number | null;
  temperature_c: number | null;
  temperature_source: string | null;
  notes: string | null;
  entered_at: string;
}

export interface ApiAgentStep {
  id: string;
  position: number;
  tool: string;
  title: string;
  detail: string;
  status: "ok" | "skipped" | "error";
  data: Record<string, unknown>;
}

export interface ApiAgentProposal {
  id: string;
  run_id: string;
  patient_id: string;
  kind: "follow_up" | "session_plan" | "report_draft" | "complete_reading";
  title: string;
  body: string;
  payload: Record<string, unknown>;
  status: "pending" | "approved" | "dismissed";
  report_id: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface ApiAgentFinding {
  code: string;
  severity: "info" | "attention" | "urgent";
  title: string;
  detail: string;
  evidence?: Record<string, unknown>;
}

export interface ApiAgentRun {
  id: string;
  patient_id: string;
  session_id: string | null;
  trigger: "manual" | "session_close" | "reading_completed" | "scheduled";
  trigger_label: string;
  status: "running" | "completed" | "failed";
  alert_level: "info" | "attention" | "urgent" | null;
  summary: string | null;
  findings: ApiAgentFinding[];
  metrics: {
    readings_reviewed?: number;
    sessions_reviewed?: number;
    model?: { available?: boolean; label?: string | null; confidence?: number | null; reason?: string | null };
    model_disclaimer?: string;
    [key: string]: unknown;
  };
  error?: string | null;
  created_at: string;
  finished_at: string | null;
  steps?: ApiAgentStep[];
  proposals?: ApiAgentProposal[];
}

export interface ApiModelMatch {
  neighbours: number;
  label_share: number;
  neighbour_counts: Record<string, number>;
  nearest_distance?: number;
  mean_distance?: number;
}

export interface ApiModelMeasured {
  holdout_accuracy: number;
  balanced_accuracy?: number;
  cross_validation_accuracy: number;
  cross_validation_std?: number;
  majority_class_baseline_accuracy: number;
  holdout_rows?: number;
  rows_in_index?: number;
  source_rows?: number;
  source: string;
}

export interface ApiModelStatus {
  available: boolean;
  reason?: string;
  missing_features?: string[];
  message?: string;
  disclaimer?: string;
  name?: string;
  version?: string;
  method?: string;
  label?: string;
  label_meaning?: string;
  confidence?: number;
  probabilities?: Record<string, number>;
  match?: ApiModelMatch;
  measured?: ApiModelMeasured;
  not_a_diagnosis?: boolean;
}

export interface ApiPrediction {
  reading_id: string;
  triage: ApiTriage;
  model: ApiModelStatus;
  prediction_id: string | null;
}

export interface ApiSession {
  id: string;
  patient_id: string;
  therapist_id: string | null;
  started_at: string;
  ended_at: string | null;
  exercise: string | null;
  reps: number | null;
  pain_score: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiModelAppendixItem {
  reading_id: string;
  recorded_at: string;
  scored: boolean;
  label: string | null;
  confidence: number | null;
  reason: string | null;
  missing_features: string[];
}

export interface ApiModelAppendix {
  included: boolean;
  scored_readings: number;
  readings: number;
  note: string;
  label_meaning: string;
  items: ApiModelAppendixItem[];
}

export interface ApiReportSummary {
  report_version: number;
  patient: { id: string; full_name: string };
  period: { start: string; end: string; basis?: string };
  session?: { exercise: string | null; reps: number | null; pain_score: number | null; notes: string | null } | null;
  readings: {
    count: number;
    measurement_coverage: Record<string, number>;
    summary_stats: Record<string, { count: number; min: number; max: number; mean: number }>;
    series: ApiReading[];
  };
  triage_summary: { flag_counts: Record<string, number>; basis: string };
  data_integrity: { not_measured: string[]; notes: string[]; synthetic_data_present: boolean };
  clinician_notes: string | null;
  model_output_included: boolean;
  model_appendix?: ApiModelAppendix | null;
  disclaimer: string;
}

export interface ApiReport {
  id: string;
  patient_id: string;
  session_id: string | null;
  generated_at: string;
  period_start: string;
  period_end: string;
  format?: string;
  summary: ApiReportSummary;
}

export interface ListResponse<T> {
  items: T[];
  count: number;
  total?: number;
  limit?: number;
  offset?: number;
}

export interface DeviceIngestResult {
  reading_id: string;
  duplicate: boolean;
  accepted: Record<string, number>;
  ignored: string[];
  not_measured: string[];
  triage: ApiTriage;
}

/* ----------------------------------------------------------------- errors */

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/* ------------------------------------------------------------------ token */

export function readToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY) ?? window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveToken(token: string, remember: boolean): void {
  try {
    if (remember) {
      window.localStorage.setItem(TOKEN_KEY, token);
      window.sessionStorage.removeItem(TOKEN_KEY);
    } else {
      window.sessionStorage.setItem(TOKEN_KEY, token);
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    /* storage blocked: the in-memory session still works for this tab */
  }
}

export function clearToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* no-op */
  }
}

/* ------------------------------------------------------------------ fetch */

async function request<T>(path: string, init: RequestInit & { auth?: boolean } = {}): Promise<T> {
  const { auth = true, headers, ...rest } = init;
  const finalHeaders: Record<string, string> = { accept: "application/json", ...(headers as Record<string, string> | undefined) };
  if (rest.body !== undefined) finalHeaders["content-type"] = "application/json";
  if (auth) {
    const token = readToken();
    if (token) finalHeaders.authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...rest, headers: finalHeaders });
  } catch {
    throw new ApiError(0, "network_error", `Cannot reach the API at ${API_BASE}. Check that the backend is running and that VITE_API_URL points at it.`);
  }

  const text = await response.text();
  const payload: unknown = text ? safeJson(text) : null;

  if (!response.ok) {
    const envelope = payload as { error?: { code?: string; message?: string; details?: unknown } } | null;
    throw new ApiError(
      response.status,
      envelope?.error?.code ?? `http_${response.status}`,
      envelope?.error?.message ?? `Request failed with status ${response.status}`,
      envelope?.error?.details,
    );
  }
  return payload as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const enc = encodeURIComponent;

/* ------------------------------------------------------------------- auth */

export const auth = {
  login: (email: string, password: string) =>
    request<{ token: string; expires_in: string; user: ApiUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
      auth: false,
    }),
  register: (full_name: string, email: string, password: string) =>
    request<{ token: string; expires_in: string; user: ApiUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ full_name, email, password }),
      auth: false,
    }),
  me: () => request<ApiUser>("/auth/me"),
  changePassword: (current_password: string, new_password: string) =>
    request<{ status: string }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current_password, new_password }),
    }),
};

/* --------------------------------------------------------------- patients */

export interface PatientInput {
  full_name: string;
  date_of_birth?: string | null;
  sex?: "male" | "female" | "other" | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  primary_condition?: string | null;
  notes?: string | null;
}

export const patients = {
  list: (q?: string) => request<ListResponse<ApiPatient>>(`/patients${q ? `?q=${enc(q)}` : ""}`),
  get: (id: string) => request<ApiPatient>(`/patients/${enc(id)}`),
  create: (body: PatientInput) => request<ApiPatient>("/patients", { method: "POST", body: JSON.stringify(body) }),
  update: (id: string, body: Partial<PatientInput>) =>
    request<ApiPatient>(`/patients/${enc(id)}`, { method: "PATCH", body: JSON.stringify(body) }),
  archive: (id: string) => request<{ status?: string }>(`/patients/${enc(id)}`, { method: "DELETE" }),
};

/* --------------------------------------------------------------- readings */

export interface ManualReadingInput {
  recorded_at?: string;
  heart_rate?: number | null;
  spo2?: number | null;
  systolic_bp?: number | null;
  diastolic_bp?: number | null;
  temperature_c?: number | null;
  temperature_source?: "external_thermometer" | "device_sensor_die" | null;
  sensor_accuracy_pct?: number | null;
  fall_detected?: boolean | null;
  notes?: string | null;
  is_synthetic?: boolean;
}

export interface ReadingCompletionInput {
  systolic_bp: number;
  diastolic_bp: number;
  temperature_c?: number | null;
  temperature_source?: "external_thermometer" | "device_sensor_die" | null;
  notes?: string | null;
}

export interface PredictInput {
  heart_rate?: number | null;
  spo2?: number | null;
  systolic_bp?: number | null;
  diastolic_bp?: number | null;
  temperature_c?: number | null;
  temperature_source?: "external_thermometer" | "device_sensor_die" | null;
  fall_detected?: boolean | null;
  sensor_accuracy_pct?: number | null;
}

export const readings = {
  list: (patientId: string, limit = 100) =>
    request<ListResponse<ApiReading>>(`/patients/${enc(patientId)}/readings?limit=${limit}`),
  latest: (patientId: string) =>
    request<{ reading: ApiReading | null }>(`/patients/${enc(patientId)}/readings/latest`),
  get: (readingId: string) => request<ApiReading>(`/readings/${enc(readingId)}`),
  createManual: (patientId: string, body: ManualReadingInput) =>
    request<ApiReading>(`/patients/${enc(patientId)}/readings`, { method: "POST", body: JSON.stringify(body) }),
  complete: (readingId: string, body: ReadingCompletionInput) =>
    request<{ reading: ApiReading; agent_run: ApiAgentRun }>(`/readings/${enc(readingId)}/completion`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  predict: (readingId: string) =>
    request<ApiPrediction>(`/readings/${enc(readingId)}/predict`, { method: "POST", body: JSON.stringify({}) }),
};

/** Stateless model call: values in, triage + model out, nothing stored. */
export const predictions = {
  estimate: (body: PredictInput) =>
    request<{ triage: ApiTriage; model: ApiModelStatus }>("/predict", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};

/* --------------------------------------------------------------- sessions */

export interface SessionInput {
  patient_id: string;
  exercise?: string | null;
  started_at?: string;
  notes?: string | null;
}

export interface SessionUpdate {
  ended_at?: string;
  exercise?: string | null;
  reps?: number | null;
  pain_score?: number | null;
  notes?: string | null;
}

export const sessions = {
  list: (patientId: string) => request<ListResponse<ApiSession>>(`/patients/${enc(patientId)}/sessions`),
  get: (id: string) => request<ApiSession>(`/sessions/${enc(id)}`),
  create: (body: SessionInput) => request<ApiSession>("/sessions", { method: "POST", body: JSON.stringify(body) }),
  update: (id: string, body: SessionUpdate) =>
    request<ApiSession>(`/sessions/${enc(id)}`, { method: "PATCH", body: JSON.stringify(body) }),
};

/* ---------------------------------------------------------------- reports */

export const reports = {
  forSession: (sessionId: string) =>
    request<ApiReport>(`/sessions/${enc(sessionId)}/report`, { method: "POST", body: JSON.stringify({}) }),
  create: (body: {
    patient_id: string;
    session_id?: string;
    period_start?: string;
    period_end?: string;
    notes?: string | null;
    include_model_output?: boolean;
  }) =>
    request<ApiReport>("/reports", { method: "POST", body: JSON.stringify(body) }),
  get: (id: string) => request<ApiReport>(`/reports/${enc(id)}`),
  list: (patientId: string) => request<ListResponse<Omit<ApiReport, "summary">>>(`/patients/${enc(patientId)}/reports`),
};

/* ------------------------------------------------------------- rehab agent */

export const agent = {
  run: (patientId: string, body: { session_id?: string } = {}) =>
    request<ApiAgentRun>(`/patients/${enc(patientId)}/agent/runs`, { method: "POST", body: JSON.stringify(body) }),
  runs: (patientId: string, limit = 20) =>
    request<ListResponse<ApiAgentRun>>(`/patients/${enc(patientId)}/agent/runs?limit=${limit}`),
  get: (runId: string) => request<ApiAgentRun>(`/agent/runs/${enc(runId)}`),
  approve: (proposalId: string) =>
    request<ApiAgentProposal>(`/agent/proposals/${enc(proposalId)}/approve`, { method: "POST", body: JSON.stringify({}) }),
  dismiss: (proposalId: string) =>
    request<ApiAgentProposal>(`/agent/proposals/${enc(proposalId)}/dismiss`, { method: "POST", body: JSON.stringify({}) }),
};

/* ------------------------------------------------------- device ingestion */

export const device = {
  post: (deviceKey: string, body: Record<string, unknown>) =>
    request<DeviceIngestResult>("/device/readings", {
      method: "POST",
      auth: false,
      headers: { "x-device-key": deviceKey },
      body: JSON.stringify(body),
    }),
  me: (deviceKey: string, deviceId: string) =>
    request<Record<string, unknown>>(`/device/me?device_id=${enc(deviceId)}`, {
      auth: false,
      headers: { "x-device-key": deviceKey },
    }),
};

export const health = () =>
  request<{ status: string; database: string; ml_service: string; version: string }>("/health", { auth: false });
