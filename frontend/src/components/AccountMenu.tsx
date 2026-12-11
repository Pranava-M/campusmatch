import { BadgeCheck, CircleHelp, Keyboard, LogOut, Settings, ShieldAlert, ShieldCheck, UserRound } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth";

export function initials(name?: string) {
  return (name ?? "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
}

/** The blue tick shown next to people confirmed as HR at their company. */
export function VerifiedTick({ size = 15 }: { size?: number }) {
  return <BadgeCheck size={size} className="shrink-0 fill-lapis text-surface" aria-label="Verified HR" />;
}

function isMac() {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
}

const SHORTCUTS: [string, string][] = [
  ["Jump to any page, college, city or role", "Ctrl K"],
  ["Open settings", "Ctrl ,"],
  ["Close a dialog or menu", "Esc"],
];

/** The person's own menu: who is signed in, settings, help and sign out. Opens upward from the sidebar. */
export default function AccountMenu({ placement = "up" }: { placement?: "up" | "down" }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [keys, setKeys] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const mod = isMac() ? "⌘" : "Ctrl";

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (!user) return null;
  const verified = user.companyStatus === "VERIFIED";
  const go = (to: string) => { setOpen(false); navigate(to); };

  const Item = ({ icon, children, onClick, hint, tone }: { icon: ReactNode; children: ReactNode; onClick: () => void; hint?: string; tone?: "warn" }) => (
    <button role="menuitem" onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-[0.92rem] transition-colors hover:bg-line-soft ${tone === "warn" ? "text-warn" : "text-ink"}`}>
      <span className={tone === "warn" ? "" : "text-ink-soft"}>{icon}</span>
      <span className="flex-1">{children}</span>
      {hint && <kbd className="font-sans text-[0.78rem] text-muted">{hint}</kbd>}
    </button>
  );

  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
        className={`flex w-full items-center gap-3 rounded-[12px] border p-2.5 text-left transition-colors ${open ? "border-ink-soft/30 bg-surface" : "border-line bg-surface hover:border-ink-soft/30"}`}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lapis text-sm font-semibold text-white">{initials(user.fullName)}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1"><span className="truncate text-sm font-semibold">{user.fullName}</span>{verified && <VerifiedTick size={14} />}</span>
          <span className="block truncate text-[0.78rem] text-muted">{user.companyName}</span>
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div role="menu" initial={{ opacity: 0, y: placement === "up" ? 8 : -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: placement === "up" ? 6 : -6, scale: 0.98 }} transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className={`absolute z-[1200] w-[272px] rounded-2xl border border-line bg-surface p-1.5 shadow-[var(--shadow-float)] ${placement === "up" ? "bottom-full left-0 mb-2 origin-bottom-left" : "top-full right-0 mt-2 origin-top-right"}`}>
            <div className="px-2.5 pt-2 pb-2.5">
              <p className="truncate text-[0.85rem] font-semibold text-ink-soft">{user.email}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[0.8rem]">
                {verified
                  ? <><ShieldCheck size={13} className="text-good" /><span className="text-good">Verified HR at {user.companyName}</span></>
                  : user.companyStatus === "PENDING"
                    ? <><ShieldAlert size={13} className="text-[#b07a06]" /><span className="text-muted">Verification under review</span></>
                    : <><ShieldAlert size={13} className="text-muted" /><span className="text-muted">Not verified as HR yet</span></>}
              </p>
            </div>
            <div className="h-px bg-line-soft" />
            <div className="py-1">
              <Item icon={<Settings size={17} />} hint={`${mod} ,`} onClick={() => go("/app/settings")}>Settings</Item>
              <Item icon={<UserRound size={17} />} onClick={() => go("/app/settings?tab=profile")}>Profile</Item>
              {!verified && <Item icon={<ShieldCheck size={17} />} onClick={() => go("/app/settings?tab=verification")}>{user.companyStatus === "PENDING" ? "Verification status" : "Verify you're HR"}</Item>}
            </div>
            <div className="h-px bg-line-soft" />
            <div className="py-1">
              <Item icon={<CircleHelp size={17} />} onClick={() => go("/app/help")}>Help</Item>
              <Item icon={<Keyboard size={17} />} onClick={() => { setOpen(false); setKeys(true); }}>Keyboard shortcuts</Item>
            </div>
            <div className="h-px bg-line-soft" />
            <div className="pt-1">
              <Item icon={<LogOut size={17} />} onClick={() => { setOpen(false); signOut(); navigate("/"); }}>Log out</Item>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {keys && (
          <motion.div className="fixed inset-0 z-[1300] grid place-items-center bg-ink-deep/40 p-5 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setKeys(false)} onKeyDown={(e) => e.key === "Escape" && setKeys(false)}>
            <motion.div role="dialog" aria-label="Keyboard shortcuts" initial={{ scale: 0.96, y: 8 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.97 }}
              onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow-float)]">
              <h2 className="section-title">Keyboard shortcuts</h2>
              <ul className="mt-4 divide-y divide-line-soft">
                {SHORTCUTS.map(([what, k]) => (
                  <li key={what} className="flex items-center justify-between py-2.5 text-sm">
                    <span className="text-ink-soft">{what}</span>
                    <span className="flex gap-1">{k.replace("Ctrl", mod).split(" ").map((p) => <kbd key={p} className="rounded-md border border-line bg-paper px-2 py-0.5 font-sans text-[0.8rem]">{p}</kbd>)}</span>
                  </li>
                ))}
              </ul>
              <button autoFocus className="btn btn-quiet mt-5 w-full" onClick={() => setKeys(false)}>Done</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
