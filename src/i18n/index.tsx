import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { AR as AR_BASE } from "./ar";
import { AR_EXTRA } from "./ar-extra";
const AR: Record<string, string> = { ...AR_BASE, ...AR_EXTRA };

export type Lang = "en" | "ar";
export type Theme = "dark" | "light";

const LANG_KEY = "physio.lang";
const THEME_KEY = "physio.theme";

function readStored<T extends string>(key: string, allowed: readonly T[]): T | null {
  try {
    const v = window.localStorage.getItem(key);
    return v && (allowed as readonly string[]).includes(v) ? (v as T) : null;
  } catch {
    return null;
  }
}

function initialLang(): Lang {
  const stored = readStored<Lang>(LANG_KEY, ["en", "ar"]);
  if (stored) return stored;
  return typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("ar") ? "ar" : "en";
}

function initialTheme(): Theme {
  return readStored<Theme>(THEME_KEY, ["dark", "light"]) ?? "dark";
}

export type TFn = (key: string, vars?: Record<string, string | number>) => string;

interface I18nValue {
  lang: Lang;
  dir: "ltr" | "rtl";
  isRtl: boolean;
  theme: Theme;
  t: TFn;
  setLang: (l: Lang) => void;
  toggleLang: () => void;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  /** Locale used for number and date formatting. */
  locale: string;
}

const I18nContext = createContext<I18nValue | null>(null);

/** Untranslated keys seen at runtime (used by the test harness). */
export const missingKeys = new Set<string>();

function interpolate(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [theme, setThemeState] = useState<Theme>(initialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
    try {
      window.localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* storage unavailable: the choice just will not persist */
    }
  }, [lang]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute("content", theme === "dark" ? "#050D1C" : "#F3F7FC");
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const t = useCallback<TFn>(
    (key, vars) => {
      if (lang === "en") return interpolate(key, vars);
      const hit = AR[key];
      if (hit === undefined) {
        const dyn = translateDynamic(key);
        if (dyn !== null) return dyn;
        if (/[A-Za-z]{3,}/.test(key)) missingKeys.add(key);
        return interpolate(key, vars);
      }
      return interpolate(hit, vars);
    },
    [lang],
  );

  const value = useMemo<I18nValue>(
    () => ({
      lang,
      dir: lang === "ar" ? "rtl" : "ltr",
      isRtl: lang === "ar",
      theme,
      t,
      setLang: setLangState,
      toggleLang: () => setLangState((l) => (l === "ar" ? "en" : "ar")),
      setTheme: setThemeState,
      toggleTheme: () => setThemeState((x) => (x === "dark" ? "light" : "dark")),
      locale: lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB",
    }),
    [lang, theme, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

const UNIT_AR: Record<string, string> = { bpm: "نبضة/د", mmHg: "مم زئبق", "%": "%", "°C": "°م", "°": "°" };

/** Patterns built at run time (value ranges, flag lists) that cannot be listed as fixed keys. */
function translateDynamic(key: string): string | null {
  let m = key.match(/^Outside (.+) to (.+)$/);
  if (m) return `خارج ${m[1]} إلى ${m[2]}`;
  m = key.match(/^Use a value from (.+) to (.+?) ?(bpm|mmHg|%|°C)?\.$/);
  if (m) return `استخدم قيمة من ${m[1]} إلى ${m[2]}${m[3] ? " " + UNIT_AR[m[3]] : ""}.`;
  m = key.match(/^Demo rules flagged: (.+)\.?$/);
  if (m) {
    const parts = m[1].replace(/\.$/, "").split(/, /).map((p) => AR[p] ?? p);
    return `القواعد التجريبية رصدت: ${parts.join("، ")}.`;
  }
  m = key.match(/^(-?[\d.]+) (bpm|mmHg|%|°C)$/);
  if (m) return `${m[1]} ${UNIT_AR[m[2]]}`;
  return null;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside <I18nProvider>");
  return ctx;
}

if (typeof window !== "undefined") {
  (window as unknown as { __missingI18n: () => string[] }).__missingI18n = () => [...missingKeys];
}

/** Translates a node only when it is plain text (data values pass through). */
export function trNode(t: TFn, node: ReactNode): ReactNode {
  return typeof node === "string" ? t(node) : node;
}

const SKIP_KEYS = new Set(["id", "to", "href", "image", "src", "icon", "accent", "sectionId", "key", "tone", "value", "view"]);

/** Deep-translates the text fields of static data (navigation, module cards, workflow steps). */
export function tx<T>(t: TFn, data: T): T {
  if (typeof data === "string") return t(data) as unknown as T;
  if (Array.isArray(data)) return data.map((d) => tx(t, d)) as unknown as T;
  if (data && typeof data === "object" && Object.getPrototypeOf(data) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) out[k] = SKIP_KEYS.has(k) ? v : tx(t, v);
    return out as T;
  }
  return data;
}
