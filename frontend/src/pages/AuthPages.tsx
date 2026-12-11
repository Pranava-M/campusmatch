import { Gauge, MapPinned, Route } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import Contours from "../components/Contours";
import Logo from "../components/Logo";
import ScoreDial from "../components/ScoreDial";
import scenes from "../lib/demoScenes.json";
import { km, lpa, plural } from "../lib/format";
import type { PartKey, Verdict } from "../types";

const DEMO_EMAIL = "hr@demo.campusmatch.dev";
const DEMO_PASSWORD = "Demo@1234";

const PARTS: { key: PartKey; label: string; max: number }[] = [
  { key: "package", label: "Package", max: 30 }, { key: "placement", label: "Placement", max: 25 },
  { key: "talent", label: "Talent pool", max: 20 }, { key: "trend", label: "Trend", max: 10 },
  { key: "quality", label: "Quality", max: 15 },
];

/** A real result from the landing scenes, cycling, so the sign-in page shows what the product does. */
function LivePreview() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % scenes.length), 4200);
    return () => clearInterval(t);
  }, []);
  const scene = scenes[i];
  const top = scene.campuses.slice(0, 3);
  return (
    <div className="relative w-full max-w-[420px]">
      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, y: 16, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }}
          exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl bg-surface p-5 text-ink" style={{ boxShadow: "var(--shadow-float)" }}>
          <p className="eyebrow">{scene.openings} {plural(scene.role, scene.openings)} near {scene.city} at {lpa(scene.offerLpa)}</p>
          <ul className="mt-3 space-y-3">
            {top.map((c, k) => (
              <li key={c.name} className="flex items-center gap-3">
                <ScoreDial size={52} score={c.score} delay={k * 0.15} verdict={c.verdict as Verdict}
                  components={PARTS.map((p, j) => ({ key: p.key, label: p.label, points: c.parts[j], maxPoints: p.max, explanation: "" }))} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{c.name}</p>
                  <p className="text-[0.78rem] text-muted">{c.label}, {km(c.distanceKm)} away</p>
                </div>
              </li>
            ))}
          </ul>
        </motion.div>
      </AnimatePresence>
      <div className="mt-4 flex justify-center gap-1.5">
        {scenes.map((_, k) => (
          <span key={k} className={`h-1.5 rounded-full transition-all duration-500 ${k === i ? "w-6 bg-marigold" : "w-1.5 bg-white/30"}`} />
        ))}
      </div>
    </div>
  );
}

function Shell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-ink-deep px-12 py-10 text-white lg:flex lg:flex-col">
        <div className="absolute inset-0 text-lapis-glow drift"><Contours seed={5} rings={16} cx={0.55} cy={0.62} opacity={0.24} /></div>
        <div className="absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-lapis/40 blur-3xl" />
        <Link to="/" className="relative self-start"><Logo light /></Link>
        <div className="relative my-auto py-10">
          <h2 className="max-w-md font-display text-[2.4rem] leading-[1.08] font-bold">
            Know which campuses to visit before you book a single drive.
          </h2>
          <ul className="mt-6 space-y-2.5 text-white/75">
            <li className="flex items-center gap-2.5"><MapPinned size={17} className="text-marigold" /> 110 colleges in 25 states, from NIRF 2025 filings</li>
            <li className="flex items-center gap-2.5"><Gauge size={17} className="text-marigold" /> One score out of 100, with a reason for every point</li>
            <li className="flex items-center gap-2.5"><Route size={17} className="text-marigold" /> A visit plan that fills your openings</li>
          </ul>
          <div className="mt-10"><LivePreview /></div>
        </div>
      </aside>
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/" className="self-start lg:hidden"><Logo /></Link>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto my-auto w-full max-w-md py-10">
          <h1 className="text-[2.2rem] font-bold">{title}</h1>
          <p className="mt-1 text-ink-soft">{intro}</p>
          <div className="card mt-7 p-7" style={{ boxShadow: "var(--shadow-lift)" }}>{children}</div>
        </motion.div>
      </div>
    </div>
  );
}

function Field(props: { label: string; type?: string; value: string; onChange: (v: string) => void; autoComplete?: string }) {
  return (
    <label className="block">
      <span className="label">{props.label}</span>
      <input className="field py-2.5" type={props.type ?? "text"} value={props.value} required autoComplete={props.autoComplete}
        onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}

function startPage() {
  try { return localStorage.getItem("campusmatch.start") === "search" ? "/app/search" : "/app/home"; } catch { return "/app/home"; }
}

export function LoginPage() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? startPage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  async function submit(e: FormEvent, demo = false) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(demo ? DEMO_EMAIL : email, demo ? DEMO_PASSWORD : password);
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell title="Sign in" intro="Pick up where your team left off.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Work email" type="email" value={email} onChange={setEmail} autoComplete="email" />
        <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
        {error && <p role="alert" className="text-sm text-warn">{error}</p>}
        <button className="btn btn-primary w-full py-2.5" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
      </form>
      <div className="mt-5 border-t border-line-soft pt-5">
        <p className="text-sm text-ink-soft">Exploring? Use the demo HR account. College data is real, from NIRF 2025 filings.</p>
        <button className="btn btn-quiet mt-3 w-full border-marigold/60 bg-marigold-wash/60 hover:border-marigold" disabled={busy}
          onClick={(e) => submit(e, true)}>
          Sign in to the demo
        </button>
      </div>
      <p className="mt-5 text-sm text-ink-soft">
        New here? <Link to="/register" className="font-semibold text-lapis hover:underline">Create an account</Link>
      </p>
    </Shell>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", companyName: "", email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  if (user) return <Navigate to="/app/home" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) return setError("Use at least 8 characters for the password.");
    setBusy(true);
    setError(null);
    try {
      await register(form);
      navigate("/verify-email", { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell title="Create an account" intro="For HR and talent acquisition teams.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Your name" value={form.fullName} onChange={set("fullName")} autoComplete="name" />
        <Field label="Company" value={form.companyName} onChange={set("companyName")} autoComplete="organization" />
        <Field label="Work email" type="email" value={form.email} onChange={set("email")} autoComplete="email" />
        <Field label="Password (8 characters or more)" type="password" value={form.password} onChange={set("password")}
          autoComplete="new-password" />
        {error && <p role="alert" className="text-sm text-warn">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Creating account" : "Create account"}</button>
      </form>
      <p className="mt-5 text-sm text-ink-soft">
        Already have an account? <Link to="/login" className="font-semibold text-lapis hover:underline">Sign in</Link>
      </p>
    </Shell>
  );
}
