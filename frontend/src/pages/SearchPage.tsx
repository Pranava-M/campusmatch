import { ArrowRight, Award, Box, Check, Columns3, FileText, Info, Lightbulb, Map as MapIcon, MapPin, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { rememberSearch } from "../lib/recent";
import { themeColors, useTheme } from "../lib/theme";
import CampusMap from "../components/CampusMap";
import HiringSentence from "../components/HiringSentence";
import Contours from "../components/Contours";
import ScoreDial from "../components/ScoreDial";
import { VERDICT_COLOR, VerdictTag } from "../components/ScoreParts";
import { useToast } from "../components/Toast";
import { CountUp, itemVariants, listVariants } from "../lib/anim";
import { km, lpa, pct, plural, share } from "../lib/format";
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
  const [theme] = useTheme();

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
      .then((r) => { if (cancelled) return; setResult(r); rememberSearch(request, r); })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setBusy(false));
    return () => { cancelled = true; };
  }, [request]);

  function submit(req: SearchRequest, replace = false) {
    setParams({
      city: req.city, role: req.roleCode, radius: String(req.radiusKm),
      openings: String(req.openings), offer: String(req.offerLpa),
    }, { replace });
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
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div className="absolute inset-0 text-lapis [mask-image:linear-gradient(90deg,transparent_25%,black_70%)]">
          <Contours className="drift" key={request?.city ?? "none"} seed={seedOf(request?.city ?? "Coimbatore")} cx={0.84} cy={0.55} opacity={0.13} />
        </div>
        <div className="relative px-5 pt-7 pb-6 sm:px-10">
          <p className="eyebrow">Describe the hire. Every part is editable.</p>
          {ready ? (
            <HiringSentence key={params.toString()} initial={request ?? DEFAULT} cities={cities} roles={roles}
              busy={busy} onSubmit={submit} />
          ) : (
            <p className="font-display text-2xl text-muted">{error ?? "Loading cities and roles"}</p>
          )}
          {result && <BranchChips weights={result.role.branchWeights} roleName={result.role.name} />}
        </div>
      </section>

      {error && ready && (
        <p role="alert" className="mx-5 mt-6 rounded-lg border border-warn/30 bg-warn-wash px-4 py-3 text-warn sm:mx-10">
          {error}
        </p>
      )}

      {busy && !result && <ResultsSkeleton />}

      {!request && !error && ready && <QuickStart roles={roles} onPick={submit} />}

      {result && request && (
        <div className={`px-5 py-7 transition-opacity sm:px-10 ${busy ? "opacity-60" : ""}`}>
          <SummaryStrip result={result} />
          <OfferWhatIf key={`${request.city}-${request.roleCode}-${request.radiusKm}`} result={result}
            onChange={(offer) => submit({ ...request, offerLpa: offer }, true)} />

          <div className="mt-7 grid gap-8 xl:grid-cols-[minmax(0,1fr)_400px]">
          <section aria-label="Ranked campuses" className="min-w-0">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <h1 className="text-[1.6rem] font-bold">
                {result.collegesFound} {result.collegesFound === 1 ? "campus" : "campuses"} within {result.radiusKm} km
                of {result.city}
              </h1>
              <div className="flex flex-wrap items-center gap-3">
                <Link to={`/app/report?city=${encodeURIComponent(request.city)}&radius=${request.radiusKm}&${hiringQuery(request)}`}
                  className="btn btn-quiet py-1.5 text-sm"><FileText size={15} /> Hiring report</Link>
                <SortTabs value={sort} onChange={setSort} />
              </div>
            </div>

            {sorted.length === 0 && (
              <div className="card relative overflow-hidden p-8 text-ink-soft">
                <div className="absolute inset-0 text-lapis"><Contours seed={11} opacity={0.1} cx={0.8} /></div>
                <p className="relative">No colleges within {result.radiusKm} km of {result.city}. Widen the radius to see more.</p>
              </div>
            )}

            <motion.ol key={`${request.city}-${request.roleCode}-${request.radiusKm}-${request.openings}-${sort}`} className="space-y-4" variants={listVariants}
              initial="hidden" animate="show">
              {sorted.map((c, i) => (
                <motion.li key={c.collegeId} variants={itemVariants} layout
                  ref={(el) => { if (el) rowRefs.current.set(c.collegeId, el); else rowRefs.current.delete(c.collegeId); }}
                  className={`group card card-lift relative overflow-hidden p-5 sm:p-6 ${
                    activeId === c.collegeId ? "border-lapis/50" : ""} ${picked.includes(c.collegeId) ? "ring-2 ring-lapis/50" : ""}`}
                  onMouseEnter={() => setActiveId(c.collegeId)}>
                  <span className={`absolute top-0 bottom-0 left-0 w-1 origin-top transition-transform duration-300 ${
                    activeId === c.collegeId ? "scale-y-100" : "scale-y-0 group-hover:scale-y-100"}`}
                    style={{ background: VERDICT_COLOR[c.verdict] }} />
                  <ResultRow rank={i + 1} c={c} request={request}
                    listed={onList.has(`${c.collegeId}-${request.roleCode}`)} onShortlist={() => shortlist(c)}
                    picked={picked.includes(c.collegeId)} onPick={() => togglePick(c.collegeId)} />
                </motion.li>
              ))}
            </motion.ol>
            {(result.listedFound ?? 0) > 0 && <ListedNearby result={result} />}
          </section>

          <AnimatePresence>
            {picked.length > 0 && (
              <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="fixed inset-x-0 bottom-6 z-[500] mx-auto flex w-fit items-center gap-4 rounded-2xl bg-ink-deep/92 py-2.5 pr-2.5 pl-4 text-paper ring-1 ring-white/10 backdrop-blur"
                style={{ boxShadow: "var(--shadow-float)" }}>
                <div className="flex -space-x-2">
                  {picked.map((id) => {
                    const c = result.results.find((x) => x.collegeId === id);
                    return c ? (
                      <motion.span key={id} layout initial={{ scale: 0 }} animate={{ scale: 1 }}
                        className="grid h-8 w-8 place-items-center rounded-full bg-surface text-[0.8rem] font-bold text-ink ring-2 ring-ink-deep num"
                        title={c.name}>{c.score}</motion.span>
                    ) : null;
                  })}
                </div>
                <span className="text-sm">
                  {picked.length === 1 ? "Pick one or two more to compare" : `${picked.length} campuses picked`}
                </span>
                <button className="text-sm text-paper/60 hover:text-paper" onClick={() => setPicked([])}>Clear</button>
                <button className="btn bg-marigold py-1.5 text-sm text-ink hover:bg-[#f5b42e]" disabled={picked.length < 2}
                  onClick={() => navigate(`/app/compare?ids=${picked.join(",")}&${hiringQuery(request)}`)}>
                  <Columns3 size={15} /> Compare
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <aside className="min-w-0 space-y-5 xl:sticky xl:top-6 xl:self-start">
            <PlanCard result={result} request={request} />
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-line-soft px-4 py-2.5">
                <p className="text-sm font-semibold">Where they are</p>
                <div className="relative flex rounded-lg bg-line-soft p-0.5 text-sm" role="tablist" aria-label="View">
                  {(["map", "3d"] as const).map((v) => (
                    <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
                      className={`relative flex items-center gap-1.5 rounded-md px-2.5 py-1 ${view === v ? "text-ink" : "text-muted"}`}>
                      {view === v && <motion.span layoutId="view-pill" className="absolute inset-0 rounded-md bg-surface shadow-sm"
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
                      results={result.results} activeId={activeId} onSelect={focusRow} listed={result.listed} />
                  ) : (
                    <Suspense fallback={<div className="h-[320px] bg-line-soft/60" />}>
                      <CampusScene className="h-[320px]" background={themeColors(theme).surface} radiusKm={result.radiusKm} labels={2} activeKey={activeId}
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
              <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-3 text-[0.78rem] text-muted">
                {([["STRONG", "Strong"], ["GOOD", "Good"], ["FAIR", "Fair or weak"], ["OFFER_BELOW_MARKET", "Offer below market"]] as const)
                  .map(([v, label]) => (
                    <span key={v} className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: VERDICT_COLOR[v] }} />{label}
                    </span>
                  ))}
              </div>
            </div>
          </aside>
          </div>
        </div>
      )}
    </div>
  );
}

/** Drag to try a different offer: results re-rank live and the rows glide to their new places. */
function OfferWhatIf({ result, onChange }: { result: SearchResponse; onChange: (offer: number) => void }) {
  const [value, setValue] = useState(result.offerLpa);
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef(false);
  // Follow the URL only when the person is not in the middle of dragging
  useEffect(() => { if (!pending.current) setValue(result.offerLpa); }, [result.offerLpa]);
  const medians = result.results.filter((c) => c.verdict !== "NO_PIPELINE").map((c) => c.medianLpa);
  // A fixed range for this city and role, so the thumb never jumps while it is being dragged
  const [max] = useState(() => Math.max(20, Math.ceil(Math.max(...medians, 4) * 2.5)));
  const ready = result.results.filter((c) => c.offerPercentile >= 0.5 && c.verdict !== "NO_PIPELINE").length;
  function set(v: number) {
    setValue(v);
    pending.current = true;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { pending.current = false; onChange(v); }, 320);
  }
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
      className="card mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
      <div className="min-w-[180px]">
        <p className="eyebrow">What if you offered</p>
        <p className="font-display text-[1.6rem] leading-tight font-bold text-[#a86f00] num">
          <motion.span key={value} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="inline-block">
            {value.toFixed(1)}
          </motion.span> <span className="text-base text-muted">LPA</span>
        </p>
      </div>
      <div className="min-w-[240px] flex-1">
        <input type="range" className="offer-slider w-full" min={2} max={max} step={0.5} value={value}
          aria-label="Try a different offer in lakhs per annum" onChange={(e) => set(Number(e.target.value))} />
        <div className="mt-1 flex justify-between text-[0.72rem] text-muted num"><span>2 LPA</span><span>{max} LPA</span></div>
      </div>
      <p className="text-sm text-ink-soft">
        Beats the median at <span className="font-semibold text-ink num">{ready}</span> of {medians.length} campuses.
        Drag and watch the ranking change.
      </p>
    </motion.div>
  );
}

function ListedNearby({ result }: { result: SearchResponse }) {
  const [open, setOpen] = useState(false);
  const listed = result.listed ?? [];
  const shown = open ? listed : listed.slice(0, 6);
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
      className="card relative mt-6 overflow-hidden p-5" aria-label="Other campuses in range">
      <div className="absolute inset-0 text-lapis"><Contours seed={77} rings={8} cx={1} cy={0} opacity={0.1} animate={false} /></div>
      <div className="relative flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">
          {result.listedFound} more {result.listedFound === 1 ? "campus" : "campuses"} in range
        </h2>
        <p className="text-sm text-muted">AICTE-approved institutes. They publish no NIRF placement figures, so they are not scored.</p>
      </div>
      <motion.ul layout className="relative mt-4 grid gap-2 sm:grid-cols-2">
        <AnimatePresence initial={false}>
          {shown.map((l, i) => (
            <motion.li key={l.id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }} transition={{ delay: Math.min(i, 10) * 0.02 }}
              className="flex items-center justify-between gap-3 rounded-lg border border-line-soft bg-paper/70 px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{l.name}</p>
                <p className="truncate text-[0.78rem] text-muted">{l.institutionType ?? "College"}, {l.city}{l.programs ? ` · ${l.programs.split("; ").slice(0, 2).join(", ")}` : ""}</p>
              </div>
              <span className="chip shrink-0"><MapPin size={12} /> {km(l.distanceKm)}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
      {listed.length > 6 && (
        <button className="btn btn-quiet relative mt-4 text-sm" onClick={() => setOpen(!open)}>
          {open ? "Show fewer" : `Show all ${listed.length}${(result.listedFound ?? 0) > listed.length ? " nearest" : ""}`}
        </button>
      )}
    </motion.section>
  );
}

function seedOf(text: string) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h % 97) + 1;
}

