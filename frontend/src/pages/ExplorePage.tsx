import "leaflet/dist/leaflet.css";
import { ArrowDown, ArrowUp, ExternalLink, Search, Sparkles } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip as MapTip, useMap } from "react-leaflet";
import { Link } from "react-router-dom";
import {
  Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis,
} from "recharts";
import { api } from "../api";
import Contours from "../components/Contours";
import { CountUp, itemVariants, listVariants, Reveal } from "../lib/anim";
import { lpa } from "../lib/format";
import type { CollegeSummary } from "../types";

type SortKey = "rank" | "placed" | "median" | "graduates" | "growth";
type Row = CollegeSummary & {
  latest: CollegeSummary["years"][number];
  growth: number; // change in median over the years on record, in percent
};

const TYPES = ["All types", "Institute of National Importance", "University", "College"];

/** Placement rate on a lapis scale: pale for low, deep for high. */
function rateColor(p: number) {
  const t = Math.min(1, Math.max(0, (p - 40) / 55));
  const a = [196, 208, 236];
  const b = [27, 52, 127];
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;
}

export default function ExplorePage() {
  const [all, setAll] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [state, setState] = useState("All states");
  const [type, setType] = useState(TYPES[0]);
  const [sort, setSort] = useState<SortKey>("rank");
  const [desc, setDesc] = useState(false);
  const [shown, setShown] = useState(25);
  const [hover, setHover] = useState<number | null>(null);
  const [listed, setListed] = useState<[number, string, string, string, number, number, string | null, string | null][]>([]);
  const [showListed, setShowListed] = useState(true);

  useEffect(() => {
    api.explore().then((list) => setAll(list.filter((c) => c.years.length > 0).map((c) => {
      const latest = c.years[c.years.length - 1];
      const first = c.years[0];
      const growth = first.medianLpa > 0 ? ((latest.medianLpa - first.medianLpa) / first.medianLpa) * 100 : 0;
      return { ...c, latest, growth };
    }))).catch((e) => setError(e.message));
    api.listed().then(setListed).catch(() => setListed([]));
  }, []);

  const listedShown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return listed.filter((l) => (state === "All states" || l[3] === state) &&
      (!q || `${l[1]} ${l[2]} ${l[3]}`.toLowerCase().includes(q)));
  }, [listed, state, query]);

  const states = useMemo(() => ["All states", ...[...new Set((all ?? []).map((c) => c.state))].sort()], [all]);

  const rows = useMemo(() => {
    if (!all) return [];
    const q = query.trim().toLowerCase();
    const list = all.filter((c) =>
      (state === "All states" || c.state === state) &&
      (type === TYPES[0] || c.institutionType === type) &&
      (!q || `${c.name} ${c.city} ${c.state}`.toLowerCase().includes(q)));
    const key: Record<SortKey, (r: Row) => number> = {
      rank: (r) => r.nirfRank ?? 999, placed: (r) => r.latest.placementPercent, median: (r) => r.latest.medianLpa,
      graduates: (r) => r.latest.graduating, growth: (r) => r.growth,
    };
    const dir = (sort === "rank" ? 1 : -1) * (desc ? -1 : 1);
    return [...list].sort((a, b) => (key[sort](a) - key[sort](b)) * dir || a.name.localeCompare(b.name));
  }, [all, query, state, type, sort, desc]);

  const stats = useMemo(() => {
    if (!rows.length) return null;
    const grads = rows.reduce((s, r) => s + r.latest.graduating, 0);
    const placed = rows.reduce((s, r) => s + r.latest.placed, 0);
    const medians = rows.map((r) => r.latest.medianLpa).sort((a, b) => a - b);
    return {
      colleges: rows.length, states: new Set(rows.map((r) => r.state)).size, grads,
      rate: grads ? (placed / grads) * 100 : 0, median: medians[Math.floor(medians.length / 2)],
    };
  }, [rows]);

  const byState = useMemo(() => {
    const m = new Map<string, { grads: number; weighted: number; n: number }>();
    rows.forEach((r) => {
      const v = m.get(r.state) ?? { grads: 0, weighted: 0, n: 0 };
      v.grads += r.latest.graduating;
      v.weighted += r.latest.medianLpa * r.latest.graduating;
      v.n += 1;
      m.set(r.state, v);
    });
    return [...m.entries()].map(([s, v]) => ({ state: s, median: +(v.weighted / v.grads).toFixed(2), n: v.n }))
      .sort((a, b) => b.median - a.median).slice(0, 12);
  }, [rows]);

  function sortBy(k: SortKey) {
    if (k === sort) setDesc(!desc);
    else { setSort(k); setDesc(false); }
    setShown(25);
  }

  if (error) return <p role="alert" className="p-10 text-warn">{error}</p>;

  return (
    <div>
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div className="absolute inset-0 text-lapis [mask-image:linear-gradient(90deg,transparent_30%,black_80%)]">
          <Contours className="drift" seed={41} cx={0.85} cy={0.45} opacity={0.14} />
        </div>
        <div className="relative px-5 pt-7 pb-6 sm:px-10">
          <p className="eyebrow flex items-center gap-1.5"><Sparkles size={14} className="text-marigold" /> Explore India</p>
          <h1 className="mt-1 text-[2.2rem] font-bold">Every campus in the dataset, side by side</h1>
          <p className="mt-1 max-w-2xl text-ink-soft">
            Placement rates and median packages from each college's NIRF 2025 filing. Filter, sort, and open any
            college to rank it for a role.
          </p>
          <motion.dl className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5" variants={listVariants} initial="hidden" animate="show">
            {([
              ["Colleges with placement data", stats?.colleges ?? 0, 0, ""],
              ["Listed campuses, no data", listedShown.length, 0, ""],
              ["Graduates, latest batch", stats?.grads ?? 0, 0, ""],
              ["Placed overall", stats?.rate ?? 0, 1, "%"],
              ["Typical median", stats?.median ?? 0, 1, " LPA"],
            ] as const).map(([label, value, dec, unit]) => (
              <motion.div key={label} variants={itemVariants} data-tilt className="card p-4">
                <dt className="text-[0.8rem] text-muted">{label}</dt>
                <dd className="font-display text-[1.7rem] leading-tight font-bold num">
                  <CountUp value={value} decimals={dec} />{unit}
                </dd>
              </motion.div>
            ))}
          </motion.dl>
        </div>
      </section>

      <div className="space-y-7 px-5 py-7 sm:px-10">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-[240px] flex-1">
            <span className="sr-only">Search colleges</span>
            <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input className="field pl-9" placeholder="Search by college, city or state" value={query}
              onChange={(e) => { setQuery(e.target.value); setShown(25); }} />
          </label>
          <select className="field w-auto" value={state} onChange={(e) => { setState(e.target.value); setShown(25); }} aria-label="State">
            {states.map((s) => <option key={s}>{s}</option>)}
          </select>
          <select className="field w-auto" value={type} onChange={(e) => { setType(e.target.value); setShown(25); }} aria-label="Type">
            {TYPES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <Reveal className="card flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-line-soft px-4 py-2.5">
              <p className="text-sm font-semibold">Where they are</p>
              <div className="flex items-center gap-3">
                <p className="hidden text-[0.78rem] text-muted md:block">Size is graduates. Darker places more.</p>
                {listed.length > 0 && (
                  <label className="flex cursor-pointer items-center gap-1.5 text-[0.8rem] font-semibold">
                    <input type="checkbox" className="accent-lapis" checked={showListed} onChange={(e) => setShowListed(e.target.checked)} />
                    + {listedShown.length.toLocaleString("en-IN")} listed
                  </label>
                )}
              </div>
            </div>
            <MapContainer center={[21.5, 79]} zoom={5} scrollWheelZoom={false} preferCanvas className="min-h-[430px] w-full flex-1">
              <FitToCard />
              <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {showListed && listedShown.map((l) => (
                <CircleMarker key={`l${l[0]}`} center={[l[4], l[5]]} radius={2.6}
                  pathOptions={{ stroke: false, fillColor: "#8a97a8", fillOpacity: 0.6 }}>
                  <MapTip direction="top" offset={[0, -3]}><strong>{l[1]}</strong><br />{l[2]}, {l[3]}{l[7] ? <><br />{l[7]}</> : null}<br />AICTE approved. No published placement data.</MapTip>
                </CircleMarker>
              ))}
              {rows.map((c) => (
                <CircleMarker key={c.id} center={[c.latitude, c.longitude]}
                  radius={Math.max(5, Math.min(18, Math.sqrt(c.latest.graduating) / 3)) * (hover === c.id ? 1.35 : 1)}
                  pathOptions={{ color: "#fff", weight: hover === c.id ? 3 : 1.5, fillColor: rateColor(c.latest.placementPercent), fillOpacity: 0.9 }}
                  eventHandlers={{ mouseover: () => setHover(c.id), mouseout: () => setHover(null) }}>
                  <MapTip direction="top" offset={[0, -6]}>
                    <strong>{c.name}</strong><br />{c.city}: {Math.round(c.latest.placementPercent)}% placed, median {lpa(c.latest.medianLpa)}
                  </MapTip>
                </CircleMarker>
              ))}
            </MapContainer>
          </Reveal>

          <div className="grid gap-6">
            <Reveal className="card p-5" delay={0.05}>
              <h2 className="text-base font-bold">Median package by state</h2>
              <p className="text-[0.8rem] text-muted">Weighted by graduates, latest batch, top 12</p>
              <div className="mt-3 h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={byState} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 4 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="state" width={120} interval={0} tick={{ fontSize: 11, fill: "var(--color-ink-soft)" }} />
                    <Tooltip formatter={(v) => `${v} LPA`} cursor={{ fill: "var(--color-line-soft)" }}
                      contentStyle={{ borderRadius: 10, border: "1px solid var(--color-line)" }} />
                    <Bar dataKey="median" radius={[0, 6, 6, 0]} animationDuration={900}>
                      {byState.map((d, i) => <Cell key={d.state} fill={i < 3 ? "#2445a8" : "#8fa6dd"} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Reveal>
            <Reveal className="card p-5" delay={0.1}>
              <h2 className="text-base font-bold">Placement rate against median package</h2>
              <p className="text-[0.8rem] text-muted">Each dot is a college. Top right places most and pays most.</p>
              <div className="mt-3 h-[190px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 6, right: 12, bottom: 0, left: -12 }}>
                    <CartesianGrid stroke="var(--color-line-soft)" />
                    <XAxis type="number" dataKey="x" name="Placed" unit="%" domain={[30, 100]} tick={{ fontSize: 11 }} />
                    <YAxis type="number" dataKey="y" name="Median" unit=" L" tick={{ fontSize: 11 }} />
                    <ZAxis type="number" dataKey="z" range={[30, 220]} />
                    <Tooltip cursor={{ strokeDasharray: "3 3" }}
                      content={({ payload }) => payload?.[0] ? (
                        <div className="rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-lg">
                          <p className="font-semibold">{(payload[0].payload as { name: string }).name}</p>
                          <p className="text-muted">{(payload[0].payload as { x: number }).x}% placed, {(payload[0].payload as { y: number }).y} LPA</p>
                        </div>) : null} />
                    <Scatter data={rows.map((r) => ({ x: r.latest.placementPercent, y: r.latest.medianLpa, z: r.latest.graduating, name: r.name, id: r.id }))}
                      fill="#2445a8" fillOpacity={0.55} animationDuration={900}>
                      {rows.map((r) => <Cell key={r.id} fill={hover === r.id ? "#f0a202" : "#2445a8"} />)}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </Reveal>
          </div>
        </div>

        <Reveal className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft px-5 py-3">
            <h2 className="text-base font-bold">Leaderboard</h2>
            <p className="text-sm text-muted">{rows.length} colleges. Click a column to sort.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm num">
              <thead className="bg-paper text-left text-[0.8rem] text-ink-soft">
                <tr>
                  <Th k="rank" sort={sort} desc={desc} onSort={sortBy}>NIRF</Th>
                  <th className="px-4 py-2.5 font-semibold">College</th>
                  <Th k="placed" sort={sort} desc={desc} onSort={sortBy}>Placed</Th>
                  <Th k="median" sort={sort} desc={desc} onSort={sortBy}>Median</Th>
                  <Th k="growth" sort={sort} desc={desc} onSort={sortBy}>Median trend</Th>
                  <Th k="graduates" sort={sort} desc={desc} onSort={sortBy}>Graduates</Th>
                  <th className="px-4 py-2.5 font-semibold" />
                </tr>
              </thead>
              <motion.tbody layout>
                <AnimatePresence initial={false}>
                  {rows.slice(0, shown).map((r, i) => (
                    <motion.tr key={r.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }} transition={{ duration: 0.25, delay: Math.min(i, 12) * 0.02 }}
                      onMouseEnter={() => setHover(r.id)} onMouseLeave={() => setHover(null)}
                      className={`border-t border-line-soft transition-colors ${hover === r.id ? "bg-lapis-wash/60" : "hover:bg-paper"}`}>
                      <td className="px-4 py-3 font-semibold text-muted">{r.nirfRankLabel ?? "-"}</td>
                      <td className="px-4 py-3">
                        <Link to={`/app/colleges/${r.id}`} className="font-semibold hover:text-lapis">{r.name}</Link>
                        <p className="text-[0.78rem] text-muted">{r.city}, {r.state}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="w-10 font-semibold">{Math.round(r.latest.placementPercent)}%</span>
                          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-line-soft">
                            <motion.span className="block h-full rounded-full" style={{ background: rateColor(r.latest.placementPercent) }}
                              initial={{ width: 0 }} animate={{ width: `${r.latest.placementPercent}%` }} transition={{ duration: 0.7 }} />
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold">{lpa(r.latest.medianLpa)}</td>
                      <td className="px-4 py-3"><Spark values={r.years.map((y) => y.medianLpa)} growth={r.growth} /></td>
                      <td className="px-4 py-3">{r.latest.graduating.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Link to={`/app/search?city=${encodeURIComponent(r.city)}&role=FULLSTACK&radius=40&openings=10&offer=${Math.max(4, Math.round(r.latest.medianLpa))}`}
                          className="btn btn-quiet py-1 text-[0.8rem]">Rank nearby</Link>
                        {r.source && (
                          <a href={r.source} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center text-lapis" title="NIRF filing">
                            <ExternalLink size={15} />
                          </a>
                        )}
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </motion.tbody>
            </table>
          </div>
          {!all && <div className="space-y-2 p-5">{[0, 1, 2, 3].map((i) => <div key={i} className="shimmer h-10 rounded" />)}</div>}
          {shown < rows.length && (
            <div className="border-t border-line-soft p-4 text-center">
              <button className="btn btn-quiet" onClick={() => setShown(shown + 25)}>
                Show {Math.min(25, rows.length - shown)} more
              </button>
            </div>
          )}
        </Reveal>
      </div>
    </div>
  );
}

function Th({ k, sort, desc, onSort, children }: {
  k: SortKey; sort: SortKey; desc: boolean; onSort: (k: SortKey) => void; children: string;
}) {
  const on = sort === k;
  return (
    <th className="px-4 py-2.5 font-semibold" aria-sort={on ? (desc ? "descending" : "ascending") : "none"}>
      <button onClick={() => onSort(k)} className={`inline-flex items-center gap-1 ${on ? "text-ink" : "hover:text-ink"}`}>
        {children}
        {on && (k === "rank" ? !desc : desc ? false : true)
          ? <ArrowDown size={13} /> : on ? <ArrowUp size={13} /> : null}
      </button>
    </th>
  );
}

/** Three-point sparkline of the median, with the change since the first year. */
function Spark({ values, growth }: { values: number[]; growth: number }) {
  const w = 64, h = 22;
  const lo = Math.min(...values), hi = Math.max(...values);
  const pts = values.map((v, i) => [
    values.length === 1 ? w / 2 : (i / (values.length - 1)) * (w - 4) + 2,
    hi === lo ? h / 2 : h - 3 - ((v - lo) / (hi - lo)) * (h - 6),
  ]);
  const up = growth >= 0;
  return (
    <span className="inline-flex items-center gap-2">
      <svg width={w} height={h} aria-hidden="true">
        <motion.polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={up ? "#148f77" : "#c8492f"}
          strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.8 }} />
        {pts.length > 0 && <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2.5} fill={up ? "#148f77" : "#c8492f"} />}
      </svg>
      <span className={`text-[0.8rem] font-semibold ${up ? "text-good" : "text-warn"}`}>{up ? "+" : ""}{Math.round(growth)}%</span>
    </span>
  );
}

/** Keeps Leaflet's tiles filling the card when the card grows to match the charts beside it. */
function FitToCard() {
  const map = useMap();
  useEffect(() => {
    const box = map.getContainer();
    const watch = new ResizeObserver(() => map.invalidateSize());
    watch.observe(box);
    return () => watch.disconnect();
  }, [map]);
  return null;
}
