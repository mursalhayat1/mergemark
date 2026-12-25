// Browser-side GitHub access. Used only (a) as a fallback for the score preview
// when our server is rate-limited, and (b) to list a user's repositories for the
// claim step. Certificates are always computed from data the server fetched.
import { MAX_COUNTED, buildSearchQuery, computeScore, normalizePrs } from '../../shared/scoring.js';
import { ApiError } from './api';
import type { ScoreResponse } from './types';

const GH = 'https://api.github.com';

async function gh(path: string): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${GH}${path}`, { headers: { Accept: 'application/vnd.github+json' } });
  } catch {
    throw new ApiError(0, 'network', 'Couldn\u2019t reach GitHub from your browser. Check your connection and try again.');
  }
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get('x-ratelimit-reset'));
    const retryHeader = Number(res.headers.get('retry-after'));
    let retry = retryHeader > 0 ? retryHeader : reset ? Math.ceil(reset - Date.now() / 1000) : 60;
    retry = Math.min(3600, Math.max(5, retry));
    throw new ApiError(429, 'rate_limited', 'GitHub is rate-limiting requests right now.', { retry_after: retry });
  }
  return res;
}

interface SearchItem {
  user?: { login: string; id: number; avatar_url: string };
}

export async function fetchScoreInBrowser(login: string): Promise<ScoreResponse> {
  const q = encodeURIComponent(buildSearchQuery(login));
  const items: SearchItem[] = [];
  let totalFound = 0;
  const pages = Math.ceil(MAX_COUNTED / 100);
  for (let page = 1; page <= pages; page += 1) {
    const res = await gh(`/search/issues?q=${q}&per_page=100&page=${page}&sort=created&order=desc`);
    if (res.status === 422) throw new ApiError(404, 'user_not_found', `GitHub has no user named \u201c${login}\u201d.`);
    if (!res.ok) throw new ApiError(res.status, 'github_unavailable', 'GitHub didn\u2019t answer properly. Try again in a moment.');
    const body = (await res.json()) as { total_count?: number; items?: SearchItem[] };
    const pageItems = Array.isArray(body.items) ? body.items : [];
    totalFound = body.total_count ?? 0;
    items.push(...pageItems);
    if (items.length >= totalFound || pageItems.length < 100) break;
  }
  const author = items.find((it) => it.user && it.user.login.toLowerCase() === login.toLowerCase());
  const canonical = author?.user?.login ?? login;
  const prs = normalizePrs(items, canonical);
  const fetchedAt = new Date().toISOString();
  const total = Math.max(totalFound, prs.length);
  return {
    login: canonical,
    github_id: author?.user?.id ?? null,
    avatar_url: author?.user?.avatar_url ?? `https://github.com/${canonical}.png?size=160`,
    total_found: total,
    counted: prs.length,
    prs,
    score: computeScore(prs, { asOf: fetchedAt, totalFound: total }),
    fetched_at: fetchedAt,
    source: 'browser',
    cached: false,
    stale: false,
  };
}

/** Public repositories owned by `login` that accept issues, most recently pushed first. */
export async function fetchIssueRepos(login: string): Promise<string[]> {
  // Ask our server first (it has its own GitHub budget and optional token), and only
  // fall back to calling GitHub from this browser if the server can't answer.
  try {
    const res = await fetch(`/api/repos?username=${encodeURIComponent(login)}`, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const body = (await res.json()) as { repos?: unknown };
      if (Array.isArray(body.repos)) return body.repos.filter((r): r is string => typeof r === 'string');
    }
  } catch {
    // fall through to GitHub in the browser
  }
  const res = await gh(`/users/${encodeURIComponent(login)}/repos?per_page=100&sort=pushed&type=owner`);
  if (!res.ok) throw new ApiError(res.status, 'github_unavailable', 'Couldn\u2019t list repositories.');
  const body = (await res.json()) as { full_name: string; has_issues: boolean; archived: boolean; disabled: boolean }[];
  if (!Array.isArray(body)) return [];
  return body.filter((r) => r.has_issues && !r.archived && !r.disabled).map((r) => r.full_name);
}
