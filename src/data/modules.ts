import { BarChart3, FileText, HeartPulse, ScanFace, SlidersHorizontal } from "lucide-react";
import type { ClinicalModule } from "../types";

/** The five clinical modules of the platform. */
export const CLINICAL_MODULES: ClinicalModule[] = [
  {
    key: "live-monitor",
    name: "Dynamic Live Monitor",
    tagline: "Real-time vitals",
    description:
      "Heart rate and SpO2 with an ECG-style trace animated at the measured pulse, with the served model's label and probability",
    icon: HeartPulse,
    accent: "from-cyan-bright/20 to-electric/10 text-cyan-bright",
    parameters: ["Heart rate - bpm", "SpO2 - %", "ECG 25 mm/s", "Threshold flags"],
  },
  {
    key: "ai-vision",
    name: "AI Vision & Rehabilitation",
    tagline: "Motion analysis",
    description:
      "Camera-based rehabilitation tracking: a 33-point skeleton overlay, active joint angle, shoulder tilt asymmetry, guided rep counting and a face tension estimate.",
    icon: ScanFace,
    accent: "from-purple-soft/20 to-pink-hot/10 text-purple-soft",
    parameters: ["33-point pose", "Joint angle", "Rep counter", "Face tension"],
  },
  {
    key: "patient-records",
    name: "Patient Records & PDF",
    tagline: "Clinical archive",
    description:
      "Per-patient session records with vitals history, saved sessions and one-click PDF clinical reports for each monitoring run.",
    icon: FileText,
    accent: "from-electric/20 to-cyan-bright/10 text-electric",
    parameters: ["Patient ID", "Session history", "PDF export"],
  },
  {
    key: "manual-predictor",
    name: "Manual Clinical Predictor",
    tagline: "Manual entry",
    description:
      "Enter vitals by hand and read a risk estimate. Heart rate 40-180 bpm, SpO2 70-100 %, systolic 80-200 mmHg, diastolic and temperature.",
    icon: SlidersHorizontal,
    accent: "from-pink-hot/20 to-purple-soft/10 text-pink-hot",
    parameters: ["Served model prediction", "Parameter bands"],
  },
  {
    key: "dataset-analytics",
    name: "Clinical Analytics",
    tagline: "Insights",
    description:
      "Charts and trends across patients and sessions, with class distribution and comparison views.",
    icon: BarChart3,
    accent: "from-teal-glow/20 to-cyan-bright/10 text-teal-glow",
    parameters: ["60,000 records", "Class distribution", "Alert summary"],
  },
];
