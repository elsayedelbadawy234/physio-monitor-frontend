import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ApiError, patients as patientsApi, readings as readingsApi, sessions as sessionsApi } from "../api/client";
import type { ApiPatient, ApiReading, ApiSession, PatientInput } from "../api/client";
import type { AppNotification, ClinicalRecord, Patient } from "../data/clinical";

export type MonitorStatus = "idle" | "live" | "waiting" | "paused";

export type PatientDraft = {
  name: string;
  dateOfBirth: string | null;
  sex: "Female" | "Male" | null;
  condition: string;
};

export interface SessionDraft {
  exercise: string;
  reps: number | null;
  painScore: number | null;
  notes: string;
}

interface ClinicalContextValue {
  patients: Patient[];
  patient: Patient | null;
  patientId: string | null;
  setPatientId: (id: string | null) => void;
  addPatient: (draft: PatientDraft) => Promise<Patient>;
  updatePatient: (id: string, draft: PatientDraft) => Promise<void>;
  deletePatient: (id: string) => Promise<void>;
  records: ClinicalRecord[];
  readings: ApiReading[];
  sessions: ApiSession[];
  readingsFor: (patientId: string) => ApiReading[];
  addSession: (draft: SessionDraft) => Promise<void>;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  monitorStatus: MonitorStatus;
  setMonitorStatus: (status: MonitorStatus) => void;
  notifications: AppNotification[];
  unreadCount: number;
  markAllRead: () => void;
  pushNotification: (n: Omit<AppNotification, "id">) => void;
}

const ClinicalContext = createContext<ClinicalContextValue | null>(null);

const SELECTED_KEY = "physio.selectedPatient.v1";

/* ------------------------------------------------------------- mapping */

