import { buildSearchQuery, normalizePrs, MAX_COUNTED } from '../shared/scoring.js';

const GH = 'https://api.github.com';

export class GitHubError extends Error {
  constructor(kind, message, extra) {
    super(message);
    this.kind = kind; // 'rate_limited' | 'not_found' | 'upstream'
    Object.assign(this, extra || {});
  }
}

function headers() {
  const h = { Accept: 'application/vnd.github+json', 'User-Agent': 'mergemark-certificates' };
  // Optional: an operator-supplied token lifts the unauthenticated limits.
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function gh(path) {
  let res;
  try {
    res = await fetch(`${GH}${path}`, { headers: headers(), signal: AbortSignal.timeout(8000) });
  } catch (err) {
    throw new GitHubError('upstream', `GitHub request failed: ${err && err.message}`);
  }
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get('x-ratelimit-remaining');
    const retryHeader = Number(res.headers.get('retry-after'));
    const reset = Number(res.headers.get('x-ratelimit-reset'));
    const message = String((body && body.message) || '');
    if (remaining === '0' || retryHeader > 0 || /rate limit|abuse|secondary/i.test(message)) {
      let retryAfter = retryHeader > 0 ? retryHeader : reset ? Math.ceil(reset - Date.now() / 1000) : 60;
      retryAfter = Math.min(3600, Math.max(5, retryAfter));
      throw new GitHubError('rate_limited', 'GitHub rate limit reached', { retryAfter });
    }
  }
  return { status: res.status, body };
}

/** Merged PRs authored by `login` in repositories they don't own (most recent first). */
export async function fetchMergedExternalPrs(login) {
  const q = encodeURIComponent(buildSearchQuery(login));
  const items = [];
  let totalFound = 0;
  const pages = Math.ceil(MAX_COUNTED / 100);
  for (let page = 1; page <= pages; page += 1) {
    const { status, body } = await gh(`/search/issues?q=${q}&per_page=100&page=${page}&sort=created&order=desc`);
    if (status === 422) throw new GitHubError('not_found', 'No such GitHub user');
    if (status !== 200 || !body || !Array.isArray(body.items)) {
      throw new GitHubError('upstream', `Unexpected GitHub response (${status})`);
    }
    totalFound = body.total_count || 0;
    items.push(...body.items);
    if (items.length >= totalFound || body.items.length < 100) break;
  }
  const author = items.find((it) => it && it.user && String(it.user.login).toLowerCase() === login.toLowerCase());
  const canonical = author ? author.user.login : login;
  const prs = normalizePrs(items, canonical);
  return {
    login: canonical,
    github_id: author ? author.user.id : null,
    avatar_url: author ? author.user.avatar_url : `https://github.com/${canonical}.png?size=160`,
    total_found: Math.max(totalFound, prs.length),
    prs,
    fetched_at: new Date().toISOString(),
  };
}

/** Public repositories owned by `login` that accept issues, most recently pushed first. */
export async function fetchUserRepos(login) {
  const { status, body } = await gh(`/users/${encodeURIComponent(login)}/repos?per_page=100&sort=pushed&type=owner`);
  if (status === 404) throw new GitHubError('not_found', 'No such GitHub user');
  if (status !== 200 || !Array.isArray(body)) {
    throw new GitHubError('upstream', `Unexpected GitHub response (${status})`);
  }
  return body
    .filter((r) => r && r.has_issues && !r.archived && !r.disabled && typeof r.full_name === 'string')
    .map((r) => r.full_name);
}

/**
 * Reads a public issue. Uses the core API; if that bucket is exhausted it falls
 * back to the search bucket, which can only confirm issues authored by `login`.
 */
export async function fetchIssue(owner, repo, number, login) {
  try {
    const { status, body } = await gh(`/repos/${owner}/${repo}/issues/${number}`);
    if (status === 404 || status === 410 || status === 301) return null;
    if (status !== 200 || !body || !body.user) {
      throw new GitHubError('upstream', `Unexpected GitHub response (${status})`);
    }
    return {
      number: body.number,
      title: String(body.title || ''),
      author: body.user.login,
      is_pull_request: Boolean(body.pull_request),
      created_at: body.created_at,
      url: body.html_url,
    };
  } catch (err) {
    if (err.kind !== 'rate_limited') throw err;
    try {
      const q = encodeURIComponent(`repo:${owner}/${repo} is:issue author:${login}`);
      const { status, body } = await gh(`/search/issues?q=${q}&per_page=100&sort=created&order=desc`);
      const hit = status === 200 && body && Array.isArray(body.items) ? body.items.find((it) => it.number === number) : null;
      if (hit && hit.user) {
        return {
          number: hit.number,
          title: String(hit.title || ''),
          author: hit.user.login,
          is_pull_request: Boolean(hit.pull_request),
          created_at: hit.created_at,
          url: hit.html_url,
        };
      }
    } catch {
      // fall through to the original rate-limit error
    }
    throw err;
  }
}
