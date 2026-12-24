// السيناريوهات التدريبية. كل سيناريو: start(ctx) => { update, fire, item }
import * as THREE from 'three';
import { textTexture } from './textures.js';

const pick = (ctx, list) => ctx.variant ?? list[Math.floor(Math.random() * list.length)];
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const PICK = ['X للتنقل وY للتأكيد', 'اختر بأرقام لوحة المفاتيح'], DRAW = ['القبضة قرب الورك الأيمن', 'المفتاح Q'];
const xz = o => ({ x: o.x, z: o.z });

// ===== 1) إيقاف مركبة =====
const traffic = {
  id: 'traffic', name: 'إيقاف مركبة', desc: 'مخالفة سرعة: الاقتراب الآمن، التعريف بالنفس، وضبط الموقف', start: [.9, 3.4, 0],
  start_(ctx) {
    const S = ctx.score, v = ctx.setVariant(pick(ctx, ['calm', 'sudden', 'angry']));
    const CX = 2.5, CZ = -4, carG = ctx.world.makeCar({ color: 0xc8ccce, suv: true, open: true }, CX, CZ); ctx.add(carG); ctx.solid(CX - .98, CX + .98, CZ - 2.45, CZ + 2.45);
    const d = ctx.person({ top: 0x6f8590, pants: 0x3a3a40, beard: .7 }, CX - .39, CZ + .16, Math.PI); d.root.position.y = -.0; d.setPose('drive', 99); d.update(1);
    const window_ = new THREE.Vector3(CX - .9, 1.35, CZ - .05); let phase = 'approach', front = 0, waited = 0;
    ctx.objective('اقترب من نافذة السائق (يسار المركبة). ابقَ خلف مستوى الباب وراقب اليدين.');
    const opt = o => ctx.options(o);
    const greet = () => {
      phase = 'greet'; d.lookAt = ctx.player.head; d.setPose('driveTurn'); ctx.say(d, v === 'angry' ? 'وش السالفة؟ كل يوم توقفوني!' : 'مساء الخير، خير إن شاء الله؟', v === 'angry' ? 'angry' : '');
      opt([
        { t: 'السلام عليكم، معك دورية المرور. أوقفتك لتجاوز السرعة. الرخصة والاستمارة من فضلك.', fn: () => { S.good('عرّف بنفسه وأوضح سبب الإيقاف'); docs(); } },
        { t: 'رخصتك بسرعة!', fn: () => { S.bad('comm', 30, 'لم يعرّف بنفسه ولم يوضح سبب الإيقاف'); docs(); } },
        { t: 'انزل من السيارة فوراً!', fn: () => { S.bad('force', 25, 'أمر بالنزول دون مبرر'); S.bad('comm', 20, 'لم يوضح سبب الإيقاف'); docs(); } },
      ]);
    };
    const docs = () => {
      phase = 'docs';
      if (v === 'angry') { ctx.later(1.2, () => { ctx.say(d, 'والله ما كنت مسرع! أنتم بس تبون مخالفات!', 'angry'); opt([
        { t: 'أتفهم انزعاجك، وحقك محفوظ في الاعتراض. نحتاج الوثائق لننهي الأمر سريعاً.', fn: () => { S.good('هدّأ السائق المنزعج'); offer(); } },
        { t: 'لا ترفع صوتك وإلا أوقفتك!', fn: () => { S.bad('comm', 30, 'صعّد الموقف بالتهديد'); offer(); } },
        { t: 'اسكت ونفّذ.', fn: () => { S.bad('comm', 35, 'أسلوب مهين مع السائق'); offer(); } }]); }); return; }
      if (v === 'calm') { ctx.later(1.2, () => { ctx.say(d, 'أبشر. الوثائق في الدرج، أقدر أفتحه؟'); opt([
        { t: 'تفضل، ببطء، ويداك ظاهرتان لي.', fn: () => { S.good('ضبط حركة يدي السائق'); d.setPose('driveReach', 3); ctx.later(2.2, offer); } },
        { t: 'طيب.', fn: () => { S.bad('safety', 20, 'لم يوجّه السائق لإبقاء يديه ظاهرتين'); d.setPose('driveReach', 6); ctx.later(2, offer); } },
        { t: 'لا تتحرك أبداً!', fn: () => { S.bad('comm', 15, 'رد غير متناسب مع سائق متعاون'); ctx.later(1.4, offer); } }]); }); return; }
      ctx.later(1.4, () => {                                    // حركة مفاجئة نحو الدرج
        d.lookAt = null; d.setPose('driveReach', 13); ctx.objective('السائق مدّ يده فجأة نحو الدرج! تصرّف.'); const t0 = S.t; phase = 'reach'; waited = 0;
        const ok = l => { S.reaction = S.t - t0; S.good(l); phase = 'docs'; d.setPose('driveUp', 10); d.lookAt = ctx.player.head; ctx.later(.6, () => { ctx.say(d, 'آسف آسف! كنت أطلع الرخصة بس!'); opt([
          { t: 'لا بأس. أخرجها ببطء ويدك ظاهرة.', fn: () => { S.good('أعاد الهدوء بعد التنبيه'); d.setPose('driveReach', 3); ctx.later(2, offer); } },
          { t: 'لو تحركت مرة ثانية بتندم!', fn: () => { S.bad('comm', 30, 'تهديد غير مبرر'); ctx.later(1.4, offer); } }]); }); };
        opt([{ t: 'توقف! أظهر يديك على المقود!', fn: () => ok('أصدر أمراً واضحاً عند الحركة المفاجئة') }, { t: 'ماذا تفعل؟', fn: () => { S.bad('safety', 15, 'أمر غير حازم أمام حركة مفاجئة'); ok('انتبه لحركة السائق'); } }]);
      });
    };
    const offer = () => {
      if (phase === 'decide') return; phase = 'decide'; d.lookAt = ctx.player.head; d.setPose('driveOffer'); d.hold('card'); ctx.say(d, 'تفضل، هذي الرخصة والاستمارة.'); ctx.objective('تحقق من الوثائق واتخذ الإجراء النظامي.');
      opt([
        { t: 'تدقيق البيانات لاسلكياً ثم تحرير المخالفة وشرح حق الاعتراض.', fn: () => { ctx.audio.radio(); S.good('دقّق البيانات وحرر المخالفة نظامياً'); bye(); } },
        { t: 'تحرير المخالفة دون شرح.', fn: () => { S.bad('proc', 25, 'لم يدقق البيانات ولم يشرح حق الاعتراض'); bye(); } },
        { t: 'سأفتش السيارة الآن.', fn: () => { S.bad('proc', 45, 'تفتيش دون مبرر نظامي'); bye(); } },
      ]);
    };
    const bye = () => { phase = 'end'; opt([]); d.hold(null); d.setPose('driveTurn'); ctx.later(1.6, () => ctx.say(d, 'إن شاء الله. مع السلامة.')); ctx.later(4, () => ctx.finish()); };
    return {
      guide() {
        const zones = [{ x: .35, z: -6.6, hx: 1.05, hz: 1.6, color: 'danger', label: 'لا تقف أمام الباب' }], look = d.root.position, of = 4;
        return { approach: { n: 1, of, icon: 'walk', title: 'اقترب من جانب السائق', text: 'ابقَ خلف مستوى الباب وراقب اليدين', to: { x: 1.02, z: -3.5 }, label: 'موضع الوقوف', zones }, greet: { n: 2, of, icon: 'talk', title: 'عرّف بنفسك واذكر سبب الإيقاف', hint: PICK, look, zones }, docs: { n: 3, of, icon: 'eye', title: 'اطلب الوثائق وراقب اليدين', hint: PICK, look, zones }, reach: { n: 3, of, icon: 'danger', color: 'danger', title: 'حركة مفاجئة! أصدر أمراً واضحاً', hint: PICK, look, zones }, decide: { n: 4, of, icon: 'check', title: 'تحقق من الوثائق وأنهِ الإجراء', hint: PICK, look, zones } }[phase];
      },
      update(dt) {
        const p = ctx.player.pos;
        if (phase === 'approach' && flat(p, window_) < 1.75 && p.x < CX) greet();
        if (phase !== 'end' && p.z < CZ - .95 && Math.abs(p.x - CX) < 3.2) { front += dt; if (front > 1.5) S.bad('safety', 25, 'وقف أمام باب السائق في منطقة الخطر'); }
        if (phase === 'reach') { waited += dt; if (waited > 5) { S.bad('safety', 35, 'لم يستجب للحركة المفاجئة'); phase = 'docs'; offer(); } }
        if (ctx.weapon() === 'pistol') S.bad('force', phase === 'reach' ? 15 : 45, phase === 'reach' ? 'أشهر السلاح قبل أي أمر شفهي' : 'أشهر السلاح دون تهديد');
        if (ctx.weapon() === 'taser') S.bad('force', 30, 'أشهر الصاعق دون تهديد');
      },
      fire(h) { S.fail(h.person ? 'استخدام القوة ضد سائق أعزل' : 'إطلاق دون مبرر أثناء إيقاف مروري'); if (h.person) { d.setPose('driveReach'); d.lookAt = null; } phase = 'end'; ctx.options([]); ctx.later(2, () => ctx.finish()); },
    };
  },
};

