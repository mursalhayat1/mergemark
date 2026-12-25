import supabase from './db-client.js';
import { cors } from '../server/http.js';
import { cardSvg, smallBadgeSvg, unknownBadgeSvg } from '../server/badge-svg.js';
import { verifiedPayload, summaryOf } from '../server/records.js';
import { SPECIMEN_ID } from '../shared/scoring.js';

const ID_RE = /^MM-(?:[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}|SPECIMEN)$/;

export default async function handler(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'method_not_allowed' });

  const theme = req.query.theme === 'dark' ? 'dark' : 'light';
  const style = req.query.style === 'small' ? 'small' : 'card';
  let id = String(req.query.id || '').trim().toUpperCase();
  if (id === 'SPECIMEN') id = SPECIMEN_ID;

  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  try {
    let payload = null;
    if (ID_RE.test(id)) {
      const { data, error } = await supabase
        .from('certificates')
        .select('id, payload, signature')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      payload = verifiedPayload(data);
    }
    if (!payload) {
      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.status(200).send(unknownBadgeSvg(theme));
    }
    const cert = summaryOf(payload);
    // Certificates never change after issuance, so badges cache well.
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).send(style === 'small' ? smallBadgeSvg(cert, theme) : cardSvg(cert, theme));
  } catch (err) {
    console.error('API error:', err);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(unknownBadgeSvg(theme));
  }
}
