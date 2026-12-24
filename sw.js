/* DFMM Community · service worker (application installable).
   Règle simple et sûre : on demande toujours d'abord au réseau ; la copie
   n'est utilisée que hors connexion. Seuls les fichiers du site sont gardés :
   jamais les échanges avec Supabase ni les données.
   « no-cache » (13/12/2026) : le navigateur redemande toujours au site si le fichier a changé
   (sinon GitHub Pages laisse resservir l'ancienne copie pendant 10 minutes, même après réactualisation). */
const VERSION = 'dfmm-audit-7';
const IMAGES = 'dfmm-images';   // affiches et logos gardés par js/app.js pour la lecture hors connexion
const FICHIERS = ['./', './index.html', './league-uv.html', './rejoindre-dfmm.html', './matchs-tournois.html', './mentions-legales.html', './guides.css', './config.js', './js/vendor/supabase-2.117.3.js', './fonts/dm-sans-latin.woff2', './js/ancien.js', './js/regles.js', './js/recherche.js', './js/app.js', './manifest.webmanifest',
  './icons/icone-192.png', './icons/raccourci-192.png', './icons/badge-96.png',
  './icons/icone-192.png?v=2', './icons/demarrage-512.png', './icons/icone-maskable-512.png?v=3', './icons/apple-touch-icon.png?v=3',
  './icons/logo-entete.webp', './icons/logo-complet.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(cles => Promise.all(cles.filter(k => k !== VERSION && k !== IMAGES).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Une page est gardée une seule fois, quelle que soit la partie après « ? » (audit du site, problème 11) ; les images gardent leur « ?v= ».
const cleCopie = req => {
  const u = new URL(req.url);
  if (req.mode !== 'navigate' && !/(\/|\.html)$/.test(u.pathname)) return req;
  u.search = ''; u.hash = '';
  return u.href;
};
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(rep => {
    if (rep.ok) { const copie = rep.clone(); caches.open(VERSION).then(c => c.put(cleCopie(req), copie)); }
    return rep;
  }).catch(() => caches.match(cleCopie(req)).then(r => r || caches.match('./index.html'))));
});

/* Rappels (migration 0020) : notification envoyée par la fonction « rappels », même site fermé.
   Le message ne contient jamais le code ni le mot de passe de la salle. */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { texte: e.data ? e.data.text() : '' }; }
  const titre = d.titre || 'DFMM Community';
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => {
    // Message de discussion alors que le site est à l'écran : relu tout de suite, notification sans son.
    const vus = /^disc/.test(d.tag || '') ? l.filter(c => c.visibilityState === 'visible') : [];
    vus.forEach(c => c.postMessage({ type: 'dfmm-message' }));
    return self.registration.showNotification(titre, {
      body: d.texte || '', tag: d.tag || 'league-uv', renotify: !vus.length, silent: !!vus.length, lang: 'fr',
      icon: './icons/icone-192.png', badge: './icons/badge-96.png', data: { url: d.url || './#evenements' }
    });
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const cible = new URL((e.notification.data && e.notification.data.url) || './#evenements', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(fen => {
    for (const f of fen) if (f.url.startsWith(self.registration.scope) && 'focus' in f) { f.navigate(cible).catch(() => {}); return f.focus(); }
    return self.clients.openWindow(cible);
  }));
});
