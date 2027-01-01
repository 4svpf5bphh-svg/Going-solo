import { Band } from './band.js';
import { Keys } from './push.js';
export { Band, Keys };

const ID = /^[a-z]{8}$/;
const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
const makeId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => 'abcdefghjkmnpqrstuvwxyz'[b % 23]).join('');

export default {
  async fetch(req, env) {
    const url = new URL(req.url), part = url.pathname.split('/').filter(Boolean); // api, band, id, action, extra
    if (url.pathname === '/api/key') return json({ key: await env.KEYS.getByName('vapid').pub() });
    if (part[0] !== 'api' || part[1] !== 'band') return json({ say: 'Nothing here.' }, 404);
    /* Only our own pages may change anything */
    const from = req.headers.get('origin');
    if (from && from !== url.origin) return json({ say: 'Nope.' }, 403);
    if (part.length === 2 && req.method === 'POST') {
      const ok = await env.NEW_BANDS?.limit({ key: req.headers.get('cf-connecting-ip') || 'local' });
      if (ok && !ok.success) return json({ say: 'That\u2019s a lot of bands. Wait a minute and try again.' }, 429);
      const id = makeId(); return env.BAND.getByName(id).fetch(new Request(`${url.origin}/api/band/${id}/create`, req));
    }
    if (!ID.test(part[2] || '')) return json({ say: 'That band has split up.' }, 404);
    return env.BAND.getByName(part[2]).fetch(req);
  }
};
