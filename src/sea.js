// بيئة بحرية: بحر متموّج، سفينة شحن، زورق دورية، زوارق صغيرة، ساحل بعيد
import * as THREE from 'three';
import { Bucket, makeMaterials } from './env.js';
import * as T from './textures.js';
import { makeRopeLadder } from './rope.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const DECK = 3, RDECK = .5;
// موضع الدفة وذراع السرعة بالنسبة للزورق (على سطحه)، وموقف القائد خلفهما مباشرة
export const HELM = { y: RDECK + 1, z: -.44, stand: .02 }, LEVER = { x: .33, y: RDECK + 1.19, z: -.6 };
// [اتجاه س، اتجاه ع، عدد موجي، تردد، سعة] — نفس القيم في المعالج وفي المظلِّل
const WAVES = [[.8, .6, .22, 1.25, .13], [-.35, .94, .41, 1.8, .07], [.97, -.24, .67, 2.3, .035], [-.7, -.71, 1.15, 3.1, .015]];

export function hullShape(L, B, bow = .4, tr = .9) {
  return s => B / 2 * Math.max(.012, s < 1 - bow ? tr + (1 - tr) * T.smooth(0, .25, s) : 1 - Math.pow((s - 1 + bow) / bow, 2.3));
}
// بدن منحوت بالمقاطع: المقدمة باتجاه -Z، وخط الماء عند y=0
function hull(b, { L, B, draft, free, sheer = .6, bow = .4, tr = .9, rake = 1, chine = .75, deck, side, bottom = 0x7a2018, stripe = 0xffffff, deckColor = 0x8d9390, deckMat = 'plain' }) {
  const N = 34, half = hullShape(L, B, bow, tr);
  const at = (s, k) => {
    const h = half(s), ky = -draft * (1 - T.smooth(.78, 1, s) * .9), gy = free + sheer * T.smooth(.5, 1, s) ** 1.5, z = L / 2 - s * L, r = y => z - rake * T.smooth(.7, 1, s) * (y - ky) / (free + draft);
    const P = [[0, ky], [h * chine, ky + (chine > .85 ? .05 : draft * .4)], [h * .97, .1], [h, gy - .16], [h * 1.01, gy]][k]; return [P[0], P[1], r(P[1])];
  };
  const strip = (mat, a, c, color, inset = 0) => {
    for (const sx of [-1, 1]) {
      const pos = [], idx = [];
      for (let i = 0; i <= N; i++) for (const k of [a, c]) { const p = at(i / N, k); pos.push(sx * Math.max(0, p[0] - inset), p[1], p[2]); }
      for (let i = 0; i < N; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
      const n = g.attributes.normal; let d = 0; for (let i = 0; i < n.count; i++) d += n.getX(i) * sx - n.getY(i) * .3; if (inset) d = -d;
      if (d < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
      b.add(mat, g, null, color);
    }
  };
  strip('paint', 0, 1, bottom); strip('paint', 1, 2, bottom); strip('paint', 2, 3, side); strip('paint', 3, 4, stripe); strip('plain', 2, 4, 0xb9bdb8, .07);
  const sh = new THREE.Shape(), q = [0, 1, 2, 3, 4].map(k => at(0, k)); sh.moveTo(-q[4][0], q[4][1]); for (const p of [...q].reverse()) sh.lineTo(-p[0], p[1]); for (const p of q) sh.lineTo(p[0], p[1]); sh.closePath();
  b.add('paint', new THREE.ShapeGeometry(sh), new THREE.Matrix4().makeTranslation(0, 0, L / 2), side);
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= N; i++) { const p = at(i / N, 4), h = Math.max(.01, p[0] - .05), z = L / 2 - i / N * L - rake * T.smooth(.7, 1, i / N) * .7; pos.push(-h, deck, z, h, deck, z); uv.push(-h, z, h, z); }
  for (let i = 0; i < N; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); b.add(deckMat, g, null, deckColor);
  return { half, at };
}

function sign(text, w, h, opt, lit) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: T.textTexture(text, { w: 1024, h: Math.round(1024 * h / w), border: false, ...opt }), transparent: !!opt.clear })); }
export const seaSign = sign;

