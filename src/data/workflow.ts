import { Activity, Cpu, FileText, Radar } from "lucide-react";
import type { WorkflowStep } from "../types";

/** Workflow of the original project, in the order the app follows it. */
export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: "data",
    index: "01",
    title: "Physiological Data",
    description:
      "Heart rate and SpO2 are captured from the patient's sensor; blood pressure and temperature can be added by hand.",
    icon: Cpu,
  },
  {
    id: "monitoring",
    index: "02",
    title: "Clinical Monitoring",
    description:
      "Vitals land on the live monitor, are compared against the patient baseline, and raise fall or threshold alerts when a value leaves its range.",
    icon: Activity,
  },
  {
    id: "analysis",
    index: "03",
    title: "AI-Assisted Analysis",
    description:
      "A status label and confidence score are shown next to the vitals, and the vision engine estimates joint angles from a camera frame.",
    icon: Radar,
  },
  {
    id: "reports",
    index: "04",
    title: "Rehabilitation & Clinical Reports",
    description:
      "Guided exercise reps, saved patient sessions and PDF summaries close the loop for the clinician.",
    icon: FileText,
  },
];
