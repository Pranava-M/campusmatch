export const lpa = (v: number) => `${v.toFixed(1)} LPA`;
export const pct = (v: number) => `${Math.round(v)}%`;
export const share = (fraction: number) => `${Math.round(fraction * 100)}%`;
/** "Frontend Developer" -> "Frontend Developers" when there is more than one. */
export const plural = (name: string, n: number) => (n === 1 ? name : /(s|sh|ch|x)$/.test(name) ? `${name}es` : `${name}s`);
export const km = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)} km`;

export function institution(naac: string | null, nirf: number | null): string {
  const parts: string[] = [];
  if (naac) parts.push(`NAAC ${naac}`);
  if (nirf) parts.push(`NIRF #${nirf}`);
  return parts.join(", ");
}
