import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, Info, TriangleAlert } from 'lucide-react';
import { btnSmall } from './ui';

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Clipboard API can be blocked inside embedded previews; fall through.
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function CopyButton({ text, label = 'Copy', className = '' }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const onClick = async () => {
    const ok = await copyText(text);
    setState(ok ? 'copied' : 'failed');
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 2200);
  };

  return (
    <button type="button" onClick={onClick} className={`${btnSmall} ${className}`}>
      {state === 'copied' ? <Check className="size-3.5 text-verified" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      <span aria-live="polite">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Select and copy manually' : label}</span>
    </button>
  );
}

export function CodeBlock({ label, code, hint }: { label: string; code: string; hint?: string }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-rule bg-card">
      <div className="flex items-center justify-between gap-3 border-b border-rule-soft px-3.5 py-2">
        <div className="min-w-0">
          <p className="truncate font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">{label}</p>
        </div>
        <CopyButton text={code} />
      </div>
      <pre className="max-h-72 overflow-auto bg-paper/60 px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-ink">
        <code>{code}</code>
      </pre>
      {hint ? <p className="border-t border-rule-soft px-3.5 py-2 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: 'info' | 'caution' | 'error' | 'success';
  title?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const tones = {
    info: 'border-rule bg-card text-ink-soft',
    caution: 'border-caution/30 bg-caution-wash text-caution',
    error: 'border-seal/30 bg-seal-wash text-seal-deep',
    success: 'border-verified/30 bg-verified-wash text-verified',
  } as const;
  const Icon = tone === 'info' ? Info : tone === 'success' ? Check : TriangleAlert;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex gap-3 rounded-lg border px-4 py-3 text-sm ${tones[tone]}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={title ? 'mt-0.5' : ''}>{children}</div>
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
  );
}

export function Avatar({ src, login, size = 56 }: { src?: string | null; login: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  const url = src || `https://github.com/${login}.png?size=${size * 2}`;
  if (broken) {
    return (
      <div
        aria-hidden="true"
        className="flex shrink-0 items-center justify-center rounded-full border border-rule bg-paper-deep font-display font-semibold text-ink-soft"
        style={{ width: size, height: size, fontSize: size * 0.42 }}
      >
        {login.slice(0, 1).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={url}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setBroken(true)}
      className="shrink-0 rounded-full border border-rule bg-paper-deep object-cover"
      style={{ width: size, height: size }}
    />
  );
}

export function SectionHeading({ kicker, title, children }: { kicker?: string; title: string; children?: ReactNode }) {
  return (
    <div className="max-w-2xl">
      {kicker ? <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-brass-deep">{kicker}</p> : null}
      <h2 className="mt-2 font-display text-[1.7rem] leading-tight font-medium tracking-tight text-balance text-ink sm:text-[2rem]">{title}</h2>
      {children ? <div className="mt-2 text-[15px] leading-relaxed text-muted">{children}</div> : null}
    </div>
  );
}
