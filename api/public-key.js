import { cors, fail } from '../server/http.js';
import { getKeys } from '../server/signing.js';

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return fail(res, 405, 'method_not_allowed', 'Method not allowed');
  try {
    const keys = getKeys();
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).json({
      algorithm: 'Ed25519',
      key_id: keys.keyId,
      public_key: keys.publicKey,
      public_key_hex: keys.publicKeyHex,
      spki_pem: keys.spkiPem,
      encoding: 'public_key is the raw 32-byte key, base64url. Signatures are base64url over the UTF-8 bytes of the certificate payload.',
    });
  } catch (err) {
    console.error('API error:', err.message);
    return fail(res, 503, 'signing_unavailable', 'The signing key isn\u2019t available on this server right now.');
  }
}
