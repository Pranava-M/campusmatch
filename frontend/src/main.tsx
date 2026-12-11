import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/public-sans";
import "./index.css";
import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import ScrollProgress from "./components/ScrollProgress";
import { installFx } from "./lib/fx";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, RequireAuth } from "./auth";
import { ToastProvider } from "./components/Toast";
import { MotionConfig } from "motion/react";
import AppLayout from "./components/AppLayout";
import { LoginPage, RegisterPage } from "./pages/AuthPages";
import LandingPage from "./pages/LandingPage";
const ShortlistPage = lazy(() => import("./pages/ShortlistPage"));
const SearchPage = lazy(() => import("./pages/SearchPage"));
const CollegePage = lazy(() => import("./pages/CollegePage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const ComparePage = lazy(() => import("./pages/ComparePage"));
const ExplorePage = lazy(() => import("./pages/ExplorePage"));
const ReportPage = lazy(() => import("./pages/ReportPage"));

installFx();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
    <ToastProvider>
    <ScrollProgress />
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/app" element={<RequireAuth><AppLayout /></RequireAuth>}>
            <Route index element={<Navigate to="search" replace />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="colleges/:id" element={<CollegePage />} />
            <Route path="shortlist" element={<ShortlistPage />} />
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
    </MotionConfig>
  </StrictMode>,
);
