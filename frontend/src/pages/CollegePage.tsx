import { ArrowLeft, Check, ExternalLink, Info, Plus } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import OfferCurve from "../components/OfferCurve";
import { PART_COLOR, ScoreBar, VerdictTag } from "../components/ScoreParts";
import { useToast } from "../components/Toast";
import { CountUp, itemVariants, listVariants } from "../lib/anim";
import { lpa, plural } from "../lib/format";
import { percentileOf } from "../lib/salary";
import type { CollegeDetail, Role } from "../types";

const SHORT: Record<string, string> = { AIDS: "AI&DS", AIML: "AI&ML", ALL_UG: "All B.E./B.Tech" };
const shortName = (branch: string) => SHORT[branch] ?? branch;

export default function CollegePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const roleCode = params.get("role") ?? "FRONTEND";
  const openings = Number(params.get("openings") ?? 10);
  const committedOffer = Number(params.get("offer") ?? 6);

  const [offer, setOffer] = useState(committedOffer);
  const [detail, setDetail] = useState<CollegeDetail | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [listed, setListed] = useState(false);
  const toast = useToast();

  useEffect(() => { api.roles().then(setRoles).catch(() => undefined); }, []);
  useEffect(() => setOffer(committedOffer), [committedOffer]);

  useEffect(() => {
    let cancelled = false;
    api.college(Number(id), roleCode, openings, committedOffer)
      .then((d) => !cancelled && setDetail(d))
      .catch((e) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [id, roleCode, openings, committedOffer]);

  useEffect(() => {
    api.shortlist()
      .then((items) => setListed(items.some((i) => i.collegeId === Number(id) && i.roleCode === roleCode)))
      .catch(() => undefined);
  }, [id, roleCode]);

  // Re-score once the slider has rested for a moment.
  useEffect(() => {
    if (offer === committedOffer) return;
    const t = setTimeout(() => {
      const next = new URLSearchParams(params);
      next.set("offer", offer.toFixed(1));
      setParams(next, { replace: true });
    }, 350);
    return () => clearTimeout(t);
  }, [offer, committedOffer, params, setParams]);

  const role = roles.find((r) => r.code === roleCode);
  const s = detail?.score ?? null;

  const weightOf = (branch: string) =>
    branch === "ALL_UG" ? (s?.dataLevel === "COLLEGE" ? role?.allUgShare ?? 0 : 0) : role?.branchWeights[shortName(branch)] ?? 0;
  const latestYear = useMemo(() => Math.max(0, ...(detail?.stats.map((r) => r.year) ?? [])), [detail]);
  const latestRows = (detail?.stats ?? []).filter((r) => r.year === latestYear)
    .sort((a, b) => weightOf(b.branch) - weightOf(a.branch) || b.graduating - a.graduating);

  if (error) return <p role="alert" className="p-10 text-warn">{error}</p>;
  if (!detail) return <p className="p-10 text-muted">Loading college</p>;

  const { college } = detail;
  const livePct = s ? percentileOf(offer, s.medianLpa, s.salarySigma) : 0;

  async function shortlist() {
    try {
      await api.addToShortlist(college.id, roleCode, openings, committedOffer);
      setListed(true);
      toast(`Added ${college.name} to your shortlist`);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  }

  function changeRole(code: string) {
    const next = new URLSearchParams(params);
    next.set("role", code);
    setParams(next, { replace: true });
  }

  return (
    <div className="px-5 py-7 sm:px-10">
      <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/app/search"))}
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
        <ArrowLeft size={15} /> Back to results
      </button>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[2.1rem] font-bold">{college.name}</h1>
          <p className="mt-1 text-ink-soft">
            {college.city}, {college.state}.{" "}
            {[college.institutionType, college.established && `founded ${college.established}`,
              college.naacGrade && `NAAC ${college.naacGrade}`,
              college.nirfRankLabel && `NIRF 2025 engineering rank ${college.nirfRankLabel}`]
              .filter(Boolean).join(", ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm text-ink-soft">
            <span className="sr-only">Role</span>
            <select className="field w-auto" value={roleCode} onChange={(e) => changeRole(e.target.value)}>
              {roles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
            </select>
          </label>
          <button className="btn btn-primary" onClick={shortlist} disabled={listed || !s}>
            {listed ? <><Check size={16} /> On shortlist</> : <><Plus size={16} /> Add to shortlist</>}
          </button>
        </div>
      </header>

      {(college.dataNote || s?.dataLevel === "COLLEGE") && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="mt-5 flex gap-2.5 rounded-lg border border-lapis/20 bg-lapis-wash px-4 py-3 text-sm text-ink-soft">
          <Info size={17} className="mt-0.5 shrink-0 text-lapis" />
          <div className="space-y-1">
            {s?.dataLevel === "COLLEGE" && (
              <p>This college publishes college-wide placement figures, not branch-wise ones. The talent pool assumes
                about {Math.round((role?.allUgShare ?? 0.5) * 100)}% of its graduates fit a {role?.name ?? "this role"} role.</p>
            )}
            {college.dataNote && <p>{college.dataNote}</p>}
          </div>
        </motion.div>
      )}

      {s && s.verdict === "NO_PIPELINE" && (
        <p className="card mt-6 p-6 text-ink-soft">
          {college.name} has no graduates in the branches a {role?.name ?? "this role"} hires from. Pick another role
          above, or see the branch results below.
        </p>
      )}

      {s && s.verdict !== "NO_PIPELINE" && (
        <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <section className="card p-6" aria-labelledby="score-heading">
            <h2 id="score-heading" className="text-lg font-bold">Match for {openings} {plural(role?.name ?? roleCode, openings)} at {lpa(committedOffer)}</h2>
            <div className="mt-4 flex items-end gap-4">
              <p className="font-display text-[4.2rem] leading-[0.85] font-bold num"><CountUp value={s.score} duration={1.2} /></p>
              <div className="pb-1">
                <p className="text-sm text-muted">out of 100</p>
                <VerdictTag verdict={s.verdict} label={s.verdictLabel} />
              </div>
            </div>
            <div className="mt-5"><ScoreBar components={s.components} tall /></div>
            <motion.ul className="mt-5 divide-y divide-line-soft" variants={listVariants} initial="hidden" animate="show">
              {s.components.map((c) => (
                <motion.li variants={itemVariants} key={c.key} className="grid grid-cols-[0.7rem_1fr_auto] gap-x-3 py-3">
                  <span className="mt-1.5 h-2.5 w-2.5 rounded-[2px]" style={{ background: PART_COLOR[c.key] }} />
                  <div>
                    <p className="font-semibold">{c.label}</p>
                    <p className="text-sm text-ink-soft">{c.explanation}</p>
                  </div>
                  <p className="font-display font-semibold num"><CountUp value={c.points} /><span className="text-muted">/{c.maxPoints}</span></p>
                </motion.li>
              ))}
            </motion.ul>
          </section>

          <section className="card p-6" aria-labelledby="offer-heading">
            <h2 id="offer-heading" className="text-lg font-bold">Where your offer lands</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Packages {s.dataLevel === "COLLEGE" ? "B.E./B.Tech" : s.branches.map((b) => b.shortName).join(", ")} students
              received in {s.latestYear}. Students in
              the shaded part were paid less than your offer, so it would be an upgrade for them.
            </p>
            <div className="mt-4"><OfferCurve median={s.medianLpa} sigma={s.salarySigma} offer={offer} /></div>
            <label className="mt-4 block">
              <span className="label">Try a different offer: <span className="num text-ink">{lpa(offer)}</span>, higher than {Math.round(livePct * 100)}% of packages</span>
              <input type="range" className="w-full accent-[var(--color-marigold)]"
                min={Math.max(1, Math.floor(s.medianLpa * 0.5))} max={Math.ceil(s.medianLpa * 2.2)} step={0.1}
                value={offer} onChange={(e) => setOffer(e.target.valueAsNumber)} />
            </label>
            <ul className="mt-5 space-y-2 border-t border-line-soft pt-4 text-[0.95rem]">
              {s.insights.map((i) => <li key={i} className="pl-4 -indent-4">{"• "}{i}</li>)}
            </ul>
          </section>
        </div>
      )}

      <section className="card mt-6 overflow-x-auto p-6" aria-labelledby="branches-heading">
        <h2 id="branches-heading" className="text-lg font-bold">Branch results for the {latestYear} batch</h2>
        <p className="mt-1 text-sm text-muted">Highlighted branches count towards this role.</p>
        <table className="mt-4 w-full min-w-[720px] text-sm num">
          <thead>
            <tr className="border-b border-line text-left text-muted">
              <th className="py-2 pr-3 font-semibold">Branch</th>
              <th className="py-2 pr-3 font-semibold">Fit for role</th>
              <th className="py-2 pr-3 text-right font-semibold">Graduating</th>
              <th className="py-2 pr-3 text-right font-semibold">Placed</th>
              <th className="py-2 pr-3 text-right font-semibold">Placement rate</th>
              <th className="py-2 pr-3 text-right font-semibold">Median</th>
              <th className="py-2 pr-3 text-right font-semibold">Average</th>
              <th className="py-2 pr-3 text-right font-semibold">Highest</th>
              <th className="py-2 text-right font-semibold">Higher studies</th>
            </tr>
          </thead>
          <tbody>
            {latestRows.map((r) => {
              const weight = weightOf(r.branch);
              return (
                <tr key={r.branch} className={`border-b border-line-soft ${weight > 0 ? "" : "text-muted"}`}>
                  <td className="py-2.5 pr-3 font-semibold">{shortName(r.branch)}</td>
                  <td className="py-2.5 pr-3">
                    {weight > 0
                      ? <span className="rounded bg-lapis-wash px-1.5 py-0.5 text-[0.8rem] font-semibold text-lapis">{Math.round(weight * 100)}%</span>
                      : "Not counted"}
                  </td>
                  <td className="py-2.5 pr-3 text-right">{r.graduating}</td>
                  <td className="py-2.5 pr-3 text-right">{r.placed}</td>
                  <td className="py-2.5 pr-3 text-right">{Math.round((100 * r.placed) / r.graduating)}%</td>
                  <td className="py-2.5 pr-3 text-right">{r.medianLpa.toFixed(2)}</td>
                  <td className="py-2.5 pr-3 text-right">{r.averageLpa !== r.medianLpa ? r.averageLpa.toFixed(2) : "Not reported"}</td>
                  <td className="py-2.5 pr-3 text-right">{r.highestLpa ? r.highestLpa.toFixed(1) : "Not reported"}</td>
                  <td className="py-2.5 text-right">{r.higherStudies || "Not reported"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-[0.8rem] text-muted">Packages in lakhs per annum.</p>
        {[...new Set(detail.stats.map((r) => r.source).filter(Boolean))].map((src) => (
          <a key={src} href={src!} target="_blank" rel="noreferrer"
            className="mt-2 inline-flex items-center gap-1.5 text-sm text-lapis hover:underline">
            <ExternalLink size={14} /> Source: the college's NIRF 2025 filing
          </a>
        ))}
      </section>

      {s && s.trend.length > 1 && (
        <section className="card mt-6 p-6" aria-labelledby="trend-heading">
          <h2 id="trend-heading" className="text-lg font-bold">How the relevant branches have placed over the years</h2>
          <div className="mt-4 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={s.trend} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
                <CartesianGrid stroke="var(--color-line-soft)" vertical={false} />
                <XAxis dataKey="year" tickLine={false} axisLine={{ stroke: "var(--color-line)" }} />
                <YAxis yAxisId="rate" domain={[0, 100]} unit="%" tickLine={false} axisLine={false} />
                <YAxis yAxisId="pay" orientation="right" unit=" L" tickLine={false} axisLine={false} />
                <Tooltip formatter={(v, name) => (name === "Placement rate" ? `${v}%` : `${v} LPA`)} />
                <Legend />
                <Line yAxisId="rate" name="Placement rate" dataKey="placementPercent" stroke="var(--color-lapis)"
                  strokeWidth={2.5} dot={{ r: 4 }} isAnimationActive={false} />
                <Line yAxisId="pay" name="Median package" dataKey="medianLpa" stroke="var(--color-good)"
                  strokeWidth={2.5} dot={{ r: 4 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <p className="mt-6 text-[0.8rem] text-muted">
        Figures are self-reported by the college to NIRF. <Link to="/app/search" className="underline">New search</Link>
      </p>
    </div>
  );
}
