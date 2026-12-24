import * as THREE from 'three';
import { buildWorld } from './env.js';
import { buildSea } from './sea.js';
import { SEA_SCENARIOS as SEA_BASE } from './scenarios-sea.js';
import { OPS } from './scenarios-ops.js';
import { HELM, LEVER } from './sea.js';
import { makeView, makeTape, VIEWS } from './view.js';
import { makePerson, handGeometry } from './people.js';
import { makePistol, makeTaser, makeBelt, Panel } from './gear.js';
import { Score, CATS, save, history, toCSV } from './score.js';
import { SCENARIOS } from './scenarios.js';
import { audio } from './audio.js';
import { makeGuide, LEVELS } from './guide.js';
import { voice, BRIEF, CTL } from './voice.js';
import { offline } from './offline.js';

const SEA_SCENARIOS = [...OPS, ...SEA_BASE];
const $ = id => document.getElementById(id), V3 = THREE.Vector3, qs = new URLSearchParams(location.search);
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
if (local && qs.has('emu')) {                                  // محاكي Quest 3 للاختبار دون نظارة
  const { XRDevice, metaQuest3 } = await import('https://cdn.jsdelivr.net/npm/iwer@2.1.1/build/iwer.module.min.js');
  const dev = new XRDevice(metaQuest3); dev.installRuntime(); window.__xr = dev;
}

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .82;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, .05, 900), rig = new THREE.Group(), body = new THREE.Group();
rig.add(body); body.add(camera); scene.add(rig);                // rig: مستوى الأرض، body: رفع النظر واليدين في وضع الجلوس
// البيئات تُبنى عند أول استخدام فقط
const worlds = {}; let world = null, aboard = false, helm = false;
function setEnv(kind) {
  const night = !!world?.night; if (world) world.group.removeFromParent();
  world = worlds[kind] ||= kind === 'sea' ? buildSea(scene) : buildWorld(scene); scene.add(world.group); world.setTime(night, renderer); if (window.__sim) window.__sim.world = world;
}
const HS = HELM.stand, list = () => world.kind === 'sea' ? SEA_SCENARIOS : SCENARIOS;

// ---------- اللاعب ----------
const player = { pos: new V3(), head: new V3(), yaw: 0, look: { yaw: 0, pitch: 0 }, eye: 1.68, crouch: 0 };
const inXR = () => renderer.xr.isPresenting, fwd = new V3(), tmp = new V3(), ray = new THREE.Raycaster();
function readHead() { camera.getWorldPosition(player.head); player.pos.copy(player.head).setY(0); camera.getWorldDirection(fwd); player.yaw = Math.atan2(-fwd.x, -fwd.z); }
function place(x, z, yaw) {
  readHead(); const y = inXR() ? player.yaw - rig.rotation.y : 0; rig.rotation.y = yaw - y; player.look.yaw = player.look.pitch = 0;
  rig.updateMatrixWorld(true); camera.getWorldPosition(tmp); rig.position.x += x - tmp.x; rig.position.z += z - tmp.z; rig.position.y = world.floor(x, z) ?? 0; climb.on = false; rig.updateMatrixWorld(true); readHead();
}
// ---------- الجلوس والتوسيط والراحة (من محاكي الزورق) ----------
const EYE = 1.65, get = (k, d) => { try { return localStorage.getItem('le-sim-' + k) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem('le-sim-' + k, v); } catch { /* تجاهل */ } };
const comfort = { sit: get('posture', 'stand') === 'sit', smooth: get('turn', 'snap') === 'smooth', vignette: get('vignette', '1') === '1', lift: 0, duck: false, dy: 0, k: 0 };
function calibrate() { comfort.lift = inXR() && (comfort.sit || camera.position.y < 1.35) ? Math.max(0, Math.min(1.1, EYE - camera.position.y)) : 0; comfort.duck = false; comfort.dy = 0; body.position.y = comfort.lift; rig.updateMatrixWorld(true); readHead(); }
function setPosture(sit) { comfort.sit = sit; put('posture', sit ? 'sit' : 'stand'); recenter(); }
// التوسيط: معايرة ارتفاع النظر، ثم مواجهة مقدمة الزورق أو هدف الخطوة
function recenter() {
  calibrate(); if (climb.on || !world) return;
  if (aboard && world.rhib) { const r = world.rhib; place(...world.toWorld(r, 0, HS), r.yaw); }
  else if (state === 'menu') place(0, 3.6, 0);
  else { const g = run?.guide?.(), t = g?.to || g?.look; if (t) { const x = player.pos.x, z = player.pos.z, a = Math.atan2(x - t.x, z - t.z), y = rig.position.y; place(x, z, a); rig.position.y = y; rig.updateMatrixWorld(true); readHead(); } }
  guide.reset(); if (menu.mesh.visible) putMenu();
}
const vigU = { k: { value: 0 } }, vig = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShaderMaterial({ uniforms: vigU, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 q; void main(){ q=(uv-.5)*12.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; uniform float k; void main(){ float r=length(q), e=mix(2.2,.62,k); gl_FragColor=vec4(0.,0.,0.,smoothstep(e,e+.45,r)*min(1.,k*2.)); }' })); vig.position.z = -1; vig.renderOrder = 9; vig.visible = false; vig.frustumCulled = false; camera.add(vig);
function updateBody(dt) {
  if (!inXR()) { body.position.y = 0; vig.visible = false; return; }
  comfort.dy += ((comfort.duck ? .55 : 0) - comfort.dy) * Math.min(1, dt * 8); body.position.y = Math.max(Math.min(0, .75 - camera.position.y), comfort.lift - comfort.dy);
  const r = world.rhib, turn = helm && r ? Math.min(.8, Math.abs(r.steer) * Math.min(1, Math.abs(r.speed) / 5)) + (Math.abs(r.speed) > 9 ? .12 : 0) : 0, want = comfort.vignette && state === 'play' ? Math.max(turn, comfort.move ? .5 : 0) : 0;
  comfort.k += (want - comfort.k) * Math.min(1, dt * 6); comfort.move = false; vigU.k.value = comfort.k; vig.visible = comfort.k > .02;
}
function turnBy(a) { const c = player.pos.clone(); rig.rotation.y += a; rig.updateMatrixWorld(true); camera.getWorldPosition(tmp); rig.position.x += c.x - tmp.x; rig.position.z += c.z - tmp.z; rig.updateMatrixWorld(true); readHead(); }
// حمل اللاعب مع الزورق المتحرك
function carry() {
  const r = world.rhib; if (!r) return; if (!aboard) { r.px = r.x; r.pz = r.z; r.pyaw = r.yaw; return; } const d = r.yaw - r.pyaw, x = rig.position.x - r.px, z = rig.position.z - r.pz, c = Math.cos(d), s = Math.sin(d);
  rig.position.x = r.x + x * c + z * s; rig.position.z = r.z - x * s + z * c; rig.rotation.y += d; r.px = r.x; r.pz = r.z; r.pyaw = r.yaw; rig.updateMatrixWorld(true);
  // أثناء القيادة يبقى القائد خلف الدفة مهما تحرك في غرفته
  if (helm && inXR()) { camera.getWorldPosition(tmp); const [a, b] = world.toLocal(r, tmp.x, tmp.z), dx = a, dz = b - HS, l = Math.hypot(dx, dz), m = .22; if (l > m) { const k = (l - m) / l, [wx, wz] = world.toWorld(r, a - dx * k, b - dz * k); rig.position.x += wx - tmp.x; rig.position.z += wz - tmp.z; rig.updateMatrixWorld(true); } }
}
// ومضة سوداء قصيرة عند الانتقال
const blinkM = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthTest: false, toneMapped: false, fog: false })); blinkM.position.z = -.35; blinkM.renderOrder = 60; blinkM.visible = false; blinkM.frustumCulled = false; camera.add(blinkM);
const blink = () => { blinkM.visible = true; blinkM.material.opacity = 1; };
function shift(x, z) { readHead(); rig.position.x += x - player.pos.x; rig.position.z += z - player.pos.z; rig.updateMatrixWorld(true); readHead(); player.ox = player.pos.x; player.oz = player.pos.z; }
let dynSolids = []; const climb = { on: false, last: null, auto: 0 };
const hitsSolid = (x, z, r = .28) => [...world.colliders, ...dynSolids].some(c => x > c[0] - r && x < c[1] + r && z > c[2] - r && z < c[3] + r);
function walk(dx, dz) {
  const { x, z } = player.pos, bad = (a, b) => hitsSolid(a, b) || (world.walk && !world.walk(a, b, rig.position.y)), stuck = bad(x, z) && (!world.walk || !!world.floor(x, z, rig.position.y));
  if (stuck || !bad(x + dx, z)) rig.position.x += dx; if (stuck || !bad(x, z + dz)) rig.position.z += dz;
}

