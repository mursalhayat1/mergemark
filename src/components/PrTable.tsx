import { useMemo, useState } from 'react';
import { ArrowUpRight, Download, Search } from 'lucide-react';
import { prUrl } from '../../shared/scoring.js';
import { formatShortDate, num } from '../lib/format';
import type { Pr } from '../lib/types';
import { btnGhost, inputBase } from './ui';

const PAGE = 25;
const COLUMNS = 'sm:grid sm:grid-cols-[6.25rem_minmax(0,15rem)_minmax(0,1fr)] sm:gap-4';

function csvCell(value: string | number): string {
  let s = String(value);
  // Keep spreadsheet apps from reading a pull request title as a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadCsv(prs: Pr[], name: string) {
  const rows: (string | number)[][] = [
    ['repository', 'number', 'title', 'merged_at', 'url'],
    ...prs.map((p) => [p.repo, p.number, p.title, p.merged_at, prUrl(p)]),
  ];
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** The pull requests counted toward a score, filterable, linking to GitHub. */
export function PrTable({ prs, exportName = 'pull-requests' }: { prs: Pr[]; exportName?: string }) {
  const [query, setQuery] = useState('');
  const [repo, setRepo] = useState('');
  const [oldestFirst, setOldestFirst] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const repos = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of prs) counts.set(p.repo, (counts.get(p.repo) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [prs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = prs.filter(
      (p) =>
        (!repo || p.repo === repo) &&
        (!q || p.title.toLowerCase().includes(q) || p.repo.toLowerCase().includes(q) || `#${p.number}`.includes(q)),
    );
    return oldestFirst ? [...list].reverse() : list;
  }, [prs, query, repo, oldestFirst]);

  const visible = filtered.slice(0, limit);

  return (
    <div className="overflow-hidden rounded-lg border border-rule bg-card">
      <div className="flex flex-col gap-2.5 border-b border-rule-soft p-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Filter by title, repository or #number"
            aria-label="Filter pull requests"
            className={`${inputBase} pl-9`}
          />
        </div>
        <select
          value={repo}
          onChange={(e) => {
            setRepo(e.target.value);
            setLimit(PAGE);
          }}
          aria-label="Filter by repository"
          className={`${inputBase} sm:w-64`}
        >
          <option value="">All repositories ({repos.length})</option>
          {repos.map(([name, count]) => (
            <option key={name} value={name}>
              {name} ({count})
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setOldestFirst((v) => !v)} className={`${btnGhost} shrink-0 px-3.5`} aria-pressed={oldestFirst}>
          {oldestFirst ? 'Oldest first' : 'Newest first'}
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="px-4 py-10 text-center">
          <p className="text-sm font-semibold text-ink">No pull requests match that filter.</p>
          <button
            type="button"
            className="mt-2 text-sm font-medium text-seal underline underline-offset-2"
            onClick={() => {
              setQuery('');
              setRepo('');
            }}
          >
            Clear the filter
          </button>
        </div>
      ) : (
        <>
        <div
          className={`hidden border-b border-rule-soft bg-paper/50 px-4 py-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-brass-deep ${COLUMNS}`}
          aria-hidden="true"
        >
          <span>Merged</span>
          <span>Repository</span>
          <span>Pull request</span>
        </div>
        <ul className="divide-y divide-rule-soft">
          {visible.map((p) => (
            <li
              key={`${p.repo}#${p.number}`}
              className={`px-4 py-3 sm:items-baseline ${COLUMNS}`}
            >
              <div className="flex items-baseline justify-between gap-3 sm:contents">
                <time dateTime={p.merged_at} className="order-2 shrink-0 font-mono text-xs text-muted sm:order-none">
                  {formatShortDate(p.merged_at)}
                </time>
                <a
                  href={`https://github.com/${p.repo}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="order-1 min-w-0 truncate font-mono text-xs text-ink-soft hover:text-seal sm:order-none"
                >
                  {p.repo}
                </a>
              </div>
              <a
                href={prUrl(p)}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-1 block min-w-0 text-sm leading-snug text-ink [overflow-wrap:anywhere] sm:mt-0"
              >
                <span className="group-hover:text-seal group-hover:underline group-hover:underline-offset-2">{p.title || 'Untitled pull request'}</span>{' '}
                <span className="font-mono text-xs whitespace-nowrap text-muted">
                  #{p.number}
                  <ArrowUpRight className="ml-0.5 inline size-3 align-[-1px]" aria-hidden="true" />
                </span>
                <span className="sr-only"> (opens on GitHub)</span>
              </a>
            </li>
          ))}
        </ul>
        </>
      )}

      <div className="flex flex-col items-start justify-between gap-3 border-t border-rule-soft px-4 py-3 sm:flex-row sm:items-center">
        <p className="text-sm text-muted" aria-live="polite">
          Showing {num(visible.length)} of {num(filtered.length)}
          {filtered.length !== prs.length ? ` matching (${num(prs.length)} counted in total)` : ' counted'}
        </p>
        <div className="flex flex-wrap items-center gap-2.5">
          {filtered.length > visible.length ? (
            <button type="button" className={btnGhost} onClick={() => setLimit((n) => n + PAGE * 2)}>
              Show {Math.min(PAGE * 2, filtered.length - visible.length)} more
            </button>
          ) : null}
          <button type="button" className={btnGhost} onClick={() => downloadCsv(prs, exportName)}>
            <Download className="size-4" aria-hidden="true" />
            Download all {num(prs.length)} as CSV
          </button>
        </div>
      </div>
    </div>
  );
}
