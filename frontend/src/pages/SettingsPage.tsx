import { AlertTriangle, Bell, CheckCircle2, Clock3, Globe, KeyRound, Link2, Mail, Monitor, Moon, Palette, ShieldCheck, Sun, UserRound, XCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import { initials, VerifiedTick } from "../components/AccountMenu";
import PageHeader from "../components/PageHeader";
import { useToast } from "../components/Toast";
import { setMotionChoice, setThemeChoice, useMotionChoice, useThemeChoice, type ThemeChoice } from "../lib/theme";
import type { Account, Preferences } from "../types";

type Tab = "profile" | "verification" | "appearance" | "notifications" | "security";
const TABS: { key: Tab; label: string; icon: ReactNode }[] = [
  { key: "profile", label: "Profile", icon: <UserRound size={16} /> },
  { key: "verification", label: "HR verification", icon: <ShieldCheck size={16} /> },
  { key: "appearance", label: "Appearance", icon: <Palette size={16} /> },
  { key: "notifications", label: "Notifications", icon: <Bell size={16} /> },
  { key: "security", label: "Security", icon: <KeyRound size={16} /> },
];

export const START_KEY = "campusmatch.start";

function Section({ title, about, children }: { title: string; about?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface">
      <div className="border-b border-line-soft px-6 py-5">
        <h2 className="section-title">{title}</h2>
        {about && <p className="mt-1 text-sm text-muted">{about}</p>}
      </div>
      <div className="px-6 py-5">{children}</div>
    </section>
  );
}

function Row({ label, about, children }: { label: string; about?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <div className="min-w-0 max-w-md">
        <p className="font-medium">{label}</p>
        {about && <p className="mt-0.5 text-sm text-muted">{about}</p>}
      </div>
      {children}
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-lapis" : "bg-line"}`}>
      <motion.span className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow" animate={{ x: on ? 20 : 0 }}
        transition={{ type: "spring", stiffness: 600, damping: 34 }} />
    </button>
  );
}

export default function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.key === params.get("tab")) ? params.get("tab") : "profile") as Tab;
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { setUser, user } = useAuth();

  useEffect(() => { api.account().then(setAccount).catch((e) => setError(e.message)); }, []);

  function changed(a: Account) {
    setAccount(a);
    if (user) setUser({ ...user, fullName: a.fullName, companyName: a.companyName, jobTitle: a.jobTitle, companyStatus: a.companyStatus, emailVerified: a.emailVerified });
  }

  return (
    <div className="page">
      <PageHeader kicker="Account" title="Settings">Your profile, how CampusMatch looks, and how you sign in.</PageHeader>
      <div className="mt-10 grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 lg:sticky lg:top-8 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:px-0" aria-label="Settings">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => setParams({ tab: t.key })} aria-current={tab === t.key ? "page" : undefined}
              className={`relative flex shrink-0 items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[0.93rem] transition-colors ${tab === t.key ? "font-semibold text-ink" : "text-ink-soft hover:bg-line-soft/70 hover:text-ink"}`}>
              {tab === t.key && <motion.span layoutId="settings-tab" className="absolute inset-0 rounded-[10px] bg-surface shadow-[var(--shadow-card)] ring-1 ring-line" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
              <span className={`relative ${tab === t.key ? "text-lapis" : ""}`}>{t.icon}</span><span className="relative">{t.label}</span>
              {t.key === "verification" && account && account.companyStatus !== "VERIFIED" && <span className="relative ml-auto h-2 w-2 rounded-full bg-marigold" />}
            </button>
          ))}
        </nav>
        <div className="min-w-0">
          {error && <p className="text-warn">{error}</p>}
          {!account && !error && <div className="space-y-4"><div className="shimmer h-40 rounded-2xl" /><div className="shimmer h-56 rounded-2xl" /></div>}
          {account && (
            <AnimatePresence mode="wait">
              <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="space-y-6">
                {tab === "profile" && <ProfileTab account={account} onSaved={changed} />}
                {tab === "verification" && <VerificationTab account={account} onSaved={changed} />}
                {tab === "appearance" && <AppearanceTab account={account} onSaved={changed} />}
                {tab === "notifications" && <NotificationsTab account={account} onSaved={changed} />}
                {tab === "security" && <SecurityTab account={account} />}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}

function ProfileTab({ account, onSaved }: { account: Account; onSaved: (a: Account) => void }) {
  const [form, setForm] = useState({ fullName: account.fullName, jobTitle: account.jobTitle ?? "", phone: account.phone ?? "", companyName: account.companyName });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const dirty = form.fullName !== account.fullName || form.jobTitle !== (account.jobTitle ?? "") || form.phone !== (account.phone ?? "") || form.companyName !== account.companyName;
  const companyChange = form.companyName.trim() !== account.companyName && account.companyStatus !== "NONE";

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { onSaved(await api.updateAccount(form)); toast("Profile saved"); } catch (err) { toast((err as Error).message, "error"); } finally { setBusy(false); }
  }

  return (
    <>
      <Section title="Profile" about="Colleges see your name, title and company when you contact them.">
        <div className="mb-6 flex items-center gap-4">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-lapis font-display text-xl font-semibold text-white">{initials(form.fullName || account.fullName)}</span>
          <div>
            <p className="flex items-center gap-1.5 text-lg font-semibold">{account.fullName}{account.companyStatus === "VERIFIED" && <VerifiedTick size={17} />}</p>
            <p className="text-sm text-muted">Member since {new Date(account.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p>
          </div>
        </div>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="label">Full name</span><input className="field" required maxLength={80} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
          <label className="block"><span className="label">Job title</span><input className="field" maxLength={120} placeholder="Campus hiring lead" value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} /></label>
          <label className="block"><span className="label">Company</span><input className="field" required maxLength={120} value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} /></label>
          <label className="block"><span className="label">Phone</span><input className="field" type="tel" maxLength={30} placeholder="+91 98765 43210" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
          <label className="block sm:col-span-2"><span className="label">Email</span>
            <div className="field flex items-center gap-2 bg-paper text-ink-soft"><Mail size={15} />{account.email}
              <span className="ml-auto flex items-center gap-1 text-[0.8rem] font-semibold text-good"><CheckCircle2 size={14} />Verified</span></div>
          </label>
          {companyChange && <p className="flex items-start gap-2 text-sm text-[#b07a06] sm:col-span-2"><AlertTriangle size={15} className="mt-0.5 shrink-0" />Changing your company resets your HR verification.</p>}
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn btn-primary" disabled={!dirty || busy}>{busy ? "Saving" : "Save changes"}</button>
            {dirty && <button type="button" className="btn btn-quiet" onClick={() => setForm({ fullName: account.fullName, jobTitle: account.jobTitle ?? "", phone: account.phone ?? "", companyName: account.companyName })}>Discard</button>}
          </div>
        </form>
      </Section>
    </>
  );
}

