// بيئة شارع حضري: مبانٍ، محلات، سيارات، نخيل، إنارة، نهار/ليل
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = h => new THREE.Color(h);
export const ROAD = 4.5, WALK = 8.7, CURB = .14;

let shared; export const makeMaterials = () => shared ||= createMaterials();
function createMaterials() {
  const std = (p) => new THREE.MeshStandardMaterial({ vertexColors: true, ...p });
  // الأسطح غير اللامعة تستخدم Lambert: كلفة أقل بكثير على معالج النظارة
  const matte = ({ roughnessMap, roughness, metalness, ...p }) => new THREE.MeshLambertMaterial({ vertexColors: true, ...p });
  const plate = T.textTexture('أ ب ج ١٢٣٤', { w: 512, h: 128, bg: '#f2f2ee', fg: '#111', font: 70, sub: 'A B J 1234' });
  return {
    asphalt: matte(T.asphalt()), paving: matte(T.paving()), plaster: matte(T.plaster()), stone: matte(T.stone()),
    shutter: matte(T.shutter()), bark: matte(T.bark()),
    plain: matte({}), metal: std({ roughness: .42, metalness: .8 }), rubber: matte({}),
    paint: std({ roughness: .26, metalness: .3, envMapIntensity: 1.25 }),
    glass: std({ roughness: .07, metalness: .85, envMapIntensity: 1.2 }),
    glassLit: std({ roughness: .1, metalness: .6, emissive: 0xffc678, emissiveIntensity: 0, emissiveMap: T.interior() }),
    clear: new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: .04, metalness: .4, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }),
    line: matte({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    lamp: std({ roughness: .4, emissive: 0xffe2b0, emissiveIntensity: 0 }),
    head: std({ roughness: .15, metalness: .4, emissive: 0xffffff, emissiveIntensity: .1 }),
    tail: std({ roughness: .25, emissive: 0xff1500, emissiveIntensity: .25 }),
    frond: matte({ map: T.frond(), alphaTest: .4, side: THREE.DoubleSide }),
    plate: std({ map: plate, roughness: .5 }),
  };
}
const SCALE = { asphalt: 4, paving: 1.6, plaster: 4, stone: 2.4, shutter: 1.2, bark: 1 };

// يجمع القطع الثابتة حسب الخامة لتقليل أوامر الرسم (مهم لأداء Quest 3)
export class Bucket {
  constructor() { this.g = {}; this.base = new THREE.Matrix4(); }
  add(mat, geo, m, color = 0xffffff) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (m) g.applyMatrix4(m);
    g.applyMatrix4(this.base);
    const n = g.attributes.position.count, c = C(color), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.morphAttributes = {}; g.clearGroups();
    (this.g[mat] ||= []).push(g); return this;
  }
  box(mat, w, h, d, x, y, z, color, rot) {
    const g = new THREE.BoxGeometry(w, h, d), s = SCALE[mat];
    if (s) {
      const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i) + x, Y = p.getY(i) + y, Z = p.getZ(i) + z;
        if (Math.abs(n.getY(i)) > .5) uv.setXY(i, X / s, Z / s); else if (Math.abs(n.getX(i)) > .5) uv.setXY(i, Z / s, Y / s); else uv.setXY(i, X / s, Y / s);
      }
    }
    const m = new THREE.Matrix4(); if (rot) m.makeRotationFromEuler(new THREE.Euler(...rot)); m.setPosition(x, y, z);
    return this.add(mat, g, m, color);
  }
  cyl(mat, r1, r2, h, x, y, z, color, rot, seg = 12) {
    const m = new THREE.Matrix4(); if (rot) m.makeRotationFromEuler(new THREE.Euler(...rot)); m.setPosition(x, y, z);
    return this.add(mat, new THREE.CylinderGeometry(r1, r2, h, seg), m, color);
  }
  beam(mat, a, b, w, d, color) {
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
    return this.add(mat, new THREE.BoxGeometry(w, a.distanceTo(b), d), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), q, V(1, 1, 1)), color);
  }
  build(mats, parent, cast = true) {
    for (const k in this.g) {
      const mesh = new THREE.Mesh(mergeGeometries(this.g[k]), mats[k]); mesh.name = k;
      mesh.castShadow = cast && !['line', 'clear'].includes(k); mesh.receiveShadow = k !== 'clear'; parent.add(mesh);
    }
    return parent;
  }
}

