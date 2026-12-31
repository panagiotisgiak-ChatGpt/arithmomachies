"use strict";

// Το cache είναι αποκλειστικά για το repository αυτής της εφαρμογής.
// Δεν πειράζει caches άλλων εφαρμογών του ίδιου GitHub Pages λογαριασμού.
const scope = self.registration.scope;
const prefix = "arithmomachies:" + scope + ":";
const CACHE = prefix + "v2-qr-725cdb1ad6";
const url = path => new URL(path, scope).href;
const ROOT = url("./");
const INDEX = url("./index.html");
const assetUrls = [
  ROOT, INDEX, url("./manifest.json"),
  url("./icon-192.png"), url("./icon-512.png"), url("./icon-maskable-512.png")
];
const known = new Set(assetUrls);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(assetUrls.map(path => new Request(path, {cache: "reload"})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const u = new URL(request.url);
  // Αφαιρούμε μόνο query/hash για έλεγχο των γνωστών αρχείων.
  const canonical = u.origin + u.pathname;
  if (!known.has(canonical)) return;
  if (request.mode === "navigate" && (canonical === ROOT || canonical === INDEX)) {
    // Δικτυακή έκδοση όταν υπάρχει σύνδεση, αποθηκευμένη όταν είμαστε offline.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (!response.ok) throw new Error("HTTP " + response.status);
        try {
          await Promise.all([
            cache.put(ROOT, response.clone()),
            cache.put(INDEX, response.clone())
          ]);
        } catch { /* Η αποτυχία ανανέωσης cache δεν εμποδίζει τη χρήση online. */ }
        return response;
      } catch {
        return (await cache.match(canonical)) || (await cache.match(INDEX)) || Response.error();
      }
    })());
  } else {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(canonical);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) {
        try { await cache.put(canonical, response.clone()); } catch {}
      }
      return response;
    })());
  }
});
