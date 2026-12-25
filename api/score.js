import { cors, fail, failFromGitHub } from '../server/http.js';
import { getPrData } from '../server/snapshots.js';
import { computeScore, isValidLogin } from '../shared/scoring.js';

const FRESH_MS = 6 * 60 * 60 * 1000;
const MIN_REFRESH_MS = 10 * 60 * 1000;

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return fail(res, 405, 'method_not_allowed', 'Method not allowed');

  const username = String(req.query.username || '').trim();
  if (!isValidLogin(username)) {
    return fail(res, 400, 'invalid_username', 'That isn\u2019t a valid GitHub username.', { field: 'username' });
  }

  try {
    const wantsRefresh = req.query.refresh === '1';
    const data = await getPrData(username, {
      freshMs: wantsRefresh ? MIN_REFRESH_MS : FRESH_MS,
      staleMs: Infinity,
    });
    const score = computeScore(data.prs, { asOf: data.fetched_at, totalFound: data.total_found });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      login: data.login,
      github_id: data.github_id,
      avatar_url: data.avatar_url,
      total_found: data.total_found,
      counted: data.prs.length,
      prs: data.prs,
      score,
      fetched_at: data.fetched_at,
      source: 'server',
      cached: data.cached,
      stale: data.stale,
    });
  } catch (err) {
    const handled = failFromGitHub(res, err, username);
    if (handled) return handled;
    console.error('API error:', err);
    return fail(res, 500, 'server_error', 'Something went wrong on our side. Try again.');
  }
}