// ---------- السيارات (المقدمة باتجاه -Z) ----------
export function car(b, mat4, { color = 0xb9bec2, suv = false, open = false, patrol = false } = {}) {
  const prev = b.base.clone(); b.base.multiply(mat4);
  const belt = suv ? 1.12 : .97, roof = suv ? 1.8 : 1.45, wr = suv ? .39 : .33, ar = wr + .11, lift = suv ? .08 : 0, wx = suv ? 1.45 : 1.38;
  const rearRoof = suv ? -1.95 : -.95, rearBase = suv ? -2.2 : -1.72, front = .28, wbase = suv ? .98 : 1.08;
  const shape = (pts) => { const s = new THREE.Shape(); pts(s); return s; };
  const lower = shape(s => {
    s.moveTo(-2.28, .34 + lift); s.lineTo(-wx - ar, .3 + lift); s.absarc(-wx, wr, ar, Math.PI - .05, .05, true); s.lineTo(-wx + ar + .04, .25 + lift);
    s.lineTo(wx - ar - .04, .25 + lift); s.absarc(wx, wr, ar, Math.PI - .05, .05, true); s.lineTo(2.26, .32 + lift);
    s.quadraticCurveTo(2.4, .55 + lift, 2.27, belt - .24); s.quadraticCurveTo(1.9, belt - .05, wbase, belt);
    if (open) { s.lineTo(.8, belt); s.lineTo(.72, .62); s.lineTo(-1.25, .62); s.lineTo(-1.3, belt); }
    s.lineTo(suv ? -2.25 : -2.1, belt); s.quadraticCurveTo(-2.4, belt - .04, -2.36, .7 + lift); s.closePath();
  });
  const shapeCar = (geo) => {                                  // تضييق المقصورة والأطراف ليبدو الهيكل منحوتاً
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > belt) x *= 1 - (y - belt) * .3;
      x *= 1 - .13 * T.smooth(1.5, 2.5, Math.abs(z)); x *= 1 + .025 * Math.sin(T.clamp((y - .3) / (belt - .3)) * Math.PI);
      p.setXYZ(i, x, y, z);
    }
    geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
    const g = toCreasedNormals(mergeVertices(geo, 1e-3), .55);
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g;
  };
  const ext = (s, depth, bt, bs, seg = 3) => {
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bt > 0, bevelThickness: bt, bevelSize: bs, bevelSegments: seg, curveSegments: 14 });
    g.translate(0, 0, -depth / 2); g.rotateY(Math.PI / 2); return g;
  };
  b.add('paint', shapeCar(ext(lower, 1.58, .12, .035)), null, color);
  const gh = (o) => shape(s => { s.moveTo(wbase + o, belt - .02); s.lineTo(front + o, roof - .05); s.lineTo(rearRoof - o, roof - .05); s.lineTo(rearBase - o, belt - .02); s.closePath(); });
  const roofS = shape(s => { s.moveTo(front + .06, roof - .06); s.quadraticCurveTo(-.4, roof + .05, rearRoof - .05, roof - .05); s.lineTo(rearRoof - .05, roof - .09); s.lineTo(front + .06, roof - .1); s.closePath(); });
  b.add('paint', shapeCar(ext(roofS, 1.56, .07, .02)), null, color);
  const side = (x, y) => x * (y > belt ? 1 - (y - belt) * .3 : 1);
  for (const s of [-1, 1]) {
    const X0 = .845 * s, P = (sx, y) => V(side(X0, y), y, -sx);
    const pil = (a, c, w) => b.beam('paint', P(a, belt - .03), P(c, roof - .06), .06, w, color);
    pil(wbase, front, .07); pil(-.42, -.45, .1); pil(rearBase, rearRoof, .1); if (suv) pil(-1.42, -1.4, .09);
    b.box('metal', .05, .025, 2.9, .872 * s, belt + .005, .55, 0x2a2d30);
    b.box('paint', .2, .15, .11, 1.0 * s, belt + .08, -.72, color); b.box('glass', .17, .12, .01, 1.0 * s, belt + .08, -.66, 0x8898a0);
    for (const dz of [.12, 1.05]) b.box('metal', .03, .028, .17, .92 * s, belt - .14, dz + .1, 0x9aa0a4);
    for (const dz of [-.82, .42, 1.28]) b.box('plain', .012, belt - .42 - lift, .012, .928 * s, (belt + .34 + lift) / 2, dz, 0x101214);
    b.box('head', .36, .13, .1, .6 * s, belt - .27, -2.3, 0xf4f6f8, [0, -.22 * s, 0]);
    b.box('tail', .17, suv ? .36 : .16, .08, .72 * s, belt - .18, 2.35, 0xb01208, [0, .15 * s, 0]);
    for (const sx of [-wx, wx]) {
      const x = .78 * s;
      b.cyl('rubber', wr, wr, .23, x, wr, -sx, 0x17181a, [0, 0, Math.PI / 2], 26);
      b.cyl('metal', wr * .66, wr * .66, .235, x, wr, -sx, 0x3a3d40, [0, 0, Math.PI / 2], 20);
      b.cyl('metal', .05, .05, .25, x, wr, -sx, 0xb8bcc0, [0, 0, Math.PI / 2], 10);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; b.box('metal', .245, wr * .6, .055, x, wr + Math.cos(a) * wr * .33, -sx + Math.sin(a) * wr * .33, 0xb4b9bd, [a, 0, 0]); }
    }
  }
  b.box('plain', 1.15, .17, .06, 0, .53 + lift, -2.34, 0x121315); b.box('metal', .9, .03, .07, 0, .56 + lift, -2.36, 0xaeb4b8);
  b.box('plain', 1.5, .1, .1, 0, .38 + lift, 2.33, 0x17191b);
  const pl = new THREE.PlaneGeometry(.5, .125);
  b.add('plate', pl, new THREE.Matrix4().makeTranslation(0, .72 + lift, 2.42)); b.add('plate', pl, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, .4 + lift, -2.4));
  if (!open) b.add('glass', shapeCar(ext(gh(-.03), 1.56, .05, .01)), null, 0x1c2428);
  else {
    // مقصورة حقيقية: أبواب، مقاعد، مقود، لوحة عدادات (نافذة السائق مفتوحة)
    for (const s of [-1, 1]) {
      const door = shape(q => { q.moveTo(-1.32, .34); q.lineTo(.82, .34); q.lineTo(.82, belt); q.lineTo(-1.32, belt); q.closePath(); });
      b.add('paint', shapeCar(ext(door, .06, .02, .01)).translate(.868 * s, 0, 0), null, color);
      b.box('plain', .03, .5, 2, .8 * s, belt - .27, .25, 0x24221f);
      b.box('plain', .5, .16, .52, .39 * s, .72, .12, 0x35302b); b.box('plain', .48, .68, .15, .39 * s, 1.06, .44, 0x3a352f, [-.16, 0, 0]);
      b.box('plain', .25, .17, .1, .39 * s, 1.49, .53, 0x3a352f);
    }
    b.box('plain', 1.55, .32, .42, 0, belt - .13, -.72, 0x1d1e20, [.1, 0, 0]); b.box('glass', .28, .16, .02, 0, belt + .02, -.5, 0x101820);
    b.add('rubber', new THREE.TorusGeometry(.18, .016, 8, 28), new THREE.Matrix4().makeRotationX(-.42).setPosition(-.39, belt + .03, -.4), 0x111214);
    b.box('plain', .1, .07, .04, -.39, belt + .03, -.41, 0x111214, [-.42, 0, 0]); b.beam('plain', V(-.39, belt + .02, -.42), V(-.39, belt - .1, -.62), .05, .05, 0x111214);
    b.box('plain', 1.5, .5, .5, 0, .86, 1.12, 0x322e29); b.box('plain', 1.6, .03, 2.05, 0, .67, .24, 0x1c1a18); b.box('plain', 1.56, .02, .95, 0, belt + .035, 1.78, 0x26231f);
    const quad = (p) => { const g = new THREE.BufferGeometry().setFromPoints([p[0], p[1], p[2], p[0], p[2], p[3]]); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(12), 2)); g.computeVertexNormals(); b.add('clear', g); };
    const q = (x, sx, y) => V(side(x, y), y, -sx);
    quad([q(-.82, wbase, belt), q(.82, wbase, belt), q(.82, front, roof - .08), q(-.82, front, roof - .08)]);
    quad([q(-.82, rearBase, belt), q(.82, rearBase, belt), q(.82, rearRoof, roof - .08), q(-.82, rearRoof, roof - .08)]);
    quad([q(.84, .9, belt), q(.84, -.42, belt), q(.84, -.45, roof - .08), q(.84, .28, roof - .08)]);
    for (const s of [-1, 1]) quad([q(.84 * s, -.45, belt), q(.84 * s, -2.1, belt), q(.84 * s, -1.9, roof - .08), q(.84 * s, -.45, roof - .08)]);
  }
  if (patrol) {
    for (const s of [-1, 1]) b.box('paint', .02, .24, 1.75, .945 * s, .84, .05, 0x0b6b3f);
    b.box('metal', 1.2, .05, .26, 0, roof + .05, .35, 0x15171a);
  }
  b.base.copy(prev);
}