const SHORT_BRANCH: Record<string, string> = { "AI&DS": "AI&DS", "AI&ML": "AI&ML" };

function BranchChips({ weights, roleName }: { weights: Record<string, number>; roleName: string }) {
  const entries = Object.entries(weights).sort((a, b) => b[1] - a[1]);
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
      <span className="mr-1 text-ink-soft">{roleName} draws from</span>
      {entries.map(([b, w], i) => (
        <motion.span key={b} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.04 * i }}
          className="relative overflow-hidden rounded-full border border-line bg-surface px-2.5 py-0.5 font-semibold"
          title={`${Math.round(w * 100)}% fit`}>
          <motion.span className="absolute inset-y-0 left-0 bg-lapis-wash" initial={{ width: 0 }}
            animate={{ width: `${w * 100}%` }} transition={{ duration: 0.6, delay: 0.1 + 0.04 * i }} />
          <span className="relative">{SHORT_BRANCH[b] ?? b}</span>
          <span className="relative ml-1 font-normal text-muted num">{Math.round(w * 100)}%</span>
        </motion.span>
      ))}
      <span className="text-muted">Only these branches count towards the score.</span>
    </div>
  );
}

function SortTabs({ value, onChange }: { value: Sort; onChange: (s: Sort) => void }) {
  const options: [Sort, string][] = [["score", "Best match"], ["distance", "Nearest"], ["median", "Highest median"]];
  return (
    <div className="relative flex rounded-lg border border-line bg-surface p-0.5 text-sm shadow-[var(--shadow-card)]"
      role="tablist" aria-label="Sort by">
      {options.map(([k, label]) => (
        <button key={k} role="tab" aria-selected={value === k} onClick={() => onChange(k)}
          className={`relative rounded-md px-3 py-1 ${value === k ? "font-semibold text-white" : "text-ink-soft hover:text-ink"}`}>
          {value === k && <motion.span layoutId="sort-pill" className="absolute inset-0 rounded-md bg-ink"
            transition={{ type: "spring", stiffness: 500, damping: 36 }} />}
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  );
}

function SummaryStrip({ result }: { result: SearchResponse }) {
  const ranked = result.results.filter((c) => c.verdict !== "NO_PIPELINE");
  const best = ranked[0];
  const medians = ranked.map((c) => c.medianLpa).sort((a, b) => a - b);
  const typical = medians.length ? medians[Math.floor(medians.length / 2)] : 0;
  const lo = Math.min(result.offerLpa, ...medians) * 0.9;
  const hi = Math.max(result.offerLpa, ...medians) * 1.08;
  const at = (v: number) => `${((v - lo) / (hi - lo || 1)) * 100}%`;
  const beatsHalf = ranked.filter((c) => c.offerPercentile >= 0.5).length;
  const covered = result.plan.openings ? result.plan.covered / result.plan.openings : 0;
  return (
    <motion.div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" variants={listVariants} initial="hidden" animate="show">
      <motion.div variants={itemVariants} data-tilt className="card flex min-w-0 items-center gap-4 p-4">
        {best ? <ScoreDial components={best.components} score={best.score} size={60} verdict={best.verdict} /> : null}
        <div className="min-w-0">
          <p className="eyebrow">Best match</p>
          <p className="truncate font-semibold">{best?.name ?? "None in range"}</p>
          {best && <p className="text-[0.8rem] text-muted">{best.verdictLabel}, {km(best.distanceKm)} away</p>}
        </div>
      </motion.div>
      <motion.div variants={itemVariants} data-tilt className="card min-w-0 p-4">
        <p className="eyebrow">Campuses in range</p>
        <p className="mt-1 font-display text-[2rem] leading-none font-bold num"><CountUp value={result.collegesFound} /></p>
        <p className="mt-1 text-[0.8rem] text-muted">within {result.radiusKm} km of {result.city}</p>
      </motion.div>
      <motion.div variants={itemVariants} data-tilt className="card min-w-0 p-4">
        <p className="eyebrow">Medians in range vs your offer</p>
        <div className="relative mt-4 h-2 rounded-full bg-line-soft">
          {medians.map((m, i) => (
            <span key={i} className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-lapis"
              style={{ left: at(m) }} title={lpa(m)} />
          ))}
          <motion.span className="absolute -top-2 h-6 w-1 -translate-x-1/2 rounded-full bg-marigold"
            initial={{ left: "0%" }} animate={{ left: at(result.offerLpa) }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
        </div>
        <p className="mt-3 text-[0.8rem] text-muted">
          Typical median <span className="font-semibold text-ink num">{lpa(typical)}</span>. Your{" "}
          <span className="font-semibold text-ink num">{lpa(result.offerLpa)}</span> beats the median at {beatsHalf} of {ranked.length}.
        </p>
      </motion.div>
      <motion.div variants={itemVariants} data-tilt className="card flex min-w-0 items-center gap-4 p-4">
        <Ring value={covered} />
        <div>
          <p className="eyebrow">Openings covered</p>
          <p className="font-display text-[1.6rem] leading-tight font-bold num">
            <CountUp value={result.plan.covered} /><span className="text-base font-semibold text-muted"> of {result.plan.openings}</span>
          </p>
          <p className="text-[0.8rem] text-muted">by visiting {result.plan.stops.length} {result.plan.stops.length === 1 ? "campus" : "campuses"}</p>
        </div>
      </motion.div>
    </motion.div>
  );
}

function Ring({ value, size = 56 }: { value: number; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="shrink-0 -rotate-90" aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-line-soft)" strokeWidth={6} />
      <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-good)" strokeWidth={6}
        strokeLinecap="round" strokeDasharray={c} initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - Math.min(1, value)) }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }} />
    </svg>
  );
}

