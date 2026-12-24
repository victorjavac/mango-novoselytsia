const CACHE_NAME = 'mango-static-2026-12-24-v2';
const DYNAMIC_CACHE_NAME = 'mango-dynamic-2026-12-24-v2';
const STATIC_ASSETS = [
    './',
    './index.html',
    './css/style.css',
    './js/main.js',
    './manifest.json',
    './favicon.jpg',
    './favicon.ico'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(STATIC_ASSETS))
            .then(() => self.skipWaiting())
            .catch((err) => {
                console.error('Не вдалося підготувати статичний кеш:', err);
                throw err;
            })
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys
                    .filter((key) => key !== CACHE_NAME && key !== DYNAMIC_CACHE_NAME)
                    .map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
            .catch((err) => {
                console.error('Не вдалося оновити кеші service worker:', err);
                throw err;
            })
    );
});

function networkFirst(request, isNavigation = false) {
    return fetch(request)
        .then((networkRes) => {
            if (networkRes && networkRes.ok && request.url.startsWith(self.location.origin)) {
                const resClone = networkRes.clone();
                caches.open(DYNAMIC_CACHE_NAME)
                    .then((cache) => cache.put(request, resClone))
                    .catch((err) => console.warn('Не вдалося оновити кеш:', err));
            }
            return networkRes;
        })
        .catch((err) => {
            console.warn('Мережа недоступна, пробую кеш:', err);
            return caches.match(request).then((cached) => {
                if (cached) {
                    return cached;
                }
                if (isNavigation) {
                    return caches.match('./index.html');
                }
                return undefined;
            });
        });
}

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') {
        return;
    }

    const requestUrl = new URL(event.request.url);
    const isSameOrigin = requestUrl.origin === self.location.origin;
    const isNavigation = event.request.mode === 'navigate' || requestUrl.pathname === '/' || requestUrl.pathname.endsWith('.html');
    const isFreshAppFile = isSameOrigin && (
        requestUrl.pathname.endsWith('/js/main.js') ||
        requestUrl.pathname.endsWith('/products.json')
    );

    // Стратегія: Network First для HTML, js/main.js та products.json
    if (isNavigation || isFreshAppFile) {
        event.respondWith(networkFirst(event.request, isNavigation));
        return;
    }

    // Стратегія: Cache First для зображень
    if (requestUrl.pathname.match(/\.(jpg|jpeg|png|webp|gif|svg)$/i)) {
        event.respondWith(
            caches.match(event.request).then((cached) => {
                if (cached) return cached;
                return fetch(event.request)
                    .then((networkRes) => {
                        return caches.open(DYNAMIC_CACHE_NAME).then((cache) => {
                            return cache.put(event.request, networkRes.clone())
                                .catch((err) => console.warn('Не вдалося закешувати ресурс:', err))
                                .then(() => networkRes);
                        });
                    })
                    .catch(() => caches.match('./favicon.jpg')); // Фоллбек на іконку
            })
        );
    // Стратегія: Stale-While-Revalidate для CSS, інших JS та шрифтів
    } else if (requestUrl.pathname.match(/\.(css|js)$/i) || requestUrl.hostname.includes('fonts.gstatic.com')) {
        event.respondWith(
            caches.open(DYNAMIC_CACHE_NAME).then((cache) => {
                return cache.match(event.request).then((cachedResponse) => {
                    const fetchPromise = fetch(event.request).then((networkResponse) => {
                        if (networkResponse && networkResponse.ok) {
                            cache.put(event.request, networkResponse.clone());
                        }
                        return networkResponse;
                    });
                    return cachedResponse || fetchPromise;
                });
            })
        );
    } else {
        // Стратегія: Network First для інших запитів
        event.respondWith(networkFirst(event.request, false));
    }
});