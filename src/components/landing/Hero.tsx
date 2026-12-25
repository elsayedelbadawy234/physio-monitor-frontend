import { useI18n, tx } from "../../i18n";
import { ArrowRight, Play } from "lucide-react";
import Button from "../common/Button";
import Reveal from "../common/Reveal";
import AnatomyHero from "../medical/AnatomyHero";
import { PROJECT_STATS } from "../../data/navigation";

export default function Hero() {
  const { t } = useI18n();
  return (
    <section id="home" className="relative scroll-mt-24 overflow-hidden pb-16 pt-28 sm:pt-32 lg:pb-24 lg:pt-36">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 grid-backdrop opacity-[0.35]" />
        <div className="absolute -start-32 top-10 h-[420px] w-[420px] rounded-full bg-cyan-bright/10 blur-[130px]" />
        <div className="absolute -end-24 top-32 h-[380px] w-[380px] rounded-full bg-purple-soft/10 blur-[130px]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-navy-950 to-transparent" />
      </div>

      <div className="relative mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-10 lg:px-8">
        <div>
          <Reveal>
            <p className="inline-flex items-center gap-2 rounded-full border border-cyan-bright/25 bg-cyan-bright/[0.07] px-3 py-1.5 text-[11px] font-medium tracking-wide text-cyan-bright">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-cyan-bright pulse-soft" />
              {t("Smart Healthcare")}
            </p>
          </Reveal>

          <Reveal delay={0.06}>
            <h1 className="mt-6 text-[2.6rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl lg:text-[4.1rem]">
              <span className="block text-ink">{t("Physio Monitor")}</span>{" "}
              <span className="text-gradient block">{t("AI")}</span>
            </h1>
          </Reveal>

          <Reveal delay={0.12}>
            <p className="mt-5 max-w-xl text-base font-medium text-ink/90 sm:text-lg">
              {t("AI-Powered Clinical Monitoring & Rehabilitation Platform")}
            </p>
          </Reveal>

          <Reveal delay={0.16}>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-[15px]">
              {t("Live heart rate and SpO2, with an ECG-style trace animated at the measured pulse rate, camera-based rehabilitation tracking, patient records with PDF reports and clinical insights, together in one clear workspace.")}
            </p>
          </Reveal>

          <Reveal delay={0.2}>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button to="/register" size="lg" iconRight={<ArrowRight aria-hidden="true" className="h-4 w-4" />}>
                {t("Get Started")}
              </Button>
              <Button
                href="#features"
                size="lg"
                variant="secondary"
                iconLeft={<Play aria-hidden="true" className="h-4 w-4" />}
              >
                {t("Explore Features")}
              </Button>
            </div>
          </Reveal>

          <Reveal delay={0.26}>
            <dl className="mt-10 grid max-w-lg grid-cols-2 gap-x-6 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-4 sm:gap-x-4">
              {tx(t, PROJECT_STATS).map((stat) => (
                <div key={stat.label}>
                  <dt className="sr-only">{stat.label}</dt>
                  <dd>
                    <span className="block font-display text-xl font-semibold text-ink">{stat.value}</span>
                    <span className="mt-1 block text-[11px] uppercase tracking-[0.14em] text-muted/70">
                      {stat.label}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>

        <Reveal delay={0.1} className="relative">
          <AnatomyHero />
        </Reveal>
      </div>
    </section>
  );
}
