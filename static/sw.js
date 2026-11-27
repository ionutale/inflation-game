// A deliberately small service worker: cache what the app has loaded, serve it
// back when the network is gone, and fall back to the SPA shell for navigation.
const CACHE = 'print-v1';
const SHELL = ['/', '/200.html', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (event) => {
	event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
	event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) return;

	event.respondWith(
		caches.match(request).then((hit) => {
			if (hit) return hit;
			return fetch(request)
				.then((response) => {
					if (response.ok) {
						const copy = response.clone();
						void caches.open(CACHE).then((cache) => cache.put(request, copy));
					}
					return response;
				})
				.catch(() => (request.mode === 'navigate' ? caches.match('/200.html') : Response.error()));
		})
	);
});
