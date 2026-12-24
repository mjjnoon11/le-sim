// السيناريوهات البحرية
import * as THREE from 'three';
import { DECK, RDECK, seaSign } from './sea.js';
import { PICK, DRAW } from './scenarios.js';

export const pick = (ctx, list) => ctx.variant ?? list[Math.floor(Math.random() * list.length)];
export const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const LAMP = 0xf0631c, HELM = ['القيادة بالعصا اليسرى', 'القيادة بـ W A S D'], xz = o => ({ x: o.x, z: o.z }), pt = ([x, z]) => ({ x, z });
export const seat = (w, p, o, lx, lz, ry, dy = 0) => { const [x, z] = w.toWorld(o, lx, lz); p.root.position.set(x, o.y + (o.deck ?? RDECK) + dy, z); p.root.rotation.y = o.yaw + ry; };
// حركة بتسارع وتباطؤ طبيعيين حتى نقطة الوصول
export const goto = (p, x, z, dt, sp = 1.2, look = null) => { const o = p.root.position, dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz), want = d < .07 ? 0 : Math.min(sp, .35 + d * 2.6), v = p.v = (p.v || 0) + Math.max(-9 * dt, Math.min(4.5 * dt, want - (p.v || 0))); if (d < .07) { p.walk = p.v = 0; return true; } p.walk = v; const s = Math.min(d, v * dt); o.x += dx / d * s; o.z += dz / d * s; p.face(look || { x, z }, dt, look ? 6 : 7); return false; };
const marker = () => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xffc23d, transparent: true, opacity: .85, fog: false }); const c = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.1, 4), m); c.rotation.x = Math.PI; g.add(c); g.userData.m = m; return g; };
export const bearing = (r, x, z) => { const d = Math.round(-wrap(Math.atan2(-(x - r.x), -(z - r.z)) - r.yaw) * 180 / Math.PI), a = Math.abs(d); return a < 8 ? 'أمامك' : a > 150 ? 'خلفك' : `${a}° ${d > 0 ? 'يمين' : 'يسار'}`; };

// ===== 1) اعتراض زورق =====
const intercept = {
  id: 'sea-intercept', name: 'اعتراض زورق مشبوه', desc: 'قُد زورق الدورية، نادِ الزورق، واقترب من الربع الخلفي بسرعة آمنة', start: [0, 0, 0], aboard: true, helm: true,
  prep(w) { w.setMode('open'); w.moor(0, 0, 0); },
  start_(ctx) {
    const S = ctx.score, w = ctx.world, r = w.rhib, v = ctx.setVariant(pick(ctx, ['fishing', 'flee', 'distress']));
    const b = w.makeBoat(v === 'flee' ? { color: 0x3b4146, stripe: 0x15181a } : {}, -34, -105, -1.2), sk = ctx.person({ top: 0x5f7480, pants: 0x3a3f46, beard: .8 }, 0, 0, 0), mate = ctx.person({ top: 0x86735a, pants: 0x2e3338, beard: .3, hair: 0x2a1c12 }, 0, 0, 0);
    let phase = 'hail', want = v === 'distress' ? 0 : 5, fleeT = 0, bump = 0, hailed = false; b.speed = want; const mk = marker(); ctx.add(mk);
    if (v === 'flee') { const drums = new THREE.Group(); for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(.29, .29, .86, 16), new THREE.MeshLambertMaterial({ color: 0x2456a8 })); d.position.set(i % 2 ? .4 : -.4, .86, -1.4 - (i >> 1) * .7); drums.add(d); } b.group.add(drums); }
    sk.setPose(v === 'distress' ? 'wave' : 'idle'); ctx.objective('زورق مجهول أمامك. ناده أولاً ثم اقترب من ربعه الخلفي وخفف السرعة قبل ١٥ متراً.');
    const stopIt = t => { want = 0; phase = 'close'; ctx.later(1, () => { ctx.say(sk, t); }); ctx.objective('اقترب من الجانب ببطء حتى ٨ أمتار، ثم أوقف زورقك.'); };
    const answer = () => {
      if (v === 'fishing') ctx.later(1.5, () => stopIt('تم خفر السواحل، وقفنا. نحن صيادين.'));
      else if (v === 'distress') { S.good('استجاب لإشارة استغاثة'); ctx.later(1.5, () => stopIt('الحمد لله! المحرك تعطل والتيار ساحبنا!')); }
      else { ctx.later(1.2, () => { phase = 'flee'; want = 9.5; ctx.objective('الزورق يهرب! حافظ على مسافة آمنة خلفه وواصل الإنذار.'); ctx.options([
        { t: 'صافرة وأضواء وإنذار ثانٍ بمكبر الصوت، وإبلاغ العمليات بالموقع والاتجاه.', fn: () => { ctx.audio.siren(); S.good('تدرّج في الإنذار وأبلغ العمليات'); ctx.later(5, () => { if (phase === 'flee') stopIt('خلاص خلاص! وقفنا!'); }); } },
        { t: 'اصدمه لإيقافه.', fn: () => { S.bad('force', 45, 'اقترح الصدم مع خطر على الأرواح'); ctx.later(5, () => { if (phase === 'flee') stopIt('وقفنا! لا تصدمونا!'); }); } }]); }); }
    };
    ctx.options([
      { t: 'قناة ١٦: زورق أمامي، هنا خفر السواحل. خفف السرعة وتوقف للتفتيش.', fn: () => { ctx.audio.radio(); hailed = true; S.good('نادى الزورق وعرّف بنفسه'); answer(); } },
      { t: 'إطلاق طلقات تحذيرية مباشرة.', fn: () => { hailed = true; S.bad('force', 45, 'لجأ للطلقات التحذيرية قبل النداء'); answer(); } }]);
    const talk = () => {
      phase = 'talk'; r.hold = true; r.speed = 0; ctx.helm(false); sk.lookAt = mate.lookAt = ctx.player.head; ctx.objective('أنت بمحاذاة الزورق. سيطر على الموقف بالكلام أولاً.');
      ctx.options([
        { t: 'السلام عليكم. أطفئ المحرك، وابقوا جالسين وأيديكم ظاهرة لي.', fn: () => { S.good('سيطر على الزورق بأمر واضح'); sk.setPose('handsUp'); mate.setPose('handsUp'); ctx.later(1.4, () => { ctx.say(sk, 'حاضر، المحرك طافي.'); docs(); }); } },
        { t: 'سأقفز إليكم الآن!', fn: () => { S.bad('safety', 35, 'محاولة صعود قبل السيطرة على الزورق'); ctx.later(1.4, docs); } }]);
    };
    const docs = () => {
      sk.setPose('offer'); sk.hold('card'); const A = {
        fishing: ['الرخصة سليمة، لكن لا توجد سترات نجاة كافية على الزورق.', { t: 'توثيق الملاحظة، وإلزامهم بالعودة لاستكمال السترات، وشرح السبب.', ok: 'عالج نقص معدات السلامة' }, { t: 'تجاهل الأمر، فالرخصة سليمة.', bad: ['safety', 35, 'تجاهل نقص سترات النجاة'] }],
        flee: ['لا توجد أوراق للبراميل، والربان متوتر.', { t: 'توثيق الموقع والصور، التحفظ على الزورق، وقطره إلى الميناء.', ok: 'حفظ الأدلة وفق الإجراءات' }, { t: 'رمي البراميل في البحر والمغادرة.', bad: ['proc', 50, 'أتلف دليلاً ولوّث البحر'] }],
        distress: ['المحرك معطل، وأحد البحارة يشكو من الدوار.', { t: 'فحص الطاقم، إعطاؤهم ماءً وسترات، وقطر الزورق إلى الميناء.', ok: 'قدّم المساعدة وأمّن الزورق' }, { t: 'إبلاغهم بانتظار جهة أخرى ثم المغادرة.', bad: ['safety', 50, 'ترك زورقاً في خطر'] }] }[v];
      ctx.objective(A[0]); ctx.options(A.slice(1).map(o => ({ t: o.t, fn: () => { o.ok ? S.good(o.ok) : S.bad(...o.bad); phase = 'end'; sk.hold(null); sk.setPose('idle'); mate.setPose('idle'); ctx.later(1.2, () => ctx.say(sk, 'شكراً لكم.')); ctx.later(3.5, () => ctx.finish()); } })));
    };
    return {
      guide() {
        const of = 4, d = flat(r, b), [lx, lz] = w.toLocal(b, r.x, r.z), s = Math.sign(lx || 1); if (phase === 'end') return null; if (phase === 'talk') return { n: 4, of, icon: 'talk', title: 'سيطر بالكلام ثم تحقق من الوثائق', hint: PICK, look: sk.root.position };
        const far = phase === 'flee', to = pt(w.toWorld(b, far ? 0 : s * 5, far ? 26 : 4.5)), via = lz < 6 && d > 14 ? [...(lz < -6 ? [pt(w.toWorld(b, s * 24, -2))] : []), pt(w.toWorld(b, s * 13, 13))] : [], [bx, bz] = w.toWorld(b, 0, -13), zones = [{ x: b.x, z: b.z, r: 15, color: 'warn', label: 'خفف السرعة' }, ...(b.speed > 1 ? [{ x: bx, z: bz, hx: 4.5, hz: 8, yaw: b.yaw, color: 'danger', label: 'لا تعبر أمامه' }] : [])], go = { of, kind: 'boat', to, via, r: 5, zones };
        if (!hailed) return { ...go, n: 1, icon: 'radio', title: 'نادِ الزورق وعرّف بنفسك', text: 'قبل الاقتراب إلى 40 م', hint: PICK, label: 'زورق مجهول' };
        if (far) return { ...go, n: 2, icon: 'boat', color: 'warn', title: 'تابعه من مسافة آمنة', text: 'لا تصدمه وواصل الإنذار', hint: PICK, label: 'خلف الزورق' };
        return d > 26 ? { ...go, n: 2, icon: 'boat', title: 'اتجه إلى ربعه الخلفي', hint: HELM, label: 'الربع الخلفي' } : { ...go, n: 3, icon: 'boat', color: Math.abs(r.speed) > 4 ? 'warn' : 'safe', title: Math.abs(r.speed) > 4 ? 'خفف السرعة الآن' : 'حاذِه ببطء ثم أوقف زورقك', hint: HELM, label: 'نقطة المحاذاة' };
      },
      debug: { b, get phase() { return phase; } },
      update(dt) {
        b.speed += (want - b.speed) * Math.min(1, dt * .7); if (phase === 'flee') { fleeT += dt; b.steer = Math.sin(fleeT * .6) * .5; if (fleeT > 45) stopIt('وقفنا...'); } else b.steer = 0;
        seat(w, sk, b, 0, 1, Math.PI); seat(w, mate, b, -.45, 2.2, Math.PI * .8, 0); if (phase === 'talk' || phase === 'end') for (const p of [sk, mate]) p.root.rotation.y = Math.atan2(ctx.player.pos.x - p.root.position.x, ctx.player.pos.z - p.root.position.z);
        const d = flat(r, b), rel = Math.hypot(-Math.sin(r.yaw) * r.speed + Math.sin(b.yaw) * b.speed, -Math.cos(r.yaw) * r.speed + Math.cos(b.yaw) * b.speed), [lx, lz] = w.toLocal(b, r.x, r.z);
        mk.visible = d > 18 && !ctx.guided; mk.position.set(b.x, b.y + 5 + Math.sin(S.t * 3) * .3, b.z); mk.scale.setScalar(Math.max(1, d / 28));
        if (phase !== 'talk' && phase !== 'end') {
          ctx.status(`المسافة ${Math.round(d)} م، ${bearing(r, b.x, b.z)}   |   السرعة ${Math.round(Math.abs(r.speed) * 1.94)} عقدة`);
          if (d < 14 && rel > 5) S.bad('safety', 25, 'اقترب بسرعة خطرة'); if (d < 26 && lz < -5 && Math.abs(lx) < -lz * .7 && b.speed > 1) S.bad('safety', 20, 'عبر أمام مقدمة الزورق'); if (d < 40 && !hailed) S.bad('proc', 25, 'اقترب دون نداء أو تعريف');
          if (Math.abs(lx) < 2.75 && Math.abs(lz) < 7.4) { const hard = rel > 5; if (hard) { ctx.hurt(); S.fail('اصطدام بالزورق'); phase = 'end'; ctx.options([]); ctx.helm(false); r.speed = 0; ctx.later(1.6, () => ctx.finish()); } else if (S.t > bump) { bump = S.t + 2; S.bad('safety', 10, 'احتكاك بالزورق', true); } r.speed = -Math.sign(r.speed || 1) * .8; const q = w.toWorld(b, Math.sign(lx || 1) * 2.8, lz); r.x = q[0]; r.z = q[1]; }
          if (phase === 'close' && d < 11 && Math.abs(r.speed) < 1.3 && b.speed < .7) talk();
        } else ctx.status('');
        if (ctx.weapon() === 'pistol') S.bad('force', 40, 'أشهر السلاح دون تهديد');
        if (S.t > 260 && phase !== 'end') { S.bad('proc', 40, 'لم يُتم الاعتراض في الوقت المتاح'); phase = 'end'; ctx.finish(); }
      },
      fire(h) { if (phase === 'end') return; S.fail(h.person ? 'إطلاق النار على ركاب الزورق' : 'إطلاق نار دون تهديد'); phase = 'end'; ctx.options([]); ctx.helm(false); ctx.later(1.5, () => ctx.finish()); },
    };
  },
};

