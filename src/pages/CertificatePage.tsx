import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { Download, Loader2, Printer, RefreshCw, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react';
import { avatarFor } from '../../shared/scoring.js';
import { BadgePanel } from '../components/BadgePanel';
import { CopyButton, Notice, SectionHeading } from '../components/Bits';
import { CertificateDocument } from '../components/CertificateDocument';
import { PrTable } from '../components/PrTable';
import { VerificationPanel } from '../components/VerificationPanel';
import { btnGhost, btnPrimary, btnSmall, container, eyebrow, linkInline } from '../components/ui';
import { api, toApiError } from '../lib/api';
import { formatDate, plural, siteOrigin, useCountdown, usePageTitle } from '../lib/format';
import type { CertPayload, CertificateRecord, PublicKeyInfo } from '../lib/types';
import { PENDING_CHECKS, overallStatus, parsePayload, runChecks, type Check } from '../lib/verify';

type State =
  | { status: 'loading' }
  | { status: 'ready'; cert: CertificateRecord; payload: CertPayload }
  | { status: 'notfound'; message: string }
  | { status: 'ratelimited'; retryAt: number }
  | { status: 'error'; message: string };

function downloadJson(cert: CertificateRecord) {
  const blob = new Blob(
    [JSON.stringify({ payload: cert.payload, signature: cert.signature, public_key: cert.public_key, key_id: cert.key_id, prs: cert.prs }, null, 2)],
    { type: 'application/json' },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${cert.id}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function CertificatePage() {
  const { id = '' } = useParams();
  const location = useLocation();
  const justIssued = Boolean((location.state as { justIssued?: boolean } | null)?.justIssued);

  const [state, setState] = useState<State>({ status: 'loading' });
  // undefined: still loading · null: could not be fetched
  const [publishedKey, setPublishedKey] = useState<PublicKeyInfo | null | undefined>(undefined);
  const [checks, setChecks] = useState<Check[]>(PENDING_CHECKS);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [runId, setRunId] = useState(0);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    setChecks(PENDING_CHECKS);
    setPublishedKey(undefined);
    api
      .publicKey()
      .then((k) => setPublishedKey(k))
      .catch(() => setPublishedKey(null));
    try {
      const cert = await api.certificate(id);
      const payload = parsePayload(cert.payload);
      if (!payload) {
        setState({ status: 'error', message: 'This certificate’s payload couldn’t be read, so it can’t be shown or verified.' });
        return;
      }
      setState({ status: 'ready', cert, payload });
    } catch (e) {
      const err = toApiError(e);
      if (err.status === 404 || err.status === 400) setState({ status: 'notfound', message: err.message });
      else if (err.code === 'rate_limited') setState({ status: 'ratelimited', retryAt: Date.now() + (err.retryAfter ?? 60) * 1000 });
      else setState({ status: 'error', message: err.message });
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (state.status !== 'ready' || publishedKey === undefined) return;
    let alive = true;
    runChecks(state.cert, state.payload, publishedKey)
      .then((result) => {
        if (alive) {
          setChecks(result);
          setCheckedAt(new Date());
        }
      })
      .catch(() => {
        if (alive) {
          setChecks(PENDING_CHECKS.map((c) => ({ ...c, status: 'unknown' as const, detail: 'This check could not be run in your browser.' })));
        }
      });
    return () => {
      alive = false;
    };
  }, [state, publishedKey, runId]);

  const recheck = () => {
    setChecks(PENDING_CHECKS);
    setRunId((n) => n + 1);
  };

  const ready = state.status === 'ready' ? state : null;
  usePageTitle(ready ? `Certificate ${ready.cert.id} · @${ready.payload.subject.login}` : 'Certificate');
  const left = useCountdown(state.status === 'ratelimited' ? state.retryAt : null);

  if (state.status === 'loading') {
    return (
      <div className={`${container} py-10 sm:py-14`} aria-busy="true">
        <p role="status" className="flex items-center gap-2.5 text-sm font-medium text-ink-soft">
          <Loader2 className="size-4 animate-spin text-seal" aria-hidden="true" />
          Fetching the certificate…
        </p>
        <div className="skeleton mt-6 h-14" />
        <div className="skeleton mt-5 h-[34rem]" />
      </div>
    );
  }

  if (state.status !== 'ready') {
    return (
      <div className={`${container} max-w-2xl py-16`}>
        <p className={eyebrow}>Certificate</p>
        <h1 className="mt-3 font-display text-4xl font-medium tracking-tight">
          {state.status === 'notfound' ? 'No such certificate' : state.status === 'ratelimited' ? 'Not ready yet' : 'The certificate couldn’t be loaded'}
        </h1>
        <div className="mt-5">
          {state.status === 'notfound' ? (
            <p className="text-ink-soft">
              {state.message} If a badge or link sent you here, the number may have been mistyped. A certificate that
              isn&rsquo;t in the registry should not be trusted.
            </p>
          ) : state.status === 'ratelimited' ? (
            <Notice tone="caution" title="GitHub is rate-limiting our server">
              The specimen is generated from live GitHub data the first time it is opened.
              {left > 0 ? ` Try again in about ${left} ${left === 1 ? 'second' : 'seconds'}.` : ' Try again now.'}
            </Notice>
          ) : (
            <Notice tone="error">{state.message}</Notice>
          )}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          {state.status !== 'notfound' ? (
            <button type="button" className={btnPrimary} onClick={() => void load()}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Try again
            </button>
          ) : (
            <Link to="/verify" className={btnPrimary}>
              Look up a certificate
            </Link>
          )}
          <Link to="/registry" className={btnGhost}>
            Browse the registry
          </Link>
        </div>
      </div>
    );
  }

  const { cert, payload } = state;
  const overall = overallStatus(checks);
  const pageUrl = `${siteOrigin()}/c/${cert.id}`;

  const banner = {
    pending: { cls: 'border-rule bg-card text-ink-soft', Icon: Loader2, title: 'Verifying in your browser…', text: 'Checking the signature, the evidence digest and the arithmetic.' },
    pass: {
      cls: 'border-verified/30 bg-verified-wash text-verified',
      Icon: ShieldCheck,
      title: payload.specimen ? 'Signature verified. This is a specimen, not a credential.' : 'Verified in your browser',
      text: payload.specimen
        ? 'The data and signature are real, but nobody claimed this certificate. It exists to show the format.'
        : `Signed by Mergemark on ${formatDate(payload.issued_at)} and unaltered since. All four checks passed on your device.`,
    },
    fail: {
      cls: 'border-seal/40 bg-seal-wash text-seal-deep',
      Icon: ShieldAlert,
      title: 'Verification failed. Do not rely on this certificate.',
      text: 'At least one check did not pass. See the details below.',
    },
    incomplete: {
      cls: 'border-caution/30 bg-caution-wash text-caution',
      Icon: ShieldQuestion,
      title: 'Verification could not be completed',
      text: 'Some checks could not run in this browser. Reload the page, or verify with the script below.',
    },
  }[overall];

  return (
    <div className={`${container} py-8 sm:py-12`}>
      <h1 className="sr-only">
        Mergemark certificate {cert.id} for @{payload.subject.login}
      </h1>

      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs text-muted">
          <Link to="/registry" className="hover:text-seal">
            Registry
          </Link>{' '}
          / <span className="text-ink-soft">{cert.id}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={pageUrl} label="Copy link" />
          <button type="button" className={btnSmall} onClick={() => downloadJson(cert)}>
            <Download className="size-3.5" aria-hidden="true" />
            Signed JSON
          </button>
          <button type="button" className={btnSmall} onClick={() => window.print()}>
            <Printer className="size-3.5" aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      <div className="no-print mt-4 space-y-3">
        {justIssued ? (
          <Notice tone="success" title="Certificate issued">
            This page is now public at the address above. Next,{' '}
            <a href="#badge" className="font-semibold underline underline-offset-2">
              add the badge to your README
            </a>
            .
          </Notice>
        ) : null}
        {cert.newer_id ? (
          <Notice tone="info" title={`A newer certificate has been issued to @${payload.subject.login}`}>
            This one remains a valid record of {formatDate(payload.issued_at)}.{' '}
            <Link to={`/c/${cert.newer_id}`} className={linkInline}>
              View the latest
            </Link>
          </Notice>
        ) : null}

        <div role="status" aria-live="polite" className={`flex items-start gap-3.5 rounded-lg border px-4 py-3.5 sm:items-center ${banner.cls}`}>
          <banner.Icon className={`mt-0.5 size-6 shrink-0 sm:mt-0 ${overall === 'pending' ? 'animate-spin' : ''}`} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{banner.title}</p>
            <p className="text-sm opacity-90">{banner.text}</p>
          </div>
          <a href="#verification" className="hidden shrink-0 text-sm font-semibold underline underline-offset-2 sm:block">
            See the checks
          </a>
        </div>
      </div>

      <div className="mt-5">
        <CertificateDocument payload={payload} signature={cert.signature} avatarUrl={avatarFor(payload.subject.login, payload.subject.github_id)} status={overall} />
      </div>

      <section id="verification" className="no-print mt-16 scroll-mt-24">
        <SectionHeading kicker="Verification" title="Checked on your device, not ours">
          <p>
            Your browser fetched the certificate and Mergemark&rsquo;s public key, then ran these checks locally. Nothing
            here relies on the page telling you it is genuine.
          </p>
        </SectionHeading>
        <div className="mt-7">
          <VerificationPanel cert={cert} payload={payload} checks={checks} overall={overall} publishedKey={publishedKey ?? null} checkedAt={checkedAt} onRecheck={recheck} />
        </div>
      </section>

      <section id="badge" className="no-print mt-16 scroll-mt-24">
        <SectionHeading kicker="README badge" title="Put it on your profile">
          <p>Two sizes, each with ready-to-copy Markdown and HTML. Paste one into your profile README; it links back to this page.</p>
        </SectionHeading>
        <div className="mt-7">
          <BadgePanel id={cert.id} login={payload.subject.login} score={payload.score.total} tier={payload.score.tier} specimen={payload.specimen} />
        </div>
      </section>

      <section className="no-print mt-16">
        <SectionHeading kicker="Evidence" title={`The ${plural(cert.prs.length, 'pull request', 'pull requests')} this certificate covers`}>
          <p>
            This list is fixed at issuance and covered by the signature through its SHA-256 digest. Each row links to
            the pull request on GitHub.{' '}
            <Link to={`/u/${payload.subject.login}`} className={linkInline}>
              See today&rsquo;s live score
            </Link>
          </p>
        </SectionHeading>
        <div className="mt-6">
          <PrTable prs={cert.prs} exportName={`${cert.id}-pull-requests`} />
        </div>
      </section>
    </div>
  );
}
