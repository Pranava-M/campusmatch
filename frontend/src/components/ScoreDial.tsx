import { motion } from "motion/react";
import { CountUp } from "../lib/anim";
import type { ScoreComponent, Verdict } from "../types";
import { PART_COLOR, VERDICT_COLOR } from "./ScoreParts";

const SWEEP = 300; // degrees of the dial; the gap sits at the bottom
const START = 90 + (360 - SWEEP) / 2; // measured clockwise from 3 o'clock

/**
 * The score as a dial: each coloured arc is the points one part of the score earned,
 * out of 100 around the dial. The number in the middle counts up as the arcs draw.
 */
export default function ScoreDial({
  components, score, size = 88, verdict, delay = 0, label = true,
}: {
  components: ScoreComponent[]; score: number; size?: number; verdict?: Verdict; delay?: number; label?: boolean;
}) {
  const stroke = Math.max(5, size * 0.085);
  const r = (size - stroke) / 2 - 2;
  const c = size / 2;
  let at = 0;
  const gap = components.filter((p) => p.points > 0).length > 1 ? 1.1 : 0;
  const arcs = components.filter((p) => p.points > 0).map((p) => {
    const from = at;
    at += p.points;
    return { key: p.key, from, to: Math.max(from + 0.4, at - gap) };
  });
  const point = (units: number) => {
    const deg = START + (units / 100) * SWEEP;
    const rad = (deg * Math.PI) / 180;
    return [c + r * Math.cos(rad), c + r * Math.sin(rad)];
  };
  const arc = (from: number, to: number) => {
    const [x1, y1] = point(from);
    const [x2, y2] = point(to);
    const large = ((to - from) / 100) * SWEEP > 180 ? 1 : 0;
    return `M${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${large} 1 ${x2.toFixed(2)},${y2.toFixed(2)}`;
  };

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}
      role="img" aria-label={`Score ${score} out of 100`}>
      {verdict && (
        <div className="absolute inset-[14%] rounded-full opacity-25 blur-xl" style={{ background: VERDICT_COLOR[verdict] }} />
      )}
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="relative">
        <path d={arc(0, 100)} fill="none" stroke="var(--color-line-soft)" strokeWidth={stroke} strokeLinecap="round" />
        {arcs.map((a, i) => (
          <motion.path key={a.key} d={arc(a.from, a.to)} fill="none" stroke={PART_COLOR[a.key]}
            strokeWidth={stroke} strokeLinecap="butt"
            initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }}
            transition={{ duration: 0.45, delay: delay + 0.12 + i * 0.16, ease: [0.33, 1, 0.68, 1] }} />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display font-bold leading-none num" style={{ fontSize: size * 0.34 }}>
          <CountUp value={score} duration={0.9 + delay} />
        </span>
        {label && size >= 110 && <span className="mt-1 text-[0.78rem] text-muted">out of 100</span>}
      </div>
    </div>
  );
}
