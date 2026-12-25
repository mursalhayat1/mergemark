import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Loader2 } from 'lucide-react';
import { CLAIM_TITLE, parseIssueUrl } from '../../shared/scoring.js';
import { api, toApiError } from '../lib/api';
import { fetchIssueRepos } from '../lib/github';
import { formatDate, siteOrigin, useCountdown } from '../lib/format';
import type { CertificateSummary } from '../lib/types';
import { Notice } from './Bits';
import { btnGhost, btnPrimary, btnSeal, inputBase, linkInline } from './ui';

const REPO_RE = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;
const MAX_AUTO_RETRIES = 3;

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-4">
      <span className="flex size-9 items-center justify-center rounded-full border border-ink font-mono text-sm font-medium text-ink" aria-hidden="true">
        {n}
      </span>
      <div className="min-w-0 pb-8">
        <h3 className="pt-1 font-display text-xl font-medium tracking-tight text-ink">{title}</h3>
        <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-ink-soft">{children}</div>
      </div>
    </li>
  );
}

/** Step-by-step certificate request: open an issue as the account, paste its URL. */
export function ClaimPanel({ login, existing }: { login: string; existing: CertificateSummary[] }) {
  const navigate = useNavigate();
  const urlId = useId();
  const repoId = useId();

  const [repos, setRepos] = useState<string[] | null>(null);
  const [repo, setRepo] = useState('');
  const [manual, setManual] = useState(false);
  const [manualRepo, setManualRepo] = useState('');

  const [issueUrl, setIssueUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [phase, setPhase] = useState<'idle' | 'submitting' | 'waiting'>('idle');
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const attempts = useRef(0);

  useEffect(() => {
    let alive = true;
    setRepos(null);
    fetchIssueRepos(login)
      .then((list) => {
        if (!alive) return;
        setRepos(list);
        const profile = list.find((r) => r.toLowerCase() === `${login}/${login}`.toLowerCase());
        setRepo(profile ?? list[0] ?? '');
        setManual(list.length === 0);
      })
      .catch(() => {
        if (!alive) return;
        setRepos([]);
        setManual(true);
      });
    return () => {
      alive = false;
    };
  }, [login]);

  const chosenRepo = (manual ? manualRepo : repo).trim();
  const repoValid = REPO_RE.test(chosenRepo);
  const issueBody = [
    `I am requesting a Mergemark contribution certificate for my GitHub account @${login}.`,
    '',
    'Opening this issue from my account is how Mergemark confirms that the request comes from me. It can be closed once the certificate has been issued.',
    '',
    `Score report: ${siteOrigin()}/u/${login}`,
  ].join('\n');
  const newIssueUrl = repoValid
    ? `https://github.com/${chosenRepo}/issues/new?title=${encodeURIComponent(CLAIM_TITLE)}&body=${encodeURIComponent(issueBody)}`
    : null;

  const submit = useCallback(async () => {
    const parsed = parseIssueUrl(issueUrl);
    if (!parsed) {
      setUrlError('Paste the full issue URL, like https://github.com/you/your-repo/issues/12.');
      setPhase('idle');
      return;
    }
    setUrlError(null);
    setSubmitError(null);
    setPhase('submitting');
    try {
      const { certificate, existing: already } = await api.issue(login, parsed.url);
      navigate(`/c/${certificate.id}`, { state: { justIssued: !already } });
    } catch (e) {
      const err = toApiError(e);
      if (err.code === 'rate_limited') {
        attempts.current += 1;
        if (attempts.current > MAX_AUTO_RETRIES) {
          attempts.current = 0;
          setSubmitError('GitHub is still rate-limiting our server, so the issue couldn\u2019t be checked. Nothing was issued. Wait a minute, then press the button again.');
          setPhase('idle');
        } else {
          setRetryAt(Date.now() + (err.retryAfter ?? 60) * 1000);
          setPhase('waiting');
        }
        return;
      }
      attempts.current = 0;
      if (err.field === 'issue_url') setUrlError(err.message);
      else setSubmitError(err.message);
      setPhase('idle');
    }
  }, [issueUrl, login, navigate]);

  const left = useCountdown(phase === 'waiting' ? retryAt : null);
  useEffect(() => {
    if (phase === 'waiting' && retryAt && Date.now() >= retryAt) void submit();
  }, [phase, retryAt, left, submit]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    attempts.current = 0;
    void submit();
  };

  const latest = existing[0];

  return (
    <div className="rounded-xl border border-rule bg-card p-5 sm:p-8">
      {latest ? (
        <div className="mb-7">
          <Notice tone="info" title={`@${login} already holds certificate ${latest.id}`}>
            Issued {formatDate(latest.issued_at)} with a score of {latest.score}.{' '}
            <Link to={`/c/${latest.id}`} className={linkInline}>
              View it
            </Link>
            . To record today&rsquo;s score instead, request a new one below with a new issue.
          </Notice>
        </div>
      ) : null}

      <ol>
        <Step n={1} title="Choose where to open the issue">
          <p>
            Any public repository where @{login} can open issues will do. The profile repository{' '}
            <span className="font-mono text-[13px]">{login}/{login}</span> is a natural home, since that&rsquo;s where the badge goes.
          </p>
          {repos === null ? (
            <div className="skeleton h-11 w-full max-w-md" aria-label="Loading repositories" />
          ) : (
            <div className="max-w-md">
              <label htmlFor={repoId} className="mb-1.5 block text-sm font-semibold text-ink">
                Repository
              </label>
              {manual ? (
                <input
                  id={repoId}
                  type="text"
                  value={manualRepo}
                  onChange={(e) => setManualRepo(e.target.value)}
                  placeholder={`${login}/${login}`}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={manualRepo !== '' && !repoValid ? true : undefined}
                  aria-describedby={`${repoId}-hint`}
                  className={`${inputBase} font-mono`}
                />
              ) : (
                <select id={repoId} value={repo} onChange={(e) => setRepo(e.target.value)} className={`${inputBase} font-mono`}>
                  {repos.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
              <p id={`${repoId}-hint`} className="mt-1.5 text-sm text-muted">
                {manual && manualRepo !== '' && !repoValid ? (
                  <span className="font-medium text-seal-deep">Use the form owner/repository, for example {login}/{login}.</span>
                ) : manual && repos.length === 0 ? (
                  'We couldn\u2019t list public repositories with issues enabled for this account, so type one as owner/repository.'
                ) : manual ? (
                  'Type it as owner/repository.'
                ) : (
                  'Public repositories of this account with issues enabled.'
                )}{' '}
                {repos.length > 0 ? (
                  <button type="button" className="font-medium text-ink underline decoration-brass underline-offset-2 hover:text-seal" onClick={() => setManual((v) => !v)}>
                    {manual ? 'Pick from the list instead' : 'Use a different repository'}
                  </button>
                ) : null}
              </p>
            </div>
          )}
        </Step>

        <Step n={2} title={`Open the issue as @${login}`}>
          <p>
            The button opens GitHub with the title and text filled in. Submit it while signed in as @{login}. Only that
            account can author the issue, which is what proves the request is yours.
          </p>
          {newIssueUrl ? (
            <a href={newIssueUrl} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
              Open pre-filled issue on GitHub
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
          ) : (
            <div>
              <button type="button" disabled aria-describedby={`${repoId}-needed`} className={btnPrimary}>
                Open pre-filled issue on GitHub
              </button>
              <p id={`${repoId}-needed`} className="mt-2 text-sm font-medium text-caution">
                Enter a repository in step 1 first.
              </p>
            </div>
          )}
          <p className="text-sm text-muted">
            Keep &ldquo;{CLAIM_TITLE}&rdquo; in the title. The issue can be closed afterwards, but leave it in place: the
            certificate links to it as evidence.
          </p>
        </Step>

        <li className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-4">
          <span className="flex size-9 items-center justify-center rounded-full border border-ink font-mono text-sm font-medium text-ink" aria-hidden="true">
            3
          </span>
          <div className="min-w-0">
            <h3 className="pt-1 font-display text-xl font-medium tracking-tight text-ink">Paste the issue link</h3>
            <form onSubmit={onSubmit} noValidate className="mt-3 max-w-xl">
              <label htmlFor={urlId} className="mb-1.5 block text-sm font-semibold text-ink">
                Issue URL
              </label>
              <input
                id={urlId}
                type="url"
                inputMode="url"
                value={issueUrl}
                onChange={(e) => {
                  setIssueUrl(e.target.value);
                  if (urlError) setUrlError(null);
                }}
                placeholder={`https://github.com/${repoValid ? chosenRepo : `${login}/${login}`}/issues/1`}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                disabled={phase !== 'idle'}
                aria-invalid={urlError ? true : undefined}
                aria-describedby={urlError ? `${urlId}-error` : `${urlId}-hint`}
                className={`${inputBase} font-mono text-[13.5px] ${urlError ? 'border-seal' : ''}`}
              />
              {urlError ? (
                <p id={`${urlId}-error`} role="alert" className="mt-1.5 text-sm font-medium text-seal-deep">
                  {urlError}
                </p>
              ) : (
                <p id={`${urlId}-hint`} className="mt-1.5 text-sm text-muted">
                  We check on GitHub that @{login} opened it, recompute the score on our server, then sign the certificate.
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="submit" disabled={phase !== 'idle'} className={btnSeal}>
                  {phase === 'submitting' ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                  {phase === 'submitting' ? 'Checking the issue\u2026' : 'Verify issue and issue certificate'}
                </button>
                {phase === 'waiting' ? (
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => {
                      attempts.current = 0;
                      setRetryAt(null);
                      setPhase('idle');
                    }}
                  >
                    Cancel
                  </button>
                ) : null}
              </div>

              <div aria-live="polite" className="mt-4 space-y-3">
                {phase === 'waiting' ? (
                  <Notice tone="caution" title="GitHub is rate-limiting our server">
                    Nothing is lost. Retrying automatically in {left} {left === 1 ? 'second' : 'seconds'} (attempt{' '}
                    {attempts.current} of {MAX_AUTO_RETRIES}).
                  </Notice>
                ) : null}
                {submitError ? <Notice tone="error">{submitError}</Notice> : null}
              </div>
            </form>
          </div>
        </li>
      </ol>
    </div>
  );
}
