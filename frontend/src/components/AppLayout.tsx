import { Compass, Database, ListChecks, LogOut, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import Contours from "./Contours";
import Logo from "./Logo";

function NavItem({ to, children }: { to: string; children: ReactNode }) {
  return (
    <NavLink to={to} className={({ isActive }) =>
      `group relative flex shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-[0.95rem] transition-colors ${
        isActive ? "font-semibold text-white" : "text-white/65 hover:text-white"}`}>
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span layoutId="nav-active"
              className="absolute inset-0 rounded-lg bg-gradient-to-r from-white/14 to-white/4 ring-1 ring-white/10"
              transition={{ type: "spring", stiffness: 500, damping: 38 }}>
              <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-marigold" />
            </motion.span>
          )}
          <span className="relative flex items-center gap-3">{children}</span>
        </>
      )}
    </NavLink>
  );
}

function initials(name?: string) {
  return (name ?? "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="relative flex flex-col overflow-hidden bg-ink-deep px-4 py-4 text-white lg:sticky lg:top-0 lg:h-screen lg:py-6">
        <div className="absolute inset-x-0 bottom-0 hidden h-[55%] text-lapis-glow lg:block">
          <Contours seed={3} rings={11} cx={0.2} cy={1.05} opacity={0.22} />
        </div>
        <div className="relative flex items-center justify-between lg:block">
          <NavLink to="/" className="px-2"><Logo light /></NavLink>
          <button className="text-white/70 hover:text-white lg:hidden" onClick={() => { signOut(); navigate("/"); }}>
            Sign out
          </button>
        </div>
        <p className="relative mt-10 hidden px-3 text-[0.75rem] font-semibold text-white/40 lg:block">Campus hiring</p>
        <nav className="relative mt-4 flex gap-1 overflow-x-auto lg:mt-2 lg:flex-col" aria-label="Main">
          <NavItem to="/app/search"><Search size={17} /> Find campuses</NavItem>
          <NavItem to="/app/explore"><Compass size={17} /> Explore India</NavItem>
          <NavItem to="/app/shortlist"><ListChecks size={17} /> Shortlist</NavItem>
          {user?.role === "ADMIN" && <NavItem to="/app/admin"><Database size={17} /> Campus data</NavItem>}
        </nav>
        <div className="relative mt-auto hidden rounded-xl bg-white/6 p-3 ring-1 ring-white/10 backdrop-blur lg:block">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-lapis-glow to-lapis text-sm font-bold">
              {initials(user?.fullName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user?.fullName}</p>
              <p className="truncate text-[0.78rem] text-white/55">{user?.companyName}</p>
            </div>
          </div>
          <button className="mt-3 flex w-full items-center gap-2 rounded-md px-1 text-sm text-white/65 hover:text-white"
            onClick={() => { signOut(); navigate("/"); }}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </aside>
      <main className="min-w-0">
        <AnimatePresence mode="wait">
          <motion.div key={location.pathname} initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -8, filter: "blur(2px)" }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}>
            <Suspense fallback={<p className="p-10 text-muted">Loading</p>}>
              <Outlet />
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
