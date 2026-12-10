import { Download, GripVertical, Trash2 } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useToast } from "../components/Toast";
import { lpa, plural } from "../lib/format";
import type { ShortlistItem, ShortlistStatus } from "../types";

const STAGES: { status: ShortlistStatus; label: string; hint: string }[] = [
  { status: "SHORTLISTED", label: "Shortlisted", hint: "Not contacted yet" },
  { status: "CONTACTED", label: "Contacted", hint: "Talking to the placement cell" },
  { status: "DRIVE_SCHEDULED", label: "Drive scheduled", hint: "Date agreed" },
  { status: "HIRED", label: "Hired", hint: "Offers made" },
  { status: "DROPPED", label: "Dropped", hint: "Not pursuing" },
];

export default function ShortlistPage() {
  const [items, setItems] = useState<ShortlistItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState<ShortlistStatus | null>(null);
  const toast = useToast();

  useEffect(() => { api.shortlist().then(setItems).catch((e) => setError(e.message)); }, []);

  async function update(id: number, changes: Parameters<typeof api.updateShortlist>[1]) {
    const before = items;
    // Move the card straight away; the server confirms in the background.
    setItems((list) => list?.map((i) => (i.id === id ? { ...i, ...changes } as ShortlistItem : i)) ?? null);
    if (changes.status) {
      const item = items?.find((i) => i.id === id);
      const stage = STAGES.find((s) => s.status === changes.status)?.label;
      if (item && item.status !== changes.status) toast(`Moved ${item.collegeName} to ${stage}`);
    }
    try {
      const updated = await api.updateShortlist(id, changes);
      setItems((list) => list?.map((i) => (i.id === id ? updated : i)) ?? null);
    } catch (e) {
      setItems(before);
      toast((e as Error).message, "error");
    }
  }

  function drop(status: ShortlistStatus, e: React.DragEvent) {
    e.preventDefault();
    setOver(null);
    const id = Number(e.dataTransfer.getData("text/plain"));
    if (id) update(id, { status });
  }

  async function remove(item: ShortlistItem) {
    await api.removeFromShortlist(item.id);
    setItems((list) => list?.filter((i) => i.id !== item.id) ?? null);
    toast(`Removed ${item.collegeName}`);
  }

  async function exportCsv() {
    const blob = await api.exportShortlist();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "campus-shortlist.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="px-5 py-7 sm:px-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[2rem] font-bold">Shortlist</h1>
          <p className="text-ink-soft">Drag each campus from first contact to hiring day.</p>
        </div>
        {items && items.length > 0 && (
          <button className="btn btn-quiet" onClick={exportCsv}><Download size={16} /> Export CSV</button>
        )}
      </div>

      {error && <p role="alert" className="mt-5 text-warn">{error}</p>}
      {!items && !error && <p className="mt-8 text-muted">Loading your shortlist</p>}

      {items && items.length === 0 && (
        <div className="card mt-8 max-w-xl p-8">
          <h2 className="text-xl font-bold">Nothing on your shortlist yet</h2>
          <p className="mt-2 text-ink-soft">
            Search for campuses, then add the ones you want to contact. They will show up here so you can track each one.
          </p>
          <Link to="/app/search" className="btn btn-primary mt-5">Find campuses</Link>
        </div>
      )}

      {items && items.length > 0 && (
        <LayoutGroup>
        <div className="mt-7 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
          {STAGES.map((stage) => {
            const inStage = items.filter((i) => i.status === stage.status);
            return (
              <section key={stage.status} aria-labelledby={`stage-${stage.status}`}
                onDragOver={(e) => { e.preventDefault(); setOver(stage.status); }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
                onDrop={(e) => drop(stage.status, e)}
                className={`min-h-[180px] rounded-[var(--radius-card)] p-3 transition-colors ${
                  over === stage.status ? "bg-lapis-wash outline-2 outline-dashed outline-lapis/50" : "bg-line-soft/70"}`}>
                <h2 id={`stage-${stage.status}`} className="flex items-baseline justify-between px-1 text-base font-bold">
                  {stage.label} <span className="font-sans text-sm font-normal text-muted num">{inStage.length}</span>
                </h2>
                <p className="px-1 text-[0.8rem] text-muted">{stage.hint}</p>
                <ul className="mt-3 space-y-3">
                  <AnimatePresence initial={false}>
                    {inStage.map((item) => (
                      <motion.li key={item.id} layout layoutId={`card-${item.id}`}
                        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }} transition={{ type: "spring", stiffness: 420, damping: 34 }}>
                        <ShortlistCard item={item} onUpdate={update} onRemove={remove} />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            );
          })}
        </div>
        </LayoutGroup>
      )}
    </div>
  );
}

function ShortlistCard({ item, onUpdate, onRemove }: {
  item: ShortlistItem;
  onUpdate: (id: number, changes: { status?: ShortlistStatus; notes?: string; driveDate?: string }) => void;
  onRemove: (item: ShortlistItem) => void;
}) {
  const [notes, setNotes] = useState(item.notes ?? "");
  return (
    <article className="card cursor-grab p-3.5 text-sm active:cursor-grabbing" draggable
      onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(item.id)); e.dataTransfer.effectAllowed = "move"; }}>
      <div className="flex items-start justify-between gap-2">
        <GripVertical size={15} className="mt-0.5 -ml-1 shrink-0 text-muted" aria-hidden="true" />
        <Link className="flex-1 font-semibold leading-snug hover:text-lapis" draggable={false}
          to={`/app/colleges/${item.collegeId}?role=${item.roleCode}&openings=${item.openings}&offer=${item.offerLpa}`}>
          {item.collegeName}
        </Link>
        <span className="font-display text-lg font-bold leading-none num">{item.score}</span>
      </div>
      <p className="mt-1 text-muted">{item.openings} {plural(item.roleName, item.openings)} at {lpa(item.offerLpa)}</p>

      <label className="mt-3 block">
        <span className="sr-only">Stage</span>
        <select className="field py-1.5" value={item.status}
          onChange={(e) => onUpdate(item.id, { status: e.target.value as ShortlistStatus })}>
          {STAGES.map((s) => <option key={s.status} value={s.status}>{s.label}</option>)}
        </select>
      </label>
      <label className="mt-2 block">
        <span className="label mb-0.5 text-[0.78rem]">Drive date</span>
        <input type="date" className="field py-1.5" value={item.driveDate ?? ""}
          onChange={(e) => e.target.value && onUpdate(item.id, { driveDate: e.target.value })} />
      </label>
      <label className="mt-2 block">
        <span className="label mb-0.5 text-[0.78rem]">Notes</span>
        <textarea className="field min-h-[3.5rem] py-1.5" value={notes} placeholder="Placement officer, next step"
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => notes !== (item.notes ?? "") && onUpdate(item.id, { notes })} />
      </label>
      <button className="mt-2 inline-flex items-center gap-1 text-[0.8rem] text-muted hover:text-warn"
        onClick={() => onRemove(item)}>
        <Trash2 size={13} /> Remove
      </button>
    </article>
  );
}
