import { ArrowLeft, Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import Contours from "../components/Contours";
import Logo from "../components/Logo";
import { lpa, plural } from "../lib/format";
import type { CollegeDetail, SearchResponse } from "../types";

/**
 * A printable hiring report for the hiring manager. "Save as PDF" in the browser's
 * print dialog turns it into a PDF; print styles hide the buttons.
 */
export default function ReportPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [sources, setSources] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const city = params.get("city");
    const roleCode = params.get("role");
    if (!city || !roleCode) return setError("Run a search first, then open the report from the results.");
    api.search({
      city, roleCode, radiusKm: Number(params.get("radius") ?? 40),
      openings: Number(params.get("openings") ?? 10), offerLpa: Number(params.get("offer") ?? 6),
    }).then(async (r) => {
      setResult(r);
      const top = r.results.filter((c) => c.verdict !== "NO_PIPELINE").slice(0, 10);
      const details: CollegeDetail[] = await Promise.all(top.map((c) => api.college(c.collegeId)));
      const map: Record<number, string> = {};
      details.forEach((d) => { const s = d.stats.find((x) => x.source)?.source; if (s) map[d.college.id] = s; });
      setSources(map);
    }).catch((e) => setError(e.message));
  }, [params]);

  if (error) return <p role="alert" className="p-10 text-warn">{error}</p>;
  if (!result) return <p className="p-10 text-muted">Preparing the report</p>;

  const ranked = result.results.filter((c) => c.verdict !== "NO_PIPELINE").slice(0, 10);
  const today = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
  const roleName = plural(result.role.name, result.openings);

  return (
    <div className="min-h-screen bg-paper print:bg-white">
      <div className="no-print sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-6 py-3">
        <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink">
          <ArrowLeft size={15} /> Back
        </button>
        <button onClick={() => window.print()} className="btn btn-primary"><Printer size={16} /> Print or save as PDF</button>
      </div>

      <article className="mx-auto my-8 max-w-[820px] overflow-hidden rounded-2xl bg-surface print:my-0 print:rounded-none"
        style={{ boxShadow: "var(--shadow-lift)" }}>
        <header className="relative overflow-hidden bg-ink-deep px-10 pt-9 pb-8 text-white [print-color-adjust:exact]">
          <div className="absolute inset-0 text-lapis-glow"><Contours seed={9} rings={12} cx={0.92} cy={0.3} opacity={0.3} animate={false} /></div>
          <div className="relative flex items-start justify-between gap-6">
            <Logo light />
            <div className="text-right text-sm text-white/65">
              <p>{today}</p>
              {user && <p>Prepared by {user.fullName}, {user.companyName}</p>}
            </div>
          </div>
          <h1 className="relative mt-8 text-[2.2rem] font-bold">Campus hiring report</h1>
          <p className="relative mt-1 text-lg text-white/80">
            {result.openings} {roleName} near {result.city} at <span className="font-semibold text-marigold">{lpa(result.offerLpa)}</span>
          </p>
          <dl className="relative mt-6 grid grid-cols-3 gap-3">
            {[
              ["Campuses ranked", String(ranked.length)],
              ["Campuses to visit", String(result.plan.stops.length)],
              ["Openings covered", `${result.plan.covered} of ${result.plan.openings}`],
            ].map(([k, v]) => (
              <div key={k} data-tilt className="rounded-xl bg-white/8 px-4 py-3 ring-1 ring-white/12">
                <dt className="text-[0.8rem] text-white/60">{k}</dt>
                <dd className="font-display text-[1.5rem] font-bold num">{v}</dd>
              </div>
            ))}
          </dl>
        </header>
        <div className="px-10 pb-12">

        <section className="mt-7">
          <h2 className="flex items-center gap-2 text-lg font-bold"><span className="h-4 w-1 rounded-full bg-lapis" />Recommendation</h2>
          <p className="mt-1">{result.plan.summary}</p>
          {result.plan.stops.length > 0 && (
            <ol className="mt-3 list-decimal space-y-1 pl-5">
              {result.plan.stops.map((s) => (
                <li key={s.collegeId}><strong>{s.name}</strong>: about {s.expectedHires} {s.expectedHires === 1 ? "hire" : "hires"} (score {s.score})</li>
              ))}
            </ol>
          )}
        </section>

        <section className="mt-7">
          <h2 className="flex items-center gap-2 text-lg font-bold"><span className="h-4 w-1 rounded-full bg-lapis" />Ranked campuses within {result.radiusKm} km</h2>
          <table className="mt-3 w-full text-sm num [&_td]:whitespace-nowrap [&_td:nth-child(2)]:whitespace-normal">
            <thead>
              <tr className="border-b border-ink text-left">
                <th className="py-2 pr-2">#</th>
                <th className="py-2 pr-2">College</th>
                <th className="py-2 pr-2 text-right">Score</th>
                <th className="py-2 pr-2 text-right">Placed</th>
                <th className="py-2 pr-2 text-right">Median</th>
                <th className="py-2 pr-2 text-right">Offer beats</th>
                <th className="py-2 pr-2 text-right">Likely hires</th>
                <th className="py-2 text-right">Offer for 60%</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((c, i) => (
                <tr key={c.collegeId} className="border-b border-line-soft align-top">
                  <td className="py-2 pr-2">{i + 1}</td>
                  <td className="py-2 pr-2">
                    <span className="font-semibold">{c.name}</span>
                    <br /><span className="text-muted">{c.verdictLabel}, {Math.round(c.distanceKm)} km</span>
                  </td>
                  <td className="py-2 pr-2 text-right font-semibold">{c.score}</td>
                  <td className="py-2 pr-2 text-right">{Math.round(c.placementPercent)}%</td>
                  <td className="py-2 pr-2 text-right">{lpa(c.medianLpa)}</td>
                  <td className="py-2 pr-2 text-right">{Math.round(c.offerPercentile * 100)}%</td>
                  <td className="py-2 pr-2 text-right">{c.expectedHires}</td>
                  <td className="py-2 text-right">{lpa(c.suggestedOfferLpa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="mt-7 break-inside-avoid">
          <h2 className="flex items-center gap-2 text-lg font-bold"><span className="h-4 w-1 rounded-full bg-lapis" />How the score is calculated</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Each campus gets up to 100 points: package competitiveness (30), placement strength (25), talent pool (20),
            placement trend (10) and institution quality (15). Only branches that fit the role count. Where a college
            publishes college-wide figures only, about {Math.round(result.role.allUgShare * 100)}% of its graduates are
            assumed to fit a {result.role.name} role. Expected hires assume about 1 in 10 interested graduates applies,
            clears the interview rounds and accepts.
          </p>
        </section>

        <section className="mt-7 break-inside-avoid">
          <h2 className="flex items-center gap-2 text-lg font-bold"><span className="h-4 w-1 rounded-full bg-lapis" />Sources</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Placement figures are from each college's NIRF 2025 filing (Ministry of Education), reported by the college
            itself. Salaries are medians of placed graduates.
          </p>
          <ul className="mt-2 space-y-0.5 text-[0.8rem] break-all text-ink-soft">
            {ranked.filter((c) => sources[c.collegeId]).map((c) => (
              <li key={c.collegeId}>{c.name}: {sources[c.collegeId]}</li>
            ))}
          </ul>
        </section>
        </div>
      </article>
    </div>
  );
}
