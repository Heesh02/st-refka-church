const swUrl = new URL(self.location.href);
const cacheVersion = swUrl.searchParams.get('v') || 'dev';
const CACHE_NAME = `st-refka-media-${cacheVersion}`;

const STATIC_ASSETS = ['/', '/index.html', '/st-refka.png', '/manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(cacheNames.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)))
    )
  );
  self.clients.claim();
});

const isAuthOrApiRequest = (request) => {
  const url = new URL(request.url);
  if (url.hostname.endsWith('.supabase.co')) return true;
  return (
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/reset-password') ||
    url.pathname.startsWith('/rest/') ||
    url.pathname.startsWith('/functions/')
  );
};

const isCacheableOrigin = (url) => {
  return (
    url.startsWith(self.location.origin) ||
    url.includes('fonts.googleapis.com') ||
    url.includes('fonts.gstatic.com')
  );
};

const networkFirst = async (request) => {
  try {
    const response = await fetch(request);
    if (response && (response.status === 200 || response.type === 'opaque') && request.method === 'GET') {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.destination === 'document' || request.mode === 'navigate') {
      return caches.match('/');
    }
    throw error;
  }
};

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (isAuthOrApiRequest(event.request)) return;
  if (!isCacheableOrigin(event.request.url)) return;

  // Use Network-First for static assets and navigation, skipping auth/API endpoints
  event.respondWith(networkFirst(event.request));
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      const text = event.data.text();
      payload = { body: text };
    }
  }

  const title = payload.title || 'المركز الإعلامي لكنيسة القديسة رفقة';
  const options = {
    body: payload.body || 'تمت إضافة محتوى جديد إلى المكتبة',
    icon: payload.icon || '/icon-192.png',
    badge: payload.badge || '/icon-192.png',
    image: payload.image || undefined,
    tag: payload.tag || 'st-refka-push',
    renotify: true,
    dir: payload.dir || 'rtl',
    lang: payload.lang || 'ar',
    data: {
      url: typeof payload.url === 'string' ? payload.url : '/',
      videoId: typeof payload.videoId === 'string' ? payload.videoId : undefined,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawUrl = event.notification?.data?.url || '/';
  const videoId = event.notification?.data?.videoId;

  let targetUrl = `${self.location.origin}/`;
  let targetPath = '/';
  try {
    const resolved = new URL(rawUrl, self.location.origin);
    if (resolved.origin === self.location.origin) {
      targetUrl = resolved.href;
      targetPath = `${resolved.pathname}${resolved.search}${resolved.hash}`;
    }
  } catch {
    // Fallback to root
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then(async (clientList) => {
        for (const client of clientList) {
          try {
            if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
              await client.focus();
              client.postMessage({
                type: 'PUSH_NOTIFICATION_CLICK',
                url: targetPath,
                videoId,
              });
              return;
            }
          } catch {
            // Ignore invalid client URL
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
