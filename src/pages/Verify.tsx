import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, FileUp, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Notice } from '../components/Bits';
import { btnGhost, btnPrimary, container, eyebrow, inputBase, linkInline } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, usePageTitle } from '../lib/format';
import type { CertPayload, PublicKeyInfo } from '../lib/types';
import { b64urlToBytes, hasWebCrypto, parsePayload, verifySignature } from '../lib/verify';

const ID_IN_TEXT = /MM-(?:[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}|SPECIMEN)/i;

function byteLength(value: string): number {
  try {
    return b64urlToBytes(value).length;
  } catch {
    return -1;
  }
}

type Result = { ok: true; payload: CertPayload | null } | { ok: false } | null;

export default function Verify() {
  usePageTitle('Verify a certificate');
  const navigate = useNavigate();
  const lookupId = useId();
  const payloadId = useId();
  const sigId = useId();
  const keyId = useId();

  const [lookup, setLookup] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [published, setPublished] = useState<PublicKeyInfo | null | undefined>(undefined);
  const [payloadText, setPayloadText] = useState('');
  const [signature, setSignature] = useState('');
  const [publicKey, setPublicKey] = useState('');
  const [errors, setErrors] = useState<{ payload?: string; signature?: string; key?: string }>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>(null);
  const [fromBundle, setFromBundle] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const runVerify = async (text: string, sig: string, key: string) => {
    setBusy(true);
    try {
      const ok = await verifySignature(text, sig, key);
      setResult(ok ? { ok: true, payload: parsePayload(text) } : { ok: false });
    } catch {
      setResult({ ok: false });
    } finally {
      setBusy(false);
    }
  };

  // A "Signed JSON" file from a certificate page: fill the fields and check it at once.
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError(null);
    setFileName(null);
    setResult(null);
    if (file.size > 5_000_000) {
      setFileError('That file is too large to be a certificate (the limit is 5 MB).');
      return;
    }
    let bundle: { payload?: unknown; signature?: unknown } | null = null;
    try {
      bundle = JSON.parse(await file.text());
    } catch {
      bundle = null;
    }
    if (!bundle || typeof bundle.payload !== 'string' || typeof bundle.signature !== 'string') {
      setFileError('That isn\u2019t a Mergemark Signed JSON file. It needs a \u201cpayload\u201d and a \u201csignature\u201d.');
      return;
    }
    setPayloadText(bundle.payload);
    setSignature(bundle.signature);
    setFromBundle(true);
    setErrors({});
    setFileName(file.name);
    if (hasWebCrypto() && byteLength(bundle.signature) === 64 && byteLength(publicKey) === 32) {
      await runVerify(bundle.payload.replace(/\r\n/g, '\n').trim(), bundle.signature, publicKey);
      resultRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };

  // Accepts either the bare payload or a whole "Signed JSON" download, which is unpacked into the fields.
  const onPayloadChange = (value: string) => {
    setResult(null);
    try {
      const bundle = JSON.parse(value) as { payload?: unknown; signature?: unknown };
      if (bundle && typeof bundle.payload === 'string' && typeof bundle.signature === 'string') {
        setPayloadText(bundle.payload);
        setSignature(bundle.signature);
        setFromBundle(true);
        setErrors({});
        return;
      }
    } catch {
      // Not a bundle; treat it as the payload itself.
    }
    setFromBundle(false);
    setPayloadText(value);
  };

  useEffect(() => {
    let alive = true;
    api
      .publicKey()
      .then((k) => {
        if (!alive) return;
        setPublished(k);
        setPublicKey((current) => current || k.public_key);
      })
      .catch(() => {
        if (alive) setPublished(null);
      });
    return () => {
      alive = false;
    };
  }, []);

  const onLookup = (e: FormEvent) => {
    e.preventDefault();
    const m = lookup.match(ID_IN_TEXT);
    if (!m) {
      setLookupError('Certificate numbers look like MM-XXXX-XXXX-XXXX. You can also paste the certificate’s link.');
      return;
    }
    setLookupError(null);
    navigate(`/c/${m[0].toUpperCase()}`);
  };

  const onVerify = async (e: FormEvent) => {
    e.preventDefault();
    setResult(null);
    const text = payloadText.replace(/\r\n/g, '\n').trim();
    const next: typeof errors = {};
    if (!text) next.payload = 'Paste the signed payload (the JSON document).';
    if (!signature.trim()) next.signature = 'Paste the signature.';
    else if (byteLength(signature) !== 64) next.signature = 'An Ed25519 signature is 64 bytes, base64url-encoded (86 characters).';
    if (!publicKey.trim()) next.key = 'Enter the public key to verify against.';
    else if (byteLength(publicKey) !== 32) next.key = 'An Ed25519 public key is 32 bytes, base64url-encoded (43 characters).';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    await runVerify(text, signature, publicKey);
  };

  const usingPublished = published ? publicKey.trim() === published.public_key : false;

  return (
    <div className={`${container} py-12 sm:py-16`}>
      <div className="max-w-2xl">
        <p className={eyebrow}>Verification</p>
        <h1 className="mt-3 font-display text-[2.4rem] leading-[1.05] font-medium tracking-tight text-ink sm:text-5xl">Verify a certificate</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">
          Look one up by its number to see it with its checks, or open a signed file someone sent you.
          Either way, the cryptography runs in your browser.
        </p>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start">
        <section className="rounded-xl border border-rule bg-card p-6 sm:p-7">
          <h2 className="font-display text-2xl font-medium tracking-tight text-ink">Look up by number</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">The number is printed on every certificate and badge card.</p>
          <form onSubmit={onLookup} noValidate className="mt-5">
            <label htmlFor={lookupId} className="mb-1.5 block text-sm font-semibold text-ink">
              Certificate number or link
            </label>
            <input
              id={lookupId}
              type="text"
              value={lookup}
              onChange={(e) => {
                setLookup(e.target.value);
                if (lookupError) setLookupError(null);
              }}
              placeholder="MM-XXXX-XXXX-XXXX"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={lookupError ? true : undefined}
              aria-describedby={lookupError ? `${lookupId}-error` : undefined}
              className={`${inputBase} font-mono ${lookupError ? 'border-seal' : ''}`}
            />
            {lookupError ? (
              <p id={`${lookupId}-error`} role="alert" className="mt-1.5 text-sm font-medium text-seal-deep">
                {lookupError}
              </p>
            ) : null}
            <button type="submit" className={`${btnPrimary} mt-4 w-full sm:w-auto`}>
              Open certificate
              <ArrowRight className="size-4" aria-hidden="true" />
            </button>
          </form>
          <p className="mt-6 border-t border-dashed border-rule pt-4 text-sm text-muted">
            Nothing to hand?{' '}
            <Link to="/c/specimen" className={linkInline}>
              Open the specimen
            </Link>{' '}
            or{' '}
            <Link to="/registry" className={linkInline}>
              browse the registry
            </Link>
            .
          </p>
        </section>

        <section className="rounded-xl border border-rule bg-card p-6 sm:p-7">
          <h2 className="font-display text-2xl font-medium tracking-tight text-ink">Check a file or payload</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            For a certificate someone sent you as a file. Any certificate page offers one under &ldquo;Signed JSON&rdquo;.
          </p>

          {!hasWebCrypto() ? (
            <div className="mt-4">
              <Notice tone="caution">This browser context has no WebCrypto, which needs HTTPS. Signatures can&rsquo;t be checked here.</Notice>
            </div>
          ) : null}

          <div className="mt-5 rounded-lg border border-dashed border-rule bg-paper/50 p-4">
            <p className="text-[15px] font-semibold text-ink">Quickest: open the file</p>
            <p className="mt-0.5 text-sm leading-relaxed text-muted">
              Choose a Signed JSON file and it is checked against Mergemark&rsquo;s published key straight away. The file
              stays on your device.
            </p>
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} className="hidden" aria-label="Signed JSON file" />
            <button type="button" className={`${btnGhost} mt-3`} onClick={() => fileRef.current?.click()} disabled={busy || !hasWebCrypto()}>
              <FileUp className="size-4" aria-hidden="true" />
              Choose Signed JSON file
            </button>
            <div aria-live="polite">
              {fileError ? (
                <p role="alert" className="mt-2.5 text-sm font-medium text-seal-deep">
                  {fileError}
                </p>
              ) : fileName ? (
                <p className="mt-2.5 font-mono text-xs break-all text-muted">Loaded {fileName}</p>
              ) : null}
            </div>
          </div>

          <form onSubmit={onVerify} noValidate className="mt-5 space-y-5">
            <div>
              <label htmlFor={payloadId} className="mb-1.5 block text-sm font-semibold text-ink">
                Signed payload
              </label>
              <textarea
                id={payloadId}
                value={payloadText}
                onChange={(e) => onPayloadChange(e.target.value)}
                rows={9}
                spellCheck={false}
                placeholder={'{\n  "v": 1,\n  "type": "mergemark.certificate",\n  …\n}'}
                aria-invalid={errors.payload ? true : undefined}
                aria-describedby={errors.payload ? `${payloadId}-error` : `${payloadId}-hint`}
                className={`${inputBase} resize-y font-mono text-[12.5px] leading-relaxed ${errors.payload ? 'border-seal' : ''}`}
              />
              {errors.payload ? (
                <p id={`${payloadId}-error`} role="alert" className="mt-1.5 text-sm font-medium text-seal-deep">
                  {errors.payload}
                </p>
              ) : (
                <p id={`${payloadId}-hint`} className="mt-1.5 text-sm text-muted">
                  {fromBundle
                    ? 'Signed JSON file recognised: the payload and signature were filled in from it.'
                    : 'Paste the payload exactly as issued (spacing is part of what was signed), or paste a whole Signed JSON file.'}
                </p>
              )}
            </div>

            <div>
              <label htmlFor={sigId} className="mb-1.5 block text-sm font-semibold text-ink">
                Signature
              </label>
              <input
                id={sigId}
                type="text"
                value={signature}
                onChange={(e) => {
                  setSignature(e.target.value);
                  setResult(null);
                }}
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="base64url, 86 characters"
                aria-invalid={errors.signature ? true : undefined}
                aria-describedby={errors.signature ? `${sigId}-error` : undefined}
                className={`${inputBase} font-mono text-[12.5px] ${errors.signature ? 'border-seal' : ''}`}
              />
              {errors.signature ? (
                <p id={`${sigId}-error`} role="alert" className="mt-1.5 text-sm font-medium text-seal-deep">
                  {errors.signature}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor={keyId} className="mb-1.5 block text-sm font-semibold text-ink">
                Public key
              </label>
              <input
                id={keyId}
                type="text"
                value={publicKey}
                onChange={(e) => {
                  setPublicKey(e.target.value);
                  setResult(null);
                }}
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                placeholder={published === undefined ? 'Loading the published key…' : 'base64url, 43 characters'}
                aria-invalid={errors.key ? true : undefined}
                aria-describedby={errors.key ? `${keyId}-error` : `${keyId}-hint`}
                className={`${inputBase} font-mono text-[12.5px] ${errors.key ? 'border-seal' : ''}`}
              />
              {errors.key ? (
                <p id={`${keyId}-error`} role="alert" className="mt-1.5 text-sm font-medium text-seal-deep">
                  {errors.key}
                </p>
              ) : (
                <p id={`${keyId}-hint`} className="mt-1.5 text-sm text-muted [overflow-wrap:anywhere]">
                  {published === undefined
                    ? 'Fetching Mergemark’s published key…'
                    : published === null
                      ? 'The published key couldn’t be fetched. Paste it from /api/public-key.'
                      : usingPublished
                        ? `Mergemark’s published key, ${published.key_id}.`
                        : 'This is not the key Mergemark publishes. A pass would only prove the payload matches that other key.'}
                </p>
              )}
            </div>

            <button type="submit" className={btnPrimary} disabled={busy || !hasWebCrypto()}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Verify signature
            </button>
          </form>

          <div ref={resultRef} aria-live="polite" className="mt-5 scroll-mt-24">
            {result?.ok ? (
              <div className="flex gap-3.5 rounded-lg border border-verified/30 bg-verified-wash px-4 py-3.5 text-verified">
                <ShieldCheck className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-semibold">{usingPublished ? 'Valid: signed by Mergemark, unaltered.' : 'Valid for the key you entered.'}</p>
                  {result.payload ? (
                    <p className="mt-0.5 text-sm [overflow-wrap:anywhere]">
                      Certificate {result.payload.id} for @{result.payload.subject.login}: {result.payload.score.total} of{' '}
                      {result.payload.score.max}, issued {formatDate(result.payload.issued_at)}
                      {result.payload.specimen ? ' (specimen, not a credential)' : ''}.{' '}
                      <Link to={`/c/${result.payload.id}`} className="font-semibold underline underline-offset-2">
                        Open it in the registry
                      </Link>
                    </p>
                  ) : (
                    <p className="mt-0.5 text-sm">The signature matches, though the text isn&rsquo;t a Mergemark certificate payload.</p>
                  )}
                </div>
              </div>
            ) : result ? (
              <div className="flex gap-3.5 rounded-lg border border-seal/40 bg-seal-wash px-4 py-3.5 text-seal-deep">
                <ShieldAlert className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-semibold">Invalid: the signature does not match this payload.</p>
                  <p className="mt-0.5 text-sm">
                    Either the text was changed after signing (a stray space is enough) or it was signed with a different
                    key. Copy the payload again from its source and retry.
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
