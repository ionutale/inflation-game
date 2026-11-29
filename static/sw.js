// A deliberately small service worker. Navigations are network-first so a new
// deploy appears on the next load; hashed assets are cache-first because their
// name changes when their bytes do; and the shell is cached so the game opens
// offline.
const CACHE = 'inflation-game-v2';
const SHELL = ['/200.html', '/manifest.webmanifest', '/icon.svg'];

self.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(SHELL))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
			.then(() => self.clients.claim())
	);
});

async function networkFirst(request) {
	const cache = await caches.open(CACHE);
	try {
		const response = await fetch(request);
		if (response.ok) void cache.put(request, response.clone());
		return response;
	} catch {
		return (await cache.match(request)) ?? (await cache.match('/200.html')) ?? Response.error();
	}
}

async function cacheFirst(request) {
	const cache = await caches.open(CACHE);
	const hit = await cache.match(request);
	if (hit) return hit;
	const response = await fetch(request);
	if (response.ok) void cache.put(request, response.clone());
	return response;
}

self.addEventListener('fetch', (event) => {
	const request = event.request;
	if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) return;

	// `sw.js` itself must never be served from the cache, or updates stall.
	if (new URL(request.url).pathname === '/sw.js') return;

	event.respondWith(
		request.mode === 'navigate' ? networkFirst(request) : cacheFirst(request)
	);
});
