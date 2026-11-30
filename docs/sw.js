/* 문서관리 — 오프라인 셸 캐시 (클라우드 동기화 버전) */
const CACHE = 'docmanager-v3-cloud';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './config.js',
  './app.js',
  './vendor/supabase-js.min.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Supabase(클라우드) 요청은 절대 캐시하지 않습니다.
  if (url.origin !== self.location.origin) return;

  // 문서(HTML)는 네트워크 우선 → 새 버전이 바로 반영
  if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')))
    );
    return;
  }

  // 앱 코드·설정은 캐시를 먼저 주되, 뒤에서 새 파일로 갱신 (다음 실행부터 최신)
  const revalidate = (hit) => {
    const fresh = fetch(req).then((res) => {
      if (res && res.status === 200 && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => null);
    if (hit) { event.waitUntil(revalidate(null)); return hit; }
    return revalidate(null).then((res) => res || caches.match('./index.html'));
  };

  event.respondWith(caches.match(req).then(revalidate));
});
