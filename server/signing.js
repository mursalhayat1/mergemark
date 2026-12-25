import crypto from 'node:crypto';
import { KEY_ID_PREFIX } from '../shared/scoring.js';

const PKCS8_ED25519_PREFIX = Buffer.from('302e020100300506032b657004220420', 'hex');
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

let cached = null;

// The 32-byte Ed25519 seed never leaves the server. It comes from a dedicated
// secret when one is configured, otherwise it is derived (HMAC-SHA256, one-way)
// from the server-only service credential. There is deliberately no fallback
// key: without secret material, signing fails loudly.
function seed() {
  const explicit = process.env.MERGEMARK_SIGNING_SEED;
  if (explicit && explicit.length >= 16) {
    return crypto.createHash('sha256').update(`mergemark/seed/v1:${explicit}`).digest();
  }
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || base.length < 20) {
    const err = new Error('Signing key is not configured on this server');
    err.kind = 'signing_unavailable';
    throw err;
  }
  return crypto.createHmac('sha256', base).update('mergemark/ed25519/v1').digest();
}

export function getKeys() {
  if (cached) return cached;
  const s = seed();
  const privateKey = crypto.createPrivateKey({
    key: Buffer.concat([PKCS8_ED25519_PREFIX, s]),
    format: 'der',
    type: 'pkcs8',
  });
  const publicKeyObject = crypto.createPublicKey(privateKey);
  const spki = publicKeyObject.export({ type: 'spki', format: 'der' });
  const raw = spki.subarray(spki.length - 32);
  const keyId = KEY_ID_PREFIX + crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16);
  cached = {
    privateKey,
    publicKeyObject,
    macSecret: crypto.createHmac('sha256', s).update('mergemark/snapshot-mac/v1').digest(),
    idSecret: crypto.createHmac('sha256', s).update('mergemark/certificate-id/v1').digest(),
    publicKey: raw.toString('base64url'),
    publicKeyHex: raw.toString('hex'),
    spkiPem: publicKeyObject.export({ type: 'spki', format: 'pem' }).toString(),
    keyId,
  };
  return cached;
}

/** Ed25519 signature (base64url) over the UTF-8 bytes of `text`. */
export function signText(text) {
  const { privateKey } = getKeys();
  return crypto.sign(null, Buffer.from(text, 'utf8'), privateKey).toString('base64url');
}

/** True if `signature` is this server's signature over `text`. */
export function verifyText(text, signature) {
  try {
    const sig = Buffer.from(String(signature), 'base64url');
    if (sig.length !== 64) return false;
    return crypto.verify(null, Buffer.from(String(text), 'utf8'), getKeys().publicKeyObject, sig);
  } catch {
    return false;
  }
}

/** Keyed MAC used to authenticate cached rows, so cached data can't be forged in the database. */
export function macHex(text) {
  return crypto.createHmac('sha256', getKeys().macSecret).update(text, 'utf8').digest('hex');
}

export function macEquals(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function sha256Hex(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

/** One issue always maps to the same certificate number, so a claim can't be issued twice. */
export function certificateIdFor(issueKey) {
  const { idSecret } = getKeys();
  const digest = crypto.createHmac('sha256', idSecret).update(issueKey).digest();
  let bits = 0n;
  for (let i = 0; i < 8; i += 1) bits = (bits << 8n) | BigInt(digest[i]);
  let out = '';
  for (let i = 0; i < 12; i += 1) {
    out += CROCKFORD[Number((bits >> BigInt(59 - i * 5)) & 31n)];
  }
  return `MM-${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8, 12)}`;
}
