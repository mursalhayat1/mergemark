import { SCORING } from '../../shared/scoring.js';
import { formatMonthKey, num, plural } from '../lib/format';
import type { ScoreResult } from '../lib/types';

const PARTS = [
  { key: 'volume', label: 'Volume', fill: 'bg-ink' },
  { key: 'breadth', label: 'Breadth', fill: 'bg-seal' },
  { key: 'consistency', label: 'Consistency', fill: 'bg-brass' },
  { key: 'recency', label: 'Recency', fill: 'bg-muted' },
] as const;

function Bar({ value, max, fill = 'bg-ink' }: { value: number; max: number; fill?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-rule-soft" aria-hidden="true">
      <div className={`bar-fill h-full rounded-full ${fill}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** The whole score on one line: four parts, sized by what each can earn, adding up to the total. */
function ScoreSum({ score }: { score: ScoreResult }) {
  const parts = PARTS.map((p) => ({ ...p, points: score.components[p.key].points, max: score.components[p.key].max }));
  return (
    <section className="min-w-0 rounded-lg border border-rule bg-card p-5 sm:col-span-2" aria-label="How the score adds up">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="font-display text-xl font-medium tracking-tight text-ink">How the score adds up</h3>
        <p className="font-mono text-sm text-ink tabular-nums">
          {parts.map((p) => p.points).join(' + ')} = <span className="text-lg font-medium">{score.total}</span>
          <span className="text-muted"> / {score.max}</span>
        </p>
      </div>
      <div
        className="mt-4 flex h-3 gap-1"
        role="img"
        aria-label={parts.map((p) => `${p.label} ${p.points} of ${p.max}`).join(', ')}
      >
        {parts.map((p) => (
          <div key={p.key} className="h-full overflow-hidden rounded-full bg-rule-soft" style={{ flexGrow: p.max, flexBasis: 0 }}>
            <div className={`bar-fill h-full rounded-full ${p.fill}`} style={{ width: `${(p.points / p.max) * 100}%` }} />
          </div>
        ))}
      </div>
      <dl className="mt-3.5 grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-4">
        {parts.map((p) => (
          <div key={p.key} className="flex min-w-0 items-baseline gap-2">
            <span className={`size-2.5 shrink-0 rounded-[2px] ${p.fill}`} aria-hidden="true" />
            <dt className="truncate text-sm text-ink-soft">{p.label}</dt>
            <dd className="ml-auto shrink-0 font-mono text-xs text-ink tabular-nums">
              {p.points}
              <span className="text-muted">/{p.max}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">
        Each segment is as wide as the points that part can earn. The filled portion is what was earned.
      </p>
    </section>
  );
}

function Card({
  name,
  points,
  max,
  inputs,
  why,
  formulas,
}: {
  name: string;
  points: number;
  max: number;
  inputs: string;
  why: string;
  formulas: string[];
}) {
  return (
    <section className="flex min-w-0 flex-col rounded-lg border border-rule bg-card p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-xl font-medium tracking-tight text-ink">{name}</h3>
        <p className="shrink-0 font-mono text-sm text-ink tabular-nums">
          <span className="text-lg font-medium">{points}</span>
          <span className="text-muted"> / {max}</span>
        </p>
      </div>
      <div className="mt-3">
        <Bar value={points} max={max} fill={PARTS.find((p) => p.label === name)?.fill} />
      </div>
      <p className="mt-4 text-[15px] font-semibold text-ink">{inputs}</p>
      <p className="mt-1 text-sm leading-relaxed text-muted">{why}</p>
      <div className="mt-auto pt-4">
        <div className="space-y-1 border-t border-dashed border-rule pt-3">
          {formulas.map((f) => (
            <p key={f} className="font-mono text-[11.5px] leading-relaxed break-words text-ink-soft">
              {f}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ScoreBreakdown({ score }: { score: ScoreResult }) {
  const { volume, breadth, consistency, recency } = score.components;
  const S = SCORING;
  const cut = consistency.truncated && consistency.observedMonths < S.consistency.windowMonths;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <ScoreSum score={score} />
      <Card
        name="Volume"
        points={volume.points}
        max={volume.max}
        inputs={`${plural(volume.counted, 'merged pull request', 'merged pull requests')} counted`}
        why={`How much of your work was accepted. Counted on a log scale, so early merges weigh most; full marks at ${S.volume.saturatesAt}.`}
        formulas={[`${S.volume.max} \u00d7 log\u2082(1 + ${volume.counted}) \u00f7 log\u2082(${S.volume.saturatesAt + 1}) = ${volume.points}`]}
      />
      <Card
        name="Breadth"
        points={breadth.points}
        max={breadth.max}
        inputs={`${plural(breadth.repos, 'repository', 'repositories')}, ${plural(breadth.owners, 'owner', 'owners')}`}
        why="How many different codebases, and how many different maintainers, accepted your pull requests."
        formulas={[
          `repos: ${S.breadth.repos.max} \u00d7 log\u2082(1 + ${breadth.repos}) \u00f7 log\u2082(${S.breadth.repos.saturatesAt + 1}) = ${breadth.repoPoints}${breadth.repos > S.breadth.repos.saturatesAt ? ' (capped)' : ''}`,
          `owners: ${S.breadth.owners.max} \u00d7 log\u2082(1 + ${breadth.owners}) \u00f7 log\u2082(${S.breadth.owners.saturatesAt + 1}) = ${breadth.ownerPoints}${breadth.owners > S.breadth.owners.saturatesAt ? ' (capped)' : ''}`,
        ]}
      />
      <Card
        name="Consistency"
        points={consistency.points}
        max={consistency.max}
        inputs={`${plural(consistency.activeMonths, 'active month', 'active months')} in the last ${consistency.observedMonths}`}
        why={
          cut
            ? `Calendar months with at least one merge. The ${S.volume.saturatesAt} counted pull requests only reach back ${plural(consistency.observedMonths, 'month', 'months')}, so only those months are judged.`
            : `Calendar months with at least one merge, over the last ${S.consistency.windowMonths}. ${S.consistency.targetMonths} active months earns full marks.`
        }
        formulas={[
          `${S.consistency.max} \u00d7 min(1, ${consistency.activeMonths} \u00f7 ${consistency.targetMonths}) = ${consistency.points}`,
        ]}
      />
      <Card
        name="Recency"
        points={recency.points}
        max={recency.max}
        inputs={`${num(recency.last365)} in the last 12 months, ${num(recency.last90)} in the last 90 days`}
        why="Whether the contributions are current. Older merges still count toward volume and breadth."
        formulas={[
          `12 months: ${S.recency.year.max} \u00d7 min(1, ${recency.last365} \u00f7 ${S.recency.year.saturatesAt}) = ${recency.yearPoints}`,
          `90 days: ${S.recency.quarter.max} \u00d7 min(1, ${recency.last90} \u00f7 ${S.recency.quarter.saturatesAt}) = ${recency.quarterPoints}`,
        ]}
      />
    </div>
  );
}

export function ActivityStrip({ months }: { months: ScoreResult['months'] }) {
  const peak = Math.max(1, ...months.map((m) => m.count));
  const active = months.filter((m) => m.count > 0).length;
  return (
    <div>
      <div
        className="flex h-28 items-end gap-[3px] lg:h-40"
        role="img"
        aria-label={`Merged pull requests per month over the last ${months.length} months; ${active} months had at least one.`}
      >
        {months.map((m) => (
          <div key={m.key} className="group relative flex h-full min-w-0 flex-1 items-end" title={`${formatMonthKey(m.key)}: ${m.count} merged`}>
            <div
              className={`w-full rounded-t-[2px] ${m.count > 0 ? 'bg-ink' : 'bg-rule'}`}
              style={{ height: m.count > 0 ? `${Math.max(8, (m.count / peak) * 100)}%` : '3px' }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[11px] text-muted">
        <span>{formatMonthKey(months[0].key)}</span>
        <span>{formatMonthKey(months[months.length - 1].key)}</span>
      </div>
      <p className="mt-3 text-sm text-ink-soft">
        {active === 0
          ? 'No counted merges fall inside this window.'
          : `${active} of ${months.length} months had at least one merge. The tallest bar is ${peak} in a month.`}
      </p>
    </div>
  );
}

export function TopRepos({ repos, total }: { repos: ScoreResult['topRepos']; total: number }) {
  const shown = repos.slice(0, 6);
  const peak = Math.max(1, ...shown.map((r) => r.count));
  const rest = repos.length - shown.length;
  return (
    <div>
      <ul className="space-y-3">
        {shown.map((r) => (
          <li key={r.repo} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <a
                href={`https://github.com/${r.repo}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 truncate font-mono text-[13px] text-ink hover:text-seal"
              >
                {r.repo}
              </a>
              <span className="shrink-0 font-mono text-xs text-muted tabular-nums">
                {r.count} · {Math.round((r.count / Math.max(1, total)) * 100)}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 rounded-full bg-rule-soft" aria-hidden="true">
              <div className="h-full rounded-full bg-ink" style={{ width: `${(r.count / peak) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      {rest > 0 ? <p className="mt-4 text-sm text-muted">and {plural(rest, 'more repository', 'more repositories')} in the list below.</p> : null}
    </div>
  );
}
