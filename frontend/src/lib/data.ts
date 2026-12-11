import { useEffect, useState } from "react";
import { api } from "../api";
import type { City, CollegeSummary, Role } from "../types";

/** A listed AICTE campus: [id, name, district, state, lat, lng, type, programmes]. */
export type ListedRow = [number, string, string, string, number, number, string | null, string | null];

const cache = new Map<string, Promise<unknown>>();

function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, load().catch((e) => { cache.delete(key); throw e; }));
  return cache.get(key) as Promise<T>;
}

export const loadColleges = () => once("colleges", api.explore);
export const loadListed = () => once("listed", () => api.listed() as Promise<ListedRow[]>);
export const loadCities = () => once("cities", api.cities);
export const loadRoles = () => once("roles", api.roles);

/** Loads shared reference data once per visit and hands it to every page that asks. */
export function useShared<T>(load: () => Promise<T>): { data: T | null; error: string | null } {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  useEffect(() => {
    let live = true;
    load().then((data) => live && setState({ data, error: null }))
      .catch((e: Error) => live && setState({ data: null, error: e.message }));
    return () => { live = false; };
  }, [load]);
  return state;
}

export type { City, CollegeSummary, Role };

/** The latest batch a college reported. */
export function latest(c: CollegeSummary) {
  return c.years.reduce((a, b) => (b.year > a.year ? b : a), c.years[0]);
}

/** Graduate-weighted median and placement rate over a set of colleges, for one year or each one's latest. */
export function pooled(colleges: CollegeSummary[], year?: number) {
  let grads = 0, placed = 0, weighted = 0, wsum = 0;
  for (const c of colleges) {
    const y = year ? c.years.find((v) => v.year === year) : latest(c);
    if (!y) continue;
    grads += y.graduating; placed += y.placed;
    if (y.medianLpa > 0) { weighted += y.medianLpa * Math.max(1, y.placed); wsum += Math.max(1, y.placed); }
  }
  return { graduates: grads, placed, placementPercent: grads ? (placed / grads) * 100 : 0, medianLpa: wsum ? weighted / wsum : 0 };
}
