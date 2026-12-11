import "leaflet/dist/leaflet.css";
import { CalendarCheck, CalendarPlus, Home, Plus, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip as MapTip, useMap } from "react-leaflet";
import { api } from "../api";
import PageHeader from "../components/PageHeader";
import { useToast } from "../components/Toast";
import { loadCities, loadColleges, useShared } from "../lib/data";
import { km, ROAD_FACTOR, route } from "../lib/geo";
import { plural } from "../lib/format";
import type { ShortlistItem } from "../types";

const DAY_COLORS = ["#2f55c4", "#148f77", "#7c5cc4", "#d0790a", "#c8492f", "#0e7fa6", "#8a5a2b"];
const LONG_LEG_KM = 250;   // a longer straight-line hop than this starts a new day
const STAY_KM = 80;        // farther than this from base at day end, the team stays overnight
const TRAVEL_DAY_KM = 320; // a road trip longer than this gets a day of its own

interface Stop { key: string; name: string; city: string; lat: number; lng: number; openings: number; pipelineId?: number; collegeId: number }
interface Leg { from: string; to: string; km: number }
interface Day { date: Date; stops: Stop[]; km: number; stay: boolean; legs: Leg[]; travel?: boolean }

const rupees = (v: number) => `₹${Math.round(v).toLocaleString("en-IN")}`;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function nextMonday() {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  return d;
}

/** What happens when, for one, two or three campuses in a day. */
function slots(n: number): string[][] {
  if (n === 1) return [["9:30", "Pre-placement talk"], ["11:00", "Aptitude test"], ["14:00", "Interviews"], ["17:30", "Offers shortlist"]].map((s) => s);
  if (n === 2) return [["9:00", "Talk and test"], ["14:30", "Talk and test"]];
  return [["8:30", "Talk and test"], ["12:00", "Talk and test"], ["15:30", "Talk and test"]];
}

function FitTo({ points }: { points: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length > 1) map.fitBounds(points, { padding: [36, 36], maxZoom: 11 });
    else if (points.length === 1) map.setView(points[0], 10);
  }, [map, points]);
  return null;
}