function Step({ done, active, title, children }: { done: boolean; active?: boolean; title: string; children?: ReactNode }) {
  return (
    <li className="relative grid grid-cols-[28px_1fr] gap-3 pb-6 last:pb-0">
      <span className={`z-10 grid h-7 w-7 place-items-center rounded-full border-2 ${done ? "border-good bg-good text-white" : active ? "border-lapis bg-surface text-lapis" : "border-line bg-surface text-muted"}`}>
        {done ? <CheckCircle2 size={15} /> : <span className="h-2 w-2 rounded-full bg-current" />}
      </span>
      <div><p className="font-semibold">{title}</p>{children && <div className="mt-1 text-sm text-ink-soft">{children}</div>}</div>
    </li>
  );
}

function VerificationTab({ account, onSaved }: { account: Account; onSaved: (a: Account) => void }) {
  const [form, setForm] = useState({ companyWebsite: account.companyWebsite ?? "", linkedinUrl: account.linkedinUrl ?? "", jobTitle: account.jobTitle ?? "", note: "" });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const domain = account.email.split("@")[1];
  const status = account.companyStatus;
  const canApply = status === "NONE" || status === "REJECTED";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const a = await api.requestCompany(form);
      onSaved(a);
      toast(a.companyStatus === "VERIFIED" ? "You're verified as HR" : "Sent for review");
    } catch (err) { toast((err as Error).message, "error"); } finally { setBusy(false); }
  }

  return (
    <>
      <Section title="HR verification" about="Colleges only share student data with recruiters who really work in hiring. Verified HR get a blue tick on every request they send.">
        <ol className="relative">
          <span className="absolute top-3 bottom-3 left-[13px] w-px bg-line" />
          <Step done={account.emailVerified} title="Email confirmed">{account.email}</Step>
          <Step done={status === "VERIFIED"} active={status !== "VERIFIED"} title={`Works in HR at ${account.companyName}`}>
            {status === "VERIFIED" && <p className="flex items-center gap-1.5 text-good"><VerifiedTick size={14} />{account.companyMethod === "DOMAIN" ? "Confirmed by your work email domain." : "Confirmed by a CampusMatch admin."}{account.companyReviewedAt && ` ${new Date(account.companyReviewedAt).toLocaleDateString("en-IN")}.`}</p>}
            {status === "PENDING" && <p className="flex items-center gap-1.5"><Clock3 size={14} className="text-[#b07a06]" />Waiting for an admin since {account.companyRequestedAt ? new Date(account.companyRequestedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "today"}. Reviews usually take one working day.</p>}
            {status === "REJECTED" && <p className="flex items-center gap-1.5 text-warn"><XCircle size={14} />{account.companyNote ?? "Not approved."}</p>}
            {status === "NONE" && "Not checked yet. Fill in the form below."}
          </Step>
        </ol>
      </Section>

      {canApply && (
        <Section title={status === "REJECTED" ? "Try again" : "Verify you work in HR"}
          about={account.personalEmail
            ? <>You signed up with a personal address ({domain}), which anyone can create. An admin will check your LinkedIn and title instead. For an instant check, sign up with your work email.</>
            : <>If your company's website is on <strong className="text-ink">{domain}</strong>, you're verified straight away. Otherwise an admin reviews it.</>}>
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="label">Company website</span>
              <div className="relative"><Globe size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" /><input className="field pl-9" required placeholder={account.personalEmail ? "acme.com" : domain} value={form.companyWebsite} onChange={(e) => setForm({ ...form, companyWebsite: e.target.value })} /></div>
            </label>
            <label className="block"><span className="label">Your job title</span><input className="field" required maxLength={120} placeholder="Talent acquisition manager" value={form.jobTitle} onChange={(e) => setForm({ ...form, jobTitle: e.target.value })} /></label>
            <label className="block sm:col-span-2"><span className="label">LinkedIn profile {account.personalEmail ? "" : "(optional)"}</span>
              <div className="relative"><Link2 size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" /><input className="field pl-9" required={account.personalEmail} placeholder="linkedin.com/in/your-name" value={form.linkedinUrl} onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })} /></div>
            </label>
            <label className="block sm:col-span-2"><span className="label">Anything else the reviewer should know (optional)</span>
              <textarea className="field min-h-[80px]" maxLength={600} placeholder="For example: I lead campus hiring for our Coimbatore office." value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
            <div className="sm:col-span-2"><button className="btn btn-primary" disabled={busy}><ShieldCheck size={16} />{busy ? "Checking" : "Verify me"}</button></div>
          </form>
        </Section>
      )}
    </>
  );
}