function QuickStart({ roles, onPick }: { roles: Role[]; onPick: (r: SearchRequest) => void }) {
  const ideas: SearchRequest[] = [
    { city: "Coimbatore", roleCode: "FRONTEND", openings: 10, offerLpa: 6.5, radiusKm: 40 },
    { city: "Chennai", roleCode: "BACKEND_JAVA", openings: 25, offerLpa: 6, radiusKm: 40 },
    { city: "Bengaluru", roleCode: "DATA_ANALYST", openings: 15, offerLpa: 8, radiusKm: 40 },
    { city: "Hyderabad", roleCode: "FULLSTACK", openings: 12, offerLpa: 6.5, radiusKm: 40 },
  ];
  const name = (code: string, n: number) => plural(roles.find((r) => r.code === code)?.name ?? code, n);
  return (
    <div className="px-5 py-10 sm:px-10">
      <p className="text-ink-soft">Fill in the sentence above, or start from one of these.</p>
      <motion.div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" variants={listVariants} initial="hidden" animate="show">
        {ideas.map((r) => (
          <motion.button key={r.city} variants={itemVariants} onClick={() => onPick(r)}
            className="card card-lift group relative overflow-hidden p-5 text-left">
            <div className="absolute inset-0 text-lapis"><Contours seed={seedOf(r.city)} rings={8} cx={0.9} cy={0.2} opacity={0.14} animate={false} /></div>
            <p className="relative eyebrow">{r.city}</p>
            <p className="relative mt-2 font-display text-[1.2rem] leading-snug font-semibold">
              {r.openings} {name(r.roleCode, r.openings)} at {lpa(r.offerLpa)}
            </p>
            <p className="relative mt-4 inline-flex items-center gap-1 text-sm font-semibold text-lapis">
              Rank campuses <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
            </p>
          </motion.button>
        ))}
      </motion.div>
    </div>
  );
}

