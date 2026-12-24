// خامات إجرائية (تُولَّد عند التشغيل، بلا ملفات صور خارجية)
import * as THREE from 'three';

let seed = 7;
export function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
export function reseed(s) { seed = s; }

const LAT = 256, lattice = new Float32Array(LAT * LAT);
for (let i = 0; i < lattice.length; i++) lattice[i] = rnd();
const sm = t => t * t * (3 - 2 * t);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => sm(clamp((v - a) / (b - a)));

// ضوضاء قابلة للتكرار بلا حواف ظاهرة: p = عدد الخلايا في البلاطة
function noise(u, v, p, o = 0) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
  const at = (i, j) => lattice[(((((j % p) + p) % p) + o * 17) % LAT) * LAT + (((((i % p) + p) % p) + o * 31) % LAT)];
  const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(u, v, p, oct = 4, o = 0) {
  let s = 0, a = .5, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(u, v, p, o + i); n += a; a *= .5; p *= 2; }
  return s / n;
}

// يبني خامة لون + تضاريس + خشونة من دالة واحدة: f(u,v) => [r,g,b,height,roughness]
function pbr(size, f, bump) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const cC = mk(), cN = mk(), cR = mk();
  const xC = cC.getContext('2d'), xN = cN.getContext('2d'), xR = cR.getContext('2d');
  const iC = xC.createImageData(size, size), iN = xN.createImageData(size, size), iR = xR.createImageData(size, size);
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, k = i * 4, r = f(x / size, y / size);
    iC.data[k] = r[0]; iC.data[k + 1] = r[1]; iC.data[k + 2] = r[2]; iC.data[k + 3] = 255;
    H[i] = r[3];
    iR.data[k] = iR.data[k + 1] = iR.data[k + 2] = r[4] * 255; iR.data[k + 3] = 255;
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const w = (a, b) => H[((b + size) % size) * size + ((a + size) % size)];
    let nx = (w(x - 1, y) - w(x + 1, y)) * bump, ny = (w(x, y + 1) - w(x, y - 1)) * bump;
    const l = 1 / Math.hypot(nx, ny, 1), k = (y * size + x) * 4;
    iN.data[k] = (nx * l * .5 + .5) * 255; iN.data[k + 1] = (ny * l * .5 + .5) * 255; iN.data[k + 2] = (l * .5 + .5) * 255; iN.data[k + 3] = 255;
  }
  xC.putImageData(iC, 0, 0); xN.putImageData(iN, 0, 0); xR.putImageData(iR, 0, 0);
  const t = (c, srgb) => {
    const q = new THREE.CanvasTexture(c); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.anisotropy = 8;
    if (srgb) q.colorSpace = THREE.SRGBColorSpace; return q;
  };
  return { map: t(cC, true), normalMap: t(cN), roughnessMap: t(cR) };
}

const grey = (g, t = [1, 1, 1]) => [g * t[0], g * t[1], g * t[2]];

// كل بلاطة تغطي مسافة بالمتر (انظر SCALE في env.js)
export const asphalt = () => pbr(512, (u, v) => {
  const big = fbm(u, v, 4, 4), grain = fbm(u, v, 128, 2, 5), crack = Math.abs(fbm(u, v, 5, 4, 9) - .5);
  const c = crack < .0035 && big > .58 ? .55 : 1;
  const g = (74 + big * 38 + grain * 44) * c;
  return [...grey(g, [1, .985, .96]), grain * .8 + (c < 1 ? -.6 : 0), .82 + grain * .16 - big * .06];
}, 1.6);

export const paving = () => pbr(512, (u, v) => {
  const n = 4, row = Math.floor(v * n), uu = u * n + (row % 2) * .5, fx = uu - Math.floor(uu), fy = v * n - row;
  const e = Math.min(fx, 1 - fx, fy, 1 - fy), joint = smooth(.012, .035, e);
  const id = lattice[((Math.floor(uu) % n) * 13 + row * 57) % 9999];
  const d = fbm(u, v, 6, 4, 2), gr = fbm(u, v, 90, 2, 3);
  const g = (128 + id * 26 + d * 34 + gr * 24) * (.5 + .5 * joint);
  return [...grey(g, [1, .95, .87]), joint * .9 + gr * .18, .78 + gr * .15];
}, 2.2);

