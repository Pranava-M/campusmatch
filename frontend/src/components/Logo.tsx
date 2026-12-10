export default function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill={light ? "#ffffff" : "#14202E"} />
        <path d="M5 23 C10 23 11 9 16 9 S22 23 27 23" fill="none" stroke={light ? "#2445A8" : "#8FA6E8"}
          strokeWidth="2.4" strokeLinecap="round" />
        <line x1="20" y1="6" x2="20" y2="25" stroke="#F0A202" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <span className={`font-display text-[1.15rem] font-bold tracking-tight ${light ? "text-white" : "text-ink"}`}>
        CampusMatch
      </span>
    </span>
  );
}
