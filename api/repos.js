import { cors, fail, failFromGitHub } from '../server/http.js';
import { fetchUserRepos } from '../server/github.js';
import { isValidLogin } from '../shared/scoring.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return fail(res, 405, 'method_not_allowed', 'Method not allowed');

  const username = String(req.query.username || '').trim();
  if (!isValidLogin(username)) {
    return fail(res, 400, 'invalid_username', 'That isn\u2019t a valid GitHub username.', { field: 'username' });
  }

  try {
    const repos = await fetchUserRepos(username);
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).json({ repos });
  } catch (err) {
    const handled = failFromGitHub(res, err, username);
    if (handled) return handled;
    console.error('API error:', err);
    return fail(res, 500, 'server_error', 'Something went wrong on our side. Try again.');
  }
}
