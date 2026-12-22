// Keeps the whole game on the device, so that it opens without a network.
// build.mjs fills in VERSION and FILES. Names of files contain a hash of what is in them.
const VERSION = "1427e5cf3e",
  FILES = ["./","fonts-965730ed45.css","back-ce620a5b1a.css","style-aa594426f0.css","app-a5d1031e5f.js","manifest.webmanifest","icon-192.png","icon-512.png","icon-full-512.png","apple-touch-icon.png"],
  PREFIX = "word-archive-",
  NAME = PREFIX + VERSION;

async function fetchNew(url) {
  const answer = await fetch(new Request(url, { cache: "reload" }));
  if (!answer.ok) throw new Error(url + " " + answer.status);
  // Right after a release the host may still hand out the page before it.
  if (url === "./" && !(await answer.clone().text()).includes(`data-site="${VERSION}"`))
    throw new Error("The page is of another version");
  return answer;
}
async function keep() {
  const cache = await caches.open(NAME);
  await Promise.all(
    FILES.map(async (url) => {
      // What did not change since the last version is not loaded again.
      const same = /-[0-9a-f]{10}\./.test(url) && (await caches.match(url));
      await cache.put(url, same || (await fetchNew(url)));
    }),
  );
}
self.addEventListener("install", (e) => e.waitUntil(keep()));
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(PREFIX) && name !== NAME) await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
// The player decides when a new version takes over.
self.addEventListener("message", (e) => {
  if (e.data === "update") self.skipWaiting();
});
self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  const page = request.mode === "navigate" && new URL(request.url).pathname === new URL(self.registration.scope).pathname;
  e.respondWith(
    (async () => {
      const cache = await caches.open(NAME);
      return (await cache.match(page ? "./" : request)) || fetch(request);
    })(),
  );
});
