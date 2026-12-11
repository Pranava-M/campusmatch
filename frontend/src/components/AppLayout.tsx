import { Compass, Database, Gauge, IndianRupee, KanbanSquare, Map as MapIcon, Route, Search, SearchCheck, ShieldCheck, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import CommandPalette from "./CommandPalette";
import Logo from "./Logo";
import AccountMenu from "./AccountMenu";
import { api } from "../api";
import { setMotionChoice, setThemeChoice } from "../lib/theme";
import { useTheme } from "../lib/theme";

function NavItem({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <NavLink to={to} className={({ isActive }) =>
      `relative flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[10px] px-3 py-2 text-[0.93rem] transition-colors ${
        isActive ? "font-semibold text-ink" : "text-ink-soft hover:bg-line-soft/70 hover:text-ink"}`}>
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span layoutId="nav-active" className="absolute inset-0 rounded-[10px] bg-surface shadow-[var(--shadow-card)] ring-1 ring-line"
              transition={{ type: "spring", stiffness: 520, damping: 40 }} />
          )}
          <span className={`relative ${isActive ? "text-lapis" : ""}`}>{icon}</span>
          <span className="relative">{children}</span>
        </>
      )}
    </NavLink>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="contents lg:block">
      <p className="mt-6 mb-1.5 hidden px-3 text-[0.78rem] font-medium text-muted lg:block">{label}</p>
      <div className="contents lg:flex lg:flex-col lg:gap-0.5">{children}</div>
    </div>
  );
}

export default function AppLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [theme] = useTheme();
  const [hideBanner, setHideBanner] = useState(false);

  // Settings saved on the account follow the person to any device they sign in on.
  useEffect(() => {
    api.account().then((a) => {
      const p = a.preferences ?? {};
      if (p.theme) setThemeChoice(p.theme);
      if (p.motion) setMotionChoice(p.motion);
      try { if (p.startPage) localStorage.setItem("campusmatch.start", p.startPage); } catch { /* ignore */ }
    }).catch(() => { /* the app works without them */ });
  }, []);

  // Ctrl+, (Cmd+, on a Mac) opens settings from anywhere in the app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === ",") { e.preventDefault(); navigate("/app/settings"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  const needsCheck = user?.role === "HR" && (user.companyStatus === "NONE" || user.companyStatus === "REJECTED") && !location.pathname.startsWith("/app/settings");

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="relative z-30 flex flex-col border-b border-line bg-paper px-3 py-3 lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0 lg:px-4 lg:py-6">
        <div className="flex items-center justify-between px-2 lg:block">
          <NavLink to="/" aria-label="CampusMatch home"><Logo light={theme === "dark"} /></NavLink>
          <div className="w-[220px] lg:hidden"><AccountMenu placement="down" /></div>
        </div>

        <button onClick={() => window.dispatchEvent(new Event("campusmatch:palette"))}
          className="mt-7 hidden items-center gap-2 rounded-[10px] border border-line bg-surface px-3 py-2 text-left text-sm text-muted transition-colors hover:border-ink-soft/40 hover:text-ink lg:flex">
          <SearchCheck size={15} /> <span className="flex-1">Jump to</span>
          <kbd className="rounded-md border border-line px-1.5 font-sans text-[0.7rem]">Ctrl K</kbd>
        </button>

        <nav className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:mt-1 lg:block lg:overflow-visible lg:p-0" aria-label="Main">
          <div className="contents lg:mt-4 lg:flex lg:flex-col">
            <NavItem to="/app/home" icon={<Gauge size={17} />}>Home</NavItem>
          </div>
          <Group label="Hiring">
            <NavItem to="/app/search" icon={<Search size={17} />}>Find campuses</NavItem>
            <NavItem to="/app/pipeline" icon={<KanbanSquare size={17} />}>Pipeline</NavItem>
            <NavItem to="/app/planner" icon={<Route size={17} />}>Drive planner</NavItem>
          </Group>
          <Group label="Insights">
            <NavItem to="/app/salary" icon={<IndianRupee size={17} />}>Salary benchmark</NavItem>
            <NavItem to="/app/talent" icon={<MapIcon size={17} />}>Talent map</NavItem>
            <NavItem to="/app/explore" icon={<Compass size={17} />}>Explore colleges</NavItem>
          </Group>
          {user?.role === "ADMIN" && (
            <Group label="Admin">
              <NavItem to="/app/admin" icon={<Database size={17} />}>Campus data</NavItem>
            </Group>
          )}
        </nav>

        <div className="mt-auto hidden lg:block">
          <AccountMenu />
        </div>
      </aside>
      <CommandPalette />
      <main className="min-w-0">
        <AnimatePresence>
          {needsCheck && !hideBanner && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="flex items-center gap-3 border-b border-line bg-lapis-wash/70 px-5 py-2.5 text-sm sm:px-10">
                <ShieldCheck size={16} className="shrink-0 text-lapis" />
                <p className="flex-1 text-ink-soft">
                  {user?.companyStatus === "REJECTED" ? "Your HR verification was not approved." : "Confirm you work in HR at " + user?.companyName + " so colleges know your drives are genuine."}
                  {" "}<button className="font-semibold text-lapis" onClick={() => navigate("/app/settings?tab=verification")}>{user?.companyStatus === "REJECTED" ? "See why" : "Verify now"}</button>
                </p>
                <button aria-label="Hide" className="text-muted hover:text-ink" onClick={() => setHideBanner(true)}><X size={15} /></button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence mode="wait">
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}>
            <Suspense fallback={<div className="page"><div className="shimmer h-10 w-64 rounded-lg" /><div className="shimmer mt-8 h-64 rounded-2xl" /></div>}>
              <Outlet />
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
