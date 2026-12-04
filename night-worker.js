// Port of NightRenderer.kt (same algorithm) — runs in a Web Worker
const SCALE = 3, LUT_N = 1024;
const NORMAL = {t0: .30, t1: .46, blur: .40, erode: 0}, THIN = {t0: .20, t1: .36, blur: .32, erode: 2};
const GLOW = [0,0,0,0, .25,70,48,8, .6,170,125,30, 1,245,205,95];
const CALM = [0,0,0,0, .25,70,48,8, .6,150,110,28, 1,215,180,85];
function ramp(st, mul) {
  const lut = new Float32Array(3 * (LUT_N + 1)), k = st.length / 4;
  for (let i = 0; i <= LUT_N; i++) {
    const t = i / LUT_N; let j = 0;
    while (j < k - 2 && t > st[(j + 1) * 4]) j++;
    const t0 = st[j * 4], t1 = st[(j + 1) * 4];
    const f = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0;
    for (let c = 0; c < 3; c++) { const v0 = st[j*4+1+c], v1 = st[(j+1)*4+1+c]; lut[i*3+c] = (v0 + (v1 - v0) * f) * mul; }
  }
  return lut;
}
const GLOW_LUT = ramp(GLOW, 1), CALM_LUT = ramp(CALM, .8);
const sstep = (x, a, b) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const to255 = v => { const r = (v + .5) | 0; return r < 0 ? 0 : r > 255 ? 255 : r; };
const bil = (p00, p01, p10, p11, sh, fx, fy) => {
  const a = ((p00 >> sh) & 255) * (1 - fx) + ((p01 >> sh) & 255) * fx;
  const b = ((p10 >> sh) & 255) * (1 - fx) + ((p11 >> sh) & 255) * fx;
  return a * (1 - fy) + b * fy;
};
function boxMorph(mask, w, h, r, dilate) {
  const full = (2 * r + 1) ** 2, tmp = new Int32Array(w * h), row = new Int32Array(w + 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) row[x + 1] = row[x] + mask[y * w + x];
    for (let x = 0; x < w; x++) tmp[y * w + x] = row[Math.min(w - 1, x + r) + 1] - row[Math.max(0, x - r)];
  }
  const out = new Uint8Array(w * h), col = new Int32Array(h + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) col[y + 1] = col[y] + tmp[y * w + x];
    for (let y = 0; y < h; y++) {
      const s = col[Math.min(h - 1, y + r) + 1] - col[Math.max(0, y - r)];
      out[y * w + x] = dilate ? (s > 0 ? 1 : 0) : (s === full ? 1 : 0);
    }
  }
  return out;
}
function findZone(lum, w, h, erode) {
  const n = w * h, paper = new Uint8Array(n), seen = new Uint8Array(n), big = new Uint8Array(n);
  for (let i = 0; i < n; i++) paper[i] = lum[i] > 215 ? 1 : 0;
  const stack = new Int32Array(n), comp = new Int32Array(n), limit = .04 * n;
  for (let s = 0; s < n; s++) {
    if (!paper[s] || seen[s]) continue;
    let sp = 0, cnt = 0; stack[sp++] = s; seen[s] = 1;
    while (sp > 0) {
      const p = stack[--sp]; comp[cnt++] = p;
      const x = p % w, y = (p / w) | 0;
      if (x > 0 && paper[p-1] && !seen[p-1]) { seen[p-1] = 1; stack[sp++] = p-1; }
      if (x < w-1 && paper[p+1] && !seen[p+1]) { seen[p+1] = 1; stack[sp++] = p+1; }
      if (y > 0 && paper[p-w] && !seen[p-w]) { seen[p-w] = 1; stack[sp++] = p-w; }
      if (y < h-1 && paper[p+w] && !seen[p+w]) { seen[p+w] = 1; stack[sp++] = p+w; }
    }
    if (cnt > limit) for (let i = 0; i < cnt; i++) big[comp[i]] = 1;
  }
  const closed = boxMorph(boxMorph(big, w, h, 4, true), w, h, 4, false);
  const outside = new Uint8Array(n); let sp = 0;
  const push = p => { if (!closed[p] && !outside[p]) { outside[p] = 1; stack[sp++] = p; } };
  for (let x = 0; x < w; x++) { push(x); push((h-1)*w + x); }
  for (let y = 0; y < h; y++) { push(y*w); push(y*w + w - 1); }
  while (sp > 0) {
    const p = stack[--sp], x = p % w, y = (p / w) | 0;
    if (x > 0) push(p-1); if (x < w-1) push(p+1); if (y > 0) push(p-w); if (y < h-1) push(p+w);
  }
  let zone = new Uint8Array(n);
  for (let i = 0; i < n; i++) zone[i] = outside[i] ? 0 : 1;
  for (let e = 0; e < erode; e++) {
    const nx = new Uint8Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = y*w + x;
      nx[p] = zone[p] && x > 0 && zone[p-1] && x < w-1 && zone[p+1] && y > 0 && zone[p-w] && y < h-1 && zone[p+w] ? 1 : 0;
    }
    zone = nx;
  }
  return zone;
}
function kernel(sigma) {
  const r = Math.max(1, Math.ceil(3 * sigma)), k = new Float32Array(2 * r + 1); let sum = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + r] = v; sum += v; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  return k;
}
function gaussian(a, w, h, sigma) {
  const k = kernel(sigma), r = k.length >> 1, tmp = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const b = y * w;
    for (let x = 0; x < w; x++) { let acc = 0;
      for (let j = -r; j <= r; j++) acc += a[b + Math.min(w-1, Math.max(0, x + j))] * k[j + r];
      tmp[b + x] = acc; } }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) { let acc = 0;
      for (let j = -r; j <= r; j++) acc += tmp[Math.min(h-1, Math.max(0, y + j)) * w + x] * k[j + r];
      a[y * w + x] = acc; }
}
function cubic(t) {
  const x = t < 0 ? -t : t, a = -.5;
  return x < 1 ? ((a + 2) * x - (a + 3)) * x * x + 1 : x < 2 ? (((x - 5) * x + 8) * x - 4) * a : 0;
}
function resizeCubic(src, w, h, nw, nh) {
  const idx = new Int32Array(nw * 4), wt = new Float32Array(nw * 4);
  for (let x = 0; x < nw; x++) {
    const c = (x + .5) * w / nw - .5, f = Math.floor(c); let sum = 0;
    for (let t = 0; t < 4; t++) { const p = f - 1 + t, v = cubic(c - p); idx[x*4+t] = Math.min(w-1, Math.max(0, p)); wt[x*4+t] = v; sum += v; }
    for (let t = 0; t < 4; t++) wt[x*4+t] /= sum;
  }
  const mid = new Float32Array(nw * h);
  for (let y = 0; y < h; y++) { const sb = y*w, mb = y*nw;
    for (let x = 0; x < nw; x++) { const o = x*4;
      mid[mb+x] = src[sb+idx[o]]*wt[o] + src[sb+idx[o+1]]*wt[o+1] + src[sb+idx[o+2]]*wt[o+2] + src[sb+idx[o+3]]*wt[o+3]; } }
  const out = new Float32Array(nw * nh), iy = new Int32Array(4), wy = new Float32Array(4);
  for (let y = 0; y < nh; y++) {
    const c = (y + .5) * h / nh - .5, f = Math.floor(c); let sum = 0;
    for (let t = 0; t < 4; t++) { const p = f - 1 + t, v = cubic(c - p); iy[t] = Math.min(h-1, Math.max(0, p)) * nw; wy[t] = v; sum += v; }
    for (let t = 0; t < 4; t++) wy[t] /= sum;
    const ob = y * nw;
    for (let x = 0; x < nw; x++) {
      let v = mid[iy[0]+x]*wy[0] + mid[iy[1]+x]*wy[1] + mid[iy[2]+x]*wy[2] + mid[iy[3]+x]*wy[3];
      out[ob+x] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
  return out;
}
function render(rgba, w, h, thin, style) {
  const st = thin ? THIN : NORMAL, n = w * h, s = SCALE;
  const src = new Int32Array(n), lum = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const r = rgba[i*4], g = rgba[i*4+1], b = rgba[i*4+2];
    src[i] = (255 << 24) | (r << 16) | (g << 8) | b;
    lum[i] = ((r * 299 + g * 587 + b * 114) / 1000) | 0;
  }
  const zone = findZone(lum, w, h, st.erode), zoneF = new Float32Array(n);
  for (let i = 0; i < n; i++) zoneF[i] = zone[i];
  gaussian(zoneF, w, h, .125 * s);
  const bw = w * s, bh = h * s, lumF = new Float32Array(n);
  for (let i = 0; i < n; i++) lumF[i] = lum[i];
  const big = resizeCubic(lumF, w, h, bw, bh), blurred = big.slice();
  gaussian(blurred, bw, bh, s * st.blur);
  const xi0 = new Int32Array(bw), xi1 = new Int32Array(bw), xf = new Float32Array(bw);
  for (let x = 0; x < bw; x++) {
    const c = (x + .5) / s - .5, f = Math.floor(c);
    xi0[x] = Math.min(w-1, Math.max(0, f)); xi1[x] = Math.min(w-1, Math.max(0, f + 1)); xf[x] = c - f;
  }
  const lut = style === 2 ? GLOW_LUT : style === 4 ? CALM_LUT : null;
  const out = new Uint32Array(bw * bh), t0 = st.t0, t1 = st.t1;
  for (let y = 0; y < bh; y++) {
    const c = (y + .5) / s - .5, f = Math.floor(c);
    const y0 = Math.min(h-1, Math.max(0, f)) * w, y1 = Math.min(h-1, Math.max(0, f + 1)) * w, yf = c - f, ro = y * bw;
    for (let x = 0; x < bw; x++) {
      const a = xi0[x], b = xi1[x], fx = xf[x];
      const top = zoneF[y0+a]*(1-fx) + zoneF[y0+b]*fx, bot = zoneF[y1+a]*(1-fx) + zoneF[y1+b]*fx;
      const z = top*(1-yf) + bot*yf, i = ro + x;
      let r = 0, g = 0, bl = 0;
      if (z > .001) { const ink = sstep(1 - blurred[i] / 255, t0, t1) * 255 * z; r = g = bl = ink; }
      const fz = 1 - z;
      if (fz > .001) {
        const l = big[i], dark = 1 - l / 255; let fr, fg, fb;
        if (style === 1) {
          const keep = (1 - sstep(l, 185, 252)) * .95;
          const p00 = src[y0+a], p01 = src[y0+b], p10 = src[y1+a], p11 = src[y1+b];
          fr = bil(p00,p01,p10,p11,16,fx,yf)*keep; fg = bil(p00,p01,p10,p11,8,fx,yf)*keep; fb = bil(p00,p01,p10,p11,0,fx,yf)*keep;
        } else if (style === 2 || style === 4) {
          let t = sstep(dark, .06, .75); if (style === 4) t *= .7;
          const k = Math.min(LUT_N, Math.max(0, (t * LUT_N + .5) | 0)) * 3;
          fr = lut[k]; fg = lut[k+1]; fb = lut[k+2];
        } else if (style === 3) {
          const p00 = src[y0+a], p01 = src[y0+b], p10 = src[y1+a], p11 = src[y1+b];
          const rr = bil(p00,p01,p10,p11,16,fx,yf), bb = bil(p00,p01,p10,p11,0,fx,yf);
          const warm = Math.min(1, Math.max(0, (rr - bb) / 70)), ti = sstep(dark, .05, .8) * .95;
          fr = (235*warm + 190*(1-warm)) * ti; fg = (190*warm + 198*(1-warm)) * ti; fb = (85*warm + 222*(1-warm)) * ti;
        } else {
          const o = sstep(dark, .08, .42); fr = 112 * o; fg = 80 * o; fb = 18 * o;
        }
        r += fr * fz; g += fg * fz; bl += fb * fz;
      }
      out[i] = (255 << 24) | (to255(bl) << 16) | (to255(g) << 8) | to255(r); // little-endian RGBA
    }
  }
  return {buf: out.buffer, w: bw, h: bh};
}
onmessage = e => {
  const {id, rgba, w, h, thin, style} = e.data;
  try { const r = render(rgba, w, h, thin, style); postMessage({id, ...r}, [r.buf]); }
  catch (err) { postMessage({id, error: String(err)}); }
};