function ageFromDate(iso: string | null): number | null {
  if (!iso) return null;
  const born = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(born.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const beforeBirthday = now.getMonth() < born.getMonth() || (now.getMonth() === born.getMonth() && now.getDate() < born.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

function toPatient(row: ApiPatient): Patient {
  return {
    id: row.id,
    name: row.full_name,
    dateOfBirth: row.date_of_birth,
    age: ageFromDate(row.date_of_birth),
    sex: row.sex === "female" ? "Female" : row.sex === "male" ? "Male" : null,
    condition: row.primary_condition ?? "",
    createdAt: row.created_at,
  };
}

function readingToRecord(row: ApiReading, patientName: string): ClinicalRecord {
  return {
    id: row.id,
    kind: "reading",
    readingId: row.id,
    sessionId: null,
    timestamp: row.recorded_at,
    patientId: row.patient_id,
    patientName,
    hr: row.heart_rate,
    spo2: row.spo2,
    sys: row.systolic_bp,
    dia: row.diastolic_bp,
    temp: row.temperature_c,
    flags: row.quality_flags ?? [],
    source: row.source === "device" ? "Device" : "Manual entry",
    isSynthetic: row.is_synthetic,
    reps: null,
    targetReps: null,
    pain: null,
    angle: null,
    exercise: row.source === "device" ? "Device reading" : "Manual reading",
    notes: "",
  };
}

function sessionToRecord(row: ApiSession, patientName: string): ClinicalRecord {
  return {
    id: row.id,
    kind: "session",
    readingId: null,
    sessionId: row.id,
    timestamp: row.started_at,
    patientId: row.patient_id,
    patientName,
    hr: null,
    spo2: null,
    sys: null,
    dia: null,
    temp: null,
    flags: [],
    source: "Rehabilitation session",
    isSynthetic: false,
    reps: row.reps,
    targetReps: null,
    pain: row.pain_score,
    angle: null,
    exercise: row.exercise ?? "",
    notes: row.notes ?? "",
  };
}

/* ------------------------------------------------------------- provider */

/** Patients, readings and sessions come from the API; nothing is kept in this browser. */
export function ClinicalProvider({ children }: { children: ReactNode }) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [readings, setReadings] = useState<ApiReading[]>([]);
  const [sessions, setSessions] = useState<ApiSession[]>([]);
  const [patientId, setPatientIdState] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(SELECTED_KEY);
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [monitorStatus, setMonitorStatus] = useState<MonitorStatus>("idle");
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const setPatientId = useCallback((id: string | null) => {
    setPatientIdState(id);
    try {
      if (id) window.localStorage.setItem(SELECTED_KEY, id);
      else window.localStorage.removeItem(SELECTED_KEY);
    } catch {
      /* storage blocked: the choice just will not persist */
    }
  }, []);

  const loadRecords = useCallback(async (rows: ApiPatient[]) => {
    const bundles = await Promise.all(
      rows.map(async (row) => {
        const [readingsPage, sessionsPage] = await Promise.all([
          readingsApi.list(row.id, 100).catch(() => ({ items: [] as ApiReading[], count: 0 })),
          sessionsApi.list(row.id).catch(() => ({ items: [] as ApiSession[], count: 0 })),
        ]);
        return { row, readings: readingsPage.items, sessions: sessionsPage.items };
      }),
    );
    const allReadings: ApiReading[] = [];
    const allSessions: ApiSession[] = [];
    bundles.forEach((bundle) => {
      allReadings.push(...bundle.readings);
      allSessions.push(...bundle.sessions);
    });
    setReadings(allReadings);
    setSessions(allSessions);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const page = await patientsApi.list();
      const rows = page.items;
      setPatients(rows.map(toPatient));
      await loadRecords(rows);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load patients from the API.");
    }
  }, [loadRecords]);

  useEffect(() => {
    let cancelled = false;
    refresh().finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const patient = patients.find((p) => p.id === patientId) ?? null;

  // Keep the selection valid when the list changes.
  useEffect(() => {
    if (patientId && !loading && patients.length > 0 && !patients.some((p) => p.id === patientId)) {
      setPatientId(patients[0].id);
    }
  }, [patientId, patients, loading, setPatientId]);

  const addPatient = useCallback(
    async (draft: PatientDraft) => {
      const input: PatientInput = {
        full_name: draft.name.trim(),
        date_of_birth: draft.dateOfBirth,
        sex: draft.sex === "Female" ? "female" : draft.sex === "Male" ? "male" : null,
        primary_condition: draft.condition.trim() || null,
      };
      const created = await patientsApi.create(input);
      await refresh();
      const mapped = toPatient(created);
      setPatientId(mapped.id);
      return mapped;
    },
    [refresh, setPatientId],
  );

  const updatePatient = useCallback(
    async (id: string, draft: PatientDraft) => {
      await patientsApi.update(id, {
        full_name: draft.name.trim(),
        date_of_birth: draft.dateOfBirth,
        sex: draft.sex === "Female" ? "female" : draft.sex === "Male" ? "male" : null,
        primary_condition: draft.condition.trim() || null,
      });
      await refresh();
    },
    [refresh],
  );

  const deletePatient = useCallback(
    async (id: string) => {
      await patientsApi.archive(id);
      if (patientId === id) setPatientId(null);
      await refresh();
    },
    [patientId, refresh, setPatientId],
  );

  const addSession = useCallback(
    async (draft: SessionDraft) => {
      if (!patientId) throw new ApiError(0, "no_patient", "Select a patient before saving a session.");
      const started = new Date().toISOString();
      const created = await sessionsApi.create({ patient_id: patientId, exercise: draft.exercise, started_at: started, notes: draft.notes || null });
      await sessionsApi.update(created.id, {
        ended_at: new Date().toISOString(),
        reps: draft.reps,
        pain_score: draft.painScore,
        notes: draft.notes || null,
      });
      await refresh();
    },
    [patientId, refresh],
  );

  const records = useMemo(() => {
    const names = new Map(patients.map((p) => [p.id, p.name]));
    const rows = [
      ...readings.map((row) => readingToRecord(row, names.get(row.patient_id) ?? row.patient_id)),
      ...sessions.map((row) => sessionToRecord(row, names.get(row.patient_id) ?? row.patient_id)),
    ];
    return rows.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [patients, readings, sessions]);

  const readingsFor = useCallback((id: string) => readings.filter((row) => row.patient_id === id), [readings]);

  const markAllRead = useCallback(() => setUnreadCount(0), []);

  const pushNotification = useCallback((n: Omit<AppNotification, "id">) => {
    setNotifications((current) => [{ ...n, id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` }, ...current].slice(0, 12));
    setUnreadCount((count) => count + 1);
  }, []);

  const value = useMemo<ClinicalContextValue>(
    () => ({
      patients,
      patient,
      patientId: patient?.id ?? null,
      setPatientId,
      addPatient,
      updatePatient,
      deletePatient,
      records,
      readings,
      sessions,
      readingsFor,
      addSession,
      loading,
      error,
      refresh,
      monitorStatus,
      setMonitorStatus,
      notifications,
      unreadCount,
      markAllRead,
      pushNotification,
    }),
    [
      patients,
      patient,
      setPatientId,
      addPatient,
      updatePatient,
      deletePatient,
      records,
      readings,
      sessions,
      readingsFor,
      addSession,
      loading,
      error,
      refresh,
      monitorStatus,
      notifications,
      unreadCount,
      markAllRead,
      pushNotification,
    ],
  );

  return <ClinicalContext.Provider value={value}>{children}</ClinicalContext.Provider>;
}

export function useClinical(): ClinicalContextValue {
  const ctx = useContext(ClinicalContext);
  if (!ctx) throw new Error("useClinical must be used inside <ClinicalProvider>");
  return ctx;
}
