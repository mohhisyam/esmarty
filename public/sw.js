// Service worker fallback - VitePWA plugin will generate the real one in production
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', () => self.clients.claim());