function buildShip(mats) {
  const g = new THREE.Group(), b = new Bucket(), col = [], L = 44, B = 10, wall = 0xe9ebe6;
  const h = hull(b, { L, B, draft: 2.4, free: DECK + .12, sheer: 1.5, bow: .34, tr: .94, rake: 3, chine: .93, deck: DECK, side: 0x1f3a56, stripe: 0xe8e6de, deckColor: 0x6f4a3a });
  const solid = (x1, x2, z1, z2) => col.push([x1, x2, z1, z2]);
  // الدرابزين مع فتحة عند سلم الاعتلاء
  const pts = []; for (let z = 21.4; z > -17; z -= 1.6) pts.push([h.half((22 - z) / L) - .12, z]);
  for (const s of [-1, 1]) pts.forEach(([x, z], i) => {
    const gap = s > 0 && z < 4.2 && z > 1.6; b.cyl('metal', .025, .025, 1.1, s * x, DECK + .55, z, 0xe4e6e2, null, 6);
    const n = pts[i + 1]; if (n && !(s > 0 && z > 2.3 && n[1] < 3.7 && z < 4.6)) for (const y of [.4, .75, 1.1]) b.beam('metal', V(s * x, DECK + y, z), V(s * n[0], DECK + y, n[1]), .035, .035, 0xe4e6e2);
  });
  // قائما سلم الحبال على الجانب الأيمن (السلم نفسه في rope.js)
  for (const s of [-1, 1]) { b.cyl('metal', .03, .03, 1.35, 4.98, DECK + .7, 3 + s * .34, 0xf0c020, null, 8); }
  // عنبر الشحن والحاويات
  b.box('paint', 4.6, .85, 6, 0, DECK + .42, -4.6, 0x9a4b2e); for (let i = 0; i < 5; i++) b.box('metal', 4.7, .07, .12, 0, DECK + .88, -7 + i * 1.2, 0x5c3022); solid(-2.3, 2.3, -7.6, -1.6);
  const box = (x, y, z, c) => {
    b.box('shutter', 2.44, 2.5, 5.9, x, y + 1.27, z, c); for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('plain', .16, 2.6, .16, x + sx * 1.17, y + 1.3, z + sz * 2.93, c);
    for (const yy of [.07, 2.55]) for (const sz of [-1, 1]) b.box('plain', 2.46, .14, .14, x, y + yy, z + sz * 2.94, c); for (const q of [-.75, -.3, .3, .75]) b.cyl('metal', .022, .022, 2.4, x + q, y + 1.3, z + 3, 0xd3d6d6, null, 6);
  };
  box(0, DECK, 3.4, 0x2d66a3); solid(-1.3, 1.3, .4, 6.45); box(-.9, DECK + .9, -4.7, 0xb5542a); box(0, DECK + 2.62, 3.4, 0x6f7f45);
  // رافعة وونش ومراسي
  b.cyl('paint', .28, .4, 7, 0, DECK + 3.5, -9, 0xe0b52a, null, 14); b.beam('paint', V(0, DECK + 6.6, -9), V(.6, DECK + 7.8, -1.4), .3, .34, 0xe0b52a); b.beam('metal', V(.6, DECK + 7.7, -1.5), V(.6, DECK + 4.8, -1.5), .025, .025, 0x222222); b.box('metal', .2, .35, .2, .6, DECK + 4.7, -1.5, 0xd6a020); solid(-.5, .5, -9.5, -8.5);
  b.cyl('metal', .42, .42, 1.6, 0, DECK + .6, -12.6, 0x4a5358, [0, 0, Math.PI / 2], 18); for (const s of [-1, 1]) b.box('metal', .16, 1, 1, s * .9, DECK + .5, -12.6, 0x3d6b52); solid(-1.1, 1.1, -13.2, -12);
  for (const z of [-11, 8.8, 20]) for (const s of [-1, 1]) for (const d of [0, .45]) { const x = s * (h.half((22 - z) / L) - .55); b.cyl('metal', .1, .12, .45, x, DECK + .22, z + d, 0x22272a, null, 10); b.cyl('metal', .15, .15, .05, x, DECK + .45, z + d, 0x22272a, null, 10); }
  b.add('rubber', new THREE.TorusGeometry(.38, .13, 8, 22), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(-3.4, DECK + .13, 7.6), 0xc2a878); b.add('rubber', new THREE.TorusGeometry(.33, .12, 8, 22), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(-3.4, DECK + .34, 7.6), 0xcdb487);
  // البناء العلوي: غرفة يمكن دخولها ثم طابقان وجسر القيادة
  const w = .12, X = 3.6, Z1 = 10, Z2 = 19, H = 2.55;
  b.box('paint', .92, H, w, -3.14, DECK + H / 2, Z1, wall); b.box('paint', 5.2, H, w, 1, DECK + H / 2, Z1, wall); b.box('paint', 1.1, .5, w, -2.13, DECK + H - .25, Z1, wall); solid(-3.7, -2.68, Z1 - .1, Z1 + .1); solid(-1.6, 3.7, Z1 - .1, Z1 + .1);
  for (const s of [-1, 1]) { b.box('paint', w, H, 9, s * X, DECK + H / 2, 14.5, wall); solid(s * X - .1, s * X + .1, Z1, Z2); }
  b.box('paint', 7.2, H, w, 0, DECK + H / 2, 15.2, 0xdfe3df); solid(-3.7, 3.7, 15.1, 19.1); b.box('paint', 7.2, H, w, 0, DECK + H / 2, Z2, wall);
  b.box('plain', 7.1, .02, 5.1, 0, DECK + .015, 12.6, 0x3d5a55); b.box('metal', .06, 2.05, .95, -2.68, DECK + 1.03, 9.5, 0x6d8791); b.cyl('metal', .12, .12, .03, -2.64, DECK + 1.1, 9.25, 0xb7bcbe, [0, 0, Math.PI / 2], 16);
  b.box('plain', 2.2, .07, .9, 2.2, DECK + .8, 11.2, 0x8a6238); for (const s of [-1, 1]) b.box('metal', .06, .78, .7, 2.2 + s, DECK + .39, 11.2, 0x3b3f41); b.box('line', .6, .01, .42, 2.1, DECK + .845, 11.2, 0xf2efe2); solid(1.1, 3.3, 10.75, 11.65);
  for (let i = 0; i < 3; i++) { b.box('metal', .75, 1.95, .5, -3.1 + i * .8, DECK + .98, 14.85, [0x5d7a86, 0x647f8a, 0x587481][i]); b.box('metal', .04, .16, .03, -2.85 + i * .8, DECK + 1.05, 14.58, 0xd5d8d8); } solid(-3.6, -1.1, 14.5, 15.2);
  b.box('plain', 1.9, .42, .8, 2.45, DECK + .4, 14.6, 0x2f4f6e); b.box('plain', 1.9, .1, .72, 2.45, DECK + .66, 14.6, 0xd9dcd8); solid(1.4, 3.5, 14.1, 15.2);
  b.box('lamp', 1.2, .05, .16, 0, DECK + 2.42, 12.6, 0xf5f5ee);
  const roof = y => { b.box('paint', 8.4, .14, 10, 0, y, 14.4, 0x6a7a74); for (const s of [-1, 1]) for (const yy of [.5, 1]) b.beam('metal', V(s * 4.15, y + yy, 9.5), V(s * 4.15, y + yy, 19.3), .035, .035, 0xe4e6e2); for (const yy of [.5, 1]) b.beam('metal', V(-4.15, y + yy, 9.5), V(4.15, y + yy, 9.5), .035, .035, 0xe4e6e2); };
  roof(DECK + H + .07); b.box('paint', 6.4, 2.5, 7, 0, DECK + 3.95, 15, wall); roof(DECK + 5.25);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) b.cyl(i % 2 ? 'glassLit' : 'glass', .22, .22, .03, s * 3.22, DECK + 4.1, 12.4 + i * 1.7, 0x2b3a42, [0, 0, Math.PI / 2], 18); for (let i = 0; i < 4; i++) b.box(i === 1 ? 'glassLit' : 'glass', .75, .65, .03, -2.25 + i * 1.5, DECK + 4.3, 11.48, 0x2b3a42);
  b.box('paint', 7, 1.1, 5, 0, DECK + 5.85, 14, wall); b.box('glass', 6.85, .95, 4.85, 0, DECK + 6.85, 14, 0x1d2a31); for (let i = 0; i <= 6; i++) for (const z of [11.55, 16.45]) b.box('paint', .1, .98, .08, -3.45 + i * 1.15, DECK + 6.85, z, wall); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box('paint', .08, .98, .1, s * 3.45, DECK + 6.85, 11.6 + i * 1.2, wall); b.box('paint', 7.5, .16, 5.6, 0, DECK + 7.42, 13.9, 0xd9dcd6);
  b.cyl('metal', .08, .14, 4.6, 0, DECK + 9.7, 14, 0xe6e6e0, null, 10); b.box('metal', 2.4, .07, .07, 0, DECK + 10.6, 14, 0xe6e6e0); b.box('paint', 1.9, .16, .2, 0, DECK + 9.4, 13.75, 0xf2f2ee); b.cyl('paint', .4, .4, .5, 1.6, DECK + 7.8, 14.6, 0xf4f4f0, null, 16);
  b.cyl('paint', .85, 1, 3.6, 0, DECK + 7, 18, 0x1f3a56, null, 20); b.cyl('paint', .88, .9, .8, 0, DECK + 7.7, 18, 0xe0b52a, null, 20); b.cyl('rubber', .7, .7, .1, 0, DECK + 8.8, 18, 0x0c0c0c, null, 16);
  for (const s of [-1, 1]) { b.add('paint', new THREE.CapsuleGeometry(.55, 2.9, 6, 14), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(s * 4.6, DECK + 4, 16), 0xf0631c); for (const z of [14.7, 17.3]) b.beam('metal', V(s * 3.6, DECK + 2.8, z), V(s * 4.7, DECK + 5.1, z), .1, .1, 0xe9ebe6); }
  for (const [x, z] of [[3.72, 11.4], [-3.72, 11.4]]) { b.add('plain', new THREE.TorusGeometry(.3, .075, 8, 24), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, DECK + 1.35, z), 0xf0631c); }
  b.build(mats, g);
  const put = (m, x, y, z, ry) => { m.position.set(x, y, z); m.rotation.y = ry; g.add(m); };
  put(sign('نجمة الخليج', 5, 1, { bg: '#1f3a56', fg: '#f4f1e6', font: 150, sub: 'GULF STAR' }), 5.06, 1.75, 11, Math.PI / 2); put(sign('نجمة الخليج', 5, 1, { bg: '#1f3a56', fg: '#f4f1e6', font: 150, sub: 'GULF STAR' }), -5.06, 1.75, 11, -Math.PI / 2); put(sign('نجمة الخليج', 4, .8, { bg: '#1f3a56', fg: '#f4f1e6', font: 150, sub: 'GULF STAR' }), 0, 1.9, 22.03, 0);
  return { group: g, colliders: col };
}

