import { useI18n } from "../i18n";
import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import PublicLayout from "../components/layout/PublicLayout";
import RouteTitle from "../components/common/RouteTitle";
import AppShell from "../layouts/AppShell";
import { LoadingBlock } from "../components/clinical/States";
const LandingPage = lazy(() => import("../pages/LandingPage"));
const LoginPage = lazy(() => import("../pages/LoginPage"));
const RegisterPage = lazy(() => import("../pages/RegisterPage"));
const ForgotPasswordPage = lazy(() => import("../pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("../pages/ResetPasswordPage"));
const NotFoundPage = lazy(() => import("../pages/NotFoundPage"));
const LiveMonitorPage = lazy(() => import("../pages/clinical/LiveMonitorPage"));
const AiVisionPage = lazy(() => import("../pages/clinical/AiVisionPage"));
const PatientRecordsPage = lazy(() => import("../pages/clinical/PatientRecordsPage"));
const AgentPage = lazy(() => import("../pages/clinical/AgentPage"));
const ManualPredictorPage = lazy(() => import("../pages/clinical/ManualPredictorPage"));
const DatasetAnalyticsPage = lazy(() => import("../pages/clinical/DatasetAnalyticsPage"));

export default function AppRoutes() {
  const { t } = useI18n();
  return (
    <>
      <RouteTitle />
      <Suspense fallback={<LoadingBlock label={t("Loading page")} className="min-h-screen" />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        <Route path="/app" element={<AppShell />}>
          <Route index element={<Navigate to="/app/live-monitor" replace />} />
          <Route path="live-monitor" element={<LiveMonitorPage />} />
          <Route path="ai-vision" element={<AiVisionPage />} />
          <Route path="patient-records" element={<PatientRecordsPage />} />
          <Route path="agent" element={<AgentPage />} />
          <Route path="manual-predictor" element={<ManualPredictorPage />} />
          <Route path="dataset-analytics" element={<DatasetAnalyticsPage />} />
          <Route path="*" element={<Navigate to="/app/live-monitor" replace />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}