export const plaster = () => pbr(512, (u, v) => {
  const big = fbm(u, v, 3, 5), gr = fbm(u, v, 64, 3, 4), streak = fbm(u * 1, v, 24, 2, 8) * smooth(.55, .8, fbm(u, v, 5, 3, 6));
  const g = 188 + big * 44 + gr * 22 - streak * 38;
  return [...grey(Math.min(g, 252)), gr * .7 + big * .3, .86 + gr * .1];
}, 1.5);

export const stone = () => pbr(512, (u, v) => {
  const n = 6, row = Math.floor(v * n), uu = u * 3 + (row % 2) * .5, fx = (uu - Math.floor(uu)) * 2, fy = v * n - row;
  const e = Math.min(fx, 2 - fx, fy, 1 - fy), j = smooth(.02, .07, e), id = lattice[((Math.floor(uu) % 3) * 71 + row * 131) % 9999];
  const r = fbm(u, v, 24, 4, 1);
  const g = (150 + id * 45 + r * 58) * (.6 + .4 * j);
  return [...grey(Math.min(g, 250)), j * 1.1 + r * .6, .8 + r * .16];
}, 2.4);

export const shutter = () => pbr(256, (u, v) => {
  const w = Math.sin(v * Math.PI * 2 * 12), d = fbm(u, v, 6, 4, 3), g = 142 + w * 16 + d * 46;
  return [...grey(g), w * .5 + .5, .42 + d * .3];
}, 2.5);

export const fabric = () => pbr(256, (u, v) => {
  const w = Math.sin(u * Math.PI * 2 * 48) * Math.sin(v * Math.PI * 2 * 48), f = fbm(u, v, 5, 4, 2);
  return [...grey(212 + w * 6 + f * 34), w * .1 + f * 1.8, .86];
}, 1.8);

export const bark = () => pbr(256, (u, v) => {
  const r = v * 8 + Math.abs(((u * 6) % 1) - .5) * .8, f = r - Math.floor(r), n = fbm(u, v, 12, 3);
  return [...grey(74 + f * 62 + n * 44, [1, .84, .64]), f + n * .3, .95];
}, 3);

