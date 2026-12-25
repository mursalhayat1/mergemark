import { useEffect, useState } from 'react';
import { TIERS } from '../../shared/scoring.js';

const R = 86;
const C = 2 * Math.PI * R;

/** Ring gauge for the 0-1000 score, with ticks at the tier thresholds. */
export function ScoreDial({ score, tier, max = 1000 }: { score: number; tier: string; max?: number }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setShown(score);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 900;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(score * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [score]);

  const fraction = Math.min(1, shown / max);
  const ticks = TIERS.filter((t) => t.min > 1).map((t) => t.min);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[15rem]">
      <svg viewBox="0 0 200 200" className="block size-full -rotate-90" role="img" aria-label={`Score ${score} out of ${max}, ${tier} tier`}>
        <circle cx="100" cy="100" r={R} fill="none" className="stroke-rule-soft" strokeWidth="12" />
        <circle
          cx="100"
          cy="100"
          r={R}
          fill="none"
          className="stroke-seal"
          strokeWidth="12"
          strokeLinecap="butt"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - fraction)}
        />
        {ticks.map((t) => {
          const a = (t / max) * 2 * Math.PI;
          const x1 = 100 + (R - 9) * Math.cos(a);
          const y1 = 100 + (R - 9) * Math.sin(a);
          const x2 = 100 + (R + 9) * Math.cos(a);
          const y2 = 100 + (R + 9) * Math.sin(a);
          return <line key={t} x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-card" strokeWidth="2.5" />;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden="true">
        <span className="font-display text-[3.6rem] leading-none font-medium tracking-tight text-ink tabular-nums">{shown}</span>
        <span className="mt-1 font-mono text-[11px] uppercase tracking-[0.2em] text-muted">of {max}</span>
      </div>
    </div>
  );
}

export function TierLadder({ score }: { score: number }) {
  const tiers = [...TIERS].filter((t) => t.min > 0).reverse();
  const next = tiers.find((t) => t.min > score);
  const gap = next ? next.min - score : 0;
  return (
    <div>
      <ol className="grid grid-cols-5 gap-1" aria-hidden="true">
        {tiers.map((t) => (
          <li key={t.name}>
            <div className={`h-1.5 rounded-full ${score >= t.min ? 'bg-seal' : 'bg-rule-soft'}`} />
            <p className="mt-1.5 text-center font-mono text-[10px] text-muted">{t.min}</p>
          </li>
        ))}
      </ol>
      <p className="mt-2.5 text-center text-sm text-muted">
        {next ? (
          <>
            {gap} {gap === 1 ? 'point' : 'points'} to <span className="font-semibold text-ink">{next.name}</span>
          </>
        ) : (
          'The highest tier'
        )}
      </p>
    </div>
  );
}