function ResultRow({ rank, c, request, listed, onShortlist, picked, onPick }: {
  rank: number; c: CampusScore; request: SearchRequest; listed: boolean; onShortlist: () => void;
  picked: boolean; onPick: () => void;
}) {
  const noPipeline = c.verdict === "NO_PIPELINE";
  const rankText = c.nirfRank && c.nirfRank < 300
    ? `NIRF ${c.nirfRank > 100 ? `${c.nirfRank}-${c.nirfRank + 49}` : `#${c.nirfRank}`}` : null;
  return (
    <article className="grid gap-x-6 gap-y-4 sm:grid-cols-[auto_1fr]">
      <div className="relative flex items-start gap-4 sm:block">
        <ScoreDial components={c.components} score={c.score} size={92} verdict={noPipeline ? undefined : c.verdict} />
        <span className="absolute -top-1 -left-1 grid h-7 min-w-7 place-items-center rounded-full bg-ink px-1.5 text-[0.78rem] font-bold text-white ring-4 ring-surface num">
          {rank}
        </span>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h2 className="text-[1.2rem] leading-snug font-semibold">
            <Link to={detailLink(c.collegeId, request)} className="decoration-lapis/40 underline-offset-4 hover:text-lapis hover:underline">{c.name}</Link>
          </h2>
          <VerdictTag verdict={c.verdict} label={c.verdictLabel} />
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <span className="chip"><MapPin size={12} /> {km(c.distanceKm)} from centre</span>
          {rankText && <span className="chip"><Award size={12} /> {rankText}</span>}
          {c.naacGrade && <span className="chip">NAAC {c.naacGrade}</span>}
          {c.dataLevel === "COLLEGE" && (
            <span className="chip bg-lapis-wash text-lapis" title="This college publishes college-wide figures only">
              <Info size={12} /> College-wide data
            </span>
          )}
        </div>

        {!noPipeline && (
          <>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              <Fact label="Placed" value={pct(c.placementPercent)} bar={c.placementPercent / 100} color="var(--color-lapis)" />
              <Fact label="Median package" value={lpa(c.medianLpa)}
                note={c.medianLpa > request.offerLpa ? `${(c.medianLpa - request.offerLpa).toFixed(1)} above your offer` : "at or below your offer"} />
              <Fact label="Your offer beats" value={share(c.offerPercentile)} bar={c.offerPercentile} color="var(--color-marigold)" />
              <Fact label="Likely hires" value={`${c.expectedHires} of ${request.openings}`}
                bar={request.openings ? c.expectedHires / request.openings : 0} color="var(--color-good)" />
            </dl>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4">
              <p className="flex min-w-0 items-start gap-2 text-sm text-ink-soft">
                <Lightbulb size={16} className="mt-0.5 shrink-0 text-marigold" />{c.insights[0]}
              </p>
              <div className="flex flex-wrap gap-2">
                <label className={`btn btn-quiet cursor-pointer py-1.5 text-sm ${picked ? "border-lapis bg-lapis-wash text-lapis" : ""}`}>
                  <input type="checkbox" className="accent-lapis" checked={picked} onChange={onPick} /> Compare
                </label>
                <Link to={detailLink(c.collegeId, request)} className="btn btn-quiet py-1.5 text-sm">See breakdown</Link>
                <button className={`btn py-1.5 text-sm ${listed ? "btn-quiet text-good" : "btn-primary"}`} onClick={onShortlist} disabled={listed}>
                  {listed ? <><Check size={15} /> On shortlist</> : <><Plus size={15} /> Shortlist</>}
                </button>
              </div>
            </div>
          </>
        )}
        {noPipeline && <p className="mt-3 text-sm text-muted">{c.insights[0]}</p>}
      </div>
    </article>
  );
}

