// عمليات كاملة يقودها المتدرب: قيادة ← اعتلاء بسلم الحبال ← اقتحام ← قبض ← تفتيش ← نزول
import * as THREE from 'three';
import { DECK } from './sea.js';
import { PICK } from './scenarios.js';
import { OFFICER } from './view.js';
import { pick, flat, seat, goto, bearing, route, assault, LAMP } from './scenarios-sea.js';

const HELM = ['أمسك الدفة بيدك، أو العصا اليسرى', 'القيادة بـ W A S D'], UPH = ['A للصعود السهل، أو القبضة على الدرجات', 'استمر بالضغط على F'], DOWNH = ['قف عند السلم واضغط A', 'قف عند السلم واضغط X'];
const pt = ([x, z]) => ({ x, z }), P2 = Math.PI / 2;
const pack = (n = 6) => { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0xc9b48a }), t = new THREE.MeshLambertMaterial({ color: 0x7a4f2a }); for (let i = 0; i < n; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.2, .08, .13), m), s = new THREE.Mesh(new THREE.BoxGeometry(.04, .084, .134), t); b.add(s); b.position.set((i % 3 - 1) * .215, .04 + Math.floor(i / 3) * .083, (Math.random() - .5) * .02); b.castShadow = true; g.add(b); } return g; };
const box = (w, h, d, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); m.castShadow = m.receiveShadow = true; return m; };

// القبض: الاقتراب من كل مستسلم، ثم التقييد والتفتيش الشخصي
function arrests(ctx, list, done) {
  const S = ctx.score, FOUND = ['هاتفين ومفتاح مخزن', 'سكيناً صغيرة في الجيب', 'جهاز لاسلكي ومبلغاً نقدياً', 'بطاقة هوية بلا أثر آخر']; let act = null, over = false;
  const cuffs = p => { const g = new THREE.TorusGeometry(.036, .008, 6, 16), m = new THREE.MeshLambertMaterial({ color: 0xd9dcde }); for (const h of ['haR', 'haL']) { const c = new THREE.Mesh(g, m); c.rotation.x = Math.PI / 2; c.position.y = .005; p.J[h].add(c); } };
  const lock = a => { a.done = true; act = null; ctx.options([]); ctx.audio.click(); ctx.audio.reload(); a.p.lookAt = null; a.p.scan = false; a.p.hold(null); a.p.setPose('cuffed', 4); cuffs(a.p); if (!a.said) { a.said = true; ctx.later(.7, () => ctx.say(a.p, 'طيب طيب... شوي شوي!')); } };
  const next = () => { if (!over && list.every(a => a.done)) { over = true; ctx.later(1.6, done); } };
  return {
    list, get left() { return list.filter(a => !a.done).length; }, get active() { return act; }, near: () => list.filter(a => !a.done).sort((a, b) => flat(ctx.player.pos, a.p.root.position) - flat(ctx.player.pos, b.p.root.position))[0],
    update(dt) {
      for (const a of list) if (!a.done) a.p.face(ctx.player.pos, dt, 2); if (over) return; const a = this.near(); if (!a) return next(); const d = flat(ctx.player.pos, a.p.root.position);
      if (!act && d < 1.5) {
        act = a; ctx.objective(`${a.name}: قيّده أولاً، ثم فتّشه.`); ctx.options([
          { t: 'أثبّته، وأقيّد يديه خلف ظهره، ثم أفتّشه.', fn: () => { S.good('قيّد قبل التفتيش: ' + a.name); lock(a); const i = list.indexOf(a); ctx.objective(`${a.name}: وُجد معه ${FOUND[i % 4]}. وُضعت في كيس الأدلة.`); } },
          { t: 'أفتّشه أولاً وأقيّده لاحقاً.', fn: () => { S.bad('safety', 25, 'فتّش شخصاً غير مقيّد'); lock(a); } },
          { t: 'أتركه راكعاً وأكمل.', fn: () => { S.bad('safety', 35, 'ترك شخصاً دون تقييد'); lock(a); } }]);
      } else if (act && flat(ctx.player.pos, act.p.root.position) > 2.4) { act = null; ctx.options([]); }
    },
  };
}
// التفتيش: نقاط يقترب منها المتدرب، وفي بعضها مضبوطات
function searches(ctx, spots, done) {
  const S = ctx.score; let act = null, found = 0, over = false;
  return {
    spots, get left() { return spots.filter(s => !s.done).length; }, get active() { return act; }, get found() { return found; }, near: () => spots.filter(s => !s.done).sort((a, b) => flat(ctx.player.pos, a.at()) - flat(ctx.player.pos, b.at()))[0],
    update() {
      if (over) return; const s = this.near(); if (!s) { over = true; ctx.later(1.8, done); return; } const d = flat(ctx.player.pos, s.at());
      if (!act && d < (s.r || 1.25)) {
        act = s; ctx.objective(`${s.n}: هل تفتحها وتفحصها؟`); const end = () => { s.done = true; act = null; ctx.options([]); };
        ctx.options([{ t: 'أصوّر الموضع، ثم أفتحه وأفحصه.', fn: () => { S.good('فتّش: ' + s.n); end(); ctx.audio.reload(); if (s.loot) { found++; s.show(); ctx.objective(`${s.n}: وُجدت طرود مخبأة! صُوّرت وحُرّزت.`); } else ctx.objective(`${s.n}: لا شيء مخالف.`); } },
        { t: 'أتجاوزه لتوفير الوقت.', fn: () => { S.bad('proc', 20, 'تجاوز نقطة تفتيش: ' + s.n); end(); } }]);
      } else if (act && d > 2.6) { act = null; ctx.options([]); }
    },
  };
}
// حركة زميل على السلم: يصعد مواجهاً بدن السفينة
const climber = (p, w, y, t) => { const L = w.ladder; p.walk = 0; p.root.position.set(L.x + .42, y, L.z); p.root.rotation.y = -P2; const k = Math.floor(t / .42) % 2 ? 'climbB' : 'climbA'; if (p.pose !== k) { p.setPose(k, 9); w.rope.kick(y + 1, 1); } };