function buildRhib(mats) {
  const g = new THREE.Group(), b = new Bucket(), grey = 0x3c454b;
  hull(b, { L: 7, B: 2.1, draft: .55, free: .32, sheer: .35, bow: .45, tr: .92, rake: .4, chine: .75, deck: RDECK - .06, side: 0x59646a, bottom: 0x59646a, stripe: 0x59646a, deckColor: 0x62686a });
  const path = new THREE.CatmullRomCurve3([V(-1.12, .52, 3.5), V(-1.16, .52, 1.5), V(-1.16, .55, -.8), V(-1, .64, -2.3), V(-.55, .78, -3.4), V(0, .84, -3.85), V(.55, .78, -3.4), V(1, .64, -2.3), V(1.16, .55, -.8), V(1.16, .52, 1.5), V(1.12, .52, 3.5)]);
  b.add('rubber', new THREE.TubeGeometry(path, 60, .26, 14), null, 0xe06a1c); for (const s of [-1, 1]) { b.add('rubber', new THREE.ConeGeometry(.26, .5, 14), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(s * 1.12, .52, 3.74), 0xe06a1c); b.box('rubber', .05, .09, 5, s * 1.42, .55, .8, 0x222528); }
  b.box('plain', 1.55, .05, 5.2, 0, RDECK - .02, .3, 0x4f5659);
  b.box('paint', .9, 1.05, .5, 0, RDECK + .52, -.8, 0xeef0ee); b.box('plain', .86, .06, .46, 0, RDECK + 1.07, -.78, 0x1c2022, [.25, 0, 0]); b.box('lamp', .3, .2, .02, -.2, RDECK + 1.12, -.64, 0x3a8fb0, [-.7, 0, 0]); b.box('glass', .2, .13, .02, .1, RDECK + 1.11, -.64, 0x142026, [-.7, 0, 0]);
  b.beam('metal', V(0, HELM.y, HELM.z - .01), V(0, HELM.y - .06, -.6), .04, .04, 0x888c8e); b.box('plain', .1, .06, .2, LEVER.x, LEVER.y - .1, LEVER.z, 0x15181a);
  const mt = c => new THREE.MeshLambertMaterial({ color: c }), tilt = new THREE.Group(), wheel = new THREE.Group(), lever = new THREE.Group(); tilt.position.set(0, HELM.y, HELM.z); tilt.rotation.x = -.5; tilt.add(wheel); wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.19, .018, 10, 32), mt(0x111214)), new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .03, 14).rotateX(Math.PI / 2), mt(0x9aa0a3)));
  for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(.022, .18, .012).translate(0, .09, 0), mt(0x9aa0a3)); m.rotation.z = i * Math.PI * 2 / 3; wheel.add(m); }
  lever.position.set(LEVER.x, LEVER.y - .1, LEVER.z); lever.add(new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, .14, 8).translate(0, .07, 0), mt(0xb9bdbf)), new THREE.Mesh(new THREE.SphereGeometry(.03, 14, 10).translate(0, .15, 0), mt(0xc8281c))); g.add(tilt, lever);
  for (const z of [1.05, 1.95]) { b.box('plain', .42, .55, .62, 0, RDECK + .28, z, 0x2b3033); b.box('plain', .44, .12, .66, 0, RDECK + .6, z, 0x15181a); b.beam('metal', V(-.2, RDECK + .6, z + .32), V(-.2, RDECK + 1, z + .4), .03, .03, 0xb9bdbf); b.beam('metal', V(.2, RDECK + .6, z + .32), V(.2, RDECK + 1, z + .4), .03, .03, 0xb9bdbf); b.box('plain', .44, .16, .05, 0, RDECK + .98, z + .4, 0x15181a); }
  for (const s of [-1, 1]) { b.beam('metal', V(s * .85, RDECK, 2.75), V(s * .62, RDECK + 2.05, 2.55), .06, .06, 0xc7ccce); b.box('plain', .42, .62, .62, s * .42, .98, 3.72, 0x16191b); b.box('plain', .2, .9, .24, s * .42, .3, 3.8, grey); }
  b.box('metal', 1.3, .06, .2, 0, RDECK + 2.05, 2.55, 0xc7ccce); b.box('paint', .5, .12, .3, 0, RDECK + 2.2, 2.55, 0xf4f4f0); b.cyl('metal', .012, .02, 1.5, .5, RDECK + 2.8, 2.55, 0xe6e6e0, null, 6);
  b.add('plain', new THREE.TorusGeometry(.27, .07, 8, 24), new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-.62, RDECK + 1, 2.6), 0xf0631c);
  b.build(mats, g);
  const light = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, .14, 14), new THREE.MeshLambertMaterial({ color: 0x1446ff, emissive: 0x1446ff })); light.position.set(-.45, RDECK + 2.17, 2.55); g.add(light);
  for (const s of [-1, 1]) { const m = sign('خفر السواحل', 1.5, .26, { bg: '#e06a1c', fg: '#ffffff', font: 130 }); m.position.set(s * 1.434, .6, .9); m.rotation.y = s * Math.PI / 2; g.add(m); }
  return { group: g, light, wheel, lever };
}