function ResultsSkeleton() {
  return (
    <div className="px-5 py-7 sm:px-10" aria-hidden="true">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card shimmer h-[92px]" />)}</div>
      <div className="mt-7 grid gap-8 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card flex gap-6 p-6">
              <div className="shimmer h-[92px] w-[92px] shrink-0 rounded-full" />
              <div className="flex-1 space-y-3">
                <div className="shimmer h-5 w-2/5 rounded" />
                <div className="shimmer h-4 w-1/3 rounded" />
                <div className="grid grid-cols-4 gap-4">{[0, 1, 2, 3].map((j) => <div key={j} className="shimmer h-10 rounded" />)}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="space-y-5"><div className="card shimmer h-56" /><div className="card shimmer h-80" /></div>
      </div>
    </div>
  );
}

function Fact({ label, value, bar, color, note }: { label: string; value: string; bar?: number; color?: string; note?: string }) {
  return (
    <div>
      <dt className="text-[0.78rem] text-muted">{label}</dt>
      <dd className="font-display text-[1.15rem] font-semibold num">{value}</dd>
      {bar !== undefined ? (
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-line-soft">
          <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }}
            whileInView={{ width: `${Math.min(1, Math.max(0, bar)) * 100}%` }} viewport={{ once: true }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.2 }} />
        </div>
      ) : note ? <p className="text-[0.72rem] text-muted">{note}</p> : null}
    </div>
  );
}

