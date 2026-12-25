const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold transition-colors duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60';

export const btnPrimary = `${base} bg-ink text-paper hover:bg-ink-soft`;
export const btnSeal = `${base} bg-seal text-white hover:bg-seal-deep`;
export const btnGhost = `${base} border border-rule bg-card text-ink hover:border-ink`;
export const btnSmall =
  'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border border-rule bg-card px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-60';

export const container = 'mx-auto w-full max-w-6xl px-5 sm:px-8';
export const eyebrow = 'font-mono text-[11px] uppercase tracking-[0.2em] text-brass-deep';
export const inputBase =
  'block w-full min-w-0 rounded-md border border-rule bg-card px-3.5 py-2.5 text-[15px] text-ink placeholder:text-muted/70 transition-colors focus:border-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-seal';
export const linkInline = 'font-medium text-ink underline decoration-brass decoration-1 underline-offset-[3px] hover:decoration-seal hover:text-seal';
