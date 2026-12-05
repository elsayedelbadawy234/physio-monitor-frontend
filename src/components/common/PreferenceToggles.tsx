import { Languages, Moon, Sun } from "lucide-react";
import { useI18n } from "../../i18n";
import { cn } from "../../utils/cn";

/** Language and theme switches, used in the public navbar, auth pages and the app header. */
export default function PreferenceToggles({ className }: { className?: string }) {
  const { t, lang, theme, toggleLang, toggleTheme } = useI18n();
  const btn =
    "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 text-[12.5px] font-semibold text-ink transition-colors hover:border-cyan-bright/40 hover:text-cyan-bright";
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <button type="button" onClick={toggleLang} className={btn} aria-label={lang === "ar" ? t("Switch to English") : t("Switch to Arabic")} title={lang === "ar" ? "English" : "العربية"}>
        <Languages aria-hidden="true" className="h-4 w-4" />
        <span lang={lang === "ar" ? "en" : "ar"}>{lang === "ar" ? "EN" : "عربي"}</span>
      </button>
      <button
        type="button"
        onClick={toggleTheme}
        className={cn(btn, "w-10 px-0")}
        aria-label={theme === "dark" ? t("Switch to light mode") : t("Switch to dark mode")}
        aria-pressed={theme === "light"}
        title={theme === "dark" ? t("Light mode") : t("Dark mode")}
      >
        {theme === "dark" ? <Sun aria-hidden="true" className="h-4 w-4" /> : <Moon aria-hidden="true" className="h-4 w-4" />}
      </button>
    </div>
  );
}