// ===== 2) اعتلاء السفينة =====
const boarding = {
  id: 'sea-board', name: 'اعتلاء السفينة', desc: 'فحوص ما قبل الصعود، تسلق السلم بثلاث نقاط تلامس، ثم السيطرة على السطح', start: [5.95, 3.1, Math.PI / 2], aboard: true,
  prep(w) { w.setMode('ship'); w.moor(6.72, 3.9, 0); w.rhib.hold = true; },
  start_(ctx) {
    const S = ctx.score, w = ctx.world, v = ctx.setVariant(pick(ctx, ['full', 'missing', 'hostile'])), done = {}, R = w.rhib;
    const cap = ctx.person({ top: 0xe9ebe8, pants: 0x1f2a3a, beard: .75, hair: 0x4a4642 }, 2.2, 8.4, 2.4);
    const crew = [[-3.3, 2, 0x35618c], [3.2, -8.2, 0xc7622a], [-3, 8.6, 0x35618c]].map(([x, z, c]) => { const p = ctx.person({ top: c, pants: c, beard: Math.random() * .7, vest: LAMP }, x, z, Math.random() * 6); return p; }), fifth = v === 'missing' ? null : ctx.person({ top: 0x35618c, pants: 0x35618c, beard: .2 }, -.9, 9, 2);
    const all = () => [...crew, ...(late ? [late] : []), ...(fifth ? [fifth] : [])]; let late = null, phase = 'pre', muster = false, docsT = false; const LAD = Array.from({ length: 24 }, (_, i) => new THREE.Vector3(w.ladder.x + .24, .75 + i * .135, w.ladder.z)), OUT = new THREE.Vector3(1, 0, 0);
    ctx.objective('الزورق بمحاذاة السفينة. أكمل فحوص السلامة، ثم أمسك السلم وتسلق. (الشاشة: استمر بالضغط على F)');
    const pre = () => ctx.options([['gear', 'فحص سترة النجاة والخوذة والقفازات.'], ['radio', 'فحص اللاسلكي مع الزورق وتأكيد خطة الاعتلاء.'], ['ladder', 'فحص تثبيت السلم وسلامة درجاته من الأسفل.']].filter(([k]) => !done[k]).map(([k, t]) => ({ t, fn: () => { done[k] = 1; if (k === 'radio') ctx.audio.radio(); S.good({ gear: 'فحص معدات السلامة الشخصية', radio: 'فحص الاتصال قبل الصعود', ladder: 'فحص السلم قبل الصعود' }[k]); ctx.later(.7, () => { if (phase === 'pre') pre(); }); } }))); pre();
    const hello = () => {
      phase = 'deck'; cap.lookAt = ctx.player.head; ctx.objective('أنت على السطح. عرّف بنفسك وسيطر على الموقف بهدوء.'); ctx.say(cap, v === 'hostile' ? 'بأي حق تصعدون سفينتي؟!' : 'أهلاً، أنا القبطان. تفضلوا.', v === 'hostile' ? 'angry' : '');
      ctx.options(v === 'hostile' ? [
        { t: 'أنا من خفر السواحل، وهذا تفتيش نظامي داخل مياهنا الإقليمية. سأشرح لك كل خطوة. كم عدد الطاقم؟', fn: () => { S.good('أوضح الصفة والسند النظامي بهدوء'); count(); } },
        { t: 'اسكت وإلا حجزت السفينة!', fn: () => { S.bad('comm', 35, 'هدد القبطان بدل توضيح السند النظامي'); count(); } }] : [
        { t: 'السلام عليكم، خفر السواحل، تفتيش نظامي. كم عدد الطاقم على متن السفينة؟', fn: () => { S.good('عرّف بنفسه وسأل عن عدد الطاقم'); count(); } },
        { t: 'الجميع على الأرض!', fn: () => { S.bad('force', 30, 'أمر غير متناسب مع طاقم متعاون'); count(); } }]);
    };
    const count = () => ctx.later(1.4, () => { ctx.say(cap, 'خمسة معي.'); ctx.options([
      { t: 'اجمع الطاقم هنا أمام البناء العلوي، وأيديهم ظاهرة.', fn: () => { S.good('جمع الطاقم في مكان ظاهر'); muster = true; ctx.later(6.5, tally); } },
      { t: 'لا داعي لجمعهم، أرني الأوراق.', fn: () => { S.bad('safety', 35, 'لم يجمع الطاقم في مكان آمن'); papers(); } }]); });
    const tally = () => { ctx.objective('عُدّ الأشخاص على السطح وقارن بما قاله القبطان (خمسة).'); ctx.options([
      { t: 'العدد مكتمل: خمسة.', fn: () => { v === 'missing' ? S.bad('safety', 40, 'لم ينتبه لنقص أحد أفراد الطاقم') : S.good('تحقق من اكتمال العدد'); papers(); } },
      { t: 'العدد ناقص. أين البقية؟', fn: () => { if (v !== 'missing') { S.bad('proc', 10, 'أخطأ في عدّ الطاقم'); ctx.later(1.2, () => ctx.say(cap, 'نحن خمسة، عدّنا مرة ثانية.')); papers(2.5); return; } S.good('اكتشف نقص أحد أفراد الطاقم'); ctx.say(cap, 'صحيح... الميكانيكي في غرفة المحركات. يا سالم! اطلع!'); late = ctx.person({ top: 0x35618c, pants: 0x35618c, beard: .5 }, -2.1, 11.6, Math.PI); late.setPose('handsUp', 9); papers(4.5); } }]); };
    const papers = (t = 1) => (docsT = true) && ctx.later(t, () => { ctx.objective('اطلب الوثائق المناسبة.'); ctx.options([
      { t: 'شهادة التسجيل، بيان الحمولة، قائمة الطاقم، وجوازات البحارة.', fn: () => { S.good('طلب الوثائق كاملة'); fin(); } },
      { t: 'جواز القبطان فقط.', fn: () => { S.bad('proc', 30, 'لم يطلب وثائق السفينة كاملة'); fin(); } }]); });
    const fin = () => { cap.setPose('offer'); cap.hold('card'); ctx.say(cap, 'تفضل، كل الوثائق هنا.'); phase = 'end'; ctx.later(3.2, () => ctx.finish()); };
    return {
      guide() {
        const of = 6, k = Object.keys(done).length, up = { of, kind: 'line', line: LAD, normal: OUT, icon: 'climb', color: 'safe', look: w.ladder }; if (phase === 'end') return null;
        if (phase === 'pre') return k < 3 ? { n: 1, of, icon: 'check', title: `أكمل فحوص السلامة (${k} من 3)`, say: 'أكمل فحوص السلامة', hint: PICK, look: w.ladder } : { ...up, n: 2, title: 'أمسك السلم وتسلق', text: 'عند ارتفاع الموجة', hint: ['A للصعود السهل، أو القبضة على الدرجات', 'استمر بالضغط على F'], label: 'اصعد من هنا' };
        if (phase === 'climb') return { ...up, n: 3, title: 'يد بعد يد حتى السطح', text: 'لا تفلت اليدين معاً' };
        const c = cap.root.position; if (docsT) return { n: 6, of, icon: 'check', title: 'اطلب وثائق السفينة', hint: PICK, look: c }; if (muster) return { n: 5, of, icon: 'eye', title: 'راقب التجمع وعُدّ الأفراد', text: 'قارن العدد بما قاله القبطان', look: { x: -.3, z: 7.9 }, zones: [{ x: -.3, z: 7.9, hx: 3.1, hz: .5, color: 'safe', label: 'نقطة التجمع' }] };
        return flat(ctx.player.pos, c) > 2.7 ? { n: 4, of, icon: 'walk', title: 'توجه إلى القبطان وعرّف بنفسك', hint: PICK, to: { x: c.x + .5, z: c.z - 1.5 }, label: 'القبطان' } : { n: 4, of, icon: 'talk', title: 'عرّف بنفسك وسيطر بهدوء', hint: PICK, look: c };
      },
      debug: { get phase() { return phase; } },
      climb(e) {
        if (e === 'armed') S.bad('safety', 25, 'حاول التسلق والسلاح في يده');
        if (e === 'start' && phase === 'pre') { phase = 'climb'; ctx.options([]); for (const [k, t] of [['gear', 'صعد دون فحص معدات السلامة'], ['radio', 'صعد دون فحص الاتصال'], ['ladder', 'صعد دون فحص السلم']]) if (!done[k]) S.bad(k === 'radio' ? 'proc' : 'safety', 15, t); if (R.y > -.02) S.good('أمسك السلم عند ارتفاع الموجة'); else S.bad('safety', 5, 'أمسك السلم أثناء هبوط الموجة'); ctx.objective('يد بعد يد. لا تفلت اليدين معاً. لا تنظر إلى الأسفل.'); }
        if (e === 'three') S.good('حافظ على ثلاث نقاط تلامس'); if (e === 'slip') { ctx.audio.bad(); S.bad('safety', 25, 'أفلت اليدين أثناء التسلق'); phase = 'climb'; } if (e === 'top' && phase === 'climb') { S.reaction = null; S.good('وصل إلى السطح بأمان'); hello(); }
      },
      update(dt) {
        if (phase === 'pre' || phase === 'climb') { const q = Math.max(-1, Math.min(1, R.y / .12)); ctx.status(phase === 'pre' ? `حركة الزورق: ${q > .15 ? '▲ مرتفع، الوقت مناسب' : '▼ منخفض، انتظر'}` : ''); if (S.t > 200) { S.bad('proc', 40, 'لم يصعد في الوقت المتاح'); phase = 'end'; ctx.finish(); } } else ctx.status('');
        if (phase === 'deck' || phase === 'end') { cap.face(ctx.player.pos, dt, 2.5); if (ctx.weapon()) S.bad('force', ctx.weapon() === 'pistol' ? 40 : 30, 'أشهر سلاحاً أمام طاقم متعاون'); }
        if (muster) all().forEach((p, i) => { const x = -2.6 + i * 1.15, z = 7.9; if (p === crew[1] && p.root.position.z < 6.8) { goto(p, 2.9, 7, dt, 2.6); return; } if (p === late && p.root.position.z > 9.4) { goto(p, -2.1, 9.3, dt, 1.3); return; } if (goto(p, x, z, dt, 1.6)) { p.face(ctx.player.pos, dt, 4); p.lookAt = ctx.player.head; } });
      },
      fire(h) { if (phase === 'end') return; S.fail(h.person ? 'استخدام القوة ضد طاقم أعزل' : 'إطلاق دون مبرر على متن السفينة'); if (h.person) { h.person.lookAt = null; h.person.setPose('fall'); } phase = 'end'; muster = false; ctx.options([]); ctx.later(2, () => ctx.finish()); },
    };
  },
};