// ---------- الأسلحة واللوحات ----------
const pistol = makePistol(), taser = makeTaser(), hPistol = makePistol(), hTaser = makeTaser(), belt = makeBelt(); scene.add(belt);
hPistol.position.set(.2, .02, 0); hPistol.rotation.x = -Math.PI / 2; hTaser.position.set(-.2, .02, 0); hTaser.rotation.x = -Math.PI / 2; belt.add(hPistol, hTaser); for (const h of [hPistol, hTaser]) h.getObjectByName('grip').removeFromParent();
const gear = { kind: null, hand: null, ammo: 15, reloading: 0, cool: 0, taserShots: 2 };
const hands = {}, viewHold = new THREE.Group(); viewHold.position.set(.13, -.17, -.42); camera.add(viewHold);
const gloveMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
const reticle = new THREE.Mesh(new THREE.RingGeometry(.0035, .005, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, depthTest: false, toneMapped: false })); reticle.position.z = -.8; reticle.renderOrder = 20; camera.add(reticle);
const hurtM = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: 0xc00808, transparent: true, opacity: 0, depthTest: false, toneMapped: false })); hurtM.position.z = -.4; hurtM.renderOrder = 30; hurtM.visible = false; camera.add(hurtM);

const menu = new Panel(1.7, 1.4), cmd = new Panel(.4, .31), sub = new Panel(1.5, .3); scene.add(menu.mesh, sub.mesh); sub.mesh.visible = false; menu.mesh.visible = false; cmd.mesh.visible = false;
menu.grip = true; menu.mesh.material.depthTest = false; menu.mesh.renderOrder = 40; cmd.fit = true; cmd.mesh.material.depthTest = false; cmd.mesh.renderOrder = 15; sub.mesh.material.depthTest = false; sub.mesh.renderOrder = 12;
function mountCmd() {
  if (inXR() && hands.left) { hands.left.ray.add(cmd.mesh); cmd.mesh.position.set(.0, .15, -.07); cmd.mesh.rotation.set(-.5, .12, 0); cmd.mesh.scale.setScalar(1); }
  else { camera.add(cmd.mesh); cmd.mesh.position.set(-.36, -.3, -.8); cmd.mesh.rotation.set(0, .12, 0); cmd.mesh.scale.setScalar(1.12); }
}
function draw(kind, hand) {
  gear.kind = kind; gear.hand = kind ? hand : null; pistol.removeFromParent(); taser.removeFromParent();
  hPistol.visible = kind !== 'pistol'; hTaser.visible = kind !== 'taser';
  for (const h of Object.values(hands)) h.glove.visible = !(kind && h.side === hand);
  if (!kind) { audio.click(); return; }
  const w = kind === 'pistol' ? pistol : taser; (inXR() && hands[hand] ? hands[hand].ray : viewHold).add(w); w.position.set(0, inXR() ? -.02 : 0, inXR() ? .03 : 0); w.rotation.set(0, 0, 0); audio.click();
}

