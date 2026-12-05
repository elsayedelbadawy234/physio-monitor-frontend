import type { NavItem } from "../types";

export const PRIMARY_NAV: NavItem[] = [
  { label: "Home", href: "/#home", sectionId: "home" },
  { label: "Features", href: "/#features", sectionId: "features" },
  { label: "How It Works", href: "/#how-it-works", sectionId: "how-it-works" },
  { label: "About", href: "/#about", sectionId: "about" },
];

/** Key figures shown under the hero. */
export const PROJECT_STATS = [
  { value: "5", label: "Clinical modules" },
  { value: "24/7", label: "Live monitoring" },
  { value: "33", label: "Body landmarks" },
  { value: "2", label: "Languages" },
];

/** What the hero preview stands for: real capabilities, no invented readings. */
export const HERO_VITALS = [
  { label: "Monitoring", value: "Live", unit: "vitals", accent: "text-pink-hot" },
  { label: "Vision", value: "33", unit: "landmarks", accent: "text-cyan-bright" },
  { label: "Dataset", value: "60k", unit: "records", accent: "text-teal-glow" },
];
