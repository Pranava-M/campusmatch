import { MailCheck, ServerCog } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../auth";
import Logo from "../components/Logo";
import { useTheme } from "../lib/theme";
import type { CodeSent } from "../types";

export default function VerifyEmailPage() {
  const { user, setUser, signOut } = useAuth();
  const navigate = useNavigate();
  const [theme] = useTheme();
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [sent, setSent] = useState<CodeSent | null>(null);
  const [wait, setWait] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const asked = useRef(false);

  async function send() {
    setError(null);
    try {
      const res = await api.sendCode();
      setSent(res);
      setWait(res.resendInSeconds);
      boxes.current[0]?.focus();
    } catch (e) { setError((e as Error).message); }
  }

  useEffect(() => {
    if (asked.current || !user || user.emailVerified) return;
    asked.current = true;
    send();
  }, [user]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  if (!user) return <Navigate to="/login" replace />;
  if (user.emailVerified && !done) return <Navigate to="/app/home" replace />;

  async function submit(code: string) {
    if (code.length !== 6 || busy) return;
    setBusy(true); setError(null);
    try {
      await api.verifyCode(code);
      setDone(true);
      window.setTimeout(() => { setUser({ ...user!, emailVerified: true }); navigate("/app/home", { replace: true }); }, 1100);
    } catch (e) {
      setError((e as Error).message);
      setDigits(Array(6).fill(""));
      boxes.current[0]?.focus();
    } finally { setBusy(false); }
  }

  function put(i: number, value: string) {
    const d = value.replace(/\D/g, "");
    if (!d) { setDigits((x) => x.map((v, j) => (j === i ? "" : v))); return; }
    const next = [...digits];
    d.split("").slice(0, 6 - i).forEach((c, k) => { next[i + k] = c; });
    setDigits(next);
    const at = Math.min(5, i + d.length);
    boxes.current[at]?.focus();
    if (next.every(Boolean)) submit(next.join(""));
  }

  function key(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < 5) boxes.current[i + 1]?.focus();
  }

  function paste(e: ClipboardEvent<HTMLInputElement>) {
    const d = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (d.length) { e.preventDefault(); put(0, d); }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-paper px-5 py-10">
      <div className="w-full max-w-[440px]">
        <div className="mb-8 flex justify-center"><Logo light={theme === "dark"} /></div>
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-3xl border border-line bg-surface p-8 shadow-[var(--shadow-lift)]">
          <AnimatePresence mode="wait">
            {done ? (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="py-6 text-center">
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 16 }}
                  className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-good-wash text-good"><MailCheck size={30} /></motion.span>
                <h1 className="mt-5 font-display text-2xl font-semibold">Email verified</h1>
                <p className="mt-2 text-ink-soft">Taking you to CampusMatch.</p>
              </motion.div>
            ) : (
              <motion.div key="form" exit={{ opacity: 0 }}>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lapis-wash text-lapis"><MailCheck size={22} /></span>
                <h1 className="mt-5 font-display text-[1.75rem] font-semibold tracking-tight">{sent && !sent.emailed ? "Confirm your email" : "Check your email"}</h1>
                <p className="mt-2 text-ink-soft">
                  {!sent ? "Sending your code." : sent.emailed
                    ? <>We sent a 6-digit code to <strong className="font-semibold text-ink">{sent.sentTo}</strong>. It expires in 15 minutes.</>
                    : <>Enter the 6-digit code for <strong className="font-semibold text-ink">{sent.sentTo}</strong>. It expires in 15 minutes.</>}
                </p>

                {sent?.devCode && (
                  <div className="mt-5 rounded-2xl border border-dashed border-marigold bg-marigold-wash/60 p-4 text-sm">
                    <p className="flex items-center gap-2 font-semibold"><ServerCog size={15} />This server has no email set up</p>
                    <p className="mt-1 text-ink-soft">So the code is shown here instead: <button className="font-display text-base font-semibold tracking-[0.2em] text-ink underline decoration-dotted underline-offset-4" onClick={() => put(0, sent.devCode!)}>{sent.devCode}</button>. Press it to fill the boxes. Add your SMTP settings to send real emails.</p>
                  </div>
                )}

                <div className="mt-7 flex justify-between gap-2" role="group" aria-label="Verification code">
                  {digits.map((d, i) => (
                    <motion.input key={i} ref={(el) => { boxes.current[i] = el; }} value={d} inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"}
                      aria-label={`Digit ${i + 1}`} maxLength={6} disabled={busy}
                      onChange={(e) => put(i, e.target.value)} onKeyDown={(e) => key(i, e)} onPaste={paste} onFocus={(e) => e.target.select()}
                      animate={error ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }} transition={{ duration: 0.35 }}
                      className={`h-14 w-full min-w-0 rounded-xl border bg-paper text-center font-display text-2xl font-semibold outline-none transition-colors focus:border-lapis focus:bg-surface focus:ring-4 focus:ring-lapis-wash ${error ? "border-warn" : "border-line"}`} />
                  ))}
                </div>
                {error && <p role="alert" className="mt-3 text-sm text-warn">{error}</p>}

                <button className="btn btn-primary mt-6 w-full py-3" disabled={busy || digits.some((d) => !d)} onClick={() => submit(digits.join(""))}>
                  {busy ? "Checking" : "Verify email"}
                </button>
                <div className="mt-5 flex items-center justify-between text-sm">
                  <button className="font-semibold text-lapis disabled:text-muted" disabled={wait > 0} onClick={send}>
                    {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
                  </button>
                  <button className="text-muted hover:text-ink" onClick={() => { signOut(); navigate("/login"); }}>Use another account</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
        <p className="mt-6 text-center text-[0.82rem] text-muted">Didn't get it? Check spam, or make sure {user.email} is right.</p>
      </div>
    </div>
  );
}
