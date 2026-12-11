import type { SearchRequest, SearchResponse } from "../types";

export interface RecentSearch extends SearchRequest {
  at: string;
  found: number;
  best: string | null;
  bestScore: number | null;
  roleName: string;
}

const KEY = "campusmatch.recent";

export function recentSearches(): RecentSearch[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as RecentSearch[]; } catch { return []; }
}

/** Keeps the last eight searches on this device, newest first, one per city + role. */
export function rememberSearch(req: SearchRequest, res: SearchResponse) {
  const entry: RecentSearch = {
    ...req, at: new Date().toISOString(), found: res.collegesFound, roleName: res.role.name,
    best: res.results[0]?.name ?? null, bestScore: res.results[0]?.score ?? null,
  };
  const rest = recentSearches().filter((r) => !(r.city === req.city && r.roleCode === req.roleCode));
  try { localStorage.setItem(KEY, JSON.stringify([entry, ...rest].slice(0, 8))); } catch { /* not kept */ }
}

export function searchLink(r: SearchRequest) {
  return `/app/search?city=${encodeURIComponent(r.city)}&role=${r.roleCode}&radius=${r.radiusKm}&openings=${r.openings}&offer=${r.offerLpa}`;
}
