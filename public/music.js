/* Background music. One tune at a time, quietly, and never before the first tap, because phones don't allow it.
   Each file plays from the top, then goes round between its two loop points (seconds), which line up on the beat, so you can't hear the join. */
const TUNES = { // from, to, how loud
  title: [16.8833, 40.8832, .4], van: [24.1177, 58.4034, .32], gig: [2.0682, 57.4532, .32], late: [5.4761, 57.6499, .28],
  press: [22.9086, 48.5085, .32], win: [3.6989, 57.0322, .42], flop: [23.269, 50.9613, .38]
};
let ctx = null, on = true, want = '', playing = null, loading = '';

const halt = (p, secs) => { const t = ctx.currentTime; p.g.gain.cancelScheduledValues(t); p.g.gain.setValueAtTime(p.g.gain.value, t); p.g.gain.linearRampToValueAtTime(0, t + secs); p.src.stop(t + secs + .05); };
const hush = secs => { if (playing) { halt(playing, secs); playing = null; } };
async function start() {
  if (!ctx || !on || !want || document.hidden || playing?.name === want || loading === want) return;
  const name = want; loading = name;
  try {
    const r = await fetch('/music/' + name + '.mp3'); if (!r.ok) throw Error(r.status);
    const buf = await ctx.decodeAudioData(await r.arrayBuffer());
    if (name !== want || !on) return; // they've moved on
    hush(.9);
    const [a, b, vol] = TUNES[name], src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
    src.buffer = buf; src.loop = true; src.loopStart = a; src.loopEnd = b; src.connect(g).connect(ctx.destination);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .6); src.start(); playing = { name, src, g };
  } catch (e) { console.warn('No music', e); } // the game goes on without it
  finally { if (loading === name) loading = ''; }
}
const wake = () => { if (ctx && on && !document.hidden && ctx.state !== 'running') ctx.resume().catch(() => {}); };
function tap() {
  if (!on) return;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    /* On iPhones: obey the silent switch, and leave their own music playing */
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch {}
    ctx = new C();
  }
  wake(); start();
}
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, tap, { passive: true });
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else { wake(); start(); } });

export default {
  /* Which tune suits this screen. An empty name leaves the last one playing */
  suits(name) { if (!name || name === want) return; want = name; start(); },
  get on() { return on; },
  turn(x) { on = x; if (!on && ctx) hush(.25); }, // turning it on is a tap, so that starts it,
  get now() { return playing && ctx.state === 'running' ? playing.name : ''; }
};