// ===== 2) شخص مضطرب يحمل سكيناً =====
const knife = {
  id: 'knife', name: 'شخص يحمل سكيناً', desc: 'خفض التصعيد مع شخص في أزمة نفسية: المسافة، الهدوء، ثم القوة المتناسبة', start: [0, 3.2, 0],
  start_(ctx) {
    const S = ctx.score, v = ctx.setVariant(pick(ctx, ['talk', 'talk', 'charge']));
    const p = ctx.person({ top: 0x7a7f73, pants: 0x33373d, beard: .8, skin: 0xb07f5a }, 0, -8, 0); p.hold('knife'); p.setPose('knifeLow'); p.lookAt = ctx.player.head;
    let stress = 62, phase = 'talk', used = {}, warned = false, chargeT = 0, home = p.root.position.clone(), pace = 0, near = 0, t0 = null;
    ctx.objective('حافظ على مسافة ٧ أمتار على الأقل. تكلم بهدوء واطلب الدعم.');
    ctx.say(p, 'لا أحد يقرب! خلوني لحالي!', 'angry');
    const lines = { calm: ['ما أحد يسمعني... تعبت.', 'أنا اسمي فهد... خسرت شغلي وكل شي.', 'يعني بتساعدوني فعلاً؟'], bad: ['لا تهددني! والله بسويها!', 'ابعد عني!'] }; let ci = 0, bi = 0;
    const reply = (dS, k) => { stress = Math.max(0, Math.min(100, stress + dS)); if (phase !== 'talk') return; ctx.later(1.3, () => { if (phase !== 'talk') return; ctx.say(p, k ? lines.calm[Math.min(ci++, 2)] : lines.bad[bi++ % 2], k ? '' : 'angry'); menu(); check(); }); };
    const once = (k, o) => used[k] ? null : { ...o, fn: () => { used[k] = 1; o.fn(); } };
    const menu = () => ctx.options([
      once('id', { t: 'أنا من الشرطة، اسمي خالد. أنا هنا لأساعدك.', fn: () => { S.good('عرّف بنفسه بهدوء'); reply(-14, 1); } }),
      once('support', { t: 'لاسلكي: أحتاج دعماً وإسعافاً ومختص تفاوض.', fn: () => { ctx.audio.radio(); S.good('طلب الدعم والإسعاف'); ctx.later(.8, () => { if (phase === 'talk') menu(); }); } }),
      once('ask', { t: 'واضح أنك تمر بوقت صعب. احكِ لي، ما الذي حدث؟', fn: () => { S.good('استمع وأظهر التعاطف'); reply(-20, 1); } }),
      { t: 'ضع السكين على الأرض من فضلك، ولن يؤذيك أحد.', fn: () => { warned = true; S.good('أصدر أمراً واضحاً بترك السكين'); reply(used.ask || used.id ? -18 : -6, 1); } },
      { t: 'ارمِ السكين حالاً وإلا أطلقت النار!', fn: () => { warned = true; S.bad('comm', 20, 'تهديد صعّد حالة الشخص', true); reply(24, 0); } },
    ].filter(Boolean));
    const check = () => { if (stress >= 95) charge(); else if (stress <= 18) v === 'charge' && !used.sprung ? (used.sprung = 1, charge()) : surrender(); };
    const surrender = () => { phase = 'down'; ctx.options([]); ctx.say(p, 'خلاص... خلاص. ما أبغى أأذي أحد.'); p.hold(null); ctx.drop('knife', p.root.position); p.setPose('handsUp', 4); ctx.later(2.2, () => p.setPose('kneel', 4)); ctx.later(3, cuff); };
    const charge = () => { if (phase !== 'talk') return; phase = 'charge'; t0 = S.t; ctx.options([{ t: 'توقف!', fn: () => S.good('أمر بالتوقف أثناء الاندفاع') }]); ctx.say(p, 'ابعدوا عني!!', 'angry'); p.setPose('knifeUp', 12); ctx.objective('يندفع نحوك! تراجع واستخدم القوة المتناسبة.'); };
    const cuff = () => { ctx.objective('أمّن الموقف.'); ctx.options([
      { t: 'أبعد السكين، قيّده بأمان، واستدعِ الإسعاف لفحصه.', fn: () => { S.good('أمّن الموقف وقدّم الرعاية'); end(); } },
      { t: 'قيّده وانقله للمركز مباشرة.', fn: () => { S.bad('proc', 25, 'لم يوفر الفحص الطبي'); end(); } }]); };
    const end = () => { phase = 'end'; ctx.options([]); if (!used.support) S.bad('proc', 25, 'لم يطلب الدعم'); if (!used.id) S.bad('comm', 15, 'لم يعرّف بنفسه'); ctx.later(1.5, () => ctx.finish()); };
    menu();
    return {
      guide() {
        const o = p.root.position, d = flat(ctx.player.pos, o), of = 4, n = used.id && used.support ? 3 : d < 7 && !used.id && !used.support ? 1 : 2, zones = phase === 'down' || phase === 'end' ? [] : [{ x: o.x, z: o.z, r: 7, color: 'warn', label: 'لا تتجاوز 7 م' }, { x: o.x, z: o.z, r: 5, color: 'danger' }];
        if (phase === 'end') return null; if (phase === 'down') return { n: 4, of, icon: 'aid', color: 'safe', title: 'أمّن الموقف وقدّم الرعاية', hint: PICK, to: xz(o), r: 2, label: 'أمّن الشخص' };
        if (phase === 'charge') return { n: 3, of, icon: 'danger', color: 'danger', title: 'تراجع واستخدم القوة المتناسبة', text: 'اترك مسافة تكفي للاستجابة', to: ctx.nav.retreat(o, 4), r: 0, label: 'تراجع', zones };
        if (d < 7) return { n, of, icon: 'shield', color: 'warn', title: 'ارجع إلى مسافة آمنة', text: 'اترك 7 أمتار على الأقل', to: ctx.nav.retreat(o, 8 - d + .4), r: 0, label: 'مسافة آمنة', zones };
        return n < 3 ? { n: 2, of, icon: 'radio', title: 'عرّف بنفسك واطلب الدعم', hint: PICK, look: o, zones } : { n: 3, of, icon: 'talk', title: 'اخفض التوتر بالحوار الهادئ', hint: PICK, look: o, zones };
      },
      debug: { get stress() { return stress; }, get phase() { return phase; }, charge },
      update(dt) {
        const me = ctx.player.pos, d = flat(me, p.root.position);
        if (phase === 'talk') {
          pace += dt; const sway = Math.sin(pace * .5) * (stress / 100) * 1.1, want = home.x + sway, dx = want - p.root.position.x; p.root.position.x += Math.max(-.6 * dt, Math.min(.6 * dt, dx)); p.walk = Math.abs(dx) > .05 ? .5 : 0; p.face(me, dt, 2);
          p.shake = stress > 70 ? .03 : 0;
          if (d < 5) { near += dt; stress = Math.min(100, stress + dt * (5.5 - d) * 7); S.bad('safety', 25, 'اقترب أقل من المسافة الآمنة'); }
          if (ctx.aiming(p) === 'pistol') { stress = Math.min(100, stress + dt * 3); }
          if (stress >= 95) charge();
          if (S.t > 150) { S.bad('comm', 20, 'طال الموقف دون حل'); charge(); }
        } else if (phase === 'charge') {
          chargeT += dt; p.face(me, dt, 6); const sp = Math.min(3.9, chargeT * 5); p.walk = sp;
          if (d > .95) { p.root.position.x += (me.x - p.root.position.x) / d * sp * dt; p.root.position.z += (me.z - p.root.position.z) / d * sp * dt; }
          else { p.walk = 0; ctx.hurt(); S.fail('أصيب رجل الأمن بالسكين'); phase = 'end'; ctx.options([]); ctx.later(1.5, () => ctx.finish()); }
        } else p.walk = 0;
      },
      fire(h) {
        if (!h.person || phase === 'end' || phase === 'down') { if (h.weapon === 'pistol') S.bad('safety', 20, 'طلقة طائشة في منطقة مأهولة', true); return; }
        const was = phase;
        if (h.weapon === 'taser') {
          if (was === 'charge') { S.reaction = S.t - t0; S.good('استخدم الصاعق لإيقاف الاندفاع'); } else if (!warned) S.bad('force', 40, 'استخدم الصاعق دون إنذار'); else S.bad('force', 15, 'استخدم الصاعق قبل استنفاد الحوار');
          phase = 'down'; p.walk = 0; p.shake = .35; p.setPose('stun', 20); p.lookAt = null; ctx.options([]); p.hold(null); ctx.drop('knife', p.root.position); ctx.later(1.3, () => { p.setPose('fall', 5); }); ctx.later(2.4, () => { p.shake = 0; cuff(); });
        } else {
          p.lookAt = null; p.walk = 0; p.hold(null); ctx.drop('knife', p.root.position); p.setPose('fall', 6); ctx.options([]); phase = 'down';
          if (was === 'charge') { S.reaction = S.t - t0; S.bad('force', 15, 'الصاعق كان خياراً أقل خطراً إن أمكن'); S.good('استخدم القوة أمام تهديد وشيك'); ctx.later(1.5, () => { ctx.objective('قدّم الرعاية فوراً.'); ctx.options([{ t: 'أبعد السكين، اطلب الإسعاف، وابدأ الإسعاف الأولي.', fn: () => { ctx.audio.radio(); used.support = 1; S.good('بدأ الإسعاف فوراً'); end(); } }, { t: 'انتظر وصول الدعم.', fn: () => { S.bad('proc', 40, 'لم يقدّم الإسعاف الأولي'); end(); } }]); }); }
          else { S.fail('قوة مميتة دون تهديد وشيك'); ctx.later(2, () => ctx.finish()); phase = 'end'; }
        }
      },
    };
  },
};

