import { useI18n } from "../../i18n";
import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";

export default function PublicLayout() {
  const { t } = useI18n();
  return (
    <div className="relative min-h-screen bg-navy-950">
      <a href="#main" className="skip-link">
        {t("Skip to content")}
      </a>

      <Navbar />

      <main id="main" tabIndex={-1} className="relative focus:outline-none">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
