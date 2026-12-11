import { ArrowLeft, ExternalLink } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from "recharts";
import Contours from "../components/Contours";
import ScoreDial from "../components/ScoreDial";
import { PART_COLOR, VerdictTag } from "../components/ScoreParts";
import { lpa, plural } from "../lib/format";
import type { CollegeDetail, Role } from "../types";

const SERIES = ["#2445a8", "#148f77", "#7c5cc4"];

type Detail = CollegeDetail & { score: NonNullable<CollegeDetail["score"]> };

/** Two or three campuses side by side for the same hire. The best value in each row is marked. */
export default function ComparePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const ids = (params.get("ids") ?? "").split(",").map(Number).filter(Boolean).slice(0, 3);
  const roleCode = params.get("role") ?? "FRONTEND";
  const openings = Number(params.get("openings") ?? 10);
  const offer = Number(params.get("offer") ?? 6);
  const [details, setDetails] = useState<Detail[] | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.roles().then((rs) => setRole(rs.find((r) => r.code === roleCode) ?? null)).catch(() => undefined);
    Promise.all(ids.map((id) => api.college(id, roleCode, openings, offer)))
      .then((ds) => setDetails(ds.filter((d): d is Detail => d.score !== null)))
      .catch((e) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.toString()]);

  if (error) return <p role="alert" className="p-10 text-warn">{error}</p>;
  if (!details) return <p className="p-10 text-muted">Loading campuses</p>;
  if (details.length < 2) {
    return (
      <div className="p-10">
        <p className="text-ink-soft">Pick two or three campuses on the search page to compare them.</p>
        <Link to="/app/search" className="btn btn-primary mt-4">Find campuses</Link>
      </div>
    );
  }

  const best = (values: number[], higherIsBetter = true) => {
    const target = higherIsBetter ? Math.max(...values) : Math.min(...values);
    return values.map((v) => v === target && values.filter((x) => x === target).length < values.length);
  };

  const radar = details[0].score.components.map((c, ci) => {
    const row: Record<string, string | number> = { part: c.label.replace(" competitiveness", "").replace(" strength", "") };
    details.forEach((d, i) => {
      const p = d.score.components[ci];
      row[`c${i}`] = Math.round((p.points / p.maxPoints) * 100);
    });
    return row;
  });

  const rows: { label: string; values: number[]; show: (v: number, d: Detail) => ReactNode; lowerIsBetter?: boolean }[] = [
    { label: "Placed (latest batch)", values: details.map((d) => d.score.placementPercent), show: (v) => `${Math.round(v)}%` },
    { label: "Median package", values: details.map((d) => d.score.medianLpa), show: (v) => lpa(v) },
    { label: "Your offer beats", values: details.map((d) => d.score.offerPercentile), show: (v) => `${Math.round(v * 100)}% of packages` },
    { label: "Likely hires", values: details.map((d) => d.score.expectedHires), show: (v) => `${v} of ${openings}` },
    { label: "Offer to beat 60%", values: details.map((d) => d.score.suggestedOfferLpa), show: (v) => lpa(v), lowerIsBetter: true },
    { label: "Distance from centre", values: details.map((d) => d.score.distanceKm), show: (v) => `${Math.round(v)} km`, lowerIsBetter: true },
  ];

  return (
    <div className="relative px-5 py-7 sm:px-10">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 text-lapis [mask-image:linear-gradient(180deg,black,transparent)]">
        <Contours className="drift" seed={53} cx={0.9} cy={0.2} opacity={0.12} />
      </div>
      <button onClick={() => navigate(-1)} className="relative mb-5 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft size={15} /> Back to results
      </button>
      <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative text-[2.2rem] font-bold">Compare campuses</motion.h1>
      <p className="relative text-ink-soft">
        For {openings} {plural(role?.name ?? roleCode, openings)} at {lpa(offer)}. Dots mark the best value in each row.
      </p>

      <div className="mt-7 overflow-x-auto">
        <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-x-3 num">
          <thead>
            <tr>
              <th className="w-44" />
              {details.map((d, i) => (
                <th key={d.college.id} className="h-px align-top text-left font-normal">
                  <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                    className="card relative h-full overflow-hidden p-5">
                    <span className="absolute inset-x-0 top-0 h-1" style={{ background: SERIES[i] }} />
                    <div className="flex items-center gap-4">
                      <ScoreDial components={d.score.components} score={d.score.score} size={92} verdict={d.score.verdict} delay={i * 0.1} />
                      <div className="min-w-0">
                        <Link to={`/app/colleges/${d.college.id}?role=${roleCode}&openings=${openings}&offer=${offer}`}
                          className="font-semibold leading-snug hover:text-lapis">{d.college.name}</Link>
                        <p className="text-sm text-muted">{d.college.city}{rankText(d.college.nirfRankLabel)}</p>
                        <div className="mt-2"><VerdictTag verdict={d.score.verdict} label={d.score.verdictLabel} /></div>
                      </div>
                    </div>
                  </motion.div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {details[0].score.components.map((c, ci) => {
              const values = details.map((d) => d.score.components[ci].points);
              const marks = best(values);
              return (
                <tr key={c.key}>
                  <td className="py-3 pr-2 text-sm">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: PART_COLOR[c.key] }} />
                    {c.label}
                  </td>
                  {details.map((d, i) => (
                    <Cell key={d.college.id} best={marks[i]}>{values[i]} / {c.maxPoints}</Cell>
                  ))}
                </tr>
              );
            })}
            {rows.map((row) => {
              const marks = best(row.values, !row.lowerIsBetter);
              return (
                <tr key={row.label}>
                  <td className="py-3 pr-2 text-sm text-ink-soft">{row.label}</td>
                  {details.map((d, i) => <Cell key={d.college.id} best={marks[i]}>{row.show(row.values[i], d)}</Cell>)}
                </tr>
              );
            })}
            <tr>
              <td className="py-3 pr-2 text-sm text-ink-soft">What stands out</td>
              {details.map((d) => <td key={d.college.id} className="border-t border-line-soft py-3 text-sm">{d.score.insights[0]}</td>)}
            </tr>
            <tr>
              <td className="py-3 pr-2 text-sm text-ink-soft">Source</td>
              {details.map((d) => {
                const src = d.stats.find((s) => s.source)?.source;
                return (
                  <td key={d.college.id} className="border-t border-line-soft py-3 text-sm">
                    {src ? <a href={src} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-lapis hover:underline">
                      <ExternalLink size={13} /> NIRF 2025 filing</a> : "Not recorded"}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
      <section className="card mt-7 grid items-center gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_320px]" aria-label="Score shape">
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radar} outerRadius="75%">
              <PolarGrid stroke="var(--color-line)" />
              <PolarAngleAxis dataKey="part" tick={{ fill: "var(--color-ink-soft)", fontSize: 13 }} />
              <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
              {details.map((d, i) => (
                <Radar key={d.college.id} name={d.college.name} dataKey={`c${i}`} stroke={SERIES[i]} fill={SERIES[i]}
                  fillOpacity={0.12} strokeWidth={2.2} dot={{ r: 3 }} />
              ))}
              <Tooltip formatter={(v) => `${v}% of the part's points`}
                contentStyle={{ borderRadius: 10, border: "1px solid var(--color-line)", boxShadow: "var(--shadow-lift)" }} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
        <div>
          <h2 className="text-lg font-bold">Score shape</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Each point shows how much of that part's maximum the campus earned. A bigger, rounder shape is a stronger all-round match.
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {details.map((d, i) => (
              <li key={d.college.id} className="flex items-center gap-2.5">
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: SERIES[i] }} />
                <span className="truncate">{d.college.name}</span>
                <span className="ml-auto font-semibold num">{d.score.score}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

    </div>
  );
}

function rankText(label: string | null) {
  if (!label) return "";
  return /^\d+$/.test(label) ? `, NIRF #${label}` : label.includes("-") ? `, NIRF ${label}` : `, ${label}`;
}

function Cell({ best, children }: { best: boolean; children: ReactNode }) {
  return (
    <td className={`border-t border-line-soft py-3 ${best ? "font-semibold text-ink" : "text-ink-soft"}`}>
      {best && <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-marigold align-middle" aria-label="Best" />}
      {children}
    </td>
  );
}