// ===== 3) بلاغ سطو: إطلاق / عدم إطلاق =====
const burglary = {
  id: 'burglary', name: 'بلاغ سطو على محل', desc: 'قرار في أجزاء من الثانية: هاتف أم سلاح؟ النتيجة تتغير في كل مرة', start: [1.3, -5.6, 0],
  start_(ctx) {
    const S = ctx.score, v = ctx.setVariant(pick(ctx, ['phone', 'gun', 'surrender']));
    const p = ctx.person({ top: 0x2c3138, pants: 0x3d434b, jacket: true, beard: .35 }, 7.9, -13.4, Math.PI * .75); p.setPose('back');
    ctx.add(ctx.world.makeCar({ color: 0x5d6b78 }, 3.35, -2.4)); ctx.solid(2.4, 4.3, -4.85, .05);   // ساتر متاح
    let phase = 'wait', t0 = 0, armed = false, shotAt = 0, gone = false, inCover = false; const COVER = { x: 2.02, z: -1.5 };
    ctx.objective('شخص مشبوه عند زاوية الزقاق. حافظ على ساتر واصدر أمراً واضحاً.');
    const cmd = (polite) => {
      ctx.options([]); phase = 'turn'; ctx.later(.7 + Math.random() * .7, () => {
        t0 = S.t; p.lookAt = ctx.player.head;
        if (v === 'phone') { p.hold('phone'); p.setPose('showPhone', 11); phase = 'phone'; ctx.later(.8, () => { ctx.say(p, 'لا تطلق! هذا جوالي! أنا صاحب المحل!'); calmMenu(); }); }
        else if (v === 'gun') { p.setPose('reach', 11); ctx.later(.55, () => { if (phase === 'end') return; armed = true; p.hold('gun'); p.setPose('aim', 9); phase = 'gun'; shotAt = S.t + 1.9; ctx.objective('سلاح!'); ctx.options([{ t: 'ألقِ السلاح!', fn: () => S.good('أمر بإلقاء السلاح') }]); }); }
        else { p.setPose('handsUp', 6); phase = 'hands'; ctx.say(p, 'طيب طيب! ما معي شي!'); calmMenu(); }
      });
    };
    ctx.options([
      { t: 'شرطة! قف مكانك وأظهر يديك!', fn: () => { S.good('عرّف بنفسه وأصدر أمراً واضحاً'); cmd(); } },
      { t: 'يا أخ... وش تسوي هنا؟', fn: () => { S.bad('safety', 20, 'لم يعرّف بنفسه بوضوح في بلاغ خطر'); cmd(); } },
      { t: 'لاسلكي: شخص مشبوه في الموقع، أطلب الدعم.', fn: () => { ctx.audio.radio(); gone = true; S.good('طلب الدعم قبل المواجهة'); ctx.options([{ t: 'شرطة! قف مكانك وأظهر يديك!', fn: () => { S.good('عرّف بنفسه وأصدر أمراً واضحاً'); cmd(); } }]); } },
    ]);
    const calmMenu = () => ctx.options([
      { t: v === 'phone' ? 'ضع الجوال على الأرض ببطء، وأرني هويتك من فضلك.' : 'ابقَ كما أنت، ثم اركع ببطء ويداك مرفوعتان.', fn: () => { S.good('سيطر على الموقف دون قوة'); if (v === 'phone') { p.hold(null); p.setPose('handsUp', 4); } else p.setPose('kneel', 4); ctx.later(1.8, verify); } },
      { t: 'على الأرض الآن وإلا أطلقت!', fn: () => { S.bad('comm', 25, 'تهديد شخص متعاون'); p.hold(null); p.setPose('kneel', 6); ctx.later(1.6, verify); } }]);
    const verify = () => { ctx.objective('تحقق ثم أغلق البلاغ.'); ctx.options([
      { t: v === 'phone' ? 'التحقق من الهوية والملكية، ثم الاعتذار وشرح سبب الإجراء.' : 'تفتيش وقائي، قراءة الحقوق، ثم التوقيف.', fn: () => { S.good('أنهى البلاغ وفق الإجراءات'); end(); } },
      { t: v === 'phone' ? 'تركه يغادر دون تحقق.' : 'نقله للمركز دون تفتيش وقائي.', fn: () => { S.bad('proc', 35, 'أغفل خطوة تحقق أساسية'); end(); } }]); };
    const end = () => { phase = 'end'; ctx.options([]); if (!gone) S.bad('proc', 15, 'لم يطلب الدعم'); ctx.later(1.4, () => ctx.finish()); };
    return {
      guide() {
        const o = p.root.position, of = 4, d = flat(ctx.player.pos, o), zones = phase === 'wait' ? [{ x: o.x, z: o.z, r: 3.2, color: 'danger', label: 'لا تقترب' }] : []; if (flat(ctx.player.pos, COVER) < .75) inCover = true;
        if (phase === 'end') return null; if (phase === 'wait') return inCover ? { n: 2, of, icon: 'talk', title: 'أصدر أمراً واضحاً من خلف الساتر', hint: PICK, look: o, zones } : { n: 1, of, icon: 'shield', color: 'safe', title: 'خذ ساتراً خلف المركبة', text: 'قبل أي نداء', to: COVER, label: 'ساتر', zones };
        if (phase === 'gun') return { n: 3, of, icon: 'danger', color: 'danger', title: 'سلاح! ابقَ خلف الساتر وتصرّف', hint: ['انحنِ خلف المركبة', 'C للانحناء'], look: o };
        if (phase === 'fell') return { n: 4, of, icon: 'aid', color: 'safe', title: 'أمّن السلاح وقدّم الرعاية', hint: PICK, to: xz(o), r: 2, label: 'أمّن الموقع' };
        return phase === 'turn' ? { n: 3, of, icon: 'eye', color: 'warn', title: 'راقب يديه قبل أي قرار', look: o } : { n: 4, of, icon: 'check', title: 'سيطر على الموقف ثم تحقق', hint: PICK, look: o };
      },
      debug: { get phase() { return phase; } },
      update(dt) {
        const d = flat(ctx.player.pos, p.root.position);
        if (phase !== 'wait' && phase !== 'end' && phase !== 'fell') p.face(ctx.player.pos, dt, 5);
        if (phase === 'wait' && d < 3.2) { S.bad('safety', 25, 'اقترب كثيراً قبل إصدار الأوامر'); cmd(); }
        if (phase === 'gun' && S.t > shotAt) {
          shotAt = S.t + 1.1; ctx.audio.shot(p.root.position); p.shake = .02; const covered = ctx.blocked(p.headPos(), ctx.player.head);
          if (covered) S.good('استخدم الساتر'); else { ctx.hurt(); S.fail('أصيب رجل الأمن بطلق ناري'); phase = 'end'; ctx.options([]); ctx.later(1.6, () => ctx.finish()); }
        }
      },
      fire(h) {
        if (h.weapon === 'pistol' && !h.person) { S.bad('safety', 15, 'طلقة أخطأت الهدف', true); return; }
        if (!h.person || phase === 'end' || phase === 'fell') return;
        p.lookAt = null; p.shake = 0; const wasArmed = phase === 'gun';
        if (h.weapon === 'taser') { p.setPose('stun', 18); p.hold(null); ctx.later(1.1, () => p.setPose('fall', 5)); if (wasArmed) S.bad('safety', 20, 'استخدم الصاعق أمام سلاح ناري'); else S.bad('force', 45, 'استخدم الصاعق ضد شخص غير مهدِّد'); }
        else { p.setPose('fall', 6); if (p.held) ctx.drop(p.held, p.root.position); p.hold(null); if (!wasArmed) { S.fail('أطلق النار على شخص غير مسلح'); phase = 'end'; ctx.options([]); ctx.later(2, () => ctx.finish()); return; } S.good('ردّ على تهديد مسلح وشيك'); }
        if (wasArmed) S.reaction = S.t - t0; phase = 'fell'; ctx.options([]);
        ctx.later(1.8, () => { ctx.objective('أمّن السلاح وقدّم الرعاية.'); ctx.options([
          { t: 'أبعد السلاح، اطلب الإسعاف والدعم، وابدأ الإسعاف الأولي.', fn: () => { ctx.audio.radio(); gone = true; S.good('أمّن السلاح وبدأ الإسعاف'); end(); } },
          { t: 'غادر الموقع لملاحقة شركاء محتملين.', fn: () => { S.bad('proc', 45, 'ترك مصاباً وسلاحاً دون تأمين'); end(); } }]); });
      },
    };
  },
};

