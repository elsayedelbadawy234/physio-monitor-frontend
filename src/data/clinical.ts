export type Severity = "normal" | "warning" | "critical";

export interface Patient {
  id: string;
  name: string;
  dateOfBirth: string | null;
  /** Derived from date_of_birth on the server record; null when it is not stored. */
  age: number | null;
  sex: "Female" | "Male" | null;
  condition: string;
  createdAt: string;
}

/**
 * One row of the patient record table: either a stored reading (device or
 * manual) or a rehabilitation session. Both are server records; the page does
 * not create or delete them locally.
 */
export interface ClinicalRecord {
  id: string;
  kind: "reading" | "session";
  readingId: string | null;
  sessionId: string | null;
  timestamp: string;
  patientId: string;
  patientName: string;
  hr: number | null;
  spo2: number | null;
  sys: number | null;
  dia: number | null;
  temp: number | null;
  /** quality_flags from the API: what was not measured, or how it was entered. */
  flags: string[];
  source: string;
  isSynthetic: boolean;
  reps: number | null;
  targetReps: number | null;
  pain: number | null;
  angle: number | null;
  exercise: string;
  notes: string;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  tone: Severity;
}

/* ---------------- Exercises ---------------- */

export type ExerciseId = "elbow" | "shoulder-abd" | "shoulder-flex" | "knee" | "squat" | "posture";

export interface Exercise {
  id: ExerciseId;
  name: string;
  region: "Shoulder" | "Elbow" | "Knee" | "Full body" | "Neck";
  joint: string;
}

export const EXERCISES: Exercise[] = [
  { id: "elbow", name: "Elbow Flexion (Bicep Curl)", region: "Elbow", joint: "Elbow" },
  { id: "shoulder-abd", name: "Shoulder Abduction (Lateral Raise)", region: "Shoulder", joint: "Shoulder" },
  { id: "shoulder-flex", name: "Shoulder Forward Flexion", region: "Shoulder", joint: "Shoulder" },
  { id: "knee", name: "Knee Extension (Seated Quad)", region: "Knee", joint: "Knee" },
  { id: "squat", name: "Squat / Sit-to-Stand", region: "Full body", joint: "Knee" },
  { id: "posture", name: "Posture & Cervical Symmetry Check", region: "Neck", joint: "Cervical" },
];

export const getExercise = (id: ExerciseId): Exercise => EXERCISES.find((e) => e.id === id) ?? EXERCISES[1];

/** Human label for a quality flag or not-measured field returned by the API. */
export const FLAG_LABEL: Record<string, string> = {
  blood_pressure_not_measured: "Blood pressure not measured",
  temperature_not_measured: "Temperature not measured",
  sensor_accuracy_missing: "Sensor accuracy not reported",
  manual_entry: "Entered by hand",
  synthetic_data: "Synthetic data",
  no_finger_detected: "No finger detected",
  fall_reported: "Fall reported",
  values_completed_by_hand: "Completed by hand",
};
