import supabase from './db-client.js';
import { cors, fail, failFromGitHub } from '../server/http.js';
import { fetchIssue } from '../server/github.js';
import { getPrData } from '../server/snapshots.js';
import { summaryOf, verifiedPayload } from '../server/records.js';
import { certificateIdFor, getKeys, sha256Hex, signText } from '../server/signing.js';
import {
  CLAIM_TITLE,
  SPECIMEN_ID,
  SPECIMEN_LOGIN,
  buildSearchQuery,
  computeScore,
  isValidLogin,
  parseIssueUrl,
  prsDigestInput,
} from '../shared/scoring.js';

const ID_RE = /^MM-(?:[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}|SPECIMEN)$/;
const LIST_COLUMNS = 'id, payload, signature';

/** Keeps only rows whose signature verifies, newest first, as summaries read from the signed payload. */
function verifiedSummaries(rows) {
  return (rows || [])
    .map(verifiedPayload)
    .filter(Boolean)
    .map(summaryOf)
    .sort((a, b) => (a.issued_at < b.issued_at ? 1 : a.issued_at > b.issued_at ? -1 : 0));
}

// The raw record. Browsers verify it themselves and render from `payload` only.
function publicCert(row) {
  return {
    id: row.id,
    payload: row.payload,
    signature: row.signature,
    key_id: row.key_id,
    public_key: row.public_key,
    prs: Array.isArray(row.prs) ? row.prs : [],
  };
}

async function findById(id) {
  const { data, error } = await supabase.from('certificates').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data || null;
}

/** Builds, signs and stores a certificate from server-fetched PR data. */
async function issue({ id, data, claim, specimen, issueKey }) {
  const keys = getKeys();
  const score = computeScore(data.prs, { asOf: data.fetched_at, totalFound: data.total_found });
  const issuedAt = new Date().toISOString();
  const payload = {
    v: 1,
    type: 'mergemark.certificate',
    id,
    issuer: 'Mergemark',
    subject: { login: data.login, github_id: data.github_id },
    issued_at: issuedAt,
    specimen,
    claim,
    score: {
      total: score.total,
      max: score.max,
      tier: score.tier,
      components: {
        volume: score.components.volume.points,
        breadth: score.components.breadth.points,
        consistency: score.components.consistency.points,
        recency: score.components.recency.points,
      },
    },
    evidence: {
      source: 'GitHub public search API',
      query: buildSearchQuery(data.login),
      total_found: data.total_found,
      counted: score.stats.counted,
      repositories: score.stats.repos,
      owners: score.stats.owners,
      first_merged_at: score.stats.firstMergedAt,
      last_merged_at: score.stats.lastMergedAt,
      fetched_at: data.fetched_at,
      prs_sha256: sha256Hex(prsDigestInput(data.prs)),
    },
    key_id: keys.keyId,
  };
  // The exact string below is what gets signed, stored and later verified.
  const payloadText = JSON.stringify(payload, null, 2);
  const row = {
    id,
    login: data.login,
    login_lower: data.login.toLowerCase(),
    github_id: data.github_id,
    avatar_url: data.avatar_url,
    score: score.total,
    tier: score.tier,
    counted: score.stats.counted,
    repos: score.stats.repos,
    payload: payloadText,
    signature: signText(payloadText),
    key_id: keys.keyId,
    public_key: keys.publicKey,
    prs: data.prs,
    issue_key: issueKey,
    issue_url: claim.issue_url || null,
    specimen,
    issued_at: issuedAt,
  };
  // Upsert: a certificate number is derived from its claim, so writing it again
  // (a concurrent request, or replacing a damaged row) is safe.
  const { data: saved, error } = await supabase.from('certificates').upsert(row, { onConflict: 'id' }).select().single();
  if (error) throw error;
  return saved;
}

async function ensureSpecimen() {
  const existing = await findById(SPECIMEN_ID);
  const intact = verifiedPayload(existing);
  if (intact && intact.specimen === true) return existing;
  const data = await getPrData(SPECIMEN_LOGIN, { freshMs: 24 * 60 * 60 * 1000, staleMs: Infinity });
  return issue({
    id: SPECIMEN_ID,
    data,
    specimen: true,
    issueKey: 'specimen',
    claim: {
      method: 'none',
      note: 'Specimen. Issued without an ownership claim, to demonstrate the format. Not a credential.',
    },
  });
}

