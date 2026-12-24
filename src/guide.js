// الإرشاد ثلاثي الأبعاد: مسارات بأسهم مجسمة، علامات أهداف، سهم اتجاه، بطاقة خطوة، ومناطق أمان وخطر
import * as THREE from 'three';

export const COLORS = { go: 0x2fc4ff, safe: 0x2fe08f, warn: 0xffb020, danger: 0xff4a38 };
export const LEVELS = ['بدون إرشاد (اختبار)', 'اتجاهات فقط', 'كامل'];
const css = c => '#' + c.toString(16).padStart(6, '0'), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const sm = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const FONT = '"Segoe UI","Noto Sans Arabic",Tahoma,sans-serif';

// أيقونات خطية مرسومة داخل مربع نصف قطره r
function icon(x, k, cx, cy, r) {
  x.save(); x.translate(cx, cy); x.scale(r, r); x.lineWidth = .2; x.lineCap = x.lineJoin = 'round'; const L = (...p) => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); }, A = (a, b, q, s = 0, e = 7) => { x.beginPath(); x.arc(a, b, q, s, e); x.stroke(); };
  if (k === 'walk') { x.beginPath(); x.arc(.1, -.78, .17, 0, 7); x.fill(); L([.05, -.45], [-.05, .1], [.3, .4], [.35, .88]); L([-.05, .1], [-.25, .5], [-.5, .85]); L([-.45, .05], [-.35, -.3], [.05, -.45], [.3, -.12], [.6, -.05]); }
  else if (k === 'boat') { L([-.85, .1], [.85, .1], [.5, .55], [-.55, .55], [-.85, .1]); L([-.2, .1], [-.2, -.6], [.45, -.1]); L([-.9, .88], [-.45, .78], [0, .88], [.45, .78], [.9, .88]); }
  else if (k === 'climb') { L([-.4, -.9], [-.4, .9]); L([.4, -.9], [.4, .9]); for (const y of [-.55, -.1, .35, .75]) L([-.4, y], [.4, y]); }
  else if (k === 'talk') { L([-.8, -.65], [.8, -.65], [.8, .35], [-.1, .35], [-.5, .8], [-.45, .35], [-.8, .35], [-.8, -.65]); L([-.42, -.3], [.42, -.3]); L([-.42, 0], [.2, 0]); }
  else if (k === 'search') { A(-.15, -.15, .52); L([.25, .25], [.8, .8]); }
  else if (k === 'shield') { L([0, -.88], [.7, -.6], [.65, .15], [0, .88], [-.65, .15], [-.7, -.6], [0, -.88]); L([-.28, 0], [-.05, .25], [.32, -.25]); }
  else if (k === 'danger') { L([0, -.8], [.88, .72], [-.88, .72], [0, -.8]); L([0, -.25], [0, .2]); L([0, .47], [0, .48]); }
  else if (k === 'eye') { x.beginPath(); x.moveTo(-.9, 0); x.quadraticCurveTo(0, -.95, .9, 0); x.quadraticCurveTo(0, .95, -.9, 0); x.stroke(); A(0, 0, .22); }
  else if (k === 'aid') { L([0, -.7], [0, .7]); L([-.7, 0], [.7, 0]); }
  else if (k === 'aim') { A(0, 0, .55); for (const [a, b] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) L([a * .35, b * .35], [a * .9, b * .9]); }
  else if (k === 'radio') { L([-.35, -.35], [.4, -.35], [.4, .85], [-.35, .85], [-.35, -.35]); L([-.2, -.35], [-.2, -.9]); L([-.1, 0], [.18, 0]); }
  else if (k === 'right') { L([-.6, .85], [-.6, -.1], [.7, -.1]); L([.25, -.6], [.75, -.1], [.25, .4]); }
  else if (k === 'left') { L([.6, .85], [.6, -.1], [-.7, -.1]); L([-.25, -.6], [-.75, -.1], [-.25, .4]); }
  else if (k === 'back') { L([.6, .85], [.6, -.35], [.35, -.65], [-.25, -.65], [-.5, -.35], [-.5, .75]); L([-.95, .3], [-.5, .8], [-.05, .3]); }
  else L([-.6, .05], [-.15, .5], [.65, -.45]);
  x.restore();
}

