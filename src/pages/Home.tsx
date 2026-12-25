import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, X } from 'lucide-react';
import { MAX_COUNTED, SPECIMEN_LOGIN } from '../../shared/scoring.js';
import { Avatar, SectionHeading } from '../components/Bits';
import { Guilloche } from '../components/Seal';
import { UsernameForm } from '../components/UsernameForm';
import { btnGhost, btnPrimary, container, eyebrow, linkInline } from '../components/ui';
import { api } from '../lib/api';
import { formatShortDate, usePageTitle } from '../lib/format';
import type { CertificateSummary } from '../lib/types';

function SpecimenPlate() {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative mx-auto w-full max-w-[31rem]">
      <Guilloche className="pointer-events-none absolute -top-6 -right-24 w-[32rem] max-w-none text-brass/35 lg:-top-24" />
      <div className="certificate relative -rotate-1 rounded-xl border border-rule bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={eyebrow}>Specimen · README badge</p>
          <span className="rounded-full border border-seal/30 bg-seal-wash px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-[0.14em] text-seal-deep">
            REAL DATA, REAL SIGNATURE
          </span>
        </div>
        {failed ? (
          <p className="mt-4 rounded-md bg-paper-deep px-4 py-6 text-center text-sm text-muted">
            The specimen badge couldn&rsquo;t be loaded just now.
          </p>
        ) : (
          <>
            <img
              src="/api/badge?id=specimen&style=card"
              width={460}
              height={140}
              alt={`Specimen badge card: the score and tier certified for GitHub’s ${SPECIMEN_LOGIN} account`}
              onError={() => setFailed(true)}
              className="mt-4 h-auto w-full"
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <img src="/api/badge?id=specimen&style=small" height={24} alt="The same certificate as a small badge" className="h-6 w-auto" />
              <span className="text-xs text-muted">or the small version</span>
            </div>
          </>
        )}
        <p className="mt-4 border-t border-dashed border-rule pt-3.5 text-sm leading-relaxed text-muted">
          Computed from the public record of <span className="font-mono text-[13px] text-ink-soft">{SPECIMEN_LOGIN}</span>, GitHub&rsquo;s
          own bot account.{' '}
          <Link to="/c/specimen" className={linkInline}>
            Inspect the certificate
          </Link>
        </p>
      </div>
    </div>
  );
}

const STEPS = [
  {
    n: '01',
    title: 'See the score',
    body: 'Enter a username. We ask GitHub’s public search for pull requests that account authored, that were merged, in repositories it doesn’t own. You get a score out of 1,000 with every input and every counted pull request on the page.',
  },
  {
    n: '02',
    title: 'Request it with an issue',
    body: 'Happy with it? Open a pre-filled GitHub issue from the account. Only its owner can do that, so the issue is the proof that the certificate was requested by the person it names. No sign-in, no token.',
  },
  {
    n: '03',
    title: 'Share the certificate',
    body: 'The certificate gets a public page. Every visitor’s browser re-checks its Ed25519 signature, and you get Markdown and HTML for a badge card and a small badge.',
  },
];

const COUNTED = [
  'Pull requests you authored that were merged',
  'In public repositories owned by another user or organisation',
  `The ${MAX_COUNTED} most recent, when there are more`,
];

const NOT_COUNTED = [
  'Pull requests to repositories under your own account',
  'Open pull requests, or ones closed without merging',
  'Commits, issues, reviews, stars or followers',
  'Anything in private repositories',
];

