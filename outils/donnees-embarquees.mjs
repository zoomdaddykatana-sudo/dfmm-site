// Application Android DFMM, session 6 (20/12/2026) : données publiques embarquées dans l'APK (contrainte 10).
// Lancé par app-android/preparer.sh au moment de la construction : lit, comme un visiteur non connecté
// (clé publishable de config.js), les réglages, les classements publiés, la saison active, l'agenda public,
// les matchs de l'équipe nationale et les tables de l'outil « Mon téléphone », puis écrit le fichier donné en argument.
// Au premier lancement sans Internet, js/app.js (semerCopiesEmbarquees) s'en sert comme copie locale.
// Rien de personnel : ce sont les lectures d'un visiteur, et l'agenda passe encore par agendaSansPerso dans l'application.
import { readFileSync, writeFileSync } from 'node:fs';

const sortie = process.argv[2];
const racine = process.argv[3] || '.';
if (!sortie) throw Error('Fichier de sortie manquant');
const config = readFileSync(racine + '/config.js', 'utf8');
const url = (config.match(/supabaseUrl:\s*'([^']+)'/) || [])[1];
const cle = (config.match(/supabasePublishableKey:\s*'([^']+)'/) || [])[1];
if (!url || !cle) throw Error('config.js illisible');

async function lire(chemin, corps) {
  const r = await fetch(url + '/rest/v1/' + chemin, {
    method: corps ? 'POST' : 'GET',
    headers: { apikey: cle, Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json' },
    body: corps ? JSON.stringify(corps) : undefined
  });
  if (!r.ok) throw Error(chemin + ' : réponse ' + r.status);
  return r.json();
}

const [parametres, pubs, saisons, agenda, equipe, puces, exigences, reglages, victoire, clans, cagnotte, pseudos] = await Promise.all([
  lire('parametres?select=*&order=section.asc,ordre.asc'),
  lire('publications?select=*&order=publie_le.desc'),
  lire('saisons?select=*&active=eq.true'),
  lire('rpc/agenda_public', {}),
  lire('rpc/equipe_publique', {}).catch(() => null),
  // Outil « Mon téléphone » (session 11) : tables publiques de la session 10, mêmes colonnes que js/app.js (chargerTelOutil).
  lire('tel_puces?select=id,nom,codes,coeurs,gpu,arm64,note_soc,nature_note,confiance_note').catch(() => null),
  lire('tel_exigences?select=type,niveau,valeur,statut&statut=eq.retenu').catch(() => null),
  lire('tel_reglages?select=id,categorie,profil,qualite,frequence,autres,justification,confiance,verifie').catch(() => null),
  // Toutes les pages publiques (22/12/2026).
  lire('rpc/equipe_derniere_victoire', {}).catch(() => null),
  lire('rpc/clans_publics', {}).catch(() => null),
  lire('rpc/cagnotte_publique', {}).catch(() => null),
  lire('rpc/pseudos_publies', {}).catch(() => null)
]);
// Pseudos actuels dans les classements publiés (migration 0097), comme pseudosActuels de js/app.js.
(pubs || []).forEach(p => ((p.contenu && p.contenu.categories) || []).forEach(c => [...(c.lignes || []), ...(c.laureats || [])].forEach(l => {
  const ps = (pseudos && pseudos[l.mat]) || l.pseudos; if (!ps || !ps.length) return;
  if (!l.alias) l.alias = l.nom;
  l.nom = ps[0]; if (l.pseudos) l.pseudos = ps;
})));
if (!Array.isArray(parametres) || !parametres.length) throw Error('Aucun réglage lu');
const donnees = {
  t: Date.now(),
  parametres,
  classements: { pubs: pubs || [], saisons: saisons || [] },
  agenda: { pub: agenda, eq: equipe ? { maintenant: equipe.maintenant, matchs: equipe.matchs || [] } : null },
  equipe, victoire, clans, cagnotte,
  telephones: puces && puces.length ? { puces, exigences: exigences || [], reglages: reglages || [] } : null
};
writeFileSync(sortie, JSON.stringify(donnees));
console.log('Données embarquées : ' + parametres.length + ' réglages, ' + donnees.classements.pubs.length
  + ' classements publiés, ' + ((agenda && agenda.evenements) || []).length + ' événements à l’agenda, ' + (puces || []).length + ' puces pour l’outil des téléphones.');
