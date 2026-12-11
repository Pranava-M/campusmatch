import { Info } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import PageHeader from "../components/PageHeader";
import { latest, loadCities, loadColleges, loadRoles, pooled, useShared } from "../lib/data";
import { lpa } from "../lib/format";
import { km } from "../lib/geo";
import { lognormalPdf, normalCdf } from "../lib/salary";
import { themeColors, useTheme } from "../lib/theme";
import type { CollegeSummary } from "../types";

const SIGMA = 0.35; // spread of packages inside one college, as in the scoring engine when no average is published

interface Pool { c: CollegeSummary; median: number; placed: number; graduating: number; d: number }

/** Share of placed students, across all colleges in range, whose package was below the offer. */
function shareBelow(pool: Pool[], offer: number) {
  const w = pool.reduce((s, p) => s + p.placed, 0);
  if (!w || offer <= 0) return 0;
  return pool.reduce((s, p) => s + p.placed * normalCdf((Math.log(offer) - Math.log(p.median)) / SIGMA), 0) / w;
}

/** The offer that beats a given share of packages in range (bisection on the pooled curve). */
function offerFor(pool: Pool[], target: number) {
  let lo = 0.5, hi = 80;
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (shareBelow(pool, mid) < target) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

function tierOf(c: CollegeSummary) {
  const r = c.nirfRank ?? 999;
  return r <= 50 ? "NIRF 1-50" : r <= 100 ? "NIRF 51-100" : "NIRF 101-200";
}

export default function SalaryPage() {
  const { data: colleges } = useShared(loadColleges);
  const { data: cities } = useShared(loadCities);
  const { data: roles } = useShared(loadRoles);
  const [city, setCity] = useState("Bengaluru");
  const [radius, setRadius] = useState(150);
  const [offer, setOffer] = useState(8);
  const [roleCode, setRoleCode] = useState("BACKEND_JAVA");
  const [theme] = useTheme();
  const col = themeColors(theme);

  const place = cities?.find((c) => c.name.toLowerCase() === city.trim().toLowerCase()) ?? null;
  const role = roles?.find((r) => r.code === roleCode) ?? null;

  const pool = useMemo<Pool[]>(() => {
    if (!colleges || !place) return [];
    return colleges.flatMap((c) => {
      const y = latest(c);
      const d = km(place.latitude, place.longitude, c.latitude, c.longitude);
      return y && y.medianLpa > 0 && d <= radius ? [{ c, median: y.medianLpa, placed: Math.max(1, y.placed), graduating: y.graduating, d }] : [];
    }).sort((a, b) => b.median - a.median);
  }, [colleges, place, radius]);

  const stats = useMemo(() => {
    if (!pool.length) return null;
    const p50 = offerFor(pool, 0.5), p25 = offerFor(pool, 0.25), p75 = offerFor(pool, 0.75), p90 = offerFor(pool, 0.9);
    const beat = shareBelow(pool, offer);
    const max = Math.max(p90 * 1.6, offer * 1.25, 12);
    const w = pool.reduce((s, p) => s + p.placed, 0);
    const curve = Array.from({ length: 90 }, (_, i) => {
      const x = 0.5 + (i / 89) * (max - 0.5);
      const y = pool.reduce((s, p) => s + p.placed * lognormalPdf(x, p.median, SIGMA), 0) / w;
      return { x: +x.toFixed(2), below: x <= offer ? y : null, above: x >= offer ? y : null };
    });
    const tiers = ["NIRF 1-50", "NIRF 51-100", "NIRF 101-200"].map((t) => {
      const inTier = pool.filter((p) => tierOf(p.c) === t);
      return { tier: t, colleges: inTier.length, median: inTier.length ? pooled(inTier.map((p) => p.c)).medianLpa : 0, beat: inTier.length ? shareBelow(inTier, offer) : 0 };
    }).filter((t) => t.colleges > 0);
    const years = [...new Set(pool.flatMap((p) => p.c.years.map((y) => y.year)))].sort();
    const trend = years.map((y) => ({ year: y, median: pooled(pool.map((p) => p.c), y).medianLpa }));
    const supply = role ? pool.reduce((s, p) => s + p.graduating, 0) * role.allUgShare : 0;
    return { p25, p50, p75, p90, beat, curve, tiers, trend, supply };
  }, [pool, offer, role]);

  const verdict = !stats ? "" : stats.beat >= 0.75 ? "Strong: most graduates nearby were placed for less." : stats.beat >= 0.5 ? "Competitive: above the typical package here." : stats.beat >= 0.25 ? "Below the typical package. Expect to lose top candidates." : "Well below what these campuses usually see.";
  const verdictColor = !stats ? "" : stats.beat >= 0.5 ? "text-good" : stats.beat >= 0.25 ? "text-[#b07a06]" : "text-warn";

  return (
    <div className="page">
      <PageHeader kicker="Insights" title="Salary benchmark">
        Test an offer against what graduates near a city were actually paid. Built from each college's NIRF 2025 median, so it reflects the whole batch rather than one branch.
      </PageHeader>

      <section className="mt-10 grid gap-5 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-2 xl:grid-cols-4">
        <label className="block"><span className="label">Near</span>
          <input className="field" list="salary-cities" value={city} onChange={(e) => setCity(e.target.value)} />
          <datalist id="salary-cities">{(cities ?? []).filter((c) => c.colleges > 0).map((c) => <option key={`${c.name}-${c.state}`} value={c.name} />)}</datalist>
        </label>
        <label className="block"><span className="label">Role</span>
          <select className="field" value={roleCode} onChange={(e) => setRoleCode(e.target.value)}>
            {(roles ?? []).map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
          </select>
        </label>
        <label className="block"><span className="label flex justify-between"><span>Within</span><span className="text-ink num">{radius} km</span></span>
          <input type="range" min={20} max={500} step={10} className="range mt-3 w-full" value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
        </label>
        <label className="block"><span className="label flex justify-between"><span>Your offer</span><span className="font-semibold text-ink num">{lpa(offer)}</span></span>
          <input type="range" min={2} max={40} step={0.5} className="offer-slider mt-3 w-full" value={offer} onChange={(e) => setOffer(Number(e.target.value))} />
        </label>
      </section>

      {colleges && !place && <p className="mt-6 text-warn">Pick a city from the list.</p>}
      {colleges && place && !stats && (
        <p className="mt-8 rounded-2xl border border-dashed border-line p-8 text-center text-ink-soft">No college with NIRF placement data within {radius} km of {place.name}. Widen the distance.</p>
      )}
      {!colleges && <div className="shimmer mt-8 h-80 rounded-2xl" />}

      {stats && (
        <>
          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <section className="rounded-2xl border border-line bg-surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm text-muted">Your offer beats</p>
                  <p className="mt-1 font-display text-[3.4rem] font-semibold leading-none tracking-tight num">
                    <motion.span key={Math.round(stats.beat * 100)} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }}>{Math.round(stats.beat * 100)}%</motion.span>
                  </p>
                  <p className="mt-2 text-ink-soft">of packages at {pool.length} {pool.length === 1 ? "college" : "colleges"} within {radius} km of {place?.name}</p>
                  <p className={`mt-1 text-sm font-semibold ${verdictColor}`}>{verdict}</p>
                </div>
                <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
                  {[["Lower quarter", stats.p25], ["Typical", stats.p50], ["Upper quarter", stats.p75], ["Top 10%", stats.p90]].map(([k, v]) => (
                    <div key={k as string}><dt className="text-muted">{k}</dt><dd className="font-display text-lg font-semibold num">{lpa(v as number)}</dd></div>
                  ))}
                </dl>
              </div>
              <div className="mt-6 h-[240px]">
                <ResponsiveContainer>
                  <AreaChart data={stats.curve} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <XAxis dataKey="x" type="number" domain={["dataMin", "dataMax"]} tick={{ fill: col.muted, fontSize: 12 }} axisLine={{ stroke: col.line }} tickLine={false} tickFormatter={(v) => `${Math.round(v)} L`} />
                    <YAxis hide />
                    <Area dataKey="below" type="monotone" stroke="#f0a202" strokeWidth={2} fill="#f0a202" fillOpacity={0.22} isAnimationActive={false} connectNulls={false} />
                    <Area dataKey="above" type="monotone" stroke={col.lapis} strokeWidth={2} fill={col.lapis} fillOpacity={0.08} isAnimationActive={false} connectNulls={false} />
                    <ReferenceLine x={offer} stroke="#f0a202" strokeWidth={2} label={{ value: `Your offer ${lpa(offer)}`, position: "insideTopRight", fill: col.ink, fontSize: 12 }} />
                    <ReferenceLine x={stats.p50} stroke={col.muted} strokeDasharray="4 4" label={{ value: "Typical", position: "insideTopLeft", fill: col.muted, fontSize: 11 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-2 text-[0.8rem] text-muted">Packages of placed graduates in range. Shaded gold: paid less than your offer.</p>
            </section>

            <div className="space-y-6">
              <section className="rounded-2xl border border-line bg-surface p-6">
                <h2 className="section-title">To beat more of the market</h2>
                <ul className="mt-4 space-y-3">
                  {[[0.5, "Half of packages"], [0.75, "Three in four"], [0.9, "Nine in ten"]].map(([t, label]) => {
                    const need = offerFor(pool, t as number);
                    return (
                      <li key={label as string} className="flex items-center justify-between gap-3">
                        <span className="text-ink-soft">{label}</span>
                        <button className="rounded-lg px-2 py-1 font-display text-lg font-semibold hover:bg-marigold-wash num" onClick={() => setOffer(Math.round(need * 2) / 2)} title="Use this offer">
                          {lpa(need)}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-[0.78rem] text-muted">Press a figure to try it.</p>
              </section>
              <section className="rounded-2xl border border-line bg-surface p-6">
                <h2 className="section-title">Graduates in range</h2>
                <p className="stat-value mt-3">{Math.round(stats.supply).toLocaleString("en-IN")}</p>
                <p className="mt-2 text-sm text-ink-soft">a year likely to fit {role?.name ?? "this role"}, estimated from {pool.reduce((s, p) => s + p.graduating, 0).toLocaleString("en-IN")} graduates and the share of branches this role draws from.</p>
              </section>
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-line bg-surface p-6">
              <h2 className="section-title">By college tier</h2>
              <p className="mt-1 text-sm text-muted">Typical package, and how much of each tier your offer beats</p>
              <div className="mt-4 h-[200px]">
                <ResponsiveContainer>
                  <BarChart data={stats.tiers} layout="vertical" margin={{ left: 10, right: 40 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="tier" width={100} tick={{ fill: col.ink, fontSize: 13 }} axisLine={false} tickLine={false} />
                    <Tooltip cursor={{ fill: col.grid }} contentStyle={{ background: col.surface, border: `1px solid ${col.line}`, borderRadius: 10, color: col.ink }}
                      formatter={(v, _n, item) => [`${Number(v).toFixed(1)} LPA, your offer beats ${Math.round((item?.payload?.beat ?? 0) * 100)}%`, `${item?.payload?.colleges} colleges`]} />
                    <Bar dataKey="median" radius={[0, 6, 6, 0]} barSize={22} label={{ position: "right", fill: col.ink, fontSize: 12, formatter: (v: unknown) => `${Number(v).toFixed(1)} L` }}>
                      {stats.tiers.map((t) => <Cell key={t.tier} fill={t.median <= offer ? "#f0a202" : col.lapis} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[0.8rem] text-muted">Gold bars: your offer is at or above that tier's typical package.</p>
            </section>
            <section className="rounded-2xl border border-line bg-surface p-6">
              <h2 className="section-title">Three-year trend in range</h2>
              <p className="mt-1 text-sm text-muted">Typical package by graduating year</p>
              <div className="mt-4 h-[200px]">
                <ResponsiveContainer>
                  <BarChart data={stats.trend} margin={{ top: 20, right: 10, left: -10 }}>
                    <CartesianGrid stroke={col.grid} vertical={false} />
                    <XAxis dataKey="year" tick={{ fill: col.muted, fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: col.muted, fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v} L`} />
                    <ReferenceLine y={offer} stroke="#f0a202" strokeDasharray="5 4" />
                    <Bar dataKey="median" fill={col.lapis} radius={[6, 6, 0, 0]} barSize={46} label={{ position: "top", fill: col.ink, fontSize: 12, formatter: (v: unknown) => `${Number(v).toFixed(1)} L` }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[0.8rem] text-muted">Dashed line: your offer.</p>
            </section>
          </div>

          <section className="mt-6 overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-line text-[0.82rem] text-muted">
                <tr><th className="px-5 py-3 font-medium">College</th><th className="px-5 py-3 font-medium">Distance</th><th className="px-5 py-3 font-medium">Typical package</th><th className="px-5 py-3 font-medium">Your offer beats</th></tr>
              </thead>
              <tbody>
                {pool.slice(0, 15).map((p) => {
                  const b = normalCdf((Math.log(offer) - Math.log(p.median)) / SIGMA);
                  return (
                    <tr key={p.c.id} className="border-b border-line-soft last:border-0">
                      <td className="px-5 py-3"><Link to={`/app/colleges/${p.c.id}?role=${roleCode}&offer=${offer}`} className="font-semibold hover:text-lapis">{p.c.name}</Link><p className="text-[0.8rem] text-muted">{p.c.city}, {tierOf(p.c)}</p></td>
                      <td className="px-5 py-3 text-ink-soft num">{Math.round(p.d)} km</td>
                      <td className="px-5 py-3 font-semibold num">{lpa(p.median)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-line-soft"><div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${b * 100}%`, background: b >= 0.5 ? "#f0a202" : col.lapis }} /></div>
                          <span className="num">{Math.round(b * 100)}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <p className="mt-4 flex gap-2 text-[0.8rem] text-muted"><Info size={14} className="mt-0.5 shrink-0" />NIRF publishes one median per college, not per role. Packages inside a college are modelled as a log-normal spread around that median, the same model the match score uses.</p>
        </>
      )}
    </div>
  );
}
