import type { ReactNode } from 'react';

export function rosettePath(cx: number, cy: number, rOuter: number, rInner: number, points: number): string {
  let d = '';
  for (let i = 0; i < points * 2; i += 1) {
    const r = i % 2 ? rInner : rOuter;
    const a = (Math.PI * i) / points - Math.PI / 2;
    d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

/** The notary-style seal. Children are centred over it (score, check mark…). */
export function Seal({
  size = 128,
  children,
  className = '',
  ringText = 'MERGEMARK \u00b7 SIGNED CERTIFICATE \u00b7 ED25519 \u00b7',
}: {
  size?: number;
  children?: ReactNode;
  className?: string;
  ringText?: string;
}) {
  return (
    <div className={`relative shrink-0 ${className}`} style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true" className="block">
        <path d={rosettePath(60, 60, 59, 54, 34)} className="fill-seal" />
        <circle cx="60" cy="60" r="50" fill="none" stroke="#fffdf8" strokeOpacity="0.6" strokeWidth="0.8" />
        <circle cx="60" cy="60" r="36.5" className="fill-seal-deep" fillOpacity="0.45" />
        <circle cx="60" cy="60" r="36.5" fill="none" stroke="#fffdf8" strokeOpacity="0.6" strokeWidth="0.8" />
        <defs>
          <path id="seal-ring" d="M60,60 m-41,0 a41,41 0 1,1 82,0 a41,41 0 1,1 -82,0" />
        </defs>
        <text
          fill="#fffdf8"
          fillOpacity="0.92"
          fontSize="6.2"
          fontFamily="IBM Plex Mono, ui-monospace, monospace"
          fontWeight="500"
        >
          <textPath href="#seal-ring" textLength="252" lengthAdjust="spacing">
            {ringText}
          </textPath>
        </text>
      </svg>
      {children ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-white">{children}</div>
      ) : null}
    </div>
  );
}

export function SealMark({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className={className}>
      <path d={rosettePath(16, 16, 15.5, 13.2, 14)} className="fill-seal" />
      <circle cx="16" cy="16" r="10" fill="none" stroke="#fffdf8" strokeOpacity="0.55" strokeWidth="0.8" />
      <path d="M11 16.4l3.4 3.4 6.6-7.2" fill="none" stroke="#fffdf8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Security-print style rosette used as a quiet background ornament. */
export function Guilloche({ className = '' }: { className?: string }) {
  const angles = Array.from({ length: 36 }, (_, i) => i * 5);
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="0.3">
      {angles.map((a) => (
        <ellipse key={a} rx="97" ry="40" transform={`rotate(${a})`} />
      ))}
      <circle r="97" />
      <circle r="40" />
    </svg>
  );
}
