import { Database, ListChecks, LogOut, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import Logo from "./Logo";

function NavItem({ to, children }: { to: string; children: ReactNode }) {
  return (
    <NavLink to={to} className={({ isActive }) =>
      `relative flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-[0.95rem] transition-colors ${
        isActive ? "font-semibold text-white" : "text-white/70 hover:bg-white/5 hover:text-white"}`}>
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span layoutId="nav-active" className="absolute inset-0 rounded-md bg-white/12"
              transition={{ type: "spring", stiffness: 500, damping: 38 }} />
          )}
          <span className="relative flex items-center gap-2.5">{children}</span>
        </>
      )}
    </NavLink>
  );
}

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[232px_1fr]">
      <aside className="flex flex-col bg-ink px-4 py-4 text-white lg:sticky lg:top-0 lg:h-screen lg:py-6">
        <div className="flex items-center justify-between lg:block">
          <NavLink to="/" className="px-2"><Logo light /></NavLink>
          <button className="text-white/70 hover:text-white lg:hidden" onClick={() => { signOut(); navigate("/"); }}>
            Sign out
          </button>
        </div>
        <nav className="mt-4 flex gap-1 overflow-x-auto lg:mt-10 lg:flex-col" aria-label="Main">
          <NavItem to="/app/search"><Search size={17} /> Find campuses</NavItem>
          <NavItem to="/app/shortlist"><ListChecks size={17} /> Shortlist</NavItem>
          {user?.role === "ADMIN" && <NavItem to="/app/admin"><Database size={17} /> Campus data</NavItem>}
        </nav>
        <div className="mt-auto hidden border-t border-white/10 pt-4 lg:block">
          <p className="text-sm font-semibold">{user?.fullName}</p>
          <p className="text-[0.8rem] text-white/60">{user?.companyName}</p>
          <button className="mt-3 flex items-center gap-2 text-sm text-white/70 hover:text-white"
            onClick={() => { signOut(); navigate("/"); }}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0">
        <AnimatePresence mode="wait">
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}>
            <Suspense fallback={<p className="p-10 text-muted">Loading</p>}>
              <Outlet />
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
