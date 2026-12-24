// سلم حبال مرن: محاكاة فيرليه للحبلين والدرجات.
// حلّ القيود والتخميد والخطوة الثابتة مقتبسة من hanging-pass (رخصة MIT، انظر THIRD-PARTY.md) ومحوّلة إلى ثلاثة أبعاد.
import * as THREE from 'three';

export function makeRopeLadder({ x = 5.1, z = 3, top = 4.08, len = 3.96, half = .27, wall = 5.07 } = {}) {
  const N = 13, SEG = len / (N - 1), STEP = 1 / 60, group = new THREE.Group(), sides = [-1, 1].map(s => Array.from({ length: N }, (_, i) => ({ x, y: top - i * SEG, z: z + s * half, ox: x, oy: top - i * SEG, oz: z + s * half, w: i ? (i === N - 1 ? .35 : 1) : 0 })));
  const rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(.016, .016, 1, 6), new THREE.MeshLambertMaterial({ color: 0xcdb98c }), 2 * (N - 1)), rung = new THREE.InstancedMesh(new THREE.BoxGeometry(.11, .034, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), N - 1);
  for (const m of [rope, rung]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); }
  const wood = new THREE.Color(0xb98a4e), mark = new THREE.Color(0xe39a30); for (let i = 0; i < N - 1; i++) rung.setColorAt(i, i % 4 === 2 ? mark : wood);
  const link = (a, b, L, k = 1) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-4, W = a.w + b.w; if (!W) return; const c = (L - d) / d * k / W; a.x -= dx * c * a.w; a.y -= dy * c * a.w; a.z -= dz * c * a.w; b.x += dx * c * b.w; b.y += dy * c * b.w; b.z += dz * c * b.w; };
  let k = 1, want = 1, acc = 0, load = null; const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  function step(t) {
    const damp = .982, g = 9.8 * STEP * STEP, wind = (Math.sin(t * .9) + .6 * Math.sin(t * 2.3)) * .00012;
    for (const s of sides) for (const p of s) { if (!p.w) continue; const vx = (p.x - p.ox) * damp, vy = (p.y - p.oy) * damp, vz = (p.z - p.oz) * damp; p.ox = p.x; p.oy = p.y; p.oz = p.z; p.x += vx + wind * .5; p.y += vy - g; p.z += vz + wind; }
    for (let q = 0; q < 14; q++) {
      for (const s of sides) { for (let i = 0; i < N - 1; i++) link(s[i], s[i + 1], SEG * k); for (let i = 1; i < N - 1; i++) link(s[i - 1], s[i + 1], SEG * 2 * k, .12); }
      for (let i = 1; i < N; i++) { link(sides[0][i], sides[1][i], half * 2); if (i < N - 1) link(sides[0][i], sides[1][i + 1], Math.hypot(half * 2, SEG * k), .15); }
      for (const s of sides) for (const p of s) if (p.w && p.x < wall) { p.x = wall; p.oz += (p.z - p.oz) * .2; }
    }
  }
  function draw() {
    let n = 0; sides.forEach(s => { for (let i = 0; i < N - 1; i++) { A.copy(s[i]); B.copy(s[i + 1]); D.subVectors(B, A); const L = D.length() || 1e-4; Q.setFromUnitVectors(UP, D.divideScalar(L)); rope.setMatrixAt(n++, M.compose(A.add(B).multiplyScalar(.5), Q, S.set(1, L, 1))); } });
    for (let i = 1; i < N; i++) { A.copy(sides[0][i]); B.copy(sides[1][i]); Z.subVectors(B, A).normalize(); Y.copy(sides[0][i - 1]).sub(A).normalize(); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); M.makeBasis(X, Y, Z).scale(S.set(1, 1, (i - 1) % 4 === 2 ? 1.5 : .62)).setPosition(A.add(B).multiplyScalar(.5)); rung.setMatrixAt(i - 1, M); }
    rope.instanceMatrix.needsUpdate = rung.instanceMatrix.needsUpdate = true;
  }
  const api = {
    group, get ready() { return k > .96; }, get points() { return sides; },
    // 0: ملفوف عند الحافة، 1: مدلّى بالكامل
    set(v) { k = want = Math.max(.04, v); for (const s of sides) s.forEach((p, i) => { p.x = p.ox = x; p.y = p.oy = top - i * SEG * k; p.oz = p.z; }); step(0); draw(); },
    drop() { want = 1; },
    // دفعة عند وضع اليد أو القدم على درجة
    kick(y, f = 1) { for (const s of sides) for (const p of s) if (p.w) { const e = Math.exp(-(((p.y - y) / .5) ** 2)); p.ox -= .006 * f * e; p.oz -= (Math.random() - .5) * .012 * f * e; } },
    update(t, dt) { k += Math.max(-dt, Math.min(dt * .75, want - k)); acc = Math.min(.05, acc + dt); while (acc >= STEP) { step(t); acc -= STEP; } draw(); },
  };
  api.set(1); return api;
}
