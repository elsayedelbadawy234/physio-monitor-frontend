import { BrowserRouter } from "react-router-dom";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
import AppRoutes from "./routes/AppRoutes";
import ScrollToTop from "./components/common/ScrollToTop";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { I18nProvider } from "./i18n";

export default function App() {
  return (
    <I18nProvider>
    <BrowserRouter basename={BASE || "/"}>
      <AuthProvider>
        <ToastProvider>
          <ScrollToTop />
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
    </I18nProvider>
  );
}