// ---------- وحدات تحكم Quest ----------
for (let i = 0; i < 2; i++) {
  const r = renderer.xr.getController(i); body.add(r);
  r.addEventListener('connected', e => {
    const side = e.data.handedness; if (side !== 'left' && side !== 'right') return;
    const s = side === 'right' ? -1 : 1, glove = new THREE.Mesh(handGeometry(0x15171a, s, .75), gloveMat); glove.rotation.set(Math.PI / 2 - .25, 0, s * 1.35); glove.position.set(0, -.015, .06);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(), new V3(0, 0, -1)]), new THREE.LineBasicMaterial({ color: 0x66e0a8, transparent: true, opacity: .8, depthTest: false })); line.renderOrder = 41; line.visible = false;
    r.add(glove, line); hands[side] = { side, ray: r, glove, line, src: e.data, prev: [], snap: false }; mountCmd();
  });
  r.addEventListener('disconnected', e => { const h = hands[e.data?.handedness]; if (h) { h.glove.removeFromParent(); h.line.removeFromParent(); if (gear.hand === h.side) draw(null); delete hands[h.side]; mountCmd(); } });
}
const buzz = (h, v = .6, ms = 40) => { const a = h?.src.gamepad?.hapticActuators?.[0]; a?.pulse?.(v, ms); };
function rayFrom(h) {
  if (h) { h.ray.updateWorldMatrix(true, false); ray.ray.origin.setFromMatrixPosition(h.ray.matrixWorld); ray.ray.direction.set(0, 0, -1).transformDirection(h.ray.matrixWorld); }
  else ray.setFromCamera(document.pointerLockElement ? { x: 0, y: 0 } : mouse, camera);
  ray.near = 0; ray.far = 200; return ray;
}
function panelAt(h) {
  rayFrom(h); const list = [menu, cmd].filter(p => p.mesh.visible && p.options.length && !(h && p === cmd && h.side === 'left'));
  for (const p of list) { const k = ray.intersectObject(p.mesh, false)[0]; if (k && k.distance < 6) return { p, i: p.hit(k.uv), d: k.distance }; } return null;
}
function nearHip(h) {
  h.ray.getWorldPosition(tmp); const y = tmp.y - rig.position.y, hh = player.head.y - rig.position.y; tmp.sub(player.head); const c = Math.cos(player.yaw), s = Math.sin(player.yaw), lx = tmp.x * c - tmp.z * s, lz = tmp.x * s + tmp.z * c;
  return y < hh * .74 && y > hh * .3 && Math.hypot(lx, lz) < .52 && Math.abs(lx) > .04 ? (lx > 0 ? 'pistol' : 'taser') : null;
}
const grabMenu = (h, d, btn) => { rayFrom(h); h.drag = { d, btn, off: menu.mesh.position.clone().sub(ray.ray.at(d, new V3())) }; if (!panelAt(h)) h.drag.off.multiplyScalar(0); buzz(h, .3, 20); };
function trigger(h) { if (h?.drag) return; const k = panelAt(h); if (k) { if (k.i >= 0) choose(k.p, k.i); else if (h && k.p === menu) grabMenu(h, k.d, 0); return; } if (state === 'play' && view.mode === 2 && gear.kind) { setView(0); return; } if (state !== 'pause' && state !== 'replay' && gear.kind && (!h || gear.hand === h.side)) fire(h); }
// ---------- تسلق السلم ----------
const nearLadder = h => { const L = world.ladder; if (!L || world.mode !== 'ship') return false; h.ray.getWorldPosition(tmp); return L.ready && Math.abs(tmp.x - L.x) < .55 && Math.abs(tmp.z - L.z) < .65 && tmp.y > L.y0 && tmp.y < L.y1; };
const canClimb = () => { const L = world.ladder; return L && L.ready && !helm && !climb.on && world.mode === 'ship' && Math.hypot(player.pos.x - L.x, player.pos.z - L.z) < 2.4 && player.pos.x > L.x - .3 && rig.position.y < L.deck - .6; };
const canDescend = () => { const L = world.ladder; return L && L.ready && !climb.on && world.mode === 'ship' && Math.abs(rig.position.y - L.deck) < .3 && Math.hypot(player.pos.x - L.top[0], player.pos.z - L.top[1]) < 1.5; };
// auto: ‏1 صعود تلقائي، ‏-1 نزول تلقائي، ‏0 يداً بعد يد
function startClimb(auto = 0) {
  if (climb.on) return; const L = world.ladder, down = rig.position.y > L.deck - .3; climb.on = true; climb.down = down; climb.auto = down && auto ? -1 : auto; climb.rung = 0; comfort.duck = false; guide.reset();
  if (down) { blink(); shift(L.out, L.z); rig.position.y = L.deck - .45; aboard = false; rig.updateMatrixWorld(true); readHead(); run?.climb?.('descend'); } else { if (Math.abs(player.pos.x - L.out) > .45 || Math.abs(player.pos.z - L.z) > .45) { if (auto || inXR()) blink(); shift(L.out, L.z); } run?.climb?.('start'); }
}
function easyClimb() { if (climb.on) { climb.auto = climb.auto ? 0 : 1; return true; } const up = canClimb(); if (!up && !canDescend()) return false; if (gear.kind) { if (up) run?.climb?.('armed'); draw(null); } startClimb(1); return true; }
function land() { const L = world.ladder; climb.on = climb.down = false; climb.auto = 0; for (const h of Object.values(hands)) h.grab = null; blink(); const [x, z] = world.toWorld(world.rhib, -.72, -.8); shift(x, z); rig.position.y = world.floor(x, z, 2) ?? world.rhib.y + .5; aboard = true; rig.updateMatrixWorld(true); readHead(); audio.step(); guide.reset(); run?.climb?.('down'); }
function mount() { const L = world.ladder; climb.on = climb.down = false; climb.auto = 0; aboard = false; blink(); for (const h of Object.values(hands)) h.grab = null; const y = player.yaw; if (inXR()) { rig.position.x += L.top[0] - player.pos.x; rig.position.z += L.top[1] - player.pos.z; } else place(L.top[0], L.top[1], y); rig.position.y = L.deck; rig.updateMatrixWorld(true); readHead(); audio.step(); run?.climb?.('top'); }
function grabRung(h) { if (gear.hand === h.side) { run?.climb?.('armed'); return true; } if (!climb.on) startClimb(); climb.auto = 0; h.ray.getWorldPosition(tmp); h.grab = tmp.y; world.rope.kick(tmp.y); climb.last = h; if (Object.values(hands).some(o => o !== h && o.grab != null)) run?.climb?.('three'); buzz(h, .5, 30); audio.step(); return true; }
function updateClimb(dt) {
  if (!climb.on) return; const L = world.ladder, base = climb.down ? world.rhib.y + .5 : world.floor(player.pos.x, player.pos.z, 1.5) ?? 0;
  if (climb.auto) { const s = .85 * dt; rig.position.y += climb.auto * s; climb.rung += s; if (climb.rung > .33) { climb.rung = 0; audio.step(); world.rope.kick(rig.position.y + .4, 1.4); buzz(hands.right, .2, 15); } }
  else if (inXR()) {
    const g = Object.values(hands).filter(h => h.grab != null), h = g.includes(climb.last) ? climb.last : g[0];
    if (!h) { if ((climb.grace = (climb.grace || 0) - dt) > 0) return; climb.on = false; if (rig.position.y > base + .5) run?.climb?.('slip'); return; }
    if (climb.last !== h) { climb.last = h; h.ray.getWorldPosition(tmp); h.grab = tmp.y; }
    const ay = hands.left?.src.gamepad?.axes[3] || 0; if (Math.abs(ay) > .3) h.grab -= ay * .7 * dt; h.ray.getWorldPosition(tmp); { const d = (h.grab - tmp.y) * 1.35; rig.position.y += d; h.grab = tmp.y + d; }      // سحبة اليد ترفع أكثر قليلاً لتقليل الجهد
  } else { const v = (keys.KeyF || keys.KeyW ? 1 : 0) - (keys.KeyS || keys.KeyX ? 1 : 0); rig.position.y += v * .85 * dt; climb.rung = (climb.rung || 0) + Math.abs(v) * dt; if (climb.rung > .4) { climb.rung = 0; audio.step(); world.rope.kick(rig.position.y + .4, 1.4); } }
  if (rig.position.y >= L.deck - .12) return mount(); if (climb.down && rig.position.y < base + .03) return land(); if (rig.position.y < base) { rig.position.y = base; if (!inXR()) climb.on = false; } rig.updateMatrixWorld(true);
}
// الإمساك بالدفة أو ذراع السرعة باليد
function grabHelm(h) {
  if (!helm || state !== 'play') return false; const r = world.rhib; h.ray.getWorldPosition(tmp); const [a, b] = world.toLocal(r, tmp.x, tmp.z), y = tmp.y - r.y;
  if (Math.hypot(a - LEVER.x, y - LEVER.y, b - LEVER.z) < .16) { h.helm = { k: 'lever', b, from: r.lever }; buzz(h, .4, 25); return true; }
  if (Math.hypot(a, y - HELM.y, b - HELM.z) < .34) { h.helm = { k: 'wheel', a: Math.atan2(y - HELM.y, a), sum: -r.steer * 1.6 }; buzz(h, .4, 25); return true; } return false;
}
function pollHelm(h, dt) {
  const r = world.rhib; if (!helm || !h.src.gamepad.buttons[1].pressed) { h.helm = null; return; } h.ray.getWorldPosition(tmp); const [a, b] = world.toLocal(r, tmp.x, tmp.z), y = tmp.y - r.y, g = h.helm;
  if (g.k === 'lever') { r.lever = Math.max(-1, Math.min(1, g.from + (g.b - b) / .13)); if (Math.abs(r.lever) < .08) r.lever = 0; } else { const n = Math.atan2(y - HELM.y, a); g.sum += Math.atan2(Math.sin(n - g.a), Math.cos(n - g.a)); g.a = n; g.sum = Math.max(-1.6, Math.min(1.6, g.sum)); r.hand = -g.sum / 1.6; }
}
function squeeze(h) { const m = panelAt(h); if (m?.p === menu) return grabMenu(h, m.d, 1); if (grabHelm(h)) return; if (menu.mesh.visible && state !== 'play') { h.ray.getWorldPosition(tmp); return grabMenu(h, Math.max(.8, tmp.distanceTo(menu.mesh.position)), 1); } if (state === 'pause' || state === 'replay') return; if (nearLadder(h) && grabRung(h)) return; const hip = nearHip(h); if (!hip) return; if (gear.kind && gear.hand === h.side) draw(null); else draw(hip, h.side); buzz(h); }

function pollXR(dt) {
  for (const h of Object.values(hands)) {
    const gp = h.src.gamepad; if (!gp) continue; const B = gp.buttons.map(b => b.pressed), was = h.prev, on = i => B[i] && !was[i], ax = gp.axes[2] || 0, ay = gp.axes[3] || 0;
    if (on(0)) trigger(h); if (on(1)) squeeze(h); if (h.helm) pollHelm(h, dt); if (h.drag) { if (!B[h.drag.btn] || !menu.mesh.visible) h.drag = null; else { h.drag.d = Math.max(.7, Math.min(4, h.drag.d - (Math.abs(ay) > .2 ? ay * 1.4 * dt : 0))); rayFrom(h).ray.at(h.drag.d, menu.mesh.position).add(h.drag.off); menu.mesh.rotation.y = Math.atan2(player.head.x - menu.mesh.position.x, player.head.z - menu.mesh.position.z); h.prev = B; h.line.visible = true; h.line.scale.z = h.drag.d; continue; } } if (!B[1] && h.grab != null) h.grab = null;
    if (h.side === 'left') {
      if (helm) { const r = world.rhib, z = v => Math.abs(v) < .15 ? 0 : v, held = Object.values(hands).some(q => q.helm?.k === 'wheel'); if (z(ay)) r.lever = 0; r.thr = z(ay) ? -ay : r.lever; r.steer = z(ax) || (held ? r.hand || 0 : 0); } else if (state === 'replay') { const y = player.yaw + view.turn, s = 5 * dt; if (Math.hypot(ax, ay) > .18) view.pan((ax * Math.cos(y) + ay * Math.sin(y)) * s, (-ax * Math.sin(y) + ay * Math.cos(y)) * s); } else if (!climb.on && state !== 'pause' && Math.hypot(ax, ay) > .18) { comfort.move = true; const y = player.yaw + view.turn, sp = 1.9 * dt; move((ax * Math.cos(y) + ay * Math.sin(y)) * sp, (-ax * Math.sin(y) + ay * Math.cos(y)) * sp); }
      if (on(3)) { recenter(); audio.ui(); buzz(h, .4, 30); if (voice.on) voice.play(['recenter']); }
      if (on(4) && state === 'play' && cmd.options.length) { cmd.select((cmd.sel + 1) % cmd.options.length); audio.ui(); buzz(h, .3, 20); }
      if (on(5) && state === 'play' && cmd.options.length) choose(cmd, cmd.sel);
    } else {
      if (comfort.smooth) { if (Math.abs(ax) > .2 && Math.abs(ax) > Math.abs(ay)) { turnBy(-ax * 1.6 * dt); comfort.move = true; } } else if (Math.abs(ax) > .7 && !h.snap) { h.snap = true; turnBy(-Math.sign(ax) * Math.PI / 6); } else if (Math.abs(ax) < .4) h.snap = false;
      if (ay > .75 && ay > Math.abs(ax) * 1.5 && !h.low && state === 'play' && !climb.on) { h.low = true; comfort.duck = !comfort.duck; buzz(h, .3, 20); } else if (ay < .4) h.low = false;
      if (state === 'replay' && Math.abs(ay) > .3) view.height = Math.max(-4, Math.min(14, view.height - ay * 4 * dt)); if (on(4) && !(state === 'play' && easyClimb())) reload(); if (on(3) && state === 'play') setGuide((guide.level + 1) % 3); if (B[5]) { h.hold = (h.hold || 0) + dt; if (h.hold > 1 && state !== 'menu') { h.hold = -99; state === 'play' ? pause() : state === 'pause' ? resume() : showMenu(); } } else { if (h.hold > 0 && h.hold < .5 && state === 'play') cycleView(); h.hold = 0; }
    }
    h.prev = B;
    const k = panelAt(h); h.line.visible = !!k; if (k) { h.line.scale.z = k.d; if (k.i >= 0 && k.p.select(k.i)) buzz(h, .2, 12); }
  }
}

