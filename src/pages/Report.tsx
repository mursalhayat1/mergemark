import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDown, ArrowUpRight, Loader2, RefreshCw } from 'lucide-react';
import { MAX_COUNTED, buildSearchQuery, parseLoginInput } from '../../shared/scoring.js';
import { Avatar, Notice, SectionHeading } from '../components/Bits';
import { ClaimPanel } from '../components/ClaimPanel';
import { PrTable } from '../components/PrTable';
import { ActivityStrip, ScoreBreakdown, TopRepos } from '../components/ScoreBreakdown';
import { ScoreDial, TierLadder } from '../components/ScoreDial';
import { UsernameForm } from '../components/UsernameForm';
import { btnGhost, btnPrimary, btnSeal, btnSmall, container, eyebrow, linkInline } from '../components/ui';
import { api, toApiError } from '../lib/api';
import { fetchScoreInBrowser } from '../lib/github';
import { formatDateTime, formatShortDate, num, plural, useCountdown, usePageTitle } from '../lib/format';
import type { CertificateSummary, ScoreResponse } from '../lib/types';

type State =
  | { status: 'loading' }
  | { status: 'ready'; data: ScoreResponse }
  | { status: 'notfound' }
  | { status: 'ratelimited'; retryAt: number }
  | { status: 'error'; message: string };

function LoadingView({ login }: { login: string }) {
  return (
    <div className={`${container} py-10 sm:py-14`} aria-busy="true">
      <p role="status" className="flex items-center gap-2.5 text-sm font-medium text-ink-soft">
        <Loader2 className="size-4 animate-spin text-seal" aria-hidden="true" />
        Asking GitHub for pull requests by @{login} that were merged elsewhere…
      </p>
      <div className="mt-8 flex items-center gap-4">
        <div className="skeleton size-16 !rounded-full" />
        <div className="space-y-2.5">
          <div className="skeleton h-8 w-52" />
          <div className="skeleton h-4 w-36" />
        </div>
      </div>
      <div className="mt-10 grid gap-6 lg:grid-cols-[21rem_minmax(0,1fr)]">
        <div className="skeleton h-[26rem]" />
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-48" />
          ))}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-right font-mono text-[13px] text-ink tabular-nums">{value}</dd>
    </div>
  );
}