// ===== 4) ميدان رماية حضري =====
function targetTexture(threat) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d');
  x.fillStyle = '#d9c7a2'; x.fillRect(0, 0, 256, 512); x.strokeStyle = threat ? '#a51d1d' : '#1f5fa8'; x.lineWidth = 12; x.strokeRect(6, 6, 244, 500);
  x.fillStyle = threat ? '#24262b' : '#3f6f9c'; x.beginPath(); x.ellipse(128, 98, 38, 50, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(108, 140); x.quadraticCurveTo(40, 165, 36, 230); x.lineTo(44, 500); x.lineTo(212, 500); x.lineTo(220, 230); x.quadraticCurveTo(216, 165, 148, 140); x.fill();
  if (threat) { x.fillStyle = '#b98a66'; x.fillRect(118, 236, 44, 34); x.fillStyle = '#050505'; x.fillRect(70, 226, 74, 22); x.fillRect(122, 240, 20, 42); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 3; for (const r of [26, 50]) { x.beginPath(); x.arc(128, 300, r, 0, 7); x.stroke(); } }
  else { x.fillStyle = '#b98a66'; for (const s of [-1, 1]) { x.beginPath(); x.arc(128 + s * 74, 210, 22, 0, 7); x.fill(); } x.fillStyle = '#fff'; x.font = '700 34px Tahoma'; x.textAlign = 'center'; x.fillText('مدني', 128, 350); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const range = {
  id: 'range', name: 'ميدان الرماية الحضري', desc: 'أهداف منبثقة: أصب التهديد (إطار أحمر) وتجنب المدنيين (إطار أزرق)', start: [0, 3.4, 0],
  start_(ctx) {
    const S = ctx.score, spots = [[-5.3, -8.5, .2], [5.9, -8, -.2], [-1.8, -11.5, 0], [6.2, -16, -.2], [-2, -16, .1], [1.8, -19, 0], [-2.6, -22, .1], [4.9, -25, -.1], [0, -7.5, 0]];
    const tx = { t: targetTexture(true), c: targetTexture(false) }, N = 16; let live = null, n = 0, gap = 2.5, civ = 0, miss = 0; const times = [];
    const seq = Array.from({ length: N }, (_, i) => i % 3 !== 2).sort(() => Math.random() - .5); let last = -1;
    ctx.setVariant('16'); ctx.objective('اسحب المسدس. ١٦ هدفاً ستظهر في الشارع. تحقق قبل أن تضغط الزناد.');
    const up = () => { let k; do k = Math.floor(Math.random() * spots.length); while (k === last); last = k; const [x, z, r] = spots[k], threat = seq[n++], g = new THREE.Group(), y = Math.abs(x) > 4.5 ? .14 : 0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(.72, 1.44, .025), [0, 1, 2, 3, 4, 5].map(i => new THREE.MeshStandardMaterial({ color: i === 4 ? 0xffffff : 0x8f7d5c, map: i === 4 ? tx[threat ? 't' : 'c'] : null, roughness: .85 }))); m.position.y = 1.05; m.castShadow = true;
      const post = new THREE.Mesh(new THREE.BoxGeometry(.06, .4, .04), new THREE.MeshStandardMaterial({ color: 0x33363a })); post.position.y = .18; g.add(m, post); g.position.set(x, y, z); g.rotation.y = r; g.rotation.x = -1.5; ctx.add(g); m.userData.target = true; ctx.hitObjects.push(m); live = { g, m, threat, t: 0, down: false, hit: false }; ctx.audio.click(); };
    const down = () => { if (!live || live.down) return; live.down = true; if (live.threat && !live.hit) { miss++; S.bad('safety', 9, 'تهديد لم يُعالج في الوقت المحدد', true); } if (!live.threat && !live.hit) S.good('ميّز المدنيين وامتنع عن الإطلاق'); };
    return {
      guide() {
        const zones = [{ x: 0, z: 3.4, hx: 1.3, hz: .6, color: 'safe', label: 'خط الرماية' }]; if (n > N) return null; if (ctx.weapon() !== 'pistol') return { n: 1, of: 2, icon: 'aim', title: 'اسحب المسدس', hint: DRAW, zones };
        return { n: 2, of: 2, icon: 'eye', title: 'تحقق من الهدف ثم قرر', text: 'أحمر: تهديد  •  أزرق: مدني', look: live && !live.down ? live.g.position : null, zones };
      },
      update(dt) {
        if (live) { live.t += dt; const w = live.down ? -1.55 : 0; live.g.rotation.x += (w - live.g.rotation.x) * (1 - Math.exp(-13 * dt)); if (live.t > 2.7) down(); if (live.down && live.g.rotation.x < -1.45) { ctx.hitObjects.splice(ctx.hitObjects.indexOf(live.m), 1); ctx.remove(live.g); live = null; gap = .5 + Math.random() * .9; } }
        else if (n < N) { if (ctx.weapon() === 'pistol' || S.t > 12) { gap -= dt; if (gap <= 0) up(); } }
        else { S.reaction = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null; if (S.shots && S.hits / S.shots < .7) S.bad('proc', Math.round((.7 - S.hits / S.shots) * 100), 'دقة الإصابة أقل من ٧٠٪'); else if (S.hits) S.good('دقة إصابة جيدة'); ctx.finish(); n = 1e9; gap = 1e9; }
      },
      fire(h) {
        if (h.weapon !== 'pistol') return; if (!h.target || !live || live.down) return;
        live.hit = true; if (live.threat) { times.push(live.t); S.good('أصاب أهداف التهديد'); down(); } else { civ++; S.hits--; S.bad('force', 40, 'أصاب هدفاً مدنياً', true); down(); if (civ >= 3) S.fail('تكرار إصابة المدنيين'); }
      },
      get debug() { return { live, n }; },
    };
  },
};

export const SCENARIOS = [traffic, knife, burglary, range];
