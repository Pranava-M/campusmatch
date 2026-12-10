import { motion } from "motion/react";
import { useId } from "react";
import { lognormalPdf, percentileOf } from "../lib/salary";

interface Props {
  median: number;
  sigma: number;
  offer: number;
  height?: number;
  /** Hide the axis and labels for small previews. */
  compact?: boolean;
}

const W = 640;

function niceStep(range: number): number {
  for (const s of [0.5, 1, 2, 5, 10]) if (range / s <= 7) return s;
  return 20;
}

/**
 * The spread of packages placed students received, with your offer drawn on it.
 * The shaded area is the share of students who were paid less than you offer:
 * the students for whom your offer is an upgrade.
 */
export default function OfferCurve({ median, sigma, offer, height = 230, compact = false }: Props) {
  const clipId = "offer-clip-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const H = height;
  const padL = 14;
  const padR = 14;
  const padT = compact ? 10 : 58;
  const padB = compact ? 6 : 34;

  const lo = Math.max(0.5, Math.min(median * Math.exp(-2.4 * sigma), offer * 0.85));
  const hi = Math.max(median * Math.exp(2.6 * sigma), offer * 1.12);
  const n = 140;
  const xs = Array.from({ length: n }, (_, i) => lo + ((hi - lo) * i) / (n - 1));
  const ys = xs.map((x) => lognormalPdf(x, median, sigma));
  const maxY = Math.max(...ys);

  const sx = (x: number) => padL + ((x - lo) / (hi - lo)) * (W - padL - padR);
  const sy = (y: number) => H - padB - (y / maxY) * (H - padT - padB);
  const base = H - padB;

  const curve = xs.map((x, i) => `${i ? "L" : "M"}${sx(x).toFixed(1)},${sy(ys[i]).toFixed(1)}`).join(" ");
  const area = `${curve} L${sx(hi).toFixed(1)},${base} L${sx(lo).toFixed(1)},${base} Z`;

  const p = percentileOf(offer, median, sigma);
  const ox = sx(Math.min(Math.max(offer, lo), hi));
  const anchor = ox > W * 0.72 ? "end" : ox < W * 0.28 ? "start" : "middle";
  const labelX = anchor === "end" ? ox + 6 : anchor === "start" ? ox - 6 : ox;

  const step = niceStep(hi - lo);
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(Number(t.toFixed(1)));

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={`Your offer of ${offer.toFixed(1)} LPA is higher than ${Math.round(p * 100)}% of packages, against a median of ${median.toFixed(1)} LPA.`}
      className="block overflow-visible"
    >
      <defs>
        <clipPath id={clipId}>
          <motion.rect x={0} y={0} height={H} initial={{ width: 0 }} animate={{ width: ox }}
            transition={{ type: "spring", stiffness: 140, damping: 22 }} />
        </clipPath>
      </defs>

      <motion.path d={area} fill="var(--color-line-soft)" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        transition={{ duration: 0.6 }} />
      <path d={area} fill="var(--color-lapis)" fillOpacity={0.22} clipPath={`url(#${clipId})`} />
      <motion.path d={curve} fill="none" stroke="var(--color-ink)" strokeWidth={1.6}
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: "easeInOut" }} />
      <line x1={padL} x2={W - padR} y1={base} y2={base} stroke="var(--color-line)" />

      {!compact && (
        <>
          <line x1={sx(median)} x2={sx(median)} y1={sy(lognormalPdf(median, median, sigma))} y2={base}
            stroke="var(--color-ink-soft)" strokeDasharray="3 4" />
          {ticks.map((t) => (
            <text key={t} x={sx(t)} y={base + 20} textAnchor="middle" fontSize={12} fill="var(--color-muted)"
              className="num">{t % 1 ? t.toFixed(1) : t}</text>
          ))}
          <text x={offer >= median ? sx(median) - 6 : sx(median) + 6} y={base - 8} fontSize={12}
            textAnchor={offer >= median ? "end" : "start"} fill="var(--color-ink-soft)">median {median.toFixed(1)}</text>
        </>
      )}

      <motion.line initial={{ x1: padL, x2: padL }} animate={{ x1: ox, x2: ox }}
        transition={{ type: "spring", stiffness: 140, damping: 22 }}
        y1={compact ? padT : padT - 6} y2={base} stroke="var(--color-marigold)" strokeWidth={3} strokeLinecap="round" />
      {!compact && (
        <motion.g fontFamily="var(--font-display)" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.4 }}>
          <text x={labelX} y={20} textAnchor={anchor} fontSize={15} fontWeight={700} fill="var(--color-ink)">
            Your offer {offer.toFixed(1)} LPA
          </text>
          <text x={labelX} y={40} textAnchor={anchor} fontSize={13} fill="var(--color-ink-soft)"
            fontFamily="var(--font-sans)">
            higher than {Math.round(p * 100)}% of packages
          </text>
        </motion.g>
      )}
    </svg>
  );
}