export default function Report() {
  const { username = '' } = useParams();
  const parsed = useMemo(() => parseLoginInput(username), [username]);
  const login = parsed.login;
  const [state, setState] = useState<State>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const [existing, setExisting] = useState<CertificateSummary[]>([]);
  const requestId = useRef(0);

  usePageTitle(login ? `@${login} · contribution score` : 'Score');

  const load = useCallback(
    async (refresh: boolean) => {
      if (!login) return;
      const mine = ++requestId.current;
      const apply = (next: State) => {
        if (requestId.current === mine) setState(next);
      };
      if (refresh) setRefreshing(true);
      else setState({ status: 'loading' });
      try {
        const data = await api.score(login, refresh);
        apply({ status: 'ready', data });
      } catch (e) {
        const err = toApiError(e);
        if (err.code === 'user_not_found') {
          apply({ status: 'notfound' });
        } else {
          // Our server couldn't answer (usually GitHub rate-limiting it), so ask GitHub from this browser instead.
          try {
            const data = await fetchScoreInBrowser(login);
            apply({ status: 'ready', data });
          } catch (e2) {
            const err2 = toApiError(e2);
            if (err2.code === 'user_not_found') apply({ status: 'notfound' });
            else if (err2.code === 'rate_limited' || err.code === 'rate_limited') {
              const wait = Math.min(Math.max(err.retryAfter ?? 60, err2.retryAfter ?? 0), 900);
              apply({ status: 'ratelimited', retryAt: Date.now() + wait * 1000 });
            } else apply({ status: 'error', message: err.code === 'network' ? err.message : err2.message });
          }
        }
      } finally {
        if (requestId.current === mine) setRefreshing(false);
      }
    },
    [login],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    if (!login) return;
    let alive = true;
    setExisting([]);
    api
      .certificatesFor(login)
      .then((r) => {
        if (alive) setExisting(r.certificates);
      })
      .catch(() => {
        // Optional context only.
      });
    return () => {
      alive = false;
    };
  }, [login]);

  const retryAt = state.status === 'ratelimited' ? state.retryAt : null;
  const left = useCountdown(retryAt);

  if (!login) {
    return (
      <div className={`${container} max-w-2xl py-16`}>
        <p className={eyebrow}>Score report</p>
        <h1 className="mt-3 font-display text-4xl font-medium tracking-tight">That isn&rsquo;t a GitHub username</h1>
        <p className="mt-3 text-ink-soft">{parsed.error} Try again:</p>
        <div className="mt-6">
          <UsernameForm />
        </div>
      </div>
    );
  }

  if (state.status === 'loading') return <LoadingView login={login} />;

  if (state.status === 'notfound') {
    return (
      <div className={`${container} max-w-2xl py-16`}>
        <p className={eyebrow}>Score report</p>
        <h1 className="mt-3 font-display text-4xl font-medium tracking-tight [overflow-wrap:anywhere]">GitHub has no user called &ldquo;{login}&rdquo;</h1>
        <p className="mt-3 text-ink-soft">
          Check the spelling. Organisation names and app accounts (the ones ending in [bot]) can&rsquo;t be scored, only
          user accounts.
        </p>
        <div className="mt-6">
          <UsernameForm initial={login} />
        </div>
      </div>
    );
  }

  if (state.status === 'ratelimited' || state.status === 'error') {
    return (
      <div className={`${container} max-w-2xl py-16`}>
        <p className={eyebrow}>Score report · @{login}</p>
        <h1 className="mt-3 font-display text-4xl font-medium tracking-tight">
          {state.status === 'ratelimited' ? 'GitHub asked us to slow down' : 'The score couldn’t be loaded'}
        </h1>
        <div className="mt-5">
          {state.status === 'ratelimited' ? (
            <Notice tone="caution" title="Rate limit reached">
              GitHub limits unauthenticated searches, and both our server and your browser have used their allowance.
              {left > 0 ? ` It resets in about ${left} ${left === 1 ? 'second' : 'seconds'}.` : ' It should have reset by now.'}
            </Notice>
          ) : (
            <Notice tone="error">{state.message}</Notice>
          )}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className={btnPrimary} onClick={() => void load(false)}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Try again
          </button>
          <Link to="/" className={btnGhost}>
            Back to start
          </Link>
        </div>
      </div>
    );
  }

  const { data } = state;
  const { score } = data;
  const hasPrs = data.counted > 0;

  return (
    <div className={`${container} py-10 sm:py-14`}>
      {/* Identity */}
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar src={data.avatar_url} login={data.login} size={64} />
          <div className="min-w-0">
            <p className={eyebrow}>Score report</p>
            <h1 className="mt-1 font-display text-[2.1rem] leading-tight font-medium tracking-tight break-all text-ink sm:text-[2.6rem]">
              @{data.login}
            </h1>
            <a
              href={`https://github.com/${data.login}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[13px] text-muted hover:text-seal"
            >
              github.com/{data.login}
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          <span>
            Read from GitHub {formatDateTime(data.fetched_at)}
            {data.cached && !data.stale ? ' (cached)' : ''}
          </span>
          <button type="button" className={btnSmall} onClick={() => void load(true)} disabled={refreshing}>
            <RefreshCw className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </header>

      <div className="mt-6 space-y-3">
        {data.source === 'browser' ? (
          <Notice tone="caution" title="Computed in your browser">
            Our server couldn&rsquo;t get this from GitHub just now (usually a rate limit), so your browser fetched the
            data from GitHub directly and applied the same rules. A certificate is always computed again on our server
            before it is signed.
          </Notice>
        ) : null}
        {data.stale ? (
          <Notice tone="caution" title="Showing an earlier snapshot">
            GitHub is rate-limiting our server, so this is the data we read on {formatDateTime(data.fetched_at)}. Try
            Refresh again in a minute.
          </Notice>
        ) : null}
      </div>

      {/* Score + breakdown */}
      <section className="mt-8 grid gap-6 lg:grid-cols-[21rem_minmax(0,1fr)]" aria-label="Score">
        <div className="flex flex-col rounded-xl border border-rule bg-card p-6 sm:p-7">
          <ScoreDial score={score.total} tier={score.tier} max={score.max} />
          <div className="mt-5 text-center">
            <p className="font-display text-[1.7rem] leading-tight font-medium tracking-tight text-ink">
              {hasPrs ? (
                <>
                  {score.tier} <span className="text-muted italic">contributor</span>
                </>
              ) : (
                'Nothing to score yet'
              )}
            </p>
            <p className="mt-1 text-sm text-muted">
              {hasPrs
                ? `${plural(score.stats.counted, 'merged pull request', 'merged pull requests')} in ${plural(score.stats.repos, 'repository', 'repositories')} not their own`
                : 'No merged pull requests in repositories this account doesn’t own'}
            </p>
          </div>
          {hasPrs ? (
            <div className="mt-6">
              <TierLadder score={score.total} />
            </div>
          ) : null}
          {hasPrs ? (
            <a href="#certificate" className={`${btnSeal} mt-7 w-full`}>
              Request a certificate
              <ArrowDown className="size-4" aria-hidden="true" />
            </a>
          ) : null}
          {hasPrs ? (
            <div className="mt-6 lg:mt-auto lg:pt-6">
              <dl className="divide-y divide-dashed divide-rule border-t border-rule-soft pt-3.5">
                <Stat label="Found on GitHub" value={num(score.stats.totalFound)} />
                <Stat label="Counted" value={score.stats.truncated ? `${num(score.stats.counted)} most recent` : `all ${num(score.stats.counted)}`} />
                <Stat label="Earliest counted merge" value={score.stats.firstMergedAt ? formatShortDate(score.stats.firstMergedAt) : '—'} />
                <Stat label="Latest merge" value={score.stats.lastMergedAt ? formatShortDate(score.stats.lastMergedAt) : '—'} />
              </dl>
            </div>
          ) : null}
        </div>

        <div className="min-w-0">
          {hasPrs ? (
            <ScoreBreakdown score={score} />
          ) : (
            <div className="flex h-full flex-col justify-center rounded-xl border border-dashed border-rule p-6 sm:p-10">
              <h2 className="font-display text-2xl font-medium tracking-tight text-ink">Why the score is zero</h2>
              <ul className="mt-4 list-disc space-y-2.5 pl-5 text-[15px] leading-relaxed text-ink-soft">
                <li>GitHub&rsquo;s public search returned no merged pull requests by @{data.login} outside their own repositories.</li>
                <li>Pull requests to repositories under your own account don&rsquo;t count, however many there are.</li>
                <li>Work in private repositories is invisible to public search.</li>
                <li>A brand-new merge can take a few minutes to appear in search. Press Refresh later.</li>
              </ul>
              <p className="mt-5 text-sm text-muted">
                Query used: <span className="font-mono text-[13px] text-ink-soft">{buildSearchQuery(data.login)}</span>
              </p>
            </div>
          )}
        </div>
      </section>

      {hasPrs ? (
        <>
          <section className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-rule bg-card p-6">
              <h2 className="font-display text-xl font-medium tracking-tight text-ink">Merges per month</h2>
              <p className="mt-1 text-sm text-muted">The last 24 months, the window used for consistency.</p>
              <div className="mt-5">
                <ActivityStrip months={score.months} />
              </div>
            </div>
            <div className="rounded-xl border border-rule bg-card p-6">
              <h2 className="font-display text-xl font-medium tracking-tight text-ink">Where the merges landed</h2>
              <p className="mt-1 text-sm text-muted">Repositories by number of counted pull requests.</p>
              <div className="mt-5">
                <TopRepos repos={score.topRepos} total={score.stats.counted} />
              </div>
            </div>
          </section>

          <section className="mt-16" aria-labelledby="counted-heading">
            <div className="max-w-2xl">
              <p className={eyebrow}>Evidence</p>
              <h2 id="counted-heading" className="mt-2 font-display text-[1.7rem] leading-tight font-medium tracking-tight text-ink sm:text-[2rem]">
                The {plural(score.stats.counted, 'pull request', 'pull requests')} behind the score
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                Every one was authored by @{data.login}, merged, and lives in a repository owned by someone else.
                {score.stats.truncated
                  ? ` GitHub lists ${num(score.stats.totalFound)}; the ${MAX_COUNTED} most recently opened are counted.`
                  : ''}{' '}
                Each row links to the pull request on GitHub.
              </p>
            </div>
            <div className="mt-6">
              <PrTable prs={data.prs} exportName={`mergemark-${data.login}-pull-requests`} />
            </div>
          </section>

          <section id="certificate" className="mt-16 scroll-mt-24" aria-labelledby="claim-heading">
            <div className="max-w-2xl">
              <p className={eyebrow}>Certificate</p>
              <h2 id="claim-heading" className="mt-2 font-display text-[1.7rem] leading-tight font-medium tracking-tight text-ink sm:text-[2rem]">
                Request the certificate
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">
                If this is your account and the report looks right, three steps turn it into a signed certificate with a
                public page and a README badge. It takes about a minute.{' '}
                <Link to="/method#issuing" className={linkInline}>
                  Why an issue?
                </Link>
              </p>
            </div>
            <div className="mt-6">
              <ClaimPanel login={data.login} existing={existing} />
            </div>
          </section>
        </>
      ) : (
        <section className="mt-14 max-w-xl">
          <SectionHeading title="Check another account" />
          <div className="mt-5">
            <UsernameForm compact />
          </div>
        </section>
      )}
    </div>
  );
}
