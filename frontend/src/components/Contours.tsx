import { motion } from "motion/react";
import { useMemo } from "react";

/**
 * Topographic contour lines around a point: the "lay of the land" around a hiring location.
 * Deterministic for a given seed, so the same page always draws the same map.
 */
export default function Contours({
  seed = 7, rings = 14, color = "currentColor", opacity = 0.14, cx = 0.72, cy = 0.45,
  className = "", animate = true, strokeWidth = 1.1,
}: {
  seed?: number; rings?: number; color?: string; opacity?: number; cx?: number; cy?: number;
  className?: string; animate?: boolean; strokeWidth?: number;
}) {
  const paths = useMemo(() => contourPaths(seed, rings, cx * 1000, cy * 600), [seed, rings, cx, cy]);
  return (
    <svg className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} viewBox="0 0 1000 600"
      preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke={color} strokeOpacity={opacity} strokeWidth={strokeWidth}>
        {paths.map((d, i) => (
          animate ? (
            <motion.path key={i} d={d} initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.6, delay: 0.05 * i, ease: [0.16, 1, 0.3, 1] }}
              vectorEffect="non-scaling-stroke" />
          ) : (
            <path key={i} d={d} vectorEffect="non-scaling-stroke" />
          )
        ))}
      </g>
    </svg>
  );
}

function rng(seed: number) {
  let t = seed * 2654435761;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function contourPaths(seed: number, rings: number, cx: number, cy: number) {
  const rand = rng(seed);
  // A few shared waves so neighbouring rings bend together, like real terrain
  const waves = [2, 3, 5].map((k) => ({ k, phase: rand() * Math.PI * 2, amp: 0.05 + rand() * 0.07 }));
  const out: string[] = [];
  for (let i = 0; i < rings; i++) {
    const base = 26 + i * i * 4.2 + i * 22;
    const drift = i * 0.08;
    const pts: [number, number][] = [];
    const steps = 72;
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      let r = 1;
      for (const w of waves) r += w.amp * Math.sin(w.k * a + w.phase + drift * w.k);
      pts.push([cx + Math.cos(a) * base * r * 1.25, cy + Math.sin(a) * base * r * 0.82]);
    }
    out.push(smooth(pts));
  }
  return out;
}

/** Closed Catmull-Rom spline through the points, as cubic Béziers. */
function smooth(p: [number, number][]) {
  const n = p.length;
  let d = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + "Z";
}
