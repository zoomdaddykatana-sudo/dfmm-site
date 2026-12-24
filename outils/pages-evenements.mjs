// Petites pages de partage des événements de l'agenda (décision de Katana du 15/12/2026, migration 0047).
// Lancé par GitHub (.github/workflows/pages-evenements.yml) toutes les 10 minutes environ : lit l'agenda public
// (même lecture qu'un visiteur, clé publishable de config.js) et écrit e/<n°>.html pour chaque événement non annulé.
// Chaque page porte les balises Open Graph (titre, date, vignette) que Facebook et Messenger lisent
// et les données structurées de l'événement (Event) pour Google,
// puis envoie le visiteur sur l'événement (js/aller-evenement.js). Rien de privé : ni adresse exacte, ni inscrits.
// Une page existante est gardée (lien déjà partagé) : un événement passé ou annulé s'ouvre sur l'agenda.
// Essai local : node outils/pages-evenements.mjs [fichier JSON imitant agenda_public]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://zoomdaddykatana-sudo.github.io/dfmm-site/';
const IMAGE_GENERALE = SITE + 'icons/og-dfmm-community-1200x630.jpg';
const ACT = { extraction: 'Extraction', detonation: 'Détonation', rencontre: 'Rencontre' };

const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function quand(iso) {
  const d = new Date(iso), fuseau = { timeZone: 'Indian/Antananarivo' };
  const jour = new Intl.DateTimeFormat('fr-FR', { ...fuseau, weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  const [h, m] = new Intl.DateTimeFormat('fr-FR', { ...fuseau, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d).split(':');
  return jour.replace(/^./, c => c.toUpperCase()) + ' à ' + h + ' h ' + m;
}
// Données structurées (schema.org Event) lues par Google : seulement ce que la page montre déjà au public.
export function donneesEvenement(e, url, image, desc) {
  const enVrai = e.activite === 'rencontre';
  return {
    '@context': 'https://schema.org', '@type': 'Event', '@id': url + '#evenement', url,
    name: String(e.titre ?? ''), description: desc, startDate: e.debut, inLanguage: 'fr', image: [image],
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/' + (enVrai ? 'Offline' : 'Online') + 'EventAttendanceMode',
    location: enVrai
      ? { '@type': 'Place', name: e.lieu || 'Madagascar', address: { '@type': 'PostalAddress', ...(e.lieu ? { streetAddress: e.lieu } : {}), addressCountry: 'MG' } }
      : { '@type': 'VirtualLocation', url: SITE + '#agenda-e-' + e.id },
    organizer: { '@type': 'Organization', '@id': SITE + '#organisation', name: 'DFMM Community', url: SITE }
  };
}
// « < » écrit \u003c : aucun titre ne peut fermer la balise <script> des données.
const jsonLd = d => JSON.stringify(d, null, 1).replace(/</g, '\\u003c');

export function pageEvenement(e, urlBase) {
  const url = SITE + 'e/' + e.id + '.html';
  const image = e.vignette ? urlBase + '/storage/v1/object/public/affiches/' + encodeURIComponent(e.vignette) : IMAGE_GENERALE;
  const desc = (ACT[e.activite] || 'Événement') + ' · ' + quand(e.debut) + ' (heure de Madagascar)'
    + (e.activite === 'rencontre' && e.lieu ? ' · ' + e.lieu : '') + ' · DFMM Community';
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(e.titre)} — DFMM Community</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="DFMM Community">
<meta property="og:title" content="${esc(e.titre)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">
${jsonLd(donneesEvenement(e, url, image, desc))}
</script>
<link rel="icon" href="../icons/icone-192.png">
<style>body{margin:0;background:#080A0A;color:#fff;font:16px system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center}a{color:#FF6B66}</style>
</head>
<body>
<p>${esc(e.titre)}<br><a href="../#agenda-e-${e.id}">Ouvrir l’événement sur DFMM Community</a></p>
<script src="../js/aller-evenement.js"></script>
</body>
</html>
`;
}

async function lireAgenda() {
  if (process.argv[2]) return JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const cfg = readFileSync(join(RACINE, 'config.js'), 'utf8');
  const url = /supabaseUrl:\s*'([^']+)'/.exec(cfg)[1], cle = /supabasePublishableKey:\s*'([^']+)'/.exec(cfg)[1];
  const rep = await fetch(url + '/rest/v1/rpc/agenda_public', { method: 'POST', headers: { apikey: cle, 'Content-Type': 'application/json' }, body: '{}' });
  if (!rep.ok) throw new Error('Lecture de l’agenda impossible : ' + rep.status + ' ' + (await rep.text()).slice(0, 200));
  return { urlBase: url, ...(await rep.json()) };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const a = await lireAgenda(), urlBase = a.urlBase || 'https://ijpbplzbjohfrqwnvrqv.supabase.co';
  const dossier = join(RACINE, 'e'); mkdirSync(dossier, { recursive: true });
  let n = 0;
  for (const e of a.evenements || []) {
    if (e.retire_le || !Number.isInteger(Number(e.id))) continue;
    const f = join(dossier, Number(e.id) + '.html'), html = pageEvenement(e, urlBase);
    if (existsSync(f) && readFileSync(f, 'utf8') === html) continue;
    writeFileSync(f, html); n++;
  }
  console.log(n + ' page(s) écrite(s) sur ' + (a.evenements || []).length + ' événement(s).');
}
