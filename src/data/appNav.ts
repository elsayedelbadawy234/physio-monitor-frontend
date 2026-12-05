import { Activity, BarChart3, FileText, PersonStanding, Stethoscope } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface AppNavItem {
  to: string;
  label: string;
  /** Short label used in the sidebar. */
  short: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
}

export const APP_NAV: AppNavItem[] = [
  { to: "/app/live-monitor", label: "Dynamic Live Monitor", short: "Live Monitor", title: "Dynamic Live Monitor", subtitle: "Vitals, ECG and the nearest-neighbour prediction", icon: Activity },
  { to: "/app/ai-vision", label: "AI Vision & Rehabilitation", short: "AI Vision & Rehab", title: "AI Vision & Rehabilitation", subtitle: "Camera-based rehabilitation tracking and joint angles", icon: PersonStanding },
  { to: "/app/patient-records", label: "Patient Records & PDF", short: "Patient Records & PDF", title: "Patient Records & PDF", subtitle: "Sessions, progress charts and PDF reports", icon: FileText },
  { to: "/app/manual-predictor", label: "Manual Clinical Predictor", short: "Manual Predictor", title: "Manual Clinical Predictor", subtitle: "Manually entered vitals, matched against the dataset", icon: Stethoscope },
  { to: "/app/dataset-analytics", label: "Dataset Analytics", short: "Dataset Analytics", title: "Dataset Analytics", subtitle: "All 60,000 records, charted", icon: BarChart3 },
];
