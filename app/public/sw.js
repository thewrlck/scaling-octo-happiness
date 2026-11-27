// Compatibility shim for browsers with a stale service-worker registration.
// Sats Agency does not use a service worker; unregister this scope if loaded.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(self.registration.unregister());
});
