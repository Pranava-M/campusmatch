import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import { latest, loadColleges, loadListed, pooled, useShared, type ListedRow } from "../lib/data";
import { lpa } from "../lib/format";
import { useTheme } from "../lib/theme";
import type { CollegeSummary } from "../types";

/** Each state as a tile, placed roughly where it sits on the map of India. [column, row, short name] */
const TILES: Record<string, [number, number, string]> = {
  "Jammu and Kashmir": [2, 0, "JK"],
  "Chandigarh": [1, 1, "CH"], "Punjab": [2, 1, "PB"], "Himachal Pradesh": [3, 1, "HP"], "Uttarakhand": [4, 1, "UK"], "Arunachal Pradesh": [8, 1, "AR"],
  "Rajasthan": [1, 2, "RJ"], "Haryana": [2, 2, "HR"], "Delhi": [3, 2, "DL"], "Uttar Pradesh": [4, 2, "UP"], "Bihar": [5, 2, "BR"], "Sikkim": [6, 2, "SK"], "Assam": [7, 2, "AS"], "Nagaland": [8, 2, "NL"],
  "Dadra and Nagar Haveli": [0, 3, "DN"], "Gujarat": [1, 3, "GJ"], "Madhya Pradesh": [2, 3, "MP"], "Chhattisgarh": [3, 3, "CG"], "Jharkhand": [4, 3, "JH"], "West Bengal": [5, 3, "WB"], "Meghalaya": [6, 3, "ML"], "Manipur": [7, 3, "MN"],
  "Daman and Diu": [0, 4, "DD"], "Maharashtra": [1, 4, "MH"], "Telangana": [2, 4, "TS"], "Odisha": [3, 4, "OD"], "Tripura": [6, 4, "TR"], "Mizoram": [7, 4, "MZ"],
  "Goa": [0, 5, "GA"], "Karnataka": [1, 5, "KA"], "Andhra Pradesh": [2, 5, "AP"],
  "Kerala": [1, 6, "KL"], "Tamil Nadu": [2, 6, "TN"], "Puducherry": [3, 6, "PY"],
  "Andaman and Nicobar Islands": [6, 6, "AN"],
};
const COLS = 9, ROWS = 7;

type MetricKey = "all" | "eng" | "mgmt" | "mca" | "grads" | "median";
const METRICS: { key: MetricKey; label: string; unit: (v: number) => string; about: string }[] = [
  { key: "all", label: "All campuses", unit: (v) => v.toLocaleString("en-IN"), about: "AICTE-approved institutes, plus the NIRF colleges, 2025-26" },
  { key: "eng", label: "Engineering", unit: (v) => v.toLocaleString("en-IN"), about: "Campuses approved to run engineering and technology programmes" },
  { key: "mgmt", label: "Management", unit: (v) => v.toLocaleString("en-IN"), about: "Campuses approved to run management (MBA, PGDM) programmes" },
  { key: "mca", label: "Computer applications", unit: (v) => v.toLocaleString("en-IN"), about: "Campuses approved to run MCA programmes" },
  { key: "grads", label: "Graduates with data", unit: (v) => v.toLocaleString("en-IN"), about: "Latest graduating batch at colleges with NIRF placement filings" },
  { key: "median", label: "Typical package", unit: (v) => (v ? lpa(v) : "No data"), about: "Graduate-weighted median package at colleges with NIRF filings" },
];

interface StateStat { name: string; all: number; eng: number; mgmt: number; mca: number; grads: number; median: number; programs: Map<string, number>; types: Map<string, number>; colleges: CollegeSummary[] }

function blank(name: string): StateStat {
  return { name, all: 0, eng: 0, mgmt: 0, mca: 0, grads: 0, median: 0, programs: new Map(), types: new Map(), colleges: [] };
}

function mix(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
}

function simpleType(t: string | null) {
  if (!t) return "Other";
  if (/private/i.test(t)) return "Private";
  if (/aided/i.test(t)) return "Government aided";
  if (/gov|central|state/i.test(t)) return "Government";
  return "Other";
}