// ===== مداهمة سفينة كاملة =====
const raid = {
  id: 'sea-raid', name: 'مداهمة سفينة: عملية كاملة', desc: 'قُد الزورق، واعتلِ بسلم الحبال، واقتحم، واقبض، وفتّش، ثم انزل', start: [20, 62, .25], aboard: true, helm: true,
  prep(w) { w.setMode('ship'); w.moor(20, 62, .25); w.rope.set(0); },
  start_(ctx) {
    const S = ctx.score, w = ctx.world, r = w.rhib, P = ctx.player, OF = 10; let phase = 'brief', t = 0, from = null, checked = false, sub = null, live = false, held = null, bump = -9, up = 0, way = [], wayT = 0, cuff = null, seek = null, called = false;
    const mate = ctx.person(OFFICER, 0, 0, 0), pilot = ctx.person({ ...OFFICER, beard: .1 }, 0, 0, 0); mate.hold('gun'); mate.setPose('ready', 99);
    ctx.objective('سفينة مشبوهة أمامك وعليها مسلحون ورهينة. راجع الجاهزية ثم اقترب.');
    ctx.options([
      { t: 'سترات النجاة، والأسلحة مؤمّنة، واللاسلكي يعمل. ترتيب الصعود: أنا ثم زميلي.', fn: () => { ctx.audio.radio(); S.good('راجع الجاهزية وترتيب الصعود'); phase = 'go'; } },
      { t: 'ننطلق فوراً بلا مراجعة.', fn: () => { S.bad('safety', 25, 'انطلق دون مراجعة الجاهزية'); phase = 'go'; } }]);
    // الاقتحام نفسه من سيناريو السطح، بزمن مستقل، وعند نهايته تبدأ مرحلة القبض
    const makeSub = () => {
      const t0 = { v: 0 }, score = new Proxy(S, { get: (o, k) => k === 't' ? o.t - t0.v : typeof o[k] === 'function' ? o[k].bind(o) : o[k], set: (o, k, v) => { o[k] = v; return true; } }), c = Object.create(ctx, Object.getOwnPropertyDescriptors({ score, options: o => { if (live) ctx.options(o); else held = { ...held, o }; }, objective: s => { if (live) ctx.objective(s); else held = { ...held, s }; }, finish: () => { if (S.critical) return finish(); toDoor(); } }));
      sub = assault.start_(c); sub.go = () => { t0.v = S.t; live = true; if (held?.s) ctx.objective(held.s); ctx.options(held?.o || []); }; boss.root.position.y = DECK; boss.setPose('ready', 99);
    };
    const boss = ctx.person({ top: 0x22252a, pants: 0x33373b, beard: .9, jacket: true }, 2.7, 13, Math.PI);
    const finish = () => { phase = 'end'; ctx.options([]); ctx.finish(); };
    const loot = [0, 1, 2].sort(() => Math.random() - .5).slice(0, 2), bag = [0, 1, 2].map(() => { const g = pack(); g.visible = false; ctx.add(g); return g; }); bag[0].position.set(.45, DECK, 6.85); bag[1].position.set(2.95, DECK + 1.12, -6.15); bag[2].position.set(-2.3, DECK + .02, 14.2);
    const dock = () => { phase = 'dock'; t = 0; from = [r.x, r.z, Math.atan2(Math.sin(r.yaw), Math.cos(r.yaw))]; r.hold = true; r.speed = 0; r.lever = 0; ctx.helm(false); ctx.options([]); ctx.objective('أحسنت. زميلك يستلم الدفة، والآخر يجهّز سلم الحبال.'); makeSub(); };
    const pre = () => { phase = 'pre'; ctx.objective('سلم الحبال جاهز. افحصه ثم اصعد.'); ctx.options([{ t: 'أشدّ السلم وأتأكد من ثباته قبل الصعود.', fn: () => { checked = true; S.good('فحص سلم الحبال قبل الصعود'); w.rope.kick(1.6, 5); ctx.objective('السلم ثابت. اصعد الآن.'); } }]); };
    function toDoor() { phase = 'door'; ctx.options([]); ctx.objective('السطح آمن. بقي شخص داخل البناء العلوي. اقترب من الباب المفتوح.'); ctx.later(.5, () => ctx.say(mate, 'السطح آمن. أنا وراك.')); }
    const atDoor = () => { phase = 'call'; ctx.objective('قائد المجموعة خلف الطاولة.'); ctx.options([
      { t: 'خفر السواحل! المكان محاصر. اخرج ويداك فوق رأسك!', fn: () => { S.good('أمر بالاستسلام من خارج الغرفة'); out(); } },
      { t: 'أندفع إلى الداخل وحدي.', fn: () => { S.bad('safety', 35, 'اندفع منفرداً إلى غرفة مغلقة'); out(); } }]); };
    const out = () => { phase = 'out'; ctx.options([]); ctx.objective('أبقِ مسافة وراقب يديه وهو يخرج.'); ctx.later(.8, () => { boss.hold(null); boss.setPose('handsUp', 5); boss.lookAt = P.head; ctx.say(boss, 'خلاص! أنا طالع، لا تطلقون!'); way = [[-2.13, 12.5], [-2.13, 9.2], [-2.6, 8.2]].map(pt); boss.out = true; }); };
    const toCuff = () => { phase = 'cuff'; cuff = arrests(ctx, [{ p: boss, name: 'القائد' }, ...sub.debug.foes.filter(f => f.st === 'yield' || f.st === 'kneel').map((f, i) => ({ p: f.p, name: 'المسلح ' + ['الأول', 'الثاني', 'الثالث'][i] }))], toSearch); ctx.objective('توجه إلى كل مستسلم وقيّده.'); };
    const toSearch = () => { phase = 'search'; seek = searches(ctx, [['باب الحاوية', [.3, 7.4]], ['الصندوق الخشبي', [2.95, -5.1]], ['خزائن الغرفة', [-2.3, 13.7]]].map(([n, at], i) => ({ n, at: () => pt(at), loot: loot.includes(i), show: () => { bag[i].visible = true; } })), toRadio); ctx.objective('فتّش ثلاث نقاط على السفينة.'); };
    const toRadio = () => { phase = 'radio'; const n = cuff.list.length; ctx.objective(`المقبوض عليهم: ${n}. مواضع المضبوطات: ${seek.found}.`); ctx.options([
      { t: 'أبلغ العمليات بالحصيلة والموقع، وأطلب فريق الاستلام والإسعاف.', fn: () => { ctx.audio.radio(); S.good('أبلغ العمليات بالحصيلة'); down(); } },
      { t: 'أغادر دون بلاغ.', fn: () => { S.bad('proc', 30, 'غادر دون إبلاغ العمليات'); down(); } }]); };
    const down = () => { phase = 'down'; ctx.options([]); ctx.objective('وصل فريق الاستلام. انزل بسلم الحبال إلى الزورق.'); };
    const LAD = Array.from({ length: 24 }, (_, i) => new THREE.Vector3(w.ladder.x + .24, .75 + i * .135, w.ladder.z)), LADD = [...LAD].reverse(), OUT = new THREE.Vector3(1, 0, 0);
    const follow = dt => {
      const o = mate.root.position; if (up < 1) return; if (up === 1) { up = 2; mate.setPose('ready', 6); mate.hold('gun'); mate.scan = true; } if (phase === 'end') { mate.walk = 0; return; } if (phase === 'clear') { mate.walk = 0; const k = ctx.aiming(mate) ? 'cower' : 'ready'; if (mate.pose !== k) mate.setPose(k, 10); return; } if (mate.pose === 'cower') mate.setPose('ready', 5);
      const d = flat(o, P.pos); wayT -= dt; if (d > 3 && P.head.y > DECK && wayT <= 0) { wayT = .6; mate.way = route({ x: o.x, z: o.z }, { x: P.pos.x, z: P.pos.z }); } if (mate.way?.length && d > 2) { if (goto(mate, mate.way[0].x, mate.way[0].z, dt, 2.1)) mate.way.shift(); } else { mate.way = null; mate.walk = mate.v = 0; }
    };
    return {
      guide() {
        const of = OF, d = Math.hypot(r.x - 6.72, r.z - 3.9), c = boss.root.position; if (phase === 'end' || phase === 'home') return null;
        if (phase === 'brief') return { n: 1, of, icon: 'check', title: 'راجع الجاهزية مع الفريق', hint: PICK, look: { x: 0, z: 0 } };
        if (phase === 'go') { const fast = d < 26 && r.speed > 3.5, via = r.z > 22 ? [{ x: 8.4, z: 20 }] : []; return { n: 2, of, kind: 'boat', to: { x: 6.72, z: 3.9 }, via, r: 3, icon: 'boat', color: fast ? 'warn' : 'go', title: fast ? 'خفف السرعة وحاذِ السفينة' : 'قُد الزورق إلى سلم الاعتلاء', hint: HELM, label: 'سلم الاعتلاء', zones: [{ x: 0, z: 0, hx: 5.4, hz: 22.4, color: 'danger' }] }; }
        if (phase === 'dock' || phase === 'hook') return { n: 3, of, icon: 'eye', title: 'الفريق يثبّت سلم الحبال', look: w.ladder };
        if (phase === 'pre' || phase === 'climb') return { n: 4, of, kind: 'line', line: LAD, normal: OUT, icon: 'climb', color: 'safe', look: w.ladder, title: 'اصعد سلم الحبال', text: ctx.climbing ? 'انظر إلى الأعلى' : 'يد بعد يد', hint: UPH, label: 'اصعد من هنا' };
        if (phase === 'clear') { const g = sub.guide(); return g && { ...g, n: 5, of }; }
        if (phase === 'door') return { n: 6, of, icon: 'walk', color: 'warn', title: 'اقترب من الباب المفتوح', text: 'قف خارجه ولا تدخل', to: { x: -2.13, z: 8.6 }, r: .6, label: 'قف هنا' };
        if (phase === 'call' || phase === 'out') return { n: 6, of, icon: 'talk', color: 'warn', title: 'أصدر أمر الاستسلام', text: 'من خارج الغرفة', hint: PICK, look: c };
        if (phase === 'cuff') { const a = cuff.near(); return a ? (cuff.active ? { n: 7, of, icon: 'shield', title: 'قيّده ثم فتّشه', hint: PICK, look: a.p.root.position } : { n: 7, of, icon: 'walk', title: 'توجه إلى المستسلم وقيّده', text: `بقي ${cuff.left}`, to: a.p.root.position, r: 1.2, label: a.name }) : { n: 7, of, icon: 'check', color: 'safe', title: 'اكتمل القبض' }; }
        if (phase === 'search') { const s = seek.near(); return s ? (seek.active ? { n: 8, of, icon: 'search', title: 'افحص الموضع', hint: PICK, look: s.at() } : { n: 8, of, icon: 'search', title: 'توجه إلى موضع التفتيش', text: `بقي ${seek.left} من 3`, to: s.at(), r: .9, label: s.n }) : { n: 8, of, icon: 'check', color: 'safe', title: 'اكتمل التفتيش' }; }
        if (phase === 'radio') return { n: 9, of, icon: 'radio', title: 'أبلغ العمليات بالحصيلة', hint: PICK };
        return ctx.climbing ? { n: 10, of, kind: 'line', line: LADD, normal: OUT, icon: 'climb', color: 'safe', look: w.ladder, title: 'انزل ببطء حتى الزورق' } : { n: 10, of, icon: 'climb', color: 'safe', title: 'انزل بسلم الحبال إلى الزورق', hint: DOWNH, to: { x: w.ladder.top[0], z: w.ladder.top[1] }, r: .7, label: 'سلم الحبال' };
      },
      debug: { get phase() { return phase; }, get sub() { return sub; }, get cuff() { return cuff; }, get seek() { return seek; }, boss, mate, pilot },
      climb(e) {
        if (e === 'armed') S.bad('safety', 15, 'حاول التسلق والسلاح في يده'); if (e === 'three') S.good('حافظ على ثلاث نقاط تلامس'); if (e === 'slip') { ctx.audio.bad(); S.bad('safety', 25, 'أفلت اليدين أثناء التسلق'); if (phase === 'climb') phase = 'pre'; }
        if (e === 'start' && phase === 'pre') { phase = 'climb'; if (!checked) S.bad('safety', 10, 'صعد دون فحص السلم'); ctx.options([]); ctx.objective('يد بعد يد. انظر إلى الأعلى.'); }
        if (e === 'top' && phase === 'climb') { S.good('اعتلى السفينة بسلم الحبال'); phase = 'clear'; up = .001; sub.go(); ctx.later(.4, () => ctx.say(mate, 'أنا وراك. تقدّم وأنا أغطيك.')); }
        if (e === 'down' && phase === 'down') { S.good('نزل إلى الزورق بأمان'); phase = 'home'; ctx.objective('اكتملت المهمة. عمل ممتاز.'); ctx.later(2.2, finish); }
      },
      update(dt) {
        t += dt; if (phase === 'end') { if (sub && live) sub.update(dt); return; }
        // الفريق في الزورق
        const helmNow = phase === 'brief' || phase === 'go' || phase === 'dock'; if (up === 0) seat(w, mate, r, helmNow ? -.62 : -.7, helmNow ? 1.2 : -1.55, helmNow ? Math.PI : -P2); if (helmNow) seat(w, pilot, r, .62, 1.6, Math.PI); else { if (pilot.pose !== 'helm') pilot.setPose('helm', 5); seat(w, pilot, r, 0, .05, Math.PI); }
        if (phase === 'go') {
          const d = Math.hypot(r.x - 6.72, r.z - 3.9); ctx.status(`المسافة ${Math.round(d)} م، ${bearing(r, 6.72, 3.9)}   |   السرعة ${Math.round(Math.abs(r.speed) * 1.94)} عقدة`); if (d < 14 && Math.abs(r.speed) > 6) S.bad('safety', 20, 'اقترب من السفينة بسرعة خطرة');
          if (Math.abs(r.x) < 6.35 && Math.abs(r.z) < 24) { const hard = Math.abs(r.speed) > 3.5; if (Math.abs(r.x) > 4.2 || Math.abs(r.z) < 20) r.x = Math.sign(r.x || 1) * 6.4; else r.z = Math.sign(r.z) * 24.1; r.speed *= .4; if (hard && S.t > bump + 3) { bump = S.t; ctx.hurt(); S.bad('safety', 20, 'صدم بدن السفينة', true); } }
          if (Math.abs(r.x - 6.72) < 3.2 && Math.abs(r.z - 3.9) < 6 && Math.abs(r.speed) < 2.8) { ctx.status(''); S.good('حاذى السفينة بسرعة آمنة'); dock(); }
          if (S.t > 240) { S.bad('proc', 40, 'لم يصل إلى السفينة في الوقت المتاح'); return finish(); }
        }
        if (phase === 'dock') { const k = Math.min(1, t / 2.6), e = k * k * (3 - 2 * k); r.x = from[0] + (6.72 - from[0]) * e; r.z = from[1] + (3.9 - from[1]) * e; r.yaw = from[2] * (1 - e); if (k === 1) { phase = 'hook'; t = 0; ctx.blink(); ctx.shift(...w.toWorld(r, -.74, -.42)); mate.hold(null); mate.setPose('handsUp', 5); w.rope.drop(); ctx.audio.reload(); } }
        if (phase === 'hook') { if (t > .3) w.rope.kick(3.5, .3); if (w.rope.ready) { mate.setPose('idle', 5); pre(); ctx.say(mate, 'سلم الحبال مثبّت. اصعد، وأنا وراك.'); } }
        if (up > 0 && up < 1) { up = Math.min(1, up + dt / 4.5); climber(mate, w, .55 + (DECK - .55) * up, S.t); if (up === 1) mate.root.position.set(4.35, DECK, 4.6); } follow(dt);
        if (live) sub.update(dt); boss.stress = true; if (!boss.out) boss.root.position.y = DECK;
        if (phase === 'door' && Math.hypot(P.pos.x + 2.13, P.pos.z - 8.7) < 1.3) atDoor();
        if (phase === 'out' && boss.out) { if (way.length) { if (goto(boss, way[0].x, way[0].z, dt, 1.15)) way.shift(); if (!way.length) { boss.walk = 0; boss.setPose('kneel', 4); ctx.later(1, toCuff); } } }
        if (phase === 'cuff') cuff.update(dt); if (phase === 'search') seek.update(dt);
        if (S.t > 1200) { S.bad('proc', 40, 'لم تكتمل المهمة في الوقت المتاح'); finish(); }
      },
      fire(h) {
        if (phase === 'end') return; if (h.person === mate || h.person === pilot) { S.fail('أصاب أحد أفراد فريقه'); return ctx.later(1.5, finish); }
        if (h.person === boss && !(phase === 'clear' && boss.held)) { boss.setPose('fall'); S.fail('أطلق على شخص مستسلم'); return ctx.later(1.5, finish); }
        if (phase === 'clear') return h.person === boss ? null : sub.fire(h); if (h.person) { S.fail('استخدام القوة بعد انتهاء التهديد'); h.person.setPose('fall'); return ctx.later(1.5, finish); } if (h.weapon === 'pistol') S.bad('safety', 15, 'إطلاق دون هدف أو تهديد', true);
      },
    };
  },
};

