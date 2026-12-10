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

const RADII = [15, 25, 40, 60, 100, 150];

/** The search form, written as the sentence an HR lead would say out loud. */
export default function HiringSentence({ initial, cities, roles, busy, onSubmit }: Props) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof SearchRequest>(k: K, v: SearchRequest[K]) => setForm((f) => ({ ...f, [k]: v }));

  const categories = [...new Set(roles.map((r) => r.category))];
  const roleName = plural(roles.find((r) => r.code === form.roleCode)?.name ?? "", form.openings);
  // Size each slot to its current text so the sentence reads naturally.
  const fit = (text: string, extra = 0.4) => ({ width: `${text.length * 0.6 + extra}em` });

  function submit(e: FormEvent) {
    e.preventDefault();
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
      <select aria-label="City" className="slot" style={fit(form.city, 1.2)} value={form.city} onChange={(e) => set("city", e.target.value)}>
        {cities.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
      </select>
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