// ---------- المباني ----------
const PAL = [0xe6d6b8, 0xd9c3a0, 0xefe6d6, 0xcfb594, 0xe2cfc0, 0xd8d3c6];
const SHOPS = [['مخبز الحي', 'BAKERY', '#7a3b12'], ['صيدلية الشفاء', 'PHARMACY', '#0a6b45'], ['بقالة النور', 'GROCERY', '#9c1c1c'], ['مكتبة المعرفة', 'BOOKSHOP', '#1d3f73'],
  ['حلاق الأناقة', 'BARBER', '#222831'], ['مقهى الديوان', 'CAFE', '#4a2c1a'], ['مجوهرات اللؤلؤ', 'JEWELRY', '#5b4708'], ['اتصالات المدينة', 'MOBILE', '#30226b']];

function building(b, group, side, zc, w, floors, idx, night) {
  const D = 10, fh = 3.3, g0 = 4, H = g0 + floors * fh, col = PAL[idx % PAL.length];
  const M = new THREE.Matrix4().makeRotationY(side > 0 ? Math.PI : 0).setPosition(side * WALK, CURB, zc), prev = b.base.clone();
  b.base.multiply(M);
  const stone = idx % 3 === 1, body = stone ? 'stone' : 'plaster';
  b.box(body, D, H - g0, w, -D / 2, g0 + (H - g0) / 2, 0, col);
  b.box('plaster', D - .5, g0, w, -D / 2 - .25, g0 / 2, 0, 0xb8a88e);
  b.box(body, D + .16, .28, w + .06, -D / 2 + .08, g0 + .1, 0, 0xf0e6d2); b.box(body, D + .24, .34, w + .08, -D / 2 + .12, H - .05, 0, 0xeee2cc);
  b.box(body, .22, 1, w, -.11, H + .5, 0, col); b.box(body, .3, .12, w + .1, -.1, H + 1.04, 0, 0xeee2cc);
  // الدور الأرضي: محلات بواجهات غائرة
  const n = Math.max(1, Math.round(w / 4.6)), sw = w / n;
  for (let i = 0; i <= n; i++) b.box('stone', .55, g0, .5, -.22, g0 / 2, Math.min(w / 2 - .25, Math.max(-w / 2 + .25, -w / 2 + i * sw)), 0xcdbb9d);
  for (let i = 0; i < n; i++) {
    const z = -w / 2 + (i + .5) * sw, s = SHOPS[(idx * 2 + i) % SHOPS.length], closed = (idx + i) % 3 === 0;
    if (closed) b.box('shutter', .06, 2.75, sw - .5, -.4, 1.375, z, 0x9fa7aa);
    else {
      b.box((idx + i) % 2 ? 'glassLit' : 'glass', .04, 2.35, sw - .55, -.42, 1.5, z, 0x26343a); b.box('plain', .16, .35, sw - .5, -.36, .17, z, 0x3b3732);
      for (let k = -1; k <= 1; k++) b.box('metal', .07, 2.5, .06, -.36, 1.5, z + k * (sw - .6) / 2, 0x2b2e30);
      b.box('metal', .07, .06, sw - .5, -.36, 2.7, z, 0x2b2e30); b.box('metal', .08, .5, .03, -.32, 1.25, z + .22, 0xb9bcbe);
      const aw = [0x7d2020, 0x1f4d3a, 0x2b3f63][(idx + i) % 3];
      b.box('plain', 1.25, .04, sw - .55, .42, 2.86, z, aw, [0, 0, -.24]); b.box('plain', .02, .2, sw - .55, 1.03, 2.62, z, aw);
    }
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(sw - .7, .74), new THREE.MeshLambertMaterial({ map: T.textTexture(s[0], { sub: s[1], bg: s[2] }), emissive: 0xffffff, emissiveIntensity: 0 }));
    sg.material.emissiveMap = sg.material.map; night.push([sg.material, closed ? .12 : .8]);
    sg.position.set(.12, 3.42, z); sg.rotation.y = Math.PI / 2; sg.applyMatrix4(M); group.add(sg); b.box('metal', .16, .84, sw - .6, .02, 3.42, z, 0x23262a);
  }
  // النوافذ والشرفات والمكيفات
  const wn = Math.max(2, Math.floor(w / 2.7)), ws = w / wn;
  for (let f = 0; f < floors; f++) for (let i = 0; i < wn; i++) {
    const z = -w / 2 + (i + .5) * ws, y = g0 + f * fh + 1.72, k = T.rnd(), W = 1.2, Hh = 1.6;
    b.box(k > .62 ? 'glassLit' : 'glass', .05, Hh, W, .005, y, z, 0x2b383f);
    b.box('metal', .06, Hh, .05, .03, y, z, 0xd8d4ca); b.box('metal', .06, .05, W, .03, y + .28, z, 0xd8d4ca);
    for (const s of [-1, 1]) b.box('plaster', .2, Hh + .3, .15, .08, y, z + s * (W / 2 + .06), 0xf3ead9);
    b.box('plaster', .26, .17, W + .46, .1, y + Hh / 2 + .1, z, 0xf3ead9); b.box('plaster', .32, .12, W + .46, .13, y - Hh / 2 - .08, z, 0xf3ead9);
    if (idx % 2 === 0 && i % 2 === 1) {                      // شرفة بدرابزين معدني
      b.box('plaster', 1.05, .14, W + 1, .52, y - 1.12, z, 0xe9dcc4);
      b.box('metal', .04, .05, W + 1, 1, y - .1, z, 0x2e2c2a); for (const s of [-1, 1]) b.box('metal', 1, .05, .04, .5, y - .1, z + s * (W / 2 + .48), 0x2e2c2a);
      for (let q = 0; q <= 12; q++) b.box('metal', .02, .95, .02, 1, y - .57, z - (W + .96) / 2 + q * (W + .96) / 12, 0x2e2c2a);
    } else if (k < .42) {
      b.box('plain', .36, .52, .78, .22, y - 1.2, z + .1, 0xdad8d0); b.cyl('plain', .19, .19, .02, .41, y - 1.2, z, 0x4a4c4c, [0, 0, Math.PI / 2], 16);
    }
    if (idx % 3 === 2 && i % 2 === 0) for (let q = 0; q < 7; q++) b.box('plain', .05, Hh, .05, .24, y, z - .5 + q / 6, 0x6b4a2c);  // مشربية خشبية
  }
  b.cyl('plain', .6, .6, 1.3, -3, H + 1.1, w / 4, 0xe8e6df, null, 18); b.cyl('metal', .45, .05, .16, -1.6, H + 1.5, -w / 4, 0xcfcfcb, [.5, 0, -.8], 18);
  b.base.copy(prev);
}

