export function Logo() {
  return (
    <span className="flex items-center gap-2 text-ink">
      <svg viewBox="0 0 32 32" className="h-8 w-8 -rotate-[25deg] text-brand" fill="currentColor" aria-hidden>
        <path d="M2 8h28v5a3 3 0 0 0 0 6v5H2v-5a3 3 0 0 0 0-6z" />
      </svg>
      <span className="text-[22px] font-extrabold tracking-tight">
        Tick<span className="text-brand">237</span>
      </span>
    </span>
  );
}
