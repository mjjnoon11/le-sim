// يخزّن المحاكي كاملاً في المتصفح بعد أول فتح، فيعمل لاحقاً من الرابط نفسه دون إنترنت.
// القائمة والإصدار يولّدهما tools/stamp-sw.py بعد كل تعديل. لا تعدّلهما يدوياً.
const VERSION = /*V*/'53844d6a18'/*END*/;
const FILES = /*F*/{"index.html": "c98ff85cee01", "manifest.webmanifest": "2c2f4c8c7bea", "icons/icon-192.png": "9e064a08759e", "icons/icon-512.png": "c3c1856668e5", "vendor/three@0.180.0/BufferGeometryUtils.js": "fda7e946b8e0", "vendor/three@0.180.0/three.core.min.js": "61ba0df005b0", "vendor/three@0.180.0/three.module.min.js": "e2b5ee6bccd3", "src/audio.js": "a31e3802f991", "src/env.js": "9083adca3f8d", "src/gear.js": "3f06b1ac4233", "src/guide.js": "18bb352957f2", "src/main.js": "8b1bf29723be", "src/motion.js": "d6611d597b39", "src/offline.js": "16d21b16454a", "src/people.js": "cf2b1417ec61", "src/scenarios-sea.js": "6b10ae8964d5", "src/scenarios.js": "c0a3c8ec8125", "src/score.js": "13067e4c009a", "src/sea.js": "79bb2ee53632", "src/textures.js": "6806de527ee6", "src/voice.js": "511443b85a36", "voice/index.json": "9ca5330cdf8e", "voice/001.mp3": "180cc74b9095", "voice/002.mp3": "163c64c0eb8e", "voice/003.mp3": "004fe0116c46", "voice/004.mp3": "e5892b12c116", "voice/005.mp3": "bf8a94fb17a9", "voice/006.mp3": "d1521d5546ae", "voice/007.mp3": "0c651bff9f12", "voice/008.mp3": "a89f2b7bb54f", "voice/009.mp3": "0f637faf0deb", "voice/010.mp3": "37727c82240d", "voice/011.mp3": "c051d1d1b657", "voice/012.mp3": "64783e4f21ff", "voice/013.mp3": "51c47fc78abe", "voice/014.mp3": "63121f4f9972", "voice/015.mp3": "39237eae12fa", "voice/016.mp3": "fe153373cf9d", "voice/017.mp3": "b278937e748f", "voice/018.mp3": "0332ed8d05c2", "voice/019.mp3": "ab58cc9abe21", "voice/020.mp3": "98312b7f1989", "voice/021.mp3": "032d6674cca2", "voice/022.mp3": "b7f550327831", "voice/023.mp3": "8cc13da08e56", "voice/024.mp3": "04c3c5dd6d74", "voice/025.mp3": "31d10d6275c7", "voice/026.mp3": "832022f30909", "voice/027.mp3": "441d5372b91d", "voice/028.mp3": "84c7f7683990", "voice/029.mp3": "13bff38ca93e", "voice/030.mp3": "3e5590ec13b3", "voice/031.mp3": "13819d89ec82", "voice/032.mp3": "442cf8789509", "voice/033.mp3": "4262c0965f39", "voice/034.mp3": "6911f7d70327", "voice/035.mp3": "928de65457b0", "voice/036.mp3": "cf2654f5cb6b", "voice/037.mp3": "15d2b8141901", "voice/038.mp3": "2be5d19438dd", "voice/039.mp3": "8cef9b4d1959", "voice/040.mp3": "7ea14e97a8ca", "voice/041.mp3": "b99cca248381", "voice/042.mp3": "4b091df4cc9b", "voice/043.mp3": "3cdfd0e2d949", "voice/044.mp3": "30c41f25fa45", "voice/045.mp3": "48f9659f3e84", "voice/046.mp3": "fab016a49e6b", "voice/047.mp3": "68e0d6b55711", "voice/048.mp3": "7083dfaafe1e", "voice/049.mp3": "f7ff4ff9268b", "voice/050.mp3": "ef5217502016", "voice/051.mp3": "a781d960cc0f", "voice/052.mp3": "2aafd87d12a0", "voice/053.mp3": "3487ce53fd27", "voice/054.mp3": "4ac339557eab", "voice/055.mp3": "b90967383f29", "voice/056.mp3": "e73d0396fb35", "voice/057.mp3": "20651738f5ab", "voice/058.mp3": "489f0c542673", "voice/059.mp3": "165ac620bd4d", "voice/060.mp3": "d4137affe81a", "voice/061.mp3": "44650a039918", "voice/062.mp3": "97f5439c495d", "voice/063.mp3": "b2e41d68e861", "voice/064.mp3": "0b787bdcb5a9", "voice/065.mp3": "c9d233bccba9", "voice/066.mp3": "0e8bcbede08d", "voice/067.mp3": "5f283bc7b5a0", "voice/068.mp3": "b256377e0770", "voice/069.mp3": "12e91ae6634d", "voice/070.mp3": "6295629b1aeb", "voice/071.mp3": "a24d3f2ff4e5", "voice/072.mp3": "30a38f101440", "voice/073.mp3": "688b763007c4", "voice/074.mp3": "717f3249cb2e", "voice/075.mp3": "19a56dd0ae54", "voice/076.mp3": "c80d13c43912", "voice/077.mp3": "a51b5f9f3935"}/*END*/;
const CACHE = 'le-sim', base = new URL('./', self.registration?.scope ?? self.location.href);
const key = f => new URL(f + '?h=' + FILES[f], base).href;
const post = async m => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); };
const sha = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 12);

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE), q = Object.keys(FILES), total = q.length; let done = 0;
  const one = async f => {
    const k = key(f);
    if (!await cache.match(k)) for (let a = 0; ; a++) {
      try {
        const r = await fetch(k, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status);
        // لا تُخزَّن نسخة ناقصة أو قديمة: البصمة يجب أن تطابق القائمة
        const b = await r.arrayBuffer(); if (await sha(b) !== FILES[f]) throw new Error('hash');
        await cache.put(k, new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } })); break;
      } catch (err) { if (a >= 3) throw new Error('precache ' + f + ': ' + err.message); await new Promise(r => setTimeout(r, 600 * (a + 1))); }
    }
    post({ type: 'progress', done: ++done, total });
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) await one(q.shift()); }));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  await self.clients.claim();
  const cache = await caches.open(CACHE), keep = new Set(Object.keys(FILES).map(key));
  for (const r of await cache.keys()) if (!keep.has(r.url)) await cache.delete(r);
  post({ type: 'ready', version: VERSION });
})()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(base.href)) return;
  const f = decodeURIComponent(u.pathname.slice(base.pathname.length)) || 'index.html'; if (!(f in FILES)) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(key(f))).then(r => r || fetch(e.request)));
});
