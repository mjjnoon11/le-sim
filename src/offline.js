// العمل دون إنترنت: تسجيل sw.js وعرض حالة التخزين في الصفحة الرئيسية
const el = document.getElementById('offline'), say = t => { el.textContent = t; el.hidden = !t; };
const sw = navigator.serviceWorker, local = ['localhost', '127.0.0.1'].includes(location.hostname);
const READY = 'جاهز للعمل دون إنترنت من الرابط نفسه.', NEXT = 'وصل تحديث جديد. يعمل عند فتح الصفحة في المرة القادمة.';
// على الحاسوب المحلي لا يُخزَّن شيء كي تظهر التعديلات فوراً، إلا مع ?sw للاختبار
export async function offline(idle) {
  if (!sw || !isSecureContext || (local && !new URLSearchParams(location.search).has('sw'))) return;
  const had = !!sw.controller; if (had) say(READY);
  sw.addEventListener('message', ({ data: m }) => {
    if (m?.type === 'progress') say(had && m.done === m.total ? NEXT : `${had ? 'تنزيل تحديث' : 'تجهيز العمل دون إنترنت'}… ${Math.round(m.done / m.total * 100)}٪${had ? '' : '، اترك الصفحة مفتوحة'}`);
    if (m?.type === 'ready') { say(READY); if (had) idle() ? location.reload() : say(NEXT); }
  });
  try {
    const reg = await sw.register('sw.js', { updateViaCache: 'none' });
    if (reg.active && !reg.installing) say(READY);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'redundant' && w !== reg.active && !reg.active) say('تعذّر تجهيز العمل دون إنترنت. سيُعاد عند الفتح القادم.'); }); });
    navigator.storage?.persist?.().catch(() => {});
  } catch { say(had ? READY : ''); }
}