async function handleGet(req, res) {
  const { id: rawId, login: rawLogin, q: rawQ } = req.query;

  if (rawId) {
    let id = String(rawId).trim().toUpperCase();
    if (id === 'SPECIMEN') id = SPECIMEN_ID;
    if (!ID_RE.test(id)) {
      return fail(res, 400, 'invalid_id', 'Certificate numbers look like MM-XXXX-XXXX-XXXX.', { field: 'id' });
    }
    const row = id === SPECIMEN_ID ? await ensureSpecimen() : await findById(id);
    if (!row) return fail(res, 404, 'certificate_not_found', `No certificate numbered ${id} has been issued.`);
    let newerId = null;
    const mine = verifiedPayload(row);
    if (mine && !mine.specimen) {
      const { data: others, error } = await supabase
        .from('certificates')
        .select(LIST_COLUMNS)
        .eq('login_lower', mine.subject.login.toLowerCase())
        .order('issued_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      const newest = verifiedSummaries(others).find(
        (c) => !c.specimen && c.login.toLowerCase() === mine.subject.login.toLowerCase(),
      );
      if (newest && newest.id !== mine.id && newest.issued_at > mine.issued_at) newerId = newest.id;
    }
    res.setHeader('Cache-Control', 'public, max-age=30');
    return res.status(200).json({ ...publicCert(row), newer_id: newerId });
  }

  if (rawLogin) {
    const login = String(rawLogin).trim();
    if (!isValidLogin(login)) return fail(res, 400, 'invalid_username', 'That isn\u2019t a valid GitHub username.');
    const { data, error } = await supabase
      .from('certificates')
      .select(LIST_COLUMNS)
      .eq('login_lower', login.toLowerCase())
      .order('issued_at', { ascending: false })
      .limit(10);
    if (error) throw error;
    const certificates = verifiedSummaries(data).filter(
      (c) => !c.specimen && c.login.toLowerCase() === login.toLowerCase(),
    );
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ certificates });
  }

  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
  let query = supabase
    .from('certificates')
    .select(LIST_COLUMNS, { count: 'exact' })
    .eq('specimen', false)
    .order('issued_at', { ascending: false })
    .limit(limit);
  let needle = '';
  const q = String(rawQ || '').trim().replace(/^@/, '');
  if (q) {
    if (!/^[A-Za-z0-9-]{1,39}$/.test(q)) {
      return fail(res, 400, 'invalid_query', 'Search by GitHub username: letters, numbers and hyphens only.', { field: 'q' });
    }
    query = query.ilike('login', `%${q}%`);
    needle = q.toLowerCase();
  }
  const { data, error, count } = await query;
  if (error) throw error;
  const certificates = verifiedSummaries(data).filter((c) => !c.specimen && c.login.toLowerCase().includes(needle));
  const fetched = (data || []).length;
  // Rows that fail verification are not counted; beyond one page, fall back to the database count.
  const total = fetched < limit ? certificates.length : Math.max(certificates.length, count ?? 0);
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({ certificates, total });
}

async function handlePost(req, res) {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const username = String(body.username || '').trim();
  if (!isValidLogin(username)) {
    return fail(res, 400, 'invalid_username', 'That isn\u2019t a valid GitHub username.', { field: 'username' });
  }
  const parsed = parseIssueUrl(body.issue_url);
  if (!parsed) {
    return fail(
      res,
      400,
      'invalid_issue_url',
      'Paste the full issue URL, like https://github.com/you/your-repo/issues/12.',
      { field: 'issue_url' },
    );
  }

  const id = certificateIdFor(parsed.key);
  const already = await findById(id);
  if (already && verifiedPayload(already)) {
    return res.status(200).json({ certificate: publicCert(already), existing: true });
  }

  // 1. Proof of ownership: the issue must have been opened by the account itself.
  const found = await fetchIssue(parsed.owner, parsed.repo, parsed.number, username);
  if (!found) {
    return fail(
      res,
      422,
      'issue_not_found',
      'GitHub has no public issue at that URL. Check the link, and that the repository is public.',
      { field: 'issue_url' },
    );
  }
  if (found.is_pull_request) {
    return fail(res, 422, 'is_pull_request', 'That link is a pull request. Open an issue instead.', { field: 'issue_url' });
  }
  if (String(found.author).toLowerCase() !== username.toLowerCase()) {
    return fail(
      res,
      422,
      'author_mismatch',
      `That issue was opened by @${found.author}, not @${username}. Open it while signed in to GitHub as @${username}.`,
      { field: 'issue_url', issue_author: found.author },
    );
  }
  if (!found.title.toLowerCase().includes(CLAIM_TITLE.toLowerCase())) {
    return fail(
      res,
      422,
      'title_mismatch',
      `The issue title needs to include \u201c${CLAIM_TITLE}\u201d. Edit the title on GitHub, then try again.`,
      { field: 'issue_url' },
    );
  }

  // 2. Evidence: PR data fetched by this server, never taken from the browser.
  const data = await getPrData(username, { freshMs: 30 * 60 * 1000, staleMs: 24 * 60 * 60 * 1000 });
  if (data.prs.length === 0) {
    return fail(
      res,
      422,
      'no_contributions',
      `@${data.login} has no merged pull requests in repositories they don\u2019t own yet, so there is nothing to certify.`,
    );
  }

  // 3. Sign and store.
  const row = await issue({
    id,
    data,
    specimen: false,
    issueKey: parsed.key,
    claim: {
      method: 'github-issue',
      issue_url: found.url || parsed.url,
      issue_author: found.author,
      issue_created_at: found.created_at,
    },
  });
  res.setHeader('Cache-Control', 'no-store');
  return res.status(201).json({ certificate: publicCert(row), existing: false });
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') return await handleGet(req, res);
    if (req.method === 'POST') return await handlePost(req, res);
    return fail(res, 405, 'method_not_allowed', 'Method not allowed');
  } catch (err) {
    const username = (req.body && req.body.username) || SPECIMEN_LOGIN;
    const handled = failFromGitHub(res, err, username);
    if (handled) return handled;
    if (err && err.kind === 'signing_unavailable') {
      return fail(res, 503, 'signing_unavailable', 'The signing key isn\u2019t available on this server right now. Nothing was issued.');
    }
    console.error('API error:', err);
    return fail(res, 500, 'server_error', 'Something went wrong on our side. Nothing was issued \u2014 try again.');
  }
}