function PlanCard({ result, request }: { result: SearchResponse; request: SearchRequest }) {
  const { plan } = result;
  return (
    <section className="card relative overflow-hidden" aria-label="Hiring plan">
      <div className="relative bg-gradient-to-br from-lapis to-[#1b347f] px-5 pt-5 pb-4 text-white">
        <div className="absolute inset-0 text-white"><Contours seed={21} rings={9} cx={0.95} cy={0.1} opacity={0.16} /></div>
        <h2 className="relative text-lg font-bold">Hiring plan</h2>
        <p className="relative mt-1 text-sm text-white/80">{plan.summary}</p>
      </div>
      <div className="p-5">
        {plan.stops.length > 0 ? (
          <motion.ol className="relative" variants={listVariants} initial="hidden" animate="show">
            <span className="absolute top-3 bottom-3 left-[11px] border-l-2 border-dashed border-line" />
            {plan.stops.map((s, i) => (
              <motion.li variants={itemVariants} key={s.collegeId} className="relative flex items-center gap-3 py-2">
                <span className="relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-[0.72rem] font-bold text-white num">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <Link to={detailLink(s.collegeId, request)} className="block truncate text-sm font-semibold hover:text-lapis">{s.name}</Link>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-line-soft">
                    <motion.div className="h-full rounded-full bg-good" initial={{ width: 0 }}
                      animate={{ width: `${(s.expectedHires / plan.openings) * 100}%` }} transition={{ duration: 0.8, delay: 0.3 + i * 0.1 }} />
                  </div>
                </div>
                <span className="whitespace-nowrap text-sm font-semibold num">{s.expectedHires} {s.expectedHires === 1 ? "hire" : "hires"}</span>
              </motion.li>
            ))}
          </motion.ol>
        ) : <p className="text-sm text-muted">No campus in range is likely to hire for this role at this offer.</p>}
        {plan.shortfall > 0 && (
          <p className="mt-3 rounded-lg bg-warn-wash px-3 py-2 text-sm text-warn">
            {plan.shortfall} {plan.shortfall === 1 ? "opening" : "openings"} short. Widen the radius or raise the offer.
          </p>
        )}
        <p className="mt-3 text-[0.78rem] text-muted">
          Assumes about 1 in 10 interested graduates applies, clears your rounds and accepts.
        </p>
      </div>
    </section>
  );
}
