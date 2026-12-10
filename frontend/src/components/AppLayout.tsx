import { Database, ListChecks, LogOut, Search } from "lucide-react";
import { Suspense } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import Logo from "./Logo";

const link = ({ isActive }: { isActive: boolean }) =>
  `flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-[0.95rem] transition-colors ${
    isActive ? "bg-white/12 text-white font-semibold" : "text-white/70 hover:text-white hover:bg-white/6"
  }`;

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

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
          <NavLink to="/app/search" className={link}><Search size={17} /> Find campuses</NavLink>
          <NavLink to="/app/shortlist" className={link}><ListChecks size={17} /> Shortlist</NavLink>
          {user?.role === "ADMIN" && (
            <NavLink to="/app/admin" className={link}><Database size={17} /> Campus data</NavLink>
          )}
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
        <Suspense fallback={<p className="p-10 text-muted">Loading</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
