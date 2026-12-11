import type { ApiReport, ApiReportSummary } from "../api/client";
import { formatTimestamp } from "./format";

/**
 * Renders a report snapshot returned by `POST /reports` (or
 * `POST /sessions/{id}/report`) with jsPDF.
 *
 * The snapshot is the record: the PDF only lays it out. It carries no model
 * output, and every section that could be mistaken for a diagnosis says what it
 * is. Numbers are printed exactly as the API returned them; "not measured" is
 * printed as such instead of a dash or a default.
 */

const M = 44;

function pct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function stat(stats: Record<string, { count: number; min: number; max: number; mean: number }> | undefined, key: string): string {
  const entry = stats?.[key];
  if (!entry) return "not measured";
  return `${entry.min} – ${entry.max} (mean ${entry.mean})`;
}

/**
 * A patient profile value, printed as recorded. A value that is absent prints
 * "not recorded"; nothing is defaulted, imputed or replaced with a dash.
 */
function recorded(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "not recorded";
  const text = String(value).trim();
  return text === "" ? "not recorded" : text;
}

function measurement(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "not recorded";
  return `${value} ${unit}`;
}

function ageInYears(dateOfBirth: string | null | undefined): number | null {
  if (!dateOfBirth) return null;
  const born = new Date(`${dateOfBirth}T00:00:00Z`);
  if (Number.isNaN(born.getTime())) return null;
  const today = new Date();
  let years = today.getUTCFullYear() - born.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < born.getUTCMonth() ||
    (today.getUTCMonth() === born.getUTCMonth() && today.getUTCDate() < born.getUTCDate());
  if (beforeBirthday) years -= 1;
  return years >= 0 ? years : null;
}

function bmiValue(heightCm: number | null | undefined, weightKg: number | null | undefined): number | null {
  if (heightCm === null || heightCm === undefined || weightKg === null || weightKg === undefined) return null;
  if (!Number.isFinite(heightCm) || !Number.isFinite(weightKg) || heightCm <= 0 || weightKg <= 0) return null;
  const value = weightKg / Math.pow(heightCm / 100, 2);
  return Number.isFinite(value) ? value : null;
}

