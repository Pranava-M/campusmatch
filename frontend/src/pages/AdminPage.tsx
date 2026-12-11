import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import type { AdminCollege, ImportResult, DirectoryStatus } from "../types";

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
  const reload = () => api.adminColleges().then(setColleges).catch(() => undefined);
  useEffect(() => { reload(); }, []);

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
      <DirectoryCard />

      <section className="card mt-7 overflow-x-auto p-6">
        <h2 className="text-lg font-bold">{colleges.length} colleges</h2>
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
            {colleges.map((c) => (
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

/** The OpenStreetMap directory of colleges without placement data: progress, and a button to fetch it again. */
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
        <h2 className="text-lg font-bold">College directory from OpenStreetMap</h2>
        <p className="mt-1 max-w-2xl text-sm text-ink-soft">
          Engineering and technical colleges across India that publish no placement figures. They appear on maps and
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