function ThemeCard({ value, label, icon, current, onPick }: { value: ThemeChoice; label: string; icon: ReactNode; current: ThemeChoice; onPick: (v: ThemeChoice) => void }) {
  const on = current === value;
  const preview = (dark: boolean) => (
    <div className={`flex h-full w-full gap-1.5 p-2 ${dark ? "bg-[#0a101c]" : "bg-[#f4f6f8]"}`}>
      <div className={`w-1/4 rounded-md ${dark ? "bg-[#111a2a]" : "bg-white"}`} />
      <div className="flex flex-1 flex-col gap-1.5">
        <div className={`h-2.5 w-2/3 rounded ${dark ? "bg-[#e7ecf3]/70" : "bg-[#14202e]/70"}`} />
        <div className={`flex-1 rounded-md ${dark ? "bg-[#111a2a]" : "bg-white"}`}><div className="m-1.5 h-1.5 w-1/2 rounded bg-[#5b7be6]" /></div>
      </div>
    </div>
  );
  return (
    <button onClick={() => onPick(value)} aria-pressed={on}
      className={`group rounded-2xl border-2 p-1.5 text-left transition-colors ${on ? "border-lapis" : "border-line hover:border-ink-soft/40"}`}>
      <div className="relative h-24 overflow-hidden rounded-xl border border-line">
        {value === "system" ? <div className="flex h-full"><div className="w-1/2 overflow-hidden">{preview(false)}</div><div className="w-1/2 overflow-hidden">{preview(true)}</div></div> : preview(value === "dark")}
      </div>
      <p className="flex items-center gap-2 px-1.5 pt-2.5 pb-1 text-sm font-semibold">{icon}{label}{on && <CheckCircle2 size={15} className="ml-auto text-lapis" />}</p>
    </button>
  );
}

