// SchoolID service worker.
//
// Its job is installability, not offline caching. Chrome and Edge only offer
// "Install app" for a site that controls a service worker with a fetch
// handler, so without this file SchoolID could never be added to a phone's
// home screen or a staff laptop's desktop.
//
// It deliberately caches NOTHING but the offline page. SchoolID is a
// multi-tenant app behind auth: cached pages or API responses would mean one
// teacher seeing another's register, or a parent reading yesterday's marks as
// if they were today's. Every real request goes to the network, every time.

const SHELL = 'schoolid-shell-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL)
      .then(cache => cache.add(new Request(OFFLINE_URL, { cache: 'reload' })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== SHELL).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  // Only page navigations are handled, and only so that losing the network
  // shows SchoolID's own offline page rather than the browser's dinosaur.
  // Everything else - API calls, RSC payloads, assets - falls through to the
  // network untouched.
  if (event.request.mode !== 'navigate') return;

  event.respondWith(
    fetch(event.request).catch(async () => {
      const cache = await caches.open(SHELL);
      return (await cache.match(OFFLINE_URL)) ?? Response.error();
    }),
  );
});
