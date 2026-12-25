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

function measured(value: number | null | undefined, unit: string, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "not measured";
  return `${value.toFixed(digits)} ${unit}`;
}

const SHORT_FLAG: Record<string, string> = {
  blood_pressure_not_measured: "BP not measured",
  temperature_not_measured: "Temp not measured",
  sensor_accuracy_missing: "accuracy not reported",
  sensor_accuracy_assumed: "accuracy assumed",
  manual_entry: "entered by hand",
  synthetic_data: "synthetic",
  fall_reported: "fall reported",
  finger_not_detected: "no finger",
  values_completed_by_hand: "completed by hand",
};

function periodBasis(basis: string | undefined): string {
  switch (basis) {
    case "explicit_period":
      return "selected period";
    case "session_window_plus_60m_baseline":
      return "session plus the hour before it";
    case "last_24h":
      return "last 24 hours";
    default:
      return basis ?? "selected period";
  }
}

function bloodPressure(systolic: number | null | undefined, diastolic: number | null | undefined): string {
  if (systolic === null || systolic === undefined || diastolic === null || diastolic === undefined) return "not measured";
  return `${Math.round(systolic)}/${Math.round(diastolic)}`;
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

  section("Period");
  rows([
    ["From", formatTimestamp(report.period_start)],
    ["To", formatTimestamp(report.period_end)],
    ["Window", periodBasis(summary.period.basis)],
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

  const series = summary.readings.series ?? [];
  if (series.length > 0) {
    section("Readings in this period");
    const columns = [M, M + 96, M + 150, M + 196, M + 268, M + 330];
    const header = ["Recorded", "HR", "SpO2", "BP", "Temp", "Flags"];
    const drawHead = () => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(90);
      header.forEach((label, index) => doc.text(label, columns[index], y));
      y += 12;
      doc.setDrawColor(220);
      doc.line(M, y - 6, W - M, y - 6);
    };
    drawHead();
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    series.forEach((row) => {
      if (y > H - 60) {
        footer(doc.getNumberOfPages());
        doc.addPage();
        y = M;
        drawHead();
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
      }
      const byHand = (row.values_completed_by_hand ?? []).length > 0;
      doc.setTextColor(30);
      doc.text(formatTimestamp(row.recorded_at).replace(/,\s*/, " "), columns[0], y);
      doc.text(measured(row.heart_rate, ""), columns[1], y);
      doc.text(measured(row.spo2, "%", 0), columns[2], y);
      doc.text(`${bloodPressure(row.systolic_bp, row.diastolic_bp)}${byHand ? " *" : ""}`, columns[3], y);
      doc.text(measured(row.temperature_c, "\u00B0C"), columns[4], y);
      const flags = (row.quality_flags ?? [])
        .filter((flag) => flag !== "synthetic_data")
        .map((flag) => SHORT_FLAG[flag] ?? flag);
      doc.setTextColor(110);
      const text = doc.splitTextToSize(flags.join(", ") || "-", W - M - columns[5]) as string[];
      doc.text(text.slice(0, 2), columns[5], y);
      doc.setTextColor(30);
      y += 13;
    });
    y += 4;
    if (series.some((row) => (row.values_completed_by_hand ?? []).length > 0)) {
      paragraph("* Blood pressure or temperature entered by hand from a cuff or a thermometer and stored beside the device reading.");
    }
  }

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

  if (summary.model_output_included && summary.model_appendix) {
    const appendix = summary.model_appendix;
    section("Appendix: model output");
    paragraph(
      `Included because the report was generated with model output switched on. ${appendix.scored_readings} of ${appendix.readings} readings could be scored.`,
    );
    rows(
      (appendix.items ?? []).map((item) => [
        formatTimestamp(item.recorded_at).replace(/,\s*/, " "),
        item.scored
          ? `${item.label} (${item.confidence === null ? "--" : `${Math.round(item.confidence * 100)}%`})`
          : `not scored: ${(item.missing_features ?? []).join(", ") || item.reason || "incomplete"}`,
      ]),
    );
    paragraph(appendix.note);
    paragraph(appendix.label_meaning);
  }

  section("Disclaimer");
  paragraph(summary.disclaimer);

  footer(doc.getNumberOfPages());
  const name = `physio-report-${report.id.slice(0, 8)}.pdf`;
  doc.save(name);
  return name;
}
