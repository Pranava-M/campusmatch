import { Moon, Sun } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useTheme } from "../lib/theme";

/** One round button that swaps light and dark; the icon turns over as it changes. */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" onClick={() => setTheme(next)} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}
      className={`relative grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-line bg-surface text-ink-soft transition-colors hover:text-ink ${className}`}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={theme} initial={{ y: 14, rotate: -60, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }}
          exit={{ y: -14, rotate: 60, opacity: 0 }} transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}>
          {theme === "dark" ? <Moon size={16} /> : <Sun size={16} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/** The same switch as a labelled two-way control, for the sidebar. */
export function ThemeSwitch() {
  const [theme, setTheme] = useTheme();
  return (
    <div className="seg w-full" role="group" aria-label="Theme">
      {(["light", "dark"] as const).map((t) => (
        <button key={t} type="button" aria-pressed={theme === t} onClick={() => setTheme(t)} className="flex flex-1 items-center justify-center gap-1.5">
          {theme === t && <motion.span layoutId="theme-pill" className="absolute inset-0 rounded-[8px] bg-surface shadow-[var(--shadow-card)]"
            transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <span className="relative flex items-center gap-1.5">{t === "light" ? <Sun size={14} /> : <Moon size={14} />}{t === "light" ? "Light" : "Dark"}</span>
        </button>
      ))}
    </div>
  );
}
