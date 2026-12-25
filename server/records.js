import { avatarFor } from '../shared/scoring.js';
import { verifyText } from './signing.js';

/**
 * The database is treated as untrusted storage. A certificate row counts only
 * if its payload carries this server's signature; everything shown in lists
 * and badges is then read from that signed payload, never from loose columns.
 */
export function verifiedPayload(row) {
  if (!row || typeof row.payload !== 'string' || typeof row.signature !== 'string') return null;
  if (!verifyText(row.payload, row.signature)) return null;
  try {
    const p = JSON.parse(row.payload);
    if (
      p &&
      p.type === 'mergemark.certificate' &&
      p.id === row.id &&
      p.subject &&
      typeof p.subject.login === 'string' &&
      p.score &&
      Number.isFinite(p.score.total) &&
      p.evidence
    ) {
      return p;
    }
  } catch {
    // fall through
  }
  return null;
}

export function summaryOf(p) {
  return {
    id: p.id,
    login: p.subject.login,
    avatar_url: avatarFor(p.subject.login, p.subject.github_id),
    score: p.score.total,
    tier: p.score.tier,
    counted: p.evidence.counted,
    repos: p.evidence.repositories,
    issued_at: p.issued_at,
    specimen: Boolean(p.specimen),
  };
}