export default function Home() {
  usePageTitle('');
  const [recent, setRecent] = useState<CertificateSummary[]>([]);

  useEffect(() => {
    let alive = true;
    api
      .registry('', 6)
      .then((r) => {
        if (alive) setRecent(r.certificates);
      })
      .catch(() => {
        // The strip is supplementary; the registry page reports errors properly.
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <>
      <section className="relative overflow-hidden">
        <div className={`${container} grid items-center gap-14 pt-12 pb-16 sm:pt-16 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-12 lg:pt-24 lg:pb-24`}>
          <div className="min-w-0">
            <p className={`${eyebrow} rise`}>Registry of open-source contribution</p>
            <h1
              className="rise mt-5 font-display text-[2.7rem] leading-[1.03] font-medium tracking-[-0.02em] text-ink sm:text-6xl lg:text-[4.1rem]"
              style={{ '--d': '70ms' } as React.CSSProperties}
            >
              Proof of the pull requests you got merged into <em className="text-seal">other people&rsquo;s</em> code.
            </h1>
            <p className="rise mt-6 max-w-xl text-lg leading-relaxed text-ink-soft" style={{ '--d': '140ms' } as React.CSSProperties}>
              Mergemark scores a GitHub account on one thing: merged pull requests in repositories it doesn&rsquo;t own.
              Review the score, then claim a signed certificate and a badge for your profile README.
            </p>
            <div id="start" className="rise mt-8 max-w-xl scroll-mt-28" style={{ '--d': '210ms' } as React.CSSProperties}>
              <UsernameForm />
              <p className="mt-3 text-sm text-muted">
                Reads public GitHub data only. Nothing to install or sign in to.{' '}
                <Link to={`/u/${SPECIMEN_LOGIN}`} className={linkInline}>
                  See a sample report
                </Link>
              </p>
            </div>
          </div>
          <div className="rise min-w-0" style={{ '--d': '280ms' } as React.CSSProperties}>
            <SpecimenPlate />
          </div>
        </div>
      </section>

      <section className="border-y border-rule bg-card/60">
        <div className={`${container} py-16 sm:py-20`}>
          <SectionHeading kicker="How it works" title="Three steps, and you only type a username" />
          <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-10">
            {STEPS.map((s) => (
              <li key={s.n} className="border-t-2 border-ink pt-5">
                <p className="font-mono text-sm text-seal">{s.n}</p>
                <h3 className="mt-2 font-display text-2xl font-medium tracking-tight text-ink">{s.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className={`${container} py-16 sm:py-20`}>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
          <div>
            <SectionHeading kicker="What is measured" title="Work that someone else chose to merge">
              <p>
                A merged pull request in a repository you don&rsquo;t control means a maintainer reviewed your change and
                accepted it. That is the only signal Mergemark uses. The score has four parts (volume, breadth,
                consistency and recency), each shown with its inputs and arithmetic.
              </p>
            </SectionHeading>
            <Link to="/method" className={`${btnGhost} mt-6`}>
              Read the scoring method
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="rounded-lg border border-rule bg-card p-6">
              <h3 className="font-display text-xl font-medium text-ink">Counted</h3>
              <ul className="mt-4 space-y-3">
                {COUNTED.map((t) => (
                  <li key={t} className="flex gap-3 text-[15px] leading-snug text-ink-soft">
                    <Check className="mt-0.5 size-4 shrink-0 text-verified" strokeWidth={2.5} aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-rule bg-card p-6">
              <h3 className="font-display text-xl font-medium text-ink">Not counted</h3>
              <ul className="mt-4 space-y-3">
                {NOT_COUNTED.map((t) => (
                  <li key={t} className="flex gap-3 text-[15px] leading-snug text-ink-soft">
                    <X className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={2.5} aria-hidden="true" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-sm leading-relaxed text-muted sm:col-span-2">
              The score describes merged pull-request activity. It is not a judgement of code quality, and neither GitHub
              nor the projects involved endorse it.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-rule bg-ink text-paper">
        <div className={`${container} grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-2 lg:gap-16`}>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-brass">Verification</p>
            <h2 className="mt-3 font-display text-[1.9rem] leading-tight font-medium tracking-tight sm:text-[2.4rem]">
              Nobody has to take the badge&rsquo;s word for it.
            </h2>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-paper/80">
              Each certificate is a small JSON document signed with Ed25519. Open its page and your own browser checks
              the signature, re-hashes the list of pull requests and recomputes the score. Change one character and it
              fails; the page lets you try.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/c/specimen" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-paper px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-white">
                Open the specimen certificate
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link to="/verify" className="inline-flex min-h-11 items-center justify-center rounded-md border border-paper/30 px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:border-paper">
                Verify a certificate
              </Link>
            </div>
          </div>
          <ul className="divide-y divide-paper/15 rounded-lg border border-paper/15">
            {[
              ['Signature', 'Ed25519 over the exact payload bytes'],
              ['Signing key', 'Matches the key the site publishes'],
              ['Evidence digest', 'SHA-256 of the listed pull requests'],
              ['Score arithmetic', 'Recomputed from that list in your browser'],
            ].map(([name, what]) => (
              <li key={name} className="flex items-center gap-4 px-5 py-4">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-paper text-ink">
                  <Check className="size-4" strokeWidth={3} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold">{name}</p>
                  <p className="text-sm text-paper/70">{what}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {recent.length > 0 ? (
        <section className={`${container} pt-16 sm:pt-20`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading kicker="Registry" title="Recently issued" />
            <Link to="/registry" className={linkInline}>
              Browse the registry
            </Link>
          </div>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((c) => (
              <li key={c.id}>
                <Link to={`/c/${c.id}`} className="flex items-center gap-4 rounded-lg border border-rule bg-card p-4 transition-colors hover:border-ink">
                  <Avatar src={c.avatar_url} login={c.login} size={44} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">@{c.login}</p>
                    <p className="truncate text-sm text-muted">
                      {c.tier} · {formatShortDate(c.issued_at)}
                    </p>
                  </div>
                  <p className="font-display text-2xl font-medium text-ink tabular-nums">{c.score}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={`${container} pt-16 sm:pt-24`}>
        <div className="relative overflow-hidden rounded-xl border border-rule bg-card px-6 py-10 sm:px-12 sm:py-14">
          <Guilloche className="pointer-events-none absolute -right-24 -bottom-40 w-[26rem] max-w-none text-brass/35" />
          <div className="relative max-w-xl">
            <h2 className="font-display text-[1.9rem] leading-tight font-medium tracking-tight text-ink sm:text-[2.3rem]">
              Start with a username.
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
              Looking at a score commits you to nothing. A certificate is only issued if the account&rsquo;s owner asks for one.
            </p>
            <a href="#start" className={`${btnPrimary} mt-6`}>
              Compute a score
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
