import { Building2, Compass, CornerDownLeft, FileText, ListChecks, MapPin, Search, Sparkles, Gauge, IndianRupee, Map as MapIcon, Route as RouteIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import type { City, CollegeSummary, Role } from "../types";

interface Item {
  id: string;
  group: "Go to" | "Colleges" | "Cities" | "Roles";
  label: string;
  hint?: string;
  icon: ReactNode;
  run: () => void;
}

/** "Indian Institute of Technology Madras" -> "iitm", so people can type the short names they use. */
function acronym(name: string) {
  return name.split(/[\s(),.-]+/).filter((w) => w && !/^(of|and|the|for|&|in|at)$/i.test(w))
    .map((w) => w[0]).join("").toLowerCase();
}

/** Ctrl+K (or Cmd+K) anywhere in the app: jump to a page, a college, or start a search for a city or role. */
export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);
  const [colleges, setColleges] = useState<CollegeSummary[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const loaded = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("campusmatch:palette", onOpen);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("campusmatch:palette", onOpen); };
  }, []);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setIndex(0);
    setTimeout(() => input.current?.focus(), 30);
    if (loaded.current) return;
    loaded.current = true;
    api.explore().then(setColleges).catch(() => undefined);
    api.cities().then(setCities).catch(() => undefined);
    api.roles().then(setRoles).catch(() => undefined);
  }, [open]);

  const items = useMemo(() => {
    const go = (path: string) => () => { setOpen(false); navigate(path); };
    const pages: Item[] = [
      { id: "p-dash", group: "Go to", label: "Home dashboard", icon: <Gauge size={16} />, run: go("/app/home") },
      { id: "p-search", group: "Go to", label: "Find campuses", icon: <Search size={16} />, run: go("/app/search") },
      { id: "p-pipe", group: "Go to", label: "Pipeline", icon: <ListChecks size={16} />, run: go("/app/pipeline") },
      { id: "p-plan", group: "Go to", label: "Drive planner", icon: <RouteIcon size={16} />, run: go("/app/planner") },
      { id: "p-salary", group: "Go to", label: "Salary benchmark", icon: <IndianRupee size={16} />, run: go("/app/salary") },
      { id: "p-talent", group: "Go to", label: "Talent map", icon: <MapIcon size={16} />, run: go("/app/talent") },
      { id: "p-explore", group: "Go to", label: "Explore colleges", icon: <Compass size={16} />, run: go("/app/explore") },
      { id: "p-home", group: "Go to", label: "Landing page", icon: <Sparkles size={16} />, run: go("/") },
    ];
    const text = q.trim().toLowerCase();
    if (!text) return pages;
    const match = (s: string) => s.toLowerCase().includes(text) || acronym(s).startsWith(text);
    const out: Item[] = pages.filter((p) => match(p.label));
    colleges.filter((c) => match(c.name) || match(c.city)).slice(0, 6).forEach((c) => out.push({
      id: `c-${c.id}`, group: "Colleges", label: c.name, hint: `${c.city}, ${c.state}`, icon: <Building2 size={16} />,
      run: go(`/app/colleges/${c.id}`),
    }));
    cities.filter((c) => match(c.name)).sort((a, b) => b.colleges - a.colleges).slice(0, 5).forEach((c) => out.push({
      id: `t-${c.name}`, group: "Cities", label: `Find campuses near ${c.name}`,
      hint: c.colleges ? `${c.colleges} with data` : c.state, icon: <MapPin size={16} />,
      run: go(`/app/search?city=${encodeURIComponent(c.name)}&role=FULLSTACK&radius=60&openings=10&offer=6.5`),
    }));
    roles.filter((r) => match(r.name) || match(r.category)).slice(0, 5).forEach((r) => out.push({
      id: `r-${r.code}`, group: "Roles", label: `Hire ${r.name}s`, hint: r.category, icon: <FileText size={16} />,
      run: go(`/app/search?city=Bengaluru&role=${r.code}&radius=60&openings=10&offer=7`),
    }));
    return out;
  }, [q, colleges, cities, roles, navigate]);

  useEffect(() => setIndex(0), [q]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(items.length - 1, i + 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(0, i - 1)); }
    if (e.key === "Enter") items[index]?.run();
  }

  let lastGroup = "";
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[2000] flex items-start justify-center bg-ink-deep/40 px-4 pt-[12vh] backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)}>
          <motion.div role="dialog" aria-label="Command palette" onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: -16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }} transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface" style={{ boxShadow: "var(--shadow-float)" }}>
            <div className="flex items-center gap-3 border-b border-line-soft px-4">
              <Search size={18} className="text-muted" />
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown}
                placeholder="Search colleges, cities, roles or pages" aria-label="Search"
                className="w-full bg-transparent py-4 text-[1.02rem] outline-none placeholder:text-muted" />
              <kbd className="rounded border border-line px-1.5 py-0.5 text-[0.7rem] text-muted">Esc</kbd>
            </div>
            <ul className="max-h-[52vh] overflow-y-auto p-2" role="listbox">
              {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">Nothing matches "{q}".</li>}
              {items.map((it, i) => {
                const header = it.group !== lastGroup ? it.group : null;
                lastGroup = it.group;
                return (
                  <li key={it.id}>
                    {header && <p className="px-3 pt-3 pb-1 text-[0.72rem] font-semibold text-muted">{header}</p>}
                    <button role="option" aria-selected={i === index} onMouseEnter={() => setIndex(i)} onClick={it.run}
                      className="relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm">
                      {i === index && <motion.span layoutId="palette-active" className="absolute inset-0 rounded-lg bg-lapis-wash"
                        transition={{ type: "spring", stiffness: 600, damping: 40 }} />}
                      <span className="relative text-lapis">{it.icon}</span>
                      <span className="relative min-w-0 flex-1 truncate font-medium">{it.label}</span>
                      {it.hint && <span className="relative shrink-0 text-[0.78rem] text-muted">{it.hint}</span>}
                      {i === index && <CornerDownLeft size={14} className="relative text-muted" />}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="flex gap-4 border-t border-line-soft px-4 py-2 text-[0.72rem] text-muted">
              <span>↑↓ to move</span><span>Enter to open</span><span>Ctrl K to close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
