// منظور الشخص الثالث، والمراقبة من أعلى، وإعادة مشاهدة التمرين.
// تنعيم الحركة المستقل عن معدل الإطارات وفكرة الموضع المثالي للكاميرا مقتبسان من TPP-Orbit-Camera-Controller (رخصة MIT، انظر THIRD-PARTY.md).
// المنطق كله يبقى عند جسم المتدرب، وتُزاح نقطة العرض وحدها لحظة الرسم. في النظارة تبقى الكاميرا ثابتة ما أمكن وتنتقل بومضة لتقليل الدوار.
import * as THREE from 'three';
import { makePerson } from './people.js';

export const VIEWS = ['عين المتدرب', 'الشخص الثالث', 'من أعلى'];
export const OFFICER = { top: 0x1c2b40, pants: 0x1b232d, beard: .35, vest: 0x2a3138, helmet: 0x262d33 };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (sp, dt) => 1 - Math.exp(-sp * Math.min(dt, .1));

export function makeView({ scene, rig, camera, player, xr, blink, clear, hide }) {
  let tilt = 0, me = null, mode = 0, vy = 0, lastRig = 0, awayT = 0, turn = 0, back = 2.5, saved = null, climbT = 0, side = 0; const anchor = V(), off = V(), sm = V(), S = { x: 0, y: 0, z: 0, yaw: 0, eye: 1.65 }, far = V(), pivot = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = V(0, 1, 0);
  const beam = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V()]), new THREE.LineBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: .55, toneMapped: false })), dot = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3b2f, toneMapped: false, fog: false }));
  beam.frustumCulled = false; beam.visible = dot.visible = false; scene.add(beam, dot);
  // لافتة فوق المتدرب عند المشاهدة من بعيد
  const tag = new THREE.Mesh(new THREE.ConeGeometry(.16, .34, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0x2fe08f, fog: false, toneMapped: false })); tag.visible = false; scene.add(tag);
  const body = () => { if (!me) { me = makePerson(OFFICER); scene.add(me.root); } return me; };
  const eyeOf = () => far.set(S.x, S.y + S.eye, S.z);
  // نقطة المراقبة العالية: أول اتجاه لا يحجبه جدار أو حاوية، ويُفضَّل ما خلف المتدرب
  function perch() {
    anchor.set(S.x, S.y, S.z); const e = eyeOf().clone(), H = xr() ? 5.2 : 6.6, R = xr() ? 9.5 : 8.5; let best = null; for (const d of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.2, -2.2, Math.PI]) { const a = vy + d, p = V(S.x + Math.sin(a) * R, S.y + 1.65 + H, S.z + Math.cos(a) * R), c = clear(e, p); if (c > (best?.c ?? -1) + .02) best = { c, d, a, p }; if (c >= 1) break; }
    const k = Math.max(.35, best.c >= 1 ? 1 : best.c * .9); anchor.off = best.p.sub(e).multiplyScalar(k); turn = best.d;
  }
  const api = {
    S, height: 0, get mode() { return mode; }, get turn() { return mode === 2 ? turn : 0; }, get away() { return mode > 0; }, get me() { return me; },
    set(m, quiet) { mode = m; vy = player.yaw; lastRig = rig.rotation.y; awayT = 0; turn = 0; off.set(0, 0, 0); back = 2.5; api.height = 0; if (!quiet) blink(); if (m) { body(); api.follow({}); if (m === 2) perch(); sm.copy(eyeOf()); } if (me) me.root.visible = m > 0; tag.visible = beam.visible = dot.visible = false; },
    // موضع الجسم الذي نتابعه: المتدرب الآن، أو المسجَّل في الإعادة
    follow(o) { S.x = o.x ?? player.pos.x; S.z = o.z ?? player.pos.z; S.y = o.y ?? rig.position.y; S.yaw = o.yaw ?? player.yaw; S.eye = o.eye ?? 1.65; },
    // o: { weapon, dir, end, climbing, helm, low, walk, play }
    update(dt, T, o) {
      if (!mode) return; api.follow(o.at || {}); const p = body();
      const pose = o.climbing ? (climbT = (climbT + dt * (o.moving === false ? 0 : 1)) % .9, climbT < .45 ? 'climbA' : 'climbB') : o.helm ? 'helm' : o.weapon ? (o.low ? 'aimLow' : 'aim') : o.low ? 'cover' : 'idle';
      if (p.pose !== pose) p.setPose(pose, o.climbing ? 9 : 7); const it = o.weapon ? (o.weapon === 'pistol' ? 'gun' : 'taser') : null; if (p.held !== it) p.hold(it);
      p.root.position.set(S.x, S.y, S.z); if (o.climbing) { p.root.position.x += .06; p.root.rotation.y = -Math.PI / 2; } else p.root.rotation.y = S.yaw + Math.PI; p.walk = o.climbing || o.helm ? 0 : o.walk || 0; p.aimAt = o.weapon && o.end ? o.end : null; p.lookAt = null; p.update(dt);
      const aim = o.weapon && o.end && mode < 3; beam.visible = dot.visible = !!aim; if (aim) { p.root.updateMatrixWorld(true); p.items[it].getWorldPosition(far); const a = beam.geometry.attributes.position; a.setXYZ(0, far.x, far.y, far.z); a.setXYZ(1, o.end.x, o.end.y, o.end.z); a.needsUpdate = true; dot.position.copy(o.end); dot.scale.setScalar(Math.max(.02, player.head.distanceTo(o.end) * .006)); }
      tag.visible = mode === 2; tag.position.set(S.x, S.y + 2.35 + Math.sin(T * 3) * .05, S.z); tag.rotation.y = T * 1.5;
      const dr = wrap(rig.rotation.y - lastRig); lastRig = rig.rotation.y; vy += dr;
      if (o.at) { const d = Math.hypot(S.x - anchor.x, S.z - anchor.z); if (mode === 2 ? d > 6 : false) { blink(); perch(); } if (mode === 1) vy += wrap(S.yaw - vy) * ease(xr() ? .6 : 2, dt); }
      else if (mode === 1) { const d = wrap(player.yaw - vy); if (xr()) { awayT = Math.abs(d) > 1.15 ? awayT + dt : 0; if (awayT > .8) { awayT = 0; vy = player.yaw; blink(); } } else vy = player.yaw; }
      else if (o.helm) { anchor.x = S.x; anchor.z = S.z; } else if (Math.hypot(S.x - anchor.x, S.z - anchor.z) > 5 || Math.abs(S.y - (anchor.y || 0)) > 1.6) { vy = player.yaw; blink(); perch(); }
      const e = eyeOf(); tilt = o.helm ? -.26 : -.1;
      if (mode === 1) { const up = o.climbing ? .5 : .6, sx = o.climbing ? 1.4 : o.helm ? 1.5 : .5, want = o.helm ? 4.6 : 2.6, t = pivot.set(e.x + Math.sin(vy) * want + Math.cos(vy) * sx, e.y + up + (o.helm ? 1.5 : 0) + api.height, e.z + Math.cos(vy) * want - Math.sin(vy) * sx), k = clear(e, t); back += (Math.max(.3, k * .92) - back) * (k * .92 < back ? 1 : ease(3.5, dt)); off.subVectors(t, e).multiplyScalar(Math.min(1, back)); }
      else off.copy(anchor.off || off.set(0, 6, 8)).add(pivot.set(anchor.x - S.x, (anchor.y || 0) - S.y + api.height, anchor.z - S.z));
      off.add(e);                                              // off: موضع العين المطلوب في العالم
      if (!xr() || o.at) { sm.lerp(off, xr() ? ease(2.2, dt) : ease(mode === 1 ? 9 : 5, dt)); if (sm.distanceTo(off) > 7) sm.copy(off); off.copy(sm); }
    },
    snap() { sm.copy(off); },
    // تحريك نقطة المراقبة بالعصا أثناء الإعادة
    pan(dx, dz) { if (mode === 2) { anchor.x += dx; anchor.z += dz; } },
    // إزاحة العرض قبل الرسم وإرجاعه بعده. الأشياء في carry تتحرك مع العين (لوحة التحكم في الإعادة)
    before(carry) {
      if (!mode) return; saved = { p: rig.position.clone(), r: rig.rotation.y, c: camera.position.clone(), q: camera.quaternion.clone(), carry: carry && [carry, carry.position.clone(), carry.quaternion.clone()] };
      const h = player.head, old = !xr() && carry ? camera.matrixWorld.clone().invert() : null; if (carry && xr()) { carry.position.sub(h).applyAxisAngle(UP, api.turn).add(off); carry.quaternion.premultiply(q1.setFromAxisAngle(UP, api.turn)); }
      if (xr()) { rig.rotation.y += api.turn; rig.position.sub(h).applyAxisAngle(UP, api.turn).add(off); }
      else { rig.updateMatrixWorld(true); camera.position.copy(camera.parent.worldToLocal(pivot.copy(off))); if (mode === 1) camera.rotateX(tilt); if (mode === 2) { M.lookAt(off, far.set(S.x, S.y + 1, S.z), UP); camera.quaternion.copy(camera.parent.getWorldQuaternion(q1).invert()).multiply(q2.setFromRotationMatrix(M)); } }
      hide(true); rig.updateMatrixWorld(true); if (old) { carry.updateMatrixWorld(true); M.multiplyMatrices(camera.matrixWorld, old).multiply(carry.matrixWorld); M.decompose(carry.position, carry.quaternion, pivot); }
    },
    after() { if (!saved) return; rig.position.copy(saved.p); rig.rotation.y = saved.r; if (!xr()) { camera.position.copy(saved.c); camera.quaternion.copy(saved.q); } if (saved.carry) { const [o, p, q] = saved.carry; o.position.copy(p); o.quaternion.copy(q); } saved = null; hide(false); rig.updateMatrixWorld(true); },
  };
  return api;
}

