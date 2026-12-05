import { useI18n, tx } from "../../i18n";
import EcgLine from "./EcgLine";
import SafeImage from "../ui/SafeImage";
import { HERO_VITALS } from "../../data/navigation";
import { cn } from "../../utils/cn";

const CHIP_POSITIONS = [
  "start-3 top-4 sm:start-5 sm:top-6",
  "end-3 top-16 sm:end-5 sm:top-24",
  "start-3 bottom-24 sm:start-5 sm:bottom-28",
];

/** Large anatomy render used on the landing hero. */
export default function AnatomyHero() {
  const { t } = useI18n();
  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      <div
        aria-hidden="true"
        className="absolute -inset-6 rounded-[42px] bg-[radial-gradient(circle_at_50%_42%,rgba(0,217,255,0.22),transparent_62%)] blur-2xl"
      />

      <div className="relative overflow-hidden rounded-[30px] border border-cyan-bright/15 bg-[radial-gradient(circle_at_50%_38%,#0a1c33_0%,#050d1c_72%)] glow-frame">
        <div className="relative aspect-square">
          <SafeImage
            priority
            src="/media/anatomy-heart-lungs.webp"
            alt={t("3D medical illustration of a glowing heart inside translucent lungs")}
            className="absolute inset-0 h-full w-full object-cover opacity-95 mix-blend-screen"
            width={1100}
            height={1100}
            fetchPriority="high"
            decoding="async"
          />

          <svg
            viewBox="0 0 400 400"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <circle
              cx="200"
              cy="200"
              r="152"
              fill="none"
              stroke="rgba(0,217,255,0.22)"
              strokeWidth="0.7"
              strokeDasharray="2 10"
              className="spin-slow"
            />
            <circle
              cx="200"
              cy="200"
              r="176"
              fill="none"
              stroke="rgba(168,85,247,0.2)"
              strokeWidth="0.7"
              strokeDasharray="1 12"
              className="spin-slower"
            />
            <circle cx="200" cy="200" r="118" fill="none" stroke="rgba(0,217,255,0.12)" strokeWidth="0.6" />
          </svg>

          {tx(t, HERO_VITALS).map((vital, index) => (
            <div
              key={vital.label}
              className={cn(
                "absolute rounded-xl border border-white/12 bg-navy-950/85 px-3 py-2 backdrop-blur-sm",
                "shadow-[0_18px_40px_-30px_rgba(0,0,0,0.9)]",
                CHIP_POSITIONS[index],
              )}
              style={{ animationDelay: `${index * 0.9}s` }}
            >
              <p className="text-[9.5px] font-medium uppercase tracking-[0.16em] text-muted/80">{vital.label}</p>
              <p className="mt-0.5 flex items-baseline gap-1">
                <span className={cn("font-display text-lg font-semibold leading-none", vital.accent)}>
                  {vital.value}
                </span>
                <span className="text-[10px] text-muted/80">{vital.unit}</span>
              </p>
            </div>
          ))}

          <div className="pointer-events-none absolute inset-x-0 bottom-3 h-14 opacity-80">
            <EcgLine className="h-full" beats={5} strokeWidth={1.6} />
          </div>
        </div>

        <div className="relative flex items-center justify-between gap-3 border-t border-white/10 bg-navy-950/75 px-4 py-3">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-cyan-bright pulse-soft" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
              {t("Live preview")}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
