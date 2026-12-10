// Service worker: caches the whole app on the first visit so it works with no internet.
// The VERSION and ASSETS lines are written by tools/sw_version.py. Do not edit them by hand.
// Run `python3 tools/sw_version.py` after any change to an app file.
/* BEGIN GENERATED */
const VERSION = "7ea3737205";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/about.css",
  "./css/app.css",
  "./css/cards.css",
  "./css/cat.css",
  "./css/content.css",
  "./css/dict.css",
  "./css/home.css",
  "./css/profile.css",
  "./css/shell.css",
  "./js/about.js",
  "./js/cards.js",
  "./js/cat.js",
  "./js/catart.js",
  "./js/charts.js",
  "./js/data.js",
  "./js/dict.js",
  "./js/dom.js",
  "./js/fx.js",
  "./js/greetings.js",
  "./js/home.js",
  "./js/main.js",
  "./js/nav.js",
  "./js/pawshape.js",
  "./js/pawtrail.js",
  "./js/personal.js",
  "./js/playful.js",
  "./js/prefs.js",
  "./js/present.js",
  "./js/profile.js",
  "./js/srs.js",
  "./js/tug.js",
  "./js/views.js",
  "./data/dialogues.json",
  "./data/grammar.json",
  "./data/greetings.json",
  "./data/speeches.json",
  "./data/units.json",
  "./data/vocab_groups.json",
  "./data/words.json",
  "./fonts/Amiri-Bold.ttf",
  "./fonts/Amiri-Regular.ttf",
  "./fonts/Inter-Variable.ttf",
  "./fonts/NotoNastaliqUrdu-Variable.ttf",
  "./icons/apple-touch-icon.png",
  "./icons/cat/cat-base.png",
  "./icons/cat/cat-paw.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];
/* END GENERATED */

const CACHE = `arabic-playbook-${VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => Promise.all(ASSETS.map(async (url) => {
      const res = await fetch(url, { cache: "reload" });   // skip the browser's HTTP cache so a new version never stores old files
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      await cache.put(url, res);
    }))).then(() => self.skipWaiting()));
});

// Remove caches of older versions
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("arabic-playbook-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()));
});

// Cache first. If a file is not cached yet, fetch it and keep it. Pages fall back to index.html.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === "navigate") return (await caches.match("./index.html")) || Response.error();
      return Response.error();
    }
  })());
});