function palm(b, x, z, h) {
  let p = V(x, CURB, z); const lean = V(T.rnd() - .5, 0, T.rnd() - .5).multiplyScalar(.6);
  for (let i = 0; i < 7; i++) { const q = V(x + lean.x * (i / 6) ** 2, CURB + h * (i + 1) / 7, z + lean.z * (i / 6) ** 2); const r = .2 - i * .009;
    b.add('bark', new THREE.CylinderGeometry(r - .015, r + .02, p.distanceTo(q) + .03, 10, 1, true), new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize()), V(1, 1, 1))); p = q; }
  for (let i = 0; i < 26; i++) {
    const g = new THREE.PlaneGeometry(.95, 3, 2, 7), a = g.attributes.position, L = 2.5 + T.rnd() * .7, droop = .5 + (i % 3) * .42;
    for (let k = 0; k < a.count; k++) { const t = (a.getY(k) + 1.5) / 3, X = a.getX(k); a.setXYZ(k, X * (1 - .25 * t), Math.sin(t * 1.5) * (1.15 - droop * .7) - t * t * droop * 1.5 - Math.abs(X) * .4, t * L); }
    g.computeVertexNormals(); b.add('frond', g, new THREE.Matrix4().makeRotationY(i * 2.399 + T.rnd() * .3).setPosition(p.x, p.y, p.z), 0xe8f0d8);
  }
  b.box('stone', 1.2, .3, .12, x, CURB + .12, z + .54, 0xb9a98c); b.box('stone', 1.2, .3, .12, x, CURB + .12, z - .54, 0xb9a98c); b.box('stone', .12, .3, 1.2, x + .54, CURB + .12, z, 0xb9a98c); b.box('stone', .12, .3, 1.2, x - .54, CURB + .12, z, 0xb9a98c);
  b.box('plain', .96, .2, .96, x, CURB + .1, z, 0x5a4634);
}

