import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Search } from 'lucide-react';
import { Avatar, Notice } from '../components/Bits';
import { btnPrimary, btnSmall, container, eyebrow, inputBase, linkInline } from '../components/ui';
import { api, toApiError } from '../lib/api';
import { formatShortDate, plural, usePageTitle } from '../lib/format';
import type { CertificateSummary } from '../lib/types';

type State =
  | { status: 'loading' }
  | { status: 'ready'; certificates: CertificateSummary[]; total: number }
  | { status: 'error'; message: string };

export default function Registry() {
  usePageTitle('Registry');
  const [query, setQuery] = useState('');
  const [applied, setApplied] = useState('');
  const [queryError, setQueryError] = useState<string | null>(null);
  const [state, setState] = useState<State>({ status: 'loading' });
  const requestId = useRef(0);

  const load = useCallback(async (q: string) => {
    const mine = ++requestId.current;
    setState({ status: 'loading' });
    try {
      const r = await api.registry(q, 100);
      if (requestId.current === mine) setState({ status: 'ready', certificates: r.certificates, total: r.total });
    } catch (e) {
      if (requestId.current === mine) setState({ status: 'error', message: toApiError(e).message });
    }
  }, []);

  // Debounced search-as-you-type, validated before it reaches the API.
  useEffect(() => {
    const q = query.trim().replace(/^@/, '');
    if (q && !/^[A-Za-z0-9-]{1,39}$/.test(q)) {
      setQueryError('Usernames contain only letters, numbers and hyphens.');
      return;
    }
    setQueryError(null);
    const t = window.setTimeout(() => setApplied(q), 250);
    return () => window.clearTimeout(t);
  }, [query]);

  useEffect(() => {
    void load(applied);
  }, [applied, load]);

  return (
    <div className={`${container} py-12 sm:py-16`}>
      <div className="max-w-2xl">
        <p className={eyebrow}>Public registry</p>
        <h1 className="mt-3 font-display text-[2.4rem] leading-[1.05] font-medium tracking-tight text-ink sm:text-5xl">Issued certificates</h1>
        <p className="mt-4 text-lg leading-relaxed text-ink-soft">
          Every certificate Mergemark has signed for an account whose owner asked for one. Each has a public page with its
          own verification.
        </p>
      </div>

      <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <label htmlFor="registry-search" className="sr-only">
            Search by GitHub username
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="registry-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by GitHub username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={queryError ? true : undefined}
              aria-describedby={queryError ? 'registry-search-error' : undefined}
              className={`${inputBase} pl-9 ${queryError ? 'border-seal' : ''}`}
            />
          </div>
          {queryError ? (
            <p id="registry-search-error" role="alert" className="mt-1.5 text-sm font-medium text-seal-deep">
              {queryError}
            </p>
          ) : null}
        </div>
        {state.status === 'ready' ? (
          <p className="pt-2.5 text-sm text-muted" aria-live="polite">
            {applied
              ? `${plural(state.total, 'certificate', 'certificates')} matching “${applied}”`
              : `${plural(state.total, 'certificate', 'certificates')} issued`}
          </p>
        ) : null}
      </div>

      <div className="mt-5">
        {state.status === 'loading' ? (
          <ul className="divide-y divide-rule-soft rounded-xl border border-rule bg-card" aria-busy="true" aria-label="Loading certificates">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="flex items-center gap-4 p-4">
                <div className="skeleton size-11 !rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-4 w-40" />
                  <div className="skeleton h-3 w-56 max-w-full" />
                </div>
                <div className="skeleton h-8 w-12" />
              </li>
            ))}
          </ul>
        ) : state.status === 'error' ? (
          <Notice
            tone="error"
            title="The registry couldn’t be loaded"
            action={
              <button type="button" className={btnSmall} onClick={() => void load(applied)}>
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Try again
              </button>
            }
          >
            {state.message}
          </Notice>
        ) : state.certificates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-rule px-6 py-14 text-center">
            {applied ? (
              <>
                <p className="font-display text-2xl font-medium text-ink">No certificate for &ldquo;{applied}&rdquo;</p>
                <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">
                  Nobody with a matching username has claimed one. If that&rsquo;s you, it takes about a minute.
                </p>
                <Link to={`/u/${applied}`} className={`${btnPrimary} mt-6`}>
                  Score @{applied}
                </Link>
              </>
            ) : (
              <>
                <p className="font-display text-2xl font-medium text-ink">No certificates have been issued yet</p>
                <p className="mx-auto mt-2 max-w-md text-[15px] text-muted">
                  Certificates appear here once an account&rsquo;s owner requests one. The first could be yours.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link to="/#start" className={btnPrimary}>
                    Compute a score
                  </Link>
                </div>
              </>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-rule-soft overflow-hidden rounded-xl border border-rule bg-card">
            {state.certificates.map((c) => (
              <li key={c.id}>
                <Link to={`/c/${c.id}`} className="flex items-center gap-4 p-4 transition-colors hover:bg-paper/70">
                  <Avatar src={c.avatar_url} login={c.login} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">@{c.login}</p>
                    <p className="truncate text-sm text-muted">
                      {c.tier} · {plural(c.counted, 'merged PR', 'merged PRs')} in {plural(c.repos, 'repository', 'repositories')}
                    </p>
                    <p className="truncate font-mono text-xs text-muted">
                      {c.id} · {formatShortDate(c.issued_at)}
                    </p>
                  </div>
                  <p className="shrink-0 text-right">
                    <span className="block font-display text-[1.7rem] leading-none font-medium text-ink tabular-nums">{c.score}</span>
                    <span className="font-mono text-[10px] tracking-[0.16em] text-muted">OF 1000</span>
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="mt-6 text-sm text-muted">
        The{' '}
        <Link to="/c/specimen" className={linkInline}>
          specimen certificate
        </Link>{' '}
        is kept out of this list because nobody claimed it.
      </p>
    </div>
  );
}
