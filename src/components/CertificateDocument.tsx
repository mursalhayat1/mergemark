import { ArrowUpRight } from 'lucide-react';
import { SCORING, parseIssueUrl } from '../../shared/scoring.js';
import { formatDate, formatDateTime, num, plural } from '../lib/format';
import type { CertPayload } from '../lib/types';
import type { Overall } from '../lib/verify';
import { Avatar } from './Bits';
import { Guilloche, Seal, SealMark } from './Seal';

function MiniBar({ label, points, max }: { label: string; points: number; max: number }) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm text-ink-soft">{label}</span>
        <span className="font-mono text-xs text-ink tabular-nums">
          {points}
          <span className="text-muted">/{max}</span>
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-rule-soft" aria-hidden="true">
        <div className="bar-fill h-full rounded-full bg-ink" style={{ width: `${Math.min(100, (points / max) * 100)}%` }} />
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-brass-deep">{label}</dt>
      <dd className="mt-1.5 text-sm leading-relaxed text-ink">{children}</dd>
    </div>
  );
}

/** The certificate itself, rendered only from the signed payload. */
export function CertificateDocument({
  payload,
  signature,
  avatarUrl,
  status,
}: {
  payload: CertPayload;
  signature: string;
  avatarUrl: string;
  /** Result of the in-browser verification; the seal is only inked once it passes. */
  status: Overall;
}) {
  const e = payload.evidence;
  const c = payload.score.components;
  const issue = payload.claim.issue_url ? parseIssueUrl(payload.claim.issue_url) : null;
  const truncated = e.total_found > e.counted;
  const failed = status === 'fail';
  const sealed = status === 'pass';
  const digits = String(payload.score.total).length;

  return (
    <article
      className={`certificate relative overflow-hidden rounded-xl border border-rule bg-card ${failed ? 'grayscale' : ''}`}
      aria-label={`Certificate ${payload.id}${failed ? ' (failed verification)' : ''}`}
    >
      {['-top-18 -left-18 sm:-top-28 sm:-left-28', '-top-18 -right-18 sm:-top-28 sm:-right-28', '-bottom-18 -left-18 sm:-bottom-28 sm:-left-28', '-right-18 -bottom-18 sm:-right-28 sm:-bottom-28'].map((corner) => (
        <Guilloche key={corner} className={`pointer-events-none absolute w-36 max-w-none text-brass/40 sm:w-56 ${corner}`} />
      ))}
      {failed ? (
        <div className="specimen-mark void-mark" aria-hidden="true">
          NOT VERIFIED
        </div>
      ) : payload.specimen ? (
        <div className="specimen-mark" aria-hidden="true">
          SPECIMEN
        </div>
      ) : null}

      <div className="relative m-2 rounded-lg border border-brass/60 px-5 py-7 sm:m-3 sm:px-10 sm:py-10 lg:px-14 lg:py-12">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <div className="flex items-center gap-2">
            <SealMark size={22} />
            <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink-soft">Mergemark registry</span>
          </div>
          <p className="font-mono text-xs text-ink-soft">
            <span className="text-muted">No. </span>
            <span className="font-medium text-ink">{payload.id}</span>
          </p>
        </header>

        <div className="mt-10 text-center sm:mt-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.26em] text-brass-deep">
            Certificate of open-source contribution
          </p>
          <p className="mt-5 font-display text-lg text-muted italic">This certifies that</p>
          <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-4">
            <Avatar src={avatarUrl} login={payload.subject.login} size={56} />
            <p className="min-w-0 font-display text-[2.1rem] leading-[1.05] font-medium tracking-tight break-all text-ink sm:text-5xl">
              @{payload.subject.login}
            </p>
          </div>
          <p className="mx-auto mt-6 max-w-2xl font-display text-[1.2rem] leading-relaxed text-balance text-ink-soft sm:text-[1.35rem]">
            has had <strong className="font-semibold text-ink">{plural(e.counted, 'pull request', 'pull requests')}</strong> merged
            into <strong className="font-semibold text-ink">{plural(e.repositories, 'repository', 'repositories')}</strong> they
            do not own, maintained by{' '}
            <strong className="font-semibold text-ink">{plural(e.owners, 'other account', 'other accounts')}</strong>.
          </p>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-balance text-muted">
            Counted from public GitHub data on {formatDate(e.fetched_at)}
            {truncated ? `: the ${num(e.counted)} most recent of ${num(e.total_found)} found` : ''}.
          </p>
        </div>

        <div className="mx-auto mt-10 grid max-w-3xl items-center gap-8 md:grid-cols-[auto_minmax(0,1fr)] md:gap-12">
          <div key={sealed ? 'sealed' : 'unsealed'} className={`relative isolate mx-auto pb-9 ${sealed ? 'stamp' : 'unsealed'}`}>
            <svg viewBox="0 0 100 80" className="absolute bottom-0 left-1/2 -z-10 h-[5.25rem] w-[6.5rem] -translate-x-1/2" aria-hidden="true">
              <path d="M24 0H50L41 76 30 62 14 72Z" className="fill-seal-deep" />
              <path d="M50 0H76L86 72 70 62 59 76Z" fill="#7a1e11" />
            </svg>
            <Seal size={164}>
              <span className={`font-display leading-none font-semibold tabular-nums ${digits > 3 ? 'text-[2.2rem]' : 'text-[2.9rem]'}`}>
                {payload.score.total}
              </span>
              <span className="mt-0.5 font-mono text-[9.5px] tracking-[0.2em] opacity-90">OF {payload.score.max}</span>
            </Seal>
          </div>
          <div className="min-w-0">
            <p className="text-center font-display text-[1.7rem] leading-tight font-medium tracking-tight text-ink md:text-left">
              {payload.score.tier} <span className="text-muted italic">contributor</span>
            </p>
            <p className="mt-1 text-center text-sm text-muted md:text-left">
              Contribution score {payload.score.total} of {payload.score.max}, in four parts:
            </p>
            <div className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <MiniBar label="Volume" points={c.volume} max={SCORING.volume.max} />
              <MiniBar label="Breadth" points={c.breadth} max={SCORING.breadth.max} />
              <MiniBar label="Consistency" points={c.consistency} max={SCORING.consistency.max} />
              <MiniBar label="Recency" points={c.recency} max={SCORING.recency.max} />
            </div>
          </div>
        </div>

        <dl className="mt-10 grid gap-6 border-t border-brass/50 pt-7 sm:grid-cols-3 sm:gap-8">
          <Fact label="Issued">
            {formatDate(payload.issued_at)}
            <span className="block text-xs text-muted">{formatDateTime(payload.issued_at)}</span>
          </Fact>
          <Fact label="Ownership claim">
            {payload.claim.method === 'github-issue' && payload.claim.issue_url ? (
              <>
                Requested by @{payload.claim.issue_author} in{' '}
                <a
                  href={payload.claim.issue_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[13px] break-all underline decoration-brass underline-offset-2 hover:text-seal"
                >
                  {issue ? `${issue.owner}/${issue.repo}#${issue.number}` : 'a GitHub issue'}
                  <ArrowUpRight className="ml-0.5 inline size-3" aria-hidden="true" />
                </a>
              </>
            ) : (
              <>
                None.
                <span className="block text-xs text-muted">Specimen, issued to show the format. Not a credential.</span>
              </>
            )}
          </Fact>
          <Fact label="Signature">
            <span className="font-mono text-[13px] break-all">Ed25519 · {signature.slice(0, 10)}…{signature.slice(-6)}</span>
            <span className="block font-mono text-xs break-all text-muted">{payload.key_id}</span>
          </Fact>
        </dl>
      </div>
    </article>
  );
}