export function buildWorld(scene) {
  T.reseed(41);
  const mats = makeMaterials(), b = new Bucket(), group = new THREE.Group(), night = [], colliders = [], pools = [];
  const solid = (x1, x2, z1, z2) => colliders.push([Math.min(x1, x2), Math.max(x1, x2), Math.min(z1, z2), Math.max(z1, z2)]);
  // الطريق
  b.box('asphalt', 2 * ROAD, .1, 116, 0, -.05, -12, 0xffffff);
  for (const s of [-1, 1]) {
    b.box('paving', WALK - ROAD - .2, CURB + .1, 116, s * (ROAD + .2 + (WALK - ROAD - .2) / 2), CURB / 2 - .05, -12, 0xffffff);
    for (let z = -69; z < 45; z += 1) b.box('plaster', .2, CURB + .1, .985, s * (ROAD + .1), CURB / 2 - .05 + .004, z + .5, (Math.floor(z / 2) & 1) ? 0xe9e6dc : 0x3a3a3a);
    b.box('line', .12, .004, 116, s * (ROAD - .35), .002, -12, 0xd8c98a);
  }
  for (let z = -66; z < 44; z += 6) if (Math.abs(z + 24) > 4) b.box('line', .13, .004, 3, 0, .002, z, 0xdedbd0);
  for (let i = -4; i <= 4; i++) b.box('line', .5, .004, 3.2, i * .95, .002, -24, 0xd9d6cc);
  b.cyl('metal', .34, .34, .012, -1.4, .004, -9, 0x55514a, null, 24); b.cyl('metal', .34, .34, .012, 2, .004, 9.5, 0x55514a, null, 24);
  // صفوف المباني مع زقاق في الجهة اليمنى
  let i = 0;
  for (const [s, list] of [[-1, [[34, 14, 3], [19, 15, 4], [4, 14, 3], [-10, 13, 5], [-24, 14, 3], [-39, 15, 4], [-54, 14, 3]]], [1, [[33, 15, 4], [18, 14, 3], [3.5, 14, 4], [-9.5, 11, 3], [-25.5, 14, 4], [-40, 14, 3], [-54.5, 14, 5]]]])
    for (const [z, w, f] of list) building(b, group, s, z, w, f, i++, night);
  b.box('asphalt', 10, .1, 4.2, 13.7, CURB - .05, -16.8, 0xd0c8b8); b.box('plaster', .3, 7, 4.2, 18.6, 3.5, -16.8, 0xbfae92);   // الزقاق
  solid(WALK - .15, 40, -14.9, 60); solid(WALK - .15, 40, -80, -18.6); solid(17.8, 40, -19, -14); solid(-40, -WALK + .15, -80, 60); solid(-40, 40, 38, 60); solid(-40, 40, -80, -58);
  for (const z of [-66, 46]) { b.box('plaster', 46, 13, 8, 0, 6.5, z + Math.sign(z) * 4, 0xd9c8a8); for (let f = 0; f < 3; f++) for (let k = -5; k <= 5; k++) b.box(T.rnd() > .6 ? 'glassLit' : 'glass', 1.3, 1.7, .1, k * 3, 3.2 + f * 3.5, z + (z < 0 ? .05 : -.05), 0x2b383f); }
  // أفق المدينة ومئذنة
  for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, r = 92 + T.rnd() * 46, h = 14 + T.rnd() * 26; b.box('plain', 12 + T.rnd() * 10, h, 12, Math.cos(a) * r, h / 2, Math.sin(a) * r - 12, [0xb9ae9c, 0xa9a398, 0xc4b69e][k % 3], [0, -a, 0]); }
  b.cyl('plaster', 1.5, 1.7, 27, 9, 13, -84, 0xece2cc, null, 12); b.cyl('plaster', 2.3, 1.7, 1.2, 9, 26.5, -84, 0xe2d5ba, null, 12); b.cyl('plaster', 1, 1.1, 5, 9, 29.5, -84, 0xece2cc, null, 12); b.cyl('plaster', .05, 1.2, 3, 9, 33.5, -84, 0x4d7a68, null, 12);
  // إنارة ونخيل وتجهيزات
  for (const s of [-1, 1]) for (let z = 30; z > -58; z -= 17) {
    const X = s * 5.2, Z = z + (s > 0 ? 5 : 0);
    b.cyl('metal', .055, .09, 6.6, X, 3.4, Z, 0x31363a, null, 10); b.cyl('metal', .16, .2, .5, X, .38, Z, 0x31363a, null, 10); b.beam('metal', V(X, 6.6, Z), V(X - s * 1.7, 7, Z), .07, .07, 0x31363a);
    b.box('metal', .72, .09, .26, X - s * 1.9, 7.02, Z, 0x31363a); b.box('lamp', .6, .02, .2, X - s * 1.9, 6.965, Z, 0xfff3d8); pools.push(V(X - s * 1.9, 6.7, Z)); solid(X - .12, X + .12, Z - .12, Z + .12);
  }
  for (const [x, z] of [[-6.6, 22], [-6.6, 9.5], [-6.6, -3], [-6.6, -18.5], [-6.6, -32], [-6.6, -46], [6.7, 26], [6.7, 12.5], [6.7, -23], [6.7, -34], [6.7, -47]]) { palm(b, x, z, 5.6 + T.rnd() * 1.8); solid(x - .6, x + .6, z - .6, z + .6); }
  for (const [x, z] of [[-7.9, 2.5], [7.9, -4], [7.9, -30]]) { b.box('plain', .55, .9, .55, x, CURB + .45, z, 0x2f5b45); b.box('plain', .6, .1, .6, x, CURB + .94, z, 0x20402f); solid(x - .3, x + .3, z - .3, z + .3); }
  for (const z of [-7, 6]) { for (let k = 0; k < 4; k++) b.box('plain', .1, .035, 1.8, -7.75 + k * .125, CURB + .46, z, 0x7a5232); for (let k = 0; k < 3; k++) b.box('plain', .035, .1, 1.8, -7.88, CURB + .6 + k * .13, z, 0x7a5232); for (const s of [-1, 1]) b.box('metal', .5, .46, .06, -7.6, CURB + .23, z + s * .75, 0x26292b); solid(-8, -7.2, z - .9, z + .9); }
  for (const [x, z] of [[9.6, -18.2], [10.2, -18.1], [9.8, -17.6]]) b.box('plain', .5, .42, .5, x, CURB + .21, z, 0x9b7444, [0, x, 0]);
  const cone = (x, z) => { b.cyl('plain', .03, .15, .6, x, .33, z, 0xe8541a, null, 14); b.cyl('plain', .075, .105, .13, x, .38, z, 0xf4f1ea, null, 14); b.box('plain', .38, .04, .38, x, .02, z, 0x202020); };
  for (const [x, z] of [[-.4, 11.6], [1, 12.2], [2.4, 12.8]]) cone(x, z);
  // سيارات متوقفة
  const at = (x, z, r = 0) => new THREE.Matrix4().makeRotationY(r).setPosition(x, 0, z);
  for (const [x, z, c, suv, r] of [[-3.35, 14, 0xe9eaec, 0, Math.PI], [-3.4, 1.6, 0x7a1b1b, 0, Math.PI], [-3.35, -13, 0x20252c, 1, Math.PI], [-3.4, -31, 0xc9c4b6, 1, Math.PI], [3.35, -29.5, 0x31506e, 0, 0], [3.4, -36, 0xededed, 1, 0], [3.35, 21, 0x8d9296, 0, 0], [-3.35, -42, 0x4a4d50, 0, Math.PI]]) { car(b, at(x, z, r), { color: c, suv: !!suv }); solid(x - 1, x + 1, z - 2.45, z + 2.45); }
  // دورية الشرطة
  const PX = 2.6, PZ = 6.2; car(b, at(PX, PZ), { color: 0xf3f4f4, suv: true, patrol: true }); solid(PX - 1, PX + 1, PZ - 2.45, PZ + 2.45);
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .3), new THREE.MeshStandardMaterial({ map: T.textTexture('الشرطة', { w: 512, h: 128, bg: '#0b6b3f', font: 96, border: false }), roughness: .3 })); m.position.set(PX + .958 * s, .84, PZ + .05); m.rotation.y = s * Math.PI / 2; group.add(m); }
  const bar = [0xff1a10, 0x1446ff].map((c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.52, .13, .24), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0, roughness: .2 })); m.position.set(PX + (k ? .29 : -.29), 1.94, PZ + .35); group.add(m); return m; });
  const flash = new THREE.PointLight(0xff0000, 0, 24, 1.6); flash.position.set(PX, 2.5, PZ - .4); group.add(flash);
  b.build(mats, group); scene.add(group);

  // إضاءة
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 20, bottom: -20, near: 1, far: 90 }); const fill = new THREE.HemisphereLight(0xfff1dc, 0xb09a7c, 1); group.add(sun, sun.target, fill);
  const lamps = pools.filter(p => p.z < 14 && p.z > -26).map(p => { const l = new THREE.PointLight(0xffcf94, 70, 17, 1.7); l.position.copy(p); l.visible = false; group.add(l); return l; });
  const cache = {};
  function setTime(isNight, renderer) {
    const key = isNight ? 'n' : 'd', dir = isNight ? V(-.55, .75, -.4).normalize() : V(-.3, .62, .72).normalize();
    if (!cache[key]) { const bg = T.skyTexture(isNight, dir), pm = new THREE.PMREMGenerator(renderer); cache[key] = { bg, env: pm.fromEquirectangular(bg).texture }; pm.dispose(); }
    scene.background = cache[key].bg; scene.environment = cache[key].env; scene.environmentIntensity = isNight ? 2.2 : 1.9;
    scene.fog = new THREE.Fog(isNight ? 0x2a2630 : 0xd8cfbf, 30, isNight ? 170 : 210);
    sun.color.set(isNight ? 0x8fa8d8 : 0xffe9c8); sun.intensity = isNight ? .5 : 5; sun.target.position.set(1, 0, -6); sun.position.copy(sun.target.position).addScaledVector(dir, 45);
    fill.intensity = isNight ? .5 : 2.7; fill.color.set(isNight ? 0x8a9cc8 : 0xe9eef5); fill.groundColor.set(isNight ? 0x4a4038 : 0xb8a284); flash.visible = isNight; lamps.forEach(l => l.visible = isNight); mats.lamp.emissiveIntensity = isNight ? 6 : 0; mats.glassLit.emissiveIntensity = isNight ? .95 : 0; mats.head.emissiveIntensity = isNight ? 1.2 : .1; mats.tail.emissiveIntensity = isNight ? 1.3 : .25;
    night.forEach(([m, v]) => m.emissiveIntensity = isNight ? v : 0); renderer.shadowMap.needsUpdate = true;
    world.night = isNight;
  }
  const world = {
    kind: 'street', group, mats, colliders, setTime, sun, night: false, floor: x => Math.abs(x) > ROAD + .1 ? CURB : 0,
    update(t) {                                              // وميض خفيف آمن (أقل من 3 ومضات/ثانية)
      const k = Math.floor(t * 2.4) % 2; bar[0].material.emissiveIntensity = k ? 0.1 : 5; bar[1].material.emissiveIntensity = k ? 5 : .1;
      flash.color.set(k ? 0x2050ff : 0xff2010); flash.intensity = world.night ? 26 : 5;
    },
    makeCar(opts, x, z) { const q = new Bucket(), g = new THREE.Group(); car(q, new THREE.Matrix4(), opts); q.build(mats, g); g.position.set(x, 0, z); return g; },
  };
  return world;
}