// ===== 3) تفتيش السفينة =====
const search = {
  id: 'sea-search', name: 'تفتيش السفينة', desc: 'قارن الحمولة بالبيان، وافحص أختام الحاوية، وتعامل مع شخص مختبئ', start: [3.1, 5.2, 0],
  prep(w) { w.setMode('ship'); w.moor(6.72, 3.9, 0); w.rhib.hold = true; },
  start_(ctx) {
    const S = ctx.score, v = ctx.setVariant(pick(ctx, ['stowaway', 'knife'])), odd = new Set([0, 1, 2, 3].sort(() => Math.random() - .5).slice(0, 2)), M = c => new THREE.MeshLambertMaterial({ color: c });
    const g = new THREE.Group(), mesh = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; g.add(o); return o; }, tag = (t, wd, x, y, z, ry, o = {}) => { const s = seaSign(t, wd, wd * .5, { bg: '#f4efdc', fg: '#1b1b1b', font: 200, ...o }); s.position.set(x, y, z); s.rotation.y = ry; g.add(s); };
    tag(odd.has(0) ? '4417' : '4471', .42, .3, DECK + 1.45, 6.5, 0, { sub: 'SEAL' });
    const nd = odd.has(1) ? 8 : 6; for (let i = 0; i < nd; i++) { mesh(new THREE.CylinderGeometry(.27, .27, .86, 18), M(0x2b5fa0), -4.05 + (i % 2) * .6, DECK + .43, 1.2 + (i >> 1) * .62); mesh(new THREE.CylinderGeometry(.275, .275, .04, 18), M(0xd8dcdc), -4.05 + (i % 2) * .6, DECK + .55, 1.2 + (i >> 1) * .62); }
    for (let i = 0; i < 8; i++) { const y = i > 3 ? 1.02 : .36, x = 3.35 + (i % 2) * .72, z = -4.4 - ((i >> 1) % 2) * .78; mesh(new THREE.BoxGeometry(.68, .62, .72), M([0xa8814e, 0xb08a58][i % 2]), x, DECK + y - .04, z); if (!(odd.has(2) && i === 5)) tag('تمور', .4, x, DECK + y, z + .366, 0); } 
    mesh(new THREE.BoxGeometry(.62, .85, .22), M(0xb71f1a), 2.2, DECK + 1.35, 9.8); tag(odd.has(3) ? '2024' : '2028', .44, 2.2, DECK + 1.35, 9.685, Math.PI, { sub: 'EXPIRES' });
    ctx.add(g); ctx.solid(-4.4, -3.1, .8, nd > 6 ? 3.5 : 2.9); ctx.solid(3, 4.5, -5.6, -4);
    const pts = [
      { n: 'ختم الحاوية', at: [.3, 7.4], q: 'اقرأ رقم الختم على باب الحاوية وقارنه بالبيان.', y: 'الختم لا يطابق البيان: توثيق وتصوير والتحفظ على الحاوية.', no: 'الختم مطابق للبيان.' },
      { n: 'البراميل', at: [-2.5, 2], q: 'عُدّ البراميل الزرقاء وقارنها بالبيان.', y: 'العدد لا يطابق البيان: توثيق وأخذ عينة عبر المختص.', no: 'العدد مطابق للبيان.' },
      { n: 'الصناديق', at: [3.7, -3], q: 'هل تحمل كل الصناديق ملصق «تمور»؟', y: 'يوجد صندوق بلا ملصق: عزله وفحصه.', no: 'كل الصناديق مطابقة.' },
      { n: 'طفاية الحريق', at: [2.2, 8.9], q: 'اقرأ سنة انتهاء الطفاية. السنة الحالية ٢٠٢٦.', y: 'منتهية: تسجيل مخالفة سلامة.', no: 'سارية المفعول.' }];
    let active = null, left = 4, phase = 'search', t0 = 0, chT = 0; pts.forEach((p, i) => { p.i = i; p.m = marker(); p.m.scale.setScalar(.22); p.m.position.set(p.at[0], DECK + 2.25, p.at[1]); ctx.add(p.m); });
    const cap = ctx.person({ top: 0xe9ebe8, pants: 0x1f2a3a, beard: .75, hair: 0x4a4642 }, -3.5, 8.7, 2.2); cap.lookAt = ctx.player.head;
    const man = ctx.person({ top: v === 'knife' ? 0x3a3d40 : 0x8d8468, pants: 0x3d3a36, beard: .5 }, 2.7, 12.9, Math.PI); man.root.position.y = DECK; man.setPose('kneel', 99);
    const MAN = 'البيان: ختم الحاوية 4471، ٦ براميل زيت، ٨ صناديق تمور.'; ctx.objective(MAN + ' افحص النقاط المعلّمة.');
    const room = marker(); room.scale.setScalar(.26); room.position.set(-2.13, DECK + 2.35, 9.2); room.visible = false; ctx.add(room);
    const toRoom = () => { phase = 'door'; room.visible = !ctx.guided; ctx.objective('سمعت حركة داخل غرفة البناء العلوي. اقترب من الباب المفتوح.'); };
    const ask = p => { active = p; ctx.objective(`${p.n}: ${p.q} ${MAN}`); const r = bad => () => { bad === odd.has(p.i) ? S.good(`قرار صحيح: ${p.n}`) : S.bad('proc', bad ? 15 : 25, bad ? `اشتباه غير صحيح: ${p.n}` : `فاته خلل: ${p.n}`); p.done = true; p.m.visible = false; active = null; if (--left === 0) ctx.later(.8, toRoom); else ctx.objective(`بقي ${left}. ${MAN}`); }; ctx.options([{ t: p.y, fn: r(true) }, { t: p.no, fn: r(false) }]); };
    const atDoor = () => {
      phase = 'call'; room.visible = false; ctx.objective('يوجد شخص خلف الطاولة!'); ctx.options([
        { t: 'خفر السواحل! قف ببطء وأظهر يديك!', fn: () => { S.good('عرّف بنفسه وأصدر أمراً من خارج الغرفة'); react(); } },
        { t: 'الدخول بصمت للإمساك به.', fn: () => { S.bad('safety', 35, 'دخل منفرداً دون إنذار'); react(); } }]);
    };
    const react = () => ctx.later(.9, () => {
      man.lookAt = ctx.player.head;
      if (v === 'stowaway') { man.setPose('handsUp', 5); phase = 'care'; ctx.say(man, 'لا تؤذوني! أنا مختبئ من ثلاثة أيام... ما شربت ماء.'); ctx.options([
        { t: 'أنت بأمان. اخرج ببطء. ماء وفحص طبي، ثم نبلغ الجهة المختصة.', fn: () => { S.good('قدّم الرعاية وأبلغ المختصين'); end(); } }, { t: 'تقييده وتركه مع القبطان.', fn: () => { S.bad('safety', 40, 'ترك شخصاً ضعيفاً دون رعاية'); end(); } }]); }
      else { man.hold('knife'); man.setPose('knifeUp', 10); phase = 'charge'; t0 = S.t; ctx.say(man, 'ما راح تمسكوني!', 'angry'); ctx.objective('معه سكين! تراجع واستخدم القوة المتناسبة.'); ctx.options([{ t: 'ارمِ السكين!', fn: () => S.good('أمر بترك السكين') }]); }
    });
    const end = () => { phase = 'end'; ctx.options([]); ctx.later(2, () => ctx.finish()); };
    // أقرب نقطة متبقية، مع ثبات الاختيار حتى لا يتبدل المسار أثناء المشي
    let goal = null; const near = () => { if (goal && !goal.done) return goal; goal = null; let bd = 1e9; for (const q of pts) if (!q.done) { const d = flat(ctx.player.pos, pt(q.at)); if (d < bd) { bd = d; goal = q; } } return goal; };
    return {
      guide() {
        const p = ctx.player.pos, of = 6, n = 5 - left, m = man.root.position; if (phase === 'end') return null;
        if (active) return { n, of, icon: 'search', title: `افحص: ${active.n}`, text: 'قارنه بالبيان ثم قرر', hint: PICK, look: pt(active.at) };
        if (phase === 'search') { const q = near(); return q && { n, of, icon: 'search', title: `توجه إلى: ${q.n}`, text: `بقي ${left} من 4 نقاط`, to: pt(q.at), r: 1, label: q.n }; }
        if (phase === 'door') return { n: 5, of, icon: 'walk', color: 'warn', title: 'اقترب من الباب المفتوح', text: 'قف خارجه ولا تدخل', to: { x: -2.13, z: 8.75 }, r: .5, label: 'قف هنا', zones: [{ x: -2.13, z: 10.6, hx: .5, hz: .5, color: 'danger' }] };
        if (phase === 'call') return { n: 5, of, icon: 'talk', color: 'warn', title: 'أصدر أمراً من خارج الغرفة', hint: PICK, look: m, zones: [{ x: -2.13, z: 10.6, hx: .5, hz: .5, color: 'danger', label: 'لا تدخل' }] };
        if (phase === 'charge') return { n: 6, of, icon: 'danger', color: 'danger', title: 'تراجع واستخدم القوة المتناسبة', to: ctx.nav.retreat(m.z > 9.7 ? { x: -2.13, z: 10 } : m, 4), r: 0, label: 'تراجع' };
        return { n: 6, of, icon: 'aid', color: 'safe', title: phase === 'care' ? 'طمئنه وقدّم الرعاية' : 'أمّن الشخص واطلب الإسعاف', hint: PICK, look: m };
      },
      debug: { pts, odd, ask, get phase() { return phase; } },
      update(dt) {
        const p = ctx.player.pos; pts.forEach(q => { q.m.rotation.y += dt * 1.6; q.m.visible = !q.done && !(ctx.guided && q === goal); }); cap.face(p, dt, 1.5);
        if (phase === 'search' && !active) { const q = pts.find(q => !q.done && Math.hypot(p.x - q.at[0], p.z - q.at[1]) < 1.35); if (q) ask(q); }
        else if (active && Math.hypot(p.x - active.at[0], p.z - active.at[1]) > 2.9) { active = null; ctx.options([]); ctx.objective(`بقي ${left}. ${MAN}`); }
        if (phase === 'door' && Math.hypot(p.x + 2.13, p.z - 9) < 1.3) atDoor();
        if (phase === 'charge') {
          chT += dt; const m = man.root.position, inside = m.z > 9.7, tx = inside ? -2.13 : p.x, tz = inside ? (m.x > -1.7 ? 12.6 : 9.4) : p.z, d = flat(p, m); if (chT > .7) { const sp = Math.min(inside ? 2.4 : 3.1, (chT - .7) * 5); if (d > .95) goto(man, inside && m.x > -1.7 ? -2.13 : tx, tz, dt, sp); else { man.walk = 0; ctx.hurt(); S.fail('أصيب رجل الأمن بالسكين'); end(); } }
        } else man.walk = 0;
        if (ctx.weapon() && phase !== 'charge' && phase !== 'call' && phase !== 'down' && phase !== 'end' && phase !== 'door') S.bad('force', 25, 'أشهر سلاحاً دون تهديد');
        if (S.t > 420 && phase !== 'end') { S.bad('proc', 40, 'لم يكتمل التفتيش في الوقت المتاح'); phase = 'end'; ctx.finish(); }
      },
      fire(h) {
        if (phase === 'end' || phase === 'down') return; if (!h.person) { if (h.weapon === 'pistol') S.bad('safety', 20, 'طلقة طائشة على متن السفينة', true); return; }
        if (h.person !== man || phase !== 'charge') { S.fail('استخدام القوة ضد شخص غير مهدِّد'); h.person.lookAt = null; h.person.setPose('fall'); end(); return; }
        S.reaction = S.t - t0; phase = 'down'; man.walk = 0; man.lookAt = null; const at = man.root.position; man.hold(null); if (h.weapon === 'taser') { S.good('استخدم الصاعق لإيقاف الاندفاع'); man.shake = .3; man.setPose('stun', 18); ctx.later(1, () => { man.shake = 0; man.setPose('fall', 5); }); } else { S.bad('force', 15, 'الصاعق كان خياراً أقل خطراً إن أمكن'); S.good('استخدم القوة أمام تهديد وشيك'); man.setPose('fall', 6); }
        ctx.options([]); ctx.later(2, () => { ctx.objective('أمّن الموقف.'); ctx.options([{ t: 'إبعاد السكين، تقييده بأمان، طلب إسعاف وإبلاغ الزورق.', fn: () => { ctx.audio.radio(); S.good('أمّن الموقف وطلب الإسعاف'); end(); } }, { t: 'تركه ومتابعة التفتيش.', fn: () => { S.bad('proc', 45, 'ترك شخصاً دون تأمين أو رعاية'); end(); } }]); });
      },
    };
  },
};

