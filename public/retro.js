/* Makes a phone photo look like it came off a cheap digital camera in 2004: soft, over-flashed, speckled and dated. */
const N = 480, clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
const canvas = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export async function develop(im, stamp) {
  const W = im.naturalWidth, H = im.naturalHeight, q = Math.min(W, H), c = canvas(N), x = c.getContext('2d', { willReadFrequently: true });
  /* Not many megapixels: shrink it, then blow it back up */
  const s = canvas(250), sx = s.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(im, (W - q) / 2, (H - q) * .35, q, q, 0, 0, 250, 250);
  x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, N, N);
  const px = x.getImageData(0, 0, N, N), a = px.data, src = a.slice();
  /* Colour speckle comes in blobs, grain in single dots */
  const B = 3, bw = Math.ceil(N / B), blob = Float32Array.from({ length: bw * bw * 2 }, () => Math.random() - .5);
  for (let y = 0; y < N; y++) for (let u = 0; u < N; u++) {
    const i = (y * N + u) * 4, X = u / N - .5, Y = y / N - .42, d = X * X + Y * Y, flash = 1.24 - d * 1.75;
    const red = src[(y * N + Math.min(N - 1, u + 1)) * 4], blue = src[(y * N + Math.max(0, u - 1)) * 4 + 2]; // cheap lens: the colours don't quite line up
    const lum = .3 * src[i] + .59 * src[i + 1] + .11 * src[i + 2], dark = 1 - lum / 255, k = ((y / B | 0) * bw + (u / B | 0)) * 2, g = (Math.random() + Math.random() - 1) * (22 + 30 * dark);
    const tone = v => { v = (v * .88 + lum * .12) * flash; v = (v - 118) * 1.26 + 124; return v * .93 + 13; }; // faded blacks, blown highlights
    a[i] = clamp(tone(red) + 7 + g + blob[k] * 34 * (.35 + dark));
    a[i + 1] = clamp(tone(src[i + 1]) + 3 + g);
    a[i + 2] = clamp(tone(blue) - 9 + g + blob[k + 1] * 42 * (.35 + dark));
  }
  x.putImageData(px, 0, 0);
  /* Saved too small, as everything was */
  try { x.drawImage(await load(c.toDataURL('image/jpeg', .34)), 0, 0); } catch {}
  if (stamp) {
    x.font = '700 25px "Courier New",Courier,monospace'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.shadowColor = '#ff4a00'; x.shadowBlur = 7; x.fillStyle = '#ffa227';
    x.fillText(stamp, N - 20, N - 20); x.shadowBlur = 0;
  }
  return c;
}
/* The week before Download, June 2004 */
export const dateFor = slot => slot === 'face' ? "'04  5 30" : slot === '1' ? "'04  5 31" : "'04  6  " + (slot - 1);
