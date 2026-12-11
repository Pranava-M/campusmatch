import { ArrowRight, CalendarDays, ChevronDown, Download, GripVertical, LayoutGrid, Route, Rows3, Search, StickyNote, Trash2 } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import PageHeader from "../components/PageHeader";
import { useToast } from "../components/Toast";
import { lpa, plural } from "../lib/format";
import type { ShortlistItem, ShortlistStatus } from "../types";

export const STAGES: { status: ShortlistStatus; label: string; hint: string; color: string }[] = [
  { status: "SHORTLISTED", label: "Shortlisted", hint: "Not contacted yet", color: "#8a97a8" },
  { status: "CONTACTED", label: "Contacted", hint: "Talking to the placement cell", color: "#2f55c4" },
  { status: "DRIVE_SCHEDULED", label: "Drive scheduled", hint: "Date agreed", color: "#7c5cc4" },
  { status: "HIRED", label: "Hired", hint: "Offers made", color: "#148f77" },
  { status: "DROPPED", label: "Dropped", hint: "Not pursuing", color: "#c8492f" },
];
const STAGE = Object.fromEntries(STAGES.map((s) => [s.status, s])) as Record<ShortlistStatus, (typeof STAGES)[number]>;
const NEXT: Partial<Record<ShortlistStatus, ShortlistStatus>> = {
  SHORTLISTED: "CONTACTED", CONTACTED: "DRIVE_SCHEDULED", DRIVE_SCHEDULED: "HIRED",
};

type Changes = { status?: ShortlistStatus; notes?: string; driveDate?: string };

export function ScoreRing({ score, size = 40, color = "var(--color-lapis)" }: { score: number; size?: number; color?: string }) {
  const r = size / 2 - 3.5, c = 2 * Math.PI * r;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={3} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - score / 100) }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
      </svg>
      <span className="absolute font-display text-[0.86rem] font-semibold num">{score}</span>
    </span>
  );
}

