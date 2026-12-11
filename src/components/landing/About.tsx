import { useI18n } from "../../i18n";
import { ArrowRight, Check } from "lucide-react";
import Button from "../common/Button";
import Reveal from "../common/Reveal";
import SectionHeading from "../common/SectionHeading";

const INCLUDED = [
  "Live heart rate and SpO2 with an ECG-style trace animated at the measured pulse",
  "Camera-based rehabilitation tracking with joint angles",
  "Patient records and PDF clinical reports",
  "Charts and trends across patients and sessions",
];

const FACTS = [
  { label: "Modules", value: "5 clinical modules" },
  { label: "Monitoring", value: "Live vitals and ECG" },
  { label: "Rehabilitation", value: "Camera-based tracking" },
  { label: "Reports", value: "PDF summaries" },
  { label: "Languages", value: "Arabic and English" },
];

export default function About() {
  const { t } = useI18n();
  return (
    <section id="about" className="relative scroll-mt-24 border-t border-white/[0.06] py-20 sm:py-24">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -end-40 top-10 h-[360px] w-[360px] rounded-full bg-pink-hot/[0.07] blur-[140px]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <div>
            <Reveal>
              <SectionHeading
                align="left"
                eyebrow={t("About")}
                title={t("Care that follows the patient")}
                description={t("Physio Monitor AI brings physiological monitoring, rehabilitation tracking and patient records together in one clear workspace for clinicians.")}
              />
            </Reveal>

            <div className="mt-8 grid gap-6">
              <Reveal delay={0.06}>
                <div>
                  <h3 className="text-[13px] font-semibold uppercase tracking-[0.16em] text-cyan-bright/90">
                    {t("What you get")}
                  </h3>
                  <ul className="mt-3 space-y-2.5">
                    {INCLUDED.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted">
                        <Check aria-hidden="true" className="mt-[3px] h-3.5 w-3.5 shrink-0 text-success" />
                        {t(item)}
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>

            </div>
          </div>

          <Reveal delay={0.1}>
            <div className="surface-card p-6">
              <h3 className="text-sm font-semibold text-ink">{t("At a glance")}</h3>
              <dl className="mt-4 divide-y divide-white/[0.07]">
                {FACTS.map((fact) => (
                  <div key={fact.label} className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-[12.5px] text-muted">{t(fact.label)}</dt>
                    <dd className="text-end text-[12.5px] font-medium text-ink">{t(fact.value)}</dd>
                  </div>
                ))}
              </dl>


              <Button
                to="/register"
                fullWidth
                className="mt-5"
                iconRight={<ArrowRight aria-hidden="true" className="h-4 w-4" />}
              >
                {t("Get Started")}
              </Button>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
