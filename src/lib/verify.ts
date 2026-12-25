// In-browser certificate verification. Everything here runs on the visitor's
// device: Ed25519 via @noble/ed25519, hashing via WebCrypto.
import * as ed from '@noble/ed25519';
import { KEY_ID_PREFIX, computeScore, prsDigestInput } from '../../shared/scoring.js';
import type { CertPayload, CertificateRecord, PublicKeyInfo } from './types';

export type CheckStatus = 'pending' | 'pass' | 'fail' | 'unknown';
export type CheckId = 'signature' | 'key' | 'digest' | 'score';

export interface Check {
  id: CheckId;
  label: string;
  status: CheckStatus;
  detail: string;
}

export const PENDING_CHECKS: Check[] = [
  { id: 'signature', label: 'Signature', status: 'pending', detail: 'Checking the Ed25519 signature\u2026' },
  { id: 'key', label: 'Signing key', status: 'pending', detail: 'Comparing with the published key\u2026' },
  { id: 'digest', label: 'Evidence digest', status: 'pending', detail: 'Hashing the pull request list\u2026' },
  { id: 'score', label: 'Score arithmetic', status: 'pending', detail: 'Recomputing the score\u2026' },
];

export function hasWebCrypto(): boolean {
  return typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.subtle !== 'undefined';
}

export function b64urlToBytes(s: string): Uint8Array<ArrayBuffer> {
  const clean = s.trim().replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

export async function sha256Hex(data: string | Uint8Array<ArrayBuffer>): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function keyIdFor(publicKey: string): Promise<string> {
  return KEY_ID_PREFIX + (await sha256Hex(b64urlToBytes(publicKey))).slice(0, 16);
}

/** True only if `signature` is a valid Ed25519 signature of the exact payload text. */
export async function verifySignature(payloadText: string, signature: string, publicKey: string): Promise<boolean> {
  if (!hasWebCrypto()) throw new Error('webcrypto_unavailable');
  let sig: Uint8Array<ArrayBuffer>;
  let pub: Uint8Array<ArrayBuffer>;
  try {
    sig = b64urlToBytes(signature);
    pub = b64urlToBytes(publicKey);
  } catch {
    return false;
  }
  if (sig.length !== 64 || pub.length !== 32) return false;
  try {
    return await ed.verifyAsync(sig, new TextEncoder().encode(payloadText), pub);
  } catch {
    return false;
  }
}

export function parsePayload(text: string): CertPayload | null {
  try {
    const p = JSON.parse(text) as CertPayload;
    if (
      p &&
      p.type === 'mergemark.certificate' &&
      typeof p.id === 'string' &&
      p.subject &&
      typeof p.subject.login === 'string' &&
      p.score &&
      typeof p.score.total === 'number' &&
      p.score.components &&
      p.evidence &&
      typeof p.evidence.prs_sha256 === 'string' &&
      p.claim
    ) {
      return p;
    }
    return null;
  } catch {
    return null;
  }
}

function short(id: string): string {
  return id.length > 28 ? `${id.slice(0, 27)}\u2026` : id;
}

export async function runChecks(
  cert: CertificateRecord,
  payload: CertPayload,
  published: PublicKeyInfo | null,
): Promise<Check[]> {
  if (!hasWebCrypto()) {
    return PENDING_CHECKS.map((c) => ({
      ...c,
      status: 'unknown' as const,
      detail: 'This browser context has no WebCrypto (it needs HTTPS), so nothing could be checked here.',
    }));
  }

  const checks: Check[] = [];

  // 1. Signature, against the key the site publishes. The key stored next to the
  // certificate is never trusted for this: without the published key it stays unchecked.
  if (!published) {
    checks.push({
      id: 'signature',
      label: 'Signature',
      status: 'unknown',
      detail: 'Mergemark\u2019s published key could not be fetched, so the signature has not been checked. Reload to try again.',
    });
  } else if (payload.id !== cert.id) {
    checks.push({
      id: 'signature',
      label: 'Signature',
      status: 'fail',
      detail: `This record holds certificate ${payload.id}, not ${cert.id}. It does not belong at this address.`,
    });
  } else {
    const signatureOk = await verifySignature(cert.payload, cert.signature, published.public_key);
    checks.push({
      id: 'signature',
      label: 'Signature',
      status: signatureOk ? 'pass' : 'fail',
      detail: signatureOk
        ? 'The Ed25519 signature matches the signed payload byte for byte.'
        : 'The signature does not match this payload. The certificate has been altered or was not signed by Mergemark\u2019s key.',
    });
  }

  // 2. Key identity.
  if (!published) {
    checks.push({
      id: 'key',
      label: 'Signing key',
      status: 'unknown',
      detail: 'The published key could not be fetched, so the signing key could not be confirmed.',
    });
  } else {
    const computedId = await keyIdFor(published.public_key);
    const keyOk = computedId === payload.key_id && published.public_key === cert.public_key;
    checks.push({
      id: 'key',
      label: 'Signing key',
      status: keyOk ? 'pass' : 'fail',
      detail: keyOk
        ? `Signed with ${short(payload.key_id)}, the key Mergemark publishes at /api/public-key.`
        : `The payload names key ${short(payload.key_id)}, but Mergemark currently publishes ${short(computedId)}.`,
    });
  }

  // 3. The PR list shown on the page is the one covered by the signature.
  const digest = await sha256Hex(prsDigestInput(cert.prs));
  const digestOk = digest === payload.evidence.prs_sha256 && cert.prs.length === payload.evidence.counted;
  checks.push({
    id: 'digest',
    label: 'Evidence digest',
    status: digestOk ? 'pass' : 'fail',
    detail: digestOk
      ? `SHA-256 of the ${cert.prs.length} listed pull requests equals the digest inside the signed payload.`
      : 'The pull request list does not hash to the digest in the signed payload. The list has been changed.',
  });

  // 4. The score follows from that list under the published rules.
  const re = computeScore(cert.prs, { asOf: payload.evidence.fetched_at, totalFound: payload.evidence.total_found });
  const c = payload.score.components;
  const scoreOk =
    re.total === payload.score.total &&
    re.tier === payload.score.tier &&
    re.components.volume.points === c.volume &&
    re.components.breadth.points === c.breadth &&
    re.components.consistency.points === c.consistency &&
    re.components.recency.points === c.recency;
  checks.push({
    id: 'score',
    label: 'Score arithmetic',
    status: scoreOk ? 'pass' : 'fail',
    detail: scoreOk
      ? `Recomputing from the listed pull requests gives ${re.total} (${re.tier}), exactly as signed.`
      : `Recomputing from the listed pull requests gives ${re.total}, but the payload says ${payload.score.total}.`,
  });

  return checks;
}

export type Overall = 'pending' | 'pass' | 'fail' | 'incomplete';

export function overallStatus(checks: Check[]): Overall {
  if (checks.some((c) => c.status === 'fail')) return 'fail';
  if (checks.some((c) => c.status === 'pending')) return 'pending';
  if (checks.some((c) => c.status === 'unknown')) return 'incomplete';
  return 'pass';
}
