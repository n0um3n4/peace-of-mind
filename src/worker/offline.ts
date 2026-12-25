// Lets the app start without a connection.
//
// A service worker stands between the page and the network. This one fetches every file of the app when it is
// installed, and from then on it answers from that store.
//
// Every version has a store of its own. A new one is filled in the background and takes over once all pages of the
// old version are closed, so a page never gets files from two versions.

// tools/offline-plugin.ts writes these two in front of this file, after everything else has been built.
declare const VERSION: string;
declare const FILES: readonly string[];
declare const self: ServiceWorkerGlobalScope;

/** Everything a person publishes on github.io shares one set of stores, so ours have to be recognizable. */
const OURS = `peace-of-mind ${self.registration.scope} `;
const STORE = OURS + VERSION;

async function fillStore(): Promise<void> {
  const store = await caches.open(STORE);
  // `no-cache` makes the browser ask whether its own copy is still good, so nothing outdated ends up in here.
  await store.addAll(FILES.map((file) => new Request(file, { cache: 'no-cache' })));
}
async function dropOldStores(): Promise<void> {
  const names = await caches.keys();
  const old = names.filter((name) => name.startsWith(OURS) && name !== STORE);
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.clients.claim(); // also serve the page that installed us, without waiting for a reload
}
async function answer(request: Request): Promise<Response> {
  const store = await caches.open(STORE);
  return (await store.match(request, { ignoreSearch: true, ignoreVary: true })) ?? fetch(request);
}

self.addEventListener('install', (event) => event.waitUntil(fillStore()));
self.addEventListener('activate', (event) => event.waitUntil(dropOldStores()));
self.addEventListener('fetch', (event) => event.respondWith(answer(event.request)));
