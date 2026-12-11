import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/public-sans";
import "./index.css";
import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import ScrollProgress from "./components/ScrollProgress";
import { installFx } from "./lib/fx";
import { applyTheme, useMotionChoice } from "./lib/theme";
import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, RequireAuth } from "./auth";
import { ToastProvider } from "./components/Toast";
import { MotionConfig } from "motion/react";
import AppLayout from "./components/AppLayout";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import LandingPage from "./pages/LandingPage";
const SearchPage = lazy(() => import("./pages/SearchPage"));
const CollegePage = lazy(() => import("./pages/CollegePage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const ComparePage = lazy(() => import("./pages/ComparePage"));
const ExplorePage = lazy(() => import("./pages/ExplorePage"));
const ReportPage = lazy(() => import("./pages/ReportPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const PipelinePage = lazy(() => import("./pages/PipelinePage"));
const PlannerPage = lazy(() => import("./pages/PlannerPage"));
const SalaryPage = lazy(() => import("./pages/SalaryPage"));
const TalentPage = lazy(() => import("./pages/TalentPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const HelpPage = lazy(() => import("./pages/HelpPage"));
const VerifyEmailPage = lazy(() => import("./pages/VerifyEmailPage"));

applyTheme();
installFx();

function Motion({ children }: { children: ReactNode }) {
  const motion = useMotionChoice();
  return <MotionConfig reducedMotion={motion === "reduced" ? "always" : "user"}>{children}</MotionConfig>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Motion>
    <ToastProvider>
    <ScrollProgress />
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email" element={<RequireAuth allowUnverified><Suspense fallback={null}><VerifyEmailPage /></Suspense></RequireAuth>} />
          <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
            <Route index element={<Navigate to="home" replace />} />
            <Route path="home" element={<DashboardPage />} />
            <Route path="pipeline" element={<PipelinePage />} />
            <Route path="planner" element={<PlannerPage />} />
            <Route path="salary" element={<SalaryPage />} />
            <Route path="talent" element={<TalentPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="help" element={<HelpPage />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="colleges/:id" element={<CollegePage />} />
            <Route path="shortlist" element={<Navigate to="/app/pipeline" replace />} />
            <Route path="compare" element={<ComparePage />} />
            <Route path="explore" element={<ExplorePage />} />
            <Route path="admin" element={<RequireAuth admin><AdminPage /></RequireAuth>} />
          </Route>
          <Route path="/app/report" element={<RequireAuth><Suspense fallback={null}><ReportPage /></Suspense></RequireAuth>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
    </ToastProvider>
    </Motion>
  </StrictMode>,
);