function shortDate(iso: string) {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function PipelinePage() {
  const [items, setItems] = useState<ShortlistItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState<ShortlistStatus | null>(null);
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("all");
  const [view, setView] = useState<"board" | "table">("board");
  const toast = useToast();

  useEffect(() => { api.shortlist().then(setItems).catch((e) => setError(e.message)); }, []);

  const roles = useMemo(() => [...new Map((items ?? []).map((i) => [i.roleCode, i.roleName])).entries()], [items]);
  const shown = useMemo(() => (items ?? []).filter((i) =>
    (role === "all" || i.roleCode === role) &&
    (!query || `${i.collegeName} ${i.city}`.toLowerCase().includes(query.toLowerCase()))), [items, role, query]);

  async function update(id: number, changes: Changes) {
    const before = items;
    const item = items?.find((i) => i.id === id);
    setItems((list) => list?.map((i) => (i.id === id ? { ...i, ...changes } as ShortlistItem : i)) ?? null);
    if (changes.status && item && item.status !== changes.status) toast(`Moved ${item.collegeName} to ${STAGE[changes.status].label}`);
    try {
      const updated = await api.updateShortlist(id, changes);
      setItems((list) => list?.map((i) => (i.id === id ? updated : i)) ?? null);
    } catch (e) {
      setItems(before);
      toast((e as Error).message, "error");
    }
  }

  async function remove(item: ShortlistItem) {
    try {
      await api.removeFromShortlist(item.id);
      setItems((list) => list?.filter((i) => i.id !== item.id) ?? null);
      toast(`Removed ${item.collegeName}`);
    } catch (e) { toast((e as Error).message, "error"); }
  }

  async function exportCsv() {
    const blob = await api.exportShortlist();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "campus-pipeline.csv"; a.click();
    URL.revokeObjectURL(url);
  }

  const active = (items ?? []).filter((i) => i.status !== "DROPPED");
  const openings = active.reduce((s, i) => s + i.openings, 0);

  return (
    <div className="page">
      <PageHeader kicker="Hiring" title="Pipeline"
        actions={items && items.length > 0 && (
          <>
            <div className="seg" role="group" aria-label="View">
              {([["board", "Board", LayoutGrid], ["table", "Table", Rows3]] as const).map(([v, label, Icon]) => (
                <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className="flex items-center gap-1.5">
                  {view === v && <motion.span layoutId="pipe-view" className="absolute inset-0 rounded-[8px] bg-surface shadow-[var(--shadow-card)]" />}
                  <span className="relative flex items-center gap-1.5"><Icon size={14} />{label}</span>
                </button>
              ))}
            </div>
            <Link to="/app/planner" className="btn btn-quiet"><Route size={16} /> Plan drives</Link>
            <button className="btn btn-quiet" onClick={exportCsv}><Download size={16} /> Export</button>
          </>
        )}>
        {items && items.length > 0
          ? <>{active.length} active {plural("campus", active.length)} covering {openings} openings. Drag a card to another stage, or press the arrow to move it on.</>
          : "Every campus you add from a search lands here, so you can follow it from first call to offers."}
      </PageHeader>

      {error && <p role="alert" className="mt-6 text-warn">{error}</p>}
      {!items && !error && <div className="mt-10 grid gap-4 md:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="shimmer h-72 rounded-2xl" />)}</div>}

      {items && items.length === 0 && (
        <div className="mt-10 max-w-xl rounded-2xl border border-dashed border-line p-10">
          <h2 className="section-title">Nothing in your pipeline yet</h2>
          <p className="mt-2 text-ink-soft">Search for campuses and press Shortlist on the ones you want to contact.</p>
          <Link to="/app/search" className="btn btn-primary mt-6">Find campuses</Link>
        </div>
      )}

      {items && items.length > 0 && (
        <>
          <Funnel items={items} />

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <label className="relative min-w-[220px] flex-1 sm:max-w-xs">
              <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
              <input className="field pl-9" placeholder="Search colleges or cities" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <select className="field w-auto" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
              <option value="all">All roles</option>
              {roles.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
            {(query || role !== "all") && <p className="text-sm text-muted">{shown.length} of {items.length} shown</p>}
          </div>

          {view === "board" ? (
            <LayoutGroup>
              <div className="-mx-1 mt-5 flex gap-4 overflow-x-auto px-1 pb-3">
                {STAGES.map((stage) => {
                  const inStage = shown.filter((i) => i.status === stage.status);
                  return (
                    <section key={stage.status} aria-labelledby={`stage-${stage.status}`}
                      onDragOver={(e) => { e.preventDefault(); setOver(stage.status); }}
                      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
                      onDrop={(e) => { e.preventDefault(); setOver(null); const id = Number(e.dataTransfer.getData("text/plain")); if (id) update(id, { status: stage.status }); }}
                      className={`min-h-[260px] w-[264px] shrink-0 rounded-2xl p-2.5 transition-colors duration-200 2xl:w-auto 2xl:flex-1 ${over === stage.status ? "bg-lapis-wash outline-2 outline-dashed outline-lapis/50" : "bg-line-soft/55"}`}>
                      <div className="flex items-center justify-between px-1.5 pt-1">
                        <h2 id={`stage-${stage.status}`} className="flex items-center gap-2 text-[0.95rem] font-semibold">
                          <span className="h-2 w-2 rounded-full" style={{ background: stage.color }} />{stage.label}
                        </h2>
                        <span className="text-sm text-muted num">{inStage.length}</span>
                      </div>
                      <p className="px-1.5 text-[0.8rem] text-muted">{inStage.reduce((s, i) => s + i.openings, 0)} openings</p>
                      <ul className="mt-3 space-y-2.5">
                        <AnimatePresence initial={false}>
                          {inStage.map((item) => (
                            <motion.li key={item.id} layout layoutId={`card-${item.id}`}
                              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }}
                              transition={{ type: "spring", stiffness: 420, damping: 36 }}>
                              <PipelineCard item={item} onUpdate={update} onRemove={remove} />
                            </motion.li>
                          ))}
                        </AnimatePresence>
                        {inStage.length === 0 && <li className="rounded-xl border border-dashed border-line px-3 py-6 text-center text-[0.82rem] text-muted">Drop a campus here</li>}
                      </ul>
                    </section>
                  );
                })}
              </div>
            </LayoutGroup>
          ) : (
            <PipelineTable items={shown} onUpdate={update} />
          )}
        </>
      )}
    </div>
  );
}

function Funnel({ items }: { items: ShortlistItem[] }) {
  const forward = STAGES.slice(0, 4);
  // A campus that reached a later stage has also passed the earlier ones.
  const reached = forward.map((_, i) => items.filter((it) => {
    const at = forward.findIndex((f) => f.status === it.status);
    return at >= i;
  }).length);
  const max = Math.max(1, reached[0]);
  const dropped = items.filter((i) => i.status === "DROPPED").length;
  return (
    <div className="mt-9 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-5">
      {forward.map((s, i) => (
        <div key={s.status} className="bg-surface p-4">
          <p className="text-[0.82rem] text-muted">{i === 0 ? "In pipeline" : `Reached ${s.label.toLowerCase()}`}</p>
          <p className="stat-value mt-2">{reached[i]}</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line-soft">
            <motion.div className="h-full rounded-full" style={{ background: s.color }} initial={{ width: 0 }}
              animate={{ width: `${(reached[i] / max) * 100}%` }} transition={{ duration: 0.8, delay: 0.1 * i, ease: [0.16, 1, 0.3, 1] }} />
          </div>
          {i > 0 && <p className="mt-2 text-[0.78rem] text-muted num">{reached[i - 1] ? Math.round((reached[i] / reached[i - 1]) * 100) : 0}% of previous stage</p>}
        </div>
      ))}
      <div className="bg-surface p-4">
        <p className="text-[0.82rem] text-muted">Dropped</p>
        <p className="stat-value mt-2 text-warn">{dropped}</p>
        <p className="mt-5 text-[0.78rem] text-muted">Kept for the record, not counted above.</p>
      </div>
    </div>
  );
}

function PipelineCard({ item, onUpdate, onRemove }: { item: ShortlistItem; onUpdate: (id: number, c: Changes) => void; onRemove: (i: ShortlistItem) => void }) {
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(item.notes ?? "");
  const stage = STAGE[item.status];
  const next = NEXT[item.status];
  return (
    <article draggable className="group cursor-grab rounded-xl border border-line bg-surface p-3 text-sm shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-lift)] active:cursor-grabbing"
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(item.id)); e.dataTransfer.effectAllowed = "move"; }}>
      <div className="flex items-start gap-2.5">
        <ScoreRing score={item.score} size={38} color={stage.color} />
        <div className="min-w-0 flex-1">
          <Link draggable={false} className="line-clamp-2 font-semibold leading-snug hover:text-lapis"
            to={`/app/colleges/${item.collegeId}?role=${item.roleCode}&openings=${item.openings}&offer=${item.offerLpa}`}>
            {item.collegeName}
          </Link>
          <p className="mt-0.5 truncate text-[0.8rem] text-muted">{item.city}</p>
        </div>
        <GripVertical size={15} className="mt-0.5 shrink-0 text-line opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-muted" aria-hidden="true" />
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="chip max-w-full"><span className="truncate">{item.openings} × {item.roleName}</span></span>
        <span className="chip bg-marigold-wash text-ink">{lpa(item.offerLpa)}</span>
        {item.driveDate && <span className="chip"><CalendarDays size={12} />{shortDate(item.driveDate)}</span>}
        {item.notes && !open && <span className="chip" title={item.notes}><StickyNote size={12} />Note</span>}
      </div>
      <div className="mt-2.5 flex items-center justify-between border-t border-line-soft pt-2">
        <button className="flex items-center gap-1 text-[0.8rem] text-muted hover:text-ink" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          Details <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {next && (
          <button className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[0.8rem] font-semibold text-lapis hover:bg-lapis-wash"
            onClick={() => onUpdate(item.id, { status: next })} title={`Move to ${STAGE[next].label}`}>
            {STAGE[next].label} <ArrowRight size={13} />
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22 }} className="overflow-hidden">
            <div className="space-y-2 pt-2.5">
              <select className="field py-1.5 text-sm" value={item.status} aria-label="Stage"
                onChange={(e) => onUpdate(item.id, { status: e.target.value as ShortlistStatus })}>
                {STAGES.map((s) => <option key={s.status} value={s.status}>{s.label}</option>)}
              </select>
              <input type="date" className="field py-1.5 text-sm" aria-label="Drive date" value={item.driveDate ?? ""}
                onChange={(e) => e.target.value && onUpdate(item.id, { driveDate: e.target.value })} />
              <textarea className="field min-h-[3.5rem] py-1.5 text-sm" value={notes} placeholder="Placement officer, next step" aria-label="Notes"
                onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== (item.notes ?? "") && onUpdate(item.id, { notes })} />
              <button className="inline-flex items-center gap-1 text-[0.8rem] text-muted hover:text-warn" onClick={() => onRemove(item)}>
                <Trash2 size={13} /> Remove from pipeline
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