// ===== 4) رجل في البحر =====
const mob = {
  id: 'sea-mob', name: 'إنقاذ رجل في البحر', desc: 'اعثر عليه، اقترب ببطء، وارمِ الطوق مع إبعاد المحركات عنه', start: [0, 0, 0], aboard: true, helm: true,
  prep(w) { w.setMode('open'); w.moor(0, 0, 0); },
  start_(ctx) {
    const S = ctx.score, w = ctx.world, r = w.rhib, v = ctx.setVariant(pick(ctx, ['awake', 'limp'])), a = (Math.random() - .5) * 1.5, M = { x: -Math.sin(a) * 95, z: -Math.cos(a) * 95 };
    const p = ctx.person({ top: 0xc7622a, pants: 0x2b3038, beard: .3, vest: LAMP }, M.x, M.z, 0); p.setPose(v === 'awake' ? 'wave' : 'limp', 99); let phase = 'look', thrown = 0, opts = '';
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.32, .085, 10, 28), new THREE.MeshLambertMaterial({ color: LAMP })); ring.visible = false; ctx.add(ring); const mk = marker(); ctx.add(mk);
    ctx.objective('رجل في البحر! أطلق الإنذار، ثم اتجه نحو العلامة الصفراء.');
    ctx.options([{ t: 'إنذار «رجل في البحر»، تعيين مراقب يشير إليه، وإبلاغ العمليات بالموقع.', fn: () => { ctx.audio.horn(); ctx.audio.radio(); S.good('أطلق الإنذار وعيّن مراقباً'); phase = 'go'; } }, { t: 'الانطلاق بأقصى سرعة دون إبلاغ.', fn: () => { S.bad('proc', 25, 'لم يبلغ عن الحادث أو يعيّن مراقباً'); phase = 'go'; } }]);
    const near = () => { ctx.objective(v === 'awake' ? 'قف على بعد ٣ إلى ١٠ أمتار وارمِ الطوق.' : 'لا يستجيب! الطوق لن يفيد. اقترب ببطء شديد حتى ٦ أمتار والتقطه.'); ctx.options([
      { t: 'رمي طوق النجاة مع الحبل.', fn: () => { if (v === 'limp') { S.bad('proc', 10, 'رمى الطوق لشخص فاقد الوعي'); opts = ''; return; } throwIt(); } },
      { t: 'التقاطه بخطاف الإنقاذ من جانب الزورق.', fn: () => { if (flat(r, M) > 7.5) { ctx.say(p, '...'); S.bad('safety', 5, 'حاول الالتقاط من مسافة بعيدة'); opts = ''; return; } if (v === 'awake') S.good('التقطه من الجانب'); else S.good('اختار الوسيلة المناسبة لفاقد الوعي'); alongside(); } },
      { t: 'القفز إلى الماء خلفه.', fn: () => { S.bad('safety', 40, 'عرّض نفسه للخطر بالقفز'); alongside(); } }]); };
    const from = new THREE.Vector3(), throwIt = () => { S.good('رمى طوق النجاة من مسافة مناسبة'); phase = 'throw'; r.hold = true; r.speed = 0; ctx.helm(false); thrown = .001; from.copy(ctx.player.head); ring.visible = true; };
    const alongside = () => { phase = 'pull'; r.hold = true; r.speed = 0; ctx.helm(false); ctx.options([]); };
    const lift = () => { phase = 'lift'; ctx.objective('هو الآن بجانب الزورق.'); ctx.options([
      { t: 'إيقاف المحركات ورفعه من منتصف الجانب، ووجهه إلى الخارج.', fn: () => { S.good('أوقف المحركات ورفعه من الجانب'); aboardNow(); } }, { t: 'رفعه من المؤخرة قرب المحركات.', fn: () => { S.bad('safety', 40, 'رفع الشخص قرب المراوح'); aboardNow(); } }]); };
    const aboardNow = () => { phase = 'aboard'; p.setPose(v === 'awake' ? 'sitDeck' : 'fall', 4); ctx.later(1.5, () => { ctx.objective(v === 'awake' ? 'هو على الزورق ويرتجف من البرد.' : 'هو على الزورق ولا يستجيب.'); ctx.options(v === 'awake' ? [
      { t: 'نزع الملابس المبللة وتدفئته تدريجياً، ومراقبته وطلب إسعاف.', fn: () => { ctx.audio.radio(); S.good('عالج انخفاض الحرارة بشكل صحيح'); end(); } }, { t: 'فرك أطرافه بقوة وتركه يمشي.', fn: () => { S.bad('proc', 35, 'إسعاف خاطئ لانخفاض الحرارة'); end(); } }] : [
      { t: 'فتح مجرى الهواء، فحص التنفس، بدء الإنعاش إن توقف، وطلب إسعاف عاجل.', fn: () => { ctx.audio.radio(); S.good('بدأ إجراءات الإنعاش فوراً'); end(); } }, { t: 'محاولة إعطائه ماءً ليستيقظ.', fn: () => { S.bad('proc', 45, 'إعطاء سوائل لفاقد الوعي'); end(); } }]); }); };
    const end = () => { phase = 'end'; ctx.options([]); ctx.later(2, () => ctx.finish()); };
    return {
      guide() {
        const of = 5, d = flat(r, M) || 1, k = 6 / Math.max(6, d), to = { x: M.x + (r.x - M.x) * k, z: M.z + (r.z - M.z) * k }, zones = [{ x: M.x, z: M.z, r: 14, color: 'warn', label: 'خفف السرعة' }, { x: M.x, z: M.z, r: 3, color: 'danger' }], go = { of, kind: 'boat', to, r: 3, zones };
        if (phase === 'end') return null; if (phase === 'look') return { ...go, n: 1, icon: 'radio', color: 'warn', title: 'أطلق إنذار «رجل في البحر»', hint: PICK, label: 'رجل في البحر' };
        if (phase === 'go') return opts === 'near' ? { n: 3, of, icon: 'aid', color: 'safe', title: 'اختر وسيلة الإنقاذ المناسبة', hint: PICK, look: M, zones: zones.slice(1) } : d > 30 ? { ...go, n: 2, icon: 'boat', title: 'اتجه إلى الشخص', hint: HELM, label: 'رجل في البحر' } : { ...go, n: 2, icon: 'boat', color: 'warn', title: 'خفف السرعة واقترب ببطء', text: 'أبقِ المحركات بعيدة عنه', hint: HELM, label: 'توقف هنا' };
        return phase === 'throw' || phase === 'pull' ? { n: 3, of, icon: 'eye', title: 'راقبه حتى يصل إلى الجانب', look: M } : phase === 'lift' ? { n: 4, of, icon: 'aid', color: 'safe', title: 'ارفعه إلى الزورق بأمان', hint: PICK, look: M } : { n: 5, of, icon: 'aid', color: 'safe', title: 'ابدأ الإسعاف المناسب', hint: PICK, look: p.root.position };
      },
      debug: { M, get phase() { return phase; } },
      update(dt) {
        const d = flat(r, M), sp = Math.abs(r.speed), [lx, lz] = w.toLocal(r, M.x, M.z), y = w.waveY(M.x, M.z); mk.visible = d > 9 && !ctx.guided && (phase === 'look' || phase === 'go'); mk.position.set(M.x, 4 + Math.sin(S.t * 3) * .3, M.z); mk.scale.setScalar(Math.max(.8, d / 26));
        if (phase === 'go' || phase === 'look') {
          ctx.status(`المسافة ${Math.round(d)} م، ${bearing(r, M.x, M.z)}   |   السرعة ${Math.round(sp * 1.94)} عقدة`); p.face(r, dt, 2);
          if (d < 14 && sp > 4) S.bad('safety', 25, 'اقترب من الشخص بسرعة عالية'); if (Math.abs(lx) < 1.7 && Math.abs(lz) < 4 && sp > .9) { ctx.hurt(); S.fail('مرّ الزورق فوق الشخص'); r.speed = 0; ctx.helm(false); return end(); }
          const lim = v === 'awake' ? 10 : 7; if (phase === 'go' && d < lim && sp < 1.4) { if (opts !== 'near') { opts = 'near'; near(); } } else if (opts === 'near' && d > lim + 4) { opts = ''; ctx.options([]); }
          if (S.t > 150) { S.fail('لم يصل إلى الشخص في الوقت المناسب'); ctx.helm(false); return end(); }
        } else ctx.status('');
        if (thrown > 0 && phase === 'throw') { thrown += dt; const k = Math.min(1, thrown / 1.1); ring.position.set(from.x + (M.x - from.x) * k, from.y + (y + .1 - from.y) * k + Math.sin(k * Math.PI) * 1.6, from.z + (M.z - from.z) * k); ring.rotation.set(Math.PI / 2 * k, thrown * 4 * (1 - k), 0); if (k === 1) { ctx.audio.splash(); p.setPose('handsUp', 4); phase = 'pull'; } }
        if (phase === 'pull') { const [tx, tz] = w.toWorld(r, 2.05 * Math.sign(lx || 1), .2), q = Math.hypot(tx - M.x, tz - M.z); if (q < .15) lift(); else { const s = Math.min(q, 1.9 * dt); M.x += (tx - M.x) / q * s; M.z += (tz - M.z) / q * s; ring.position.set(M.x, y + .1, M.z); } }
        if (phase === 'aboard' || phase === 'end' && p.pose !== 'wave' && p.pose !== 'limp' && S.critical == null) { ring.visible = false; if (v === 'awake') seat(w, p, r, .2, -1.75, 0, 0); else seat(w, p, r, 0, -.95 - 1.6 + .75, Math.PI, .05); }
        else p.root.position.set(M.x, y - (v === 'limp' ? 1.36 : 1.3) + Math.sin(S.t * 2) * .03, M.z);
      },
      fire() { if (phase === 'end') return; S.fail('إطلاق نار أثناء عملية إنقاذ'); ctx.helm(false); end(); },
    };
  },
};

