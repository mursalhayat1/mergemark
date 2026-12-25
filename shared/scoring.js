// Scoring + parsing rules shared by the API routes and the browser.
// Pure functions only: no Node or DOM APIs, so both sides compute identical results.

export const MAX_COUNTED = 200;
export const CLAIM_TITLE = 'Mergemark certificate request';
export const SPECIMEN_LOGIN = 'hubot';
export const SPECIMEN_ID = 'MM-SPECIMEN';
export const KEY_ID_PREFIX = 'mm-ed25519-';

export const SCORING = {
  max: 1000,
  volume: { max: 400, saturatesAt: MAX_COUNTED },
  breadth: {
    max: 250,
    repos: { max: 150, saturatesAt: 30 },
    owners: { max: 100, saturatesAt: 15 },
  },
  consistency: { max: 200, windowMonths: 24, targetMonths: 12 },
  recency: {
    max: 150,
    year: { max: 100, saturatesAt: 12, days: 365 },
    quarter: { max: 50, saturatesAt: 3, days: 90 },
  },
};

export const TIERS = [
  { min: 900, name: 'Exemplary' },
  { min: 750, name: 'Distinguished' },
  { min: 500, name: 'Established' },
  { min: 250, name: 'Regular' },
  { min: 1, name: 'Contributor' },
  { min: 0, name: 'Unranked' },
];

export function tierFor(total) {
  for (const t of TIERS) if (total >= t.min) return t.name;
  return 'Unranked';
}

const LOGIN_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

export function isValidLogin(s) {
  return typeof s === 'string' && LOGIN_RE.test(s);
}

/** Accepts "name", "@name" or a github.com profile URL. */
export function parseLoginInput(raw) {
  let s = String(raw ?? '').trim();
  if (!s) return { login: null, error: 'Enter a GitHub username.' };
  const m = s.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#\s]+)/i);
  if (m) s = m[1];
  s = s.replace(/^@/, '');
  if (!isValidLogin(s)) {
    return {
      login: null,
      error: 'That doesn\u2019t look like a GitHub username. Use letters, numbers and single hyphens, up to 39 characters.',
    };
  }
  return { login: s, error: null };
}

/** Parses https://github.com/owner/repo/issues/123 (pull request URLs are rejected). */
export function parseIssueUrl(raw) {
  const s = String(raw ?? '').trim();
  const m = s.match(
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)\/issues\/(\d+)(?:[/?#].*)?$/i,
  );
  if (!m) return null;
  const number = Number(m[3]);
  if (!Number.isSafeInteger(number) || number < 1) return null;
  return {
    owner: m[1],
    repo: m[2],
    number,
    key: `${m[1]}/${m[2]}#${number}`.toLowerCase(),
    url: `https://github.com/${m[1]}/${m[2]}/issues/${number}`,
  };
}

export function buildSearchQuery(login) {
  return `type:pr is:merged author:${login} -user:${login}`;
}

function cmp(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Deterministic order: newest merge first, then repository, then number. */
export function sortPrs(prs) {
  return [...prs].sort(
    (a, b) => cmp(b.merged_at, a.merged_at) || cmp(a.repo, b.repo) || a.number - b.number,
  );
}

const REPO_RE = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

/** Links are always rebuilt from repository + number, never taken from stored data. */
export function prUrl(pr) {
  return `https://github.com/${pr.repo}/pull/${pr.number}`;
}

/** Avatar address derived from the (signed) account id, falling back to the login. */
export function avatarFor(login, githubId) {
  return Number.isSafeInteger(githubId) && githubId > 0
    ? `https://avatars.githubusercontent.com/u/${githubId}?v=4`
    : `https://github.com/${login}.png?size=160`;
}

/** Turns GitHub search items into the compact PR records Mergemark stores. */
export function normalizePrs(items, login) {
  const out = [];
  const seen = new Set();
  const me = String(login).toLowerCase();
  for (const it of items || []) {
    const mergedAt = it && it.pull_request && it.pull_request.merged_at;
    if (!mergedAt) continue;
    const repo = String(it.repository_url || '').split('/repos/')[1];
    if (!repo || !REPO_RE.test(repo) || !Number.isSafeInteger(it.number)) continue;
    if (repo.split('/')[0].toLowerCase() === me) continue;
    const key = `${repo}#${it.number}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      repo,
      number: it.number,
      title: String(it.title || '').slice(0, 300),
      url: `https://github.com/${repo}/pull/${it.number}`,
      created_at: it.created_at,
      merged_at: mergedAt,
    });
  }
  return sortPrs(out).slice(0, MAX_COUNTED);
}

/**
 * The exact text whose SHA-256 goes into a certificate as `prs_sha256`:
 * one line per pull request with repository, number, merge time and title.
 */