// ===== القبض على مهربين في زورق =====
const arrest = {
  id: 'sea-arrest', name: 'القبض على مهربين في زورق', desc: 'طارد الزورق وأوقفه، ثم اعبر إليه واقبض وفتّش', start: [0, 0, 0], aboard: true, helm: true,
  prep(w) { w.setMode('open'); w.moor(0, 0, 0); },
  start_(ctx) {
    const S = ctx.score, w = ctx.world, r = w.rhib, P = ctx.player, v = ctx.setVariant(pick(ctx, ['comply', 'gun'])), OF = 8, b = w.makeBoat({ color: 0x3b4146, stripe: 0x15181a }, -10, -52, .35); b.open = true;
    let phase = 'hail', t = 0, want = 7.5, hold = 0, from = null, side = 1, bump = -9, cuff = null, seek = null, t0 = 0, warned = false, shot = false;
    const pilot = ctx.person(OFFICER, 0, 0, 0), sk = ctx.person({ top: 0x4a5058, pants: 0x2d3136, beard: .85, jacket: true }, 0, 0, 0), mate = ctx.person({ top: 0x6d5a44, pants: 0x34383c, beard: .3, hair: 0x2a1c12 }, 0, 0, 0); sk.setPose('helm', 99); b.speed = want;
    const at = [[0, 1.02], [-.35, 1.55]], pos = [[0, 1.02], [-.35, 1.55]];   // مواضع المهربين على زورقهم
    const cover = box(1.5, .5, .8, 0x4b5a48); cover.position.set(0, .66, -1.62); b.group.add(cover); const bag = [pack(9), pack(6), pack(3)]; bag[0].position.set(0, .92, -1.62); bag[1].position.set(.45, .43, 2.75); bag[2].position.set(0, 1.28, .2); for (const g of bag) { g.visible = false; b.group.add(g); }
    ctx.objective('زورق مهربين يهرب أمامك. أطلق الإنذار وابدأ المطاردة.');
    ctx.options([
      { t: 'صافرة وأضواء ونداء: خفر السواحل، أوقف المحرك فوراً! وإبلاغ العمليات.', fn: () => { ctx.audio.siren(); ctx.audio.radio(); S.good('أنذر وعرّف بنفسه وأبلغ العمليات'); warned = true; phase = 'chase'; ctx.objective('ابقَ خلفه على مسافة آمنة حتى يتوقف.'); } },
      { t: 'أصدمه لإيقافه.', fn: () => { S.bad('force', 45, 'اختار الصدم مع خطر على الأرواح'); warned = true; phase = 'chase'; } }]);
    const finish = () => { phase = 'end'; ctx.options([]); ctx.helm(false); ctx.finish(); };
    const stopIt = () => { phase = 'close'; want = 0; ctx.objective('توقف الزورق. حاذِه ببطء.'); ctx.later(.8, () => ctx.say(sk, 'وقفنا! وقفنا! لا تطلقون!')); };
    const dock = () => { phase = 'dock'; t = 0; b.speed = 0; side = Math.sign(w.toLocal(b, r.x, r.z)[0] || 1); from = [r.x, r.z, r.yaw]; r.hold = true; r.speed = 0; r.lever = 0; ctx.helm(false); S.good('حاذى الزورق بسرعة آمنة'); };
    const order = () => { phase = 'order'; sk.lookAt = mate.lookAt = P.head; ctx.objective('أنت بمحاذاتهم. سيطر عليهم قبل العبور.'); ctx.options([
      { t: 'أيديكم فوق! واحد في المقدمة وواحد في المؤخرة، واركعوا ببطء!', fn: () => { S.good('سيطر عليهم وفرّقهم قبل العبور'); react(); } },
      { t: 'أقفز إليهم الآن.', fn: () => { S.bad('safety', 40, 'عبر قبل السيطرة على الزورق'); react(); } }]); };
    const react = () => { ctx.options([]); sk.setPose('handsUp', 5); if (v === 'gun') { ctx.later(1.1, () => { mate.hold('gun'); mate.setPose('aim', 7); mate.aimAt = P.head; phase = 'threat'; t0 = S.t; ctx.objective('معه سلاح! تصرّف.'); ctx.say(mate, 'ما راح تاخذوننا!', 'angry'); }); } else { mate.setPose('handsUp', 5); ctx.later(1.2, kneel); } };
    const kneel = () => { phase = 'kneel'; t = 0; ctx.objective('ينفذون الأمر. راقب أيديهم.'); at[0] = [0, -.72]; at[1] = [-.3, 3.0]; ctx.later(3.4, () => { phase = 'cross'; for (const p of [sk, mate]) if (p.pose !== 'fall') p.setPose('kneel', 4); ctx.objective('ثبّت الزورقين ثم اعبر.'); ctx.options([
      { t: 'زميلي يثبّت الزورقين بالحبال ويغطيني، ثم أعبر.', fn: () => { S.good('ثبّت الزورقين قبل العبور'); cross(); } },
      { t: 'أقفز والزورقان يتحركان.', fn: () => { S.bad('safety', 25, 'عبر دون تثبيت الزورقين'); cross(); } }]); }); };
    const cross = () => { ctx.options([]); ctx.hold(); ctx.setAboard(false); ctx.blink(); ctx.shift(...w.toWorld(b, side * .75, 1.2)); ctx.audio.step(); phase = 'cuff'; ctx.objective('قيّد كل واحد منهم ثم فتّشه.'); ctx.nav.reset(); cuff = arrests(ctx, [{ p: sk, name: 'قائد الزورق' }, { p: mate, name: 'مرافقه' }].filter(a => a.p.pose !== 'fall'), toSearch); };
    const toSearch = () => { phase = 'search'; const loc = (x, z) => () => pt(w.toWorld(b, x, z)); seek = searches(ctx, [{ n: 'الصندوق المغطى', at: loc(.55, -1), r: 1, loot: true, show: () => { bag[0].visible = true; } }, { n: 'تحت المقعد الخلفي', at: loc(.8, 2.7), r: 1, loot: v === 'gun', show: () => { bag[1].visible = true; } }, { n: 'خزانة المقود', at: loc(.5, .95), r: .8, loot: v !== 'gun', show: () => { bag[2].visible = true; } }], toRadio); ctx.objective('فتّش ثلاثة مواضع في الزورق.'); };
    const toRadio = () => { phase = 'radio'; ctx.objective(`مواضع المضبوطات: ${seek.found}. ماذا تفعل بعد ذلك؟`); ctx.options([
      { t: 'أوثّق المضبوطات بالصور، وأنقل المقبوض عليهم بسترات نجاة، وأقطر الزورق.', fn: () => { ctx.audio.radio(); S.good('وثّق المضبوطات ونقل المقبوض عليهم بأمان'); done(); } },
      { t: 'أرمي المضبوطات في البحر وأغادر.', fn: () => { S.bad('proc', 50, 'أتلف الأدلة'); done(); } }]); };
    const done = () => { ctx.options([]); phase = 'back'; ctx.blink(); ctx.shift(...w.toWorld(r, 0, .75)); ctx.setAboard(true); ctx.objective('اكتملت المهمة. الزورق جاهز للقطر.'); ctx.later(2.4, finish); };
    return {
      guide() {
        const of = OF, d = flat(r, b), [lx, lz] = w.toLocal(b, r.x, r.z), s = Math.sign(lx || 1); if (phase === 'end' || phase === 'back') return null;
        const zones = [{ x: b.x, z: b.z, r: 13, color: 'warn', label: 'خفف السرعة' }], go = { of, kind: 'boat', zones, r: 4 };
        if (phase === 'hail') return { ...go, to: pt(w.toWorld(b, 0, 20)), n: 1, icon: 'radio', title: 'أطلق الإنذار وابدأ المطاردة', hint: PICK, label: 'زورق المهربين' };
        if (phase === 'chase') return { ...go, to: pt(w.toWorld(b, 0, 20)), n: 2, icon: 'boat', color: 'warn', title: 'تابعه من مسافة آمنة', text: 'ابقَ خلفه أقل من 40 م', hint: HELM, label: 'خلف الزورق' };
        if (phase === 'close') { const via = lz < 6 && d > 14 ? [pt(w.toWorld(b, s * 13, 13))] : []; return { ...go, to: pt(w.toWorld(b, s * 3.4, 1.5)), via, r: 2.5, n: 3, icon: 'boat', color: Math.abs(r.speed) > 4 && d < 20 ? 'warn' : 'safe', title: Math.abs(r.speed) > 4 && d < 20 ? 'خفف السرعة الآن' : 'حاذِه ببطء ثم أوقف زورقك', hint: HELM, label: 'نقطة المحاذاة' }; }
        if (phase === 'threat') return { n: 4, of, icon: 'danger', color: 'danger', title: 'تهديد أمامك! تصرّف', look: mate.root.position };
        if (phase === 'dock' || phase === 'order' || phase === 'kneel') return { n: 4, of, icon: 'talk', title: 'سيطر عليهم بأمر واضح', hint: PICK, look: sk.root.position };
        if (phase === 'cross') return { n: 5, of, icon: 'shield', title: 'ثبّت الزورقين ثم اعبر', hint: PICK, look: b };
        if (phase === 'cuff') { const a = cuff.near(); return a ? (cuff.active ? { n: 6, of, icon: 'shield', title: 'قيّده ثم فتّشه', hint: PICK, look: a.p.root.position } : { n: 6, of, icon: 'walk', title: 'توجه إلى المستسلم وقيّده', text: `بقي ${cuff.left}`, look: a.p.root.position }) : { n: 6, of, icon: 'check', color: 'safe', title: 'اكتمل القبض' }; }
        if (phase === 'search') { const q = seek.near(); return q ? (seek.active ? { n: 7, of, icon: 'search', title: 'افحص الموضع', hint: PICK, look: q.at() } : { n: 7, of, icon: 'search', title: 'توجه إلى موضع التفتيش', text: `بقي ${seek.left} من 3`, to: q.at(), r: .5, label: q.n }) : { n: 7, of, icon: 'check', color: 'safe', title: 'اكتمل التفتيش' }; }
        return { n: 8, of, icon: 'radio', title: 'وثّق وأنهِ العملية', hint: PICK };
      },
      debug: { b, sk, mate, get phase() { return phase; }, get cuff() { return cuff; }, get seek() { return seek; } },
      update(dt) {
        t += dt; b.speed += (want - b.speed) * Math.min(1, dt * .8); b.steer = phase === 'chase' ? Math.sin(S.t * .5) * .4 : 0; const d = flat(r, b), [lx, lz] = w.toLocal(b, r.x, r.z);
        [sk, mate].forEach((p, i) => { const q = pos[i], g = at[i], dx = g[0] - q[0], dz = g[1] - q[1], l = Math.hypot(dx, dz), side1 = Math.abs(dz) > .3 ? (i ? -.86 : -.7) : g[0]; if (l > .04) { const s = Math.min(l, dt * .95), k = s / l; q[0] += (side1 - q[0]) * Math.min(1, dt * 3); q[1] += dz * k; if (Math.abs(dz) < .3) q[0] += (g[0] - q[0]) * Math.min(1, dt * 4); p.walk = Math.abs(dz) > .05 ? .9 : 0; } else p.walk = 0; const [x, z] = w.toWorld(b, q[0], q[1]); p.root.position.set(x, b.y + b.deck, z); if (phase === 'hail' || phase === 'chase' || phase === 'close') p.root.rotation.y = b.yaw + Math.PI; else if (p.pose !== 'cuffed' && p.pose !== 'fall') p.face(P.pos, dt, 4); });
        const helmNow = phase === 'hail' || phase === 'chase' || phase === 'close'; if (helmNow) seat(w, pilot, r, .62, 1.3, Math.PI); else { if (pilot.pose !== 'helm' && ctx.aboard === false) pilot.setPose('helm', 5); seat(w, pilot, r, ctx.aboard ? .62 : 0, ctx.aboard ? 1.3 : .05, Math.PI); }
        if (helmNow) {
          ctx.status(`المسافة ${Math.round(d)} م، ${bearing(r, b.x, b.z)}   |   السرعة ${Math.round(Math.abs(r.speed) * 1.94)} عقدة`); const rel = Math.hypot(-Math.sin(r.yaw) * r.speed + Math.sin(b.yaw) * b.speed, -Math.cos(r.yaw) * r.speed + Math.cos(b.yaw) * b.speed);
          if (d < 12 && rel > 6) S.bad('safety', 25, 'اقترب بسرعة خطرة'); if (phase === 'chase') { hold = d < 40 ? hold + dt : Math.max(0, hold - dt * .5); if (hold > 9 || S.t > 110) stopIt(); }
          if (Math.abs(lx) < 2.5 && Math.abs(lz) < 7.2) { if (rel > 5.5) { ctx.hurt(); S.fail('اصطدام بالزورق'); r.speed = 0; ctx.helm(false); phase = 'crash'; ctx.options([]); return ctx.later(1.5, finish); } if (S.t > bump) { bump = S.t + 2; S.bad('safety', 10, 'احتكاك بالزورق', true); } r.speed *= -.3; const q = w.toWorld(b, Math.sign(lx || 1) * 2.6, lz); r.x = q[0]; r.z = q[1]; }
          if (phase === 'close' && d < 9 && Math.abs(r.speed) < 2 && b.speed < .8) { ctx.status(''); dock(); }
          if (S.t > 280) { S.bad('proc', 40, 'لم يوقف الزورق في الوقت المتاح'); return finish(); }
        }
        if (phase === 'dock') { const k = Math.min(1, t / 2.4), e = k * k * (3 - 2 * k), [x, z] = w.toWorld(b, side * 2.72, .3); let dy = b.yaw - from[2]; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (Math.abs(dy) > P2) dy -= Math.sign(dy) * Math.PI; r.x = from[0] + (x - from[0]) * e; r.z = from[1] + (z - from[1]) * e; r.yaw = from[2] + dy * e; if (k === 1) order(); }
        if (phase === 'threat' && S.t - t0 > 3.4 && !shot) { shot = true; mate.shoot(); ctx.audio.shot(mate.root.position); ctx.hurt(); S.fail('أصيب رجل الأمن قبل أن يتصرف'); ctx.later(1.6, finish); }
        if (phase === 'cuff') cuff.update(dt); if (phase === 'search') seek.update(dt); if (ctx.weapon() === 'pistol' && phase === 'chase') S.bad('force', 25, 'أشهر السلاح أثناء المطاردة دون تهديد'); if (S.t > 700) { S.bad('proc', 40, 'لم تكتمل المهمة في الوقت المتاح'); finish(); }
      },
      fire(h) {
        if (phase === 'end' || phase === 'back') return; if (phase === 'threat' && h.person === mate) {
          S.reaction = S.t - t0; mate.aimAt = null; mate.hit(new THREE.Vector3().subVectors(h.point, P.head).normalize(), h.weapon === 'taser' ? .3 : 1); mate.hold(null); S.good('أوقف التهديد المسلح'); if (h.weapon === 'taser') S.bad('safety', 15, 'استخدم الصاعق أمام سلاح ناري', true); mate.setPose('hurtArm', 9); phase = 'hit'; ctx.objective('سقط سلاحه. أبقِ السيطرة عليهم.'); ctx.later(1.6, kneel); return; }
        if (h.person) { S.fail(h.person === pilot ? 'أصاب أحد أفراد فريقه' : 'أطلق على شخص غير مهدِّد'); h.person.setPose('fall'); ctx.helm(false); phase = 'crash'; ctx.options([]); return ctx.later(1.5, finish); }
        if (h.weapon === 'pistol') S.bad(phase === 'threat' ? 'safety' : 'force', phase === 'threat' ? 4 : 30, phase === 'threat' ? 'طلقة لم تصب هدفاً' : 'إطلاق دون تهديد', phase === 'threat');
      },
    };
  },
};
export const OPS = [raid, arrest];