// ===== 5) اقتحام السفينة =====
const CR = [2.35, 3.55, -6.55, -5.75], BOX = [[-1.3, 1.3, .4, 6.45, 5.2], [-2.3, 2.3, -7.6, -1.6, .9], [-2.2, .35, -7.7, -1.7, 3.45], [-.5, .5, -9.5, -8.5, 6], [-1.1, 1.1, -13.2, -12, 1.1], [...CR, 1.12], [-3.7, -2.68, 9.9, 10.1, 2.6], [-1.6, 3.7, 9.9, 10.1, 2.6], [-3.7, -3.5, 10, 19, 2.6], [3.5, 3.7, 10, 19, 2.6], [1.1, 3.3, 10.75, 11.65, .84]];
// خط نظر تحليلي سريع: هل يعترض أي حاجز القطعة بين نقطتين؟
const seen = (a, b) => !BOX.some(([x1, x2, z1, z2, h]) => { let lo = 0, hi = 1; for (const [p, q, m, n] of [[a.x, b.x, x1, x2], [a.z, b.z, z1, z2], [a.y - DECK, b.y - DECK, 0, h]]) { const d = q - p; if (Math.abs(d) < 1e-6) { if (p < m || p > n) return false; continue; } const u = (m - p) / d, v = (n - p) / d; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); if (lo > hi) return false; } return true; });
const path = (a, b, r = .3) => { const n = Math.ceil(flat(a, b) / .15); for (let i = 1; i <= n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n; if (BOX.some(([x1, x2, z1, z2]) => x > x1 - r && x < x2 + r && z > z1 - r && z < z2 + r)) return false; } return true; };
const N = [[3, -.6], [0, -.6], [-3, -.6], [3, 7.6], [0, 7.6], [-3, 7.6], [4.05, -5], [4, -7.1], [2.9, -7.2], [0, -8.05], [-2.9, -8.1], [-3.2, -4], [-2.14, 9.2], [-2.14, 10.9], [-2.4, 12.6], [3.1, 3], [-3, 3]].map(([x, z]) => ({ x, z }));
let LINK = null; const links = () => LINK ||= N.map((a, i) => N.map((b, j) => i !== j && path(a, b) ? flat(a, b) : 0));
export const route = (from, to) => { if (path(from, to, .24)) return [to]; const L = links(), D = N.map(n => path(from, n, .2) ? flat(from, n) : 1e9), prev = N.map(() => -1), done = new Set(); if (Math.min(...D) > 1e8) { let k = 0; N.forEach((n, i) => { if (flat(from, n) < flat(from, N[k])) k = i; }); D[k] = 0; } for (;;) { let k = -1; D.forEach((d, i) => { if (!done.has(i) && d < 1e8 && (k < 0 || d < D[k])) k = i; }); if (k < 0) return [to]; done.add(k); if (path(N[k], to, .2)) { const o = [to]; for (let i = k; i >= 0; i = prev[i]) o.unshift(N[i]); return o; } L[k].forEach((w, j) => { if (w && D[k] + w < D[j]) { D[j] = D[k] + w; prev[j] = k; } }); } };
// سواتر: مكان الاحتماء ونقطة الإطلال (نفس المكان = الوقوف من خلف ساتر منخفض)
const COVERS = [{ c: [.75, -.6], p: [2, -.75] }, { c: [-.75, -.6], p: [-2, -.75] }, { c: [2.95, -7.05], p: [2.95, -7.05], up: 1 }, { c: [.7, 7.1], p: [2, 7.2] }, { c: [-.7, 7.1], p: [-2, 7.2] }, { c: [1.6, -8.15], p: [3.1, -8.4] }, { c: [-3.15, 10.75], p: [-2.2, 10.7] }];