export function prsDigestInput(prs) {
  return sortPrs(prs)
    .map((p) => `${p.repo}#${p.number} ${p.merged_at} ${JSON.stringify(String(p.title))}`)
    .join('\n');
}

function monthIndex(iso) {
  const d = new Date(iso);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}

function monthKey(idx) {
  const y = Math.floor(idx / 12);
  const m = (idx % 12) + 1;
  return `${y}-${m < 10 ? '0' : ''}${m}`;
}

function logShare(n, saturatesAt) {
  if (n <= 0) return 0;
  return Math.min(1, Math.log2(1 + n) / Math.log2(1 + saturatesAt));
}

/**
 * Computes the 0-1000 score from the counted PR list.
 * `asOf` fixes "now" so a certificate's score can be recomputed later.
 */
export function computeScore(prs, opts) {
  const asOf = opts && opts.asOf ? opts.asOf : new Date().toISOString();
  const list = sortPrs(prs || []).slice(0, MAX_COUNTED);
  const totalFound = Math.max(opts && Number.isFinite(opts.totalFound) ? opts.totalFound : list.length, list.length);
  const asOfMs = Date.parse(asOf);
  const nowIdx = monthIndex(asOf);
  const S = SCORING;

  const counted = list.length;
  const repoCounts = new Map();
  const owners = new Set();
  const monthCounts = new Map();
  let last365 = 0;
  let last90 = 0;
  let oldestIdx = nowIdx;

  for (const p of list) {
    repoCounts.set(p.repo, (repoCounts.get(p.repo) || 0) + 1);
    owners.add(p.repo.split('/')[0].toLowerCase());
    const idx = monthIndex(p.merged_at);
    monthCounts.set(idx, (monthCounts.get(idx) || 0) + 1);
    if (idx < oldestIdx) oldestIdx = idx;
    const ageDays = (asOfMs - Date.parse(p.merged_at)) / 86400000;
    if (ageDays <= S.recency.year.days) last365 += 1;
    if (ageDays <= S.recency.quarter.days) last90 += 1;
  }

  const repos = repoCounts.size;
  const ownerCount = owners.size;

  // Volume
  const volumePoints = Math.round(S.volume.max * logShare(counted, S.volume.saturatesAt));

  // Breadth
  const repoPoints = Math.round(S.breadth.repos.max * logShare(repos, S.breadth.repos.saturatesAt));
  const ownerPoints = Math.round(S.breadth.owners.max * logShare(ownerCount, S.breadth.owners.saturatesAt));

  // Consistency: active calendar months inside the 24-month window. When the
  // 200-PR cap cuts the window short, only the months actually covered count.
  const windowStart = nowIdx - (S.consistency.windowMonths - 1);
  const truncated = totalFound > counted;
  let observedMonths = S.consistency.windowMonths;
  if (truncated && counted > 0 && oldestIdx > windowStart) {
    observedMonths = Math.max(1, nowIdx - oldestIdx + 1);
  }
  const months = [];
  let activeMonths = 0;
  for (let idx = windowStart; idx <= nowIdx; idx += 1) {
    const count = monthCounts.get(idx) || 0;
    if (count > 0) activeMonths += 1;
    months.push({ key: monthKey(idx), count });
  }
  const targetMonths = Math.min(S.consistency.targetMonths, observedMonths);
  const consistencyPoints =
    counted === 0 ? 0 : Math.round(S.consistency.max * Math.min(1, activeMonths / targetMonths));

  // Recency
  const yearPoints = Math.round(S.recency.year.max * Math.min(1, last365 / S.recency.year.saturatesAt));
  const quarterPoints = Math.round(S.recency.quarter.max * Math.min(1, last90 / S.recency.quarter.saturatesAt));

  const breadthPoints = repoPoints + ownerPoints;
  const recencyPoints = yearPoints + quarterPoints;
  const total = volumePoints + breadthPoints + consistencyPoints + recencyPoints;

  const topRepos = [...repoCounts.entries()]
    .map(([repo, count]) => ({ repo, count }))
    .sort((a, b) => b.count - a.count || cmp(a.repo, b.repo));

  return {
    total,
    max: S.max,
    tier: tierFor(total),
    asOf,
    components: {
      volume: { points: volumePoints, max: S.volume.max, counted },
      breadth: { points: breadthPoints, max: S.breadth.max, repos, owners: ownerCount, repoPoints, ownerPoints },
      consistency: {
        points: consistencyPoints,
        max: S.consistency.max,
        activeMonths,
        observedMonths,
        targetMonths,
        truncated,
      },
      recency: { points: recencyPoints, max: S.recency.max, last365, last90, yearPoints, quarterPoints },
    },
    stats: {
      counted,
      totalFound,
      truncated,
      repos,
      owners: ownerCount,
      firstMergedAt: counted ? list[counted - 1].merged_at : null,
      lastMergedAt: counted ? list[0].merged_at : null,
    },
    months,
    topRepos,
  };
}
