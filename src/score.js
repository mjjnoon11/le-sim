// منطق التقييم — مستقل عن العرض ثلاثي الأبعاد
export const CATS = { comm: 'التواصل', safety: 'السلامة', force: 'التناسب في القوة', proc: 'الإجراءات' };
export const PASS = 75, MIN_CAT = 70;   // المعدل المطلوب، وأدنى درجة مقبولة في كل محور

export class Score {
  constructor(id, name, variant) { Object.assign(this, { id, name, variant, t: 0, events: [], cats: { comm: 100, safety: 100, force: 100, proc: 100 }, critical: null, shots: 0, hits: 0, reaction: null, once: new Set() }); }
  tick(dt) { this.t += dt; }
  good(label) { if (this.once.has(label)) return; this.once.add(label); this.events.push({ t: this.t, ok: true, label, d: 0 }); }
  bad(cat, d, label, repeat = false) {
    if (!repeat && this.once.has(label)) return; this.once.add(label);
    this.cats[cat] = Math.max(0, this.cats[cat] - d); this.events.push({ t: this.t, ok: false, label, d: -d, cat });
  }
  fail(label) { if (!this.critical) this.critical = label; this.events.push({ t: this.t, ok: false, critical: true, label, d: 0 }); }
  result(trainee) {
    const v = Object.values(this.cats); let total = Math.round(v.reduce((a, b) => a + b, 0) / v.length); if (this.critical) total = Math.min(total, 40);
    return { id: this.id, name: this.name, variant: this.variant, trainee, date: new Date().toISOString(), duration: Math.round(this.t), total, pass: !this.critical && total >= PASS && Math.min(...v) >= MIN_CAT, critical: this.critical, cats: { ...this.cats }, events: this.events, shots: this.shots, hits: this.hits, reaction: this.reaction, guide: this.guide ?? 0, view: this.view ?? 0 };
  }
}

const KEY = 'le-sim-results';
export const history = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const save = r => { const h = history(); h.push(r); try { localStorage.setItem(KEY, JSON.stringify(h.slice(-200))); } catch { /* التخزين معطّل */ } };
export function toCSV(list) {
  const q = s => { s = String(s ?? ''); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const head = ['التاريخ', 'المتدرب', 'السيناريو', 'النتيجة', 'اجتاز', ...Object.values(CATS), 'المدة (ث)', 'زمن الاستجابة (ث)', 'الطلقات', 'الإصابات', 'مستوى الإرشاد', 'منظور خارجي', 'خطأ حرج', 'ملاحظات'];
  return '\ufeff' + [head, ...list.map(r => [r.date, r.trainee, r.name, r.total, r.pass ? 'نعم' : 'لا', ...Object.keys(CATS).map(k => r.cats[k]), r.duration, r.reaction?.toFixed(2), r.shots, r.hits, r.guide == null ? '' : ['بدون', 'اتجاهات', 'كامل'][r.guide], r.view ? 'نعم' : 'لا', r.critical, r.events.filter(e => !e.ok).map(e => e.label).join(' | ')])].map(r => r.map(q).join(',')).join('\r\n');
}
