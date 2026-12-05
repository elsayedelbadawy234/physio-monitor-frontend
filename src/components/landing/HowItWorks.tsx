import { useI18n, tx } from "../../i18n";
import { WORKFLOW_STEPS } from "../../data/workflow";
import Reveal from "../common/Reveal";
import SectionHeading from "../common/SectionHeading";

export default function HowItWorks() {
  const { t } = useI18n();
  return (
    <section id="how-it-works" className="relative scroll-mt-24 border-y border-white/[0.06] bg-navy-900/25 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow={t("How it works")}
            title={t("From a sensor sample to a clinical report")}
            description={t("Capture physiological data, watch it live, let the analysis label it, then close the loop with rehabilitation tracking and reports.")}
          />
        </Reveal>

        <div className="relative mt-14">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-[52px] hidden h-px bg-gradient-to-r from-transparent via-cyan-bright/30 to-transparent lg:block"
          />

          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {tx(t, WORKFLOW_STEPS).map((step, index) => {
              const Icon = step.icon;
              return (
                <li key={step.id} className="relative">
                  <Reveal delay={index * 0.07} className="h-full">
                    <div className="surface-card flex h-full flex-col p-5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-bright/25 bg-navy-950/70 text-cyan-bright">
                          <Icon aria-hidden="true" className="h-5 w-5" />
                        </span>
                        <span className="font-display text-[11px] tracking-[0.22em] text-muted/50">
                          {step.index}
                        </span>
                      </div>

                      <h3 className="mt-4 text-[15px] font-semibold text-ink">{step.title}</h3>
                      <p className="mt-2 text-[13px] leading-relaxed text-muted">{step.description}</p>

                    </div>
                  </Reveal>
                </li>
              );
            })}
          </ol>
        </div>

      </div>
    </section>
  );
}
