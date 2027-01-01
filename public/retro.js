/* Makes a phone photo look like it came off a cheap digital camera in 2004: soft, over-flashed, speckled and dated. In black and white, like the band art. */
const N = 480, clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
const canvas = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export async function develop(im, stamp) {
  const W = im.naturalWidth, H = im.naturalHeight, q = Math.min(W, H), c = canvas(N), x = c.getContext('2d', { willReadFrequently: true });
  /* Not many megapixels: shrink it, then blow it back up */
  const s = canvas(250), sx = s.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(im, (W - q) / 2, (H - q) * .35, q, q, 0, 0, 250, 250);
  x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, N, N);
  const px = x.getImageData(0, 0, N, N), a = px.data, src = a.slice();
  /* Speckle comes in blobs, grain in single dots */
  const B = 3, bw = Math.ceil(N / B), blob = Float32Array.from({ length: bw * bw }, () => Math.random() - .5);
  for (let y = 0; y < N; y++) for (let u = 0; u < N; u++) {
    const i = (y * N + u) * 4, X = u / N - .5, Y = y / N - .42, d = X * X + Y * Y, flash = 1.14 - d * 1.75;
    const lum = .3 * src[i] + .59 * src[i + 1] + .11 * src[i + 2], dark = 1 - lum / 255, k = (y / B | 0) * bw + (u / B | 0), g = (Math.random() + Math.random() - 1) * (22 + 30 * dark);
    const v = (lum * flash - 118) * 1.18 + 120; // faded blacks, blown highlights
    a[i] = a[i + 1] = a[i + 2] = clamp(v * .93 + 13 + g + blob[k] * 22 * (.35 + dark));
  }
  x.putImageData(px, 0, 0);
  /* Saved too small, as everything was */
  try { x.drawImage(await load(c.toDataURL('image/jpeg', .34)), 0, 0); } catch {}
  if (stamp) {
    x.font = '700 25px "Courier New",Courier,monospace'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.shadowColor = '#000'; x.shadowBlur = 7; x.fillStyle = '#f4f4f4';
    x.fillText(stamp, N - 20, N - 20); x.shadowBlur = 0;
  }
  return c;
}
/* The week before Download, June 2004 */
export const dateFor = slot => slot === 'face' ? "'04  5 30" : slot === '1' ? "'04  5 31" : "'04  6  " + (slot - 1);
