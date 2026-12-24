// محرك الحركة: زخم للمفاصل، تثبيت القدمين بالأرض (IK)، مشي وركض في كل اتجاه، وردود فعل للجسم
import * as THREE from 'three';
const P = Math.PI, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, sm = v => v * v * (3 - 2 * v);
export const BASE = { y: 0, rx: 0, ik: 1, arms: 1, st: [.03, .02, 0], spine: [0, 0, 0], head: [0, 0, 0], shR: [0, 0, -.12], elR: [-.18, 0, 0], shL: [0, 0, .12], elL: [-.18, 0, 0], hipR: [0, 0, -.05], knR: [.04, 0, 0], hipL: [0, 0, .05], knL: [.04, 0, 0] };
// سرعة استجابة كل مفصل: الجذع يقود، والأطراف تتبعه
const LAG = { y: .8, rx: .75, spine: .85, head: 1.15, shR: 1, shL: .93, elR: 1.12, elL: 1.04, st: .8, ik: 1.2, arms: 1 };
const TH = .42, SH = .41, ANK = .088, HIP = .895, X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);

export function makeMotion(root, body, J) {
  const cur = structuredClone(BASE), vel = structuredClone(BASE), target = structuredClone(BASE); for (const j in vel) vel[j] = typeof vel[j] === 'number' ? 0 : [0, 0, 0];
  const M = { cur, target, rate: 6 }, seed = Math.random() * 50, q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), v = new THREE.Vector3();
  let ph = Math.random(), spd = 0, dx = 0, dz = 1, px = null, pz = 0, pyaw = 0, turn = 0, acc = 0, side = 0, t = seed, sac = 0, gy = 0, gp = 0, ly = 0, lp = 0, shift = 0, shiftT = 0;
  const spring = (x, vv, to, w, dt) => { const f = 1 + 1.64 * dt * w, d = f + dt * dt * w * w; return [(f * x + dt * vv + dt * dt * w * w * to) / d, (vv + dt * w * w * (to - x)) / d]; };
  M.kick = (j, x = 0, y = 0, z = 0) => { const k = vel[j]; if (typeof k === 'number') vel[j] += x; else { k[0] += x; k[1] += y; k[2] += z; } };
  // إصابة: دفعة في اتجاه المقذوف تنتقل إلى الجذع والرأس والركبتين
  M.hit = (dir, power = 1) => { const c = Math.cos(root.rotation.y), s = Math.sin(root.rotation.y), f = dir.x * s + dir.z * c, l = dir.x * c - dir.z * s; M.kick('spine', f * 5 * power, l * 5 * power, -l * 3 * power); M.kick('head', -f * 5 * power, 0, l * 4 * power); M.kick('y', -.9 * power); M.kick('shR', 3 * power * f, 0, -2 * power); M.kick('shL', 3 * power * f, 0, 2 * power); };
  M.flinch = (k = 1) => { M.kick('spine', 3.2 * k, (Math.random() - .5) * 2 * k); M.kick('head', 4 * k); M.kick('y', -1.1 * k); M.kick('shR', -1.4 * k, 0, -1.2 * k); M.kick('shL', -1.4 * k, 0, 1.2 * k); };
  M.recoil = () => { M.kick('shR', -2.6); M.kick('shL', -2.2); M.kick('elR', -1.6); M.kick('spine', -.9); };

  const leg = (hip, kn, an, s, fx, fy, fz, pitch, k) => {
    v.set(fx, fy, fz).applyQuaternion(q3); const l = clamp(v.length(), .3, TH + SH - .004), sx = clamp(v.x / l, -.8, .8), a = Math.atan2(-v.z, -v.y), al = Math.acos(clamp((TH * TH + l * l - SH * SH) / (2 * TH * l), -1, 1)), kb = P - Math.acos(clamp((TH * TH + SH * SH - l * l) / (2 * TH * SH), -1, 1));
    q1.setFromAxisAngle(X, a).multiply(q2.setFromAxisAngle(Z, Math.asin(sx))).multiply(q2.setFromAxisAngle(X, -al)); hip.quaternion.slerp(q1, k); kn.rotation.x = mix(kn.rotation.x, kb, k); an.rotation.x = (pitch - (a - al + kb) - J.hips.rotation.x) * k;
  };
  M.update = (dt, me) => {
    t += dt; const R = M.rate * 1.7;
    for (const j in BASE) { const w = R * (LAG[j] || 1); if (typeof cur[j] === 'number') [cur[j], vel[j]] = spring(cur[j], vel[j], target[j], w, dt); else for (let i = 0; i < 3; i++) [cur[j][i], vel[j][i]] = spring(cur[j][i], vel[j][i], target[j][i], w, dt); }
    const ik = clamp(cur.ik), yaw = root.rotation.y; if (px === null) { px = root.position.x; pz = root.position.z; pyaw = yaw; }
    // الاتجاه الفعلي للحركة نسبةً إلى الجسم: أمام وخلف وجانب
    const mx = root.position.x - px, mz = root.position.z - pz, m = Math.hypot(mx, mz), old = spd; if (me.walk > .02 && m > 1e-5) { const c = Math.cos(yaw), s = Math.sin(yaw), k = 1 - Math.exp(-10 * dt), lx = (mx * c - mz * s) / m, lz = (mx * s + mz * c) / m; dx += (lx - dx) * k; dz += (lz - dz) * k; }
    px = root.position.x; pz = root.position.z; let dy = yaw - pyaw; pyaw = yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); turn += (clamp(dy / Math.max(dt, .001), -6, 6) - turn) * (1 - Math.exp(-9 * dt));
    spd += (me.walk - spd) * (1 - Math.exp(-11 * dt)); if (spd < .01) spd = 0; acc += (clamp((spd - old) / Math.max(dt, .001), -8, 8) - acc) * (1 - Math.exp(-7 * dt));
    const run = sm(clamp((spd - 1.7) / 1.5)), spin = spd < .3 ? clamp((Math.abs(turn) - .5) / 2) : 0, w = clamp(spd / .7), freq = spd > .05 ? Math.min(1.75, .62 + .33 * spd) : spin * 1.1, duty = mix(.62, .37, run); ph = (ph + freq * dt) % 1;
    const exc = freq ? Math.min(.86, spd * duty / freq) : 0, c1 = Math.cos(ph * 2 * P), s1 = Math.sin(ph * 2 * P), c2 = Math.cos(ph * 4 * P + .5), calm = (1 - w) * ik;
    // نقل الوزن بين القدمين عند الوقوف
    if (t > shiftT) { shiftT = t + 2.5 + Math.random() * 4; shift = (Math.random() - .5) * .07; } side += ((calm > .5 && cur.y > -.1 ? shift : 0) - side) * (1 - Math.exp(-1.8 * dt));
    for (const j in BASE) if (J[j]) J[j].rotation.set(...cur[j]);
    const br = Math.sin(t * (me.stress ? 3.1 : 1.6)) * (me.stress ? .02 : .012), sway = s1 * .022 * w * ik, bob = (-.03 - .012 * w - run * .035 + c2 * mix(.016, .04, run) * w) * ik;
    body.position.y = cur.y + bob; body.position.x = side + sway; body.rotation.x = cur.rx;
    const H = J.hips; H.rotation.set(run * .07 * dz * ik, s1 * exc * .28 * dz * ik, (side * .9 + sway * 1.4 - dx * dz * .02) * ik);
    J.spine.rotation.x += br + (run * .16 * dz + clamp(acc * .028, -.16, .16) * dz) * ik; J.spine.rotation.y -= H.rotation.y * 1.7; J.spine.rotation.z -= H.rotation.z * 1.1 + clamp(turn * spd * .012, -.14, .14);
    if (ik > .01) {
      q3.copy(H.quaternion).invert();
      for (const [n, s, o] of [['R', -1, 0], ['L', 1, .5]]) {
        const u = (ph + o) % 1; let al, lift = 0, pitch = 0; if (u < duty) { const k = u / duty; al = .5 - k; const r = clamp((k - .62) / .38); lift = r * r * .075; pitch = r * r * .62 - (1 - clamp(k / .16)) * .2 * dz; } else { const k = (u - duty) / (1 - duty); al = -.5 + sm(k); lift = Math.sin(P * Math.pow(k, .8)) * mix(.085, .25, run) + (1 - k) * .06; pitch = mix(.62, -.2 * dz, sm(k)); }
        const g = Math.max(w, spin), a = al * exc, stag = (1 - w) * s * cur.st[0] , wide = s * (.088 + cur.st[1] * (1 - w * .8) - run * .035);
        const fx = wide + dx * a - body.position.x - s * .088, fz = dz * a + stag, fy = ANK + lift * g - body.position.y - HIP;
        leg(J['hip' + n], J['kn' + n], J['an' + n], s, fx, fy, fz, pitch * g * Math.sign(dz || 1), ik);
      }
    } else { J.anR.rotation.x = J.anL.rotation.x = 0; }
    // الذراعان عكس الساقين، والكوع ينثني أكثر عند الركض
    const free = clamp(cur.arms), sw = c1 * mix(.36, .72, run) * w * (.12 + .88 * free) * Math.sign(dz || 1); J.shR.rotation.x += sw; J.shL.rotation.x -= sw; J.elR.rotation.x -= (run * 1.25 + .16 * w + Math.max(0, -c1) * .3 * w) * free; J.elL.rotation.x -= (run * 1.25 + .16 * w + Math.max(0, c1) * .3 * w) * free;
    J.haR.rotation.x = (1 - w) * Math.sin(t * .9) * .05 * free;
    if (me.shake) for (const j of ['shR', 'shL', 'head', 'spine']) J[j].rotation.z += (Math.random() - .5) * me.shake;
    // التصويب: الجذع والذراعان يتبعان الهدف مع اهتزاز طبيعي
    if (me.aimAt && me.pose.startsWith('aim')) { root.updateWorldMatrix(true, false); v.copy(me.aimAt); root.worldToLocal(v); const ay = clamp(Math.atan2(v.x, v.z), -.8, .8), ap = clamp(-Math.atan2(v.y - (1.38 + cur.y), Math.hypot(v.x, v.z)), -.6, .6); J.spine.rotation.y += ay * .9; const nx = Math.sin(t * 2.3) * .012 + Math.sin(t * 5.1) * .007; J.shR.rotation.x += ap - J.spine.rotation.x + nx; J.shL.rotation.x += ap - J.spine.rotation.x + nx; J.shR.rotation.y += Math.sin(t * 1.7) * .012; }
    // النظر: متابعة هدف، أو مسح المكان بقفزات عين ورأس طبيعية
    let ty = 0, tp = 0, fast = 5; if (me.lookAt && cur.rx > -.8) { root.updateWorldMatrix(true, true); v.copy(me.lookAt); J.spine.worldToLocal(v).sub(J.head.position); ty = clamp(Math.atan2(v.x, v.z), -1.15, 1.15); tp = clamp(-Math.atan2(v.y - .1, Math.hypot(v.x, v.z)), -.5, .5); fast = 8; }
    else if (cur.rx > -.5 && ik > .5) { if (t > sac) { const k = me.scan ? 1 : .3; sac = t + (me.scan ? .5 + Math.random() * 1.1 : 1.6 + Math.random() * 3); gy = (Math.random() - .5) * 1.9 * k; gp = (Math.random() - .4) * .3 * k; } ty = gy; tp = gp; }
    const e = 1 - Math.exp(-fast * dt); ly += (ty - ly) * e; lp += (tp - lp) * e; J.head.rotation.x += lp; J.head.rotation.y += ly; if (me.scan) J.spine.rotation.y += ly * .3;
  };
  return M;
}
