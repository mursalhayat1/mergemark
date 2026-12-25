import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, Loader2, Minus, RefreshCw, X } from 'lucide-react';
import { siteOrigin } from '../lib/format';
import type { CertPayload, CertificateRecord, PublicKeyInfo } from '../lib/types';
import { verifySignature, type Check as CheckResult, type CheckStatus, type Overall } from '../lib/verify';
import { CodeBlock, CopyButton } from './Bits';
import { btnSmall, linkInline } from './ui';

function StatusIcon({ status }: { status: CheckStatus }) {
  const cls = 'flex size-7 shrink-0 items-center justify-center rounded-full';
  if (status === 'pass') {
    return (
      <span className={`${cls} bg-verified text-white`}>
        <Check className="size-4" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  if (status === 'fail') {
    return (
      <span className={`${cls} bg-seal text-white`}>
        <X className="size-4" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  if (status === 'unknown') {
    return (
      <span className={`${cls} bg-caution-wash text-caution`}>
        <Minus className="size-4" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className={`${cls} border border-rule text-muted`}>
      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
    </span>
  );
}

const STATUS_WORD: Record<CheckStatus, string> = {
  pass: 'Passed',
  fail: 'Failed',
  unknown: 'Not checked',
  pending: 'Checking',
};

function Disclosure({ title, hint, children, open = false }: { title: string; hint: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group rounded-lg border border-rule bg-card">
      <summary className="flex min-h-12 list-none items-center justify-between gap-4 rounded-lg px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold text-ink">{title}</span>
          <span className="block text-sm text-muted">{hint}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-rule-soft p-4">{children}</div>
    </details>
  );
}

function TamperTest({ cert, publicKey }: { cert: CertificateRecord; publicKey: string }) {
  const [text, setText] = useState(cert.payload);
  const [result, setResult] = useState<'checking' | 'valid' | 'invalid'>('checking');
  const changed = text !== cert.payload;

  useEffect(() => {
    let alive = true;
    setResult('checking');
    const t = window.setTimeout(async () => {
      let ok = false;
      try {
        ok = await verifySignature(text.replace(/\r\n/g, '\n'), cert.signature, publicKey);
      } catch {
        ok = false;
      }
      if (alive) setResult(ok ? 'valid' : 'invalid');
    }, 180);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [text, cert.signature, publicKey]);

  return (
    <div>
      <p className="text-sm leading-relaxed text-ink-soft">
        Edit anything below, even one character. The signature stops matching straight away. Changes stay in this box;
        nothing is saved or sent.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className={btnSmall}
          onClick={() => setText(cert.payload.replace(/("total":\s*)\d+/, '$11000').replace(/("tier":\s*)"[^"]*"/, '$1"Exemplary"'))}
        >
          Forge a score of 1000
        </button>
        <button type="button" className={btnSmall} onClick={() => setText(cert.payload)} disabled={!changed}>
          Restore the original
        </button>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
        aria-label="Editable copy of the signed payload"
        className="mt-3 block h-64 w-full resize-y rounded-md border border-rule bg-paper/60 p-3 font-mono text-[12.5px] leading-relaxed text-ink focus:border-ink focus:outline-none"
      />
      <p
        role="status"
        className={`mt-3 flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold ${
          result === 'valid' ? 'bg-verified-wash text-verified' : result === 'invalid' ? 'bg-seal-wash text-seal-deep' : 'bg-paper-deep text-muted'
        }`}
      >
        <StatusIcon status={result === 'valid' ? 'pass' : result === 'invalid' ? 'fail' : 'pending'} />
        {result === 'checking'
          ? 'Checking the signature\u2026'
          : result === 'valid'
            ? changed
              ? 'Still valid: that edit did not change the signed bytes.'
              : 'Unmodified payload: the signature is valid.'
            : 'Modified payload: the signature no longer matches.'}
      </p>
    </div>
  );
}

export function VerificationPanel({
  cert,
  payload,
  checks,
  overall,
  publishedKey,
  checkedAt,
  onRecheck,
}: {
  cert: CertificateRecord;
  payload: CertPayload;
  checks: CheckResult[];
  overall: Overall;
  publishedKey: PublicKeyInfo | null;
  checkedAt: Date | null;
  onRecheck: () => void;
}) {
  const origin = siteOrigin();
  const passed = checks.filter((c) => c.status === 'pass').length;
  const keyForTests = publishedKey?.public_key ?? cert.public_key;
  const script = `// Save as verify.mjs and run:  node verify.mjs   (Node 18 or newer)
import { createPublicKey, verify } from 'node:crypto';

const site = '${origin}';
const cert = await (await fetch(site + '/api/certificates?id=${cert.id}')).json();
const key = await (await fetch(site + '/api/public-key')).json();

const ok = verify(
  null, // Ed25519 takes no separate digest
  Buffer.from(cert.payload, 'utf8'),
  createPublicKey(key.spki_pem),
  Buffer.from(cert.signature, 'base64url'),
);
console.log(ok ? 'VALID' : 'INVALID', key.key_id);`;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-sm text-muted" aria-live="polite">
            {overall === 'pending'
              ? 'Running four checks in your browser\u2026'
              : `${passed} of ${checks.length} checks passed on your device${checkedAt ? ` at ${checkedAt.toLocaleTimeString()}` : ''}.`}
          </p>
          <button type="button" className={btnSmall} onClick={onRecheck} disabled={overall === 'pending'}>
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Run the checks again
          </button>
        </div>
        <ol className="mt-4 divide-y divide-rule-soft rounded-lg border border-rule bg-card">
          {checks.map((c) => (
            <li key={c.id} className="flex gap-3.5 p-4">
              <StatusIcon status={c.status} />
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-ink">
                  {c.label}
                  <span className="sr-only">: {STATUS_WORD[c.status]}</span>
                </p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{c.detail}</p>
              </div>
            </li>
          ))}
          <li className="flex gap-3.5 p-4">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-rule text-ink-soft">
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-ink">Ownership claim</p>
              {payload.claim.method === 'github-issue' && payload.claim.issue_url ? (
                <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">
                  Not a cryptographic check, so look for yourself:{' '}
                  <a href={payload.claim.issue_url} target="_blank" rel="noopener noreferrer" className={linkInline}>
                    the request issue on GitHub
                  </a>{' '}
                  should be authored by @{payload.subject.login}.
                </p>
              ) : (
                <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">
                  None. This is a specimen: nobody claimed it, and it is not a credential for @{payload.subject.login}.
                </p>
              )}
            </div>
          </li>
        </ol>

        <div className="mt-5 rounded-lg border border-dashed border-rule p-4 text-sm leading-relaxed text-ink-soft">
          <p className="font-semibold text-ink">What a pass means</p>
          <p className="mt-1">
            This page shows exactly what Mergemark signed on the issue date, unaltered, and the score follows from the
            listed pull requests. It does not mean GitHub or the projects involved endorse the certificate, and it says
            nothing about the quality of the code.
          </p>
        </div>
      </div>

      <div className="min-w-0 space-y-3">
        <Disclosure open title="Try to forge it" hint="Edit the payload and watch verification fail">
          <TamperTest cert={cert} publicKey={keyForTests} />
        </Disclosure>

        <Disclosure title="Signed payload, signature and key" hint="The raw material the checks run on">
          <div className="space-y-3">
            <CodeBlock label="Signed payload (UTF-8, exact bytes)" code={cert.payload} />
            <div className="rounded-lg border border-rule bg-card p-3.5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">Signature (base64url)</p>
                <CopyButton text={cert.signature} />
              </div>
              <p className="mt-2 font-mono text-[12.5px] leading-relaxed break-all text-ink">{cert.signature}</p>
            </div>
            <div className="rounded-lg border border-rule bg-card p-3.5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft">Public key (Ed25519, base64url)</p>
                <CopyButton text={keyForTests} />
              </div>
              <p className="mt-2 font-mono text-[12.5px] leading-relaxed break-all text-ink">{keyForTests}</p>
              <p className="mt-1 font-mono text-xs break-all text-muted">{payload.key_id}</p>
            </div>
          </div>
        </Disclosure>

        <Disclosure title="Verify without this page" hint="Eleven lines of Node, no dependencies">
          <CodeBlock
            label="verify.mjs"
            code={script}
            hint="It downloads the certificate and the public key, then checks the signature with Node’s built-in crypto."
          />
        </Disclosure>
      </div>
    </div>
  );
}
