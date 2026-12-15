/* Petite page de partage d'un événement (e/<n°>.html, migration 0047) : envoie le visiteur sur l'événement dans le site.
   Redirection en JavaScript exprès : Facebook et Messenger ne l'exécutent pas et lisent la vignette de la page. */
(function () {
  var m = /\/e\/(\d+)\.html$/.exec(location.pathname);
  location.replace('../' + (m ? '#agenda-e-' + m[1] : '#agenda'));
})();