// لوحة صغيرة: أيقونة + نص + مسافة
class Plate {
  constructor(w = 640, h = 150) {
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.x = this.c.getContext('2d'); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, h / w), new THREE.MeshBasicMaterial({ map: this.t, transparent: true, toneMapped: false, fog: false, depthTest: false })); this.mesh.renderOrder = 11; this.mesh.visible = false; this.key = '';
  }
  set(text, ic, color, dist) {
    const key = [text, ic, color, dist].join('|'); if (key === this.key) return; this.key = key; const { x, c } = this, H = c.height; x.clearRect(0, 0, c.width, H); x.font = `700 58px ${FONT}`; x.direction = 'rtl';
    const d = dist == null ? '' : `${dist} م`, tw = Math.min(x.measureText(text).width, c.width - H - 60 - (d ? 150 : 0)), dw = d ? x.measureText(d).width + 34 : 0, W = Math.min(c.width - 8, H + tw + dw + 44), X = (c.width - W) / 2;
    x.fillStyle = 'rgba(9,15,21,.9)'; x.beginPath(); x.roundRect(X, 6, W, H - 12, 34); x.fill(); x.strokeStyle = css(color); x.lineWidth = 5; x.stroke();
    x.fillStyle = css(color); x.beginPath(); x.roundRect(X + W - H + 18, 18, H - 36, H - 36, 24); x.fill(); x.strokeStyle = x.fillStyle = '#071018'; icon(x, ic, X + W - H / 2, H / 2, H * .24);
    x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.textAlign = 'right'; x.fillText(text, X + W - H - 2, H / 2 + 3, tw); if (d) { x.fillStyle = css(color); x.textAlign = 'left'; x.fillText(d, X + 28, H / 2 + 3); } this.t.needsUpdate = true;
  }
}

