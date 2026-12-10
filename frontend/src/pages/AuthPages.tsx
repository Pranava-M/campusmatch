import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import Logo from "../components/Logo";

const DEMO_EMAIL = "hr@demo.campusmatch.dev";
const DEMO_PASSWORD = "Demo@1234";

function Shell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10">
      <Link to="/" className="self-start"><Logo /></Link>
      <div className="mx-auto my-auto w-full max-w-md py-10">
        <h1 className="text-[2rem] font-bold">{title}</h1>
        <p className="mt-1 text-ink-soft">{intro}</p>
        <div className="card mt-6 p-6">{children}</div>
      </div>
    </div>
  );
}

function Field(props: { label: string; type?: string; value: string; onChange: (v: string) => void; autoComplete?: string }) {
  return (
    <label className="block">
      <span className="label">{props.label}</span>
      <input className="field" type={props.type ?? "text"} value={props.value} required autoComplete={props.autoComplete}
        onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}

export function LoginPage() {
  const { user, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/app/search";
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
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Signing in" : "Sign in"}</button>
      </form>
      <div className="mt-5 border-t border-line-soft pt-5">
        <p className="text-sm text-ink-soft">Exploring? Use the demo HR account. College data is real, from NIRF 2025 filings.</p>
        <button className="btn btn-quiet mt-3 w-full" disabled={busy} onClick={(e) => submit(e, true)}>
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

  if (user) return <Navigate to="/app/search" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) return setError("Use at least 8 characters for the password.");
    setBusy(true);
    setError(null);
    try {
      await register(form);
      navigate("/app/search", { replace: true });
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