// ---------- الإرشاد ثلاثي الأبعاد ----------
const guide = makeGuide({ scene, rig, camera, player, world: () => world, xr: inXR, blocked: (x, z, r) => hitsSolid(x, z, r) || !!(world.walk && !world.walk(x, z, rig.position.y)), onStep(g, next) { if (next && g.n > 1) { audio.tone(660, .09, .07); audio.tone(990, .16, .07, .09); buzz(hands.left, .35, 45); } else audio.tone(g.color === 'danger' ? 320 : 740, .12, .07); voice.step(g.say || g.title, g.color === 'danger'); }, onCourse(k) { voice.step(k === 'ok' ? 'turn:ok' : 'turn:' + k); if (k === 'ok') { audio.tone(784, .12, .07); audio.tone(1175, .18, .07, .1); } else { audio.tone(392, .16, .09, 0, 'triangle'); audio.tone(330, .2, .09, .18, 'triangle'); for (const h of Object.values(hands)) buzz(h, .5, 90); } } });
try { voice.on = localStorage.getItem('le-sim-voice') !== '0'; } catch { /* تجاهل */ } voice.load();
function setVoice(v) { voice.on = v; if (!v) voice.stop(); try { localStorage.setItem('le-sim-voice', v ? '1' : '0'); } catch { /* تجاهل */ } }
try { const k = localStorage.getItem('le-sim-guide'); if (k !== null) guide.level = Math.min(2, Math.max(0, +k || 0)); } catch { /* تجاهل */ }
function setGuide(v) { guide.level = v; guide.reset(); try { localStorage.setItem('le-sim-guide', v); } catch { /* تجاهل */ } if (state === 'play') { score.guide = Math.max(score.guide || 0, v); subtitle(null, ''); sub.set({ lines: [{ t: 'الإرشاد: ' + LEVELS[v], s: 50, b: 1, c: '#bfe9ff' }], accent: '#2fc4ff' }); } }

// ---------- إطلاق ----------
const decalG = new THREE.CircleGeometry(.028, 10), decalM = new THREE.MeshBasicMaterial({ color: 0x0c0b0a, polygonOffset: true, polygonOffsetFactor: -4 }), decals = [];
function reload() { if (gear.kind !== 'pistol' || gear.reloading || gear.ammo === 15) return; gear.reloading = 1.1; audio.reload(); }
function fire(h) {
  if (gear.cool > 0 || gear.reloading) return; const k = gear.kind;
  if (k === 'pistol') { if (!gear.ammo) { audio.dry(); return; } gear.ammo--; gear.cool = .16; pistol.userData.fire(); audio.shot(); buzz(h, 1, 90); }
  else { if (!gear.taserShots) { audio.dry(); return; } gear.taserShots--; gear.cool = 1.4; audio.taser(); buzz(h, .7, 400); }
  rayFrom(h); if (!h) ray.setFromCamera({ x: 0, y: 0 }, camera); if (k === 'taser') ray.far = 7.6;
  scene.updateMatrixWorld(); const bodies = people.flatMap(p => p.meshes), all = ray.intersectObjects([...bodies, ...ctxHit, world.group, ...dynObjs], true).find(i => i.object.visible && i.object.name !== 'clear' && !i.object.userData.panel);
  const end = all ? all.point : ray.ray.at(k === 'taser' ? 7.6 : 60, new V3()), person = all && people.find(p => p.meshes.includes(all.object)), target = !!all?.object.userData.target;
  if (k === 'taser') { taser.updateWorldMatrix(true, false); const a = taser.userData.arc, e = taser.worldToLocal(end.clone()), pos = a.geometry.attributes.position, m = taser.userData.muzzle; a.userData = { e, m, pos, t: 1.1 }; a.visible = true; }
  else if (all && !person) { if (all.object.name === 'sea') { audio.splash(); spark(all.point, new V3(0, 1, 0)); } else { const n = all.face.normal.clone().transformDirection(all.object.matrixWorld), d = new THREE.Mesh(decalG, decalM); d.position.copy(all.point).addScaledVector(n, .004); d.lookAt(d.position.clone().add(n)); if (target) all.object.attach(d); else { scene.add(d); decals.push(d); if (decals.length > 40) decals.shift().removeFromParent(); } spark(all.point, n); } }
  tape.shot(tape.length, k === 'pistol' ? (h ? h.ray.getWorldPosition(new V3()) : player.head.clone().setY(player.head.y - .2)) : player.head, end); if (view.me) view.me.shoot();
  if (state === 'play' && score) { if (k === 'pistol') { score.shots++; if (person || target) score.hits++; } run?.fire?.({ weapon: k, person: person || null, part: all?.object.userData.part, target, point: end }); }
}
const sparks = []; const spG = new THREE.SphereGeometry(.02, 6, 5), spM = new THREE.MeshBasicMaterial({ color: 0xd8c4a0 });
function spark(p, n) { for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(spG, spM); m.position.copy(p); m.userData.v = n.clone().multiplyScalar(1.5 + Math.random()).add(new V3((Math.random() - .5) * 2, Math.random() * 1.5, (Math.random() - .5) * 2)); m.userData.t = .35; scene.add(m); sparks.push(m); } }

