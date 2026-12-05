import { useI18n, tx } from "../../i18n";
import { ANATOMY_VISUALS } from "../../data/anatomy";
import Reveal from "../common/Reveal";
import SectionHeading from "../common/SectionHeading";
import SafeImage from "../ui/SafeImage";

export default function MedicalVisuals() {
  const { t } = useI18n();
  return (
    <section id="anatomy" className="relative scroll-mt-24 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            eyebrow={t("Medical visuals")}
            title={t("Anatomy the clinic already reads")}
            description={t("Illustrative 3D anatomy used across the interface: the human body, the heart and lungs, the airway tree, and the shoulder joint the rehabilitation tracker measures.")}
          />
        </Reveal>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tx(t, ANATOMY_VISUALS).map((visual, index) => (
            <Reveal key={visual.id} delay={index * 0.06}>
              <figure className="group relative overflow-hidden rounded-2xl border border-white/10 bg-navy-900/50 transition-colors duration-300 hover:border-cyan-bright/35">
                <div className="relative aspect-[3/4] overflow-hidden">
                                    <SafeImage
                    src={visual.image}
                    alt={visual.alt}
                    className="h-full w-full object-cover opacity-90 transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/25 to-transparent"
                  />
                  <figcaption className="absolute inset-x-0 bottom-0 p-4">
                    <p className="font-display text-sm font-semibold text-ink">{visual.name}</p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-muted/85">{visual.caption}</p>
                  </figcaption>
                </div>
              </figure>
            </Reveal>
          ))}
        </div>

        <p className="mt-6 text-center text-[11px] uppercase tracking-[0.2em] text-muted/45">
          {t("Illustrative renders - not diagnostic imaging")}
        </p>
      </div>
    </section>
  );
}
