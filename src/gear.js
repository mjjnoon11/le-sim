// تجهيزات التدريب: مسدس محاكاة، صاعق كهربائي، حزام
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { handGeometry } from './people.js';

const std = (color, roughness = .5, metalness = .5) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const bx = (w, h, d, x, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z);
const M = (list, m) => { const o = new THREE.Mesh(mergeGeometries(list), m); o.castShadow = true; return o; };

// قبضة بقفاز حول المقبض
function grip(g) { const m = new THREE.Mesh(handGeometry(0x202327, -1, 1.55), new THREE.MeshLambertMaterial({ vertexColors: true })); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, .2, .98), new THREE.Vector3(-1, 0, 0))); m.position.set(.029, -.012, .078); m.name = 'grip'; g.add(m); }

// الفوهة باتجاه -Z، ونقطة الأصل عند القبضة
export function makePistol() {
  const g = new THREE.Group(), black = std(0x141517, .45, .55), poly = std(0x1d1f21, .8, .05);
  const slide = M([bx(.026, .03, .185, 0, .05, -.055), ...[0, 1, 2, 3, 4].map(i => bx(.0275, .022, .003, 0, .052, .012 + i * .006)), bx(.004, .007, .006, 0, .068, -.14), bx(.004, .008, .006, -.006, .068, .03), bx(.004, .008, .006, .006, .068, .03)], black);
  const frame = M([bx(.024, .02, .165, 0, .026, -.045), bx(.027, .105, .046, 0, -.028, .014, -.24), bx(.03, .008, .05, 0, -.083, .028, -.24), bx(.007, .004, .05, 0, -.012, -.045), bx(.007, .035, .004, 0, .004, -.07)], poly);
  const trig = M([bx(.006, .024, .006, 0, .006, -.032, .25)], black), dot = new THREE.Mesh(new THREE.SphereGeometry(.0022, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7dff9a })); dot.position.set(0, .069, -.137);
  // شريط أزرق: علامة سلاح تدريب غير قاتل
  g.add(slide, frame, trig, dot, M([bx(.0268, .008, .06, 0, .031, -.09)], std(0x1b63d8, .5, 0)));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(.16, .16), new THREE.MeshBasicMaterial({ color: 0xffd58a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: flash() })); fl.position.set(0, .05, -.17); fl.visible = false; g.add(fl);
  grip(g); let kick = 0; g.userData = { kind: 'pistol', muzzle: new THREE.Vector3(0, .05, -.15), fire() { kick = 1; fl.visible = true; fl.rotation.z = Math.random() * 6; }, update(dt) { kick = Math.max(0, kick - dt * 9); slide.position.z = kick * .035; if (kick < .6) fl.visible = false; } };
  return g;
}
export function makeTaser() {
  const g = new THREE.Group(), y = std(0xe8c213, .55, .05), k = std(0x17181a, .7, .1);
  g.add(M([bx(.038, .04, .15, 0, .046, -.045), bx(.03, .1, .044, 0, -.026, .014, -.22)], y), M([bx(.04, .042, .04, 0, .046, -.13), bx(.042, .02, .06, 0, .03, 0), bx(.032, .05, .046, 0, -.045, .02, -.22), bx(.007, .004, .05, 0, -.01, -.045)], k));
  const pts = new Float32Array(48 * 3), arc = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)), new THREE.LineBasicMaterial({ color: 0x9ad4ff })); arc.visible = false; arc.frustumCulled = false; g.add(arc); grip(g);
  g.userData = { kind: 'taser', muzzle: new THREE.Vector3(0, .046, -.16), arc, fire() { }, update() { } }; return g;
}
function flash() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#ffcf70'); r.addColorStop(1, '#0000'); x.fillStyle = r; x.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = i % 2 ? 12 : 32; x.lineTo(32 + Math.cos(a) * q, 32 + Math.sin(a) * q); } x.fill(); return new THREE.CanvasTexture(c); }

export function makeBelt() {
  const g = new THREE.Group(), k = std(0x121314, .75, .1);
  const h = s => { const m = M([bx(.05, .15, .085, s * .2, -.06, 0), bx(.03, .06, .06, s * .19, .03, 0)], k); g.add(m); };
  h(1); h(-1); return g;
}