// ---------- محرك السيناريو ----------
let state = 'idle', score = null, run = null, people = [], dynObjs = [], ctxHit = [], timers = [], current = null, speaking = null, trainee = '', forced = null, gen = 0, objective = '', lastResult = null, status = '', statusT = 0;
const tape = makeTape(); let play = null;
function clearScene() { gen++; tape.clear(); play = null; if (world?.rhib) world.rhib.replay = false; tracer.visible = false; if (view.mode) view.set(0, true); people.forEach(p => p.dispose()); dynObjs.forEach(o => { o.traverse(c => c.geometry?.dispose()); o.removeFromParent(); }); decals.splice(0).forEach(d => d.removeFromParent()); people = []; dynObjs = []; ctxHit = []; dynSolids = []; timers = []; run = null; speaking = null; sub.mesh.visible = false; voice.reset(); }
function refreshCmd(opts) {
  const lines = [{ t: objective, c: '#ffe2a0', s: 38, b: 1 }]; if (gear.kind === 'pistol') lines.push({ t: gear.reloading ? 'جارٍ تبديل المخزن…' : `الذخيرة: ${gear.ammo} / 15`, c: '#9fd3ff', s: 30 }); if (gear.kind === 'taser') lines.push({ t: `الصاعق: ${gear.taserShots} خرطوشة`, c: '#ffe45c', s: 30 });
  if (status) lines.push({ t: status, c: '#9fd3ff', s: 30 });
  cmd.set({ lines, options: opts ?? cmd.options, size: 35, bh: 100, reset: !!opts }); cmd.mesh.visible = state === 'play';
}
function choose(p, i) { const o = p.options[i]; if (!o) return; audio.ui(); if (p === cmd) { refreshCmd([]); if (o.t.length > 3) subtitle(null, o.t); } o.fn(); }
function subtitle(person, text, mood) { speaking = { person, until: performance.now() + 1900 + text.length * 62 }; sub.set({ lines: [{ t: person ? text : 'أنت: ' + text, s: 50, b: 1, c: person ? (mood === 'angry' ? '#ffb3a6' : '#ffffff') : '#a9e8cb' }], accent: person ? (mood === 'angry' ? '#d2543f' : '#5f7f96') : '#2f9e6f' }); sub.mesh.visible = true; }
function start(id) {
  comfort.duck = false; climb.grace = 0;
  current = [...SCENARIOS, ...SEA_SCENARIOS].find(s => s.id === id); const kind = SEA_SCENARIOS.includes(current) ? 'sea' : 'street'; if (world.kind !== kind) setEnv(kind); clearScene(); current.prep?.(world); status = ''; aboard = !!current.aboard; helm = !!current.helm; draw(null); if (inXR()) calibrate(); climb.on = climb.down = false; climb.auto = 0; Object.assign(gear, { ammo: 15, taserShots: 2, reloading: 0 }); const g = gen;
  if (current.helm) { const r = world.rhib; place(...world.toWorld(r, 0, HS), r.yaw); } else place(...current.start); state = 'play'; blink(); menu.mesh.visible = false; score = new Score(current.id, current.name, ''); score.guide = guide.level; guide.reset(); objective = ''; mountCmd(); cmd.set({ lines: [], options: [] });
  const ctx = {
    world, score, player, audio, hitObjects: ctxHit, variant: forced, blink, shift, inXR, hold: () => draw(null), setVariant(v) { score.variant = v; return v; },
    person(o, x, z, r) { const p = makePerson(o); p.root.position.set(x, world.floor(x, z) ?? 0, z); p.root.rotation.y = r; scene.add(p.root); people.push(p); return p; },
    add(o) { scene.add(o); dynObjs.push(o); o.updateMatrixWorld(true); }, remove(o) { o.removeFromParent(); dynObjs.splice(dynObjs.indexOf(o), 1); }, solid(a, b, c, d) { dynSolids.push([a, b, c, d]); },
    say(p, t, mood) { subtitle(p, t, mood); const L = voice.line(t, p.root.position); p.say(L || 1 + t.length * .055); if (L) speaking.until = Math.max(speaking.until, performance.now() + L * 1000 + 500); }, options: o => refreshCmd(o), objective(t) { objective = t; refreshCmd(); },
    later(s, fn) { timers.push({ t: s, fn, g }); }, weapon: () => gear.kind, hurt() { hurtM.visible = true; hurtM.material.opacity = .65; audio.bad(); for (const h of Object.values(hands)) buzz(h, 1, 300); },
    aiming(p) { if (!gear.kind) return null; if (inXR()) rayFrom(hands[gear.hand]); else ray.setFromCamera({ x: 0, y: 0 }, camera); p.headPos(tmp).y -= .4; return ray.ray.distanceToPoint(tmp) < .6 ? gear.kind : null; },
    blocked(a, b) { const d = b.clone().sub(a), L = d.length(); ray.set(a.clone(), d.normalize()); ray.near = .6; ray.far = L - .25; return ray.intersectObjects([world.group, ...dynObjs], true).some(i => i.object.name !== 'clear' && i.object.name !== 'line'); },
    drop(k, at) { const m = people[0].items[k].clone(); m.visible = true; const o = new THREE.Group(); m.position.set(0, 0, 0); m.rotation.set(Math.PI / 2, 0, .6); o.add(m); o.position.set(at.x - .5, (world.floor(at.x, at.z) ?? 0) + .02, at.z + .35); m.geometry = m.geometry.clone(); ctx.add(o); },
    nav: guide, get guided() { return guide.level > 0; },
    status(t) { if (t !== status && (!t || T - statusT > .4)) { status = t; statusT = T; refreshCmd(); } }, helm(v) { helm = v; if (!v) world.rhib.thr = world.rhib.steer = 0; }, setAboard(v) { aboard = v; }, get aboard() { return aboard; }, get climbing() { return climb.on; },
    finish() { if (g === gen && state === 'play') report(); },
  };
  run = current.start_(ctx); refreshCmd(); people.forEach(p => p.update(.016));
}
function putMenu() { readHead(); const boat = aboard, d = boat ? 1.4 : 1.75, fy = rig.position.y; menu.mesh.scale.setScalar(boat ? .8 : 1); menu.mesh.position.set(player.pos.x - Math.sin(player.yaw) * d, Math.max(fy + (boat ? 1.58 : 1.35), player.head.y - (boat ? 0 : .08)), player.pos.z - Math.cos(player.yaw) * d); menu.mesh.rotation.y = player.yaw; menu.mesh.visible = true; }
// إيقاف مؤقت: يتجمد المشهد وتسكت الأصوات، وتبقى حالة التمرين كما هي
function pause(say = true) {
  if (state !== 'play') return; state = 'pause'; voice.stop(); audio.stopTalk(); cmd.mesh.visible = sub.mesh.visible = false; guide.update(T, 0, null); if (world.rhib) world.rhib.thr = world.rhib.steer = 0; if (view.mode) blink(); pausePanel(); putMenu(); if (say && voice.on) voice.play(['pause']);
}
function pausePanel() {
  menu.set({ title: 'إيقاف مؤقت', accent: '#2f8fc4', size: 38, bh: 104, reset: true, lines: [{ t: current.name, b: 1, c: '#ffe2a0' }, { t: objective, s: 32, c: '#c9d8e0' }], options: [{ t: 'متابعة التمرين', fn: resume }, ...(inXR() ? [{ t: comfort.sit ? 'الوضعية: جالس' : 'الوضعية: واقف', fn: () => { setPosture(!comfort.sit); pausePanel(); }, half: 1 }, { t: 'إعادة التوسيط', fn: recenter, half: 1 }] : []), { t: 'المنظور: ' + VIEWS[view.mode], fn: () => { setView((view.mode + 1) % 3); pausePanel(); } }, { t: 'إعادة التمرين', fn: () => start(current.id), half: 1 }, { t: 'إنهاء والقائمة الرئيسية', fn: showMenu, half: 1 }] });
}
function resume() { if (state !== 'pause') return; state = 'play'; menu.mesh.visible = false; climb.grace = 5; if (speaking) { speaking = null; } refreshCmd(); voice.again(); guide.reset(); audio.tone(660, .1, .08); audio.tone(880, .14, .08, .1); }
// عند كل دخول للنظارة: وقوف أم جلوس؟
function askPosture() {
  showMenu(); state = 'menu'; const pick = sit => () => { setPosture(sit); showMenu(); if (voice.on) voice.play([sit ? 'posture:sit' : 'posture:stand']); };
  menu.set({ title: 'اختر وضعية التدريب', accent: '#2f8fc4', size: 42, bh: 250, reset: true, lines: [{ t: 'اجلس أو قف كما ستتدرب، وانظر أمامك، ثم اختر.', c: '#e6edf1' }, { t: 'الجلوس يرفع نظرك إلى ارتفاع الواقف، فتبقى الأسلحة والسلم والمقود في متناول يدك.', s: 32, c: '#9fd3ff' }, { t: 'يمكنك تغييرها في أي وقت من القائمة أو من لوحة الإيقاف المؤقت.', s: 30, c: '#9fb4c0' }], options: [{ t: 'واقف', fn: pick(false), half: 1 }, { t: 'جالس على كرسي', fn: pick(true), half: 1 }] }); menu.sel = comfort.sit ? 1 : 0; menu.draw(); putMenu(); if (voice.on) voice.play(['posture:ask']);
}
function showSettings() {
  const sea = world.kind === 'sea', T2 = (t, fn) => ({ t, fn: () => { fn(); showSettings(); }, half: 1 });
  menu.set({ title: 'الإعدادات والراحة', accent: '#2f8fc4', size: 36, bh: 100, reset: true, lines: [{ t: 'تضييق الرؤية أثناء الحركة يقلل الدوار. الالتفات بخطوات أريح من المستمر.', s: 30, c: '#9fb4c0' }], options: [
    T2(comfort.sit ? 'الوضعية: جالس' : 'الوضعية: واقف', () => setPosture(!comfort.sit)), { t: 'إعادة التوسيط', fn: recenter, half: 1 },
    T2(comfort.smooth ? 'الالتفات: مستمر' : 'الالتفات: خطوات ٣٠°', () => { comfort.smooth = !comfort.smooth; put('turn', comfort.smooth ? 'smooth' : 'snap'); }), T2('تضييق الرؤية: ' + (comfort.vignette ? 'مفعّل' : 'متوقف'), () => { comfort.vignette = !comfort.vignette; put('vignette', comfort.vignette ? '1' : '0'); }),
    T2('الإرشاد: ' + LEVELS[guide.level], () => setGuide((guide.level + 2) % 3)), T2('صوت التعليمات: ' + (voice.on ? 'مفعّل' : 'متوقف'), () => setVoice(!voice.on)),
    T2(world.night ? 'الوقت: ليل' : 'الوقت: نهار', () => world.setTime(!world.night, renderer)), ...(sea ? [T2(world.rough ? 'البحر: متوسط الموج' : 'البحر: هادئ', () => world.setSea(!world.rough))] : []), { t: 'رجوع إلى القائمة الرئيسية', fn: showMenu }] });
}
function showMenu() {
  clearScene(); draw(null); state = 'menu'; climb.on = false; cmd.mesh.visible = false; aboard = helm = false; const sea = world.kind === 'sea'; if (sea) { world.setMode('ship'); world.moor(17, 27, .56); aboard = true; const [a, b] = world.toWorld(world.rhib, 0, HS); place(a, b, .56); } else place(0, 3.6, 0); const h = history();
  menu.set({ title: 'محاكي تدريب إنفاذ القانون', size: 38, bh: inXR() ? 94 : 116, reset: true, lines: [{ s: 30, t: `المتدرب: ${trainee || 'غير مسجل'}     الجلسات المسجلة: ${h.length}${inXR() ? `     الإطارات: ${Math.round(fps)}/ث` : ''}`, c: '#9fb4c0' }], options: [...list().map((s, i, A) => ({ t: s.name, fn: () => brief(s.id), half: !(A.length % 2) || i > 0 })), ...(inXR() ? [{ t: comfort.sit ? 'الوضعية: جالس' : 'الوضعية: واقف', fn: () => { setPosture(!comfort.sit); showMenu(); voice.on && voice.play([comfort.sit ? 'posture:sit' : 'posture:stand']); }, half: 1 }, { t: 'إعادة التوسيط', fn: recenter, half: 1 }] : []), { t: 'الإعدادات والراحة', fn: showSettings, half: 1 }, { t: sea ? 'الانتقال إلى بيئة المدينة' : 'الانتقال إلى بيئة البحر', fn: () => { setEnv(sea ? 'street' : 'sea'); showMenu(); }, half: 1 }] }); putMenu();
}
// شرح مكتوب ومسموع قبل بدء السيناريو
function brief(id) {
  const s = [...SCENARIOS, ...SEA_SCENARIOS].find(q => q.id === id), B = BRIEF[id], d = inXR() ? 'vr' : 'desk', tell = () => voice.play(['brief:' + id, ...B.ctl.map(k => `ctl:${k}:${d}`), ...(d === 'vr' && B.ctl.includes('gun') && id !== 'range' ? ['ctl:duck:vr'] : []), 'ready']);
  menu.set({ title: s.name, accent: '#2f8fc4', size: 34, bh: 84, reset: true, lines: [{ t: B.goal, b: 1, c: '#ffe2a0', s: 37 }, ...B.do.map(t => ({ t: '•  ' + t, s: 33, c: '#e6edf1' })), ...B.ctl.map(k => ({ t: CTL[k][inXR() ? 0 : 1], s: 28, c: '#9fd3ff' })), { t: inXR() ? 'الانحناء: العصا اليمنى للأسفل  •  التوسيط: ضغط العصا اليسرى  •  إيقاف مؤقت: B مطوّلاً' : 'الانحناء: C  •  إيقاف مؤقت: P', s: 28, c: '#9fd3ff' }, ...(guide.level ? [{ t: 'اتبع الأسهم على الأرض وبطاقة الخطوة أعلى نظرك.', s: 28, c: '#9fd3ff' }] : [])], options: [{ t: 'ابدأ التمرين', fn: () => start(id) }, { t: 'إعادة الشرح الصوتي', fn: () => { setVoice(true); tell(); }, half: 1 }, { t: 'القائمة الرئيسية', fn: showMenu, half: 1 }] }); tell();
}
function report(again) {
  const r = again ? lastResult : (lastResult = score.result(trainee)); if (!again) save(r); state = 'report'; climb.on = false; if (view.mode) view.set(0); helm = false; if (world.rhib) world.rhib.thr = world.rhib.steer = 0; cmd.mesh.visible = false; sub.mesh.visible = false; draw(null); if (!again) r.pass ? audio.ok() : audio.bad();
  const bad = r.events.filter(e => !e.ok && !e.critical), seen = new Set(), notes = bad.filter(e => !seen.has(e.label) && seen.add(e.label)), okn = r.events.filter(e => e.ok);
  menu.set({
    title: `${r.name}: ${r.total}٪ — ${r.pass ? 'اجتاز' : 'لم يجتز'}`, accent: r.pass ? '#2f9e6f' : '#c4513d', size: 31, bh: 72, reset: true,
    lines: [...(r.critical ? [{ t: `خطأ حرج: ${r.critical}`, c: '#ff9b8a', b: 1 }] : []), { t: Object.entries(CATS).map(([k, n]) => `${n}: ${r.cats[k]}`).join('   |   '), c: '#cfe3ee', b: 1, s: 29 },
    { t: `المدة: ${r.duration} ث${r.reaction != null ? `   |   زمن الاستجابة: ${r.reaction.toFixed(2)} ث` : ''}${r.shots ? `   |   الطلقات: ${r.shots}، الإصابات: ${r.hits}` : ''}`, c: '#9fb4c0', s: 27 },
    ...notes.slice(0, 4).map(e => ({ t: `✗ ${e.label} (${e.d})`, c: '#ffb3a6', s: 28 })), ...okn.slice(0, Math.max(2, 6 - notes.length)).map(e => ({ t: `✓ ${e.label}`, c: '#a9e8cb', s: 28 }))],
    options: [{ t: 'مشاهدة ما حدث من أعلى', fn: () => replay() }, { t: 'إعادة السيناريو', fn: () => start(r.id), half: 1 }, { t: 'القائمة الرئيسية', fn: showMenu, half: 1 }],
  }); if (!again) { putMenu(); listResults(); voice.play([r.pass ? 'end:pass' : 'end:fail']); }
}
// ---------- المنظور وإعادة المشاهدة ----------
const aimEnd = new V3(); let aimT = 0;
// كم من المسافة بين نقطتين سالك؟ ‏1 تعني بلا عائق
const clearRay = new THREE.Raycaster(), clearOf = (a, b) => { const d = b.clone().sub(a), L = d.length(); clearRay.set(a, d.normalize()); clearRay.near = .35; clearRay.far = L; const k = clearRay.intersectObjects([world.group, ...dynObjs], true).find(i => i.object.name !== 'clear' && i.object.name !== 'line' && i.object.name !== 'sea' && i.object.visible); return k ? k.distance / L : 1; };
const view = makeView({ scene, rig, camera, player, xr: inXR, blink, clear: clearOf, hide(on) { viewHold.visible = !on; for (const h of Object.values(hands)) { h.glove.scale.setScalar(on ? 0 : 1); if (on && gear.hand === h.side) pistol.visible = taser.visible = false; } if (!on) pistol.visible = taser.visible = true; if (on) belt.visible = false; } });
function setView(m) { if (m && (state === 'menu' || state === 'idle')) return; view.set(m); audio.ui(); if (score && m) score.view = Math.max(score.view || 0, m); if (voice.on && state === 'play') voice.step('view:' + m); }
const cycleView = () => setView((view.mode + 1) % 3);
const tracer = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new V3(), new V3()]), new THREE.LineBasicMaterial({ color: 0xffd27a, toneMapped: false })); tracer.frustumCulled = false; tracer.visible = false; scene.add(tracer);
const meNow = () => ({ x: player.pos.x, y: rig.position.y, z: player.pos.z, yaw: player.yaw, weapon: gear.kind, climbing: climb.on, helm, low: player.head.y - rig.position.y < 1.32, walk: aboard ? 0 : player.speed || 0 });
function updateView(dt) {
  if (!view.mode || state !== 'play') return; const o = meNow(); if (gear.kind && (aimT -= dt) <= 0) { aimT = .06; if (inXR()) rayFrom(hands[gear.hand]); else ray.setFromCamera({ x: 0, y: 0 }, camera); ray.near = .3; ray.far = 60; const k = ray.intersectObjects([...people.flatMap(p => p.meshes), ...ctxHit, world.group, ...dynObjs], true).find(i => i.object.visible && i.object.name !== 'clear'); aimEnd.copy(k ? k.point : ray.ray.at(40, tmp)); }
  view.update(dt, T, { ...o, end: aimEnd, moving: climb.auto || keys.KeyF || keys.KeyX || Object.values(hands).some(h => h.grab != null) });
}
const clock2 = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function replay() {
  if (tape.length < 1) return; state = 'replay'; voice.stop(); play = { t: 0, sp: 1, on: true, n: 0, shown: -1 }; if (world.rhib) { world.rhib.replay = true; world.rhib.hold = true; } people.forEach(p => { p.seen = undefined; p.shake = 0; }); view.set(2); player.look.pitch = 0; replayPanel(); placeReplay(); if (voice.on) voice.play(['replay']);
}
function placeReplay() { readHead(); const d = 1.5; if (!inXR()) { menu.mesh.scale.setScalar(.6); menu.mesh.position.set(0, -.68, -1.6).applyMatrix4(camera.matrixWorld); camera.getWorldQuaternion(menu.mesh.quaternion); menu.mesh.visible = true; return; } menu.mesh.scale.setScalar(.62); const a = player.yaw + .72; menu.mesh.position.set(player.pos.x - Math.sin(a) * d, player.head.y - .3, player.pos.z - Math.cos(a) * d); menu.mesh.rotation.set(-.2, a, 0, 'YXZ'); menu.mesh.visible = true; }
function endReplay() { state = 'report'; play = null; menu.mesh.rotation.order = 'XYZ'; menu.mesh.rotation.set(0, player.yaw, 0); tracer.visible = false; if (world.rhib) world.rhib.replay = false; view.set(0); menu.mesh.rotation.x = 0; report(true); putMenu(); }
function replayPanel() {
  const b = (t, fn) => ({ t, fn: () => { fn(); replayPanel(); }, half: 1 });
  menu.set({ title: 'إعادة المشاهدة', accent: '#2f8fc4', size: 42, bh: 118, lines: [{ t: `${clock2(play.t)} / ${clock2(tape.length)}     ${current.name}`, c: '#ffe2a0', b: 1 }, { t: inXR() ? 'العصا اليسرى تنقل الكاميرا، واليمنى ترفعها وتخفضها.' : 'اختر بالأرقام أو بالفأرة.', s: 30, c: '#9fb4c0' }], options: [b(play.on ? 'إيقاف' : 'تشغيل', () => { if (!play.on && play.t >= tape.length - .1) play.t = 0; play.on = !play.on; }), b('السرعة: ×' + play.sp, () => { play.sp = play.sp === 4 ? .5 : play.sp * 2; }), b('رجوع 10 ثوانٍ', () => { play.t = Math.max(0, play.t - 10); reseek(); }), b('تقديم 10 ثوانٍ', () => { play.t = Math.min(tape.length, play.t + 10); reseek(); }), b('المنظور: ' + VIEWS[view.mode], () => view.set(view.mode === 2 ? 1 : 2)), { t: 'رجوع إلى النتيجة', fn: endReplay, half: 1 }] });
}
const reseek = () => { people.forEach(p => p.seen = undefined); play.n = tape.shots.filter(s => s.t < play.t).length; blink(); };
function tickReplay(dt) {
  if (!inXR()) placeReplay();
  const step = play.on ? dt * play.sp : 0; play.t = Math.min(tape.length - .01, play.t + step); if (play.on && play.t >= tape.length - .02) play.on = false;
  const me = tape.apply(play.t, people, world, Math.max(step, .0001), at => audio.shot(at)); view.update(dt, T, { ...me, at: me });
  while (play.n < tape.shots.length && tape.shots[play.n].t <= play.t) { const s = tape.shots[play.n++], a = tracer.geometry.attributes.position; a.setXYZ(0, s.from.x, s.from.y, s.from.z); a.setXYZ(1, s.to.x, s.to.y, s.to.z); a.needsUpdate = true; tracer.visible = true; play.flash = .15; audio.shot(s.from); view.me?.shoot(); }
  if (tracer.visible && (play.flash -= dt) <= 0) tracer.visible = false; const sec = Math.floor(play.t) + (play.on ? 0 : .5); if (sec !== play.shown) { play.shown = sec; replayPanel(); }
}

