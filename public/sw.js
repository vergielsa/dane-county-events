// Minimal service worker: makes the site installable as an app. It does NOT cache anything, so visitors always
// get the latest events and code straight from the network.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => { /* pass through to the network */ });
