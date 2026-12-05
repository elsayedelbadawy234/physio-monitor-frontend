import Hero from "../components/landing/Hero";
import Features from "../components/landing/Features";
import HowItWorks from "../components/landing/HowItWorks";
import MedicalVisuals from "../components/landing/MedicalVisuals";
import About from "../components/landing/About";

export default function LandingPage() {
  return (
    <>
      <Hero />
      <Features />
      <HowItWorks />
      <MedicalVisuals />
      <About />
    </>
  );
}