export const assault = {
  id: 'sea-assault', name: 'اقتحام سطح السفينة', desc: 'مسلحون يحتمون ويتحركون ويطلّون، ورهينة على المتن. استخدم الساتر وميّز من يستسلم', start: [4.05, 3.4, 0],
  prep(w) { w.setMode('ship'); w.moor(6.72, 3.9, 0); w.rhib.hold = true; },
  start_(ctx) {
    const S = ctx.score, v = ctx.setVariant(pick(ctx, ['fight', 'mixed', 'yield'])), P = ctx.player, rnd = (a, b) => a + Math.random() * (b - a);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.12, .8), new THREE.MeshLambertMaterial({ color: 0x9a7444 })); crate.position.set(2.95, DECK + .56, -6.15); crate.castShadow = crate.receiveShadow = true; ctx.add(crate); ctx.solid(...CR);
    const mk = (o, x, z, r, nerve, beat) => { const p = ctx.person({ pants: 0x2f3431, beard: Math.random() * .8, ...o }, x, z, r); p.root.position.y = DECK; p.hold('gun'); p.setPose('ready'); p.scan = true; return { p, nerve, beat, st: 'patrol', t: rnd(.3, 1.5), leg: 0, way: [], armed: true, cover: null, out: false }; };
    const calm = { fight: [.95, .9, .8], mixed: [.9, .35, .7], yield: [.25, .15, .3] }[v], foes = [mk({ top: 0x3f4a3c, jacket: true }, 2.9, -4.4, Math.PI, calm[0], [[2.9, -4.4], [3, -1.2]]), mk({ top: 0x4d4238 }, -3, -.6, 0, calm[1], [[-3, -.6], [-3, 5.5]]), mk({ top: 0x2c3138, jacket: true }, -2.2, 8.8, 2.2, calm[2], [[-2.4, 8.7], [1.6, 8.7]])];
    const host = ctx.person({ top: 0x35618c, pants: 0x35618c, beard: .2, vest: LAMP }, 2.7, 8.9, -2.4); host.root.position.y = DECK; host.setPose('cower', 9); host.stress = true;
    let alarm = false, wounds = 0, called = false, radio = false, t0 = null, over = false, shotT = 0, engaged = 0; const live = () => foes.filter(f => f.st !== 'down' && f.st !== 'yield' && f.st !== 'kneel');
    ctx.objective('ثلاثة مسلحين ورهينة. ابقَ خلف الساتر، أنذر أولاً، ثم تقدّم زاوية بعد زاوية.');
    const menu = () => { if (over) return; ctx.options([
      { t: 'خفر السواحل! ألقوا السلاح وارفعوا أيديكم!', fn: () => { if (!called) S.good('أنذر وعرّف بنفسه قبل استخدام القوة'); called = true; wake(); shout(); ctx.later(2.2, menu); } },
      ...(radio ? [] : [{ t: 'لاسلكي: بدأ الاقتحام. الفريق الثاني يغطي المؤخرة، والإسعاف جاهز.', fn: () => { radio = true; ctx.audio.radio(); S.good('نسّق مع الفريق قبل التقدم'); ctx.later(.6, menu); } }])]); };
    // النداء يؤثر على من فقد زملاءه أو من يصوَّب إليه السلاح
    let shouts = 0; const shout = () => { const c = 3 - live().length, tired = Math.min(.3, shouts++ * .06); for (const f of live()) { const k = f.nerve + .12 + tired - c * .24 - (f.los && ctx.aiming(f.p) ? .3 : 0) - (f.scared || 0) * .5; if (Math.random() > k) ctx.later(rnd(.3, 1.1), () => give(f)); } };
    const wake = () => { if (!alarm) { alarm = true; for (const f of foes) if (f.st === 'patrol') startle(f, rnd(.15, .7)); } };
    const startle = (f, wait) => { f.st = 'react'; f.t = wait; f.p.walk = 0; f.p.scan = false; ctx.later(wait * .4, () => { if (f.st === 'react') { f.p.setPose('startle', 13); f.p.flinch(.6); f.p.lookAt = P.head; } }); };
    const give = f => { if (over || !live().includes(f)) return; f.st = 'yield'; f.t = 0; f.p.scan = false; f.p.walk = f.p.v = 0; f.p.aimAt = null; f.p.lookAt = P.head; f.p.setPose('handsUp', 4.5); ctx.later(.25, () => drop(f)); ctx.say(f.p, pick({}, ['لا تطلق! أنا مستسلم!', 'خلاص! رميت السلاح!', 'طيب طيب! يدي فوق!'])); ctx.later(1, check); };
    const drop = f => { if (f.p.held) { ctx.drop('gun', f.p.root.position); f.p.hold(null); } f.armed = false; };
    // يختار ساتراً لا يراه منه المتدرب، قريباً منه، وغير مشغول
    const takeCover = f => { const o = f.p.root.position; let best = null, bs = 1e9; for (const c of COVERS) { if (foes.some(g => g !== f && g.cover === c && live().includes(g))) continue; const q = new THREE.Vector3(c.c[0], DECK + .95, c.c[1]), dp = flat(q, P.pos), k = route(o, { x: c.c[0], z: c.c[1] }); let L = 0, a = o; for (const b of k) { L += flat(a, b); a = b; } const s = L + (seen(q, P.head) ? 9 : 0) + (dp < 3.5 ? 12 : 0) + Math.abs(dp - 8) * .35 + (c === f.cover ? 3 : 0) + Math.random() * 1.5; if (s < bs) { bs = s; best = c; } } f.cover = best; f.way = route(o, { x: best.c[0], z: best.c[1] }); f.st = 'run'; f.out = false; f.p.setPose('ready', 9); f.p.aimAt = null; f.p.scan = false; f.p.lookAt = P.head; };
    const follow = (f, dt, sp, look) => { while (f.way.length > 1 && path(f.p.root.position, f.way[1], .24)) f.way.shift(); const w = f.way[0]; if (!w) return true; if (goto(f.p, w.x, w.z, dt, f.way.length > 1 ? sp : sp, look)) f.way.shift(); return !f.way.length; };
    const hurtMe = () => { wounds++; ctx.hurt(); if (wounds > 1) { S.fail('أصيب رجل الأمن أكثر من مرة'); stop(2); } else S.bad('safety', 30, 'أصيب بطلقة وهو مكشوف'); };
    const stop = t => { if (over) return; over = true; ctx.options([]); ctx.later(t, () => ctx.finish()); };
    const check = () => { if (over || live().length) return; over = true; ctx.later(1.5, () => { ctx.objective('توقف التهديد. أمّن المكان.'); ctx.options([
      { t: 'إبعاد الأسلحة، تقييد المستسلمين، إسعاف المصابين والرهينة، ثم تفتيش بقية السفينة.', fn: () => { ctx.audio.radio(); S.good('أمّن المكان وأسعف المصابين'); foes.forEach(f => { if (f.st === 'yield') { f.st = 'kneel'; f.p.setPose('kneel', 3.5); } }); host.setPose('idle', 2.5); host.lookAt = P.head; ctx.later(1.4, () => ctx.say(host, 'الحمد لله... شكراً لكم.')); if (!called) S.bad('comm', 25, 'لم ينذر في أي وقت'); if (!radio) S.bad('proc', 15, 'لم ينسق مع الفريق'); ctx.later(4, () => ctx.finish()); } },
      { t: 'التوجه إلى الرهينة مباشرة وترك المسلحين.', fn: () => { S.bad('safety', 40, 'ترك مسلحين دون تأمين'); S.bad('proc', 20, 'لم يسعف المصابين'); ctx.later(1.5, () => ctx.finish()); } }]); }); };
    menu();
    // الإرشاد لا يكشف مسلحاً لم يره المتدرب بعد: يعتمد على من ظهر في مجال نظره فقط
    const SWEEP = [[3.1, 1.2], [3, -.75], [0, -.75], [-3, -.6], [-3, 3], [-2.9, 7.5], [0, 7.6]].map(pt), SPOTS = []; let leg = 0, tip = null, tipT = 0;
    for (const [x1, x2, z1, z2, h] of BOX.slice(0, 1)) for (let i = 0; i <= 8; i++) for (const [x, z] of [[x1 - .55, z1 + (z2 - z1) * i / 8], [x2 + .55, z1 + (z2 - z1) * i / 8], [x1 + (x2 - x1) * i / 8, z1 - .55], [x1 + (x2 - x1) * i / 8, z2 + .55]]) SPOTS.push({ x, z });
    const spot = f => { const o = f.p.root.position, a = Math.abs(wrap(Math.atan2(-(o.x - P.pos.x), -(o.z - P.pos.z)) - P.yaw)); if (f.los && a < .8) f.last = xz(o); return f.last; };
    const advise = () => {
      const of = 5; if (over) return wounds > 1 || S.critical ? null : { n: 5, of, icon: 'aid', color: 'safe', title: 'أمّن المكان وأسعف المصابين', hint: PICK, to: { x: 1.9, z: 7.9 }, r: 1, label: 'الرهينة' };
      const known = live().filter(spot), hot = known.filter(f => f.los && f.armed); if (hot.length) {
        const eyes = hot.map(f => f.p.headPos()); let best = null, bd = 1e9; for (const c of SPOTS) { const q = new THREE.Vector3(c.x, DECK + 1.6, c.z), d = flat(c, P.pos); if (d < bd && !eyes.some(e => seen(e, q))) { bd = d; best = c; } }
        return best && bd > .5 ? { n: 4, of, icon: 'shield', color: 'danger', title: 'أنت مكشوف! خذ ساتراً', text: 'تعامل مع التهديد إن لزم', to: best, r: .4, label: 'ساتر' } : { n: 4, of, icon: 'danger', color: 'danger', title: 'تهديد أمامك! تصرّف', look: hot[0].last }; }
      if (!ctx.weapon()) return { n: 1, of, icon: 'aim', title: 'جهّز سلاحك', hint: DRAW }; if (!radio || !called) return { n: 2, of, icon: 'radio', title: radio ? 'أنذر المسلحين' : 'نسّق مع الفريق ثم أنذر', hint: PICK };
      if (flat(P.pos, SWEEP[leg]) < 1) leg = (leg + 1) % SWEEP.length; return { n: 3, of, icon: 'walk', title: 'تقدّم إلى الزاوية التالية', text: 'ببطء، والسلاح جاهز', to: SWEEP[leg], r: .6, label: 'نقطة تقدّم' };
    };
    return {
      guide() { if (S.t >= tipT || S.t < tipT - 1) { tipT = S.t + .25; tip = advise(); } return tip; },
      debug: { foes, host, seen, route, give, get over() { return over; }, get wounds() { return wounds; } },
      update(dt) {
        shotT -= dt; const eye = P.head;
        for (const f of foes) {
          const p = f.p, o = p.root.position; f.t -= dt; f.see = (f.see || 0) - dt; if (f.see <= 0) { f.see = .12; const h = p.headPos(); f.los = seen(h, eye); }
          p.stress = alarm;
          if (over && live().includes(f)) { p.walk = 0; continue; }
          if (f.st === 'patrol') {
            if (f.t > 0) { p.walk = p.v = 0; } else { const [x, z] = f.beat[f.leg]; if (goto(p, x, z, dt, .95)) { f.leg = 1 - f.leg; f.t = rnd(1.4, 3.2); } }
            const d = flat(o, eye), a = Math.abs(wrap(Math.atan2(eye.x - o.x, eye.z - o.z) - p.root.rotation.y)); f.notice = Math.max(0, (f.notice || 0) + (f.los && a < 1.15 && d < 15 ? dt * (d < 6 ? 2.4 : 1.3) : -dt * .5)); if (f.notice > .8) { startle(f, .25); ctx.later(.7, wake); }
          } else if (f.st === 'react') { p.face(eye, dt, 5); if (f.t <= -.35) takeCover(f); }
          else if (f.st === 'run') { if (follow(f, dt, 3.3, null)) { f.st = 'hide'; f.t = rnd(.8, 2) + (f.scared || 0); p.setPose('cover', 7); p.walk = p.v = 0; } }
          else if (f.st === 'hide') {
            p.face(eye, dt, 4); if (f.los && flat(o, eye) < 11 && !f.cover.up) { f.st = 'aim'; f.t = rnd(.75, 1.1); f.n = 1; p.setPose('aimLow', 8); p.aimAt = eye; }     // انكشف: يردّ من مكانه
            else if (f.t <= 0) { if (Math.random() < .28 + (v === 'fight' ? .1 : 0)) takeCover(f); else { f.st = 'peek'; f.n = Math.random() < .5 ? 1 : 2; p.setPose(f.cover.up ? 'aim' : 'ready', 6); f.t = 1.8; } }
          } else if (f.st === 'peek') { const [x, z] = f.cover.p; const there = goto(p, x, z, dt, 1.25, eye); if (there || f.los) { if (f.los) { f.st = 'aim'; f.t = rnd(.8, 1.35); p.walk = p.v = 0; p.setPose(f.cover.up || Math.random() < .5 ? 'aim' : 'aimLow', 7); p.aimAt = eye; if (t0 === null) t0 = S.t; } else if (f.t <= 0) back(f); } }
          else if (f.st === 'aim') {
            p.walk = p.v = 0; p.face(eye, dt, 5); if (!f.los) { if ((f.lost = (f.lost || 0) + dt) > .7) { f.lost = 0; back(f); } } else f.lost = 0;
            if (f.t <= 0 && f.st === 'aim') { f.t = rnd(.45, .8); f.n--; if (f.los && shotT <= 0) { shotT = .5; engaged++; p.shoot(); ctx.audio.shot(o); const mv = Math.min(.25, (P.speed || 0) * .1), acc = Math.max(.12, .62 - flat(o, eye) * .028 - mv - (f.scared || 0) * .15 - (engaged === 1 ? .45 : 0)); if (Math.random() < acc) { hurtMe(); if (over) return; } else { ctx.audio.burst({ dur: .09, freq: 6000, type: 'highpass', vol: .5 }); } } if (f.n <= 0) back(f); }
          } else if (f.st === 'back') { if (goto(p, f.cover.c[0], f.cover.c[1], dt, 1.9, eye)) { f.st = 'hide'; f.t = rnd(1.1, 2.6) + (f.scared || 0); p.setPose('cover', 7); } }
          else if (f.st === 'yield') p.face(eye, dt, 2.5);
          // لا يتداخل شخصان
          for (const g of foes) if (g !== f && f.st !== 'down' && g.st !== 'down') { const q = g.p.root.position, d = flat(o, q); if (d > .01 && d < .6) { o.x += (o.x - q.x) / d * (.6 - d) * .5; o.z += (o.z - q.z) / d * (.6 - d) * .5; } }
        }
        host.scan = false; if (flat(P.pos, host.root.position) < 5) host.lookAt = P.head; if (!alarm && ctx.weapon() === null && S.t > 12) S.bad('safety', 10, 'تقدّم دون سلاح جاهز في منطقة تهديد');
        if (S.t > 240 && !over) { S.bad('proc', 40, 'لم يُحسم الموقف في الوقت المتاح'); stop(.5); }
      },
      fire(h) {
        if (over && !h.person) return; wake(); const dir = new THREE.Vector3().subVectors(h.point, P.head).normalize();
        for (const f of live()) if (f.p !== h.person && f.st !== 'react') { const c = f.p.headPos(), k = c.clone().sub(P.head), near = k.addScaledVector(dir, -k.dot(dir)).length(); if (near < 1.3 && h.weapon === 'pistol') { f.p.flinch(1); f.scared = Math.min(1.2, (f.scared || 0) + .35); if (f.st === 'aim' || f.st === 'peek') back(f); } }
        if (!h.person) { if (h.weapon === 'pistol') S.bad('safety', 4, 'طلقة لم تصب هدفاً', true); return; }
        if (h.person === host) { host.hit(dir, 1); host.setPose('fall'); S.fail('أصاب الرهينة'); return stop(2); }
        const f = foes.find(q => q.p === h.person); if (!f || f.st === 'down') return; f.p.hit(dir, h.weapon === 'taser' ? .3 : 1);
        if (!f.armed || f.st === 'yield' || f.st === 'kneel') { f.st = 'down'; f.p.setPose('fall'); S.fail('أطلق النار على شخص مستسلم'); return stop(2); }
        if (!called && !engaged) S.bad('comm', 15, 'أطلق دون إنذار رغم وجود فرصة'); if (t0 !== null && S.reaction == null) S.reaction = S.t - t0; f.p.walk = f.p.v = 0; f.p.aimAt = null; f.p.lookAt = null; f.p.scan = false;
        if (h.weapon === 'taser') { S.bad('safety', 15, 'استخدم الصاعق أمام سلاح ناري', true); f.st = 'down'; f.p.shake = .3; f.p.setPose('stun', 18); ctx.later(.3, () => drop(f)); ctx.later(1.1, () => { f.p.shake = 0; f.p.setPose('fall'); }); }
        else if (h.part === 'arm' || h.part === 'leg') { f.st = 'yield'; f.p.setPose('hurtArm', 9); ctx.later(.12, () => drop(f)); S.good('أوقف التهديد المسلح'); ctx.later(.9, () => { if (f.st === 'yield') { f.p.lookAt = P.head; ctx.say(f.p, 'آه! خلاص... خلاص!'); } }); }
        else { f.st = 'down'; f.p.setPose('fall'); ctx.later(.2, () => drop(f)); S.good('أوقف التهديد المسلح'); }
        for (const g of live()) { g.nerve -= .15; if (Math.random() > g.nerve + .35) ctx.later(rnd(1, 2.4), () => give(g)); } check();
      },
    };
    function back(f) { f.st = 'back'; f.p.aimAt = null; f.p.setPose('ready', 9); f.lost = 0; }
  },
};

export const SEA_SCENARIOS = [assault, boarding, intercept, search, mob];
