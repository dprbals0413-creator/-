/* ============================================================
   아동 자치회 안건 시스템 · 서비스 워커
   - 앱 셸(index.html, 아이콘, manifest)을 미리 저장해 오프라인에서도 열립니다.
   - 화면(index.html)은 네트워크 우선이라 새 버전이 바로 반영됩니다.
   - 나머지 파일은 캐시 우선 + 뒤에서 조용히 갱신합니다.
   새 버전을 배포할 때는 CACHE_VERSION 값을 올려 주세요.
   ============================================================ */

var CACHE_VERSION = 'v1.0.0';
var CACHE_PREFIX = 'agenda-shell-';
var CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

var APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './apple-touch-icon.png'
];

/* ---------- 설치: 앱 셸 미리 저장 ---------- */
self.addEventListener('install', function(event){
  event.waitUntil((async function(){
    var cache = await caches.open(CACHE_NAME);
    // 한 파일이 없더라도 나머지는 저장되도록 개별로 넣습니다.
    await Promise.all(APP_SHELL.map(function(url){
      return cache.add(new Request(url, { cache: 'reload' })).catch(function(err){
        console.warn('[SW] 캐시 저장 건너뜀:', url, err);
      });
    }));
    await self.skipWaiting();
  })());
});

/* ---------- 활성화: 예전 캐시 정리 ---------- */
self.addEventListener('activate', function(event){
  event.waitUntil((async function(){
    var keys = await caches.keys();
    await Promise.all(keys.map(function(key){
      if (key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME) return caches.delete(key);
      return Promise.resolve(false);
    }));
    await self.clients.claim();
  })());
});

/* ---------- 요청 처리 ---------- */
self.addEventListener('fetch', function(event){
  var request = event.request;

  if (request.method !== 'GET') return;

  var url;
  try { url = new URL(request.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  /* 1) 화면 이동: 네트워크 우선 → 실패하면 저장된 화면 */
  if (request.mode === 'navigate'){
    var cachePromise = caches.open(CACHE_NAME);
    var networkPromise = fetch(request).then(function(response){
      if (response && response.ok){
        cachePromise.then(function(cache){
          cache.put('./index.html', response.clone());
        }).catch(function(){});
      }
      return response;
    });

    event.waitUntil(networkPromise.catch(function(){ return null; }));
    event.respondWith((async function(){
      try {
        return await networkPromise;
      } catch (err) {
        var cache = await caches.open(CACHE_NAME);
        return (await cache.match('./index.html')) ||
          (await cache.match('./')) ||
          new Response(
            '<!DOCTYPE html><meta charset="utf-8"><title>오프라인</title>' +
            '<p style="font-family:sans-serif;padding:24px;line-height:1.7">' +
            '지금은 인터넷에 연결되어 있지 않고, 저장된 화면도 없습니다.<br>' +
            '연결된 상태에서 한 번 열어 주세요.</p>',
            { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
      }
    })());
    return;
  }

  /* 2) 그 밖의 파일: 캐시 우선 + 백그라운드 갱신 */
  var openCache = caches.open(CACHE_NAME);
  var refresh = openCache.then(function(cache){
    return cache.match(request).then(function(cached){
      var update = fetch(request).then(function(response){
        if (response && response.ok && response.type === 'basic'){
          cache.put(request, response.clone()).catch(function(){});
        }
        return response;
      }).catch(function(){ return null; });

      if (cached) return { cached: cached, update: update };

      return update.then(function(response){
        if (response) return { cached: null, update: null, response: response };
        return {
          cached: null,
          update: null,
          response: new Response('', { status: 504, statusText: 'Offline' })
        };
      });
    });
  });

  event.waitUntil(refresh.then(function(result){
    return result.update ? result.update : null;
  }).catch(function(){ return null; }));

  event.respondWith(refresh.then(function(result){
    return result.cached || result.response;
  }).catch(function(){
    return new Response('', { status: 504, statusText: 'Offline' });
  }));
});

/* ---------- 메시지: 강제 업데이트 요청 ---------- */
self.addEventListener('message', function(event){
  if (event.data && event.data.type === 'SKIP_WAITING'){
    self.skipWaiting();
  }
});
