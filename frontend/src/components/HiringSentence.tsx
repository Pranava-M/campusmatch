import { useState, type FormEvent } from "react";
import { plural } from "../lib/format";
import type { City, Role, SearchRequest } from "../types";

interface Props {
  initial: SearchRequest;
  cities: City[];
  roles: Role[];
  busy: boolean;
  onSubmit: (req: SearchRequest) => void;
}

const RADII = [15, 25, 40, 60, 100, 150, 250, 400];

/** The search form, written as the sentence an HR lead would say out loud. */
export default function HiringSentence({ initial, cities, roles, busy, onSubmit }: Props) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof SearchRequest>(k: K, v: SearchRequest[K]) => setForm((f) => ({ ...f, [k]: v }));

  const categories = [...new Set(roles.map((r) => r.category))];
  // Places with colleges first, then every other city and town
  const withColleges = cities.filter((c) => c.colleges > 0).sort((a, b) => b.colleges - a.colleges || a.name.localeCompare(b.name));
  const others = cities.filter((c) => c.colleges === 0);
  const roleName = plural(roles.find((r) => r.code === form.roleCode)?.name ?? "", form.openings);
  // Size each slot to its current text so the sentence reads naturally.
  const fit = (text: string, extra = 0.4) => ({ width: `${text.length * 0.6 + extra}em` });

  function submit(e: FormEvent) {
    e.preventDefault();
    const match = cities.find((c) => c.name.toLowerCase() === form.city.trim().toLowerCase());
    if (!match) return setError(`Pick a city or town from the list. ${cities.length} places in India are available.`);
    form.city = match.name;
    if (!Number.isFinite(form.openings) || form.openings < 1) return setError("Enter at least 1 opening.");
    if (!Number.isFinite(form.offerLpa) || form.offerLpa < 1) return setError("Enter an offer of at least 1 LPA.");
    setError(null);
    onSubmit(form);
  }

  return (
    <form onSubmit={submit} className="font-display text-[1.45rem] leading-[2.3] text-ink-soft sm:text-[1.7rem]">
      <span>We need </span>
      <input aria-label="Number of openings" className="slot num text-center" style={fit(String(form.openings || ""), 0.5)} type="number" min={1} max={1000}
        value={Number.isNaN(form.openings) ? "" : form.openings}
        onChange={(e) => set("openings", e.target.valueAsNumber)} />{" "}
      <select aria-label="Role" className="slot max-w-full" style={fit(roleName, 1.1)} value={form.roleCode}
        onChange={(e) => set("roleCode", e.target.value)}>
        {categories.map((cat) => (
          <optgroup key={cat} label={cat}>
            {roles.filter((r) => r.category === cat).map((r) => (
              <option key={r.code} value={r.code}>{plural(r.name, form.openings)}</option>
            ))}
          </optgroup>
        ))}
      </select>{" "}
      <span>within </span>
      <select aria-label="Search radius" className="slot num" style={fit(`${form.radiusKm} km`, 1.3)} value={form.radiusKm}
        onChange={(e) => set("radiusKm", Number(e.target.value))}>
        {RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
      </select>
      <span> of </span>
      <input aria-label="City or town" className="slot" style={fit(form.city || "City", 1.7)} value={form.city}
        list="campusmatch-cities" autoComplete="off" spellCheck={false} placeholder="City"
        onFocus={(e) => e.currentTarget.select()} onChange={(e) => set("city", e.target.value)} />
      <datalist id="campusmatch-cities">
        {withColleges.map((c) => <option key={c.name} value={c.name}>{`${c.state}, ${c.colleges} ${c.colleges === 1 ? "college" : "colleges"}`}</option>)}
        {others.map((c) => <option key={c.name} value={c.name}>{c.state}</option>)}
      </datalist>
      <span> at </span>
      <input aria-label="Offer in lakhs per annum" className="slot num text-center" style={fit(String(form.offerLpa || ""), 0.6)} type="number" min={1}
        max={100} step={0.1} value={Number.isNaN(form.offerLpa) ? "" : form.offerLpa}
        onChange={(e) => set("offerLpa", e.target.valueAsNumber)} />
      <span> LPA.</span>
      <span className="ml-3 inline-block align-middle">
        <button className="btn btn-primary font-sans text-[0.95rem]" disabled={busy}>
          {busy ? "Ranking campuses" : "Find campuses"}
        </button>
      </span>
      {error && <p className="font-sans text-sm text-warn" role="alert">{error}</p>}
    </form>
  );
}