// لوحة نصية ثلاثية الأبعاد مع خيارات قابلة للتحديد
export class Panel {
  constructor(w, h, px = 1024) {
    this.c = document.createElement('canvas'); this.c.width = px; this.c.height = Math.round(px * h / w); this.x = this.c.getContext('2d');
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, side: THREE.DoubleSide, toneMapped: false, fog: false })); this.mesh.renderOrder = 10;
    this.options = []; this.rects = []; this.sel = 0; this.mesh.userData.panel = this;
  }
  set(d) { this.d = d; this.options = d.options || []; this.sel = Math.min(this.sel, Math.max(0, this.options.length - 1)); if (d.reset) this.sel = 0; this.draw(); }
  select(i) { if (i !== this.sel && i >= 0 && i < this.options.length) { this.sel = i; this.draw(); return true; } }
  hit(uv) { const X = uv.x * this.c.width, Y = (1 - uv.y) * this.c.height; return this.rects.findIndex(r => X > r[0] && X < r[0] + r[2] && Y > r[1] && Y < r[1] + r[3]); }
  wrap(s, w) { const o = []; for (const line of String(s).split('\n')) { let l = ''; for (const q of line.split(' ')) { if (l && this.x.measureText(l + ' ' + q).width > w) { o.push(l); l = q; } else l = l ? l + ' ' + q : q; } o.push(l); } return o; }
  draw() {
    const { x, c, d } = this, W = c.width, H = c.height, F = (w, s) => { x.font = `${w} ${s}px "Segoe UI","Noto Sans Arabic",Tahoma,sans-serif`; }, S = d.size || 34, R = W - 44;
    // fit: الخلفية بقدر المحتوى ومحاذاة للأسفل، كي لا تحجب ما خلفها
    let off = 0; if (this.fit) { let q = 34 + S * 1.1 + (d.title ? S * 1.85 : 0); for (const l of d.lines || []) { const o = typeof l === 'string' ? { t: l } : l; F(o.b ? 700 : 400, o.s || S); q += this.wrap(o.t, W - 88).length * (o.s || S) * 1.42; } off = Math.max(0, H - 24 - q + S * .6 - Math.ceil(this.options.reduce((s, o) => s + (o.half ? .5 : 1), 0)) * ((d.bh || S * 2.05) + 10)); }
    x.clearRect(0, 0, W, H); this.empty = !!this.fit && !this.options.length && !d.title && !(d.lines || []).length; if (this.empty) { this.rects = []; this.t.needsUpdate = true; return; } x.fillStyle = 'rgba(12,18,24,.93)'; x.beginPath(); x.roundRect(4, 4 + off, W - 8, H - 8 - off, 26); x.fill(); x.strokeStyle = d.accent || '#2f9e6f'; x.lineWidth = 4; x.stroke();
    x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; let y = off + 34 + S * 1.1;
    if (this.grip) { x.font = `600 24px "Segoe UI","Noto Sans Arabic",Tahoma,sans-serif`; x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.55)'; x.fillText('✥  أمسك واسحب', 40, off + 40); x.textAlign = 'right'; }
    if (d.title) { F(700, S * 1.25); x.fillStyle = '#fff'; x.fillText(d.title, R, y, W - 88); y += S * .5; x.fillStyle = d.accent || '#2f9e6f'; x.fillRect(44, y, W - 88, 3); y += S * 1.35; }
    for (const l of d.lines || []) { const o = typeof l === 'string' ? { t: l } : l; F(o.b ? 700 : 400, o.s || S); x.fillStyle = o.c || '#d5dde2'; for (const q of this.wrap(o.t, W - 88)) { x.fillText(q, R, y); y += (o.s || S) * 1.42; } }
    this.rects = []; const n = this.options.length, bh = d.bh || S * 2.05;
    const rows = this.options.reduce((s, o) => s + (o.half ? .5 : 1), 0); let oy = H - 24 - Math.ceil(rows) * (bh + 10), hx = 0; if (d.top) oy = y;
    this.options.forEach((o, i) => {
      const on = i === this.sel, w = o.half ? (W - 66) / 2 : W - 56, X = o.half && !hx ? 28 + w + 10 : 28, R = X + w - 16; x.fillStyle = on ? (d.accent || '#2f9e6f') : 'rgba(255,255,255,.09)'; x.beginPath(); x.roundRect(X, oy, w, bh, 14); x.fill();
      x.fillStyle = '#fff'; let s = S, L; const t = `${i + 1}.  ${o.t}`; do { F(600, s); L = this.wrap(t, w - 54); } while ((L.length > 2 || L.length * s * 1.25 > bh) && --s > 18); L.forEach((q, k) => x.fillText(q, R - 10, oy + bh * .5 + s * .34 + (k - (L.length - 1) / 2) * s * 1.25)); this.rects.push([X, oy, w, bh]); if (o.half && !hx) hx = 1; else { hx = 0; oy += bh + 10; }
    });
    this.t.needsUpdate = true;
  }
}
