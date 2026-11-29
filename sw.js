const CACHE = 'thenho-v10';
const VOICE = 'thenho-voice-1'; // giọng đọc (nặng): giữ riêng, không tải lại mỗi lần cập nhật app
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'pron.txt', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => {
  // cache: 'reload' để lấy bản mới nhất, không lấy từ bộ nhớ đệm HTTP
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== VOICE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Bộ nhớ đệm trước (mở ngay, kể cả khi mất mạng), đồng thời cập nhật ngầm từ mạng cho lần mở sau.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (/\/voice\.(bin|json)$/.test(url.pathname)) {
    e.respondWith(caches.open(VOICE).then(async c => (await c.match(req, { ignoreSearch: true })) || fetch(req).then(r => { if (r.ok) e.waitUntil(c.put(req, r.clone())); return r; })));
    return;
  }
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/');
  const key = isPage ? 'index.html' : req;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(key, { ignoreSearch: true });
    const fresh = fetch(req).then(r => { if (r && r.ok) cache.put(key, r.clone()); return r; }).catch(() => null);
    if (cached) { e.waitUntil(fresh); return cached; }
    return (await fresh) || (await cache.match('index.html')) || new Response('Đang ngoại tuyến', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  })());
});

/* ===== Nhắc học chạy nền (Periodic Background Sync) ===== */
function idb(mode, fn) {
  return new Promise((res, rej) => {
    const r = indexedDB.open('thenho-img', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('img');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      const t = r.result.transaction('img', mode), q = fn(t.objectStore('img'));
      t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error);
    };
  });
}
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
async function checkReminder() {
  const m = await idb('readonly', s => s.get('meta:reminder')).catch(() => null);
  if (!m || !m.enabled) return;
  const now = new Date(), td = dayKey(now);
  if (m.lastStudied === td || m.notified === td) return;
  if (now.getHours() * 60 + now.getMinutes() < m.h * 60 + m.m) return;
  await self.registration.showNotification('Đến giờ ôn bài! 📚', {
    body: m.due ? `Bạn có ${m.due} thẻ cần ôn hôm nay.` : (m.streak ? `Học hôm nay để giữ chuỗi ${m.streak} ngày nhé!` : 'Dành vài phút ôn bài nào!'),
    icon: 'icon-192.png', badge: 'icon-192.png', tag: 'study-reminder'
  });
  m.notified = td;
  await idb('readwrite', s => s.put(m, 'meta:reminder')).catch(() => { });
}
self.addEventListener('periodicsync', e => { if (e.tag === 'study-reminder') e.waitUntil(checkReminder()); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const c = cs.find(x => 'focus' in x);
    return c ? c.focus() : self.clients.openWindow('./#/');
  }));
});
