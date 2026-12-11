import { motion } from "motion/react";
import type { PartKey, ScoreComponent, Verdict } from "../types";

export const PART_COLOR: Record<PartKey, string> = {
  package: "var(--color-part-package)",
  placement: "var(--color-part-placement)",
  talent: "var(--color-part-talent)",
  trend: "var(--color-part-trend)",
  quality: "var(--color-part-quality)",
};

/** One bar, 100 units wide: each coloured segment is the points one part of the score earned. */
export function ScoreBar({ components, tall = false, delay = 0 }: { components: ScoreComponent[]; tall?: boolean; delay?: number }) {
  const total = components.reduce((s, c) => s + c.points, 0);
  return (
    <div
      className={`flex w-full overflow-hidden rounded-[3px] bg-line-soft ${tall ? "h-3" : "h-2"}`}
      role="img"
      aria-label={components.map((c) => `${c.label} ${c.points} of ${c.maxPoints}`).join(", ") + `, total ${total}`}
    >
      {components.map((c, i) =>
        c.points > 0 ? (
          <motion.div
            key={c.key}
            title={`${c.label}: ${c.points} of ${c.maxPoints}`}
            initial={{ width: 0 }}
            whileInView={{ width: `${c.points}%` }}
            animate={{ width: `${c.points}%` }}
            viewport={{ once: true }}
            transition={{ duration: 0.55, delay: delay + i * 0.09, ease: [0.16, 1, 0.3, 1] }}
            style={{ background: PART_COLOR[c.key] }}
            className="h-full border-r-2 border-surface last:border-r-0"
          />
        ) : null,
      )}
    </div>
  );
}

/** Solid colours for maps and the 3D scene. */
export const VERDICT_COLOR: Record<Verdict, string> = {
  STRONG: "#148f77",
  GOOD: "#2445a8",
  FAIR: "#8a97a8",
  WEAK: "#8a97a8",
  OFFER_BELOW_MARKET: "#c8492f",
  NO_PIPELINE: "#c3cad4",
};

const VERDICT_STYLE: Record<Verdict, string> = {
  STRONG: "bg-good-wash text-good",
  GOOD: "bg-lapis-wash text-lapis",
  FAIR: "bg-line-soft text-ink-soft",
  WEAK: "bg-line-soft text-muted",
  OFFER_BELOW_MARKET: "bg-warn-wash text-warn",
  NO_PIPELINE: "bg-line-soft text-muted",
};

export function VerdictTag({ verdict, label }: { verdict: Verdict; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.8rem] font-semibold whitespace-nowrap ${VERDICT_STYLE[verdict]}`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: VERDICT_COLOR[verdict] }} />
      {label}
    </span>
  );
}

/** Legend row: colour swatch, label, points. */
export function PartLegend({ components }: { components: ScoreComponent[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[0.8rem] text-ink-soft">
      {components.map((c) => (
        <li key={c.key} className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px]" style={{ background: PART_COLOR[c.key] }} />
          {c.label} <span className="num font-semibold text-ink">{c.points}/{c.maxPoints}</span>
        </li>
      ))}
    </ul>
  );
}
