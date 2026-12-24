// شخصيات بشرية مفصلية مبنية إجرائياً، مع وضعيات وحركة
import { makeMotion, BASE } from './motion.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smooth, clamp, fabric } from './textures.js';

const col = h => new THREE.Color(h);
let clothTex;
const clothMat = () => { clothTex ||= fabric(); return new THREE.MeshLambertMaterial({ map: clothTex.map, normalMap: clothTex.normalMap, vertexColors: true, normalScale: new THREE.Vector2(.45, .45) }); };
const skinMat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .56 });

// سطح مشدود على حلقات بيضاوية: [y, rx, rz, cx, cz]
function loft(rings, color, { seg = 20, sup = 1, wr = 0, freq = 26 } = {}) {
  const pos = [], uv = [], idx = [], n = rings.length;
  rings.forEach(([y, rx, rz, cx = 0, cz = 0], i) => {
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = p => Math.sign(p) * Math.abs(p) ** sup;
      const w = 1 + wr * Math.sin(y * freq + Math.sin(a * 2) * 1.6) * Math.sin(a * 3 + y * 9);
      pos.push(cx + f(c) * rx * w, y, cz + f(s) * rz * w); uv.push(k / seg * 2, y * 2.5);
      if (i < n - 1 && k < seg) { const p = i * (seg + 1) + k, q = p + seg + 1; rings[0][0] > rings[n - 1][0] ? idx.push(p, p + 1, q, q, p + 1, q + 1) : idx.push(p, q, p + 1, q, q + 1, p + 1); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const N = g.attributes.normal;                               // لحام خط الالتقاء
  for (let i = 0; i < n; i++) { const a = i * (seg + 1), b = a + seg, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return paint(g, color);
}
function paint(g, color) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position, c = typeof color === 'function' ? null : col(color);
  for (let i = 0; i < n; i++) (c || color(p.getX(i), p.getY(i), p.getZ(i))).toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const move = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); return g; };
const merge = list => mergeGeometries(list.map(g => { const q = g.index ? g.toNonIndexed() : g; return q; }));
// طرف منتفخ النهايات كي تتداخل المفاصل
const limb = (L, prof, color, o) => { const r = [[prof[0][1] * .85, .001, .001]]; r.push([prof[0][1] * .6, prof[0][1] * .75, prof[0][1] * .75]); for (const [t, a, b = a, cx = 0, cz = 0] of prof) r.push([-t * L, a, b, cx, cz]); const e = prof[prof.length - 1]; r.push([-L - e[1] * .5, e[1] * .8, (e[2] ?? e[1]) * .8, e[3] || 0, e[4] || 0], [-L - e[1] * .8, .001, .001, e[3] || 0, e[4] || 0]); return loft(r, color, o); };

function headGeometry(skin, hair, beard) {
  const S = col(skin), H = col(hair), lip = col(skin).lerp(col(0x8a3a34), .42), dark = col(skin).multiplyScalar(.72);
  const E = (v, c, w) => Math.exp(-(((v - c) / w) ** 2));
  const shape = (d) => {
    const { x, y, z } = d, f = smooth(-.1, .7, z), ax = Math.abs(x);
    let rx = .0755, ry = .118, rz = .096;
    const jaw = smooth(.05, -.85, y); rx *= 1 - jaw * .2; if (z < 0) rz *= 1 - jaw * .32 + .06 * smooth(0, .5, y);
    let X = x * rx, Y = y * ry, Z = z * rz;
    Z += f * (.004 * E(y, .3, .1) * (1 - E(ax, 0, .12) * .4)                              // الحاجب
      - .0125 * E(ax, .37, .17) * E(y, .13, .13)                                          // محجر العين
      + .023 * E(x, 0, .085 + .06 * smooth(.1, -.2, y)) * smooth(.26, -.12, y) * smooth(-.27, -.19, y)   // الأنف
      + .006 * E(ax, .13, .06) * E(y, -.17, .06)
      + .004 * E(ax, .52, .2) * E(y, -.1, .2)
      + .0065 * E(x, 0, .22) * (E(y, -.43, .045) + E(y, -.54, .055)) - .004 * E(x, 0, .26) * E(y, -.485, .022)
      - .004 * E(y, -.66, .07) * E(x, 0, .3) + .009 * E(x, 0, .3) * E(y, -.86, .16));
    return new THREE.Vector3(X, Y, Z);
  };
  const g = new THREE.SphereGeometry(1, 72, 60); g.rotateY(-Math.PI / 2);
  const p = g.attributes.position, c = new Float32Array(p.count * 3), d = new THREE.Vector3();
  const hairline = (d) => { const back = smooth(.35, -.25, d.z); return .62 - back * .95 - smooth(.55, .95, Math.abs(d.x)) * .28 * smooth(-.4, .3, d.z); };
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i); const q = shape(d), ax = Math.abs(d.x), k = S.clone();
    if (d.z > .2) {
      k.lerp(lip, .85 * E(d.x, 0, .2) * clamp(E(d.y, -.43, .04) + E(d.y, -.535, .05)));
      k.lerp(col(0x4a1f1c), .8 * E(d.x, 0, .23) * E(d.y, -.485, .012));
      k.lerp(dark, .5 * E(ax, .37, .16) * E(d.y, .13, .1));
      const by = .325 - .16 * (ax - .36) ** 2 * 6; k.lerp(H, .92 * smooth(.13, .18, ax) * smooth(.62, .54, ax) * E(d.y, by, .034));
      k.lerp(col(0x5a2c22), .5 * E(ax, .075, .035) * E(d.y, -.235, .025));
    }
    const bz = smooth(-.32, -.5, d.y + .22 * smooth(.35, .7, ax)) * smooth(-.35, .0, d.z), mous = E(d.y, -.335, .05) * smooth(.36, .28, ax) * smooth(.2, .5, d.z);
    const mouth = E(d.x, 0, .24) * E(d.y, -.485, .085); if (beard) k.lerp(H, beard * clamp(bz * (1 - mouth) + mous));
    k.toArray(c, i * 3); p.setXYZ(i, q.x, q.y, q.z);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals();
  // الشعر: قشرة خارجية فوق خط الشعر
  const h = new THREE.SphereGeometry(1, 72, 60); h.rotateY(-Math.PI / 2); const hp = h.attributes.position, keep = [];
  for (let i = 0; i < hp.count; i++) { d.fromBufferAttribute(hp, i); const over = d.y - hairline(d), t = smooth(-.03, .12, over); keep.push(over > -.05); const n = Math.sin(d.x * 60 + d.z * 23) * Math.sin(d.z * 47 + d.y * 31) * .0012; const q = shape(d).multiplyScalar(1 + t * .1 - (1 - t) * .03).addScaledVector(d, n * t); if (d.y > 0) q.y += .004 * t; hp.setXYZ(i, q.x, q.y, q.z); }
  h.setIndex([...h.index.array].reduce((o, _, i, A) => { if (i % 3 === 0 && (keep[A[i]] || keep[A[i + 1]] || keep[A[i + 2]])) o.push(A[i], A[i + 1], A[i + 2]); return o; }, [])); h.computeVertexNormals(); paint(h, hair);
  const parts = [g, h];
  for (const s of [-1, 1]) {
    parts.push(move(paint(new THREE.SphereGeometry(.0122, 16, 12), 0xe9e4de), s * .0285, .0145, .0735));
    parts.push(move(paint(new THREE.SphereGeometry(.0062, 12, 10), 0x2a1810), s * .0283, .0142, .0806));
    parts.push(move(paint(new THREE.SphereGeometry(.0136, 18, 8, 0, Math.PI * 2, 0, Math.PI * .34), col(skin).multiplyScalar(.9)), s * .0285, .0145, .0733, .32));
    parts.push(move(paint(new THREE.SphereGeometry(.0132, 18, 6, 0, Math.PI * 2, 0, Math.PI * .23), skin), s * .0285, .0145, .0733, Math.PI - .5));
    parts.push(move(paint(new THREE.SphereGeometry(1, 12, 10), skin).scale(.009, .029, .018), s * .0765, .002, -.006, .15, s * .35));
  }
  return merge(parts);
}

export function handGeometry(color, s = 1, curl = .5) {     // s: جهة الإبهام
  const parts = [loft([[.01, .02, .017], [-.02, .027, .016], [-.055, .038, .015], [-.085, .039, .013], [-.1, .001, .001]], color, { seg: 14 })];
  const fing = (x, y, len, r, rx, rz) => { const seg = len / 2, q = new THREE.CapsuleGeometry(r, seg, 4, 8), a = move(q.clone(), 0, -seg / 2, 0), b = move(move(q.clone(), 0, -seg / 2, 0), 0, -seg, 0, -rx * 1.1); return move(paint(merge([a, b]), color), x, y, 0, -rx, 0, rz); };
  for (let i = 0; i < 4; i++) parts.push(fing((i - 1.5) * .0185, -.086, [.07, .08, .076, .058][s > 0 ? 3 - i : i], .0088, curl * (.7 + i * .06), (i - 1.5) * .05));
  parts.push(fing(s * .032, -.03, .062, .0105, curl * .4, s * .65));
  return merge(parts);
}

// ---------- الوضعيات (زوايا بالراديان) ----------
const P = Math.PI;
const SIT = { ik: 0, y: -.12, hipR: [-1.45, 0, -.12], hipL: [-1.45, 0, .12], knR: [1.25, 0, 0], knL: [1.25, 0, 0], spine: [-.12, 0, 0] };
export const POSES = {
  idle: {},
  talk: { arms: .35, shR: [-.35, 0, -.22], elR: [-1.35, 0, 0], shL: [-.1, 0, .16], elL: [-.5, 0, 0] },
  angry: { arms: .35, shR: [-.5, 0, -.55], elR: [-1.2, 0, 0], shL: [-.5, 0, .55], elL: [-1.2, 0, 0], spine: [.1, 0, 0] },
  handsUp: { arms: 0, shR: [0, 0, -1.75], elR: [0, 0, -1.2], shL: [0, 0, 1.75], elL: [0, 0, 1.2] },
  kneel: { ik: 0, y: -.42, hipR: [-.1, 0, -.1], hipL: [-.1, 0, .1], knR: [1.62, 0, 0], knL: [1.62, 0, 0], shR: [-.3, 0, -1.6], elR: [0, 0, -1.9], shL: [-.3, 0, 1.6], elL: [0, 0, 1.9], head: [.15, 0, 0] },
  back: { arms: 0, shR: [-.25, .3, -.1], elR: [-1.2, 0, 0], shL: [-.35, -.3, .1], elL: [-1.25, 0, 0], spine: [.18, 0, 0], head: [.25, 0, 0] },
  reach: { arms: 0, shR: [.55, 0, -.32], elR: [-1.25, .3, 0], shL: [-.2, 0, .3], elL: [-.4, 0, 0], spine: [.05, -.25, 0] },
  showPhone: { arms: 0, shR: [-1.05, .25, -.1], elR: [-.95, 0, 0], shL: [-.25, 0, .5], elL: [-.8, 0, 0] },
  aim: { arms: 0, st: [-.17, .06, 0], shR: [-1.46, 0, .15], elR: [-.1, 0, 0], shL: [-1.42, 0, -.43], elL: [-.14, 0, 0], hipR: [.16, 0, -.12], hipL: [-.24, 0, .12], knL: [.28, 0, 0], y: -.03 },
  knifeLow: { arms: .35, shR: [-.25, 0, -.3], elR: [-.85, 0, 0], shL: [-.3, 0, .35], elL: [-.7, 0, 0], spine: [.1, 0, 0], y: -.02 },
  knifeUp: { arms: .15, st: [-.12, .05, 0], shR: [-2.1, 0, -.35], elR: [-1.0, 0, 0], shL: [-1.0, 0, .3], elL: [-.6, 0, 0], spine: [.22, 0, 0], y: -.04 },
  wave: { arms: 0, shR: [0, 0, -2.5], elR: [0, 0, -.5], shL: [0, 0, 2.2], elL: [0, 0, .5] },
  limp: { ik: 0, shR: [-.3, 0, -1.3], elR: [-.3, 0, 0], shL: [-.3, 0, 1.3], elL: [-.3, 0, 0], head: [.55, .2, .2], spine: [.2, 0, 0] },
  sitDeck: { ik: 0, y: -.72, hipR: [-1.7, 0, -.12], hipL: [-1.7, 0, .12], knR: [1.5, 0, 0], knL: [1.5, 0, 0], spine: [.3, 0, 0], head: [.1, 0, 0], shR: [-.9, .35, 0], elR: [-1.2, 0, 0], shL: [-.9, -.35, 0], elL: [-1.2, 0, 0] },
  // حركات الاقتحام
  startle: { arms: 0, y: -.1, st: [-.08, .05, 0], shR: [-.7, 0, -.5], elR: [-1.3, 0, 0], shL: [-.7, 0, .5], elL: [-1.3, 0, 0], spine: [-.1, 0, 0], head: [-.08, 0, 0] },
  ready: { arms: .12, y: -.06, st: [-.12, .05, 0], shR: [-.62, .5, .02], elR: [-.95, 0, 0], shL: [-.72, -.72, -.02], elL: [-1.0, 0, 0], spine: [.14, 0, 0] },
  cover: { arms: 0, y: -.42, st: [-.2, .06, 0], shR: [-.75, .5, 0], elR: [-1.45, 0, 0], shL: [-.8, -.68, 0], elL: [-1.45, 0, 0], spine: [.36, 0, 0], head: [-.2, 0, 0] },
  aimLow: { arms: 0, y: -.3, st: [-.2, .07, 0], shR: [-1.46, 0, .15], elR: [-.1, 0, 0], shL: [-1.42, 0, -.43], elL: [-.14, 0, 0], spine: [.16, 0, 0] },
  hurtArm: { arms: 0, y: -.14, st: [-.1, .06, 0], shR: [-.1, 0, -.1], elR: [-.5, 0, 0], shL: [-.75, -.75, 0], elL: [-1.5, 0, 0], spine: [.32, -.18, .08], head: [.12, .1, 0] },
  buckle: { arms: 0, y: -.4, st: [-.06, .07, 0], spine: [.42, .12, .1], head: [.5, 0, .1], shR: [-.35, 0, -.35], elR: [-.6, 0, 0], shL: [-.45, 0, .3], elL: [-.9, 0, 0] },
  sag: { ik: 0, arms: 0, y: -.5, rx: -.42, hipR: [-1.15, 0, -.2], hipL: [-.95, 0, .16], knR: [1.75, 0, 0], knL: [1.5, 0, 0], spine: [.2, .15, .15], head: [.35, 0, .2], shR: [-.1, 0, -.6], elR: [-.4, 0, 0], shL: [-.2, 0, .5], elL: [-.5, 0, 0] },
  cower: { ik: 0, y: -.42, hipR: [-.3, 0, -.12], hipL: [-.3, 0, .12], knR: [1.85, 0, 0], knL: [1.85, 0, 0], spine: [.75, 0, 0], head: [.45, 0, 0], shR: [-1.5, 0, -.5], elR: [-2.1, 0, 0], shL: [-1.5, 0, .5], elL: [-2.1, 0, 0] },
  // التسلق (خطوتان متبادلتان)، والقيادة واقفاً، والتقييد خلف الظهر
  climbA: { ik: 0, arms: 0, shR: [-2.55, 0, -.08], elR: [-.3, 0, 0], shL: [-1.5, 0, .08], elL: [-1.2, 0, 0], hipR: [-.3, 0, -.1], knR: [.45, 0, 0], hipL: [-1.2, 0, .1], knL: [1.5, 0, 0], spine: [.06, 0, 0], head: [-.25, 0, 0] },
  climbB: { ik: 0, arms: 0, shL: [-2.55, 0, .08], elL: [-.3, 0, 0], shR: [-1.5, 0, -.08], elR: [-1.2, 0, 0], hipL: [-.3, 0, .1], knL: [.45, 0, 0], hipR: [-1.2, 0, -.1], knR: [1.5, 0, 0], spine: [.06, 0, 0], head: [-.25, 0, 0] },
  helm: { arms: 0, st: [-.05, .06, 0], shR: [-.62, .2, 0], elR: [-1.0, 0, 0], shL: [-.62, -.2, 0], elL: [-1.0, 0, 0] },
  cuffed: { ik: 0, y: -.42, arms: 0, hipR: [-.1, 0, -.1], hipL: [-.1, 0, .1], knR: [1.62, 0, 0], knL: [1.62, 0, 0], shR: [.62, 0, .16], elR: [-.3, 0, .55], shL: [.62, 0, -.16], elL: [-.3, 0, -.55], spine: [.12, 0, 0], head: [.3, 0, 0] },
  offer: { ik: 0, shR: [-.4, 0, -.7], elR: [-.7, 0, 0], spine: [.5, 0, 0], head: [-.3, 0, 0], hipR: [-.5, 0, 0], hipL: [-.5, 0, 0], knR: [.9, 0, 0], knL: [.9, 0, 0], y: -.2 },
  fall: { ik: 0, y: .11, rx: -P / 2, shR: [-.2, 0, -.9], elR: [-.5, 0, 0], shL: [-.1, 0, .6], elL: [-.4, 0, 0], hipR: [-.35, 0, -.15], knR: [.7, 0, 0], hipL: [-.05, 0, .15], head: [0, .5, 0] },
  stun: { arms: 0, shR: [.15, 0, -.2], elR: [-1.5, 0, 0], shL: [.15, 0, .2], elL: [-1.5, 0, 0], spine: [-.18, 0, 0], head: [-.3, 0, 0], knR: [.2, 0, 0], knL: [.2, 0, 0] },
  drive: { ...SIT, shR: [-.95, .1, -.05], elR: [-.55, 0, 0], shL: [-.95, -.1, .05], elL: [-.55, 0, 0] },
  driveTurn: { ...SIT, spine: [-.05, .35, 0], head: [0, .5, 0], shR: [-.95, .1, -.05], elR: [-.55, 0, 0], shL: [-.9, .2, .2], elL: [-.8, 0, 0] },
  driveReach: { ...SIT, spine: [.42, -.5, .12], shR: [-1.15, -.15, -.35], elR: [-.1, 0, 0], shL: [-.9, -.1, .05], elL: [-.6, 0, 0], head: [.1, -.3, 0] },
  driveUp: { ...SIT, spine: [-.05, .25, 0], head: [0, .45, 0], shR: [-1.35, 0, -.35], elR: [-1.3, 0, 0], shL: [-1.35, 0, .35], elL: [-1.3, 0, 0] },
  driveOffer: { ...SIT, spine: [0, .6, 0], head: [0, .4, 0], shR: [-1.25, .75, 0], elR: [-.35, 0, 0], shL: [-.6, 0, .2], elL: [-.8, 0, 0] },
};

export function makePerson({ skin = 0xb98a66, hair = 0x17110d, beard = .55, top = 0x5a6b78, pants = 0x2b3038, shoes = 0x1c1a18, jacket = false, vest = 0, helmet = 0, scale = 1 } = {}) {
  const root = new THREE.Group(), body = new THREE.Group(), J = {}, cm = clothMat(), sm = skinMat(), meshes = [];
  root.add(body); root.scale.setScalar(scale);
  const joint = (n, parent, x, y, z) => { const o = new THREE.Group(); o.position.set(x, y, z); parent.add(o); J[n] = o; return o; };
  const put = (o, list, mat, part) => { const m = new THREE.Mesh(merge(list), mat); m.castShadow = m.receiveShadow = true; m.userData.part = part; o.add(m); meshes.push(m); return m; };
  const k = jacket ? 1.1 : 1, dk = col(top).multiplyScalar(.72);
  const hips = joint('hips', body, 0, .95, 0), spine = joint('spine', hips, 0, .06, 0), head = joint('head', spine, 0, .505, -.008);
  put(hips, [loft([[.1, .001, .001], [.095, .145, .1], [.03, .158, .112, 0, -.004], [-.04, .17, .118, 0, -.008], [-.1, .165, .112, 0, -.006], [-.14, .1, .08], [-.15, .001, .001]], pants, { sup: .86, wr: .012 }), loft([[.075, .152, .107], [.035, .162, .117]], 0x1a1512, { sup: .86 }), move(paint(new THREE.BoxGeometry(.045, .034, .012), 0xa8a59a), 0, .055, .114)], cm, 'torso');
  put(spine, [
    loft([[-.09, .001, .001], [-.088, .158 * k, .112 * k], [0, .15 * k, .108 * k], [.12, .158 * k, .11 * k, 0, .004], [.25, .178 * k, .118 * k, 0, .008], [.34, .186 * k, .112 * k, 0, .002], [.4, .18 * k, .1 * k, 0, -.006], [.435, .15 * k, .088 * k, 0, -.01], [.465, .085, .07, 0, -.008], [.485, .058, .058, 0, -.004]], top, { sup: .88, wr: jacket ? .03 : .018, seg: 28 }),
    loft([[.465, .064, .063, 0, -.004], [.5, .062, .061, 0, -.002], [.503, .055, .055, 0, -.002]], jacket ? top : dk),
    ...(jacket ? [move(paint(new THREE.BoxGeometry(.008, .5, .006), 0xb9bcbd), 0, .17, .126, -.02), loft([[-.085, .176, .126], [-.13, .17, .122]], dk, { sup: .88 })] : [move(paint(new THREE.BoxGeometry(.026, .4, .012), dk), 0, .19, .114, -.02)]),
    ...(vest ? [loft([[-.02, .165, .125], [.0, .19, .15], [.14, .2, .158, 0, .006], [.28, .212, .158, 0, .008], [.36, .2, .135], [.39, .17, .11], [.4, .1, .08]], vest, { sup: .82 }), loft([[.1, .2, .16, 0, .006], [.15, .203, .162, 0, .006]], 0xe9ede8, { sup: .82 }), move(paint(new THREE.BoxGeometry(.012, .34, .01), 0x222222), 0, .17, .166)] : []),
  ], cm, 'torso');
  put(spine, [loft([[.44, .052, .052, 0, -.004], [.52, .05, .052, 0, 0], [.57, .054, .058, 0, .004]], skin)], sm, 'head');
  const hm = put(head, [move(headGeometry(skin, hair, beard).scale(1.13, 1.08, 1.12), 0, .13, .018)], sm, 'head');
  if (helmet) put(head, [move(paint(new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI * .56), helmet).scale(.112, .118, .136), 0, .162, .008, -.12), move(paint(new THREE.BoxGeometry(.05, .035, .02), 0x15181a), 0, .2, .142), ...[-1, 1].map(s => move(paint(new THREE.CylinderGeometry(.036, .036, .03, 14), 0x15181a), s * .104, .12, .01, 0, 0, P / 2))], cm, 'head');
  for (const [n, s] of [['R', -1], ['L', 1]]) {
    const sh = joint('sh' + n, spine, s * .182, .375, -.004), el = joint('el' + n, sh, 0, -.285, 0), ha = joint('ha' + n, el, 0, -.255, 0);
    put(sh, [limb(.285, [[0, .068 * k, .07 * k], [.25, .064 * k, .068 * k], [.6, .056 * k], [1, .049 * k]], top, { wr: .035 })], cm, 'arm');
    put(el, [limb(.235, [[0, .05 * k], [.25, .052 * k], [.7, .043 * k], [1, .039 * k]], top, { wr: .04 }), loft([[-.225, .037 * k, .037 * k], [-.25, .038 * k, .036 * k], [-.252, .026, .024]], dk)], cm, 'arm');
    put(ha, [handGeometry(skin, s, .45), loft([[.05, .024, .021], [-.02, .026, .018]], skin)], sm, 'arm'); ha.rotation.y = -s * P / 2 * .8;
    const hp = joint('hip' + n, hips, s * .088, -.055, 0), kn = joint('kn' + n, hp, 0, -.42, 0), an = joint('an' + n, kn, 0, -.41, 0);
    put(hp, [limb(.42, [[0, .092, .102], [.3, .088, .096], [.7, .073, .078], [1, .065, .07]], pants, { wr: .022 })], cm, 'leg');
    put(kn, [limb(.36, [[0, .066, .07], [.3, .065, .072, 0, -.006], [.7, .058, .063], [1, .058, .064]], pants, { wr: .03 })], cm, 'leg');
    put(an, [move(loft([[-.1, .001, .001], [-.095, .036, .03], [-.05, .045, .042, 0, .006], [.03, .048, .043, 0, 0], [.1, .044, .036, 0, -.006], [.15, .032, .024, 0, -.012], [.165, .001, .001, 0, -.014]], shoes), 0, -.038, .015, P / 2), move(paint(new THREE.BoxGeometry(.088, .02, .25), 0x0f0e0d), 0, -.077, .045)], cm, 'leg');
  }
  const mo = makeMotion(root, body, J); let queue = null, flash = 0;
  const items = {};
  const item = (n, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.visible = false; m.castShadow = true; J.haR.add(m); items[n] = m; };
  const plain = (c, r = .5, me = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me });
  const blade = new THREE.Shape(); blade.moveTo(0, -.014); blade.lineTo(.15, -.014); blade.quadraticCurveTo(.2, -.006, .215, .014); blade.lineTo(0, .014);
  const kg = mergeGeometries([new THREE.ExtrudeGeometry(blade, { depth: .003, bevelEnabled: false }), new THREE.BoxGeometry(.12, .028, .02).toNonIndexed().translate(-.06, 0, .0015)]);
  item('knife', kg, plain(0xbfc4c8, .22, .9), 0, -.075, .03, 0, -P / 2, 0);
  item('phone', new THREE.BoxGeometry(.074, .15, .009), plain(0x0c0d10, .12, .3), 0, -.11, .025, .1);
  item('card', new THREE.BoxGeometry(.086, .054, .002), plain(0xdfe8ea, .3), 0, -.13, .02, P / 2 - .3);
  item('taser', mergeGeometries([new THREE.BoxGeometry(.034, .15, .04).translate(0, -.08, .05), new THREE.BoxGeometry(.032, .04, .1).translate(0, -.04, .0)]), plain(0xe7c21a, .5), 0, -.05, .015, 0, -P / 2 * .8);
  item('gun', mergeGeometries([new THREE.BoxGeometry(.026, .17, .032).translate(0, -.09, .055), new THREE.BoxGeometry(.028, .04, .11).translate(0, -.04, .0)]), plain(0x15161a, .4, .6), 0, -.05, .015, 0, -P / 2 * .8);
  const fl = new THREE.Mesh(new THREE.OctahedronGeometry(.07, 0), new THREE.MeshBasicMaterial({ color: 0xffd27a })); fl.position.set(0, -.24, .055); fl.scale.set(.7, 2, .7); fl.visible = false; items.gun.add(fl);
  let talk = 0, t = Math.random() * 9;
  const me = {
    root, J, meshes, items, pose: 'idle', walk: 0, lookAt: null, headMesh: hm, shake: 0,
    setPose(n, r = 6) {
      me.pose = n; queue = null; const set = (k, q) => { mo.rate = q; const p = POSES[k]; for (const j in BASE) mo.target[j] = structuredClone(p[j] ?? BASE[j]); if (k === 'fall') { const f = () => (Math.random() - .5) * .5; for (const j of ['shR', 'shL', 'hipR', 'hipL', 'spine', 'head']) mo.target[j][2] += f() * (j === 'spine' ? .4 : 1); mo.target.knL[0] += Math.random() * .7; } };
      if (n === 'fall' && mo.cur.ik > .6) { set('buckle', 10); queue = { t: .24 + Math.random() * .12, f: () => { set('sag', 9); queue = { t: .2, f: () => set('fall', 5) }; } }; } else set(n, r);      // الركبتان تنهاران أولاً ثم يسقط الجسم
    },
    hit: mo.hit, flinch: mo.flinch, shots: 0, shoot() { mo.recoil(); flash = .05; me.shots++; },
    hold(n) { for (const j in items) items[j].visible = j === n; me.held = n; },
    say(d) { talk = d; },
    update(dt) {
      t += dt; talk = Math.max(0, talk - dt); flash -= dt; fl.visible = flash > 0; if (queue && (queue.t -= dt) <= 0) { const q = queue; queue = null; q.f(); }
      mo.update(dt, me);
      if (talk > 0) { J.head.rotation.x += Math.sin(t * 11) * .03; J.head.rotation.y += Math.sin(t * 4.3) * .06; if (mo.cur.arms > .3) { J.elR.rotation.x += Math.sin(t * 5.2) * .12 - .25; J.shR.rotation.z -= .08 + Math.sin(t * 3.1) * .06; } }
    },
    face(p, dt, sp = 5) { const y = Math.atan2(p.x - root.position.x, p.z - root.position.z); let d = y - root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); root.rotation.y += clamp(d, -sp * dt, sp * dt); return Math.abs(d); },
    headPos(o = new THREE.Vector3()) { return J.head.getWorldPosition(o); },
    dispose() { meshes.forEach(m => m.geometry.dispose()); root.removeFromParent(); },
  };
  me.setPose('idle'); return me;
}