function AppearanceTab({ account, onSaved }: { account: Account; onSaved: (a: Account) => void }) {
  const theme = useThemeChoice();
  const motionChoice = useMotionChoice();
  const [start, setStart] = useState(() => { try { return localStorage.getItem(START_KEY) ?? "home"; } catch { return "home"; } });

  function save(p: Preferences) {
    api.updateAccount({ preferences: { ...account.preferences, ...p } }).then(onSaved).catch(() => { /* kept on this device anyway */ });
  }

  return (
    <>
      <Section title="Theme" about="Choose how CampusMatch looks. System follows your device's setting.">
        <div className="grid gap-3 sm:grid-cols-3">
          <ThemeCard value="light" label="Light" icon={<Sun size={15} />} current={theme} onPick={(v) => { setThemeChoice(v); save({ theme: v }); }} />
          <ThemeCard value="dark" label="Dark" icon={<Moon size={15} />} current={theme} onPick={(v) => { setThemeChoice(v); save({ theme: v }); }} />
          <ThemeCard value="system" label="System" icon={<Monitor size={15} />} current={theme} onPick={(v) => { setThemeChoice(v); save({ theme: v }); }} />
        </div>
      </Section>
      <Section title="Motion and start page">
        <div className="divide-y divide-line-soft">
          <Row label="Reduce motion" about="Turns off page transitions, the 3D fly-in and animated charts.">
            <Switch label="Reduce motion" on={motionChoice === "reduced"} onChange={(v) => { setMotionChoice(v ? "reduced" : "full"); save({ motion: v ? "reduced" : "full" }); }} />
          </Row>
          <Row label="After signing in, open" about="The first page you see each time.">
            <select className="field w-auto" value={start} onChange={(e) => { setStart(e.target.value); try { localStorage.setItem(START_KEY, e.target.value); } catch { /* ignore */ } save({ startPage: e.target.value as "home" | "search" }); }}>
              <option value="home">Home dashboard</option>
              <option value="search">Find campuses</option>
            </select>
          </Row>
        </div>
      </Section>
    </>
  );
}