function PipelineTable({ items, onUpdate }: { items: ShortlistItem[]; onUpdate: (id: number, c: Changes) => void }) {
  const [sort, setSort] = useState<"score" | "openings" | "offer" | "date">("score");
  const rows = [...items].sort((a, b) =>
    sort === "score" ? b.score - a.score : sort === "openings" ? b.openings - a.openings :
    sort === "offer" ? b.offerLpa - a.offerLpa : (a.driveDate ?? "9999").localeCompare(b.driveDate ?? "9999"));
  const head = (key: typeof sort, label: string) => (
    <th className="px-4 py-3 font-medium"><button className={sort === key ? "text-ink" : "hover:text-ink"} onClick={() => setSort(key)}>{label}{sort === key ? " ↓" : ""}</button></th>
  );
  return (
    <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="border-b border-line text-[0.82rem] text-muted">
          <tr><th className="px-4 py-3 font-medium">College</th><th className="px-4 py-3 font-medium">Role</th>{head("score", "Score")}{head("openings", "Openings")}{head("offer", "Offer")}{head("date", "Drive date")}<th className="px-4 py-3 font-medium">Stage</th></tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <motion.tr layout key={i.id} className="border-b border-line-soft last:border-0 hover:bg-line-soft/40">
              <td className="px-4 py-3"><Link className="font-semibold hover:text-lapis" to={`/app/colleges/${i.collegeId}?role=${i.roleCode}&openings=${i.openings}&offer=${i.offerLpa}`}>{i.collegeName}</Link><p className="text-[0.8rem] text-muted">{i.city}</p></td>
              <td className="px-4 py-3 text-ink-soft">{i.roleName}</td>
              <td className="px-4 py-3 font-semibold num">{i.score}</td>
              <td className="px-4 py-3 num">{i.openings}</td>
              <td className="px-4 py-3 num">{lpa(i.offerLpa)}</td>
              <td className="px-4 py-3 text-ink-soft num">{i.driveDate ? shortDate(i.driveDate) : "None"}</td>
              <td className="px-4 py-3">
                <select className="field w-auto py-1 text-sm" value={i.status} aria-label={`Stage for ${i.collegeName}`}
                  style={{ borderLeft: `3px solid ${STAGE[i.status].color}` }}
                  onChange={(e) => onUpdate(i.id, { status: e.target.value as ShortlistStatus })}>
                  {STAGES.map((s) => <option key={s.status} value={s.status}>{s.label}</option>)}
                </select>
              </td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
