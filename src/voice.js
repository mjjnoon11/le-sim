// صوت التعليمات وكلام الشخصيات: تسجيلات عربية بأصوات بشرية
import { audio } from './audio.js';
let map = {}, cur = null, queue = [], pending = null, token = 0, said = 0, loaded = null; const cache = new Map(), last = new Map();
export const voice = {
  on: true, missing: new Set(), log: [], get playing() { return cur?.key || null; }, get queued() { return queue.length; },
  load() { return loaded ||= fetch('voice/index.json').then(r => r.ok ? r.json() : {}).then(j => { map = j; }).catch(() => { loaded = null; }); },
  get(k) { if (!map[k]) { voice.missing.add(k); return Promise.resolve(null); } if (!cache.has(k)) cache.set(k, fetch('voice/' + map[k][0]).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => audio.decode(b)).catch(() => { cache.delete(k); return null; })); return cache.get(k); },
  preload(keys) { voice.load().then(() => keys.forEach(k => map[k] && voice.get(k))); },
  stop() { token++; queue = []; pending = null; cur?.src?.stop(); cur = null; },
  // تشغيل مقاطع متتابعة (الشرح قبل البدء)
  play(keys) { voice.stop(); if (!voice.on) return; queue = [...keys]; next(); },
  // تعليمة أثناء التمرين: العاجلة تقاطع، والعادية تنتظر انتهاء كلام الشخصية
  step(key, urgent) { if (!voice.on) return; const now = performance.now(); if (now - (last.get(key) ?? -1e9) < (urgent ? 7000 : 15000)) { pending = null; return; } pending = { key, urgent, at: now }; },
  // كلام شخصية: يعيد مدته بالثواني، أو صفراً إن لم يوجد تسجيل
  line(text, pos) { const k = 'say:' + text; if (!map[k]) { if (/[ء-ي]/.test(text)) voice.missing.add(k); return 0; } voice.stop(); const t = ++said; voice.get(k).then(b => { if (b && t === said) audio.say(b, pos); }); voice.log.push(k); return map[k][1]; },
  get speaking() { return !!cur; }, again() { last.clear(); said++; },
  drop() { pending = null; },
  tick(busy) { if (!pending) return; if (!pending.urgent && busy) return; const p = pending; pending = null; if (p.urgent) audio.stopTalk(); if (!p.urgent && performance.now() - p.at > 9000) return; voice.stop(); last.set(p.key, performance.now()); queue = [p.key]; next(); },
  reset() { last.clear(); said++; voice.stop(); audio.stopTalk(); },
};
async function next() {
  const k = queue.shift(); if (!k) { cur = null; return; } const t = token; cur = { key: k }; await voice.load(); const buf = await voice.get(k); if (t !== token) return;
  voice.log.push(k); if (voice.log.length > 200) voice.log.shift(); const src = buf && audio.clip(buf, () => { if (t === token) next(); }); if (!src) { cur = null; queue = []; return; } cur = { key: k, src };
}
// شرح ما قبل البدء: ما يظهر على اللوحة، ومقاطع التحكم المناسبة
export const BRIEF = {
  traffic: { goal: 'إيقاف سائق تجاوز السرعة وإنهاء الإجراء بأمان.', do: ['اقترب من جانب السائق وابقَ خلف مستوى الباب', 'عرّف بنفسك واذكر السبب ثم اطلب الوثائق', 'لا تُشهر سلاحاً دون تهديد'], ctl: ['walk'] },
  knife: { goal: 'خفض التصعيد مع رجل يحمل سكيناً في أزمة نفسية.', do: ['حافظ على 7 أمتار على الأقل', 'اطلب الدعم والإسعاف وتحدث بهدوء', 'القوة بقدر التهديد فقط'], ctl: ['walk', 'gun'] },
  burglary: { goal: 'التعامل مع شخص مشبوه في بلاغ سطو.', do: ['خذ ساتراً قبل أي نداء', 'أصدر أمراً واضحاً', 'راقب يديه: هاتف أم سلاح؟'], ctl: ['walk', 'gun'] },
  range: { goal: 'إصابة أهداف التهديد وتجنب المدنيين.', do: ['ستظهر 16 هدفاً', 'الإطار الأحمر تهديد والأزرق مدني', 'تحقق قبل أن تضغط الزناد'], ctl: ['gun'] },
  'sea-raid': { goal: 'مداهمة سفينة من البداية إلى النهاية.', do: ['قُد الزورق وحاذِ السفينة، ثم اصعد سلم الحبال', 'أنهِ تهديد المسلحين واحمِ الرهينة', 'قيّد المستسلمين، ثم فتّش، ثم أبلغ العمليات وانزل'], ctl: ['helm', 'rope', 'gun', 'view'] },
  'sea-arrest': { goal: 'إيقاف زورق مهربين والقبض على من فيه.', do: ['أنذر ثم طارد من مسافة آمنة', 'سيطر عليهم قبل أن تعبر إلى زورقهم', 'قيّد ثم فتّش ثم وثّق'], ctl: ['helm', 'gun', 'view'] },
  'sea-assault': { goal: 'إنهاء تهديد ثلاثة مسلحين وحماية الرهينة.', do: ['نسّق مع الفريق وأنذر أولاً', 'تقدّم من ساتر إلى ساتر', 'لا تطلق على من رفع يديه'], ctl: ['walk', 'gun', 'view'] },
  'sea-board': { goal: 'الصعود بأمان والسيطرة على السطح.', do: ['أكمل فحوص السلامة', 'أمسك السلم عند ارتفاع الموجة', 'اجمع الطاقم وعُدّهم ثم اطلب الوثائق'], ctl: ['rope', 'walk'] },
  'sea-intercept': { goal: 'إيقاف الزورق ومحاذاته بأمان.', do: ['نادِه وعرّف بنفسك قبل الاقتراب', 'اقترب من ربعه الخلفي ولا تعبر أمامه', 'خفف السرعة قبل 15 متراً'], ctl: ['helm'] },
  'sea-search': { goal: 'اكتشاف ما يخالف بيان الحمولة.', do: ['البيان: ختم 4471، و6 براميل زيت، و8 صناديق تمور', 'افحص أربع نقاط وقارنها بالبيان', 'قد يوجد شخص مختبئ'], ctl: ['walk', 'gun'] },
  'sea-mob': { goal: 'إنقاذ الرجل وبدء الإسعاف.', do: ['أطلق الإنذار أولاً', 'اقترب ببطء وأبقِ المحركات بعيدة عنه', 'اختر الوسيلة حسب حالته'], ctl: ['helm'] },
};
export const CTL = {
  walk: ['الحركة: المشي أو العصا اليسرى  •  العبارات: X ثم Y', 'الحركة: W A S D  •  العبارات: الأرقام'], helm: ['القيادة: أمسك الدفة بيدك، أو العصا اليسرى  •  العبارات: X ثم Y', 'القيادة: W A S D  •  العبارات: الأرقام'],
  rope: ['سلم الحبال: اضغط A للصعود أو النزول، أو أمسك الدرجات بالقبضة', 'سلم الحبال: F للصعود، وX للنزول'], view: ['المنظور: ضغطة قصيرة على B (عينك، الشخص الثالث، من أعلى)', 'المنظور: V'], gun: ['السلاح: القبضة قرب الورك (المسدس يمين، الصاعق يسار)', 'السلاح: Q للمسدس وE للصاعق'],
};
