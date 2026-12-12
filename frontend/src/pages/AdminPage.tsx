import { useEffect, useMemo, useState, type FormEvent } from "react";
import { api } from "../api";
import type { AdminCollege, ImportResult, DirectoryStatus, VerificationRequest } from "../types";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, ExternalLink, ShieldCheck, XCircle } from "lucide-react";
import { useToast } from "../components/Toast";

const UPLOADS = [
  {
    kind: "colleges" as const,
    title: "Colleges",
    columns: "code, name, city, state, latitude, longitude, naacGrade, nirfRank, institutionType, established",
    note: "A college with an existing code is updated. A new city is added automatically.",
  },
  {
    kind: "branch-stats" as const,
    title: "Branch placement results",
    columns: "collegeCode, branch, year, graduating, placed, medianLpa, averageLpa, highestLpa",
    note: "Branch can be CSE, IT, AI&DS, AI&ML, CSBS, ECE, EEE, MECH or CIVIL. Upload colleges first.",
  },
];

export default function AdminPage() {
  const [colleges, setColleges] = useState<AdminCollege[]>([]);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(50);
  const reload = () => api.adminColleges().then(setColleges).catch(() => undefined);
  useEffect(() => { reload(); }, []);
  // Colleges with placement data first; the 13,000 AICTE listings after them. Only a page is drawn at a time.
  const matching = useMemo(() => {
    const q = query.trim().toLowerCase();
    return colleges
      .filter((c) => !q || `${c.name} ${c.city} ${c.code}`.toLowerCase().includes(q))
      .sort((a, b) => (b.branches > 0 ? 1 : 0) - (a.branches > 0 ? 1 : 0));
  }, [colleges, query]);

  return (
    <div className="px-5 py-7 sm:px-10">
      <h1 className="text-[2rem] font-bold">Campus data</h1>
      <p className="max-w-2xl text-ink-soft">
        Upload placement figures as CSV files. Good sources are each college's placement cell and the NIRF data
        institutions publish, which gives graduates, students placed and the median salary.
      </p>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {UPLOADS.map((u) => <UploadCard key={u.kind} {...u} onDone={reload} />)}
      </div>
      <VerificationQueue />
      <DirectoryCard />

      <section className="card mt-7 overflow-x-auto p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{colleges.length.toLocaleString("en-IN")} colleges</h2>
          <input className="field w-full sm:w-72" placeholder="Search by name, city or code" value={query}
            onChange={(e) => { setQuery(e.target.value); setShown(50); }} />
        </div>
        <table className="mt-3 w-full min-w-[640px] text-sm num">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="py-2 pr-3 font-semibold">Code</th>
              <th className="py-2 pr-3 font-semibold">Name</th>
              <th className="py-2 pr-3 font-semibold">City</th>
              <th className="py-2 pr-3 font-semibold">NAAC</th>
              <th className="py-2 pr-3 font-semibold">NIRF</th>
              <th className="py-2 pr-3 text-right font-semibold">Branches</th>
              <th className="py-2 text-right font-semibold">Latest batch</th>
            </tr>
          </thead>
          <tbody>
            {matching.slice(0, shown).map((c) => (
              <tr key={c.id} className="border-b border-line-soft">
                <td className="py-2 pr-3 text-muted">{c.code}</td>
                <td className="py-2 pr-3 font-semibold">{c.name}</td>
                <td className="py-2 pr-3">{c.city}</td>
                <td className="py-2 pr-3">{c.naacGrade ?? "None"}</td>
                <td className="py-2 pr-3">{c.nirfRank ?? "Not ranked"}</td>
                <td className="py-2 pr-3 text-right">{c.branches}</td>
                <td className="py-2 text-right">{c.latestYear || "No data"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 flex items-center justify-between text-sm text-muted">
          <span>Showing {Math.min(shown, matching.length).toLocaleString("en-IN")} of {matching.length.toLocaleString("en-IN")}</span>
          {shown < matching.length && <button className="btn btn-quiet" onClick={() => setShown((n) => n + 100)}>Show 100 more</button>}
        </div>
      </section>
    </div>
  );
}

function UploadCard({ kind, title, columns, note, onDone }: (typeof UPLOADS)[number] & { onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await api.importCsv(kind, file));
      onDone();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card p-6" onSubmit={submit}>
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-1 text-sm text-ink-soft">Columns: {columns}</p>
      <p className="mt-1 text-sm text-muted">{note}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input type="file" accept=".csv,text/csv" aria-label={`${title} CSV file`} className="text-sm"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <button className="btn btn-primary" disabled={!file || busy}>{busy ? "Importing" : "Import CSV"}</button>
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-warn">{error}</p>}
      {result && (
        <div className="mt-4 rounded-md bg-line-soft p-3 text-sm" role="status">
          <p>Read {result.rowsRead} rows: {result.created} added, {result.updated} updated, {result.errors.length} skipped.</p>
          {result.errors.length > 0 && (
            <ul className="mt-2 max-h-40 list-disc overflow-y-auto pl-5 text-warn">
              {result.errors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}

/** The AICTE directory of institutes without placement data: progress, and a button to fetch it again. */
function DirectoryCard() {
  const [status, setStatus] = useState<DirectoryStatus | null>(null);
  useEffect(() => {
    let live = true;
    const tick = () => api.directory().then((s) => live && setStatus(s)).catch(() => undefined);
    tick();
    const t = setInterval(tick, 4000);
    return () => { live = false; clearInterval(t); };
  }, []);
  const running = status?.state === "running";
  return (
    <section className="card mt-5 flex flex-wrap items-center justify-between gap-4 p-6">
      <div>
        <h2 className="text-lg font-bold">College directory from AICTE</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          All AICTE-approved institutes in India (2025-26) that publish no NIRF placement figures. They appear on maps and
          in search, but are never scored. {status && <>Listed now: <strong className="num">{status.listed.toLocaleString("en-IN")}</strong>.</>}
        </p>
        {status?.message && (
          <p className={`mt-2 flex items-center gap-2 text-sm ${status.state === "failed" ? "text-warn" : "text-muted"}`}>
            {running && <span className="relative flex h-2.5 w-2.5"><span className="pulse-ring absolute inset-0 rounded-full bg-lapis" /><span className="relative h-2.5 w-2.5 rounded-full bg-lapis" /></span>}
            {status.message}
          </p>
        )}
      </div>
      <button className="btn btn-quiet" disabled={running}
        onClick={() => fetch("/api/admin/directory/import", { method: "POST", headers: { Authorization: `Bearer ${localStorage.getItem("campusmatch.token")}` } })
          .then((r) => r.json()).then(setStatus)}>
        {running ? "Fetching" : "Fetch again"}
      </button>
    </section>
  );
}

/** HR verification requests that a work-email domain could not settle on its own. */
function VerificationQueue() {
  const [queue, setQueue] = useState<{ pending: VerificationRequest[]; recent: VerificationRequest[] } | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const toast = useToast();
  const load = () => api.verifications().then(setQueue).catch(() => setQueue({ pending: [], recent: [] }));
  useEffect(() => { load(); }, []);

  async function decide(r: VerificationRequest, approve: boolean) {
    try {
      await api.decideVerification(r.userId, approve, notes[r.userId]);
      toast(approve ? `Verified ${r.fullName}` : `Declined ${r.fullName}`);
      load();
    } catch (e) { toast((e as Error).message, "error"); }
  }

  return (
    <section className="mt-8 rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line-soft px-6 py-4">
        <h2 className="section-title flex items-center gap-2"><ShieldCheck size={18} className="text-lapis" />HR verification requests</h2>
        <span className="text-sm text-muted">{queue ? `${queue.pending.length} waiting` : "Loading"}</span>
      </div>
      {queue && queue.pending.length === 0 && <p className="px-6 py-5 text-sm text-ink-soft">Nothing to review. Requests from work emails on the company's own domain are approved automatically.</p>}
      <ul className="divide-y divide-line-soft">
        <AnimatePresence initial={false}>
          {queue?.pending.map((r) => (
            <motion.li key={r.userId} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className="grid gap-4 px-6 py-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="min-w-0">
                <p className="font-semibold">{r.fullName}<span className="font-normal text-muted">{r.jobTitle ? `, ${r.jobTitle}` : ""} at {r.companyName}</span></p>
                <p className="mt-1 text-sm text-ink-soft">{r.email}{r.personalEmail && <span className="ml-2 chip bg-marigold-wash text-ink">Personal email</span>}</p>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                  {r.companyWebsite && <a className="flex items-center gap-1 text-lapis" href={/^https?:/.test(r.companyWebsite) ? r.companyWebsite : `https://${r.companyWebsite}`} target="_blank" rel="noreferrer">{r.companyWebsite}<ExternalLink size={12} /></a>}
                  {r.linkedinUrl && <a className="flex items-center gap-1 text-lapis" href={/^https?:/.test(r.linkedinUrl) ? r.linkedinUrl : `https://${r.linkedinUrl}`} target="_blank" rel="noreferrer">LinkedIn<ExternalLink size={12} /></a>}
                </div>
                {r.note && <p className="mt-2 rounded-lg bg-paper px-3 py-2 text-sm text-ink-soft">{r.note}</p>}
                {r.requestedAt && <p className="mt-2 text-[0.8rem] text-muted">Asked {new Date(r.requestedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>}
              </div>
              <div className="space-y-2">
                <input className="field text-sm" placeholder="Note to the person (optional)" value={notes[r.userId] ?? ""} onChange={(e) => setNotes({ ...notes, [r.userId]: e.target.value })} />
                <div className="flex gap-2">
                  <button className="btn btn-primary flex-1" onClick={() => decide(r, true)}><CheckCircle2 size={15} />Approve</button>
                  <button className="btn btn-quiet flex-1 text-warn" onClick={() => decide(r, false)}><XCircle size={15} />Decline</button>
                </div>
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {queue && queue.recent.length > 0 && (
        <details className="border-t border-line-soft px-6 py-4 text-sm">
          <summary className="cursor-pointer font-semibold text-ink-soft">Recently settled ({queue.recent.length})</summary>
          <ul className="mt-3 space-y-1.5">
            {queue.recent.map((r) => (
              <li key={r.userId} className="flex flex-wrap justify-between gap-2"><span>{r.fullName}, {r.companyName}</span>
                <span className={r.status === "VERIFIED" ? "text-good" : "text-warn"}>{r.status === "VERIFIED" ? "Verified" : "Declined"}{r.method === "DOMAIN" ? " by email domain" : r.method === "ADMIN" ? " by admin" : ""}</span></li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