// تسجيل التمرين عشر مرات في الثانية، وتشغيله لاحقاً على المشهد نفسه
export function makeTape() {
  let F = [], next = 0, shots = []; const HZ = .1;
  const mixA = (a, b, k) => a + wrap(b - a) * k, mix = (a, b, k) => a + (b - a) * k;
  return {
    get length() { return F.length * HZ; }, get frames() { return F; }, get shots() { return shots; },
    clear() { F = []; shots = []; next = 0; },
    shot(t, from, to) { shots.push({ t, from: from.clone(), to: to.clone() }); },
    add(t, me, people, world) {
      if (t < next || F.length > 9000) return; next = F.length * HZ + HZ; const b = o => [o.x, o.z, o.yaw];
      F.push({ me, p: people.map(p => { const o = p.root.position; return [o.x, o.y, o.z, p.root.rotation.y, p.pose, p.walk, p.held || null, p.shots]; }), r: world.rhib ? b(world.rhib) : null, b: world.boats?.map(b) || [] });
    },
    // يضع الأشخاص والزوارق في لحظة t ويعيد حالة المتدرب
    apply(t, people, world, dt, onShot) {
      const i = Math.min(F.length - 1, Math.max(0, Math.floor(t / HZ))), a = F[i], b = F[Math.min(F.length - 1, i + 1)], k = Math.min(1, Math.max(0, t / HZ - i));
      people.forEach((p, n) => { const u = a.p[n], v = b.p[n] || u; p.root.visible = !!u; if (!u) return; const far = Math.hypot(v[0] - u[0], v[2] - u[2]) > 1.5; p.root.position.set(far ? u[0] : mix(u[0], v[0], k), far ? u[1] : mix(u[1], v[1], k), far ? u[2] : mix(u[2], v[2], k)); p.root.rotation.y = mixA(u[3], v[3], k); if (p.pose !== u[4]) p.setPose(u[4], 8); p.walk = u[5]; if ((p.held || null) !== u[6]) p.hold(u[6]); p.lookAt = null; p.aimAt = null; if (p.seen !== undefined && u[7] > p.seen) { p.shoot(); onShot(p.root.position); } p.seen = u[7]; p.update(dt); });
      const boat = (o, u, v) => { o.x = mix(u[0], v[0], k); o.z = mix(u[1], v[1], k); o.yaw = mixA(u[2], v[2], k); o.speed = Math.hypot(v[0] - u[0], v[1] - u[1]) / HZ; o.steer = 0; };
      if (a.r) boat(world.rhib, a.r, b.r); world.boats?.forEach((o, n) => a.b[n] && boat(o, a.b[n], b.b[n] || a.b[n]));
      const m = a.me, n = b.me, jump = Math.hypot(n.x - m.x, n.z - m.z) > 3; return { ...m, x: jump ? m.x : mix(m.x, n.x, k), y: jump ? m.y : mix(m.y, n.y, k), z: jump ? m.z : mix(m.z, n.z, k), yaw: mixA(m.yaw, n.yaw, k) };
    },
  };
}
