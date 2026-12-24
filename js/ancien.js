/* Navigateurs et moteurs web anciens (24/12/2026, décision de Katana) : chargé avant tout le reste, sans aucune écriture récente
   (ni « => » ni « const ») pour être lu partout.
   1. Fonctions absentes des moteurs 69 à 92, ajoutées seulement si elles manquent (l'écriture de js/app.js est convertie à la
      publication, outils/compacter.sh).
   2. Moteur trop vieux (moins de 69) : message en français à la place de l'écran noir.
   3. Site qui ne démarre pas (fichier absent ou abîmé) : message et bouton « Réessayer ». js/app.js pose window.dfmmPret. */
(function () {
  var w = window, d = document, appli = /\bDFMMAndroid\b/.test(navigator.userAgent);
  if (typeof globalThis === 'undefined') w.globalThis = w;
  if (!Object.fromEntries) Object.fromEntries = function (l) { var o = {}; Array.from(l).forEach(function (x) { o[x[0]] = x[1]; }); return o; };
  if (!Object.hasOwn) Object.hasOwn = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  [w.Element, w.Document, w.DocumentFragment].forEach(function (C) {
    if (C && !C.prototype.replaceChildren) C.prototype.replaceChildren = function () {
      while (this.lastChild) this.removeChild(this.lastChild);
      this.append.apply(this, arguments);
    };
  });
  if (w.crypto && !crypto.randomUUID && crypto.getRandomValues) crypto.randomUUID = function () {
    var o = crypto.getRandomValues(new Uint8Array(16)), t = '', i;
    o[6] = o[6] & 15 | 64; o[8] = o[8] & 63 | 128;
    for (i = 0; i < 16; i++) t += (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + (o[i] + 256).toString(16).slice(1);
    return t;
  };
  if (w.Blob && !Blob.prototype.arrayBuffer) Blob.prototype.arrayBuffer = function () { return new Response(this).arrayBuffer(); };

  function ecran(titre, lignes, bouton) {
    if (d.getElementById('ancien')) return;
    var z = d.createElement('div'), h = d.createElement('h1'), l = d.createElement('ol'), b;
    z.id = 'ancien'; z.setAttribute('role', 'alert');
    z.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:99999;overflow:auto;box-sizing:border-box;padding:48px 24px;background:#000;color:#fff;font:17px/1.5 system-ui,sans-serif';
    h.style.cssText = 'font-size:24px;line-height:1.25;margin:0 0 16px'; h.textContent = titre; z.appendChild(h);
    l.style.cssText = 'margin:0 0 24px;padding-left:24px';
    lignes.forEach(function (t) { var li = d.createElement('li'); li.style.margin = '0 0 8px'; li.textContent = t; l.appendChild(li); });
    z.appendChild(l);
    if (bouton) {
      b = d.createElement('button'); b.type = 'button'; b.textContent = 'Réessayer';
      b.style.cssText = 'min-height:48px;padding:0 24px;border:0;border-radius:8px;background:#E53935;color:#fff;font:600 17px system-ui,sans-serif';
      b.addEventListener('click', function () { location.reload(); }); z.appendChild(b);
    }
    d.body.appendChild(z);
  }
  var tropVieux = !Array.prototype.flat || !w.ResizeObserver || !w.Promise || !Promise.prototype.finally;
  if (tropVieux) {
    w.DFMM_ANCIEN = true;
    if (appli) ecran('Ton téléphone a besoin d’une mise à jour', [
      'Ouvre le Play Store.',
      'Cherche « Android System WebView », puis touche « Mettre à jour ».',
      'Fais la même chose pour « Google Chrome ».',
      'Ferme l’application, puis ouvre-la de nouveau.'], true);
    else ecran('Ton navigateur est trop ancien', [
      'Mets à jour ton navigateur (sur Android : Play Store, « Google Chrome », « Mettre à jour »).',
      'Ferme-le, puis reviens sur DFMM Community.'], true);
    return;
  }
  w.addEventListener('load', function () {
    setTimeout(function () {
      if (!w.dfmmPret) ecran(appli ? 'L’application n’a pas pu démarrer' : 'Le site n’a pas pu démarrer', [
        'Vérifie ta connexion Internet, puis touche « Réessayer ».',
        appli ? 'Si cela continue, ferme l’application, puis ouvre-la de nouveau.' : 'Si cela continue, reviens dans quelques minutes.'], true);
    }, 3000);
  });
})();
