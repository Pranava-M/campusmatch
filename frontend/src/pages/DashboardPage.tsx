import { ArrowRight, ArrowUpRight, CalendarDays, Clock3, Route, Search, TrendingUp } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import { useAuth } from "../auth";
import PageHeader from "../components/PageHeader";
import { CountUp } from "../lib/anim";
import { latest, loadColleges, pooled, useShared } from "../lib/data";
import { lpa, plural } from "../lib/format";
import { recentSearches, searchLink } from "../lib/recent";
import { themeColors, useTheme } from "../lib/theme";
import type { ShortlistItem } from "../types";
import { STAGES, ScoreRing } from "./PipelinePage";

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function daysFromToday(iso: string) {
  const d = new Date(iso + "T00:00:00").getTime();
  const t = new Date(new Date().toDateString()).getTime();
  return Math.round((d - t) / 86400000);
}

function whenText(days: number) {
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : days > 0 ? `In ${days} days` : days === -1 ? "Yesterday" : `${-days} days ago`;
}

const fade = (i: number) => ({ initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, delay: 0.06 * i, ease: [0.16, 1, 0.3, 1] as const } });

export default function DashboardPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<ShortlistItem[] | null>(null);
  const { data: colleges } = useShared(loadColleges);
  const [theme] = useTheme();
  const col = themeColors(theme);
  const recent = useMemo(recentSearches, []);

  useEffect(() => { api.shortlist().then(setItems).catch(() => setItems([])); }, []);

  const list = items ?? [];
  const active = list.filter((i) => i.status !== "DROPPED" && i.status !== "HIRED");
  const hired = list.filter((i) => i.status === "HIRED");
  const openOpenings = active.reduce((s, i) => s + i.openings, 0);
  const hiredOpenings = hired.reduce((s, i) => s + i.openings, 0);
  const avgScore = active.length ? Math.round(active.reduce((s, i) => s + i.score, 0) / active.length) : 0;
  const upcoming = list.filter((i) => i.driveDate && daysFromToday(i.driveDate) >= 0 && i.status !== "DROPPED")
    .sort((a, b) => a.driveDate!.localeCompare(b.driveDate!));
  const next = upcoming[0];
  const firstName = user?.fullName?.split(" ")[0] ?? "there";

  const years = useMemo(() => {
    if (!colleges) return [];
    const ys = [...new Set(colleges.flatMap((c) => c.years.map((y) => y.year)))].sort();
    return ys.map((y) => { const p = pooled(colleges, y); return { year: `${y}`, median: +p.medianLpa.toFixed(2), placed: +p.placementPercent.toFixed(1) }; });
  }, [colleges]);

  const risers = useMemo(() => (colleges ?? []).map((c) => {
    const ys = [...c.years].sort((a, b) => a.year - b.year);
    const first = ys[0], last = ys[ys.length - 1];
    return { c, change: first && last && first.medianLpa > 0 ? (last.medianLpa - first.medianLpa) / first.medianLpa : 0, now: last?.medianLpa ?? 0 };
  }).filter((r) => r.change > 0).sort((a, b) => b.change - a.change).slice(0, 5), [colleges]);

  const national = colleges ? pooled(colleges) : null;

  return (
    <div className="page">
      <PageHeader kicker={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        title={`${greeting()}, ${firstName}`}
        actions={<>
          <Link to="/app/planner" className="btn btn-quiet"><Route size={16} /> Plan a drive</Link>
          <Link to="/app/search" className="btn btn-primary"><Search size={16} /> Find campuses</Link>
        </>}>
        {items === null ? "Loading your hiring overview." : list.length === 0
          ? "Start with a search. Every campus you shortlist will show up here."
          : <>{openOpenings} openings across {active.length} active {plural("campus", active.length)}{upcoming.length > 0 && <>, with {upcoming.length} {plural("drive", upcoming.length)} coming up</>}.</>}
      </PageHeader>

      {/* KPIs */}
      <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Openings still to fill", value: openOpenings, foot: `${active.length} active ${plural("campus", active.length)}` },
          { label: "Offers made", value: hiredOpenings, foot: `at ${hired.length} ${plural("campus", hired.length)}` },
          { label: "Average match score", value: avgScore, foot: "across active campuses" },
        ].map((k, i) => (
          <motion.div key={k.label} {...fade(i)} className="bg-surface p-5">
            <p className="text-sm text-muted">{k.label}</p>
            <p className="stat-value mt-3"><CountUp value={k.value} /></p>
            <p className="mt-2 text-[0.82rem] text-muted">{k.foot}</p>
          </motion.div>
        ))}
        <motion.div {...fade(3)} className="bg-surface p-5">
          <p className="text-sm text-muted">Next drive</p>
          {next ? (
            <>
              <p className="mt-3 font-display text-[1.35rem] font-semibold leading-tight tracking-tight">{whenText(daysFromToday(next.driveDate!))}</p>
              <p className="mt-1.5 truncate text-[0.88rem] text-ink-soft">{next.collegeName}</p>
            </>
          ) : <p className="mt-3 text-ink-soft">None scheduled. <Link to="/app/planner" className="font-semibold text-lapis">Plan one</Link></p>}
        </motion.div>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Pipeline */}
        <motion.section {...fade(4)} className="rounded-2xl border border-line bg-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Pipeline</h2>
            <Link to="/app/pipeline" className="flex items-center gap-1 text-sm font-semibold text-lapis">Open board <ArrowRight size={14} /></Link>
          </div>
          {list.length > 0 ? (
            <>
              <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-line-soft">
                {STAGES.map((s, i) => {
                  const n = list.filter((x) => x.status === s.status).length;
                  return n ? <motion.div key={s.status} title={`${s.label}: ${n}`} style={{ background: s.color }} initial={{ width: 0 }}
                    animate={{ width: `${(n / list.length) * 100}%` }} transition={{ duration: 0.8, delay: 0.3 + i * 0.08, ease: [0.16, 1, 0.3, 1] }} /> : null;
                })}
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                {STAGES.map((s) => (
                  <li key={s.status} className="flex items-center gap-2 text-ink-soft">
                    <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label}
                    <span className="font-semibold text-ink num">{list.filter((x) => x.status === s.status).length}</span>
                  </li>
                ))}
              </ul>
              <ul className="mt-6 divide-y divide-line-soft">
                {[...active].sort((a, b) => b.score - a.score).slice(0, 5).map((i) => (
                  <li key={i.id} className="flex items-center gap-3 py-3">
                    <ScoreRing score={i.score} size={36} color={STAGES.find((s) => s.status === i.status)!.color} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/app/colleges/${i.collegeId}?role=${i.roleCode}&openings=${i.openings}&offer=${i.offerLpa}`} className="block truncate font-semibold hover:text-lapis">{i.collegeName}</Link>
                      <p className="truncate text-[0.82rem] text-muted">{i.openings} × {i.roleName} at {lpa(i.offerLpa)}</p>
                    </div>
                    <span className="text-[0.82rem] text-muted">{STAGES.find((s) => s.status === i.status)!.label}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="mt-4 text-ink-soft">No campuses yet.</p>}
        </motion.section>

        {/* Upcoming drives */}
        <motion.section {...fade(5)} className="rounded-2xl border border-line bg-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="section-title">Upcoming drives</h2>
            <Link to="/app/planner" className="flex items-center gap-1 text-sm font-semibold text-lapis">Planner <ArrowRight size={14} /></Link>
          </div>
          {upcoming.length === 0 && <p className="mt-4 text-ink-soft">No drive dates yet. The planner can work out a route and dates for you.</p>}
          <ul className="mt-4 space-y-3">
            {upcoming.slice(0, 5).map((i) => {
              const d = new Date(i.driveDate + "T00:00:00");
              return (
                <li key={i.id} className="flex items-center gap-3.5">
                  <span className="grid w-12 shrink-0 place-items-center rounded-xl border border-line py-1.5 leading-none">
                    <span className="text-[0.68rem] font-semibold text-warn">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
                    <span className="mt-1 font-display text-[1.25rem] font-semibold num">{d.getDate()}</span>
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{i.collegeName}</p>
                    <p className="flex items-center gap-1.5 text-[0.82rem] text-muted"><CalendarDays size={12} />{whenText(daysFromToday(i.driveDate!))}, {i.openings} {plural("opening", i.openings)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </motion.section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Market pulse */}
        <motion.section {...fade(6)} className="flex flex-col rounded-2xl border border-line bg-surface p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="section-title">Campus market</h2>
              <p className="mt-1 text-sm text-muted">Typical package and placement rate across the {colleges?.length ?? 110} colleges with NIRF data</p>
            </div>
            {national && (
              <div className="flex gap-6 text-right">
                <div><p className="text-[0.78rem] text-muted">Typical package</p><p className="font-display text-xl font-semibold num">{lpa(national.medianLpa)}</p></div>
                <div><p className="text-[0.78rem] text-muted">Placed</p><p className="font-display text-xl font-semibold num">{national.placementPercent.toFixed(0)}%</p></div>
              </div>
            )}
          </div>
          <div className="mt-5 min-h-[240px] flex-1">
            {years.length > 0 ? (
              <ResponsiveContainer>
                <ComposedChart data={years} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="pulse" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={col.lapis} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={col.lapis} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={col.grid} vertical={false} />
                  <XAxis dataKey="year" tick={{ fill: col.muted, fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="m" tick={{ fill: col.muted, fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Number(v).toFixed(0)} L`} domain={[(m: number) => Math.floor(m - 1), (m: number) => Math.ceil(m + 1)]} allowDecimals={false} />
                  <YAxis yAxisId="p" orientation="right" tick={{ fill: col.muted, fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: col.surface, border: `1px solid ${col.line}`, borderRadius: 10, color: col.ink }}
                    formatter={(v, name) => name === "median" ? [`${v} LPA`, "Typical package"] : [`${v}%`, "Placed"]} />
                  <Area yAxisId="m" type="monotone" dataKey="median" stroke={col.lapis} strokeWidth={2.5} fill="url(#pulse)" animationDuration={1100} />
                  <Line yAxisId="p" type="monotone" dataKey="placed" stroke="#148f77" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3 }} animationDuration={1100} />
                </ComposedChart>
              </ResponsiveContainer>
            ) : <div className="shimmer h-full rounded-xl" />}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-5 text-[0.8rem] text-muted">
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: col.lapis }} />Typical package, weighted by students placed</span>
            <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-good" />Share of graduates placed</span>
          </p>
        </motion.section>

        <div className="space-y-6">
          {/* Rising */}
          <motion.section {...fade(7)} className="rounded-2xl border border-line bg-surface p-6">
            <h2 className="section-title flex items-center gap-2"><TrendingUp size={17} className="text-good" />Fastest-rising packages</h2>
            <ul className="mt-4 space-y-3">
              {risers.map(({ c, change, now }) => (
                <li key={c.id} className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/app/colleges/${c.id}`} className="block truncate text-[0.92rem] font-semibold hover:text-lapis">{c.name}</Link>
                    <p className="text-[0.8rem] text-muted">{c.city}, now {lpa(now)}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-good-wash px-2 py-0.5 text-[0.8rem] font-semibold text-good num">+{Math.round(change * 100)}%</span>
                </li>
              ))}
              {!colleges && [0, 1, 2].map((i) => <li key={i} className="shimmer h-9 rounded-lg" />)}
            </ul>
          </motion.section>

          {/* Recent searches */}
          <motion.section {...fade(8)} className="rounded-2xl border border-line bg-surface p-6">
            <h2 className="section-title flex items-center gap-2"><Clock3 size={16} className="text-muted" />Recent searches</h2>
            {recent.length === 0 && <p className="mt-3 text-sm text-ink-soft">Searches you run on this device will appear here.</p>}
            <ul className="mt-3 divide-y divide-line-soft">
              {recent.slice(0, 4).map((r) => (
                <li key={r.at}>
                  <Link to={searchLink(r)} className="group flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[0.92rem] font-semibold group-hover:text-lapis">{r.openings} {r.roleName}s near {r.city}</p>
                      <p className="truncate text-[0.8rem] text-muted">{r.found} {plural("college", r.found)} at {lpa(r.offerLpa)}{r.best ? `, best ${r.best}` : ""}</p>
                    </div>
                    <ArrowUpRight size={15} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-lapis" />
                  </Link>
                </li>
              ))}
            </ul>
          </motion.section>
        </div>
      </div>
      {colleges && <p className="mt-8 text-[0.8rem] text-muted">Market figures: NIRF 2025 filings, latest batch per college. {colleges.length} colleges, {colleges.reduce((s, c) => s + (latest(c)?.graduating ?? 0), 0).toLocaleString("en-IN")} graduates.</p>}
    </div>
  );
}
