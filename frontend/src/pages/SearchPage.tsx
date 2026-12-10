import { Box, Check, Columns3, FileText, Map as MapIcon, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import CampusMap from "../components/CampusMap";
import HiringSentence from "../components/HiringSentence";
import { ScoreBar, VerdictTag } from "../components/ScoreParts";
import { useToast } from "../components/Toast";
import { CountUp, itemVariants, listVariants } from "../lib/anim";
import { km, lpa, pct, share } from "../lib/format";
import type { CampusScore, City, Role, SearchRequest, SearchResponse } from "../types";

const DEFAULT: SearchRequest = { city: "Coimbatore", radiusKm: 40, roleCode: "FRONTEND", openings: 10, offerLpa: 6.5 };

function fromParams(p: URLSearchParams): SearchRequest | null {
  const city = p.get("city");
  const roleCode = p.get("role");
  if (!city || !roleCode) return null;
  return {
    city,
    roleCode,
    radiusKm: Number(p.get("radius") ?? 40),
    openings: Number(p.get("openings") ?? 10),
    offerLpa: Number(p.get("offer") ?? 6),
  };
}

export function detailLink(id: number, req: SearchRequest) {
  return `/app/colleges/${id}?role=${req.roleCode}&openings=${req.openings}&offer=${req.offerLpa}`;
}

type Sort = "score" | "distance" | "median";

const CampusScene = lazy(() => import("../components/CampusScene"));

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const request = useMemo(() => fromParams(params), [params]);
  const [cities, setCities] = useState<City[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [onList, setOnList] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<number | null>(null);
  const [sort, setSort] = useState<Sort>("score");
  const rowRefs = useRef(new Map<number, HTMLElement>());
  const [view, setView] = useState<"map" | "3d">("map");
  const [picked, setPicked] = useState<number[]>([]);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    Promise.all([api.cities(), api.roles(), api.shortlist()])
      .then(([c, r, s]) => {
        setCities(c);
        setRoles(r);
        setOnList(new Set(s.map((i) => `${i.collegeId}-${i.roleCode}`)));
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    setBusy(true);
    setError(null);
    api.search(request)
      .then((r) => !cancelled && setResult(r))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setBusy(false));
    return () => { cancelled = true; };
  }, [request]);

  function submit(req: SearchRequest) {
    setParams({
      city: req.city, role: req.roleCode, radius: String(req.radiusKm),
      openings: String(req.openings), offer: String(req.offerLpa),
    });
  }

  async function shortlist(c: CampusScore) {
    if (!request) return;
    try {
      await api.addToShortlist(c.collegeId, request.roleCode, request.openings, request.offerLpa);
      setOnList((s) => new Set(s).add(`${c.collegeId}-${request.roleCode}`));
      toast(`Added ${c.name} to your shortlist`);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  function togglePick(id: number) {
    setPicked((p) => p.includes(id) ? p.filter((x) => x !== id) : p.length >= 3 ? [...p.slice(1), id] : [...p, id]);
  }

  function hiringQuery(req: SearchRequest) {
    return `role=${req.roleCode}&openings=${req.openings}&offer=${req.offerLpa}`;
  }

  function focusRow(id: number) {
    setActiveId(id);
    rowRefs.current.get(id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const sorted = useMemo(() => {
    if (!result) return [];
    const list = [...result.results];
    if (sort === "distance") list.sort((a, b) => a.distanceKm - b.distanceKm);
    if (sort === "median") list.sort((a, b) => b.medianLpa - a.medianLpa);
    return list;
  }, [result, sort]);

  const ready = cities.length > 0 && roles.length > 0;

  return (
    <div>
      <section className="border-b border-line bg-surface px-5 py-7 sm:px-10">
        <p className="mb-1 text-sm text-muted">Describe the hire. Every part is editable.</p>
        {ready ? (
          <HiringSentence key={params.toString()} initial={request ?? DEFAULT} cities={cities} roles={roles}
            busy={busy} onSubmit={submit} />
        ) : (
          <p className="font-display text-2xl text-muted">{error ?? "Loading cities and roles"}</p>
        )}
        {result && (
          <p className="mt-3 max-w-3xl text-sm text-ink-soft">
            {result.role.name} draws from{" "}
            {Object.entries(result.role.branchWeights).map(([b, w], i, all) => (
              <span key={b}>
                <strong className="font-semibold text-ink">{b}</strong>
                {w < 1 && <span className="text-muted"> ({Math.round(w * 100)}% fit)</span>}
                {i < all.length - 2 ? ", " : i === all.length - 2 ? " and " : ""}
              </span>
            ))}
            . Only these branches count towards the score.
          </p>
        )}
      </section>

      {error && ready && (
        <p role="alert" className="mx-5 mt-6 rounded-md border border-warn/30 bg-warn-wash px-4 py-3 text-warn sm:mx-10">
          {error}
        </p>
      )}

      {busy && !result && <ResultsSkeleton />}

      {!request && !error && (
        <p className="px-5 py-16 text-ink-soft sm:px-10">
          Fill in the sentence and press Find campuses to rank colleges for your role and offer.
        </p>
      )}

      {result && request && (
        <div className={`grid gap-8 px-5 py-8 sm:px-10 xl:grid-cols-[minmax(0,1fr)_400px] ${busy ? "opacity-60" : ""}`}>
          <section aria-label="Ranked campuses">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <h1 className="text-[1.6rem] font-bold">
                {result.collegesFound} {result.collegesFound === 1 ? "campus" : "campuses"} within {result.radiusKm} km
                of {result.city}
              </h1>
              <div className="flex flex-wrap items-center gap-3">
              <Link to={`/app/report?city=${encodeURIComponent(request.city)}&radius=${request.radiusKm}&${hiringQuery(request)}`}
                className="btn btn-quiet py-1.5 text-sm"><FileText size={15} /> Hiring report</Link>
              <label className="flex items-center gap-2 text-sm text-ink-soft">
                Sort by
                <select className="field w-auto py-1.5" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                  <option value="score">Match score</option>
                  <option value="distance">Distance</option>
                  <option value="median">Median package</option>
                </select>
              </label>
              </div>
            </div>

            {sorted.length === 0 && (
              <p className="card p-6 text-ink-soft">
                No colleges within {result.radiusKm} km of {result.city}. Widen the radius to see more.
              </p>
            )}

            <motion.ol key={`${params.toString()}-${sort}`} className="space-y-3" variants={listVariants}
              initial="hidden" animate="show">
              {sorted.map((c, i) => (
                <motion.li key={c.collegeId} variants={itemVariants}
                  whileHover={{ y: -2, boxShadow: "0 10px 30px rgba(20,32,46,0.08)" }}
                  ref={(el) => { if (el) rowRefs.current.set(c.collegeId, el); else rowRefs.current.delete(c.collegeId); }}
                  className={`card p-5 transition-[border-color] ${activeId === c.collegeId ? "border-lapis" : ""}`}
                  onMouseEnter={() => setActiveId(c.collegeId)}>
                  <ResultRow rank={i + 1} c={c} request={request}
                    listed={onList.has(`${c.collegeId}-${request.roleCode}`)} onShortlist={() => shortlist(c)}
                    picked={picked.includes(c.collegeId)} onPick={() => togglePick(c.collegeId)} />
                </motion.li>
              ))}
            </motion.ol>
          </section>

          <AnimatePresence>
            {picked.length > 0 && (
              <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="fixed inset-x-0 bottom-5 z-[500] mx-auto flex w-fit items-center gap-4 rounded-lg bg-ink px-5 py-3 text-paper shadow-xl">
                <span className="text-sm">
                  {picked.length === 1 ? "Pick one or two more campuses to compare" : `${picked.length} campuses picked`}
                </span>
                <button className="text-sm text-paper/70 hover:text-paper" onClick={() => setPicked([])}>Clear</button>
                <button className="btn bg-marigold py-1.5 text-sm text-ink hover:bg-marigold/90" disabled={picked.length < 2}
                  onClick={() => navigate(`/app/compare?ids=${picked.join(",")}&${hiringQuery(request)}`)}>
                  <Columns3 size={15} /> Compare
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <aside className="space-y-5 xl:sticky xl:top-6 xl:self-start">
            <PlanCard result={result} request={request} />
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line-soft px-3 py-2">
                <p className="text-sm font-semibold">Where they are</p>
                <div className="relative flex rounded-md bg-line-soft p-0.5 text-sm" role="tablist" aria-label="View">
                  {(["map", "3d"] as const).map((v) => (
                    <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
                      className={`relative flex items-center gap-1.5 rounded px-2.5 py-1 ${view === v ? "text-ink" : "text-muted"}`}>
                      {view === v && <motion.span layoutId="view-pill" className="absolute inset-0 rounded bg-surface shadow-sm"
                        transition={{ type: "spring", stiffness: 500, damping: 35 }} />}
                      <span className="relative flex items-center gap-1.5">
                        {v === "map" ? <MapIcon size={14} /> : <Box size={14} />}{v === "map" ? "Map" : "3D"}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}>
                  {view === "map" ? (
                    <CampusMap center={[result.centerLatitude, result.centerLongitude]} radiusKm={result.radiusKm}
                      results={result.results} activeId={activeId} onSelect={focusRow} />
                  ) : (
                    <Suspense fallback={<div className="h-[320px] bg-line-soft/60" />}>
                      <CampusScene className="h-[320px]" radiusKm={result.radiusKm} labels={2} activeKey={activeId}
                        onSelect={(k) => focusRow(Number(k))}
                        campuses={result.results.map((c) => ({
                          key: c.collegeId, name: c.name, score: c.score, verdict: c.verdict,
                          x: (c.longitude - result.centerLongitude) * 111 * Math.cos((result.centerLatitude * Math.PI) / 180),
                          z: -(c.latitude - result.centerLatitude) * 111,
                        }))} />
                    </Suspense>
                  )}
                </motion.div>
              </AnimatePresence>
              <p className="px-4 py-2.5 text-[0.8rem] text-muted">
                Green is a strong match, blue a good one, grey fair or weak. Red means your offer is below that campus's market.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function ResultRow({ rank, c, request, listed, onShortlist, picked, onPick }: {
  rank: number; c: CampusScore; request: SearchRequest; listed: boolean; onShortlist: () => void;
  picked: boolean; onPick: () => void;
}) {
  const noPipeline = c.verdict === "NO_PIPELINE";
  return (
    <article className="grid grid-cols-[2rem_1fr_auto] gap-x-4 gap-y-3">
      <span className="font-display text-xl font-semibold text-muted num">{rank}</span>
      <div className="min-w-0">
        <h2 className="text-[1.15rem] font-semibold">
          <Link to={detailLink(c.collegeId, request)} className="hover:text-lapis hover:underline">{c.name}</Link>
        </h2>
        <p className="text-sm text-muted">
          {km(c.distanceKm)} from the centre{c.naacGrade ? `, NAAC ${c.naacGrade}` : ""}
          {c.nirfRank && c.nirfRank < 300 ? `, NIRF ${c.nirfRank > 100 ? `${c.nirfRank}-${c.nirfRank + 49}` : `#${c.nirfRank}`}` : ""}
          {c.dataLevel === "COLLEGE" && (
            <span className="ml-2 rounded bg-line-soft px-1.5 py-0.5 text-[0.75rem] text-ink-soft">College-wide data</span>
          )}
        </p>
      </div>
      <div className="text-right">
        <p className="font-display text-[2.1rem] leading-none font-bold num"><CountUp value={c.score} /></p>
        <div className="mt-1.5"><VerdictTag verdict={c.verdict} label={c.verdictLabel} /></div>
      </div>

      {!noPipeline && (
        <div className="col-start-2 col-end-4 space-y-3">
          <ScoreBar components={c.components} />
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:grid-cols-4">
            <Fact label="Placed" value={pct(c.placementPercent)} />
            <Fact label="Median package" value={lpa(c.medianLpa)} />
            <Fact label="Your offer beats" value={share(c.offerPercentile)} />
            <Fact label="Likely hires" value={`${c.expectedHires} of ${request.openings}`} />
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">{c.insights[0]}</p>
            <div className="flex gap-2">
              <label className={`btn btn-quiet cursor-pointer py-1.5 text-sm ${picked ? "border-lapis text-lapis" : ""}`}>
                <input type="checkbox" className="accent-lapis" checked={picked} onChange={onPick} /> Compare
              </label>
              <Link to={detailLink(c.collegeId, request)} className="btn btn-quiet py-1.5 text-sm">See breakdown</Link>
              <button className="btn btn-quiet py-1.5 text-sm" onClick={onShortlist} disabled={listed}>
                {listed ? <><Check size={15} /> On shortlist</> : <><Plus size={15} /> Shortlist</>}
              </button>
            </div>
          </div>
        </div>
      )}
      {noPipeline && <p className="col-start-2 col-end-4 text-sm text-muted">{c.insights[0]}</p>}
    </article>
  );
}

function ResultsSkeleton() {
  return (
    <div className="grid gap-8 px-5 py-8 sm:px-10 xl:grid-cols-[minmax(0,1fr)_400px]" aria-hidden="true">
      <div className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card space-y-3 p-5">
            <div className="flex justify-between"><div className="shimmer h-5 w-2/5 rounded" /><div className="shimmer h-8 w-12 rounded" /></div>
            <div className="shimmer h-2 w-full rounded" />
            <div className="grid grid-cols-4 gap-4">{[0, 1, 2, 3].map((j) => <div key={j} className="shimmer h-8 rounded" />)}</div>
          </div>
        ))}
      </div>
      <div className="space-y-5"><div className="card shimmer h-48" /><div className="card shimmer h-80" /></div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[0.78rem] text-muted">{label}</dt>
      <dd className="font-semibold num">{value}</dd>
    </div>
  );
}

function PlanCard({ result, request }: { result: SearchResponse; request: SearchRequest }) {
  const { plan } = result;
  const filled = Math.round((plan.covered / plan.openings) * 100);
  return (
    <section className="card p-5" aria-label="Hiring plan">
      <h2 className="text-lg font-bold">Hiring plan</h2>
      <p className="mt-1 text-sm text-ink-soft">{plan.summary}</p>
      <div className="mt-4 h-2 overflow-hidden rounded-[3px] bg-line-soft" role="img"
        aria-label={`${plan.covered} of ${plan.openings} openings covered`}>
        <motion.div className="h-full bg-good" initial={{ width: 0 }} animate={{ width: `${filled}%` }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.2 }} />
      </div>
      <p className="mt-1.5 text-[0.8rem] text-muted num">{plan.covered} of {plan.openings} openings covered</p>
      {plan.stops.length > 0 && (
        <motion.ol className="mt-4 divide-y divide-line-soft border-t border-line-soft" variants={listVariants}
          initial="hidden" animate="show">
          {plan.stops.map((s, i) => (
            <motion.li variants={itemVariants} key={s.collegeId} className="flex items-baseline gap-3 py-2.5 text-sm">
              <span className="text-muted num">{i + 1}</span>
              <Link to={detailLink(s.collegeId, request)} className="min-w-0 flex-1 truncate hover:text-lapis">{s.name}</Link>
              <span className="whitespace-nowrap font-semibold num">{s.expectedHires} {s.expectedHires === 1 ? "hire" : "hires"}</span>
            </motion.li>
          ))}
        </motion.ol>
      )}
      <p className="mt-3 text-[0.78rem] text-muted">
        Assumes about 1 in 10 interested graduates applies, clears your rounds and accepts.
      </p>
    </section>
  );
}