export async function generateReportFromSnapshot(report: ApiReport): Promise<string> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const summary: ApiReportSummary = report.summary;
  let y = 0;

  const footer = (page: number) => {
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text("Physio Monitor AI · Patient report", M, H - 26);
    doc.text(`Report ${report.id.slice(0, 8)} · page ${page}`, W - M, H - 26, { align: "right" });
  };

  doc.setFillColor(5, 13, 28);
  doc.rect(0, 0, W, 86, "F");
  doc.setTextColor(244, 248, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("Physio Monitor AI", M, 40);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(0, 217, 255);
  doc.text("Patient report · measured values and threshold rules only", M, 60);
  y = 108;

  const section = (title: string) => {
    if (y > H - 130) {
      footer(doc.getNumberOfPages());
      doc.addPage();
      y = M;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(8, 26, 53);
    doc.text(title, M, y);
    doc.setDrawColor(0, 170, 210);
    doc.setLineWidth(1);
    doc.line(M, y + 5, W - M, y + 5);
    y += 24;
  };

  const rows = (items: Array<[string, string]>) => {
    doc.setFontSize(10);
    items.forEach(([key, value]) => {
      if (y > H - 60) {
        footer(doc.getNumberOfPages());
        doc.addPage();
        y = M;
      }
      doc.setFont("helvetica", "bold");
      doc.setTextColor(70);
      doc.text(key, M, y);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(20);
      const lines = doc.splitTextToSize(value, W - M * 2 - 150) as string[];
      doc.text(lines, M + 150, y);
      y += Math.max(1, lines.length) * 14 + 2;
    });
    y += 8;
  };

  const paragraph = (text: string) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(60);
    const lines = doc.splitTextToSize(text, W - M * 2) as string[];
    lines.forEach((line) => {
      if (y > H - 50) {
        footer(doc.getNumberOfPages());
        doc.addPage();
        y = M;
      }
      doc.text(line, M, y);
      y += 12;
    });
    y += 6;
  };

  section("Patient");
  rows([
    ["Patient", summary.patient.full_name],
    ["Patient ID", summary.patient.id],
    ["Report ID", report.id],
    ["Generated", formatTimestamp(report.generated_at)],
  ]);

  section("Patient profile");
  const profile = summary.patient;
  const age = ageInYears(profile.date_of_birth);
  const bmi = bmiValue(profile.height_cm, profile.weight_kg);
  rows([
    ["Age", age === null ? "not recorded" : `${age} years`],
    ["Sex", recorded(profile.sex)],
    ["Height", measurement(profile.height_cm, "cm")],
    ["Weight", measurement(profile.weight_kg, "kg")],
    ["BMI", bmi === null ? "not recorded" : bmi.toFixed(1)],
    ["Primary condition", recorded(profile.primary_condition)],
    ["Notes", recorded(profile.notes)],
  ]);

  section("Period");
  rows([
    ["From", formatTimestamp(report.period_start)],
    ["To", formatTimestamp(report.period_end)],
    ["Window", summary.period.basis ?? "explicit period"],
    ["Readings in period", String(summary.readings.count)],
  ]);

  if (summary.session) {
    section("Rehabilitation session");
    rows([
      ["Exercise", summary.session.exercise ?? "not recorded"],
      ["Repetitions", summary.session.reps === null ? "not recorded" : String(summary.session.reps)],
      ["Pain score", summary.session.pain_score === null ? "not recorded" : `${summary.session.pain_score} / 10`],
      ["Session notes", summary.session.notes || "none"],
    ]);
  }

  section("Measured values");
  const stats = summary.readings.summary_stats;
  rows([
    ["Heart rate", stat(stats, "heart_rate")],
    ["SpO2", stat(stats, "spo2")],
    ["Blood pressure", stat(stats, "systolic_bp")],
    ["Temperature", stat(stats, "temperature_c")],
  ]);

  section("What was measured");
  const coverage = summary.readings.measurement_coverage;
  rows([
    ["Heart rate", pct(coverage.heart_rate ?? 0)],
    ["SpO2", pct(coverage.spo2 ?? 0)],
    ["Blood pressure", pct(coverage.blood_pressure ?? 0)],
    ["Temperature", pct(coverage.temperature ?? 0)],
  ]);
  paragraph(
    "Coverage is the share of readings in this period that carried each measurement. The ESP32 + MAX30102 measures heart rate and SpO2 only, so blood pressure and temperature stay at 0% unless a clinician entered them by hand.",
  );

  section("Threshold flags");
  const flagCounts = Object.entries(summary.triage_summary.flag_counts ?? {});
  if (flagCounts.length === 0) {
    paragraph("No threshold flag was raised in this period.");
  } else {
    rows(flagCounts.map(([code, count]) => [code.replace(/_/g, " "), String(count)]));
  }
  paragraph(summary.triage_summary.basis);

  section("Data integrity");
  rows([
    ["Not measured", summary.data_integrity.not_measured.length ? summary.data_integrity.not_measured.join(", ") : "none"],
    ["Synthetic data present", summary.data_integrity.synthetic_data_present ? "yes" : "no"],
    ["Model output included", summary.model_output_included ? "yes" : "no"],
  ]);
  summary.data_integrity.notes.forEach((note) => paragraph(note));

  if (summary.clinician_notes) {
    section("Clinician notes");
    paragraph(summary.clinician_notes);
  }

  section("Disclaimer");
  paragraph(summary.disclaimer);

  footer(doc.getNumberOfPages());
  const name = `physio-report-${report.id.slice(0, 8)}.pdf`;
  doc.save(name);
  return name;
}
