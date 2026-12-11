import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader";

const FAQ: { q: string; a: React.ReactNode }[] = [
  { q: "How is a college's match score worked out?", a: <>Five parts add up to 100: how your offer compares with the college's packages, its placement rate, how many graduates come from branches your role needs, whether packages are rising, and its NIRF rank. Open any college to see each part.</> },
  { q: "Where do the placement numbers come from?", a: <>Each college's own NIRF 2025 filing: graduates, students placed and median salary for three batches. Every figure links to the government PDF. NIRF publishes one figure for the whole college, not per branch.</> },
  { q: "Why are some campuses grey and not scored?", a: <>They come from AICTE's list of about 13,000 approved institutes. They are real and approved, but they publish no placement figures, so CampusMatch shows them without a score rather than guessing.</> },
  { q: "Why do I need to verify that I work in HR?", a: <>Colleges share student details only with genuine recruiters. If your work email is on your company's website domain you're verified at once; otherwise an admin checks your LinkedIn and title. <Link className="font-semibold text-lapis" to="/app/settings?tab=verification">Verify now</Link></> },
  { q: "How does the drive planner pick the order?", a: <>It starts from your base city, always goes to the nearest campus next, then tidies the loop to remove crossings. Long hops get a travel day and an overnight stay. Costs use the rates you enter.</> },
  { q: "How accurate is the salary benchmark?", a: <>It pools the medians of every college in range, weighted by students placed, and assumes packages inside a college spread the way they usually do. Treat it as a guide to where your offer sits, not a quote.</> },
  { q: "Can I export my pipeline?", a: <>Yes: Pipeline, then Export, gives a CSV you can open in Excel or Google Sheets. The drive planner can also add your drive days to any calendar.</> },
  { q: "How do I switch to dark mode?", a: <>Settings, then Appearance. Pick Light, Dark, or System to follow your device.</> },
];

export default function HelpPage() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="page">
      <PageHeader kicker="Help" title="Questions, answered">Short answers about the score, the data and your account. Press Ctrl K anywhere to jump straight to a page or college.</PageHeader>
      <ul className="mt-10 max-w-3xl divide-y divide-line rounded-2xl border border-line bg-surface">
        {FAQ.map((f, i) => (
          <li key={f.q}>
            <button className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left font-semibold" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
              {f.q}<ChevronDown size={17} className={`shrink-0 text-muted transition-transform ${open === i ? "rotate-180" : ""}`} />
            </button>
            <AnimatePresence initial={false}>
              {open === i && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                  <p className="px-6 pb-5 leading-relaxed text-ink-soft">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        ))}
      </ul>
    </div>
  );
}