// ---------- الحاسوب ----------
const keys = {}, mouse = { x: 0, y: 0 }; let drag = null, stepT = 0;
addEventListener('keydown', e => {
  if (state === 'idle' || e.target.tagName === 'INPUT') return; keys[e.code] = true; const n = e.key === '0' ? 10 : +e.key; const p = state === 'play' ? cmd : menu;
  if (n >= 1 && n <= p.options.length) choose(p, n - 1); if (e.code === 'KeyQ') draw(gear.kind === 'pistol' ? null : 'pistol', 'right'); if (e.code === 'KeyE') draw(gear.kind === 'taser' ? null : 'taser', 'right'); if (e.code === 'KeyR') reload(); if (e.code === 'KeyG' && state === 'play') setGuide((guide.level + 1) % 3); if (e.code === 'KeyP') state === 'pause' ? resume() : pause(); if (e.code === 'KeyM') showMenu(); if (e.code === 'KeyV' && state === 'play') cycleView(); if (e.code === 'KeyX' && state === 'play' && canDescend()) { if (gear.kind) draw(null); startClimb(0); }
});
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
renderer.domElement.addEventListener('pointerdown', e => { if (state === 'idle' || inXR()) return; setMouse(e); const k = panelAt(null); if (k) { if (k.i >= 0) choose(k.p, k.i); return; } if (document.pointerLockElement || e.button === 2) trigger(null); else { drag = [e.clientX, e.clientY]; if (state === 'play') renderer.domElement.requestPointerLock?.()?.catch?.(() => { }); } });
const setMouse = e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / innerHeight * 2; };
addEventListener('contextmenu', e => e.preventDefault()); addEventListener('pointerup', () => drag = null);
addEventListener('pointermove', e => {
  if (state === 'idle' || inXR()) return; setMouse(e); let dx = 0, dy = 0; if (document.pointerLockElement) { dx = e.movementX; dy = e.movementY; } else if (drag) { dx = e.clientX - drag[0]; dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; }
  player.look.yaw -= dx * .0024; player.look.pitch = Math.max(-1.4, Math.min(1.4, player.look.pitch - dy * .0024)); if (!drag) { const k = panelAt(null); if (k && k.i >= 0) k.p.select(k.i); }
});
addEventListener('resize', () => { if (inXR()) return; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
function move(dx, dz) { walk(dx, dz); stepT += Math.hypot(dx, dz); if (stepT > .75) { stepT = 0; audio.step(); } }

// ---------- الحلقة ----------
const clock = new THREE.Clock(); let frame = 0, T = 0, fps = 72;
function tick(dt) {
  if (dt > 0) fps += (1 / dt - fps) * .02; updateBody(dt); rig.updateMatrixWorld(true); audio.level(state === 'play' || state === 'replay', voice.speaking); if (blinkM.visible && (blinkM.material.opacity -= dt * 3.2) <= 0) blinkM.visible = false;
  if (state === 'pause') { readHead(); if (inXR()) pollXR(dt); voice.tick(false); return; }
  T += dt;
  if (!inXR()) {
    player.crouch += ((keys.KeyC ? .65 : 0) - player.crouch) * Math.min(1, dt * 9); camera.position.set(0, player.eye - player.crouch, 0); camera.rotation.set(player.look.pitch, player.look.yaw, 0, 'YXZ'); camera.updateMatrixWorld(true);
  }
  world.update(T, dt, player.pos); carry(); readHead();
  if (inXR()) pollXR(dt);
  else if (helm) { world.rhib.thr = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0); world.rhib.steer = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); }
  else if (state === 'replay') { const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), y = player.yaw + view.turn, v = 6 * dt; if (f || s) view.pan((s * Math.cos(y) - f * Math.sin(y)) * v, (-s * Math.sin(y) - f * Math.cos(y)) * v); } else if (!climb.on && state !== 'idle') { if (keys.KeyF && state === 'play' && canClimb()) { if (gear.kind) run?.climb?.('armed'); else startClimb(); } const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); if (f || s) { const sp = (keys.ShiftLeft ? 3.4 : 1.8) * dt / Math.hypot(f, s), y = player.yaw + view.turn; move((s * Math.cos(y) - f * Math.sin(y)) * sp, (-s * Math.sin(y) - f * Math.cos(y)) * sp); } }
  if (state === 'pause') return; if (state === 'replay' && play) { tickReplay(dt); if (frame++ % 3 === 0) renderer.shadowMap.needsUpdate = true; return; } updateClimb(dt); if (!climb.on) { const fy = world.floor(player.pos.x, player.pos.z, rig.position.y) ?? (world.walk ? rig.position.y : 0); rig.position.y += (fy - rig.position.y) * Math.min(1, dt * (rig.position.y - fy > .6 ? 3 : 12)); }
  if (world.kind === 'sea') audio.engine(aboard && state === 'play' ? Math.min(1, Math.abs(world.rhib.speed) / 13) : null); else if (audio.eng) audio.engine(null);
  audio.ear.x = player.pos.x; audio.ear.z = player.pos.z; audio.ear.yaw = player.yaw;
  gear.cool = Math.max(0, gear.cool - dt); if (gear.reloading) { gear.reloading -= dt; if (gear.reloading <= 0) { gear.reloading = 0; gear.ammo = 15; } }
  const sig = `${gear.kind}${gear.ammo}${gear.taserShots}${!!gear.reloading}`; if (state === 'play' && sig !== tick.sig) { tick.sig = sig; refreshCmd(); }
  pistol.userData.update(dt); const arc = taser.userData.arc; if (arc.visible) { const { e, m, pos } = arc.userData; arc.userData.t -= dt; for (let w = 0; w < 2; w++) for (let i = 0; i < 12; i++) for (let q = 0; q < 2; q++) { const t = (i + q) / 12, j = (w * 12 + i) * 2 + q, a = t > 0 && t < 1 ? .012 : 0; pos.setXYZ(j, m.x + (e.x - m.x) * t + (Math.random() - .5) * a + (w - .5) * .03 * (1 + t * 3), m.y + (e.y - m.y) * t + (Math.random() - .5) * a, m.z + (e.z - m.z) * t); } pos.needsUpdate = true; if (arc.userData.t <= 0) arc.visible = false; }
  belt.visible = inXR(); belt.position.set(player.head.x, rig.position.y + (player.head.y - rig.position.y) * .57, player.head.z); let by = player.yaw - belt.rotation.y; by = Math.atan2(Math.sin(by), Math.cos(by)); if (Math.abs(by) > .45) belt.rotation.y += by * Math.min(1, dt * 5);
  if (state === 'play') { score.tick(dt); for (const t of [...timers]) { t.t -= dt; if (t.t <= 0) { timers.splice(timers.indexOf(t), 1); if (t.g === gen) t.fn(); } } if (state === 'play') run?.update?.(dt); }
  { const v = Math.hypot(player.pos.x - (player.ox ?? player.pos.x), player.pos.z - (player.oz ?? player.pos.z)) / Math.max(dt, .001); player.speed = (player.speed || 0) + (Math.min(v, 4) - (player.speed || 0)) * Math.min(1, dt * 6); player.ox = player.pos.x; player.oz = player.pos.z; }
  people.forEach(p => p.update(dt)); updateView(dt); if (state === 'play') tape.add(score.t, meNow(), people, world); guide.update(T, dt, state === 'play' ? run?.guide?.() : null); voice.tick(audio.talking);
  for (let i = sparks.length; i--;) { const m = sparks[i], u = m.userData; u.t -= dt; u.v.y -= 9 * dt; m.position.addScaledVector(u.v, dt); m.scale.setScalar(Math.max(.01, u.t * 2)); if (u.t <= 0) { m.removeFromParent(); sparks.splice(i, 1); } }
  if (speaking) { if (performance.now() > speaking.until) { speaking = null; sub.mesh.visible = false; } else { if (speaking.person) speaking.person.headPos(tmp).y += .36; else tmp.set(player.head.x - Math.sin(player.yaw) * 2.4, player.head.y + (inXR() ? -.62 : .5), player.head.z - Math.cos(player.yaw) * 2.4); sub.mesh.position.copy(tmp); const d = Math.max(1, tmp.distanceTo(player.head)); sub.mesh.scale.setScalar(Math.min(2.2, d * .29)); sub.mesh.quaternion.setFromEuler(new THREE.Euler(0, player.yaw, 0)); } }
  if (hurtM.visible) { hurtM.material.opacity -= dt * .4; if (hurtM.material.opacity <= 0) hurtM.visible = false; }
  reticle.visible = !inXR() && state === 'play' && !view.mode;
  if (frame++ % 3 === 0) renderer.shadowMap.needsUpdate = true;
}
renderer.setAnimationLoop(() => { const dt = Math.min(.1, clock.getDelta()); if (state === 'idle') { player.look.yaw = Math.sin(performance.now() / 9000) * .16; } if (!window.__manual) tick(dt); draw3(); });
function draw3() { view.before(state === 'replay' ? menu.mesh : null); renderer.render(scene, camera); view.after(); }

