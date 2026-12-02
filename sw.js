const CACHE_NAME = 'app-cache-v1';

// الملفات الأساسية التي يتم تخزينها للعمل بدون إنترنت
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './music.mp3'
];

// 1. مرحلة التثبيت: تخزين الملفات الأساسية وتفعيل النسخة الجديدة فوراً
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
});

// 2. مرحلة التفعيل: حذف أي كاش قديم فوراً والسيطرة على الصفحات المفتوحة
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// 3. اعتراض الطلبات (Fetch) بدون التسبب بمشاكل اتصال
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // تجاهل الطلبات غير GET (مثل POST) والطلبات الخارجية (APIs، تسجيل الدخول، السحابة)
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  // استراتيجية الشبكة أولاً (Network-First) لملفات HTML و JS و JSON لضمان وصول التحديثات وتجنب مشاكل الاتصال
  if (
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.json')
  ) {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
          return networkResponse;
        })
        .catch(() => {
          // في حال انقطاع الإنترنت فقط، يتم الجلب من الكاش
          return caches.match(event.request);
        })
    );
    return;
  }

  // استراتيجية الكاش أولاً (Cache-First) للملفات الثابتة الكبيرة مثل music.mp3
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      return (
        cachedResponse ||
        fetch(event.request).then((networkResponse) => {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
          return networkResponse;
        })
      );
    })
  );
});