function buildSkiff(mats, { color = 0xe8ebe6, stripe = 0x1d6a8c } = {}) {
  const g = new THREE.Group(), b = new Bucket();
  hull(b, { L: 8.4, B: 2.5, draft: .5, free: .78, sheer: .45, bow: .5, tr: .9, rake: 1, deck: .42, side: color, bottom: 0x35505c, stripe, deckColor: 0xc9ccc2 });
  b.box('paint', .8, .85, .5, 0, .85, .2, color); b.box('clear', .78, .4, .02, 0, 1.45, 0, 0xffffff); b.add('rubber', new THREE.TorusGeometry(.16, .015, 8, 24), new THREE.Matrix4().makeRotationX(-.4).setPosition(0, 1.2, .5), 0x111214); b.box('plain', 1.5, .4, .5, 0, .62, 2.2, 0xd8d4c4);
  for (const s of [-1, 1]) { b.beam('metal', V(s * .75, .5, -.3), V(s * .75, 2.35, -.2), .045, .045, 0xc7ccce); b.beam('metal', V(s * .75, .5, 1.6), V(s * .75, 2.35, 1.5), .045, .045, 0xc7ccce); } b.box('plain', 1.9, .06, 2.3, 0, 2.38, .65, stripe);
  b.box('plain', .5, .75, .6, 0, 1.05, 4.4, 0x1b2024); b.box('plain', .22, .9, .26, 0, .25, 4.5, 0x30363a);
  for (let i = 0; i < 3; i++) b.box('plain', .5, .3, .7, -.5 + i * .5, .58, -1.6, [0x3a79a8, 0xd8d8d0, 0x3a79a8][i]); b.add('rubber', new THREE.TorusGeometry(.3, .09, 6, 18), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, .52, -2.5), 0x4f8a72);
  b.build(mats, g); return g;
}

