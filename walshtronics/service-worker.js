const prefix = 'walshtronics-' + self.registration.scope + '-';
const cacheName = prefix + '2026-12-17-vault';
const files = ['./', './index.html', './style.css', './script.js', './manifest.json',
    './vault-180.png', './vault-192.png', './vault-512.png',
    './startup.js', './fonts/display.woff2',
    './vault-192-maskable.png', './vault-512-maskable.png'];
self.addEventListener('install', event => {
    event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(path => new Request(path, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
    event.waitUntil(caches.keys().then(keys => Promise.all(keys
        .filter(key => key.startsWith(prefix) && key !== cacheName)
        .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
    event.respondWith(caches.open(cacheName).then(async cache => {
        const resource = request.mode === 'navigate' ? './index.html' : request;
        return (await cache.match(resource)) || fetch(request);
    }));
});
