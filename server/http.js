export function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

export function fail(res, status, error, message, extra) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json({ error, message, ...(extra || {}) });
}

/** Maps errors thrown by the GitHub client onto API responses. */
export function failFromGitHub(res, err, login) {
  if (err && err.kind === 'rate_limited') {
    const retry = err.retryAfter || 60;
    res.setHeader('Retry-After', String(retry));
    return fail(
      res,
      429,
      'rate_limited',
      `GitHub is rate-limiting our server right now. Try again in about ${retry} seconds.`,
      { retry_after: retry },
    );
  }
  if (err && err.kind === 'not_found') {
    return fail(res, 404, 'user_not_found', `GitHub has no user named \u201c${login}\u201d.`);
  }
  if (err && err.kind === 'upstream') {
    return fail(res, 502, 'github_unavailable', 'GitHub didn\u2019t answer properly. Try again in a moment.');
  }
  return null;
}
