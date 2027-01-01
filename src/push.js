/* Web Push: encrypts a note for one phone (RFC 8291) and signs it as coming from us (VAPID, RFC 8292). */
import { DurableObject } from 'cloudflare:workers';
const te = new TextEncoder(), P256 = { name: 'ECDH', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', namedCurve: 'P-256' };
export const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const hkdf = async (salt, key, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']), n * 8));

/* The game's one signing key. Made on first use and never leaves Cloudflare. */
export class Keys extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.k = await ctx.storage.get('vapid'); if (this.k) return;
      const p = await crypto.subtle.generateKey(SIGN, true, ['sign', 'verify']);
      this.k = { pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), jwk: await crypto.subtle.exportKey('jwk', p.privateKey) }; await ctx.storage.put('vapid', this.k);
    });
  }
  pub() { return this.k.pub; }
  async sign(aud, sub) {
    const head = b64(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64(te.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 43200, sub })));
    const key = await crypto.subtle.importKey('jwk', this.k.jwk, SIGN, false, ['sign']);
    return `vapid t=${head}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(head)))}, k=${this.k.pub}`;
  }
}

/* We only ever post to the real push services, whatever address a phone gives us */
const HOSTS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
export function goodSub(s, env) {
  try {
    const u = new URL(s.endpoint); if (s.endpoint.length > 1024) return false;
    if (!(u.protocol === 'https:' && !u.port && HOSTS.test(u.hostname)) && !(env.PUSH_TEST && u.origin === env.PUSH_TEST)) return false;
    return unb64(s.p256dh).length === 65 && unb64(s.auth).length === 16;
  } catch { return false; }
}
export async function seal(text, sub) {
  const ua = unb64(sub.p256dh), auth = unb64(sub.auth), salt = crypto.getRandomValues(new Uint8Array(16)), me = await crypto.subtle.generateKey(P256, true, ['deriveBits']);
  const mine = new Uint8Array(await crypto.subtle.exportKey('raw', me.publicKey)), them = await crypto.subtle.importKey('raw', ua, P256, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: them }, me.privateKey, 256));
  const ikm = await hkdf(auth, secret, join(te.encode('WebPush: info\0'), ua, mine), 32), key = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']), join(te.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, 65]), mine, body);
}
/* Returns the push service's answer: 201 is good, 404 and 410 mean the phone has gone */
export async function push(env, sub, note, from) {
  const aud = new URL(sub.endpoint).origin, authorization = await env.KEYS.getByName('vapid').sign(aud, from);
  const r = await fetch(sub.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000), headers: { authorization, ttl: '86400', urgency: 'high', topic: note.id, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream' }, body: await seal(JSON.stringify(note), sub) });
  await r.body?.cancel(); return r.status;
}
