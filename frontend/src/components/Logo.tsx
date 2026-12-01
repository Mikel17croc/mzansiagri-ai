export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-display text-lg font-extrabold">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden><rect width="32" height="32" rx="8" fill={light ? "#f7f8f5" : "#14532d"} /><path d="M9 22c0-7 4-11 14-12-1 8-5 12-12 12" fill="#d9a21b" /><path d="M9 23c2-5 5-8 9-10" stroke={light ? "#14532d" : "#f7f8f5"} strokeWidth="1.6" fill="none" strokeLinecap="round" /></svg>
      <span className={light ? "text-white" : "text-forest"}>MzansiAgri <span className="text-gold">AI</span></span>
    </span>
  );
}
