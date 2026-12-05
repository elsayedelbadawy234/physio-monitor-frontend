import { useI18n, tx } from "../../i18n";
import { CLINICAL_MODULES } from "../../data/modules";
import Reveal from "../common/Reveal";
import SectionHeading from "../common/SectionHeading";
import { cn } from "../../utils/cn";

export default function Features() {
  const { t } = useI18n();
  return (
    <section id="features" className="relative scroll-mt-24 py-20 sm:py-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-[380px] w-[760px] -translate-x-1/2 rounded-full bg-electric/[0.07] blur-[140px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow={t("Five clinical modules")}
            title={t("The whole platform, in one workspace")}
            description={t("Physio Monitor AI keeps the five modules of the original project. Each card below is one of them, with the clinical parameters it works with.")}
          />
        </Reveal>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-6">
          {tx(t, CLINICAL_MODULES).map((module, index) => {
            const Icon = module.icon;
            return (
              <Reveal
                key={module.key}
                delay={index * 0.05}
                className={cn("h-full", index < 3 ? "lg:col-span-2" : "lg:col-span-3")}
              >
                <article className="surface-card surface-card-hover group flex h-full flex-col p-6">
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={cn(
                        "inline-flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br transition-transform duration-300 group-hover:scale-105",
                        module.accent,
                      )}
                    >
                      <Icon aria-hidden="true" className="h-[22px] w-[22px]" />
                    </span>
                    <span className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-muted/70">
                      {module.tagline}
                    </span>
                  </div>

                  <h3 className="mt-5 text-[17px] font-semibold text-ink">{module.name}</h3>
                  <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-muted">{module.description}</p>

                  <ul className="mt-5 flex flex-wrap gap-1.5">
                    {module.parameters.map((parameter) => (
                      <li
                        key={parameter}
                        className="rounded-md border border-white/10 bg-navy-950/60 px-2 py-1 text-[11px] text-muted/85"
                      >
                        {parameter}
                      </li>
                    ))}
                  </ul>
                </article>
              </Reveal>
            );
          })}
        </div>

      </div>
    </section>
  );
}
