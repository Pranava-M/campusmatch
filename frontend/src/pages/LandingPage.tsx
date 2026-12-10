import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import Logo from "../components/Logo";
import OfferCurve from "../components/OfferCurve";
import { PART_COLOR, ScoreBar } from "../components/ScoreParts";
import type { PartKey, ScoreComponent } from "../types";

const PARTS: { key: PartKey; label: string; max: number; text: string }[] = [
  { key: "package", label: "Package competitiveness", max: 30,
    text: "What share of students in the matching branches were paid less than your offer." },
  { key: "placement", label: "Placement strength", max: 25,
    text: "How many graduates of those branches were placed in the latest batch." },
  { key: "talent", label: "Talent pool", max: 20,
    text: "Whether enough graduates would want your offer to fill your openings." },
  { key: "trend", label: "Placement trend", max: 10,
    text: "Whether placement in those branches is rising or falling across batches." },
  { key: "quality", label: "Institution quality", max: 15, text: "NIRF rank or NAAC grade, whichever is stronger." },
];

function parts(points: number[]): ScoreComponent[] {
  return PARTS.map((p, i) => ({ key: p.key, label: p.label, points: points[i], maxPoints: p.max, explanation: "" }));
}

// Real output of the scoring engine on the fictional demo dataset.
const EXAMPLE = [
  { name: "Mill City Institute of Technology", km: "10 km", score: 88, parts: parts([30, 22, 20, 9, 7]) },
  { name: "Orchid Valley College of Engineering", km: "22 km", score: 84, parts: parts([25, 23, 20, 7, 9]) },
  { name: "Riverbend College of Technology", km: "27 km", score: 82, parts: parts([30, 20, 20, 6, 6]) },
];

const FRONTEND_FIT = [["CSE", 1], ["IT", 1], ["CSBS", 0.9], ["AI&DS", 0.8], ["AI&ML", 0.8], ["ECE", 0.5]] as const;
const MECH_FIT = [["MECH", 1]] as const;