function NotificationsTab({ account, onSaved }: { account: Account; onSaved: (a: Account) => void }) {
  const p = account.preferences;
  const toast = useToast();
  async function set(change: Preferences) {
    try { onSaved(await api.updateAccount({ preferences: { ...p, ...change } })); toast("Saved"); } catch (e) { toast((e as Error).message, "error"); }
  }
  return (
    <Section title="Email notifications" about={`Sent to ${account.email}.`}>
      {!account.mailEnabled && <p className="mb-4 flex items-start gap-2 rounded-xl bg-marigold-wash/70 px-3 py-2.5 text-sm text-ink-soft"><AlertTriangle size={15} className="mt-0.5 shrink-0 text-[#b07a06]" />This server has no email set up yet, so these are saved but nothing is sent until an admin adds SMTP settings.</p>}
      <div className="divide-y divide-line-soft">
        <Row label="Drive reminders" about="The day before each scheduled campus drive."><Switch label="Drive reminders" on={p.driveReminders ?? true} onChange={(v) => set({ driveReminders: v })} /></Row>
        <Row label="Weekly digest" about="Every Monday: your pipeline, new colleges and package changes."><Switch label="Weekly digest" on={p.weeklyDigest ?? false} onChange={(v) => set({ weeklyDigest: v })} /></Row>
        <Row label="Verification updates" about="When an admin approves or declines your HR verification."><Switch label="Verification updates" on={p.verificationUpdates ?? true} onChange={(v) => set({ verificationUpdates: v })} /></Row>
      </div>
    </Section>
  );
}

function SecurityTab({ account }: { account: Account }) {
  const [pw, setPw] = useState({ current: "", next: "", again: "" });
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePw, setDeletePw] = useState("");
  const toast = useToast();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const strength = [/.{8,}/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pw.next)).length;

  async function change(e: FormEvent) {
    e.preventDefault();
    if (pw.next !== pw.again) { toast("The new passwords don't match", "error"); return; }
    setBusy(true);
    try { await api.changePassword(pw.current, pw.next); setPw({ current: "", next: "", again: "" }); toast("Password changed"); }
    catch (err) { toast((err as Error).message, "error"); } finally { setBusy(false); }
  }

  async function remove() {
    try { await api.deleteAccount(deletePw); signOut(); navigate("/"); } catch (e) { toast((e as Error).message, "error"); }
  }

  return (
    <>
      <Section title="Change password">
        <form onSubmit={change} className="grid max-w-md gap-4">
          <label className="block"><span className="label">Current password</span><input className="field" type="password" autoComplete="current-password" required value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></label>
          <label className="block"><span className="label">New password</span><input className="field" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            <div className="mt-2 flex gap-1">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full transition-colors ${i < strength ? (strength < 3 ? "bg-marigold" : "bg-good") : "bg-line"}`} />)}</div>
            <span className="mt-1 block text-[0.8rem] text-muted">At least 8 characters. Mixing capitals, numbers and symbols makes it stronger.</span>
          </label>
          <label className="block"><span className="label">New password again</span><input className="field" type="password" autoComplete="new-password" required value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} /></label>
          <div><button className="btn btn-primary" disabled={busy}>{busy ? "Changing" : "Change password"}</button></div>
        </form>
      </Section>
      {account.role === "HR" && (
        <section className="rounded-2xl border border-warn/40 bg-surface p-6">
          <h2 className="section-title text-warn">Delete account</h2>
          <p className="mt-1 max-w-lg text-sm text-ink-soft">Removes your profile and your whole pipeline. This can't be undone.</p>
          {!confirmDelete ? (
            <button className="btn mt-4 border border-warn/50 text-warn hover:bg-warn-wash" onClick={() => setConfirmDelete(true)}>Delete my account</button>
          ) : (
            <div className="mt-4 flex max-w-md flex-wrap items-end gap-2">
              <label className="block flex-1"><span className="label">Type your password to confirm</span><input className="field" type="password" autoFocus value={deletePw} onChange={(e) => setDeletePw(e.target.value)} /></label>
              <button className="btn bg-warn text-white" disabled={!deletePw} onClick={remove}>Delete forever</button>
              <button className="btn btn-quiet" onClick={() => { setConfirmDelete(false); setDeletePw(""); }}>Cancel</button>
            </div>
          )}
        </section>
      )}
    </>
  );
}
