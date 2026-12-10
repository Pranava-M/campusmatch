import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Suspense, lazy, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import Logo from "../components/Logo";
import OfferCurve from "../components/OfferCurve";
import { PART_COLOR, ScoreBar, VerdictTag } from "../components/ScoreParts";
import { CountUp, Reveal } from "../lib/anim";
import scenes from "../lib/demoScenes.json";
import { percentileOf } from "../lib/salary";
import type { PartKey, ScoreComponent, Verdict } from "../types";

const CampusScene = lazy(() => import("../components/CampusScene"));

const PARTS: { key: PartKey; label: string; max: number; text: string }[] = [
  { key: "package", label: "Package competitiveness", max: 30,
    text: "What share of students in the matching branches were paid less than your offer." },
  { key: "placement", label: "Placement strength", max: 25,
    text: "How many graduates of those branches were placed in the latest batch." },
  { key: "talent", label: "Talent pool", max: 20,
    text: "Whether enough graduates would want your offer to fill your openings." },
  { key: "trend", label: "Placement trend", max: 10,
    text: "Whether placement is rising or falling across the last three batches." },
  { key: "quality", label: "Institution quality", max: 15, text: "NIRF rank or NAAC grade, whichever is stronger." },
];

interface SceneData {
  city: string; role: string; openings: number; offerLpa: number;
  campuses: { name: string; x: number; z: number; score: number; verdict: string; label: string;
    distanceKm: number; median: number; sigma: number; pct: number; parts: number[] }[];
}
const SCENES = scenes as SceneData[];

const toParts = (points: number[]): ScoreComponent[] =>
  PARTS.map((p, i) => ({ key: p.key, label: p.label, points: points[i], maxPoints: p.max, explanation: "" }));

const FRONTEND_FIT = [["CSE", 1], ["IT", 1], ["CSBS", 0.9], ["AI&DS", 0.8], ["AI&ML", 0.8], ["ECE", 0.5]] as const;
const MECH_FIT = [["MECH", 1]] as const;

const REAL_ROWS = [
  { name: "PSG College of Technology", city: "Coimbatore", grads: 1114, placed: 831, median: 7.0, id: "IR-E-C-37013" },
  { name: "SSN College of Engineering", city: "Chennai", grads: 803, placed: 624, median: 8.6, id: "IR-E-C-16604" },
  { name: "R. V. College of Engineering", city: "Bengaluru", grads: 1087, placed: 786, median: 9.0, id: "IR-E-C-1269" },
  { name: "VNR Vignana Jyothi", city: "Hyderabad", grads: 1370, placed: 877, median: 4.5, id: "IR-E-C-19667" },
];

const SLIDE = 6500;