// مجسم مبثوق بوجه مضيء وجوانب داكنة ليُقرأ عمقه ليلاً ونهاراً
function solidShape(pts, depth, bevel) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 }).translate(0, 0, -depth / 2).rotateX(-Math.PI / 2);
  const n = g.attributes.normal, c = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) { const up = Math.abs(n.getY(i)), k = up > .9 ? 1 : up > .4 ? .62 : .3; c.set([k, k, k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const basic = o => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false, ...o });
const glsl = (uniforms, frag, o = {}) => new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 q; ${frag}`, ...o });

export function makeGuide({ scene, rig, camera, player, world, blocked, xr, onStep, onCourse }) {
  const root = new THREE.Group(); root.name = 'guide'; scene.add(root); root.visible = false;
  // الأسهم المجسمة على المسار (الرأس باتجاه -Z)
  const MAX = 48, chev = new THREE.InstancedMesh(solidShape([[0, .3], [.3, -.02], [.3, -.24], [0, .07], [-.3, -.24], [-.3, -.02]], .035, .012), basic(), MAX); chev.frustumCulled = false; chev.renderOrder = 4; root.add(chev);
  const NP = 128, pos = new Float32Array(NP * 6), uv = new Float32Array(NP * 4), ribG = new THREE.BufferGeometry(), idx = []; for (let i = 0; i < NP - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } ribG.setIndex(idx); ribG.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); ribG.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage));
  const ribU = { col: { value: new THREE.Color() }, L: { value: 1 }, t: { value: 0 }, k: { value: 1 } }, rib = new THREE.Mesh(ribG, glsl(ribU, 'uniform vec3 col; uniform float L,t,k; void main(){ float u=abs(q.x), e=q.y*L, a=.17+.6*smoothstep(.8,.9,u)*(1.-smoothstep(.94,1.,u)); float g=fract((e/k)*.16+t*.55); a+=.22*smoothstep(.86,1.,g); a*=smoothstep(.35*k,1.5*k,L-e)*smoothstep(0.,.35*k,e+.1*k); gl_FragColor=vec4(col,a); \n#include <colorspace_fragment>\n}', { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); rib.frustumCulled = false; rib.renderOrder = 3; root.add(rib);
  // علامة الهدف: حلقة على الأرض، عمود ضوء، ومؤشر مجسم يدور
  const beacon = new THREE.Group(); root.add(beacon); const ringU = { col: { value: new THREE.Color() }, t: { value: 0 } };
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), glsl(ringU, 'uniform vec3 col; uniform float t; void main(){ vec2 p=(q-.5)*2.; float r=length(p), a=atan(p.y,p.x); float A=smoothstep(.05,.0,abs(r-.5))*step(.32,fract((a+t*.5)*.6366)); A+=smoothstep(.022,.0,abs(r-.38)); float w=fract(t*.55); A+=smoothstep(.05,.0,abs(r-mix(.1,.95,w)))*(1.-w)*.8; A+=.12*step(r,.38); gl_FragColor=vec4(col,min(A,1.)*.95); \n#include <colorspace_fragment>\n}', { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); ring.position.y = .04; ring.renderOrder = 4;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, 1.5, 32, 1, true).translate(0, .77, 0), glsl({ col: ringU.col }, 'uniform vec3 col; void main(){ gl_FragColor=vec4(col,.34*pow(1.-q.y,1.8)); \n#include <colorspace_fragment>\n}')); beam.renderOrder = 5;
  const pinG = solidShape([[0, -.26], [.2, .02], [.085, .02], [.085, .24], [-.085, .24], [-.085, .02], [-.2, .02]], .07, .018).rotateX(Math.PI / 2), pinM = basic(), ghostM = basic({ transparent: true, opacity: .3, depthTest: false }), pin = new THREE.Group(), pinA = new THREE.Mesh(pinG, pinM), pinB = new THREE.Mesh(pinG, ghostM); pinA.renderOrder = 7; pinB.renderOrder = 6; pin.add(pinA, pinB); beacon.add(ring, beam, pin);
  const label = new Plate(); root.add(label.mesh);
  // مناطق الأمان والخطر
  const SEG = 20, zones = [0, 1, 2].map(() => { const U = { col: { value: new THREE.Color() }, half: { value: new THREE.Vector2(1, 1) }, rad: { value: 0 }, t: { value: 0 }, w: { value: .06 } }; const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, SEG, SEG).rotateX(-Math.PI / 2), glsl(U, 'uniform vec3 col; uniform vec2 half_; uniform float rad,t,w; void main(){ vec2 p=(q-.5)*2.*half_, d=abs(p)-half_+rad; float s=length(max(d,0.))+min(max(d.x,d.y),0.)-rad; if(s>0.) discard; float a=.62*smoothstep(-w*2.,-w,s); float h=fract((p.x+p.y)/(w*9.)-t*.12); a=max(a,.17*step(.5,h)*smoothstep(-w*26.,0.,s)+.05); gl_FragColor=vec4(col,a); \n#include <colorspace_fragment>\n}'.replace(/half_/g, 'hsz'), { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); U.hsz = U.half; delete U.half; m.frustumCulled = false; m.renderOrder = 2; m.visible = false; const plate = new Plate(); plate.mesh.renderOrder = 10; root.add(m, plate.mesh); return { m, U, plate }; });

  // البطاقة والسهم التوجيهي: يتبعان المتدرب بهدوء
  const hud = new THREE.Group(); rig.add(hud); hud.visible = false; const cc = document.createElement('canvas'); cc.width = 1024; cc.height = 250; const cx = cc.getContext('2d'), ct = new THREE.CanvasTexture(cc); ct.colorSpace = THREE.SRGBColorSpace; ct.anisotropy = 4;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(.8, .8 * 250 / 1024), new THREE.MeshBasicMaterial({ map: ct, transparent: true, toneMapped: false, fog: false, depthTest: false })); card.renderOrder = 13; hud.add(card);
  const dial = new THREE.Group(), arrowM = basic({ transparent: true }), arrow = new THREE.Mesh(solidShape([[0, .075], [.06, -.005], [.024, -.005], [.024, -.07], [-.024, -.07], [-.024, -.005], [-.06, -.005]], .018, .005), arrowM); dial.rotation.x = .95; dial.position.y = -.19; arrow.renderOrder = 14; dial.add(arrow); hud.add(dial); arrow.onBeforeRender = r => { r.state.buffers.depth.setMask(true); r.clearDepth(); };
  // لافتة تصحيح المسار: انعطف يميناً / يساراً / ارجع
  const SIGN = { right: 'انعطف يميناً', left: 'انعطف يساراً', back: 'استدر وارجع' }, sign = new Plate(); sign.mesh.renderOrder = 14; sign.mesh.position.set(0, -.36, 0); hud.add(sign.mesh);
  const cs = { x: 0, z: 0, vx: 0, vz: 0, off: null, t: 0, ok: 0, at: -99, said: false };
  function course(g, T, dt, far, d, lite) {
    const sea = g.kind === 'boat', p = player.pos, r = world().rhib; if (sea) { cs.vx = -Math.sin(r.yaw) * r.speed; cs.vz = -Math.cos(r.yaw) * r.speed; } else if (dt > 0) { const k = Math.min(1, dt * 5); cs.vx += ((p.x - cs.x) / dt - cs.vx) * k; cs.vz += ((p.z - cs.z) / dt - cs.vz) * k; } cs.x = p.x; cs.z = p.z;
    const sp = Math.hypot(cs.vx, cs.vz), use = far && g.color !== 'danger' && d > (sea ? 14 : (g.r ?? .6) + .9) && (sea || (!lite && rib.visible)); if (!use) { cs.t = 0; cs.off = null; cs.said = false; return; }
    at.set(g.to.x, 0, g.to.z); if (rib.visible) sample(Math.max(0, len - Math.min(len * .5, sea ? 40 : 1.6)), at); const aim = Math.atan2(p.x - at.x, p.z - at.z), a = wrap(aim - Math.atan2(-cs.vx, -cs.vz)), look = wrap(aim - player.yaw), b = sea ? a : look;
    const wrong = sp > (sea ? 1.5 : .45) && Math.abs(a) > (sea ? 1.15 : 1.9) && (sea || Math.abs(look) > .6), good = sp > .3 ? Math.abs(a) < .8 : !sea && Math.abs(look) < .5;
    cs.t = wrong ? cs.t + dt : Math.max(0, cs.t - dt * 2); if (cs.t > (sea ? 3 : 1.5) || (cs.off && !good)) { cs.off = Math.abs(b) > 2.3 ? 'back' : b > 0 ? 'left' : 'right'; cs.ok = 0; if (T - cs.at > 12) { cs.at = T; cs.said = true; onCourse?.(cs.off); } }
    else if (cs.off && (cs.ok += dt) > .7) { cs.off = null; cs.t = 0; if (cs.said) onCourse?.('ok'); cs.said = false; }
  }
  function drawCard(g, full) {
    const x = cx, W = 1024, col = css(COLORS[g.color || 'go']), H = full ? 240 : 128; x.clearRect(0, 0, W, 250); x.direction = 'rtl'; x.textBaseline = 'middle'; x.font = `700 ${full ? 52 : 44}px ${FONT}`; const cw = full ? W - 12 : Math.min(W - 12, x.measureText(g.title).width + 330), X = (W - cw) / 2, y0 = 250 - H - 4;
    x.fillStyle = 'rgba(9,15,21,.9)'; x.beginPath(); x.roundRect(X, y0, cw, H, 30); x.fill(); x.strokeStyle = col; x.lineWidth = 4; x.stroke(); const s = full ? 150 : 92, ix = X + cw - s / 2 - 20, iy = y0 + (full ? 96 : H / 2);
    x.fillStyle = col; x.beginPath(); x.roundRect(ix - s / 2, iy - s / 2, s, s, 26); x.fill(); x.strokeStyle = x.fillStyle = '#071018'; icon(x, g.icon, ix, iy, s * .33); const R = ix - s / 2 - 26, tw = R - X - (full ? 150 : 110);
    x.textAlign = 'right'; x.fillStyle = '#fff'; x.fillText(g.title, R, full ? y0 + 62 : iy + 2, tw); if (g.of) { x.textAlign = 'center'; x.direction = 'ltr'; x.font = `700 40px ${FONT}`; x.fillStyle = col; x.fillText(`${g.n}/${g.of}`, X + 72, full ? y0 + 62 : iy + 2); x.direction = 'rtl'; }
    if (full) { x.textAlign = 'right'; const h = g.hint && g.hint[xr() ? 0 : 1], t = [g.text, h].filter(Boolean).join('  •  '); x.font = `500 36px ${FONT}`; x.fillStyle = '#c9d8e0'; x.fillText(t, R, y0 + 130, R - X - 34); const n = g.of || 0, w = (cw - 60) / n; for (let i = 0; i < n; i++) { x.fillStyle = i < g.n - 1 ? css(COLORS.safe) : i === g.n - 1 ? col : 'rgba(255,255,255,.18)'; x.beginPath(); x.roundRect(X + cw - 30 - (i + 1) * w + 5, y0 + H - 38, w - 10, 12, 6); x.fill(); } }
    ct.needsUpdate = true;
  }

  // ---------- تخطيط المسار ----------
  const feet = () => rig.position.y, free = (x, z, r = .4) => !blocked(x, z, r), clear = (a, b, r) => { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .15); for (let i = 1; i <= n; i++) if (!free(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, r)) return false; return true; };
  function plan(a, b) {                                         // A* على شبكة تُفحص خلاياها عند الحاجة، ثم شدّ المسار
    if (clear(a, b)) return [a, b]; const S = .35, G = new Map(), id = (i, j) => i * 4096 + j, open = [], h = (i, j) => Math.hypot(a.x + i * S - b.x, a.z + j * S - b.z); let best = null; G.set(id(0, 0), { i: 0, j: 0, g: 0, f: h(0, 0), p: null }); open.push(G.get(id(0, 0)));
    for (let n = 0; n < 5000 && open.length; n++) {
      let k = 0; for (let q = 1; q < open.length; q++) if (open[q].f < open[k].f) k = q; const c = open[k]; open[k] = open[open.length - 1]; open.pop(); if (c.done) continue; c.done = true; const hc = h(c.i, c.j); if (!best || hc < best.h) best = { c, h: hc }; if (hc < S) break;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const i = c.i + di, j = c.j + dj, key = id(i, j); let e = G.get(key); if (!e) { e = { i, j, g: 1e9, ok: free(a.x + i * S, a.z + j * S, .34), p: null }; G.set(key, e); } if (e.ok === false || e.done) continue; const w = c.g + Math.hypot(di, dj) * S; if (w < e.g - 1e-6) { const n2 = { i, j, g: w, f: w + h(i, j), p: c, ok: true }; G.set(key, n2); open.push(n2); } }
    }
    const raw = []; for (let c = best.c; c; c = c.p) raw.unshift({ x: a.x + c.i * S, z: a.z + c.j * S }); if (best.h < 1) raw.push({ x: b.x, z: b.z }); raw[0] = a; const out = [raw[0]]; let i = 0; while (i < raw.length - 1) { let j = raw.length - 1; while (j > i + 1 && !clear(raw[i], raw[j], .33)) j--; out.push(raw[j]); i = j; } return out;
  }
  function densify(p) {                                         // تدوير الزوايا ثم نقاط متقاربة على ارتفاع الأرض
    const o = [V(p[0].x, 0, p[0].z)]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], c = p[i + 1]; if (!c) { o.push(V(b.x, 0, b.z)); break; } const la = Math.hypot(b.x - a.x, b.z - a.z), lc = Math.hypot(c.x - b.x, c.z - b.z), r = Math.min(.45, la / 2, lc / 2), s = V(b.x + (a.x - b.x) / la * r, 0, b.z + (a.z - b.z) / la * r), e = V(b.x + (c.x - b.x) / lc * r, 0, b.z + (c.z - b.z) / lc * r); for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; o.push(V(s.x * u * u + 2 * b.x * u * t + e.x * t * t, 0, s.z * u * u + 2 * b.z * u * t + e.z * t * t)); } }
    let L = 0; for (let i = 1; i < o.length; i++) L += o[i].distanceTo(o[i - 1]); const st = Math.max(.22, L / (NP - 8)), d = [o[0]]; for (let i = 1; i < o.length; i++) { const l = o[i].distanceTo(o[i - 1]), n = Math.max(1, Math.round(l / st)); for (let k = 1; k <= n; k++) if (l > .01) d.push(o[i - 1].clone().lerp(o[i], k / n)); }
    for (const q of d) q.y = (world().floor(q.x, q.z, feet()) ?? feet()) + .06; return d.slice(0, NP - 1);
  }
  const boatPts = Array.from({ length: 72 }, () => V()); let P = null, pts = [], dist = [], len = 0, normal = null; const start = V(), UP = V(0, 1, 0), tan = V(), side = V(), nor = V(), tmp = V(), M = new THREE.Matrix4(), S3 = V(), at = V();
  function sample(e, o) { const s = len - e; let i = 1; while (i < pts.length - 1 && dist[i] < s) i++; const k = (s - dist[i - 1]) / Math.max(1e-5, dist[i] - dist[i - 1]); o.lerpVectors(pts[i - 1], pts[i], Math.min(1, Math.max(0, k))); tan.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 2)]).normalize(); return o; }
  function route(g, T) {
    normal = g.normal || null; if (g.kind === 'line') { pts = g.line; return .5; }
    if (g.kind === 'boat') { const w = world(), r = w.rhib, f = Math.min(9, Math.hypot(g.to.x - r.x, g.to.z - r.z) * .3), q = [V(r.x - Math.sin(r.yaw) * 4, 0, r.z - Math.cos(r.yaw) * 4), V(r.x - Math.sin(r.yaw) * (4 + f), 0, r.z - Math.cos(r.yaw) * (4 + f)), ...(g.via || []).map(p => V(p.x, 0, p.z)), V(g.to.x, 0, g.to.z)], c = new THREE.CatmullRomCurve3(q, false, 'centripetal'); pts = boatPts; for (let i = 0; i < 72; i++) { const v = pts[i]; c.getPoint(i / 71, v); v.y = w.waveY(v.x, v.z) + .5; } return 5; }
    const a = player.pos, b = g.to; let near = 0, nd = 1e9; if (P) P.d.forEach((q, i) => { const k = Math.hypot(q.x - a.x, q.z - a.z); if (k <= nd) { nd = k; near = i; } });
    if (!P || P.g !== g.title || Math.hypot(P.to.x - b.x, P.to.z - b.z) > .45 || nd > .9 || T - P.t > 2.5) if (!P || T - P.t > .25 || P.g !== g.title) { P = { g: g.title, t: T, to: { x: b.x, z: b.z }, d: densify(plan({ x: a.x, z: a.z }, b)) }; near = 0; }
    start.set(a.x, (world().floor(a.x, a.z, feet()) ?? feet()) + .06, a.z); pts = [start, ...P.d.slice(Math.min(P.d.length - 1, near + 2))]; return 1;
  }
  function drawPath(g, T, on) {
    chev.visible = rib.visible = on; if (!on) return; const k = route(g, T), n = Math.min(NP, pts.length); dist = [0]; for (let i = 1; i < n; i++) dist[i] = dist[i - 1] + pts[i].distanceTo(pts[i - 1]); len = dist[n - 1]; if (n < 2 || len < .5 * k) { chev.visible = rib.visible = false; return; }
    const col = COLORS[cs.off ? 'warn' : g.color || 'go'], hw = .37 * k * (k > 1 ? .8 : 1); ribU.col.value.set(col); ribU.L.value = len; ribU.k.value = k; ribU.t.value = T;
    for (let i = 0; i < n; i++) { tan.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); side.crossVectors(tan, normal || UP).normalize().multiplyScalar(hw); const p = pts[i]; pos.set([p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z], i * 6); const e = 1 - dist[i] / len; uv.set([-1, e, 1, e], i * 4); }
    ribG.attributes.position.needsUpdate = ribG.attributes.uv.needsUpdate = true; ribG.setDrawRange(0, (n - 1) * 6);
    const sp = Math.max(.85 * k, len / (MAX - 1)), off = (T * (k > 1 ? 7 : .9)) % sp; let c = 0; for (let i = 1; i <= MAX && c < MAX; i++) { const e = i * sp - off; if (e > len) break; const z = sm(.35 * k, 1.1 * k, len - e) * sm(0, .5 * k, e); if (z < .02) continue; sample(e, at); nor.copy(normal || UP); side.crossVectors(tan, nor).normalize(); nor.crossVectors(side, tan).normalize(); tmp.copy(tan).negate(); M.makeBasis(side, nor, tmp).scale(S3.setScalar(z * k * (k > 1 ? .8 : 1))); at.addScaledVector(nor, .05 * k); M.setPosition(at); chev.setMatrixAt(c++, M); } chev.count = c; chev.instanceMatrix.needsUpdate = true; chev.material.color.set(col);
  }
  const height = (x, z) => { const w = world(); return w.waveY && w.mode === 'open' ? w.waveY(x, z) + .22 : Math.max(...[[0, 0], [.4, 0], [-.4, 0]].map(([a, b]) => w.floor(x + a, z + b, feet()) ?? feet())) + .03; };
  function drawZones(list, T, frame) {
    zones.forEach((Z, i) => {
      const z = list[i]; Z.m.visible = Z.plate.mesh.visible = !!z; if (!z) return; const hx = z.r || z.hx, hz = z.r || z.hz, yaw = z.yaw || 0, big = Math.max(hx, hz) > 9; Z.m.position.set(z.x, 0, z.z); Z.m.scale.set(hx * 2, 1, hz * 2); Z.m.rotation.y = yaw; Z.U.col.value.set(COLORS[z.color]); Z.U.hsz.value.set(hx, hz); Z.U.rad.value = z.r || .15; Z.U.t.value = T; Z.U.w.value = big ? .4 : .06;
      if (frame % 2 === 0 || Z.k !== z.label) { Z.k = z.label; const a = Z.m.geometry.attributes.position, c = Math.cos(yaw), s = Math.sin(yaw); for (let q = 0; q < a.count; q++) { const lx = a.getX(q) * hx * 2, lz = a.getZ(q) * hz * 2; a.setY(q, height(z.x + lx * c + lz * s, z.z - lx * s + lz * c)); } a.needsUpdate = true; }
      const dx = player.pos.x - z.x, dz = player.pos.z - z.z, c = Math.cos(yaw), s = Math.sin(yaw), lx = Math.max(-hx, Math.min(hx, dx * c - dz * s)), lz = Math.max(-hz, Math.min(hz, dx * s + dz * c)), d = Math.hypot(dx, dz) || 1, X = z.r ? z.x + dx / d * z.r : z.x + lx * c + lz * s, Y = z.r ? z.z + dz / d * z.r : z.z - lx * s + lz * c, pd = Math.hypot(player.pos.x - X, player.pos.z - Y), inside = z.r ? d < z.r : Math.abs(dx * c - dz * s) < hx && Math.abs(dx * s + dz * c) < hz;
      Z.plate.mesh.visible = !!z.label && !inside && pd > .8 && pd < 55; if (Z.plate.mesh.visible) { Z.plate.set(z.label, z.icon || (z.color === 'safe' ? 'check' : 'danger'), COLORS[z.color]); const w = Math.max(.6, pd * .16); Z.plate.mesh.position.set(X, height(X, Y) + w * .2, Y); Z.plate.mesh.scale.setScalar(w); Z.plate.mesh.quaternion.setFromAxisAngle(UP, player.yaw); }
    });
  }
  let key = '', shownAt = 0, full = false, cyaw = 0, moving = false, aYaw = 0, aDir = 0, frame = 0, lastN = 0; const loc = V(), dir = V(), api = {
    level: 2, root, hud, arrowDir: () => dial.visible && beacon.visible ? aDir : null, get off() { return cs.off; }, get state() { return { path: pts.length, len, cardFull: full, chevrons: chev.count, plan: P }; }, plan, free,
    // أقرب نقطة تراجع سالكة بعيداً عن التهديد
    retreat(from, d = 4) { const p = player.pos, a0 = Math.atan2(p.x - from.x, p.z - from.z); let best = null, bl = 0; for (const k of [0, .5, -.5, 1, -1, 1.6, -1.6]) { const a = a0 + k; let l = 0; while (l < d && free(p.x + Math.sin(a) * (l + .3), p.z + Math.cos(a) * (l + .3), .35)) l += .3; if (l > bl + .4) { bl = l; best = { x: p.x + Math.sin(a) * l, z: p.z + Math.cos(a) * l }; } } return best || { x: p.x, z: p.z }; },
    reset() { cs.off = null; cs.t = 0; cs.said = false; cs.x = player.pos.x; cs.z = player.pos.z; cs.vx = cs.vz = 0; key = ''; P = null; lastN = 0; cyaw = player.yaw - rig.rotation.y; },
    update(T, dt, g) {
      const on = !!g && api.level > 0; root.visible = hud.visible = on; if (!on) return; frame++; const lite = api.level === 1, col = COLORS[g.color || 'go'], k = g.title + g.n; ringU.t.value = T;
      if (k !== key) { cs.off = null; cs.t = 0; key = k; shownAt = T; full = !lite; drawCard(g, full); onStep?.(g, g.n > lastN); lastN = g.n; } else if (full && T - shownAt > 9) { full = false; drawCard(g, false); }
      const to = g.to || g.look, moves = g.to && g.kind !== 'line', d = to ? Math.hypot(to.x - player.pos.x, to.z - player.pos.z) : 0, far = moves && d > (g.r ?? .6);
      drawPath(g, T, !lite && (far || g.kind === 'line'));
      course(g, T, dt, far, d, lite); sign.mesh.visible = !!cs.off; if (cs.off) { sign.set(SIGN[cs.off], cs.off, COLORS.warn, null); sign.mesh.scale.setScalar(.62 + Math.sin(T * 7) * .015); }
      const sea = g.kind === 'boat', bk = sea ? 4.5 : 1; beacon.visible = !!moves && (far || !sea); if (beacon.visible) { const y = sea ? world().waveY(to.x, to.z) + .3 : g.y ?? world().floor(to.x, to.z, feet()) ?? feet(); beacon.position.set(to.x, y, to.z); beacon.scale.setScalar(bk); ringU.col.value.set(col); pinM.color.set(col); ghostM.color.set(col); pin.position.y = 1.75 + Math.sin(T * 2.6) * .07; pin.rotation.y = T * 1.5; }
      label.mesh.visible = beacon.visible && d > 1.1; if (label.mesh.visible) { label.set(g.label || g.title, g.icon, col, d < 10 && !sea ? Math.max(1, Math.round(d)) : Math.round(d)); const w = Math.max(.62, d * .2); label.mesh.position.set(to.x, beacon.position.y + 2.15 * bk + w * .14, to.z); label.mesh.scale.setScalar(w); label.mesh.quaternion.setFromRotationMatrix(camera.matrixWorld); }
      if (g.kind === 'line' && g.label) { const e = g.line[g.line.length - 1], q = Math.hypot(e.x - player.pos.x, e.z - player.pos.z); label.mesh.visible = true; label.set(g.label, g.icon, col, null); label.mesh.position.set(e.x, Math.min(e.y, player.head.y + .75), e.z); label.mesh.scale.setScalar(Math.max(.5, q * .45)); label.mesh.quaternion.setFromRotationMatrix(camera.matrixWorld); }
      drawZones(lite ? [] : g.zones || [], T, frame);
      // موضع البطاقة
      const ly = wrap(player.yaw - rig.rotation.y); if (xr()) { const df = wrap(ly - cyaw); if (Math.abs(df) > .5) moving = true; if (Math.abs(df) < .04) moving = false; if (moving) cyaw += df * Math.min(1, dt * 5); loc.copy(player.head); rig.worldToLocal(loc); hud.position.set(loc.x - Math.sin(cyaw) * 1.7, loc.y + .56, loc.z - Math.cos(cyaw) * 1.7); hud.rotation.set(.3, cyaw, 0, 'YXZ'); hud.scale.setScalar(1.45); if (hud.parent !== rig) rig.add(hud); }
      else { if (hud.parent !== camera) camera.add(hud); cyaw = ly; hud.position.set(0, .51, -1); hud.rotation.set(0, 0, 0); hud.scale.setScalar(Math.min(1, camera.aspect * .85)); }
      const pop = T - shownAt; card.scale.setScalar(pop < .35 ? .85 + .15 * sm(0, .35, pop) : 1); card.material.opacity = Math.min(1, pop * 5);
      // السهم التوجيهي: يشير إلى أول منعطف قريب لا إلى الهدف خلف الجدار
      dial.visible = !!to && (far || !!g.look); if (dial.visible) { dir.set(to.x, 0, to.z); if (far && !lite && rib.visible) sample(Math.max(0, len - (sea ? 14 : 1.6)), dir); const cw = player.yaw + (xr() ? wrap(cyaw - ly) : 0), a = (aDir = Math.atan2(-(dir.x - player.pos.x), -(dir.z - player.pos.z))) - cw; aYaw += wrap(a - aYaw) * Math.min(1, dt * 9); arrow.rotation.y = aYaw; const off = Math.abs(wrap(a)); arrowM.color.set(cs.off ? COLORS.warn : col); arrow.scale.setScalar(off > .6 ? 1.25 + Math.sin(T * 7) * .15 : .95); if (g.look && !g.to) dial.visible = off > .45; }
    },
  };
  return api;
}
