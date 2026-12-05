import type { LucideIcon } from "lucide-react";

/** The five clinical modules that already exist in the original project. */
export type ModuleKey =
  | "live-monitor"
  | "ai-vision"
  | "patient-records"
  | "manual-predictor"
  | "dataset-analytics";

export interface ClinicalModule {
  key: ModuleKey;
  name: string;
  tagline: string;
  description: string;
  icon: LucideIcon;
  /** Tailwind class fragment used for the icon tile and hover accent. */
  accent: string;
  /** Clinical parameters shown as small chips under the description. */
  parameters: string[];
}

export interface WorkflowStep {
  id: string;
  index: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

export interface AnatomyVisual {
  id: string;
  name: string;
  caption: string;
  image: string;
  alt: string;
}

export interface NavItem {
  label: string;
  href: string;
  sectionId?: string;
}

export type UserRole = "admin" | "physio" | "patient";

/** The signed-in account, as returned by the API's /auth/me. */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export type FieldErrors<T extends string> = Partial<Record<T, string>>;