export function frond() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d');
  x.lineCap = 'round';
  for (let i = 0; i < 62; i++) for (const s of [-1, 1]) {
    const y = 500 - i * 8, L = 118 * Math.sin(Math.PI * clamp(.12 + i / 66)) + 6;
    x.strokeStyle = `rgb(${62 + rnd() * 46},${88 + rnd() * 44},${38 + rnd() * 22})`; x.lineWidth = 5.4;
    x.beginPath(); x.moveTo(128, y); x.quadraticCurveTo(128 + s * L * .6, y - 22, 128 + s * L, y - 52 - rnd() * 14); x.stroke();
  }
  x.strokeStyle = '#8c8450'; x.lineWidth = 7; x.beginPath(); x.moveTo(128, 512); x.lineTo(128, 10); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function textTexture(text, { w = 1024, h = 256, bg = '#0b5d3b', fg = '#fff', font = 120, sub = '', border = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  if (border) { x.strokeStyle = fg; x.globalAlpha = .55; x.lineWidth = 6; x.strokeRect(12, 12, w - 24, h - 24); x.globalAlpha = 1; }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
  x.font = `700 ${font}px "Segoe UI","Noto Sans Arabic",Tahoma,sans-serif`; x.fillText(text, w / 2, sub ? h * .4 : h * .52, w - 60);
  if (sub) { x.font = `600 ${font * .36}px "Segoe UI",sans-serif`; x.direction = 'ltr'; x.fillText(sub, w / 2, h * .8, w - 60); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// سماء بانورامية مخبوزة: النهار (شمس مائلة) أو الليل
export function skyTexture(night, sunDir, sea) {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
  const mix = (a, b, t) => a + (b - a) * t;
  const top = night ? [7, 11, 26] : [84, 128, 176], mid = night ? [20, 26, 48] : [138, 176, 208], hor = sea ? (night ? [40, 46, 62] : [208, 220, 228]) : night ? [64, 54, 56] : [226, 214, 194];
  const gnd = sea ? (night ? [10, 14, 22] : [70, 105, 120]) : night ? [16, 15, 16] : [128, 116, 100];
  for (let j = 0; j < H; j++) {
    const el = (0.5 - (j + .5) / H) * Math.PI, sy = Math.sin(el), cy = Math.cos(el);
    for (let i = 0; i < W; i++) {
      const u = (i + .5) / W, az = (u - .5) * 2 * Math.PI, k = (j * W + i) * 4;
      // مطابق لاتجاه equirect في three.js
      const dx = Math.cos(az) * cy, dz = Math.sin(az) * cy;
      let r, g, b;
      if (sy < 0) { const t = smooth(0, .05, -sy); r = mix(hor[0], gnd[0], t); g = mix(hor[1], gnd[1], t); b = mix(hor[2], gnd[2], t); }
      else {
        const t = smooth(0, .22, sy), s = smooth(.15, .95, sy);
        r = mix(mix(hor[0], mid[0], t), top[0], s); g = mix(mix(hor[1], mid[1], t), top[1], s); b = mix(mix(hor[2], mid[2], t), top[2], s);
        const cl = smooth(.5, .74, fbm(u, clamp(.9 - sy * .55), 5, 5, 3)) * smooth(.04, .3, sy) * .72, cb = night ? 34 : 246;
        r = mix(r, cb, cl); g = mix(g, cb, cl); b = mix(b, cb + (night ? 10 : 0), cl);
        const sd = dx * sunDir.x + sy * sunDir.y + dz * sunDir.z;
        const glow = night ? smooth(.9993, .9996, sd) * 210 + Math.pow(clamp(sd), 260) * 38 : smooth(.9988, .9995, sd) * 255 + Math.pow(clamp(sd), 40) * 60 + Math.pow(clamp(sd), 6) * 22;
        r += glow; g += glow * .95; b += glow * .82;
        if (night && sy > .1 && rnd() > .9985) { const q = 60 + rnd() * 130; r += q; g += q; b += q; }
      }
      d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255;
    }
  }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

// إيحاء بداخل مضاء خلف الزجاج ليلاً
export function interior() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#fff'); g.addColorStop(.25, '#c9b48e'); g.addColorStop(1, '#4b3a26'); x.fillStyle = g; x.fillRect(0, 0, 256, 128); x.filter = 'blur(1.5px)';
  for (let r = 0; r < 3; r++) { x.fillStyle = '#3a2a1a'; x.fillRect(0, 52 + r * 26, 256, 4); for (let i = 0; i < 26; i++) { const h = 8 + rnd() * 13; x.fillStyle = `rgba(${60 + rnd() * 150},${50 + rnd() * 90},${40 + rnd() * 60},.8)`; x.fillRect(i * 10 + rnd() * 3, 52 + r * 26 - h, 7, h); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export const waterNormal = () => pbr(256, (u, v) => { const a = fbm(u, v, 5, 5, 2), b = 1 - Math.abs(fbm(u, v, 7, 4, 11) * 2 - 1); return [0, 0, 0, a * .6 + b * .5, 1]; }, 9).normalMap;
export function wake() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const x = c.getContext('2d'), im = x.createImageData(128, 512);
  for (let j = 0; j < 512; j++) for (let i = 0; i < 128; i++) { const v = j / 512, d = Math.abs(i / 64 - 1), w = .28 + v * .6, edge = Math.exp(-(((d - w) / .13) ** 2)), core = smooth(w, w * .3, d) * .75, n = fbm(i / 128, v, 16, 4, 6), a = clamp((edge + core) * smooth(.36, .62, n) * 1.3) * (1 - v) ** .8 * smooth(0, .03, v), k = (j * 128 + i) * 4; im.data[k] = 236; im.data[k + 1] = 246; im.data[k + 2] = 248; im.data[k + 3] = a * 255; }
  x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