export default function LandingPage() {
  const { user } = useAuth();
  const start = user ? "/app/search" : "/login";
  const still = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const scene = SCENES[index];
  const top = scene.campuses[0];

  useEffect(() => {
    if (paused || still) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % SCENES.length), SLIDE);
    return () => clearTimeout(t);
  }, [index, paused, still]);

  return (
    <div className="overflow-x-clip bg-paper">
      <header className="relative z-10 mx-auto flex max-w-[1280px] items-center justify-between px-5 py-5 sm:px-8">
        <Logo />
        <nav className="flex items-center gap-5 text-[0.95rem]" aria-label="Site">
          <a href="#score" className="hidden text-ink-soft hover:text-ink sm:inline">How the score works</a>
          <a href="#data" className="hidden text-ink-soft hover:text-ink sm:inline">The data</a>
          {!user && <Link to="/login" className="text-ink-soft hover:text-ink">Sign in</Link>}
          <Link to={start} className="btn btn-primary">{user ? "Open CampusMatch" : "Try the demo"}</Link>
        </nav>
      </header>

      {/* HERO */}
      <section className="mx-auto grid max-w-[1280px] items-center gap-6 px-5 pt-4 pb-10 sm:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:pt-8"
        onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        <div>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink-soft">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-good opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-good" />
            </span>
            Built on NIRF 2025 data from 29 colleges
          </motion.p>

          <h1 className="text-[2.3rem] leading-[1.12] font-bold sm:text-[3.15rem]">
            <motion.span className="block" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}>
              <span className="font-semibold text-ink-soft">&ldquo;We need </span>
              <Slot k={`r${index}`}>{`${scene.openings} ${casualRole(scene.role)}s`}</Slot>
              <span className="font-semibold text-ink-soft"> near </span>
              <Slot k={`c${index}`}>{scene.city}</Slot>
              <span className="font-semibold text-ink-soft"> at </span>
              <Slot k={`o${index}`}>{`${scene.offerLpa} LPA`}</Slot>
              <span className="font-semibold text-ink-soft">.&rdquo;</span>
            </motion.span>
            <motion.span className="mt-4 block" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}>
              Which campuses should we visit?
            </motion.span>
          </h1>

          <motion.p className="mt-6 max-w-[34rem] text-[1.08rem] text-ink-soft" initial={{ opacity: 0 }}
            animate={{ opacity: 1 }} transition={{ delay: 0.45, duration: 0.6 }}>
            CampusMatch ranks colleges by how their graduates placed, what they were paid, and whether your offer can
            compete. Every score is explained, and every number links to its source.
          </motion.p>

          <motion.div className="mt-7 flex flex-wrap gap-3" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.5 }}>
            <MagneticLink to={start} className="btn btn-primary px-5 py-3 text-base">Rank campuses for a role</MagneticLink>
            {!user && <Link to="/register" className="btn btn-quiet px-5 py-3 text-base">Create an account</Link>}
          </motion.div>

          <div className="mt-9 flex flex-wrap gap-2" role="tablist" aria-label="Example hires">
            {SCENES.map((s, i) => (
              <button key={s.city} role="tab" aria-selected={i === index} onClick={() => setIndex(i)}
                className={`relative overflow-hidden rounded-md border px-3 py-1.5 text-sm transition-colors ${
                  i === index ? "border-ink bg-ink text-white" : "border-line bg-surface text-ink-soft hover:border-ink-soft"}`}>
                {s.city}
                {i === index && !paused && !still && (
                  <motion.span key={`bar${index}`} className="absolute bottom-0 left-0 h-[2px] bg-marigold"
                    initial={{ width: "0%" }} animate={{ width: "100%" }} transition={{ duration: SLIDE / 1000, ease: "linear" }} />
                )}
              </button>
            ))}
          </div>
        </div>

        <motion.div className="relative" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}>
          <Suspense fallback={<div className="h-[440px] rounded-2xl bg-line-soft/60 sm:h-[560px]" />}>
            <CampusScene className="h-[440px] sm:h-[560px]" radiusKm={40} labels={2}
              campuses={scene.campuses.map((c, i) => ({ key: i, name: c.name, x: c.x, z: c.z,
                score: c.score, verdict: c.verdict as Verdict }))} />
          </Suspense>

          <AnimatePresence mode="wait">
            <motion.div key={index} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.4 }}
              className="absolute bottom-3 left-3 w-[min(330px,calc(100%-24px))] rounded-xl border border-line bg-surface/90 p-4 shadow-[0_8px_30px_rgba(20,32,46,0.12)] backdrop-blur">
              <p className="text-[0.8rem] text-muted">Best match in {scene.city}</p>
              <div className="mt-1 flex items-start justify-between gap-3">
                <p className="font-semibold leading-snug">{top.name}</p>
                <p className="font-display text-[2rem] leading-none font-bold"><CountUp value={top.score} /></p>
              </div>
              <div className="mt-2"><VerdictTag verdict={top.verdict as Verdict} label={top.label} /></div>
              <div className="mt-3"><ScoreBar components={toParts(top.parts)} delay={0.2} /></div>
              <p className="mt-2 text-[0.82rem] text-ink-soft">
                {scene.offerLpa} LPA beats <strong className="num text-ink"><CountUp value={top.pct * 100} />%</strong> of
                packages there, {top.distanceKm} km from the centre.
              </p>
            </motion.div>
          </AnimatePresence>
          <p className="absolute top-3 right-3 rounded-md bg-surface/80 px-2 py-1 text-[0.75rem] text-muted backdrop-blur">
            Drag to turn. Taller beam, higher score.
          </p>
        </motion.div>
      </section>

      {/* SCORE */}
      <section id="score" className="border-t border-line bg-surface">
        <div className="mx-auto max-w-[1280px] px-5 py-24 sm:px-8">
          <Reveal>
            <h2 className="max-w-3xl text-[2.3rem] font-bold">One score out of 100, built from five things you can check</h2>
            <p className="mt-3 max-w-[40rem] text-ink-soft">
              Every campus gets the same breakdown, with a sentence explaining each part, so you can defend the
              shortlist to your hiring manager.
            </p>
          </Reveal>
          <div className="mt-12 flex h-5 overflow-hidden rounded-[4px]" aria-hidden="true">
            {PARTS.map((p, i) => (
              <motion.div key={p.key} style={{ width: `${p.max}%`, background: PART_COLOR[p.key], originX: 0 }}
                initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }}
                transition={{ duration: 0.7, delay: i * 0.12, ease: [0.16, 1, 0.3, 1] }}
                className="border-r-[3px] border-surface last:border-r-0" />
            ))}
          </div>
          <div className="mt-6 grid gap-7 sm:grid-cols-2 lg:grid-cols-[30fr_25fr_20fr_10fr_15fr] lg:gap-4">
            {PARTS.map((p, i) => (
              <Reveal key={p.key} delay={0.15 + i * 0.08}>
                <p className="font-display text-[2rem] leading-none font-bold"
                  style={{ color: p.key === "package" ? "#b27800" : PART_COLOR[p.key] }}>
                  <CountUp value={p.max} />
                </p>
                <h3 className="mt-2 text-base font-semibold">{p.label}</h3>
                <p className="mt-1 text-sm text-ink-soft">{p.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* OFFER DEMO */}
      <OfferDemo />

      {/* BRANCHES */}
      <section className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-[1280px] gap-12 px-5 py-24 sm:px-8 lg:grid-cols-2">
          <Reveal>
            <h2 className="text-[2.3rem] font-bold">Roles map to branches</h2>
            <p className="mt-3 max-w-[32rem] text-ink-soft">
              A frontend role cares about CSE and IT, partly about ECE, and not at all about civil. Each role has its
              own branch weights. Where a college publishes branch-wise results, only the matching branches count.
              Where it publishes college-wide figures, CampusMatch estimates the matching share and tells you.
            </p>
          </Reveal>
          <div className="space-y-9">
            <FitList role="Frontend Developer" rows={FRONTEND_FIT} />
            <FitList role="Mechanical Design Engineer" rows={MECH_FIT} />
          </div>
        </div>
      </section>

      {/* DATA */}
      <section id="data" className="mx-auto max-w-[1280px] px-5 py-24 sm:px-8">
        <Reveal>
          <h2 className="text-[2.3rem] font-bold">Real numbers, with their sources</h2>
          <p className="mt-3 max-w-[42rem] text-ink-soft">
            Each college's placement record comes from the data it filed for the NIRF 2025 rankings. Open any card to
            see the government PDF. Colleges report these numbers themselves, and the app shows that caveat.
          </p>
        </Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {REAL_ROWS.map((r, i) => (
            <Reveal key={r.id} delay={i * 0.08}>
              <motion.a href={`https://www.nirfindia.org/nirfpdfcdn/2025/pdf/Engineering/${r.id}.pdf`} target="_blank"
                rel="noreferrer" whileHover={{ y: -4 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}
                className="card block p-5 hover:border-ink-soft">
                <p className="text-sm text-muted">{r.city}, batch of 2024</p>
                <p className="mt-1 font-semibold">{r.name}</p>
                <div className="mt-4 flex items-end gap-6">
                  <div>
                    <p className="font-display text-[1.9rem] leading-none font-bold num">
                      <CountUp value={(100 * r.placed) / r.grads} />%
                    </p>
                    <p className="mt-1 text-[0.8rem] text-muted">placed</p>
                  </div>
                  <div>
                    <p className="font-display text-[1.9rem] leading-none font-bold num">
                      <CountUp value={r.median} decimals={1} />
                    </p>
                    <p className="mt-1 text-[0.8rem] text-muted">median LPA</p>
                  </div>
                </div>
                <p className="mt-4 text-[0.8rem] text-lapis">NIRF filing {r.id}</p>
              </motion.a>
            </Reveal>
          ))}
        </div>
      </section>

      {/* STEPS */}
      <section className="border-t border-line bg-ink text-white">
        <div className="mx-auto max-w-[1280px] px-5 py-24 sm:px-8">
          <Reveal><h2 className="text-[2.3rem] font-bold">From search to campus drive</h2></Reveal>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {[
              ["Describe the hire", "Role, openings, city, radius and the package you can offer."],
              ["Compare and adjust", "Ranked campuses on a map and in 3D, a hiring plan, and how far your offer reaches at each one."],
              ["Shortlist and follow up", "Drag each campus from first contact to drive date to offers, and export the list."],
            ].map(([title, text], i) => (
              <Reveal key={title} delay={i * 0.12}>
                <li className="border-t-2 border-marigold pt-4">
                  <p className="font-display text-lg font-bold text-white/50 num">{i + 1}</p>
                  <h3 className="mt-1 text-xl font-bold">{title}</h3>
                  <p className="mt-2 text-white/70">{text}</p>
                </li>
              </Reveal>
            ))}
          </ol>
          <Reveal delay={0.3}>
            <div className="mt-14">
              <MagneticLink to={start} className="btn bg-marigold px-5 py-3 text-base text-ink hover:bg-[#ffb726]">
                Rank campuses for a role
              </MagneticLink>
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-5 py-8 text-sm text-muted sm:px-8">
        <Logo />
        <p>Placement data: NIRF 2025 filings submitted by each institution.</p>
      </footer>
    </div>
  );
}

/** A phrase in the hero sentence that swaps with a slide when the example changes. */
function Slot({ children, k }: { children: string; k: string }) {
  return (
    <span className="relative inline-block border-b-[3px] border-marigold align-bottom">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={k} className="inline-block" initial={{ y: "70%", opacity: 0, filter: "blur(4px)" }}
          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }} exit={{ y: "-70%", opacity: 0, filter: "blur(4px)" }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** A button that leans slightly towards the pointer. */
function MagneticLink({ to, className, children }: { to: string; className: string; children: string }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  return (
    <motion.span className="inline-block" animate={offset} transition={{ type: "spring", stiffness: 300, damping: 18 }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setOffset({ x: (e.clientX - r.left - r.width / 2) * 0.18, y: (e.clientY - r.top - r.height / 2) * 0.3 });
      }}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}>
      <Link to={to} className={className}>{children}</Link>
    </motion.span>
  );
}

function OfferDemo() {
  const [offer, setOffer] = useState(6.5);
  const median = 7.0;
  const sigma = 0.35;
  const p = percentileOf(offer, median, sigma);
  return (
    <section className="mx-auto grid max-w-[1280px] items-center gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[0.8fr_1.2fr]">
      <Reveal>
        <h2 className="text-[2.3rem] font-bold">See where your offer lands</h2>
        <p className="mt-3 max-w-[30rem] text-ink-soft">
          Students at PSG College of Technology got a median package of 7.0 LPA in 2024. Move the offer and watch how
          many of them it would be an upgrade for.
        </p>
        <p className="mt-8 font-display text-[4.5rem] leading-none font-bold num">
          <CountUp value={p * 100} duration={0.35} />%
        </p>
        <p className="mt-2 text-ink-soft">of placed students were paid less than {offer.toFixed(1)} LPA</p>
      </Reveal>
      <Reveal delay={0.1} className="card p-6">
        <OfferCurve median={median} sigma={sigma} offer={offer} />
        <label className="mt-5 block">
          <span className="label">Your offer: <span className="num text-ink">{offer.toFixed(1)} LPA</span></span>
          <input type="range" min={3} max={14} step={0.1} value={offer} onChange={(e) => setOffer(e.target.valueAsNumber)}
            className="w-full accent-[var(--color-marigold)]" aria-label="Offer in lakhs per annum" />
        </label>
      </Reveal>
    </section>
  );
}

function FitList({ role, rows }: { role: string; rows: readonly (readonly [string, number])[] }) {
  return (
    <div>
      <h3 className="text-lg font-bold">{role}</h3>
      <ul className="mt-3 space-y-2.5">
        {rows.map(([branch, w], i) => (
          <li key={branch} className="grid grid-cols-[4.5rem_1fr_3rem] items-center gap-3 text-sm">
            <span className="font-semibold">{branch}</span>
            <span className="h-2.5 overflow-hidden rounded-[2px] bg-line-soft">
              <motion.span className="block h-full rounded-[2px] bg-lapis" initial={{ width: 0 }}
                whileInView={{ width: `${w * 100}%` }} viewport={{ once: true }}
                transition={{ duration: 0.8, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }} />
            </span>
            <span className="text-right text-ink-soft num">{Math.round(w * 100)}%</span>
          </li>
        ))}
        {rows.length === 1 && <li className="text-sm text-muted">Every other branch counts as 0%.</li>}
      </ul>
    </div>
  );
}

/** "Java Backend Developer" -> "Java backend developer"; names and acronyms keep their case. */
function casualRole(role: string) {
  return role.split(" ").map((w) => /^(Java|[A-Z]{2,}|DevOps)$/.test(w) ? w : w.toLowerCase()).join(" ");
}