export function buildSea(scene) {
  T.reseed(97); const mats = makeMaterials(), group = new THREE.Group(), far = new THREE.Group(), fb = new Bucket(); scene.add(group); group.add(far);
  // ساحل وسفن بعيدة ومنارة
  for (let i = 0; i < 46; i++) { const a = -2.5 + i / 46 * 1.9, r = 430 + T.rnd() * 40, h = 9 + T.rnd() ** 2 * 62; fb.box(i % 4 ? 'plain' : 'glass', 14 + T.rnd() * 12, h, 14, Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r, [0xb9b3a6, 0xa9aeb2, 0xc8c2b2][i % 3], [0, -a, 0]); }
  for (let i = 0; i < 26; i++) { const a = -2.6 + i / 26 * 2.1, r = 415; fb.box('plain', 60, 3 + T.rnd() * 4, 26, Math.cos(a) * r, 0, Math.sin(a) * r, 0x9b8f77, [0, -a + Math.PI / 2, 0]); }
  for (const [x, z, r, c] of [[210, -150, .5, 0x7a2f24], [-240, 60, 1.9, 0x27452f], [150, 230, -.7, 0x2f3f58]]) { const m = new THREE.Matrix4().makeRotationY(r).setPosition(x, 0, z); fb.base.copy(m); hull(fb, { L: 120, B: 20, draft: 2, free: 7, sheer: 3, rake: 6, chine: .93, deck: 7, side: c }); fb.box('plain', 16, 14, 12, 0, 13, 48, 0xe6e6e0); fb.box('plain', 5, 6, 6, 0, 22, 52, c); for (let k = 0; k < 6; k++) fb.box('shutter', 16, 5 + (k * 7 % 3) * 2.6, 11, 0, 9.5 + (k * 7 % 3) * 1.3, -42 + k * 14, [0x2d66a3, 0xb5542a, 0x6f7f45][k % 3]); }
  fb.base.identity(); fb.cyl('plaster', 2.2, 3.2, 26, -95, 12, -210, 0xf2efe6, null, 18); fb.cyl('paint', 2.6, 2.6, 3, -95, 26, -210, 0xb0281c, null, 18); fb.box('stone', 26, 4, 18, -95, 0, -210, 0x8d857a);
  fb.build(mats, far, false); far.traverse(o => o.receiveShadow = false);
  const ship = buildShip(mats), rb = buildRhib(mats), rope = makeRopeLadder(); ship.group.add(rope.group); group.add(ship.group, rb.group);
  const buoy = new THREE.Group(), bb = new Bucket(); bb.cyl('paint', .7, .8, .9, 0, .2, 0, 0xc8281c, null, 16); bb.cyl('metal', .1, .5, 2.4, 0, 1.8, 0, 0xc8281c, null, 8); bb.cyl('lamp', .12, .12, .2, 0, 3.1, 0, 0xffeecc, null, 10); bb.build(mats, buoy); group.add(buoy);

  // سطح البحر: شبكة قطبية تتبع اللاعب، وانعكاس السماء محسوب في المظلِّل
  const R = 62, A = 96, pos = [], idx = []; for (let i = 0; i <= R; i++) { const r = i ? 1.2 * Math.pow(1.105, i) + i * .35 : 0; for (let k = 0; k < A; k++) { const a = k / A * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (i < R) { const p = i * A + k, q = i * A + (k + 1) % A; idx.push(p, q, p + A, q, q + A, p + A); } } }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg.boundingSphere = new THREE.Sphere(V(0, 0, 0), 2000);
  const U = { t: { value: 0 }, amp: { value: 1 }, sky: { value: null }, det: { value: T.waterNormal() }, sun: { value: V(0, 1, 0) }, sunC: { value: new THREE.Color() }, deep: { value: new THREE.Color() }, scat: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, boats: { value: [new THREE.Vector4(1e5, 0, 0, 0), new THREE.Vector4(1e5, 0, 0, 0)] }, half: { value: [new THREE.Vector2(.95, 3.2), new THREE.Vector2(1.05, 3.6)] }, ship: { value: 1 } };
  const wave = WAVES.map(([x, z, k, w, a]) => `p=${k.toFixed(3)}*dot(vec2(${x.toFixed(3)},${z.toFixed(3)}),q)+${w.toFixed(3)}*t; h+=${a.toFixed(3)}*sin(p); g+=${(a * k).toFixed(4)}*cos(p)*vec2(${x.toFixed(3)},${z.toFixed(3)});`).join('\n');
  const fn = `uniform float t,amp; vec3 waves(vec2 q){ float h=0.,p; vec2 g=vec2(0.); ${wave} return vec3(h,g)*amp; }`;
  const sea = new THREE.Mesh(sg, new THREE.ShaderMaterial({
    uniforms: U, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: `${fn} varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); p.y+=waves(p.xz).x*(1.-smoothstep(120.,320.,length(position.xz))); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `${fn} varying vec3 w; uniform sampler2D sky,det; uniform vec3 sun,sunC,deep,scat,fogC; uniform vec4 boats[2]; uniform vec2 half_[2]; uniform float ship;
      void main(){
        for(int i=0;i<2;i++){ vec2 d=w.xz-boats[i].xy; float c=cos(boats[i].z),s=sin(boats[i].z); vec2 l=vec2(d.x*c-d.y*s,d.x*s+d.y*c); float hw=half_[i].x*(1.-.75*smoothstep(-half_[i].y*.35,-half_[i].y,l.y)); if(abs(l.x)<hw&&abs(l.y)<half_[i].y) discard; }
        vec3 Vv=cameraPosition-w; float D=length(Vv); Vv/=D; float f=1./(1.+D*.022);
        vec3 wv=waves(w.xz); vec2 a=texture2D(det,w.xz*.11+vec2(t*.021,t*.013)).xy-.5, b=texture2D(det,w.xz*.043-vec2(t*.009,-t*.012)).xy-.5, e=texture2D(det,w.xz*.37+vec2(-t*.05,t*.04)).xy-.5;
        vec3 n=normalize(vec3(-wv.y*1.3-(a.x*.5+b.x*.55)*(.35+.65*f)*amp-e.x*.22*f,1.,-wv.z*1.3-(a.y*.5+b.y*.55)*(.35+.65*f)*amp-e.y*.22*f));
        float nv=max(dot(n,Vv),0.02); float F=.02+.98*pow(1.-nv,5.); vec3 r=reflect(-Vv,n); r.y=abs(r.y)+.02; r=normalize(r);
        vec3 S=textureLod(sky,vec2(atan(r.z,r.x)*.15915494+.5,asin(clamp(r.y,-1.,1.))*.31830989+.5),2.5).rgb;
        vec3 c=mix(deep+scat*(clamp(wv.x*1.6+.45,0.,1.)*.6+max(0.,a.x+b.y)*.7),S,clamp(F,0.,1.));
        c+=sunC*pow(max(dot(r,sun),0.),260.)*1.6;
        vec2 q=abs(w.xz)-vec2(4.9,21.5); float sd=length(max(q,0.))+min(max(q.x,q.y),0.); c*=mix(1.,mix(.42,1.,smoothstep(0.,7.,sd)),ship); float fo=ship*smoothstep(.75,.0,sd+(a.x+e.y)*1.4); c=mix(c,scat*3.2+.25*sunC,fo*.55);
        c=mix(c,fogC,smoothstep(110.,430.,D)); gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`.replace(/half_/g, 'halfs') }));
  U.halfs = U.half; delete U.half; sea.name = 'sea'; sea.frustumCulled = false; group.add(sea);

  // أثر الزورق
  const wakeTex = T.wake(), mkWake = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 17, 1, 10).rotateX(-Math.PI / 2).translate(0, 0, 11), new THREE.MeshLambertMaterial({ map: wakeTex, transparent: true, depthWrite: false, opacity: 0 })); m.name = 'line'; m.renderOrder = 1; return m; };
  const sun = new THREE.DirectionalLight(0xffffff, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .04; Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 110 });
  const fill = new THREE.HemisphereLight(0xffffff, 0x88aabb, 2), deckL = [V(-1.5, DECK + 5, 8.8), V(6.6, DECK + 2.6, 3.4), V(0, DECK + 2.2, 12.6)].map((p, i) => { const l = new THREE.PointLight(0xffe2b8, i === 2 ? 14 : 60, i === 2 ? 7 : 20, 1.7); l.position.copy(p); ship.group.add(l); return l; }), flash = new THREE.PointLight(0x2050ff, 0, 14, 1.7); flash.position.set(-.45, 3.1, 2.55); rb.group.add(flash);
  group.add(sun, sun.target, fill); let dir = V(0, 1, 0); const cache = {};

  const waveY = (x, z, t = U.t.value) => WAVES.reduce((s, [a, b, k, w, h]) => s + h * Math.sin(k * (a * x + b * z) + w * t), 0) * U.amp.value;
  const boats = [], rhib = { group: rb.group, x: 0, z: 0, yaw: 0, y: 0, speed: 0, thr: 0, steer: 0, px: 0, pz: 0, pyaw: 0, hold: false, wake: mkWake(), max: 13, lever: 0 }; group.add(rhib.wake);
  const toWorld = (o, lx, lz) => [o.x + lx * Math.cos(o.yaw) + lz * Math.sin(o.yaw), o.z - lx * Math.sin(o.yaw) + lz * Math.cos(o.yaw)];
  const toLocal = (o, x, z) => { const dx = x - o.x, dz = z - o.z, c = Math.cos(o.yaw), s = Math.sin(o.yaw); return [dx * c - dz * s, dx * s + dz * c]; };
  const place = (o, dt) => { const f = [-Math.sin(o.yaw), -Math.cos(o.yaw)], h = q => waveY(o.x + f[0] * q, o.z + f[1] * q), y = (h(2.6) + h(-2.6) + h(0)) / 3; o.y += (y - o.y) * Math.min(1, dt * 5); o.group.position.set(o.x, o.y, o.z); o.group.rotation.set((h(2.6) - h(-2.6)) / 5.2 * .7 + Math.min(.045, Math.abs(o.speed) * .004), o.yaw, -(o.steer || 0) * Math.min(1, Math.abs(o.speed) / 8) * .07, 'YXZ'); if (o.wake) { o.wake.position.set(o.x, .1 + o.y * .5, o.z); o.wake.rotation.y = o.yaw; o.wake.material.opacity = Math.min(.85, Math.max(0, Math.abs(o.speed) - .8) / 7); } };
  const inShip = (x, z) => world.mode === 'ship' && z < 21.4 && z > -16 && Math.abs(x) < ship_half(z) - .32;
  const ship_half = z => hullShape(44, 10, .34, .94)((22 - z) / 44), inRhib = (x, z) => { const [a, b] = toLocal(rhib, x, z); return Math.abs(a) < .86 && b > -2.3 && b < 2.9; };
  const boatAt = (x, z) => boats.find(b => { if (!b.open) return false; const [a, c] = toLocal(b, x, z); return Math.abs(a) < .98 && c > -3 && c < 3.7; });
  const world = {
    kind: 'sea', rope, group, mats, colliders: [], sun, night: false, mode: 'ship', rhib, waveY, toWorld, toLocal, home: null,
    boats, ladder: { x: 5.08, z: 3, y0: .3, y1: DECK + 1.45, deck: DECK, top: [4.05, 3], out: 5.62, land: [6, 3.1], get ready() { return rope.ready; } },
    floor(x, z, feet = 1e3) { const o = []; if (inShip(x, z)) o.push(DECK); if (inRhib(x, z)) o.push(rhib.y + RDECK); const q = boatAt(x, z); if (q) o.push(q.y + q.deck); const k = o.filter(y => y <= feet + .7); return k.length ? Math.max(...k) : null; },
    walk(x, z, feet) { const f = world.floor(x, z, feet); if (f === null || Math.abs(f - feet) > .8) return false; if (f < 2) { const q = boatAt(x, z); if (q && !inRhib(x, z)) { const [a, c] = toLocal(q, x, z); return !(Math.abs(a) < .46 && c > -.12 && c < .5) && !(Math.abs(a) < .72 && c > 1.95 && c < 2.45) && c > -1.15; } const [a, b] = toLocal(rhib, x, z); return !(Math.abs(a) < .58 && b > -1.2 && b < -.4) && !(Math.abs(a) < .4 && b > .85 && b < 2.4); } return true; },
    setMode(m) { world.mode = m; if (m === 'ship') { rope.set(1); group.add(ship.group); world.colliders = ship.colliders; } else { ship.group.removeFromParent(); world.colliders = []; } U.ship.value = m === 'ship' ? 1 : 0; for (const b of boats.splice(0)) { b.group.removeFromParent(); b.wake.removeFromParent(); } U.boats.value[1].x = 1e5; },
    moor(x, z, yaw) { Object.assign(rhib, { x, z, yaw, px: x, pz: z, pyaw: yaw, speed: 0, thr: 0, steer: 0, lever: 0, hold: false, y: waveY(x, z) }); place(rhib, 1); },
    makeBoat(o, x, z, yaw) { const b = { group: buildSkiff(mats, o), x, z, yaw, y: 0, speed: 0, steer: 0, wake: mkWake(), deck: .42 }; group.add(b.group, b.wake); boats.push(b); place(b, 1); return b; },
    setSea(rough) { world.rough = rough; U.amp.value = rough ? 1.9 : 1; },
    setTime(isNight, renderer) {
      const key = isNight ? 'n' : 'd'; dir = isNight ? V(-.55, .6, -.55).normalize() : V(.55, .6, .5).normalize();
      if (!cache[key]) { const bg = T.skyTexture(isNight, dir, true), pm = new THREE.PMREMGenerator(renderer); cache[key] = { bg, env: pm.fromEquirectangular(bg).texture }; pm.dispose(); }
      scene.background = cache[key].bg; scene.environment = cache[key].env; scene.environmentIntensity = isNight ? 1.6 : 1.7;
      const hz = new THREE.Color().setRGB(...(isNight ? [40, 46, 62] : [208, 220, 228]).map(v => v / 255), THREE.SRGBColorSpace); scene.fog = new THREE.Fog(hz, 90, isNight ? 620 : 760); U.fogC.value.copy(hz);
      U.sky.value = cache[key].bg; U.sun.value.copy(dir); U.sunC.value.set(isNight ? 0x8fa2c8 : 0xfff0d8); U.deep.value.set(isNight ? 0x03080f : 0x0a3346); U.scat.value.set(isNight ? 0x07131f : 0x1d6f7c);
      sun.color.set(isNight ? 0x9ab2e0 : 0xfff0d6); sun.intensity = isNight ? 1.1 : 4.6; fill.intensity = isNight ? 1.5 : 2.3; fill.color.set(isNight ? 0x8a9cc8 : 0xeaf2fa); fill.groundColor.set(isNight ? 0x24303c : 0x7f9aa2); deckL.forEach(l => l.visible = isNight); flash.visible = isNight;
      mats.lamp.emissiveIntensity = isNight ? 5 : .15; mats.glassLit.emissiveIntensity = isNight ? .95 : 0; world.night = isNight;
    },
    update(t, dt = .016, p) {
      U.t.value = t; const r = rhib;
      if (!r.hold) { const want = r.thr * (r.thr < 0 ? 3 : r.max); r.speed += (want - r.speed) * (1 - Math.exp(-dt * (Math.abs(want) < Math.abs(r.speed) ? .9 : .6))); if (Math.abs(r.speed) < .03) r.speed = 0; r.yaw -= r.steer * dt * .62 * Math.min(1, Math.abs(r.speed) / 3.5 + (r.thr ? .2 : 0)) * (r.speed < -.2 ? -1 : 1); r.x -= Math.sin(r.yaw) * r.speed * dt; r.z -= Math.cos(r.yaw) * r.speed * dt; }
      rb.wheel.rotation.z += (-r.steer * 1.6 - rb.wheel.rotation.z) * Math.min(1, dt * 10); rb.lever.rotation.x += (-r.thr * .6 - rb.lever.rotation.x) * Math.min(1, dt * 10); if (world.mode === 'ship') rope.update(t, dt);
      place(r, dt); U.boats.value[0].set(r.x, r.z, r.yaw, 0);
      for (const b of boats) { b.yaw -= b.steer * dt * .4; if (!r.replay) { b.x -= Math.sin(b.yaw) * b.speed * dt; b.z -= Math.cos(b.yaw) * b.speed * dt; } place(b, dt); U.boats.value[1].set(b.x, b.z, b.yaw, 0); }
      if (p) { sea.position.set(p.x, 0, p.z); far.position.set(world.mode === 'open' ? p.x * .85 : 0, 0, world.mode === 'open' ? p.z * .85 : 0); sun.target.position.set(Math.round(p.x), 1, Math.round(p.z)); sun.position.copy(sun.target.position).addScaledVector(dir, 55); }
      buoy.position.set(26, waveY(26, -34), -34); buoy.rotation.z = Math.sin(t * .9) * .12;
      const k = Math.floor(t * 2.4) % 2; rb.light.material.emissiveIntensity = r.lights === false ? 0 : k ? 6 : .2; flash.intensity = k ? 16 : 0;
    },
  };
  world.setMode('ship'); return world;
}