export default function TalentPage() {
  const { data: listed, error } = useShared(loadListed);
  const { data: colleges } = useShared(loadColleges);
  const [metric, setMetric] = useState<MetricKey>("eng");
  const [picked, setPicked] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [theme] = useTheme();

  const states = useMemo(() => {
    const by = new Map<string, StateStat>(Object.keys(TILES).map((n) => [n, blank(n)]));
    (listed ?? []).forEach((r: ListedRow) => {
      const s = by.get(r[3]); if (!s) return;
      s.all++;
      const progs = (r[7] ?? "").split(";").map((p) => p.trim()).filter(Boolean);
      progs.forEach((p) => s.programs.set(p, (s.programs.get(p) ?? 0) + 1));
      if (progs.some((p) => /engineering/i.test(p))) s.eng++;
      if (progs.some((p) => /management/i.test(p))) s.mgmt++;
      if (progs.some((p) => /computer applications/i.test(p))) s.mca++;
      const t = simpleType(r[6]); s.types.set(t, (s.types.get(t) ?? 0) + 1);
    });
    (colleges ?? []).forEach((c) => {
      const s = by.get(c.state); if (!s) return;
      s.all++; s.eng++; s.colleges.push(c);
      s.grads += latest(c)?.graduating ?? 0;
    });
    by.forEach((s) => { if (s.colleges.length) s.median = pooled(s.colleges).medianLpa; });
    return by;
  }, [listed, colleges]);

  const m = METRICS.find((x) => x.key === metric)!;
  const values = [...states.values()].map((s) => s[metric]);
  const max = Math.max(1, ...values);
  const minPositive = Math.min(...values.filter((v) => v > 0), max);
  const ranked = [...states.values()].filter((s) => s[metric] > 0).sort((a, b) => b[metric] - a[metric]);
  const focusName = hover ?? picked ?? ranked[0]?.name ?? null;
  const focus = focusName ? states.get(focusName)! : null;
  const [lo, hi] = theme === "dark" ? ["#16233f", "#9db2f5"] : ["#e3e9f8", "#1a3584"];
  const shade = (v: number) => {
    if (v <= 0) return null;
    // Square-root scale so a few very large states do not wash out the rest.
    const t = metric === "median" ? (v - minPositive) / Math.max(0.01, max - minPositive) : Math.sqrt(v / max);
    return mix(lo, hi, Math.max(0.08, Math.min(1, t)));
  };
  const total = values.reduce((a, b) => a + b, 0);

  return (
    <div className="page">
      <PageHeader kicker="Insights" title="Talent map of India">
        Where campuses and graduates are concentrated, state by state. Pick a measure, then point at a state to see what it offers.
      </PageHeader>

      <div className="mt-9 flex flex-wrap gap-2" role="group" aria-label="Measure">
        {METRICS.map((x) => (
          <button key={x.key} onClick={() => setMetric(x.key)} aria-pressed={metric === x.key}
            className={`relative rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${metric === x.key ? "text-white" : "border border-line bg-surface text-ink-soft hover:text-ink"}`}>
            {metric === x.key && <motion.span layoutId="metric-pill" className="absolute inset-0 rounded-full bg-lapis" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
            <span className="relative">{x.label}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">{m.about}.{metric !== "median" && listed && <> {m.unit(total)} in total.</>}</p>

      {error && <p className="mt-6 text-warn">{error}</p>}

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-8">
          <div className="mx-auto grid max-w-[640px] gap-1.5" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${ROWS}, auto)` }}
            onMouseLeave={() => setHover(null)}>
            {Object.entries(TILES).map(([name, [c, r, abbr]], i) => {
              const s = states.get(name)!;
              const v = s[metric];
              const fill = listed ? shade(v) : null;
              const dark = fill && (metric === "median" ? (v - minPositive) / Math.max(0.01, max - minPositive) : Math.sqrt(v / max)) > 0.45;
              const isFocus = focusName === name;
              return (
                <motion.button key={name} type="button" aria-label={`${name}: ${m.unit(v)}`}
                  onMouseEnter={() => setHover(name)} onFocus={() => setHover(name)} onClick={() => setPicked(name)}
                  initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: isFocus ? 1.08 : 1 }}
                  transition={{ opacity: { delay: i * 0.015 }, scale: { type: "spring", stiffness: 400, damping: 26 } }}
                  className={`relative aspect-square rounded-[10px] text-left transition-[background-color,box-shadow] duration-500 ${isFocus ? "z-10 shadow-[var(--shadow-lift)] ring-2 ring-marigold" : ""}`}
                  style={{ gridColumn: c + 1, gridRow: r + 1, background: fill ?? "var(--color-line-soft)" }}>
                  <span className={`absolute top-1.5 left-2 text-[0.72rem] font-semibold sm:text-[0.8rem] ${dark ? "text-white" : "text-ink"}`}>{abbr}</span>
                  <span className={`absolute right-2 bottom-1.5 hidden text-[0.68rem] sm:block num ${dark ? "text-white/80" : "text-muted"}`}>
                    {listed && v > 0 ? (metric === "median" ? v.toFixed(1) : v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v) : ""}
                  </span>
                </motion.button>
              );
            })}
          </div>
          <div className="mx-auto mt-6 flex max-w-[640px] items-center gap-3 text-[0.78rem] text-muted">
            <span>{metric === "median" ? lpa(minPositive) : "Fewer"}</span>
            <span className="h-2 flex-1 rounded-full" style={{ background: `linear-gradient(90deg, ${mix(lo, hi, 0.08)}, ${hi})` }} />
            <span>{metric === "median" ? lpa(max) : "More"}</span>
            <span className="ml-3 flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-line-soft" />No data</span>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-6">
          {focus ? (
            <motion.div key={focus.name} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
              <p className="text-sm text-muted">{ranked.findIndex((s) => s.name === focus.name) >= 0 ? `Ranks ${ranked.findIndex((s) => s.name === focus.name) + 1} of ${ranked.length} for ${m.label.toLowerCase()}` : "No figures for this measure"}</p>
              <h2 className="mt-1 font-display text-[1.9rem] font-semibold tracking-tight">{focus.name}</h2>
              <div className="mt-5 grid grid-cols-3 gap-4">
                {[["Campuses", focus.all.toLocaleString("en-IN")], ["Engineering", focus.eng.toLocaleString("en-IN")], ["Typical package", focus.median ? lpa(focus.median) : "No data"]].map(([k, v]) => (
                  <div key={k}><p className="text-[0.78rem] text-muted">{k}</p><p className="mt-1 font-display text-xl font-semibold num">{v}</p></div>
                ))}
              </div>

              {focus.programs.size > 0 && (
                <>
                  <h3 className="mt-7 text-sm font-semibold">Programmes offered</h3>
                  <ul className="mt-3 space-y-2">
                    {[...focus.programs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p, n]) => (
                      <li key={p} className="text-sm">
                        <div className="flex justify-between"><span className="text-ink-soft">{p}</span><span className="font-semibold num">{n}</span></div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line-soft">
                          <motion.div className="h-full rounded-full bg-lapis" initial={{ width: 0 }} animate={{ width: `${(n / Math.max(1, focus.all)) * 100}%` }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {focus.types.size > 0 && (
                <>
                  <h3 className="mt-7 text-sm font-semibold">Who runs them</h3>
                  <div className="mt-3 flex h-2.5 overflow-hidden rounded-full">
                    {[...focus.types.entries()].sort((a, b) => b[1] - a[1]).map(([t, n], i) => (
                      <div key={t} title={`${t}: ${n}`} style={{ width: `${(n / [...focus.types.values()].reduce((a, b) => a + b, 0)) * 100}%`, background: ["#2f55c4", "#148f77", "#f0a202", "#8a97a8"][i % 4] }} />
                    ))}
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.8rem] text-ink-soft">
                    {[...focus.types.entries()].sort((a, b) => b[1] - a[1]).map(([t, n], i) => (
                      <li key={t} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: ["#2f55c4", "#148f77", "#f0a202", "#8a97a8"][i % 4] }} />{t} <span className="num">{n}</span></li>
                    ))}
                  </ul>
                </>
              )}

              {focus.colleges.length > 0 && (
                <>
                  <h3 className="mt-7 text-sm font-semibold">Colleges with placement data</h3>
                  <ul className="mt-2 divide-y divide-line-soft">
                    {[...focus.colleges].sort((a, b) => (a.nirfRank ?? 999) - (b.nirfRank ?? 999)).slice(0, 5).map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <Link to={`/app/colleges/${c.id}`} className="min-w-0 truncate font-medium hover:text-lapis">{c.name}</Link>
                        <span className="shrink-0 text-muted num">{lpa(latest(c)?.medianLpa ?? 0)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </motion.div>
          ) : <div className="shimmer h-80 rounded-xl" />}
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-6">
        <h2 className="section-title">Top states for {m.label.toLowerCase()}</h2>
        <ol className="mt-5 grid gap-x-10 gap-y-3 md:grid-cols-2">
          {ranked.slice(0, 10).map((s, i) => (
            <li key={s.name} className="grid grid-cols-[24px_1fr_auto] items-center gap-3 text-sm" onMouseEnter={() => setHover(s.name)} onMouseLeave={() => setHover(null)}>
              <span className="text-muted num">{i + 1}</span>
              <div>
                <p className="font-medium">{s.name}</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line-soft">
                  <motion.div className="h-full rounded-full bg-lapis" initial={{ width: 0 }} animate={{ width: `${(s[metric] / max) * 100}%` }} transition={{ duration: 0.7, delay: i * 0.04, ease: [0.16, 1, 0.3, 1] }} />
                </div>
              </div>
              <span className="font-semibold num">{m.unit(s[metric])}</span>
            </li>
          ))}
        </ol>
      </section>
      <p className="mt-4 text-[0.8rem] text-muted">Sources: AICTE list of approved institutes 2025-26 and NIRF 2025 filings. Campus counts are by the state AICTE lists for each institute.</p>
    </div>
  );
}