export default function PlannerPage() {
  const { data: colleges } = useShared(loadColleges);
  const { data: cities } = useShared(loadCities);
  const [items, setItems] = useState<ShortlistItem[] | null>(null);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [extra, setExtra] = useState<number[]>([]);
  const [baseName, setBaseName] = useState("");
  const [start, setStart] = useState(iso(nextMonday()));
  const [perDay, setPerDay] = useState(2);
  const [skipSunday, setSkipSunday] = useState(true);
  const [team, setTeam] = useState(3);
  const [perKm, setPerKm] = useState(14);
  const [hotel, setHotel] = useState(3500);
  const [allowance, setAllowance] = useState(800);
  const [find, setFind] = useState("");
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  useEffect(() => { api.shortlist().then(setItems).catch(() => setItems([])); }, []);

  const byId = useMemo(() => new Map((colleges ?? []).map((c) => [c.id, c])), [colleges]);

  // Pipeline campuses that still need a visit are picked to start with.
  const pipelineStops = useMemo<Stop[]>(() => (items ?? [])
    .filter((i) => i.status !== "DROPPED" && i.status !== "HIRED")
    .flatMap((i) => {
      const c = byId.get(i.collegeId);
      return c ? [{ key: `p${i.id}`, name: i.collegeName, city: i.city, lat: c.latitude, lng: c.longitude, openings: i.openings, pipelineId: i.id, collegeId: c.id }] : [];
    }), [items, byId]);

  useEffect(() => {
    if (picked === null && items && colleges) setPicked(new Set(pipelineStops.map((s) => s.key)));
  }, [picked, items, colleges, pipelineStops]);

  useEffect(() => {
    if (baseName || !cities || !pipelineStops.length) return;
    const counts = new Map<string, number>();
    pipelineStops.forEach((s) => counts.set(s.city, (counts.get(s.city) ?? 0) + 1));
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    setBaseName(cities.some((c) => c.name === top) ? top! : cities[0]?.name ?? "");
  }, [cities, pipelineStops, baseName]);

  const base = cities?.find((c) => c.name === baseName) ?? null;

  const extraStops: Stop[] = extra.flatMap((id) => {
    const c = byId.get(id);
    return c ? [{ key: `c${id}`, name: c.name, city: c.city, lat: c.latitude, lng: c.longitude, openings: 0, collegeId: id }] : [];
  });
  const allStops = [...pipelineStops, ...extraStops];
  const chosen = allStops.filter((s) => picked?.has(s.key));

  const plan = useMemo(() => {
    if (!base || chosen.length === 0) return null;
    const home = { lat: base.latitude, lng: base.longitude, name: base.name };
    const ordered = route(home, chosen);
    const days: Day[] = [];
    let date = new Date(start + "T00:00:00");
    if (skipSunday && date.getDay() === 0) date.setDate(date.getDate() + 1);
    const nextDate = () => { const d = new Date(date); d.setDate(d.getDate() + 1); if (skipSunday && d.getDay() === 0) d.setDate(d.getDate() + 1); return d; };
    let at: { lat: number; lng: number; name: string } = home;
    let current: Day | null = null;
    const road = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => km(a.lat, a.lng, b.lat, b.lng) * ROAD_FACTOR;

    const close = () => {
      if (!current) return;
      const back = road(at, home);
      // Stay near the last campus unless home is a short drive away.
      current.stay = back > STAY_KM * ROAD_FACTOR;
      if (!current.stay) { current.km += back; current.legs.push({ from: at.name, to: home.name, km: back }); at = home; }
      days.push(current); date = nextDate(); current = null;
    };

    for (const s of ordered) {
      const hop = road(at, s);
      if (current && (current.stops.length >= perDay || hop > LONG_LEG_KM)) close();
      if (!current) {
        const first = road(at, s);
        if (first > TRAVEL_DAY_KM) {
          // Too far to drive and run a drive on the same day: travel the day before and stay overnight.
          days.push({ date, stops: [], km: first, stay: true, travel: true, legs: [{ from: at.name, to: s.city, km: first }] });
          date = nextDate();
          at = { lat: s.lat, lng: s.lng, name: s.city };
        }
        current = { date, stops: [], km: 0, stay: false, legs: [] };
      }
      const leg = road(at, s);
      current.km += leg; current.legs.push({ from: at.name, to: s.name, km: leg });
      current.stops.push(s);
      at = { lat: s.lat, lng: s.lng, name: s.name };
    }
    if (current) {
      const back = road(at, home);
      if (back > TRAVEL_DAY_KM) {
        current.stay = true; days.push(current); date = nextDate();
        days.push({ date, stops: [], km: back, stay: false, travel: true, legs: [{ from: at.name, to: home.name, km: back }] });
      } else {
        current.km += back; current.legs.push({ from: at.name, to: home.name, km: back }); days.push(current);
      }
    }
    const totalKm = days.reduce((s, d) => s + d.km, 0);
    const nights = days.filter((d) => d.stay).length;
    const cost = { travel: totalKm * perKm, stay: nights * team * hotel, allowance: days.length * team * allowance };
    const openings = chosen.reduce((s, c) => s + c.openings, 0);
    return { home, days, totalKm, nights, cost, total: cost.travel + cost.stay + cost.allowance, openings };
  }, [base, chosen, start, perDay, skipSunday, team, perKm, hotel, allowance]);

  const points = useMemo<[number, number][]>(() => plan
    ? [[plan.home.lat, plan.home.lng], ...plan.days.flatMap((d) => d.stops.map((s) => [s.lat, s.lng] as [number, number]))]
    : [], [plan]);

  function toggle(key: string) {
    setPicked((p) => { const n = new Set(p ?? []); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  }

  async function saveDates() {
    if (!plan) return;
    setSaving(true);
    const updates = plan.days.flatMap((d) => d.stops.filter((s) => s.pipelineId).map((s) => ({ id: s.pipelineId!, date: iso(d.date) })));
    try {
      await Promise.all(updates.map((u) => api.updateShortlist(u.id, { status: "DRIVE_SCHEDULED", driveDate: u.date })));
      toast(`Saved ${updates.length} drive ${plural("date", updates.length)} to your pipeline`);
      setItems(await api.shortlist());
    } catch (e) { toast((e as Error).message, "error"); } finally { setSaving(false); }
  }

  function downloadIcs() {
    if (!plan) return;
    const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CampusMatch//Drive planner//EN"];
    plan.days.forEach((d, i) => d.stops.forEach((s, j) => {
      const day = iso(d.date).replace(/-/g, "");
      const next = new Date(d.date); next.setDate(next.getDate() + 1);
      lines.push("BEGIN:VEVENT", `UID:cm-${day}-${i}-${j}@campusmatch`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${day}`, `DTEND;VALUE=DATE:${iso(next).replace(/-/g, "")}`,
        `SUMMARY:Campus drive: ${s.name}`, `LOCATION:${s.city}`,
        `DESCRIPTION:Day ${i + 1} of the drive. ${slots(d.stops.length)[Math.min(j, 2)][0]} start.`, "END:VEVENT");
    }));
    lines.push("END:VCALENDAR");
    const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/calendar" }));
    const a = document.createElement("a"); a.href = url; a.download = "campus-drive.ics"; a.click(); URL.revokeObjectURL(url);
  }

  const matches = find.length > 1 ? (colleges ?? []).filter((c) => !allStops.some((s) => s.collegeId === c.id) &&
    `${c.name} ${c.city}`.toLowerCase().includes(find.toLowerCase())).slice(0, 6) : [];

  const pipelineCount = plan ? plan.days.reduce((s, d) => s + d.stops.filter((x) => x.pipelineId).length, 0) : 0;

  return (
    <div className="page">
      <PageHeader kicker="Hiring" title="Drive planner"
        actions={plan && <>
          <button className="btn btn-quiet" onClick={downloadIcs}><CalendarPlus size={16} /> Add to calendar</button>
          <button className="btn btn-primary" onClick={saveDates} disabled={saving || pipelineCount === 0}><CalendarCheck size={16} /> {saving ? "Saving" : "Save dates to pipeline"}</button>
        </>}>
        Pick the campuses to visit. The planner orders them into the shortest loop from your base, splits the loop into days and prices the trip.
      </PageHeader>

      <div className="mt-10 grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        {/* Settings */}
        <aside className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="section-title text-[1.05rem]">Trip</h2>
            <div className="mt-4 space-y-4 text-sm">
              <label className="block"><span className="label">Starting from</span>
                <select className="field" value={baseName} onChange={(e) => setBaseName(e.target.value)}>
                  {(cities ?? []).filter((c) => c.colleges > 0 || c.name === baseName).map((c) => <option key={`${c.name}-${c.state}`} value={c.name}>{c.name}, {c.state}</option>)}
                </select>
              </label>
              <label className="block"><span className="label">First day</span>
                <input type="date" className="field" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
              </label>
              <div>
                <span className="label">Campuses per day</span>
                <div className="seg w-full">
                  {[1, 2, 3].map((n) => (
                    <button key={n} aria-pressed={perDay === n} onClick={() => setPerDay(n)} className="flex-1">
                      {perDay === n && <motion.span layoutId="perday" className="absolute inset-0 rounded-[8px] bg-surface shadow-[var(--shadow-card)]" />}
                      <span className="relative">{n}</span>
                    </button>
                  ))}
                </div>
              </div>
              <label className="flex items-center gap-2 text-ink-soft">
                <input type="checkbox" className="accent-lapis" checked={skipSunday} onChange={(e) => setSkipSunday(e.target.checked)} /> Skip Sundays
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="section-title text-[1.05rem]">Costs</h2>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              {([["Team size", team, setTeam, 1, ""], ["Per km", perKm, setPerKm, 1, "₹"], ["Hotel, per person", hotel, setHotel, 100, "₹"], ["Daily allowance", allowance, setAllowance, 50, "₹"]] as const).map(([label, v, set, step, unit]) => (
                <label key={label} className="block"><span className="label text-[0.8rem]">{label}{unit && ` (${unit})`}</span>
                  <input type="number" min={0} step={step} className="field num" value={v} onChange={(e) => set(Math.max(0, Number(e.target.value)))} />
                </label>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="section-title text-[1.05rem]">Campuses</h2>
              <span className="text-sm text-muted num">{chosen.length} of {allStops.length}</span>
            </div>
            {items && pipelineStops.length === 0 && extraStops.length === 0 && (
              <p className="mt-3 text-sm text-ink-soft">Your pipeline has no campuses to visit. Add some below or from <Link to="/app/search" className="font-semibold text-lapis">a search</Link>.</p>
            )}
            <ul className="mt-3 space-y-1">
              {allStops.map((s) => (
                <li key={s.key}>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-line-soft/60">
                    <input type="checkbox" className="accent-lapis" checked={!!picked?.has(s.key)} onChange={() => toggle(s.key)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{s.name}</span>
                      <span className="block text-[0.78rem] text-muted">{s.city}{s.pipelineId ? `, ${s.openings} openings` : ", not in pipeline"}</span>
                    </span>
                    {!s.pipelineId && <button aria-label={`Remove ${s.name}`} className="text-muted hover:text-warn" onClick={(e) => { e.preventDefault(); setExtra((x) => x.filter((id) => `c${id}` !== s.key)); }}><X size={14} /></button>}
                  </label>
                </li>
              ))}
            </ul>
            <div className="relative mt-3">
              <Search size={14} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
              <input className="field pl-8 text-sm" placeholder="Add another college" value={find} onChange={(e) => setFind(e.target.value)} />
              <AnimatePresence>
                {matches.length > 0 && (
                  <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="absolute inset-x-0 top-full z-[500] mt-1 overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-float)]">
                    {matches.map((c) => (
                      <li key={c.id}>
                        <button className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-line-soft"
                          onClick={() => { setExtra((x) => [...x, c.id]); setPicked((p) => new Set([...(p ?? []), `c${c.id}`])); setFind(""); }}>
                          <Plus size={14} className="text-lapis" /><span className="truncate">{c.name}</span><span className="ml-auto shrink-0 text-[0.78rem] text-muted">{c.city}</span>
                        </button>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          </section>
        </aside>

        {/* Plan */}
        <div className="min-w-0 space-y-6">
          {plan && (
            <div className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
              {[["Days on the road", String(plan.days.length)], ["Distance by road", `${Math.round(plan.totalKm).toLocaleString("en-IN")} km`],
                ["Estimated cost", rupees(plan.total)], ["Cost per opening", plan.openings ? rupees(plan.total / plan.openings) : "None"]].map(([label, value], i) => (
                <motion.div key={label} className="bg-surface p-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }}>
                  <p className="text-sm text-muted">{label}</p>
                  <motion.p key={value} className="stat-value mt-3 text-[1.75rem]" initial={{ opacity: 0.3, y: 4 }} animate={{ opacity: 1, y: 0 }}>{value}</motion.p>
                </motion.div>
              ))}
            </div>
          )}

          <section className="overflow-hidden rounded-2xl border border-line bg-surface">
            <MapContainer center={[20.5, 78.9]} zoom={5} scrollWheelZoom={false} preferCanvas className="h-[380px] w-full">
              <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
              <FitTo points={points} />
              {plan && <Polyline positions={points.concat(points.length ? [points[0]] : [])} pathOptions={{ color: "#2f55c4", weight: 2.5, dashArray: "6 7", opacity: 0.8 }} />}
              {plan?.days.flatMap((d, di) => d.stops.map((s, si) => (
                <CircleMarker key={s.key} center={[s.lat, s.lng]} radius={9}
                  pathOptions={{ color: "#ffffff", weight: 2, fillColor: DAY_COLORS[di % DAY_COLORS.length], fillOpacity: 1 }}>
                  <MapTip direction="top" offset={[0, -8]}><strong>Day {di + 1}, stop {si + 1}</strong><br />{s.name}</MapTip>
                </CircleMarker>
              )))}
              {plan && (
                <CircleMarker center={[plan.home.lat, plan.home.lng]} radius={11} pathOptions={{ color: "#f0a202", weight: 3, fillColor: "#ffffff", fillOpacity: 1 }}>
                  <MapTip direction="top" offset={[0, -10]} permanent>Base: {plan.home.name}</MapTip>
                </CircleMarker>
              )}
            </MapContainer>
          </section>

          {!plan && <p className="rounded-2xl border border-dashed border-line p-8 text-center text-ink-soft">Tick at least one campus to see a route.</p>}

          {plan && (
            <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_300px]">
              <section className="rounded-2xl border border-line bg-surface p-6">
                <h2 className="section-title">Itinerary</h2>
                <ol className="mt-5 space-y-0">
                  {plan.days.map((d, di) => (
                    <motion.li key={di} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: di * 0.06 }}
                      className="relative grid grid-cols-[52px_1fr] gap-4 pb-6 last:pb-0">
                      {di < plan.days.length - 1 && <span className="absolute top-12 bottom-0 left-[25px] w-px bg-line" />}
                      <span className={`grid h-12 w-12 place-items-center rounded-xl leading-none ${d.travel ? "border border-dashed border-line text-ink-soft" : "text-white"}`} style={d.travel ? undefined : { background: DAY_COLORS[di % DAY_COLORS.length] }}>
                        <span className="text-center"><span className="block text-[0.65rem] font-semibold opacity-80">{d.date.toLocaleDateString("en-IN", { month: "short" })}</span><span className="font-display text-lg font-semibold">{d.date.getDate()}</span></span>
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold">Day {di + 1}, {d.date.toLocaleDateString("en-IN", { weekday: "long" })}{d.travel && <span className="ml-2 chip">Travel day</span>}</p>
                        <p className="text-[0.82rem] text-muted">{d.travel ? `${d.legs[0].from} to ${d.legs[0].to}, ${Math.round(d.km)} km by road${d.stay ? ", stay overnight" : ""}` : `${Math.round(d.km)} km by road${d.stay ? ", stay overnight nearby" : ", back to base"}`}</p>
                        <ul className="mt-3 space-y-2">
                          {d.stops.map((s, si) => {
                            const plan2 = slots(d.stops.length);
                            return (
                              <li key={s.key} className="rounded-xl border border-line-soft bg-paper/60 p-3">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0"><p className="truncate font-medium" title={s.name}>{s.name}</p><p className="text-[0.8rem] text-muted">{s.city}{s.openings ? `, ${s.openings} openings` : ""}</p></div>
                                  {d.stops.length > 1 && <span className="shrink-0 font-semibold text-ink-soft num">{plan2[si][0]}</span>}
                                </div>
                                {d.stops.length === 1 && (
                                  <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[0.82rem] sm:grid-cols-4">
                                    {plan2.map(([t, what]) => <p key={t}><span className="font-semibold num">{t}</span> <span className="text-muted">{what}</span></p>)}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    </motion.li>
                  ))}
                </ol>
              </section>

              <div className="space-y-6">
                <section className="rounded-2xl border border-line bg-surface p-6">
                  <h2 className="section-title">Budget</h2>
                  <dl className="mt-4 space-y-3 text-sm">
                    {[["Travel", plan.cost.travel, `${Math.round(plan.totalKm)} km at ₹${perKm}`], ["Hotels", plan.cost.stay, `${plan.nights} ${plural("night", plan.nights)} for ${team}`],
                      ["Allowance", plan.cost.allowance, `${plan.days.length} ${plural("day", plan.days.length)} for ${team}`]].map(([k, v, why]) => (
                      <div key={k as string}>
                        <div className="flex justify-between"><dt className="text-ink-soft">{k}</dt><dd className="font-semibold num">{rupees(v as number)}</dd></div>
                        <p className="text-[0.78rem] text-muted">{why}</p>
                        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line-soft">
                          <motion.div className="h-full rounded-full bg-lapis" initial={{ width: 0 }} animate={{ width: `${plan.total ? ((v as number) / plan.total) * 100 : 0}%` }} transition={{ duration: 0.6 }} />
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-semibold">Total</dt><dd className="font-display font-semibold num">{rupees(plan.total)}</dd></div>
                  </dl>
                </section>
                <MiniCalendar days={plan.days} />
                <p className="flex gap-2 text-[0.8rem] text-muted"><Home size={14} className="mt-0.5 shrink-0" />Distances are straight-line × {ROAD_FACTOR} to allow for roads. Edit the rates to match your travel policy.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function MiniCalendar({ days }: { days: Day[] }) {
  const first = days[0].date;
  const month = new Date(first.getFullYear(), first.getMonth(), 1);
  const lead = (month.getDay() + 6) % 7;
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const marked = new Map(days.map((d, i) => [iso(d.date), i]));
  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <h2 className="section-title">{month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</h2>
      <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[0.78rem]">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="pb-1 text-muted">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const d = new Date(month.getFullYear(), month.getMonth(), i + 1);
          const di = marked.get(iso(d));
          const travel = di !== undefined && days[di].travel;
          return (
            <span key={i} className={`grid aspect-square place-items-center rounded-lg num ${travel ? "border border-dashed border-ink-soft/50 font-semibold" : di !== undefined ? "font-semibold text-white" : "text-ink-soft"}`}
              style={di !== undefined && !travel ? { background: DAY_COLORS[di % DAY_COLORS.length] } : undefined}>{i + 1}</span>
          );
        })}
      </div>
      {days.some((d) => d.date.getMonth() !== first.getMonth()) && <p className="mt-3 text-[0.78rem] text-muted">The trip runs into next month.</p>}
    </section>
  );
}
