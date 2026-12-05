/** Shared Recharts styling so every chart in the app looks the same. */
export const CHART_COLORS = {
  normal: "#16D9A0",
  abnormal: "#FF4D65",
  pink: "#F02F91",
  purple: "#A855F7",
  cyan: "#00D9FF",
  electric: "#168BFF",
  teal: "#00E5C0",
  grid: "var(--chart-grid)",
  axis: "var(--color-muted)",
} as const;

export const CHART_TOOLTIP = {
  backgroundColor: "var(--chart-tooltip-bg)",
  border: "1px solid rgba(0,217,255,0.3)",
  borderRadius: 10,
  color: "var(--color-ink)",
  fontSize: 12,
};

export const CHART_GRID = CHART_COLORS.grid;
export const CHART_AXIS = { fill: CHART_COLORS.axis, fontSize: 11 };
export const CHART_LEGEND = { fontSize: 12, color: CHART_COLORS.axis };
