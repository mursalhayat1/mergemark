import { Link } from 'react-router-dom';
import { CLAIM_TITLE, MAX_COUNTED, SCORING, TIERS } from '../../shared/scoring.js';
import { CodeBlock } from '../components/Bits';
import { btnPrimary, container, eyebrow, linkInline } from '../components/ui';
import { siteOrigin, usePageTitle } from '../lib/format';

function H2({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="scroll-mt-24 font-display text-[1.75rem] leading-tight font-medium tracking-tight text-ink sm:text-[2rem]">
      {children}
    </h2>
  );
}

const P = ({ children }: { children: React.ReactNode }) => <p className="mt-3 text-[16px] leading-[1.7] text-ink-soft">{children}</p>;

const TOC = [
  ['counted', 'What is counted'],
  ['score', 'The score'],
  ['tiers', 'Tiers'],
  ['issuing', 'Issuing a certificate'],
  ['signature', 'What the signature proves'],
  ['limits', 'Known limits'],
];

export default function Method() {
  usePageTitle('Scoring method');
  const S = SCORING;
  const tiers = [...TIERS].filter((t) => t.min > 0).reverse();
  const origin = siteOrigin();

  const rows = [
    {
      name: 'Volume',
      max: S.volume.max,
      input: 'Counted merged pull requests (N)',
      formula: `${S.volume.max} × log₂(1 + N) ÷ log₂(${S.volume.saturatesAt + 1})`,
      note: `Log scale: the first merges weigh most. Full marks at ${S.volume.saturatesAt}.`,
    },
    {
      name: 'Breadth',
      max: S.breadth.max,
      input: 'Distinct repositories (R) and distinct owners (O)',
      formula: `${S.breadth.repos.max} × log₂(1 + R) ÷ log₂(${S.breadth.repos.saturatesAt + 1})  +  ${S.breadth.owners.max} × log₂(1 + O) ÷ log₂(${S.breadth.owners.saturatesAt + 1})`,
      note: `Each term is capped at its maximum (${S.breadth.repos.saturatesAt} repositories, ${S.breadth.owners.saturatesAt} owners).`,
    },
    {
      name: 'Consistency',
      max: S.consistency.max,
      input: `Calendar months (UTC) with at least one merge, in the last ${S.consistency.windowMonths} (M)`,
      formula: `${S.consistency.max} × min(1, M ÷ ${S.consistency.targetMonths})`,
      note: `If the ${MAX_COUNTED}-PR cap means the counted list reaches back fewer than ${S.consistency.targetMonths} months, M is divided by the months it does cover.`,
    },
    {
      name: 'Recency',
      max: S.recency.max,
      input: `Merges in the last ${S.recency.year.days} days (A) and the last ${S.recency.quarter.days} days (B)`,
      formula: `${S.recency.year.max} × min(1, A ÷ ${S.recency.year.saturatesAt})  +  ${S.recency.quarter.max} × min(1, B ÷ ${S.recency.quarter.saturatesAt})`,
      note: 'Older merges still count toward volume and breadth.',
    },
  ];

  const script = `import { createPublicKey, verify } from 'node:crypto';

const site = '${origin}';
const cert = await (await fetch(site + '/api/certificates?id=MM-SPECIMEN')).json();
const key = await (await fetch(site + '/api/public-key')).json();

console.log(
  verify(null, Buffer.from(cert.payload, 'utf8'), createPublicKey(key.spki_pem), Buffer.from(cert.signature, 'base64url'))
    ? 'VALID'
    : 'INVALID',
);`;

  return (
    <div className={`${container} py-12 sm:py-16`}>
      <div className="grid gap-12 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="On this page" className="hidden lg:block">
          <div className="sticky top-24">
            <p className={eyebrow}>On this page</p>
            <ul className="mt-4 space-y-2.5 border-l border-rule pl-4 text-sm">
              {TOC.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="text-ink-soft hover:text-seal">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <article className="min-w-0 max-w-3xl">
          <p className={eyebrow}>Reference</p>
          <h1 className="mt-3 font-display text-[2.4rem] leading-[1.05] font-medium tracking-tight text-ink sm:text-5xl">
            How the score and the certificate work
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-ink-soft">
            The rules are short on purpose. Everything on this page is the same code that computes scores and that your
            browser runs when it re-checks a certificate.
          </p>

          <section className="mt-14">
            <H2 id="counted">What is counted</H2>
            <P>
              One GitHub search, with no sign-in, restricted to public data. For a user <em>name</em> the query is:
            </P>
            <p className="mt-4 overflow-x-auto rounded-lg border border-rule bg-card px-4 py-3 font-mono text-[13.5px] whitespace-nowrap text-ink">
              type:pr is:merged author:<em>name</em> -user:<em>name</em>
            </p>
            <P>
              That is: pull requests the account authored, that were merged, excluding repositories owned by the account
              itself. Results are taken newest first and the most recent {MAX_COUNTED} are counted; the total GitHub
              reports is shown next to the score.
            </P>
          </section>

          <section className="mt-14">
            <H2 id="score">The score</H2>
            <P>
              Four components add up to {S.max.toLocaleString('en-US')}. Each is rounded to a whole number before adding,
              so the parts you see always sum to the total.
            </P>
            <div className="mt-6 space-y-4">
              {rows.map((r) => (
                <div key={r.name} className="rounded-lg border border-rule bg-card p-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-display text-xl font-medium tracking-tight text-ink">{r.name}</h3>
                    <p className="shrink-0 font-mono text-sm text-muted">up to {r.max}</p>
                  </div>
                  <p className="mt-2 text-[15px] text-ink-soft">{r.input}</p>
                  <p className="mt-3 overflow-x-auto rounded-md bg-paper/70 px-3 py-2.5 font-mono text-[12.5px] whitespace-nowrap text-ink">{r.formula}</p>
                  <p className="mt-2.5 text-sm text-muted">{r.note}</p>
                </div>
              ))}
            </div>
            <P>
              &ldquo;Now&rdquo; is the moment the data was read from GitHub. A certificate stores that timestamp, which is
              how its score can be recomputed exactly, years later.
            </P>
          </section>

          <section className="mt-14">
            <H2 id="tiers">Tiers</H2>
            <P>Tiers are labels for score ranges, nothing more.</P>
            <div className="mt-5 overflow-hidden rounded-lg border border-rule bg-card">
              <table className="w-full text-left text-[15px]">
                <thead>
                  <tr className="border-b border-rule font-mono text-[11px] uppercase tracking-[0.16em] text-brass-deep">
                    <th scope="col" className="px-5 py-3 font-medium">Tier</th>
                    <th scope="col" className="px-5 py-3 font-medium">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule-soft">
                  {tiers.map((t, i) => (
                    <tr key={t.name}>
                      <th scope="row" className="px-5 py-3 font-semibold text-ink">{t.name}</th>
                      <td className="px-5 py-3 font-mono text-sm text-ink-soft">
                        {t.min}–{tiers[i + 1] ? tiers[i + 1].min - 1 : S.max}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-14">
            <H2 id="issuing">Issuing a certificate</H2>
            <P>
              Anyone can look at anyone&rsquo;s score, because it is public data. A certificate is different: it names a
              person, so only that person can ask for one. Mergemark never asks you to sign in or hand over a token.
              Instead:
            </P>
            <ol className="mt-4 list-decimal space-y-2.5 pl-6 text-[16px] leading-[1.7] text-ink-soft">
              <li>
                You open a GitHub issue titled &ldquo;{CLAIM_TITLE}&rdquo; from your account, in any public repository.
              </li>
              <li>
                Our server asks GitHub who authored that issue. If it isn&rsquo;t the account being certified, nothing is
                issued.
              </li>
              <li>The server fetches the pull request data itself, computes the score, and signs the result.</li>
            </ol>
            <P>
              One issue yields one certificate; submitting the same issue again returns the same certificate. A
              certificate is a snapshot. To record a later score, open a new issue and a new certificate is issued; the
              earlier one stays valid as a record of its date and links to the newer one.
            </P>
          </section>

          <section className="mt-14">
            <H2 id="signature">What the signature proves</H2>
            <P>
              A certificate is a JSON document: who, when, the score and its four parts, the search query, the totals and
              a SHA-256 digest of the counted pull requests. Mergemark signs the exact bytes of that document with an
              Ed25519 key that never leaves the server, and publishes the matching{' '}
              <a href="/api/public-key" className={linkInline}>
                public key
              </a>
              .
            </P>
            <P>When you open a certificate, your browser does four things on its own:</P>
            <ul className="mt-4 list-disc space-y-2.5 pl-6 text-[16px] leading-[1.7] text-ink-soft">
              <li>checks the signature against the document, byte for byte;</li>
              <li>checks that the key is the one Mergemark publishes;</li>
              <li>re-hashes the listed pull requests and compares with the digest inside the signed document;</li>
              <li>recomputes the score from that list with the rules above.</li>
            </ul>
            <P>
              A pass means the page shows exactly what Mergemark signed, unaltered. You don&rsquo;t need this site to check
              it. This verifies the specimen with nothing but Node:
            </P>
            <div className="mt-5">
              <CodeBlock label="verify.mjs (Node 18 or newer)" code={script} />
            </div>
          </section>

          <section className="mt-14">
            <H2 id="limits">Known limits</H2>
            <ul className="mt-4 list-disc space-y-3 pl-6 text-[16px] leading-[1.7] text-ink-soft">
              <li>
                <strong className="font-semibold text-ink">It measures activity, not quality.</strong> A one-line typo
                fix and a major feature each count as one merged pull request.
              </li>
              <li>
                <strong className="font-semibold text-ink">Ownership is judged by account name.</strong> A repository in
                an organisation you run counts as someone else&rsquo;s, because public data can&rsquo;t tell us who
                controls an organisation.
              </li>
              <li>
                <strong className="font-semibold text-ink">Only public work is visible.</strong> Private repositories,
                and work merged by other means than a pull request, don&rsquo;t appear.
              </li>
              <li>
                <strong className="font-semibold text-ink">Only the most recent {MAX_COUNTED} are counted.</strong>{' '}
                Prolific contributors are measured on their latest work rather than their whole history.
              </li>
              <li>
                <strong className="font-semibold text-ink">The data is GitHub&rsquo;s.</strong> Mergemark reports what
                GitHub&rsquo;s search returned at one moment. If a repository is later deleted or renamed, the
                certificate still lists it as it was.
              </li>
              <li>
                <strong className="font-semibold text-ink">Mergemark is independent.</strong> It is not affiliated with
                GitHub, and neither GitHub nor any project endorses a certificate.
              </li>
            </ul>
          </section>

          <div className="mt-14 flex flex-wrap gap-3 border-t border-rule pt-8">
            <Link to="/#start" className={btnPrimary}>
              Compute a score
            </Link>
            <Link to="/c/specimen" className={`${linkInline} inline-flex min-h-11 items-center px-2`}>
              See the specimen certificate
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