export default function LandingPage() {
  const { user } = useAuth();
  const start = user ? "/app/search" : "/login";

  return (
    <div className="bg-paper">
      <header className="mx-auto flex max-w-[1200px] items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-5 text-[0.95rem]" aria-label="Site">
          <a href="#score" className="hidden text-ink-soft hover:text-ink sm:inline">How the score works</a>
          {!user && <Link to="/login" className="text-ink-soft hover:text-ink">Sign in</Link>}
          <Link to={start} className="btn btn-primary">{user ? "Open CampusMatch" : "Try the demo"}</Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-[1200px] gap-12 px-5 pt-10 pb-20 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
        <div>
          <h1 className="text-[2.4rem] leading-[1.1] font-bold sm:text-[3.2rem]">
            <span className="text-ink-soft font-semibold">&ldquo;We need </span>
            <Slot>10 frontend developers</Slot>
            <span className="text-ink-soft font-semibold"> near </span>
            <Slot>Coimbatore</Slot>
            <span className="text-ink-soft font-semibold"> at </span>
            <Slot>6.5 LPA</Slot>
            <span className="text-ink-soft font-semibold">.&rdquo;</span>
            <span className="mt-4 block">Which campuses should we visit?</span>
          </h1>
          <p className="mt-7 max-w-[34rem] text-[1.1rem] text-ink-soft">
            CampusMatch answers that for HR teams. It looks only at the branches your role hires from, checks how
            they placed and what they were paid, and tells you whether your offer can compete.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={start} className="btn btn-primary px-5 py-3 text-base">Rank campuses for a role</Link>
            {!user && <Link to="/register" className="btn btn-quiet px-5 py-3 text-base">Create an account</Link>}
          </div>
        </div>

        <figure className="card self-start p-6" aria-label="Example result">
          <figcaption className="text-sm text-muted">Example answer, using fictional demo colleges</figcaption>
          <ol className="mt-4 space-y-4">
            {EXAMPLE.map((c, i) => (
              <li key={c.name} className="grid grid-cols-[1.4rem_1fr_auto] items-baseline gap-x-3 gap-y-1.5">
                <span className="font-display text-muted num">{i + 1}</span>
                <span className="min-w-0 truncate font-semibold">{c.name}
                  <span className="ml-2 font-normal text-muted">{c.km}</span></span>
                <span className="font-display text-2xl font-bold num">{c.score}</span>
                <span className="col-start-2 col-end-4"><ScoreBar components={c.parts} /></span>
              </li>
            ))}
          </ol>
          <div className="mt-6 border-t border-line-soft pt-4">
            <p className="text-sm text-ink-soft">Packages at Mill City, CSE and related branches</p>
            <div className="mt-2"><OfferCurve median={5.18} sigma={0.43} offer={6.5} height={200} /></div>
          </div>
        </figure>
      </section>

      <section id="score" className="border-t border-line bg-surface">
        <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8">
          <h2 className="text-[2.2rem] font-bold">One score out of 100, built from five things you can check</h2>
          <p className="mt-3 max-w-[40rem] text-ink-soft">
            Every campus gets the same breakdown, with a sentence explaining each part. Nothing is a black box, so you
            can defend the shortlist to your hiring manager.
          </p>
          <div className="mt-10 flex h-4 overflow-hidden rounded-[3px]" aria-hidden="true">
            {PARTS.map((p) => (
              <div key={p.key} style={{ width: `${p.max}%`, background: PART_COLOR[p.key] }}
                className="border-r-[3px] border-surface last:border-r-0" />
            ))}
          </div>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-[30fr_25fr_20fr_10fr_15fr] lg:gap-4">
            {PARTS.map((p) => (
              <div key={p.key}>
                <p className="font-display text-[1.6rem] font-bold num" style={{ color: PART_COLOR[p.key] === PART_COLOR.package ? "#b27800" : PART_COLOR[p.key] }}>
                  {p.max}
                </p>
                <h3 className="text-base font-semibold">{p.label}</h3>
                <p className="mt-1 text-sm text-ink-soft">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-[1200px] gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2">
        <div>
          <h2 className="text-[2.2rem] font-bold">Roles map to branches</h2>
          <p className="mt-3 max-w-[32rem] text-ink-soft">
            A college's overall placement figure mixes every branch. A frontend role cares about CSE and IT, partly
            about ECE, and not at all about civil. So each role has its own branch weights, and placement and packages
            are measured only for the branches that fit.
          </p>
        </div>
        <div className="space-y-8">
          <FitList role="Frontend Developer" rows={FRONTEND_FIT} />
          <FitList role="Mechanical Design Engineer" rows={MECH_FIT} />
        </div>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8">
          <h2 className="text-[2.2rem] font-bold">From search to campus drive</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {[
              ["Describe the hire", "Role, openings, city, radius and the package you can offer."],
              ["Compare and adjust", "See ranked campuses on a map, a hiring plan, and how far your offer reaches at each one. Move the offer and watch the score change."],
              ["Shortlist and follow up", "Track each campus from first contact to drive date to offers, and export the list for your team."],
            ].map(([title, text], i) => (
              <li key={title} className="border-t-2 border-ink pt-4">
                <p className="font-display text-lg font-bold text-muted num">{i + 1}</p>
                <h3 className="mt-1 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-ink-soft">{text}</p>
              </li>
            ))}
          </ol>
          <Link to={start} className="btn btn-primary mt-12 px-5 py-3 text-base">Rank campuses for a role</Link>
        </div>
      </section>

      <footer className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-3 px-5 py-8 text-sm text-muted sm:px-8">
        <Logo />
        <p>The demo colleges and their figures are fictional.</p>
      </footer>
    </div>
  );
}

function Slot({ children }: { children: string }) {
  return <span className="border-b-[3px] border-marigold">{children}</span>;
}

function FitList({ role, rows }: { role: string; rows: readonly (readonly [string, number])[] }) {
  return (
    <div>
      <h3 className="text-lg font-bold">{role}</h3>
      <ul className="mt-3 space-y-2">
        {rows.map(([branch, w]) => (
          <li key={branch} className="grid grid-cols-[4.5rem_1fr_3rem] items-center gap-3 text-sm">
            <span className="font-semibold">{branch}</span>
            <span className="h-2 rounded-[2px] bg-line-soft">
              <span className="block h-full rounded-[2px] bg-lapis" style={{ width: `${w * 100}%` }} />
            </span>
            <span className="text-right text-ink-soft num">{Math.round(w * 100)}%</span>
          </li>
        ))}
        {rows.length === 1 && (
          <li className="text-sm text-muted">Every other branch counts as 0%.</li>
        )}
      </ul>
    </div>
  );
}
