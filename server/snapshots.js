import supabase from '../api/db-client.js';
import { computeScore } from '../shared/scoring.js';
import { fetchMergedExternalPrs } from './github.js';
import { macEquals, macHex } from './signing.js';

// Cached snapshots feed certificate issuance, so a row is only trusted if it
// carries a MAC made with a server-side secret. A row written or edited by
// anything other than this server fails the check and is treated as a miss.
function canonical(snap) {
  return [
    'mergemark.snapshot.v1',
    snap.login,
    String(snap.github_id ?? ''),
    String(snap.avatar_url ?? ''),
    String(snap.total_found),
    snap.fetched_at,
    ...snap.prs.map((p) => JSON.stringify([p.repo, p.number, p.title, p.url, p.created_at, p.merged_at])),
  ].join('\n');
}

function fromRow(row, loginLower) {
  const box = row && row.prs;
  if (!box || typeof box !== 'object' || Array.isArray(box) || !Array.isArray(box.items) || typeof box.mac !== 'string') {
    return null;
  }
  const fetchedMs = Date.parse(row.fetched_at);
  if (!Number.isFinite(fetchedMs) || typeof row.login !== 'string') return null;
  const snap = {
    login: row.login,
    github_id: row.github_id,
    avatar_url: row.avatar_url,
    total_found: row.total_found,
    prs: box.items,
    fetched_at: new Date(fetchedMs).toISOString(),
  };
  if (snap.login.toLowerCase() !== loginLower) return null;
  try {
    if (!macEquals(macHex(canonical(snap)), box.mac)) return null;
  } catch {
    return null;
  }
  return snap;
}

async function loadSnapshot(loginLower) {
  try {
    const { data, error } = await supabase
      .from('score_snapshots')
      .select('*')
      .eq('login_lower', loginLower)
      .maybeSingle();
    if (error) throw error;
    return fromRow(data, loginLower);
  } catch (err) {
    console.error('snapshot read failed:', err.message);
    return null;
  }
}

async function saveSnapshot(snap) {
  try {
    const score = computeScore(snap.prs, { asOf: snap.fetched_at, totalFound: snap.total_found });
    const { error } = await supabase.from('score_snapshots').upsert(
      {
        login_lower: snap.login.toLowerCase(),
        login: snap.login,
        github_id: snap.github_id,
        avatar_url: snap.avatar_url,
        total_found: snap.total_found,
        counted: snap.prs.length,
        score: score.total,
        tier: score.tier,
        prs: { mac: macHex(canonical(snap)), items: snap.prs },
        fetched_at: snap.fetched_at,
      },
      { onConflict: 'login_lower' },
    );
    if (error) throw error;
  } catch (err) {
    console.error('snapshot write failed:', err.message);
  }
}

/**
 * Server-fetched PR data for a login, cached in Postgres.
 *  - younger than `freshMs`: served from cache
 *  - otherwise refetched from GitHub; if GitHub rate-limits us, a cached copy
 *    younger than `staleMs` is served instead and flagged `stale`.
 */
export async function getPrData(login, { freshMs, staleMs }) {
  const cached = await loadSnapshot(login.toLowerCase());
  const age = cached ? Date.now() - Date.parse(cached.fetched_at) : Infinity;
  if (cached && age >= 0 && age < freshMs) {
    return { ...cached, cached: true, stale: false };
  }
  try {
    const fresh = await fetchMergedExternalPrs(login);
    await saveSnapshot(fresh);
    return { ...fresh, cached: false, stale: false };
  } catch (err) {
    if (err.kind === 'rate_limited' && cached && age >= 0 && age < staleMs) {
      return { ...cached, cached: true, stale: true };
    }
    throw err;
  }
}
