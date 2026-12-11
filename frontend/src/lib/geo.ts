/** Great-circle distance in km. */
export function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = 6371, rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad, dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

/** Roads are longer than straight lines; 1.3 is a common rule of thumb for Indian roads. */
export const ROAD_FACTOR = 1.3;

/**
 * Visiting order that starts from base and always goes to the nearest unvisited stop,
 * then tidied with 2-opt swaps. Good enough for a dozen campuses and runs instantly.
 */
export function route<T extends { lat: number; lng: number }>(base: { lat: number; lng: number }, stops: T[]): T[] {
  const left = [...stops];
  const order: T[] = [];
  let at = base;
  while (left.length) {
    let best = 0, bestD = Infinity;
    left.forEach((s, i) => { const d = km(at.lat, at.lng, s.lat, s.lng); if (d < bestD) { bestD = d; best = i; } });
    at = left.splice(best, 1)[0];
    order.push(at as T);
  }
  const pts = [base, ...order];
  const len = (p: { lat: number; lng: number }[]) => p.slice(1).reduce((s, q, i) => s + km(p[i].lat, p[i].lng, q.lat, q.lng), 0);
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 1; i < pts.length - 1; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const next = [...pts.slice(0, i), ...pts.slice(i, j + 1).reverse(), ...pts.slice(j + 1)];
        if (len(next) + 0.01 < len(pts)) { pts.splice(0, pts.length, ...next); improved = true; }
      }
    }
  }
  return pts.slice(1) as T[];
}
