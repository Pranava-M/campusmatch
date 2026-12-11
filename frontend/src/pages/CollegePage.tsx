import { ArrowLeft, Award, Building2, Check, ExternalLink, GraduationCap, Info, Lightbulb, MapPin, Plus, Target, Users, Wallet } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import OfferCurve from "../components/OfferCurve";
import Contours from "../components/Contours";
import ScoreDial from "../components/ScoreDial";
import { PART_COLOR, VerdictTag } from "../components/ScoreParts";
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

  const rankChip = college.nirfRankLabel
    ? (/^\d+$/.test(college.nirfRankLabel) ? `NIRF #${college.nirfRankLabel}` : college.nirfRankLabel.includes("-")
      ? `NIRF ${college.nirfRankLabel}` : college.nirfRankLabel) : null;

  return (
    <div>
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div className="absolute inset-0 text-lapis [mask-image:linear-gradient(90deg,transparent_35%,black_80%)]">
          <Contours className="drift" seed={college.id * 7 + 3} cx={0.86} cy={0.4} opacity={0.14} />
        </div>
        <div className="relative px-5 pt-6 pb-7 sm:px-10">
          <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/app/search"))}
            className="mb-5 inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
            <ArrowLeft size={15} /> Back to results
          </button>
          <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
            {s && s.verdict !== "NO_PIPELINE" && (
              <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 260, damping: 22 }} className="flex flex-col items-center gap-2">
                <ScoreDial components={s.components} score={s.score} size={156} verdict={s.verdict} />
                <VerdictTag verdict={s.verdict} label={s.verdictLabel} />
              </motion.div>
            )}
            <div className="min-w-0 flex-1">
              <p className="eyebrow">Match for {openings} {plural(role?.name ?? roleCode, openings)} at {lpa(committedOffer)}</p>
              <h1 className="mt-1 text-[2.3rem] font-bold">{college.name}</h1>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="chip"><MapPin size={12} /> {college.city}, {college.state}</span>
                {rankChip && <span className="chip"><Award size={12} /> {rankChip}</span>}
                {college.institutionType && <span className="chip"><Building2 size={12} /> {college.institutionType}</span>}
                {college.established && <span className="chip">Founded {college.established}</span>}
                {college.naacGrade && <span className="chip">NAAC {college.naacGrade}</span>}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <label className="text-sm text-ink-soft">
                  <span className="sr-only">Role</span>
                  <select className="field w-auto py-2 font-semibold" value={roleCode} onChange={(e) => changeRole(e.target.value)}>
                    {roles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
                  </select>
                </label>
                <button className={`btn ${listed ? "btn-quiet text-good" : "btn-primary"}`} onClick={shortlist} disabled={listed || !s}>
                  {listed ? <><Check size={16} /> On shortlist</> : <><Plus size={16} /> Add to shortlist</>}
                </button>
              </div>
            </div>
          </div>

          {s && s.verdict !== "NO_PIPELINE" && (
            <motion.dl className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" variants={listVariants} initial="hidden" animate="show">
              <Kpi icon={<Users size={17} />} label={`Placed, ${s.latestYear} batch`} tint="lapis">
                <CountUp value={s.placementPercent} />%
              </Kpi>
              <Kpi icon={<Wallet size={17} />} label="Median package" tint="good">
                <CountUp value={s.medianLpa} decimals={1} /> <span className="text-base font-semibold text-muted">LPA</span>
              </Kpi>
              <Kpi icon={<Target size={17} />} label="Your offer beats" tint="marigold">
                <CountUp value={Math.round(s.offerPercentile * 100)} />% <span className="text-base font-semibold text-muted">of packages</span>
              </Kpi>
              <Kpi icon={<GraduationCap size={17} />} label="Likely hires" tint="ink">
                <CountUp value={s.expectedHires} /> <span className="text-base font-semibold text-muted">of {openings}</span>
              </Kpi>
            </motion.dl>
          )}
        </div>
      </section>

      <div className="px-5 pb-10 sm:px-10">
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
            <h2 id="score-heading" className="text-lg font-bold">How the score adds up</h2>
            <p className="mt-1 text-sm text-ink-soft">Five parts, each with the reason behind it.</p>
            <motion.ul className="mt-4 space-y-4" variants={listVariants} initial="hidden" animate="show">
              {s.components.map((c) => (
                <motion.li variants={itemVariants} key={c.key}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="flex items-center gap-2 font-semibold">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: PART_COLOR[c.key] }} />{c.label}
                    </p>
                    <p className="font-display font-semibold num"><CountUp value={c.points} /><span className="text-muted">/{c.maxPoints}</span></p>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line-soft">
                    <motion.div className="h-full rounded-full" style={{ background: PART_COLOR[c.key] }}
                      initial={{ width: 0 }} animate={{ width: `${(c.points / c.maxPoints) * 100}%` }}
                      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.3 }} />
                  </div>
                  <p className="mt-1.5 text-sm text-ink-soft">{c.explanation}</p>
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
              <input type="range" className="offer-slider mt-2 w-full"
                min={Math.max(1, Math.floor(s.medianLpa * 0.5))} max={Math.ceil(s.medianLpa * 2.2)} step={0.1}
                value={offer} onChange={(e) => setOffer(e.target.valueAsNumber)} />
            </label>
            <ul className="mt-5 space-y-2.5 border-t border-line-soft pt-4 text-[0.95rem]">
              {s.insights.map((i) => (
                <li key={i} className="flex gap-2.5"><Lightbulb size={17} className="mt-0.5 shrink-0 text-marigold" />{i}</li>
              ))}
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
                <tr key={r.branch} className={`border-b border-line-soft transition-colors hover:bg-paper ${weight > 0 ? "" : "text-muted"}`}>
                  <td className="py-2.5 pr-3 font-semibold">{shortName(r.branch)}</td>
                  <td className="py-2.5 pr-3">
                    {weight > 0
                      ? <span className="inline-flex items-center gap-2"><span className="h-1.5 w-14 overflow-hidden rounded-full bg-line-soft"><span className="block h-full rounded-full bg-lapis" style={{ width: `${weight * 100}%` }} /></span><span className="font-semibold text-lapis">{Math.round(weight * 100)}%</span></span>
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
              <ComposedChart data={s.trend} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
                <defs>
                  <linearGradient id="rateFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2445a8" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#2445a8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--color-line-soft)" vertical={false} />
                <XAxis dataKey="year" tickLine={false} axisLine={{ stroke: "var(--color-line)" }} />
                <YAxis yAxisId="rate" domain={[0, 100]} unit="%" tickLine={false} axisLine={false} />
                <YAxis yAxisId="pay" orientation="right" unit=" L" tickLine={false} axisLine={false} />
                <Tooltip formatter={(v, name) => (name === "Placement rate" ? `${v}%` : `${v} LPA`)}
                  contentStyle={{ borderRadius: 10, border: "1px solid var(--color-line)", boxShadow: "var(--shadow-lift)" }} />
                <Legend />
                <Area yAxisId="rate" name="Placement rate" dataKey="placementPercent" stroke="var(--color-lapis)"
                  strokeWidth={2.5} fill="url(#rateFill)" dot={{ r: 4, fill: "#fff", strokeWidth: 2 }} />
                <Line yAxisId="pay" name="Median package" dataKey="medianLpa" stroke="var(--color-good)"
                  strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 4, fill: "#fff", strokeWidth: 2 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <p className="mt-6 text-[0.8rem] text-muted">
        Figures are self-reported by the college to NIRF. <Link to="/app/search" className="underline">New search</Link>
      </p>
      </div>
    </div>
  );
}

const TINT: Record<string, string> = {
  lapis: "bg-lapis-wash text-lapis", good: "bg-good-wash text-good",
  marigold: "bg-marigold-wash text-[#a86f00]", ink: "bg-line-soft text-ink",
};

function Kpi({ icon, label, tint, children }: { icon: ReactNode; label: string; tint: string; children: ReactNode }) {
  return (
    <motion.div variants={itemVariants} data-tilt className="card flex items-center gap-3.5 p-4">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TINT[tint]}`}>{icon}</span>
      <div>
        <dt className="text-[0.8rem] text-muted">{label}</dt>
        <dd className="font-display text-[1.6rem] leading-tight font-bold num">{children}</dd>
      </div>
    </motion.div>
  );
}
