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