// ---------- صفحة البداية ----------
const home = () => { const k = $('env').value; if (world?.kind !== k) setEnv(k); if (k === 'sea') { world.setMode('ship'); world.moor(17, 27, .56); aboard = true; place(...world.toWorld(world.rhib, 0, HS), .56); } else { aboard = false; place(.3, 4.2, 0); } };
try { $('env').value = qs.get('env') || localStorage.getItem('le-sim-env') || 'sea'; } catch { /* تجاهل */ } if (!$('env').value) $('env').value = 'sea';
$('env').onchange = () => { try { localStorage.setItem('le-sim-env', $('env').value); } catch { /* تجاهل */ } home(); }; home();
const begin = () => { trainee = $('name').value.trim().slice(0, 60); try { localStorage.setItem('le-sim-name', trainee); } catch { /* تجاهل */ } audio.init(); $('home').hidden = true; };
$('desk').onclick = () => { begin(); $('hint').hidden = false; mountCmd(); showMenu(); };
$('vr').onclick = async () => {
  begin(); try { const s = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }); s.addEventListener('visibilitychange', () => { const h = s.visibilityState !== 'visible'; if (h) pause(false); audio.sleep(h); }); s.addEventListener('end', () => { audio.sleep(false); comfort.lift = 0; body.position.y = 0; clearScene(); draw(null); state = 'idle'; menu.mesh.visible = cmd.mesh.visible = false; rig.rotation.y = 0; $('env').value = world.kind; home(); $('home').hidden = false; }); renderer.xr.setFramebufferScaleFactor(+$('quality').value); await renderer.xr.setSession(s); s.updateTargetFrameRate?.(72)?.catch?.(() => { }); let n = 0; const go = () => { if (++n < 12) return s.requestAnimationFrame(go); askPosture(); }; s.requestAnimationFrame(go); }
  catch (e) { $('home').hidden = false; $('status').textContent = 'تعذر بدء جلسة الواقع الافتراضي: ' + e.message; }
};
$('csv').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toCSV(history())], { type: 'text/csv;charset=utf-8' })); a.download = 'نتائج-التدريب.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
function listResults() { const b = $('rows'), h = history().slice(-6).reverse(); b.replaceChildren(...h.map(r => { const tr = document.createElement('tr'); for (const v of [r.trainee || '—', r.name, r.total + '٪', r.pass ? 'اجتاز' : 'لم يجتز']) { const td = document.createElement('td'); td.textContent = v; tr.append(td); } return tr; })); $('results').hidden = !h.length; }
try { $('name').value = localStorage.getItem('le-sim-name') || ''; } catch { /* تجاهل */ } listResults();
const xrOK = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
$('vr').disabled = !xrOK; $('desk').disabled = false;
$('status').textContent = xrOK ? 'النظارة جاهزة.' : !isSecureContext ? 'يتطلب الواقع الافتراضي رابط https. افتح الرابط الظاهر في نافذة الخادم.' : 'لم تُكتشف نظارة هنا. افتح الرابط من متصفح Quest 3، أو جرّب على الشاشة.';
if (local) window.__sim = { view, setView, replay, endReplay, tape, draw3, easyClimb, startClimb, canClimb, canDescend, squeeze, get play() { return play; }, voice, audio, comfort, body, recenter, setPosture, pause, resume, askPosture, showSettings, brief, guide, setGuide, sub, scene, renderer, camera, rig, player, world, gear, hands, menu, cmd, tick, start, showMenu, setEnv, climb, get helm() { return helm; }, get aboard() { return aboard; }, draw, fire, trigger, choose, place, keys, THREE, force: v => forced = v, get state() { return state; }, get score() { return score; }, get people() { return people; }, get run() { return run; }, get last() { return lastResult; } };
document.body.dataset.ready = '1';
const typed = $('name').value; offline(() => !$('home').hidden && document.activeElement !== $('name') && $('name').value === typed);
