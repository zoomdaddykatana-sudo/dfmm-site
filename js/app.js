/* DFMM Community : code de l'application (affichage, Supabase, Administration).
   Sorti de index.html le 13/12/2026 pour la règle de sécurité CSP (audit de décembre 2026, n° 12) :
   la page n'accepte plus aucun script écrit à l'intérieur, seulement des fichiers du site et la
   bibliothèque Supabase de jsDelivr. Chargé à la fin de index.html, après config.js et js/regles.js. */
(function () {
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function fD(d) { d = String(d || '').slice(0, 10); if (!L.validD(d)) return '—'; const p = d.split('-').map(Number); return JOURS[L.dow(d)] + ' ' + p[2] + ' ' + MOIS[p[1] - 1] + ' ' + p[0]; }
function fDc(d) { d = String(d || '').slice(0, 10); if (!L.validD(d)) return '—'; const p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
function fDT(dt) { if (!L.validDT(dt)) return '—'; return fDc(dt) + ' à ' + dt.slice(11, 13) + ' h ' + dt.slice(14, 16); }
function fN(v, dec) { if (v === null || v === undefined || v === '' || isNaN(Number(v))) return '—'; return Number(v).toLocaleString('fr-FR', dec ? { minimumFractionDigits: dec, maximumFractionDigits: dec } : { maximumFractionDigits: 2 }); }
function fV(kind, v) { return kind === 'MOST' ? fN(v) : fN(v, 2); }
const now = () => L.nowStr();
const note = (t, c) => '<div class="note' + (c ? ' ' + c : '') + '">' + t + '</div>';
// Page Facebook DFMM : c'est elle qui reçoit le code Messenger de l'inscription.
const PAGE_DFMM = 'https://www.facebook.com/share/1HwLd6ddVX/';
const lienPageDfmm = (txt, cls) => '<a href="' + PAGE_DFMM + '" target="_blank" rel="noopener"' + (cls ? ' class="' + cls + '"' : '') + '>' + (txt || 'page Facebook DFMM') + '</a>';

/* ---------------- Données ---------------- */
let ADMIN = false, PRET = false, PUB = null, ED = null, MODE = '';
const UI = { vue: 'accueil', admVue: 'bord', tab: 'parametres', tabRendu: '', grp: 'MOST', evF: 'tout', evOuvert: null, archive: '', clOuvert: {}, clTop10: {}, clSaison: '', clType: 'Provisoire', lotSaison: '', matchSaison: '', jMax: 100 };

/* ---------------- Interface générale ---------------- */
let toastT = 0;
// Les anciens libellés du serveur restent inchangés en base.
// Envoi ou lecture impossible faute d'Internet (application Android, session 4, 20/12/2026) : message simple pour le joueur.
const SANS_INTERNET = 'Disponible quand vous serez connecté.';
const RE_SANS_INTERNET = /Failed to fetch|NetworkError|Load failed|Network request failed|Failed to send a request|ERR_INTERNET_DISCONNECTED|fetch failed/i;
// Alertes de clans envoyées à l'administration : leurs outils sont dans Administration > Clans (22/12/2026).
const ALERTE_CLAN_ADMIN = /^Création de clan à examiner · |^Défi (à trancher|réglé par les deux camps) · | · (Le clan n’a plus de chef\. Nomme un chef|Le vice-chef a répondu à la demande de bannissement|Succession proposée, à examiner|Demande de bannissement à examiner)/;
function texteSysteme(texte) {
  if (typeof texte !== 'string') return texte;
  if (RE_SANS_INTERNET.test(texte)) return SANS_INTERNET;
  return texte.replace(/Mon compte → Clans/g, ALERTE_CLAN_ADMIN.test(texte) ? 'Administration → Clans' : 'Mon compte → Mon clan').replace(/seul Katana\b/g, 'seule l’administration')
    .replace(/Katana, organisateur de ce match/g, 'l’administration, organisatrice de ce match')
    .replace(/(^|[.!?]\s+)Katana\b/g, '$1L’administration')
    .replace(/\bKatana\b/g, 'l’administration');
}
function toast(msg, err) { const t = $('#toast'); t.textContent = err ? texteSysteme(String(msg)) : msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, err ? 7000 : 4000); }
function modal(titre, html, boutons, opts) {
  opts = opts || {}; MODE = opts.mode || '';
  const m = $('#modal'); m.dataset.mode = MODE; m.classList.toggle('large', !!opts.large); m.classList.toggle('don', opts.cls === 'don');
  $('#modal-t').textContent = titre; $('#modal-b').innerHTML = html;
  if (clanPage()) clanCouche();
  const f = $('#modal-f'); f.innerHTML = '';
  (boutons || []).forEach(b => {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'btn ' + (b.cls || ''); el.textContent = b.label; if (b.id) el.id = b.id;
    el.addEventListener('click', async () => {
      if (!b.onClick) { fermerModal(); return; }
      el.disabled = true; let r;
      try { r = await b.onClick(el); } finally { if (document.body.contains(el)) el.disabled = false; }
      if (r === true) fermerModal();
    });
    f.appendChild(el);
  });
  m.hidden = false; document.body.classList.add('modal-open'); $('#modal-b').scrollTop = 0;
}
// Croix ou Échap pendant la comparaison avec la capture : retour à la saisie, sans perdre les corrections.
function croixModal() { if (ED && ED.cmp) ACTIONS['ed-cmp-fin'](); else fermerModal(); }
function fermerModal() { if (MODE === 'editeur') editeurFerme(); if (MODE === 'performances-clan') $('#modal-b').replaceChildren(); $('#modal').hidden = true; document.body.classList.remove('modal-open'); MODE = ''; ED = null; if (clanPage()) clanCoucheFin(); }
/* Copie dans le presse-papiers : l'API moderne, sinon l'ancienne méthode (refusée dans l'application Android, 21/12/2026). */
async function copierTexte(t) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); return; } } catch (e) { /* ancienne méthode */ }
  const ta = document.createElement('textarea');
  ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;';
  document.body.appendChild(ta);
  let ok = false;
  try { ta.focus(); ta.select(); ta.setSelectionRange(0, t.length); ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  if (!ok) throw new Error('copie');
}
async function copier(ta) {
  try { await copierTexte(ta.value); toast('Copié dans le presse-papiers.'); }
  catch (e) { ta.focus(); ta.select(); toast('Copie automatique refusée : le texte est sélectionné, copiez-le à la main.', true); }
}
function modalTexte(titre, intro, texte) {
  modal(titre, '<p>' + intro + '</p><textarea id="cp-txt" class="msg-out" rows="10" readonly>' + esc(texte) + '</textarea>',
    [{ label: 'Fermer', cls: 'ghost' }, { label: 'Copier', onClick: async () => { await copier($('#cp-txt')); return false; } }]);
}
const v = id => { const el = document.getElementById(id); return el ? String(el.value).trim() : ''; };
const coche = id => { const el = document.getElementById(id); return !!(el && el.checked); };
const radio = n => { const el = document.querySelector('input[name="' + n + '"]:checked'); return el ? el.value : ''; };
const chk = c => '<ul class="chk">' + (c.B || []).map(x => '<li class="b">' + esc(x) + '</li>').join('') + (c.W || []).map(x => '<li class="w">' + esc(x) + '</li>').join('') + (c.OK || []).map(x => '<li class="o">' + esc(x) + '</li>').join('') + '</ul>';
const badge = (t, c) => '<span class="badge ' + (c || '') + '">' + esc(t) + '</span>';
function badgeStatut(s) { return badge(s, { 'Actif': 'g', 'Validé': 'g', 'Approuvée': 'g', 'Accepté': 'g', 'Acceptée': 'g', 'Suspendu': 'a', 'En attente': 'a', 'Précisions demandées': 'a', 'Brouillon': 'o', 'Retiré': 'o', 'Annulé': 'o', 'Annulée': 'o', 'Exclu': 'r', 'Invalidé': 'r', 'Refusée': 'r', 'Refusé': 'r' }[s] || 'o'); }

function rendre() {
  rendreChip();
  if (SB && PUBS.length && (ADMIN || PARAM.clans_actifs === true) && ['classements','activites','league-uv'].includes(UI.vue)) chargerLogosPublics();
  if (UI.vue === 'accueil') rendreAccueil();
  if (UI.vue === 'activites' || UI.vue === 'league-uv') rendreLeague();
  if (UI.vue === 'classements') rendreClassementsPublic();
  if (UI.vue === 'cagnotte') rendreCagnotte();
  if (UI.vue === 'admin') rendreAdmin();
  if (UI.vue === 'compte') rendreCompte();
  if (UI.vue === 'inscription') rendreInscription();
  if (UI.vue === 'evenements') rendreEvenements();
  if (UI.vue === 'equipe') rendreEquipe();
  if (UI.vue === 'agenda') rendreAgenda();
  if (UI.vue === 'clans') rendreClans();
  if (UI.vue === 'discussions') rendreDiscussions();
  if (UI.vue === 'briefing') rendreBriefing();
  if (UI.vue === 'reglement') majRegl();
  if (UI.vue === 'telephone') rendreTelephone();
  if (UI.vue === 'avis-appli') rendreAvisAppli();
  brMajPastille();
}
function rendreChip() {
  const s = (ADMIN && saisonActiveSB()) || (PUB && PUB.saison);
  const el = $('#saison-chip');
  if (s && s.nom) { el.hidden = false; el.innerHTML = (/^saison/i.test(s.nom) ? '' : 'Saison ') + '<b>' + esc(s.nom) + '</b>'; } else el.hidden = true;
}

/* ---------------- Pages publiques ---------------- */
function libPub(p) { return (p.type === 'Final' ? 'Classement final' : 'Classement provisoire n°' + p.numero) + ' · ' + (p.saison ? p.saison.nom + ' · ' : '') + 'publié le ' + fD(p.publie_le); }
function famille(c) { return c.label.replace(/^(MOST|BEST) /, ''); }
// Icônes originales des 6 familles de distinctions (style militaire, pas celles de l'éditeur du jeu).
const ICO_DIST = {
  Eliminator: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  Medic: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  Engineer: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  Objective: '<path d="M5 21V4h12l-2.5 4L17 12H5"/>',
  Tactician: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/>',
  Survivor: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'
};
const icoSvg = (d, t) => '<svg width="' + (t || 30) + '" height="' + (t || 30) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
// Accueil : 6 familles de distinctions ; dès qu'un classement est publié, le joueur en tête de chaque titre.
function rendreAccueil() {
  rendreChiffresAccueil(PUB && PUB.chiffres);
  rendreNombreClans();
  rendreAccueilMembre();
  afficherActualites();
  rendreVictoireAccueil();
}
async function rendreNombreClans() {
  const el = $('#home-clans');
  if (!SB || PARAM.clans_actifs !== true || !$('#home-chiffres').hidden) {
    el.hidden = true;
    return;
  }
  const { data:n, error } = await SB.rpc('nombre_clans_reconnus');
  el.hidden = !!error || !Number.isSafeInteger(n) || n < 0 || PARAM.clans_actifs !== true || !$('#home-chiffres').hidden;
  if (!el.hidden) el.textContent = n + (n === 1 ? ' clan reconnu' : ' clans reconnus') + ' par DFMM';
}
// Les quatre totaux doivent provenir ensemble de la source publique.
function rendreChiffresAccueil(chiffres) {
  const zone = $('#home-chiffres'), valeurs = $$('[data-total]', zone);
  zone.hidden = !chiffres || !valeurs.every(e => {
    const n = chiffres[e.dataset.total];
    return Number.isSafeInteger(n) && n >= 0;
  });
  valeurs.forEach(e => { e.textContent = zone.hidden ? '' : chiffres[e.dataset.total].toLocaleString('fr-FR'); });
}
// Distinctions (page LEAGUE UV).
function rendreBlocsLeague() {
  const p = PUB && PUB.pub;
  const tete = key => {
    const cp = p && p.categories ? p.categories.find(x => x.key === key) : null;
    if (!cp || !cp.laureats || !cp.laureats.length) return '';
    return cp.laureats.map(nomClasse).join(', ') + (cp.laureats.length > 1 ? ' (co-lauréats)' : '');
  };
  let h = '';
  ['Eliminator', 'Medic', 'Engineer', 'Objective', 'Tactician', 'Survivor'].forEach(f => {
    const cats = L.CATS.filter(c => (c.kind === 'SURV' ? 'Survivor' : famille(c)) === f);
    const lignes = cats.map(c => { const t = tete(c.key); return t ? '<div>' + (c.kind === 'MOST' ? 'MOST' : 'BEST') + ' : <b>' + t + '</b></div>' : ''; }).join('');
    h += '<div class="dist-t">' + icoSvg(ICO_DIST[f]) + '<b>' + f + '</b><span class="k">' + cats.map(c => c.kind === 'MOST' ? 'MOST' : 'BEST').join(' · ') + '</span>' + (lignes ? '<div class="tete">' + lignes + '</div>' : '') + '</div>';
  });
  $('#home-board').innerHTML = h + (p ? '<p class="mute small" style="grid-column:1/-1;margin:2px 0 0">En tête : ' + esc(libPub(p)) + '. <a href="#classements">Voir les classements complets</a></p>' : '');
}
function rendreAccueilMembre() {
  $('.hm-invitation').hidden = !!SESSION;
}
// Pages « Activités » et « LEAGUE UV » (DFMM Community, étape 2) : rien de nouveau dans la base,
// le prochain match vient de la même fonction que la page Événements.
let LG_SEQ = 0;
function rendreLeague() {
  const s = PUB && PUB.saison, nom = s && s.nom ? ((/^saison/i.test(s.nom) ? '' : 'Saison ') + s.nom) : '';
  const t1 = $('#act-saison'); if (t1) t1.textContent = nom || 'Ligue';
  const t2 = $('#lg-saison'); if (t2) t2.textContent = 'LEAGUE UV' + (nom ? ' · ' + nom : '');
  const cg = $('#lg-cagnotte'), nc = $('#nav-cagnotte'); if (cg && nc) cg.hidden = nc.hidden;
  if (UI.vue !== 'league-uv') return;
  rendreBlocsLeague();
  const ecrire = d => {
    const t = $('#lg-rdv-t'), dd = $('#lg-rdv-d'); if (!t || !dd) return;
    const pr = d && (d.jours || []).find(j => j.statut === 'prevu');
    if (!pr) { t.textContent = d ? 'Aucun match prévu pour le moment' : '—'; dd.textContent = ''; return; }
    t.textContent = jourTxt(pr.debut) + ' · ' + (pr.carte || 'carte à confirmer');
    const ouv = Number(PARAM.salle_ouverture_min);
    dd.innerHTML = (ouv > 0 ? 'Salle ouverte ' + ouv + ' min avant · ' : '') + 'code et mot de passe sur le site · <a href="#evenements">Événements</a>';
  };
  ecrire(EVT);
  if (!SB || !PRET) return;
  const n = ++LG_SEQ;
  SB.rpc('prochains_evenements').then(({ data, error }) => {
    if (n !== LG_SEQ || UI.vue !== 'league-uv' || error || !data) return;
    EVT = data; ecrire(data);
  });
}
function reglesSite() { try { return L.regles(PARAM); } catch (e) { return null; } }
function heureTxt(h) { return String(h).replace(':', ' h ').replace(/ h 00$/, ' h'); }
// Jours et heures des matchs de l'administration (Paramètres > Calendrier, migration 0055 : une heure par jour).
// « le mercredi à 20 h 30 et le dimanche à 15 h » ; sansHeure : « le mercredi et le dimanche ».
function calendrierTxt(sansHeure) {
  const j1 = JOURS[PARAM.calendrier_jour_1], j2 = JOURS[PARAM.calendrier_jour_2];
  const h1 = PARAM.calendrier_heure, h2 = PARAM.calendrier_heure_2 || h1;
  const un = (j, h) => 'le ' + j + (!sansHeure && h ? ' à ' + heureTxt(h) : '');
  if (!j1) return 'deux fois par semaine';
  return !j2 || j1 === j2 ? un(j1, h1) : un(j1, h1) + ' et ' + un(j2, h2);
}
function pubAffichee() {
  if (UI.archive) { const a = PUBS.find(p => String(p.id) === String(UI.archive)); if (a) return a; }
  return PUB && PUB.pub || null;
}
function defCat(c, p) {
  if (c.kind === 'MOST') return 'Total de la saison';
  if (c.kind === 'BEST') return 'Moyenne par match · au moins ' + p.seuil + ' match(s)';
  return 'Morts par match · au moins ' + p.seuil + ' match(s) et score moyen ≥ ' + fN(p.q1, 2);
}
// Pseudo affiché partout (décision du 22/12/2026) : l'alias choisi par le joueur suit en petit, seulement s'il est différent.
const aliasDiff = (alias, nom) => alias && L.normPseudo(alias) !== L.normPseudo(nom) ? alias : '';
const sousNoms = l => (l.pseudos || []).filter(x => x && x !== l.nom).concat(aliasDiff(l.alias, l.nom) ? ['alias ' + l.alias] : []);
function carteCl(c, p, toutes) {
  const lignes = toutes ? c.lignes : c.lignes.slice(0, 10);
  const nbL = (c.laureats || []).length;
  const tete = !nbL ? '<p class="mute small" style="margin:0">Aucun joueur éligible.</p>' : nbL > 1 ? '<p class="mute small" style="margin:0">Égalité parfaite en tête : ' + nbL + ' co-lauréats, titre partagé.</p>' : '';
  let h = '<div class="cl-card"><header><div><h3>' + esc(c.label) + '</h3><p class="def">' + esc(defCat(c, p)) + '</p></div>' + (nbL > 1 ? badge('Co-lauréats', 'g') : nbL ? badge(p.type === 'Final' ? 'Lauréat' : 'En tête', 'g') : badge(c.statut, 'o')) + '</header>';
  if (!lignes.length) return h + '<div class="vide-cl">' + tete + '</div></div>';
  h += (tete ? '<div style="padding:8px 14px">' + tete + '</div>' : '') + '<div class="scroll"><table><thead><tr><th>Rang</th><th>Joueur</th><th class="r">' + (c.kind === 'MOST' ? 'Total' : 'Moyenne') + '</th><th class="r">Matchs</th></tr></thead><tbody>';
  lignes.forEach(l => {
    const ps = sousNoms(l);
    const rk = l.hc ? '<span class="rk hc" title="Hors concours : figure à titre indicatif, sans titre ni lot">HC</span>' : '<span class="rk">' + l.rang + (l.egal ? '=' : '') + '</span>';
    h += '<tr class="' + (l.hc ? 'hc' : l.rang === 1 && nbL ? 'lead1' : '') + '"><td>' + rk + '</td><td><b>' + esc(l.nom) + '</b><div class="dim small">' + esc(l.mat) + (l.hc ? ' · hors concours' : '') + (ps.length ? ' · ' + esc(ps.join(', ')) : '') + '</div></td><td class="num">' + fV(c.kind, l.val) + '</td><td class="num">' + l.n + '</td></tr>';
  });
  return h + '</tbody></table></div>' + (lignes.some(l => l.hc) ? '<p class="dim small" style="padding:6px 14px;margin:0">HC : hors concours, à titre indicatif (ni titre ni lot).</p>' : '') + '</div>';
}
// « 12 joueur(s) classé(s) + 1 hors concours » (anciennes publications : pas de nb_hc).
function nbClasses(p, mot) { return p.nb_joueurs + ' joueur(s)' + (mot ? ' ' + mot : '') + (p.nb_hc ? ' + ' + p.nb_hc + ' hors concours' : ''); }
// Classements (refonte du 06/12/2026) : un onglet par groupe (MOST, BEST Survivor, BEST), un titre dépliable par distinction :
// fermé, il montre la place du membre connecté (en vert) ou, pour un visiteur, le joueur en tête ; ouvert, le top 3 puis « Voir le top 10 ».
const ICO_FAM = { elim: 'Eliminator', med: 'Medic', ing: 'Engineer', obj: 'Objective', tac: 'Tactician', morts: 'Survivor' };
const GRP_EXPL = { MOST: () => 'MOST = total de la saison. Récompense l’assiduité.', SURV: p => 'BEST Survivor = morts par match · au moins ' + p.seuil + ' match(s) et score moyen ≥ ' + fN(p.q1, 2) + '.', BEST: p => 'BEST = moyenne par match · au moins ' + p.seuil + ' match(s).' };
function rangTxt(l) { return l.hc ? 'HC' : l.rang + (l.rang === 1 ? 'er' : 'e') + (l.egal ? '=' : ''); }
// Score avec son unité (demande de Katana du 12/12/2026) : MOST = total de la saison, BEST = moyenne par match, BEST Survivor = morts par match.
function valUnite(kind, v) { return fV(kind, v) + ' ' + (kind === 'MOST' ? 'au total' : kind === 'SURV' ? 'mort(s) par match' : 'de moyenne'); }
function accCl(c, p, mat) {
  const nbL = (c.laureats || []).length, k = c.key, ouvert = !!UI.clOuvert[k], top10 = !!UI.clTop10[k];
  const titre = c.kind === 'SURV' ? c.label : c.label.replace(/^(MOST|BEST) /, '');
  const moi = mat ? (c.lignes || []).find(l => l.mat === mat) : null, tete = (c.lignes || []).find(l => !l.hc);
  const resume = moi ? '<span class="cl-moi">' + rangTxt(moi) + '</span> ' + nomClasse(moi) + ' <span class="mute">· ' + valUnite(c.kind, moi.val) + '</span>'
    : mat ? '<span class="mute">Pas encore classé' + (tete ? ' · en tête : ' + nomClasse(tete) : '') + '</span>'
    : tete ? '<span class="cl-moi">' + rangTxt(tete) + '</span> ' + nomClasse(tete) + ' <span class="mute">· ' + valUnite(c.kind, tete.val) + '</span>' : '<span class="mute">Aucun joueur éligible</span>';
  let h = '<section class="cl-acc' + (ouvert ? ' ouvert' : '') + '" data-k="' + esc(k) + '"><button type="button" class="cl-acc-t" data-act="cl-ouvrir" data-k="' + esc(k) + '" aria-expanded="' + ouvert + '"><span class="cl-ico">' + icoSvg(ICO_DIST[ICO_FAM[(L.CATS.find(x => x.key === c.key) || {}).fam]] || ICO_DIST.Eliminator, 26) + '</span><span class="cl-acc-n"><b>' + esc(titre) + '</b><span class="cl-res">' + resume + '</span></span>' + ICO_CHEV.replace('class="chev"', 'class="chev cl-chev"') + '</button><div class="cl-acc-c">';
  const lignes = (c.lignes || []).slice(0, 10);
  const moiApres = moi && lignes.indexOf(moi) < 0;   // membre classé après le top 10 (ex. 27e) : sa ligne est ajoutée en dessous
  const info = !nbL ? 'Aucun joueur éligible.' : nbL > 1 ? 'Égalité parfaite en tête : ' + nbL + ' co-lauréats, titre partagé.' : '';
  h += '<p class="cl-def">' + esc(defCat(c, p)) + (info ? ' · ' + esc(info) : '') + '</p>';
  if (lignes.length) {
    const ligneTr = (l, cls) => {
      const ps = sousNoms(l);
      const rk = l.hc ? '<span class="rk hc" title="Hors concours : figure à titre indicatif, sans titre ni lot">HC</span>' : '<span class="rk">' + rangTxt(l) + '</span>';
      return '<tr class="' + [l.hc ? 'hc' : l.rang === 1 && nbL ? 'lead1' : '', cls, mat && l.mat === mat ? 'cl-moi-l' : ''].join(' ').trim() + '"><td>' + rk + '</td><td><b>' + nomClasse(l) + '</b><div class="dim small">' + esc(l.mat) + ' · ' + l.n + ' match(s)' + (l.hc ? ' · hors concours' : '') + (ps.length ? ' · ' + esc(ps.join(', ')) : '') + '</div></td><td class="num">' + fV(c.kind, l.val) + '<div class="dim small">' + (c.kind === 'MOST' ? 'total' : c.kind === 'SURV' ? 'morts/match' : 'moyenne') + '</div></td></tr>';
    };
    h += '<table class="cl-tab"><tbody>' + lignes.map((l, i) => ligneTr(l, i >= 3 ? 'cl-plus' : '')).join('')
      + (moiApres ? '<tr class="cl-sep"><td colspan="3">…</td></tr>' + ligneTr(moi, '') : '') + '</tbody></table>';
    if (lignes.length > 3) h += '<button type="button" class="cl-top10" data-act="cl-top10" data-k="' + esc(k) + '">' + (top10 ? 'Voir seulement le top 3' : 'Voir le top 10') + '</button>';
    if (lignes.some(l => l.hc)) h += '<p class="dim small cl-def">HC : hors concours, à titre indicatif (ni titre ni lot).</p>';
  }
  return h + '</div></section>';
}
function rendreClassementsPublic() {
  const p = pubAffichee();
  $('#cl-meta').innerHTML = p ? esc(libPub(p)) + '. Matchs terminés avant le ' + fDT(p.coupure) + ' : ' + p.nb_matchs + ' match(s), ' + nbClasses(p, 'classé(s)') + '.' + (p.type !== 'Final' ? ' Réclamations en privé jusqu’au ' + fDT(p.recours_jusqu) + '.' : '') : 'Aucun classement publié pour le moment. Le premier classement provisoire sera publié un dimanche, après les premiers matchs validés.';
  const arch = PUBS.slice();
  $('#cl-pub').innerHTML = p ? '<span class="badge plein">' + (p.type === 'Final' ? 'FINAL' : 'PROVISOIRE') + '</span> <span class="mute">Publié le ' + (p.publie_le ? fD(p.publie_le) : '—') + '</span>' + (arch.length > 1 ? ' <button type="button" class="lien cl-autre" data-act="cl-archives">Afficher un autre classement</button>' : '') : '';
  $('#cl-archives').innerHTML = arch.length > 1 ? '<label class="lab" for="cl-arch">Afficher un autre classement</label><select id="cl-arch" style="max-width:420px;margin-bottom:14px"><option value="">Dernier classement publié</option>' + arch.map(a => '<option value="' + esc(a.id) + '"' + (UI.archive === a.id ? ' selected' : '') + '>' + esc(libPub(a)) + '</option>').join('') + '</select>' : '';
  if (UI.archive && arch.length > 1) $('#cl-archives').hidden = false;
  $$('#cl-seg button').forEach(b => { b.classList.toggle('on', b.dataset.grp === UI.grp); b.setAttribute('aria-selected', b.dataset.grp === UI.grp); });
  const mat = SESSION && MOI && MOI.matricule ? matTxt(MOI.matricule) : '';
  $('#cl-expl').innerHTML = p ? esc(GRP_EXPL[UI.grp](p)) + ' ' + (mat ? 'Ta place s’affiche en vert sur chaque titre ; ouvre un titre pour voir le top 3.' : 'Ouvre un titre pour voir le top 3.') : '';
  $('#cl-expl').hidden = !p;
  if (!p) { $('#cl-body').innerHTML = '<div class="cl-card"><div class="vide-cl">Les classements apparaîtront ici après la première publication.</div></div>'; return; }
  const cats = (p.categories || []).filter(c => c.kind === UI.grp);
  if (!Object.keys(UI.clOuvert).length && cats[0]) UI.clOuvert[cats[0].key] = true;   // premier titre ouvert à l'arrivée
  $('#cl-body').innerHTML = cats.map(c => accCl(c, p, mat)).join('');
  $$('#cl-body .cl-acc').forEach(x => x.classList.toggle('top10', !!UI.clTop10[x.dataset.k]));
}

/* ---------------- Formulaire d’inscription ---------------- */
// Alias stable (décisions de Katana du 22/12/2026, migration 0099) : texte validé par Katana, ne pas le changer sans lui.
const AIDE_ALIAS = 'Le nom sous lequel la communauté te connaît, même si tu changes de pseudo dans le jeu. Ne mets ni ton pseudo de jeu actuel, ni ton vrai nom complet.';
// Règles de l'alias expliquées au joueur (demande de Katana du 22/12/2026, ticket : migration 0100) : à l'inscription, puis au moment de changer.
const POURQUOI_ALIAS = '<li>Dans le jeu, chacun peut changer de pseudo. L’alias, lui, reste : c’est lui qui permet de te reconnaître.</li><li>Si tout le monde changeait souvent d’alias, on ne saurait plus qui est qui.</li><li>Deux alias qui se ressemblent sont interdits : personne ne peut se faire passer pour toi.</li>';
const ALIAS_PRIS = 'Cet alias n’est pas disponible : il est déjà pris ou ressemble trop à celui d’un autre membre. Choisis-en un autre.';
const DEM = {
  inscription: { lab: 'Inscription', sous: 'Rejoindre DFMM Community', intro: 'Toutes les informations sont obligatoires. Tu pourras rejoindre un clan après validation de ton inscription. Préparez aussi une capture de votre profil de jeu montrant votre pseudo et votre UID. Votre UID et votre adresse e-mail sont vérifiés automatiquement ; après l’envoi, vous recevrez un code à envoyer à la page DFMM sur Messenger depuis le compte Facebook indiqué.', rappel: 'Joignez à votre message une capture de votre profil de jeu montrant clairement votre pseudo et votre UID.', champs: [
    { k: 'nom_reel', lab: 'Nom et prénom (réels)', t: 'text', req: 1, court: 'Nom et prénom' },
    { k: 'nom_gamer', lab: 'Alias dans la communauté', t: 'text', req: 1, aide: () => AIDE_ALIAS, court: 'Alias' },
    { k: 'email', lab: 'E-mail', t: 'email', req: 1, court: 'E-mail' },
    { k: 'date_naissance', lab: 'Date de naissance', t: 'date', req: 1, court: 'Date de naissance' },
    { k: 'genre', lab: 'Genre', t: 'radio', opts: ['Homme', 'Femme', 'Préfère ne pas le dire'], req: 1, court: 'Genre' },
    { k: 'facebook', lab: 'Lien de ton profil Facebook', t: 'text', req: 1, ph: 'https://facebook.com/…', court: 'Facebook' },
    { k: 'pseudo', lab: 'Pseudo exact en jeu', t: 'text', req: 1, court: 'Pseudo en jeu' },
    { k: 'uid', lab: 'UID Delta Force', t: 'text', req: 1, mode: 'numeric', court: 'UID' },
    { k: 'residence', lab: 'Lieu de résidence', t: 'radio', opts: ['Madagascar', 'Étranger'], req: 1, court: 'Résidence' },
    { k: 'province', lab: 'Province', t: 'select', opts: L.PROVINCES.map(p => p.p), req: 1, si: x => x.residence === 'Madagascar', court: 'Province' },
    { k: 'zone', lab: 'Dans la province', t: 'radio', opts: ['Ville principale', 'Périphérie'], req: 1, si: x => x.residence === 'Madagascar', aide: x => x.province ? 'Ville principale : ' + x.province + '.' : '', court: 'Zone' },
    { k: 'pays', lab: 'Pays de résidence', t: 'text', req: 1, si: x => x.residence === 'Étranger', court: 'Pays' },
    { k: 'comprend_mg', lab: 'Comprends-tu le malgache ?', t: 'radio', opts: ['Oui', 'Non'], req: 1, aide: () => 'Critère essentiel.', court: 'Comprend le malgache' },
    { k: 'parle_mg', lab: 'Parles-tu le malgache ?', t: 'radio', opts: ['Oui', 'Non'], req: 1, aide: () => 'Information seulement, non bloquante (le créole est accepté).', court: 'Parle le malgache' },
    { k: 'origine_mg', lab: 'Je suis de nationalité ou d’origine malgache.', t: 'check', req: 1, court: 'Nationalité ou origine malgache' },
    { k: 'acc_dfmm', lab: 'J’ai lu et j’accepte le règlement de la communauté DFMM.', t: 'check', req: 1, court: 'Règlement DFMM accepté' },
    { k: 'acc_uv', lab: 'J’ai lu et j’accepte le règlement de la LEAGUE UV.', t: 'check', req: 1, court: 'Règlement LEAGUE UV accepté' },
    { k: 'acc_donnees', lab: 'J’accepte que mes informations servent à gérer DFMM Community et ses activités.', t: 'check', req: 1, court: 'Traitement des données accepté',
      apres: '<p class="small"><a href="#reglement" data-act="voir-donnees">Lire « Données personnelles »</a> : ce qui est gardé, pourquoi, qui peut le voir, combien de temps, et comment demander l’effacement.</p>' },
    { k: 'acc_approbation', lab: 'Je comprends que mon inscription doit être approuvée par l’organisation.', t: 'check', req: 1, court: 'Approbation comprise' }
  ], verif: x => x.comprend_mg === 'Non' ? 'Comprendre le malgache est un critère essentiel : cette inscription ne pourrait pas être acceptée.' : (x.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email) ? 'Adresse e-mail invalide.' : (x.uid && !L.uidValide(x.uid) ? 'UID invalide : il ne contient que des chiffres (de 5 à 25).' : '')) }
};
function champHtml(f, val, px) {
  px = px || 'f-'; const id = px + f.k, x = val[f.k], etoile = f.req ? ' <span class="dim">*</span>' : '';
  if (f.t === 'check') return '<div class="fld full" data-k="' + f.k + '"><label class="coche"><input type="checkbox" id="' + id + '"' + (x ? ' checked' : '') + '><span>' + esc(f.lab) + etoile + '</span></label>' + (f.apres || '') + '</div>';
  let h = '<div class="fld' + (f.t === 'radio' || f.t === 'textarea' ? ' full' : '') + '" data-k="' + f.k + '"><label class="lab" for="' + id + '">' + esc(f.lab) + etoile + '</label>';
  if (f.t === 'radio') h += '<div class="choix">' + f.opts.map((o, i) => '<label><input type="radio" name="' + id + '" value="' + esc(o) + '"' + (x === o ? ' checked' : '') + (i === 0 ? ' id="' + id + '"' : '') + '> ' + esc(o) + '</label>').join('') + '</div>';
  else if (f.t === 'select') h += '<select id="' + id + '"><option value="">Choisir…</option>' + f.opts.map(o => '<option' + (x === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
  else if (f.t === 'textarea') h += '<textarea id="' + id + '" rows="3">' + esc(x || '') + '</textarea>';
  else h += '<input type="' + f.t + '" id="' + id + '" value="' + esc(x || '') + '"' + (f.ph ? ' placeholder="' + esc(f.ph) + '"' : '') + (f.mode ? ' inputmode="' + f.mode + '"' : '') + (f.t === 'email' ? ' autocomplete="email"' : '') + '>';
  return h + '<div class="dim small aide"></div></div>';
}
function lireChamps(champs, px) {
  px = px || 'f-'; const o = {};
  champs.forEach(f => {
    const id = px + f.k;
    if (f.t === 'check') o[f.k] = coche(id);
    else if (f.t === 'radio') o[f.k] = radio(id);
    else o[f.k] = v(id);
  });
  return o;
}
function majVisibilite(champs, px, conteneur) {
  const o = lireChamps(champs, px);
  champs.forEach(f => {
    const w = conteneur.querySelector('.fld[data-k="' + f.k + '"]'); if (!w) return;
    w.hidden = !!(f.si && !f.si(o));
    const a = w.querySelector('.aide'); if (a) a.textContent = f.aide ? f.aide(o) : '';
  });
  return o;
}
function verifierChamps(champs, o) {
  const manq = champs.filter(f => f.req && !(f.si && !f.si(o)) && (f.t === 'check' ? !o[f.k] : !String(o[f.k] || '').trim())).map(f => f.court || f.lab);
  return manq.length ? 'À compléter : ' + manq.join(', ') + '.' : '';
}

/* ---------------- Brouillons des formulaires ----------------
   Une zone marquée data-brouillon="nom" garde ce qui y est tapé sur cet appareil (localStorage),
   pour ne pas tout ressaisir après avoir quitté la page. Jamais les mots de passe ni les fichiers.
   Effacé à l'envoi réussi, à la déconnexion, par le bouton « Effacer mes réponses », ou après BROUILLON_JOURS jours. */
const BROUILLON_JOURS = 7, BR_PREFIXE = 'dfmm-brouillon|';
const brQui = () => (SESSION && SESSION.user && SESSION.user.id) || 'visiteur';
const brCle = nom => BR_PREFIXE + brQui() + '|' + nom;
function brChamps(zone) {
  return Array.from(zone.querySelectorAll('input, select, textarea')).filter(el => (el.id || el.name) && ['password', 'file', 'hidden', 'button', 'submit'].indexOf(el.type) < 0);
}
function garderBrouillon(zone) {
  const val = {};
  brChamps(zone).forEach(el => {
    if (el.type === 'radio') { if (el.checked) val['r:' + el.name] = el.value; }
    else if (el.type === 'checkbox') val[el.id] = el.checked;
    else if (el.id) val[el.id] = el.value;
  });
  try { localStorage.setItem(brCle(zone.dataset.brouillon), JSON.stringify({ t: Date.now(), v: val })); } catch (e) { /* stockage indisponible : sans conséquence */ }
}
function lireBrouillon(nom) {
  try {
    const o = JSON.parse(localStorage.getItem(brCle(nom)) || 'null');
    if (!o || !o.v) return null;
    if (Date.now() - o.t > BROUILLON_JOURS * 86400000) { localStorage.removeItem(brCle(nom)); return null; }
    return o.v;
  } catch (e) { return null; }
}
function oublierBrouillon(nom) { try { localStorage.removeItem(brCle(nom)); } catch (e) { /* rien */ } }
function oublierBrouillonsDe(qui) {
  try { Object.keys(localStorage).filter(k => k.indexOf(BR_PREFIXE + qui + '|') === 0).forEach(k => localStorage.removeItem(k)); } catch (e) { /* rien */ }
}
function nettoyerBrouillons() {
  try {
    Object.keys(localStorage).filter(k => k.indexOf(BR_PREFIXE) === 0).forEach(k => {
      let o = null; try { o = JSON.parse(localStorage.getItem(k)); } catch (e) { o = null; }
      if (!o || Date.now() - o.t > BROUILLON_JOURS * 86400000) localStorage.removeItem(k);
    });
  } catch (e) { /* rien */ }
}
// Remet les réponses gardées dans une zone qui vient d'apparaître ; signale si quelque chose a été remis.
function remettreBrouillon(zone) {
  if (zone.dataset.brRemis) return;
  zone.dataset.brRemis = '1';
  const val = lireBrouillon(zone.dataset.brouillon); if (!val) return;
  let remis = 0, dernier = null;
  brChamps(zone).forEach(el => {
    if (el.type === 'radio') { const r = val['r:' + el.name]; if (r !== undefined && (el.value === r) !== el.checked) { el.checked = el.value === r; remis++; dernier = el; } }
    else if (el.type === 'checkbox') { if (el.id in val && el.checked !== !!val[el.id]) { el.checked = !!val[el.id]; remis++; dernier = el; } }
    else if (el.id in val && el.value !== val[el.id]) { el.value = val[el.id]; remis++; dernier = el; }
  });
  if (!remis) return;
  const det = zone.closest('details') || zone.querySelector('details'); if (det) det.open = true;
  const n = document.createElement('div'); n.className = 'br-note';
  n.innerHTML = note('Vos réponses précédentes ont été remises (gardées sur cet appareil seulement). Le mot de passe et les captures ne sont jamais gardés : ajoutez-les à nouveau. <button class="btn sm ghost" type="button" data-act="br-effacer">Effacer mes réponses</button>');
  zone.insertBefore(n, zone.firstChild);
  if (dernier) dernier.dispatchEvent(new Event('change', { bubbles: true }));
}
function brZones(racine) {
  if (!racine || racine.nodeType !== 1) return [];
  const l = Array.from(racine.querySelectorAll('[data-brouillon]'));
  if (racine.matches('[data-brouillon]')) l.unshift(racine);
  return l;
}
['input', 'change'].forEach(t => document.addEventListener(t, e => {
  const z = e.target.closest && e.target.closest('[data-brouillon]');
  if (z && z.dataset.brRemis) garderBrouillon(z);
}));
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => brZones(n).forEach(remettreBrouillon)))).observe(document.documentElement, { childList: true, subtree: true });
nettoyerBrouillons();
function effacerBrouillonUI(b) {
  const z = b.closest('[data-brouillon]'); if (!z) return;
  if (!confirm('Effacer toutes les réponses de ce formulaire ?')) return;
  oublierBrouillon(z.dataset.brouillon);
  brChamps(z).forEach(el => {
    if (el.type === 'radio' || el.type === 'checkbox') el.checked = el.defaultChecked;
    else if (el.tagName === 'SELECT') { const i = Array.from(el.options).findIndex(o => o.defaultSelected); el.selectedIndex = i < 0 ? 0 : i; }
    else el.value = el.defaultValue;
  });
  const nt = z.querySelector('.br-note'); if (nt) nt.remove();
  const p = brChamps(z)[0]; if (p) p.dispatchEvent(new Event('change', { bubbles: true }));
  oublierBrouillon(z.dataset.brouillon);   // l'événement ci-dessus a regardé le formulaire vide : rien à garder
}

/* ---------------- Administration ---------------- */
const TABS_ACTIFS = ['parametres', 'inscriptions', 'demandes', 'membres', 'disponibilites', 'calendrier', 'creneaux', 'matchs', 'classements', 'lots', 'cagnotte', 'messages', 'actualites', 'litiges', 'sanctions', 'saison', 'cartes', 'acces', 'sauvegarde', 'journal', 'statistiques', 'telephones', 'clans', 'clans-creations', 'clans-defis', 'clans-reglages'];
const TABS = [['parametres', 'Paramètres'], ['acces', 'Accès des joueurs'], ['inscriptions', 'Inscriptions'], ['demandes', 'Demandes'], ['membres', 'Membres'], ['clans', 'Liste des clans'], ['clans-creations', 'Créations de clans'], ['clans-defis', 'Défis à trancher'], ['clans-reglages', 'Réglages des clans'], ['disponibilites', 'Disponibilités'], ['calendrier', 'Calendrier'], ['creneaux', 'Créneaux'], ['matchs', 'Matchs'], ['classements', 'Classements'], ['lots', 'Titres et lots'], ['cagnotte', 'Cagnotte'], ['statistiques', 'Statistiques'], ['journal', 'Journal'], ['messages', 'Messages'], ['actualites', 'Actualités'], ['litiges', 'Litiges'], ['sanctions', 'Sanctions'], ['saison', 'Saison'], ['cartes', 'Cartes disponibles'], ['telephones', 'Téléphones'], ['sauvegarde', 'Sauvegarde']];
function compteurTab(k) {
  if (k === 'inscriptions') return ADM.nbInsc;
  if (k === 'sauvegarde') return ADM.sauvegardeEnRetard ? 1 : 0;
  if (k === 'acces') return ADM.vsAlerte ? 1 : 0;
  if (k === 'demandes') return ADM.nbDem || 0;
  if (k === 'clans') return ADM.clans?.directions || 0;
  if (k === 'clans-creations') return ADM.clans?.dossiers || 0;
  if (k === 'clans-defis') return ADM.clans?.defis || 0;
  if (k === 'creneaux') return ADM.nbCreneaux || 0;
  if (k === 'matchs') return ADM.nbMatchs || 0;
  if (k === 'sanctions') return ADM.nbContest || 0;
  if (k === 'litiges') return ADM.nbDossiers || 0;
  if (k === 'messages') return ADM.nbMessages || 0;
  if (k === 'cagnotte') return ADM.nbDons || 0;
  return 0;
}
function rendreAdmin() {
  const att = $('#adm-attente');
  if (!ADMIN) { att.hidden = false; $('#adm').hidden = true; att.innerHTML = PRET ? 'Accès réservé à l’organisation. <a href="#compte">Connectez-vous</a> avec le compte administrateur.' : 'Vérification de l’accès…'; return; }
  if (TABS_ACTIFS.indexOf(UI.tab) < 0) { UI.tab = TABS_ACTIFS[0]; UI.tabRendu = ''; }
  att.hidden = true; $('#adm').hidden = false;
  dessinerOnglets();
  // Refonte de l’administration : tableau de bord (#admin), page d’une rubrique (#admin-r-joueurs…) ou onglet (#admin-membres…).
  const vue = UI.admVue || 'tab', estTab = vue === 'tab';
  $('#adm').className = 'adm-vue-' + vue.replace(/:.*/, '');
  $('#adm-bord-lien').classList.toggle('on', vue === 'bord');
  $('#adm-tete').innerHTML = teteAdmin(vue);
  $('#adm-onglet').hidden = !estTab;
  const pg = $('#adm-page');
  if (!estTab) { pg.hidden = false; rendrePageAdmin(); return; }
  pg.hidden = true; pg.innerHTML = '';
  const T = TAB[UI.tab];
  if (UI.tabRendu !== UI.tab) { $('#adm-shell').innerHTML = T.shell ? T.shell() : ''; UI.tabRendu = UI.tab; if (T.apres) T.apres(); if (T.charger) T.charger(); }
  $('#adm-body').innerHTML = T.body ? T.body() : '';
  if (['parametres', 'clans-reglages'].includes(UI.tab)) chargerHistorique();
}
function rendrePageAdmin() {
  const pg = $('#adm-page'); if (!pg || pg.hidden) return;
  pg.innerHTML = UI.admVue === 'bord' ? tableauDeBord() : pageRubrique(UI.admVue.slice(4));
  if (UI.admVue === 'bord') chargerSemaineAdmin();
}
const TAB = {};

/* ----- Membres ----- */
function formMotif(req, lab) { return '<label class="lab" for="a-motif">' + (lab || 'Motif') + (req ? ' <span class="dim">*</span>' : '') + '</label><textarea id="a-motif" rows="2"></textarea><div id="a-err" class="err"></div>'; }
function erreurA(t) { $('#a-err').textContent = t; return false; }
// Actions de fiche, réutilisées par l’onglet Demandes (dem = demande d’origine, pre = valeurs pré-remplies)
/* ----- Demandes des membres ----- */
/* ----- Matchs ----- */
function reduireImage(file, max, q, compression) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
      cv.toBlob(b => {
        if (!b) return rej(new Error('conversion impossible'));
        if (!compression || b.size <= compression.seuil) return res(b);
        // Repartir du même canevas pour éviter de recompresser un JPEG déjà dégradé.
        cv.toBlob(leger => res(leger && leger.size < b.size ? leger : b), 'image/jpeg', compression.qualite);
      }, 'image/jpeg', q);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image illisible')); };
    img.src = url;
  });
}
function extraireJSON(t) { const a = String(t).indexOf('{'), b = String(t).lastIndexOf('}'); return a >= 0 && b > a ? String(t).slice(a, b + 1) : t; }

/* ----- Titres et lots ----- */
/* ----- Journal ----- */
/* ----- Sauvegarde ----- */
function csv(rows, cols) { const q = x => { x = x == null ? '' : typeof x === 'object' ? JSON.stringify(x) : String(x); return /[;"\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }; return '﻿' + [cols.join(';')].concat(rows.map(r => cols.map(c => q(r[c])).join(';'))).join('\r\n'); }
/* ---------------- Actions ---------------- */
const ACTIONS = {
  'fermer-modal': () => croixModal(),
  
  
  
  
  
  
  
  
  'deconnexion': () => seDeconnecter(),
  'br-effacer': b => effacerBrouillonUI(b),
  'param-enregistrer': b => enregistrerParam(b.dataset.k),
  'cartes-enregistrer': () => enregistrerCartes(),
  'lien-creer': b => creerLien(b),
  'lien-copier': () => copier($('#l-lien')),
  
  
  
};
/* ---------------- Recherche rapide (demande de Katana du 09/12/2026) ----------------
   Loupe dans l’en-tête (ou Ctrl+K, ou « / » sur ordinateur) : on écrit quelques lettres, même avec des fautes
   (« cal », « calandrier », « anuler match »), et on va directement à la bonne page. Rien n’est lu dans la base :
   la liste ne contient que les pages et réglages que la personne connectée peut déjà ouvrir. */
const SYN_TAB = {
  parcours: 'historique ancienneté départ quitter exclusion bannir bannissement lever retour',
  annuaire: 'annuaire clans chercher province mode prioritaire guerre extraction détonation recrutement ouvert tag',
  chercheurs: 'annuaire joueurs je cherche un clan invitations',
  effectif: 'direction chef vice-chef capitaine recrue fondateur nommer succession exclure bannissement',
  espace: 'discussion dirigeants disponibilité jouer compétitions rencontres publier général événements',
  recrutement: 'postuler inviter candidature invitation partager parcours recrutement conditions retirer refuser accepter',
  inscriptions: 'approuver refuser nouveau joueur nouveaux membres code messenger uv dossier',
  demandes: 'deuxieme compte second compte changement pseudo retrait effacement',
  membres: 'chercher joueur joueurs pseudo alias nom gamer fiche matricule dfmm statut hors concours liste suspendu',
  disponibilites: 'sondage horaires heures dispo disponibilite quand jouer',
  acces: 'mot de passe oublie mdp reinitialiser lien volsever connexion',
  calendrier: 'annuler match date reporter report carte rotation code salle mercredi samedi administration heure 16h',
  creneaux: 'match libre matchs libres annuler declares organisateur supprimer captures',
  matchs: 'valider validation capture captures lecture claude saisir resultat resultats editeur exception verifier',
  litiges: 'litige convocation en attente contestation 48h',
  sanctions: 'sanction avertissement suspension suspendre exclure contester',
  classements: 'publier classement provisoire final coupure verifier pseudos',
  statistiques: 'stats chiffres moyenne meilleurs joueurs pseudo matricule gamer',
  lots: 'titres lots distinctions laureats recompenses pass deluxe',
  cagnotte: 'dons don mvola confirmer sms argent',
  messages: 'message messagerie ecrire repondre conversation',
  actualites: 'annonce annonces news actualite',
  saison: 'saison aurora dates fin debut',
  parametres: 'reglages reglage options configuration',
  cartes: 'carte cartes indisponible bug jouable craque ascension faille',
  telephones: 'telephone telephones portable puce puces processeur soc snapdragon helio dimensity mediatek exigences minimum recommande reglages graphiques application apk compatibilite note',
  clans: 'clan chef effectif succession interim bannissement',
  'clans-creations': 'examiner dossier valider refus derogation creation clan',
  'clans-defis': 'litige defi amical appel trancher clan',
  'clans-reglages': 'parametres reglage options clan delai limite',
  sauvegarde: 'backup drive telecharger json semaine',
  journal: 'historique qui a fait quoi'
};
// Tâches courantes de Katana : une phrase qui mène au bon onglet.
const TACHES_ADM = [
  ['Annuler un match de l’administration', 'calendrier', 'annuler date mercredi samedi'],
  ['Reporter un match de l’administration', 'calendrier', 'reporter report carte manquante'],
  ['Code et mot de passe de la salle', 'calendrier', 'code salle mdp'],
  ['Annuler un match libre', 'creneaux', 'annuler libre'],
  ['Valider un match', 'matchs', 'valider captures lecture'],
  ['Approuver une inscription', 'inscriptions', 'approuver nouveau joueur'],
  ['Mot de passe oublié d’un joueur', 'acces', 'mdp lien reinitialiser'],
  ['Publier le classement', 'classements', 'publier provisoire final'],
  ['Confirmer un don', 'cagnotte', 'don mvola sms'],
  ['Faire la sauvegarde de la semaine', 'sauvegarde', 'sauvegarde drive'],
  ['Écrire à un joueur', 'messages', 'message ecrire'],
  ['Sanctionner un joueur', 'sanctions', 'avertissement suspension'],
  ['Ajouter un clan', 'clans', 'creer nouveau clan chef'],
  ['Changer le chef d’un clan', 'clans', 'nommer chef succession interim']
];
function entreesRecherche() {
  const E = [], co = !!SESSION, aj = (titre, chemin, mots, cible, poids) => E.push(Object.assign({ titre, chemin, mots, poids: poids || 0 }, cible));
  aj('Accueil', 'Site', 'debut page principale', { hash: '#accueil' });
  aj('Classements', 'Site', 'classement rang provisoire final most best haavk gti', { hash: '#classements' });
  aj('Événements', 'Site', 'prochains matchs calendrier rotation carte date heure agenda match libre', { hash: '#evenements' });
  // Pages de DFMM Community (ajoutées après le 09/12/2026).
  aj('Activités', 'Site', 'activite activites community dfmm', { hash: '#activites' });
  aj('LEAGUE UV', 'Site', 'league uv ligue competition', { hash: '#league-uv' });
  if (!$('#nav-agenda').hidden) aj('Agenda', 'Site', 'agenda evenement evenements tournoi squad extraction detonation inscription', { hash: '#agenda' });
  if (!$('#nav-agenda').hidden) aj('Rencontres', 'Agenda', 'rencontre rencontres fete soiree en vrai presentiel lieu sortie', { hash: '#agenda-f-rencontre' });
  if (!$('#nav-discussions').hidden) aj('Discussions', 'Site', 'discussion discussions chat groupe message messages', { hash: '#discussions' });
  if (co) aj('Liste des joueurs', 'Discussions', 'liste joueurs membres inscrits pseudo pseudos copier alias nom gamer uid inviter ami amis', { hash: '#discussions-joueurs' });
  if (co) aj('Salle de briefing', 'Discussions', 'briefing brief reunion meeting vocal voix appel audio carte strategie strat commandants capitaines dessin phase phases calque calques tracer tracage zones frontieres', { hash: '#briefing' });
  aj('Équipe nationale', 'Site', 'equipe nationale selection match 7g', { hash: '#equipe' });
  aj('Joueurs de l’équipe nationale', 'Équipe nationale', 'chercher joueur joueurs pseudo equipe fiches', { hash: '#equipe-joueurs' });
  aj('Rejoindre l’équipe nationale', 'Équipe nationale', 'rejoindre criteres entrer equipe', { hash: '#equipe-rejoindre' });
  aj('Rencontres jouées', 'Équipe nationale', 'rencontres jouees resultats victoire scrim manches affiches archives equipe', { hash: '#equipe' });
  if (!$('#nav-cagnotte').hidden) aj('Cagnotte', 'Site', 'don dons mvola lots pass deluxe argent soutenir communaute', { hash: '#cagnotte' });
  aj('Règlement', 'Site', 'regles regle chapitres', { hash: '#reglement' });
  aj('Processus', 'Site', 'comment ca marche etapes qui fait quoi', { hash: '#processus' });
  if (!DANS_APK && PARAM.apk_annonce === true) aj('Application Android', 'Site', 'application appli apk android telecharger installer telephone compatibilite hors ligne', { hash: '#appli' });
  if (DANS_APK && !MODE_BULLE) aj('Mon téléphone', 'Application', 'telephone processeur puce ram memoire stockage ecran compatibilite cpu gpu', { hash: '#telephone' });
  if (DANS_APK && !MODE_BULLE) aj('Test de l’application', 'Application', 'avis test pilote probleme bug signaler retour application', { hash: '#avis-appli' });
  $$('#toc button[data-goto]').forEach(b => aj(b.textContent.replace(/^\s*\d+\.?\s*/, '').replace(/\s+/g, ' ').trim(), 'Règlement', 'chapitre', { chap: b.dataset.goto }, -4));
  if (ADMIN || PARAM.clans_actifs === true) {
    aj('Clans', 'Site', 'clan équipe team trouver rejoindre postuler recrutement', { hash:'#clans' });
    aj('Annuaire des clans', 'Clans', SYN_TAB.annuaire, { hash:'#clans' });
  }
  if (!co) {
    aj('Se connecter', 'Mon compte', 'connexion login mot de passe compte', { hash: '#compte' });
    aj('S’inscrire', 'Site', 'inscription inscrire rejoindre creer compte', { hash: '#inscription' });
  } else {
    aj('Mon compte', 'Site', 'profil moi compte', { hash: '#compte' });
    if ((ADMIN || PARAM.clans_actifs === true) && MOI && MOI.matricule && MOI.statut === 'actif') {
      aj('Joueurs qui cherchent un clan', 'Mon compte › Mon clan', SYN_TAB.chercheurs, { annuaire:'joueurs' });
    }
    if (ADMIN || PARAM.clans_actifs === true) aj('Effectif et rôles', 'Mon compte › Mon clan', SYN_TAB.effectif, { hash:'#compte-clans' });
    if (ADMIN || PARAM.clans_actifs === true) aj('Création de clan', 'Mon compte', 'demander dossier confirmation fondateur remplacer suivi', { hash:'#compte-clans' });
    if (ADMIN || PARAM.clans_actifs === true) aj('Candidatures et invitations', 'Mon compte › Mon clan', SYN_TAB.recrutement, { hash:'#compte-clans' });
    if (ADMIN || PARAM.clans_actifs === true) aj('Mon parcours', 'Mon compte › Mon clan', SYN_TAB.parcours, { hash:'#compte-clans' });
    if (ADMIN || PARAM.clans_actifs === true) aj('Performances LEAGUE UV', 'Mon compte › Mon clan', 'classement interne statistiques affiliés', { hash:'#compte-clans' });
    if (ADMIN || PARAM.clans_actifs === true) aj('Défis et amicaux', 'Mon compte › Mon clan', 'défi privé ouvert match amical résultats chefs vice-chefs interclans', { hash:'#compte-clans' });
    if (ADMIN || PARAM.clans_actifs === true) aj('Mon espace', 'Mon compte › Mon clan', SYN_TAB.espace, { hash:'#compte-clans' });
    Object.keys(SOUS_COMPTE).forEach(k => aj(SOUS_COMPTE[k], 'Mon compte', { clans: 'clan chef adhésion rejoindre bannissement' + (ADMIN || PARAM.clans_actifs ? ' fiche logo tag fondation effectif rôles vice-chef capitaine recrue successeur fondateur' : ''), comptes: 'pseudo uid deuxieme compte actif changer', demandes: 'suivi demarche attente', 'matchs-libres': 'declarer organiser match capture envoyer league', dispos: 'sondage horaires dispo disponibilite', messages: 'ecrire administration message', notifs: 'alertes cloche notification', 'notifs-reglages': 'push téléphone alertes rappels préférences', infos: 'profil donnees informations mot de passe mdp changer retrait quitter effacement' }[k] || '', { hash: '#compte-' + k }));
  }
  if (ADMIN) {
    aj('Cartes et phases', 'Salle de briefing', 'tfh cyclone cracked craqué trench lines lignes tranchées tracer icônes objets artillerie modifier ajouter', { hash: '#briefing-cartes' });
    aj('Tableau de bord', 'Administration', 'admin accueil a faire rappels', { hash: '#admin' }, 2);
    ADM_GRP.forEach(g => aj(g.t, 'Administration › rubrique', g.tabs.map(libTab).join(' '), { hash: '#admin-r-' + g.k }));
    TABS.filter(t => TABS_ACTIFS.indexOf(t[0]) >= 0).forEach(([k, lib]) => aj(lib, 'Administration › ' + grpDe(k).t, ((ADM_TAB_INFO[k] || [])[1] || '') + ' ' + (SYN_TAB[k] || ''), { hash: '#admin-' + k, sous: (ADM_TAB_INFO[k] || [])[1] || '' }, 3));
    TACHES_ADM.forEach(([t, k, m]) => aj(t, 'Administration › ' + grpDe(k).t + ' › ' + libTab(k), m, { hash: '#admin-' + k }, 1));
    PARAMS.filter(p => p.cle !== 'cartes_indisponibles_motif').forEach(p => aj(p.libelle || p.cle, p.section === 'Clans' ? 'Clans › Réglages' : 'Paramètres › ' + (p.section || ''), String(p.cle).replace(/_/g, ' ') + ' reglage parametre', p.cle === 'cartes_indisponibles' ? { hash: '#admin-cartes' } : { hash: p.section === 'Clans' ? '#admin-clans-reglages' : '#admin-parametres', param: p.cle }, -2));
  }
  return E;
}
const CH = { E: [], res: [], sel: 0 };
const SUGG_ADM = ['Tableau de bord', 'Calendrier', 'Matchs', 'Inscriptions', 'Paramètres'];
const SUGG = ['Événements', 'Classements', 'Règlement', 'Mon compte', 'Se connecter'];
function ouvrirRecherche() {
  const z = $('#cherche'); if (!z) return;
  CH.joueurs = [...joueursPublies().values()];
  CH.E = entreesRecherche(); CH.sel = 0;
  z.hidden = false;
  const q = $('#cherche-q'); q.value = ''; rendreRecherche();
  setTimeout(() => q.focus(), 0);
}
function fermerRecherche() { const z = $('#cherche'); if (z) z.hidden = true; }
function rendreRecherche() {
  const q = ($('#cherche-q') || {}).value || '', z = $('#cherche-res'); if (!z) return;
  if (!q.trim()) {
    const noms = ADMIN ? SUGG_ADM : SUGG;
    CH.res = noms.map(n => CH.E.find(e => e.titre === n)).filter(Boolean);
  } else {
    const pages = RECH.chercher(q, CH.E, 8);
    const trouve = RECH.filtreJoueur(q);
    const joueurs = CH.joueurs.filter(m => trouve(m.mat, m.nom, m.alias, ...m.pseudos)).slice(0, 4)
      .map(m => ({ titre: m.nom + ' · ' + matTxt(m.mat), chemin: 'Classements publiés', sous: sousNoms(m).join(', '), joueur: m }));
    CH.res = pages.slice(0, 8 - joueurs.length).concat(joueurs);
  }
  CH.sel = Math.min(CH.sel, Math.max(0, CH.res.length - 1));
  z.innerHTML = (q.trim() ? '' : '<p class="surtitre">RACCOURCIS</p>')
    + (CH.res.length ? CH.res.map((e, i) => '<button type="button" class="cherche-r' + (i === CH.sel ? ' on' : '') + '" role="option" aria-selected="' + (i === CH.sel) + '" data-act="cherche-aller" data-i="' + i + '"><b>' + esc(e.titre) + '</b><span>' + esc(e.chemin + (e.sous ? ' · ' + e.sous : '')) + '</span></button>').join('')
      : '<p class="cherche-vide">Rien trouvé pour « ' + esc(q.trim()) + ' ». Essaie un autre mot (par exemple : calendrier, match, cagnotte, règlement).</p>');
}
function allerRecherche(e) {
  if (!e) return;
  fermerRecherche();
  if (e.annuaire) return ouvrirAnnuaireJoueurs();
  if (e.joueur) {
    const m = e.joueur;
    modal('Joueur des classements publiés', '<p><b><span data-profil-clan="' + matTxt(m.mat) + '"></span>' + esc(m.nom) + '</b>' + (sousNoms(m).length ? ' · ' + esc(sousNoms(m).join(' · ')) : '')
      + '</p><input readonly id="mat-copie" aria-label="Matricule" value="' + esc(matTxt(m.mat)) + '">',
      [{ label: 'Fermer', cls: 'ghost' }, { label: 'Copier le matricule', onClick: () => copier($('#mat-copie')) }]);
    afficherClansProfils($('#modal-b'));
    return;
  }
  if (e.chap) { ouvrirChap(e.chap); return; }
  if (location.hash === e.hash) router(); else location.hash = e.hash;
  if (e.param) {
    // La ligne du réglage dans Paramètres : on y descend et on l’entoure un instant.
    let n = 0;
    const essai = () => {
      const b = document.querySelector('[data-act="param-enregistrer"][data-k="' + e.param + '"]'), tr = b && b.closest('tr');
      if (tr) { tr.scrollIntoView({ block: 'center' }); tr.classList.add('cherche-flash'); setTimeout(() => tr.classList.remove('cherche-flash'), 2500); return; }
      if (++n < 20) setTimeout(essai, 150);
    };
    setTimeout(essai, 50);
  }
}
ACTIONS['cherche-ouvrir'] = () => ouvrirRecherche();
ACTIONS['cherche-fermer'] = () => fermerRecherche();
ACTIONS['cherche-aller'] = b => allerRecherche(CH.res[Number(b.dataset.i)]);
document.addEventListener('input', e => { if (e.target.id === 'cherche-q') { CH.sel = 0; rendreRecherche(); } });
document.addEventListener('click', e => { if (e.target.id === 'cherche') fermerRecherche(); });   // clic à côté de la fenêtre
document.addEventListener('keydown', e => {
  const z = $('#cherche'); if (!z) return;
  if (z.hidden) {
    const t = e.target, saisie = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if (((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) || (e.key === '/' && !saisie && $('#modal').hidden)) { e.preventDefault(); ouvrirRecherche(); }
    return;
  }
  if (e.key === 'Escape') { e.preventDefault(); fermerRecherche(); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (CH.res.length) { CH.sel = (CH.sel + (e.key === 'ArrowDown' ? 1 : CH.res.length - 1)) % CH.res.length; rendreRecherche(); const o = $('#cherche-res .cherche-r.on'); if (o) o.scrollIntoView({ block: 'nearest' }); } return; }
  if (e.key === 'Enter' && e.target.id === 'cherche-q') { e.preventDefault(); allerRecherche(CH.res[CH.sel]); }
});

/* ---------------- Navigation et démarrage ---------------- */
const VUES = ['accueil', 'activites', 'league-uv', 'agenda', 'clans', 'discussions', 'briefing', 'classements', 'cagnotte', 'reglement', 'processus', 'evenements', 'equipe', 'inscription', 'compte', 'admin', 'telephone', 'appli', 'avis-appli'];
function router() {
  const h = (location.hash || '').slice(1);
  let vue = h, t = '';
  if (h.indexOf('admin-') === 0) { vue = 'admin'; t = h.slice(6); }
  UI.compteSous = '';
  if (h.indexOf('compte-') === 0) { vue = 'compte'; UI.compteSous = h.slice(7); }
  const eqAvant = UI.eqSous;
  UI.eqSous = '';
  if (h.indexOf('equipe-') === 0) { vue = 'equipe'; UI.eqSous = h.slice(7); }
  const agAvant = UI.agSous;
  UI.agSous = '';
  if (h.indexOf('agenda-') === 0) { vue = 'agenda'; UI.agSous = h.slice(7); }
  const clAvant = UI.clanId;
  UI.espaceAvant = UI.vue === 'compte' && UI.sousPrec === 'clans';
  UI.clanId = '';
  if (h.indexOf('clans-') === 0) { vue = 'clans'; UI.clanId = /^\d{1,15}$/.test(h.slice(6)) ? h.slice(6) : '0'; }
  const diAvant = UI.diSous;
  UI.diSous = '';
  if (h.indexOf('discussions-') === 0) { vue = 'discussions'; UI.diSous = h.slice(12); }
  const brAvant = UI.brSous;
  UI.brSous = '';
  if (h.indexOf('briefing-') === 0) { vue = 'briefing'; UI.brSous = h.slice(9); }
  if (estVisiteur() && (vue !== 'briefing' || !/^\d*$/.test(UI.brSous))) {
    vue = 'briefing'; UI.brSous = '';
  }
  if (vue === 'telephone' && (!DANS_APK || MODE_BULLE)) vue = 'accueil';   // outil du téléphone : application seulement, jamais sur le site
  if (vue === 'avis-appli' && (!DANS_APK || MODE_BULLE)) vue = 'accueil';   // test de l'application : application seulement (session 13)
  if (vue === 'appli' && DANS_APK) vue = 'accueil';   // page d'aide pour installer l'APK : sur le site seulement
  if (vue === 'participer') vue = 'inscription';   // ancienne adresse de la page retirée : on garde la redirection
  if (VUES.indexOf(vue) < 0) vue = 'accueil';
  const chg = UI.vue !== vue || UI.sousPrec !== UI.compteSous || (vue === 'equipe' && eqAvant !== UI.eqSous) || (vue === 'agenda' && agAvant !== UI.agSous) || (vue === 'clans' && clAvant !== UI.clanId) || (vue === 'discussions' && diAvant !== UI.diSous) || (vue === 'briefing' && brAvant !== UI.brSous);
  UI.sousPrec = UI.compteSous;
  if (chg && vue === 'evenements') UI.evOuvert = null;
  if (chg && vue === 'reglement') UI.chap = '';
  // Fluidité (demande de Katana du 20/12/2026) : un onglet déjà ouvert s'affiche tout de suite avec sa dernière copie,
  // puis se met à jour en arrière-plan (plus d'écran « Chargement… » à chaque changement d'onglet).
  if (chg && vue === 'equipe' && UI.vue !== 'equipe') rafraichirEnFond(EQ, 'pub', chargerEquipe, 'equipe', rendreEquipe, '#eq-zone');
  if (chg && vue === 'discussions' && !UI.diSous) rafraichirEnFond(DI, 'liste', chargerDiscussions, 'discussions', rendreDiscussions, '#di-zone');
  if (!(vue === 'briefing' && UI.brSous && UI.brSous !== 'cartes') && BR.id) brQuitterSalle();   // salle de briefing quittée : plus de direct (la voix continue)
  if (chg && vue === 'briefing' && (!UI.brSous || UI.brSous === 'cartes') && !BR.prom && BR.preparation !== 'en cours') {
    // Préparation des cartes à reprendre : liste relue d'abord, comme avant. Sinon : copie affichée tout de suite.
    if (BR.avertissement) { BR.liste = null; BR.preparation = null; BR.avertissement = null; }
    else rafraichirEnFond(BR, 'liste', chargerBriefing, 'briefing', rendreBriefing, '#br-zone');
  }
  if (chg && vue === 'agenda' && UI.vue !== 'agenda') rafraichirEnFond(AG, 'pub', chargerAgenda, 'agenda', rendreAgenda, '#ag-zone');   // agenda relu à chaque arrivée, sans attente
  if (chg) { clansNaviguer(vue, clAvant); espaceQuitter(vue); }
  UI.vue = vue;
  if (vue === 'admin') UI.admVue = !t ? 'bord' : t.indexOf('r-') === 0 && ADM_GRP.some(g => g.k === t.slice(2)) ? 'rub:' + t.slice(2) : 'tab';
  if (t && TAB[t] && TABS_ACTIFS.indexOf(t) >= 0 && UI.tab !== t) { UI.tab = t; UI.tabRendu = ''; }
  const admT = vue === 'admin' ? t || '' : null;
  if (admT !== UI.admPrec && clansAdmin()) UI.tabRendu = '';   // rubrique Clans : toujours relue à l'arrivée
  UI.admPrec = admT;
  $$('.view').forEach(s => { s.hidden = s.dataset.view !== vue; });
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === vue || (vue === 'processus' && a.dataset.nav === 'reglement') || (vue === 'inscription' && a.dataset.nav === 'compte') || (vue === 'league-uv' && a.dataset.nav === 'activites') || (vue === 'evenements' && a.dataset.nav === 'agenda') || (vue === 'briefing' && a.dataset.nav === 'discussions')));
  VUES.forEach(x => document.body.classList.toggle('vue-' + x, x === vue));
  rendre();
  if (chg) window.scrollTo(0, 0);
  if (chg && vue === 'clans') clansPlacer(clAvant);
  // Page Inscription : relit les réglages à chaque ouverture (jamais de copie périmée).
  if (chg && vue === 'inscription' && SB && PRET) chargerParametres().then(() => { rendreBandeau(); if (UI.vue === 'inscription') rendreInscription(); });
  // Page Cagnotte : total et contributeurs relus à chaque ouverture.
  if (chg && vue === 'cagnotte' && SB && PRET) chargerCagnotte().then(() => { if (UI.vue === 'cagnotte') rendreCagnotte(); });
}
// Champ en cours de saisie dans la zone : on ne la redessine pas (le texte tapé et le curseur restent).
function saisieDans(z) { const a = document.activeElement; return !!(z && a && z.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); }
// Relit les données d'un onglet sans effacer la copie affichée ; en cas de panne réseau, la copie reste.
// Sans copie (premier passage), rien à faire : l'onglet charge et affiche « Chargement… » comme avant.
function rafraichirEnFond(o, champ, charger, vue, rendreFn, zone) {
  if (!o[champ] || o.prom || !PRET) return;
  const ancien = o[champ], h = location.hash;
  o.prom = charger().catch(() => {}).then(() => {
    o.prom = null;
    if (!o[champ] || o.err) { o[champ] = ancien; o.err = ''; if ('panne' in o) o.panne = false; }
    if (UI.vue === vue && location.hash === h && !saisieDans($(zone))) rendreFn();
  });
}
function lierEvenements() {
  window.addEventListener('hashchange', router);
  window.addEventListener('popstate', clansRetour);
  lierClans();
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (a) { const H = ACTIONS[a.dataset.act]; if (H) { e.preventDefault(); H(a, e); } return; }
    const g = e.target.closest('[data-goto]');
    if (g) { if (/^r-/.test(g.dataset.goto)) { ouvrirChap(g.dataset.goto); return; } const el = document.getElementById(g.dataset.goto); if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return; }
    const sg = e.target.closest('#cl-seg button');
    if (sg) { UI.grp = sg.dataset.grp; rendreClassementsPublic(); }
  });
  const saisie = e => {
    const t = e.target;
    if (t.id === 'don-anonyme') { const n = $('#don-nom'); if (n) n.disabled = t.checked; return; }
    if (MODE === 'editeur' && ED && t.closest('#modal-b')) { surSaisieEditeur(e); return; }
    if (t.id === 'cl-arch' && e.type === 'change') { UI.archive = t.value; rendreClassementsPublic(); return; }
    if (e.type !== 'change') return;
    if (t.id === 'ma-s') { UI.matchSaison = t.value; rendreAdmin(); }
  };
  document.addEventListener('input', saisie);
  document.addEventListener('change', saisie);
  document.addEventListener('submit', e => { if (e.target.id === 'f-connexion') seConnecter(e); else if (e.target.id === 'f-inscription') soumettreInscription(e); else if (e.target.id === 'f-mdp') changerMdp(e); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) croixModal(); });
}
/* ---------------- Supabase (lot socle) ---------------- */
const CFG = window.DFMM_CONFIG || null;
// Lien de réinitialisation : lu AVANT que la bibliothèque n'efface l'adresse.
// Bouton « Confirmer mon adresse » de l'e-mail (migration 0052) : lien lu puis retiré tout de suite de l'adresse.
// Lien « Choisir un nouveau mot de passe » de l'e-mail « Mot de passe oublié » (migration 0056, 18/12/2026) : ?mdp=<jeton>.
// Le jeton n'est utilisé que par le site (verifyOtp) : un robot qui ouvre le lien de l'e-mail ne le consomme pas.
// 20/12/2026 : le robot de Gmail ouvrait aussi la page et le site utilisait le jeton au chargement (lien « plus valable »
// pour le joueur). Le jeton n'est plus utilisé qu'au clic sur « Enregistrer », avec le nouveau mot de passe déjà tapé.
// Les liens créés par l'administration (Messenger) prennent la même forme ?mdp=<jeton>.
const LIEN_MDP = (() => { try { const q = new URLSearchParams(location.search), v = q.get('mdp'); if (v === null) return null; q.delete('mdp'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); return /^[0-9a-f]{40,128}$/.test(v) ? v : ''; } catch (e) { return null; } })();
const LIEN_EMAIL = (() => { try { const q = new URLSearchParams(location.search), v = q.get('confirmer-email'); if (v === null) return null; q.delete('confirmer-email'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); return v; } catch (e) { return null; } })();
const RETOUR_LIEN = (() => { const h = new URLSearchParams((location.hash || '').replace(/^#/, '')); return { recup: h.get('type') === 'recovery', erreur: h.get('error_code') || h.get('error') || '' }; })();
// « Se souvenir de moi » (13/12/2026) : coché (par défaut), la connexion reste sur l'appareil
// (localStorage, raccourci installé compris) jusqu'à « Se déconnecter » ; décoché (appareil partagé),
// elle ne vit que dans l'onglet ouvert (sessionStorage) et se ferme avec lui.
const SOUVENIR_CLE = 'dfmm-souvenir', EMAIL_CLE = 'dfmm-email';
function lireLS(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function ecrireLS(k, val) { try { if (val === null) localStorage.removeItem(k); else localStorage.setItem(k, val); } catch (e) { /* stockage indisponible : sans conséquence */ } }
const DANS_APK = /\bDFMMAndroid\b/.test(navigator.userAgent);
// Dans l'application, le membre reste toujours connecté (décision de Katana du 22/12/2026), jusqu'à « Se déconnecter »
// ou l'effacement des données de l'application dans les réglages du téléphone. Sur le site, la case décide.
const seSouvenir = () => DANS_APK || garderIdentifiants();
// La case, sur le site et dans l'application : e-mail déjà écrit et mot de passe proposé par le téléphone après une déconnexion.
const garderIdentifiants = () => lireLS(SOUVENIR_CLE) !== 'non';
const STOCKAGE_CONNEXION = {
  getItem: k => { try { const a = localStorage.getItem(k); return a !== null ? a : sessionStorage.getItem(k); } catch (e) { return null; } },
  setItem: (k, val) => { try { const [garde, autre] = seSouvenir() ? [localStorage, sessionStorage] : [sessionStorage, localStorage]; garde.setItem(k, val); autre.removeItem(k); } catch (e) { /* stockage indisponible */ } },
  removeItem: k => { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) { /* stockage indisponible */ } }
};
/* État du réseau (22/12/2026, « tout afficher immédiatement ») : « attente » à l'ouverture, « ok » dès qu'une réponse arrive,
   « panne » dès qu'une demande échoue faute d'Internet, « muet » quand rien ne répond. Hors « ok », les pages s'affichent tout de
   suite depuis leur copie. Avant : la bibliothèque relançait chaque lecture pendant 7 secondes (et la connexion expirée pendant 30)
   et l'ouverture enchaînait trois lectures, d'où 21 secondes d'attente en mode avion. */
const RESEAU = { etat: navigator.onLine === false ? 'panne' : 'attente', attentes: new Set(), recent: false };
const GRACE_RESEAU = 1000;   // à l'ouverture : attente d'une première réponse avant d'afficher les copies
function reseau(etat) {
  if (RESEAU.etat === etat || (etat === 'muet' && RESEAU.etat === 'panne')) return;
  RESEAU.etat = etat;
  if (etat === 'muet') { RESEAU.recent = true; setTimeout(() => { RESEAU.recent = false; rendreHorsConnexion(); }, 4000); }
  if (etat !== 'ok') { const l = [...RESEAU.attentes]; RESEAU.attentes.clear(); l.forEach(f => f()); }
  if (!PRET) return;
  rendreHorsConnexion();
  if (etat === 'ok') setTimeout(retourInternet, 0);   // copies affichées : relues
}
// Attend une lecture, et rend null dès que le réseau manque : tout de suite si une copie existe, sinon après quelques secondes de plus.
// « ms » : durée sans réponse à partir de laquelle le réseau est considéré comme muet.
function reponseOuRien(lecture, copie, ms) {
  return new Promise((ok, non) => {
    let minuterie = 0;
    const absent = () => { clearTimeout(minuterie); if (copie) fin(null); else minuterie = setTimeout(() => fin(null), RESEAU.etat === 'panne' ? 3000 : 8000); };
    const fin = v => { clearTimeout(minuterie); RESEAU.attentes.delete(absent); ok(v); };
    lecture.then(fin, e => { fin(null); non(e); });
    if (RESEAU.etat === 'panne' || RESEAU.etat === 'muet') return absent();
    RESEAU.attentes.add(absent);
    minuterie = setTimeout(() => reseau('muet'), ms);
  });
}
// Le renouvellement de la connexion bloque toutes les autres demandes : sans réponse au bout de 15 secondes, il est abandonné puis retenté.
function echangeSuivi(u, o) {
  let minuterie = 0, abandon = false;
  if (String(u).includes('/auth/v1/token')) {
    const c = new AbortController(); minuterie = setTimeout(() => { abandon = true; c.abort(); }, 15000);
    o = Object.assign({}, o, { signal: c.signal });
  }
  return fetch(u, o).then(r => { clearTimeout(minuterie); reseau('ok'); return r; }, e => {
    clearTimeout(minuterie);
    if (abandon) { reseau('muet'); throw new TypeError('Failed to fetch'); }
    if (!(e && e.name === 'AbortError')) reseau('panne');
    throw e;
  });
}
window.addEventListener('offline', () => reseau('panne'));
const SB = (window.supabase && CFG) ? window.supabase.createClient(CFG.supabaseUrl, CFG.supabasePublishableKey, { global: { fetch: echangeSuivi }, auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: STOCKAGE_CONNEXION } }) : null;
const PARAM = {};
let PARAMS = [], SESSION = null, RECUP = RETOUR_LIEN.recup;
// Jeton du lien « Choisir un nouveau mot de passe », gardé jusqu'à l'enregistrement (onglet seulement, jamais utilisé seul).
let JETON_MDP = (() => { try { if (LIEN_MDP) sessionStorage.setItem('dfmm-jeton-mdp', LIEN_MDP); else if (LIEN_MDP === '') sessionStorage.removeItem('dfmm-jeton-mdp'); return sessionStorage.getItem('dfmm-jeton-mdp') || null; } catch (e) { return LIEN_MDP || null; } })();
function oublierJetonMdp() { JETON_MDP = null; try { sessionStorage.removeItem('dfmm-jeton-mdp'); } catch (e) { /* sans conséquence */ } }
// Membre relié à la connexion (en-tête, accueil des membres) : lu une fois par session.
let MOI = null;
// Écoute branchée tout de suite, pour ne pas manquer le signal « réinitialisation ».
if (SB) SB.auth.onAuthStateChange((evt, session) => {
  if (evt === 'PASSWORD_RECOVERY') { RECUP = true; if (PRET) location.hash = '#compte'; }
  if (evt === 'SIGNED_OUT') persoEffacer();
  // Hors connexion, la bibliothèque finit par annoncer « aucune connexion » alors qu'elle est toujours gardée sur l'appareil :
  // le membre garde la lecture de ses copies.
  if (!session && evt !== 'SIGNED_OUT' && SESSION_HORS && sessionGardee()) return;
  // Sans réseau, même personne : rien à relire, les copies restent ; la connexion est reprise au retour d'Internet.
  if (session && SESSION && SESSION.user.id === session.user.id && RESEAU.etat !== 'ok') return;
  if (PRET) setTimeout(() => { majSession(session); }, 0);
});

// « vraiment » : attend la réponse d'Internet (retour de la connexion), sans se contenter de la copie.
async function chargerParametres(vraiment = false) {
  if (!SB) return;
  const lire = SB.from('parametres').select('*').order('section').order('ordre');
  const { data, error } = await (vraiment ? Promise.race([suivre(lire), attendre(8000, SANS_REPONSE)]) : avecDelai(lire, copieLire('parametres')));
  let lignes = data;
  if (error) {
    console.warn('Paramètres illisibles :', error.message);
    const c = copieLire('parametres');
    if (!c || PARAMS.length) { if (PARAMS.length) horsConnexion('parametres'); return; }
    lignes = c.v; horsConnexion('parametres');
  } else { copieGarder('parametres', data || []); connexionRetrouvee('parametres'); }
  PARAMS = lignes || [];
  PARAMS.forEach(p => { PARAM[p.cle] = p.valeur; });
  afficherParamsTextes();
}
// Textes publics qui citent un réglage (par exemple le seuil de membres confirmés) : valeur réelle de la base.
// Application Android (session 12) : bouton de téléchargement = réglage « apk_lien » (https seulement, sinon page d'aide).
function majLienApk() {
  const l = typeof PARAM.apk_lien === 'string' && /^https:\/\/[^\s"<>]+$/.test(PARAM.apk_lien) ? PARAM.apk_lien : '#appli';
  document.querySelectorAll('[data-apk-lien]').forEach(a => { a.href = l; if (l !== '#appli') a.setAttribute('rel', 'noopener'); });
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const fb = $('#apk-fb'), io = $('#apk-ios');
  if (fb) fb.hidden = ios || !/\b(FBAN|FBAV|FB_IAB|FBIOS|Messenger|Instagram)\b/.test(ua);
  if (io) io.hidden = !ios;
  majApkAncien();
}
// Android 7 et moins (21/12/2026) : l'APK demande Android 8 (Capacitor 9). Message à la place du téléchargement.
// Chrome récent fige la version dans l'agent (« Android 10 ») : la vraie version vient alors de userAgentData.
let APK_ANDROID_V = null;
function majApkAncien() {
  if (APK_ANDROID_V === null) {
    const m = /Android (\d+)/.exec(navigator.userAgent);
    if (!m || /\bDFMMAndroid\b/.test(navigator.userAgent)) { APK_ANDROID_V = 0; return; }
    APK_ANDROID_V = Number(m[1]);
    const d = navigator.userAgentData;
    if (d && d.platform === 'Android' && d.getHighEntropyValues) d.getHighEntropyValues(['platformVersion']).then(r => {
      const v = parseInt(r && r.platformVersion, 10); if (v > 0) { APK_ANDROID_V = v; majApkAncien(); }
    }).catch(() => {});
  }
  const ancien = APK_ANDROID_V > 0 && APK_ANDROID_V < 8, al = $('#apk-ancien');
  if (al) { al.hidden = !ancien; const v = $('#apk-ancien-v'); if (v) v.textContent = String(APK_ANDROID_V); }
  if (!ancien) return;
  // Bouton de l'accueil : vers la page d'aide (qui montre le message) ; bouton de la page d'aide : caché.
  document.querySelectorAll('[data-apk-lien]').forEach(a => { a.href = '#appli'; a.removeAttribute('rel'); if (a.closest('[data-view="appli"]')) a.hidden = true; });
}
function afficherParamsTextes() {
  document.querySelectorAll('[data-param]').forEach(e => { const v = PARAM[e.dataset.param]; if (v !== undefined && v !== null) e.textContent = String(v); });
  if (PARAM.calendrier_jour_1 !== undefined) {
    const t = calendrierTxt(), c = s => s.charAt(0).toUpperCase() + s.slice(1);
    document.querySelectorAll('[data-calendrier]').forEach(e => { e.textContent = /^[A-Z]/.test(e.textContent) ? c(t) : t; });
    document.querySelectorAll('[data-calendrier-jours]').forEach(e => { e.textContent = calendrierTxt(true); });
  }
  // Textes validés qui ne valent que si un réglage oui/non est à oui (data-si) ou à non (data-sinon) : code e-mail, migration 0044.
  document.querySelectorAll('[data-si]').forEach(e => { e.hidden = PARAM[e.dataset.si] !== true; });
  document.querySelectorAll('[data-sinon]').forEach(e => { e.hidden = PARAM[e.dataset.sinon] === true; });
  document.querySelectorAll('[data-cartes-indispo]').forEach(e => { const t = texteCartesIndispo(); e.textContent = t ? ' ' + t : ''; });
  majLienApk();
  majBoutonDon();
  const pct = Number(PARAM.seuil_membres_pct);
  if (PARAM.seuil_membres_pct !== undefined && !isNaN(pct)) document.querySelectorAll('[data-requis16]').forEach(e => { e.textContent = String(L.membresRequis(16, { seuil_membres_pct: pct })); });
}
/* ---------------- Copie locale des données publiques (application Android, session 3, 20/12/2026) ----------------
   Chaque lecture réussie des réglages, des classements et de l'agenda est gardée sur l'appareil (localStorage).
   Sans connexion (ou si Supabase ne répond pas), le site et l'application affichent cette copie,
   avec le bandeau « Hors connexion · informations du … ». Même code pour les deux (docs/appdroid-dfmm.md, contrainte 1).
   Rien de personnel n'est gardé ici : l'agenda est gardé sans l'adresse exacte des rencontres ni ce qui concerne
   le membre connecté. Les données du membre (Mon compte, discussions) : copie à part, plus bas (session 5). */
const COPIE_PREFIXE = 'dfmm-copie|';
const HORS = {};   // parties affichées depuis la copie, faute de connexion : nom -> date de la copie (ms)
function copieLire(nom) {
  try { const o = JSON.parse(lireLS(COPIE_PREFIXE + nom) || 'null'); return o && o.t && o.v !== undefined ? o : null; } catch (e) { return null; }
}
function copieGarder(nom, v) { try { ecrireLS(COPIE_PREFIXE + nom, JSON.stringify({ t: Date.now(), v })); } catch (e) { /* trop gros ou stockage plein : sans conséquence */ } }
// Premier lancement de l'application sans Internet (session 6, contrainte 10) : l'APK embarque les lectures publiques
// faites à sa construction (outils/donnees-embarquees.mjs). Elles servent de copie seulement si l'appareil n'en a pas encore.
async function semerCopiesEmbarquees() {
  const noms = ['parametres', 'classements', 'agenda', 'telephones', 'l|equipe_publique', 'l|equipe_derniere_victoire', 'l|clans_publics', 'l|cagnotte_publique'].filter(n => !copieLire(n));
  if (!noms.length) return;
  try {
    const d = await (await fetch('donnees-embarquees.json')).json();
    const v = { parametres: d.parametres, classements: d.classements, agenda: d.agenda && { pub: agendaSansPerso(d.agenda.pub), eq: d.agenda.eq }, telephones: d.telephones,
      'l|equipe_publique': d.equipe && LECTURES.equipe_publique.garder(d.equipe), 'l|equipe_derniere_victoire': d.victoire, 'l|clans_publics': d.clans, 'l|cagnotte_publique': d.cagnotte };
    noms.forEach(n => { if (d.t && v[n]) try { ecrireLS(COPIE_PREFIXE + n, JSON.stringify({ t: d.t, v: v[n] })); } catch (e) { /* stockage plein */ } });
  } catch (e) { /* fichier absent (construction d'essai ancienne) : rien à semer */ }
}
function horsConnexion(nom, t) { const c = t ? { t } : copieLire(nom); HORS[nom] = c ? c.t : Date.now(); rendreHorsConnexion(); }
function connexionRetrouvee(nom) { if (!(nom in HORS)) return; delete HORS[nom]; rendreHorsConnexion(); }
function texteDateCopie(ms) {
  const p = {}; new Intl.DateTimeFormat('fr-FR', { timeZone: 'Indian/Antananarivo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).forEach(x => { p[x.type] = x.value; });
  return p.day + '/' + p.month + '/' + p.year + ' à\u00a0' + p.hour + '\u00a0h\u00a0' + p.minute;   // espaces insécables : « 10 h 00 » jamais coupé
}
// Bandeau : date de la plus ancienne copie affichée (le joueur sait jusqu'à quand les informations sont sûres).
function rendreHorsConnexion() {
  const b = $('#hors-ligne'); if (!b) return;
  // Réseau seulement lent (ouverture) : le bandeau attend quelques secondes, le temps d'une réponse.
  const lent = RESEAU.etat === 'attente' || (RESEAU.etat === 'muet' && RESEAU.recent && navigator.onLine !== false)
    || (RESEAU.etat === 'ok' && b.hidden);   // réponse arrivée : la page se relit, inutile d'annoncer une coupure
  const t = Object.values(HORS);
  b.hidden = !t.length || lent;
  b.textContent = t.length ? 'Hors connexion · informations du ' + texteDateCopie(Math.min(...t)) : '';
  document.body.classList.toggle('hors-ligne', !b.hidden);
  if (t.length && !RETOUR.minuterie) RETOUR.minuterie = setInterval(retourInternet, 60000);   // Supabase injoignable sans événement « online »
  if (!t.length && RETOUR.minuterie) { clearInterval(RETOUR.minuterie); RETOUR.minuterie = 0; }
}
/* Retour d'Internet (application Android, session 4, 20/12/2026) : dès que la connexion revient (événement « online »,
   retour sur l'application, ou toutes les minutes tant que le bandeau est affiché), les copies affichées sont relues,
   la connexion du membre est reprise si elle n'avait pas pu être lue, les onglets restés en erreur sont rechargés,
   puis la page est redessinée (sauf pendant une saisie). Rien à faire si tout était à jour. */
const RETOUR = { minuterie: 0, prom: null };
function retourInternet() {
  if (RETOUR.prom || !SB || !PRET || navigator.onLine === false) return RETOUR.prom;
  const enPanne = [[AG, 'pub'], [EQ, 'pub'], [DI, 'liste'], [BR, 'liste']].filter(([o]) => o.err || o.panne);
  if (!Object.keys(HORS).length && !enPanne.length && SESSION && !SESSION_HORS) return null;
  RETOUR.prom = (async () => {
    const lectures = Object.keys(HORS).some(k => k.indexOf('l|') === 0);
    // Les réglages d'abord, par une vraie lecture : sans réponse, rien ne change à l'écran.
    if (RESEAU.etat !== 'ok' || lectures || 'parametres' in HORS) { await chargerParametres(true); if (RESEAU.etat !== 'ok' || 'parametres' in HORS) return; rendreBandeau(); }
    if ('dossier' in HORS && !$('#mon-dossier')) delete HORS.dossier;   // copie de Mon compte plus affichée
    if (lectures) oublierLectures();
    // Connexion du membre reprise avant de relire ses pages.
    let sessionReprise = false;
    if (!SESSION || SESSION_HORS) {
      const { data, error } = await SB.auth.getSession().catch(e => ({ data: {}, error: e }));
      if (data && data.session) { await majSession(data.session); sessionReprise = true; }
      else if (SESSION_HORS) { if (error && RESEAU.etat !== 'ok') return; await majSession(null); sessionReprise = true; }   // connexion plus valable : se reconnecter
    }
    const membre = SESSION && !SESSION_HORS, n = Object.keys(HORS).length;
    await Promise.all([
      'classements' in HORS ? chargerPublic().catch(() => {}) : null,
      'agenda' in HORS ? chargerAgenda().catch(() => {}) : null,
      membre && 'dossier' in HORS ? chargerMonDossier(true).catch(() => {}) : null,
      membre && 'discussions' in HORS ? chargerDiscussions().catch(() => {}) : null
    ]);
    const relu = lectures || Object.keys(HORS).length < n;
    // Onglets restés en erreur (sans copie) : rechargés.
    enPanne.forEach(([o, c]) => { if (!o.prom) { o[c] = null; o.err = ''; if ('panne' in o) o.panne = false; } });
    if (sessionReprise ? relu && ['agenda', 'classements', 'discussions'].includes(UI.vue) : relu || enPanne.length) {
      const z = $('.view:not([hidden])');
      if (!saisieDans(z)) { UI.tabRendu = ''; rendre(); }
    }
  })().catch(() => {}).then(() => { RETOUR.prom = null; if (!Object.keys(HORS).length) preparerHorsConnexion(); });
  return RETOUR.prom;
}
window.addEventListener('online', () => { retourInternet(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; if (Object.keys(HORS).length) retourInternet(); else preparerHorsConnexion(); });
// Agenda gardé sans rien de personnel : ni adresse exacte, ni inscription ou équipe du membre, ni liste des inscrits (Katana).
function agendaSansPerso(a) {
  if (!a) return a;
  return Object.assign({}, a, { admin: false, peut_participer: false, evenements: (a.evenements || []).map(e => Object.assign({}, e, {
    adresse: null, adresse_cachee: !!(e.adresse || e.adresse_cachee), moi_inscrit: false, mon_equipe: null, inscrits: null,
    equipes: (e.equipes || []).map(q => Object.assign({}, q, { chef_moi: false })) })) });
}
/* Copie locale des données du membre (application Android, session 5, 20/12/2026) : « Mon compte » (notifications
   comprises) et les discussions (10 au plus, 50 derniers messages chacune), sur l'appareil du membre seulement.
   Rien n'est gardé si « Se souvenir de moi » est décoché (appareil partagé). Chaque copie porte l'identifiant
   du membre : jamais affichée à une autre personne. Effacée à « Se déconnecter » et quand une autre personne se connecte. */
const PERSO_PREFIXE = 'dfmm-perso|', PERSO_MSG_MAX = 50;
let SORTIE = false;         // déconnexion demandée : une lecture encore en cours ne laisse plus aucune copie
let SESSION_HORS = false;   // connexion gardée sur l'appareil mais illisible faute d'Internet : copies seulement
const persoQui = () => (SESSION && SESSION.user && SESSION.user.id) || '';
function persoLire(nom) {
  const q = persoQui(); if (!q) return null;
  try { const o = JSON.parse(lireLS(PERSO_PREFIXE + nom) || 'null'); return o && o.u === q && o.t && o.v ? o : null; } catch (e) { return null; }
}
function persoGarder(nom, v) { const q = persoQui(); if (q && !SORTIE && seSouvenir()) ecrireLS(PERSO_PREFIXE + nom, JSON.stringify({ t: Date.now(), u: q, v })); }
// Efface les copies d'une autre personne que « garder » (toutes si « garder » est vide ou si « Se souvenir de moi » est décoché).
function persoEffacer(garder) {
  try {
    Object.keys(localStorage).filter(k => k.indexOf(PERSO_PREFIXE) === 0).forEach(k => {
      let u = ''; try { u = JSON.parse(localStorage.getItem(k)).u; } catch (e) { /* copie illisible : effacée */ }
      if (!garder || !seSouvenir() || u !== garder) localStorage.removeItem(k);
    });
  } catch (e) { /* stockage indisponible */ }
}
/* Copie de toutes les pages (demande de Katana du 22/12/2026 : tout lisible hors connexion, selon la dernière connexion).
   Chaque lecture citée ici est gardée à chaque réussite, puis resservie quand Internet manque, avec le bandeau.
   « public » : gardée pour tous, sans rien de personnel. Sinon : copie du membre (mêmes règles que « Mon compte » :
   à son nom, rien si « Se souvenir de moi » est décoché, effacée à « Se déconnecter »).
   Jamais gardés : l'administration, le code et le mot de passe d'une salle, la salle de briefing (en direct). */
const LECTURES = {
  equipe_publique: { public: true, garder: v => Object.assign({}, v, { moi: { connecte: false, admin: false, commandant: false, joueur_id: null } }),
    relire: v => Object.assign({}, v, { moi: Object.assign({}, v.moi, { connecte: !!SESSION }) }) },
  equipe_derniere_victoire: { public: true }, nombre_clans_reconnus: { public: true }, clans_publics: { public: true }, cagnotte_publique: { public: true },
  logos_clans: { public: p => !(p && p.p_profils) },
  prochains_evenements: { garder: v => Object.assign({}, v, { admin: false, jours: (v.jours || []).map(sansSalle), libres: (v.libres || []).map(sansSalle) }),
    relire: v => { const reste = x => !x.fin_plage || new Date(x.fin_plage).getTime() > Date.now(); return Object.assign({}, v, { jours: (v.jours || []).filter(reste), libres: (v.libres || []).filter(reste) }); } },
  equipe_mes_chiffres: {}, liste_joueurs: {}, annuaire_clans: {}, annuaire_joueurs_clan: {}, fiche_clan: {}, mes_clans: {}, mes_dossiers_clan: { si: p => !(p && p.p_admin) },
  espace_clan: {}, mes_defis: {}, mon_parcours: {}, performances_clan: { si: p => !p || p.p_partage == null }, mes_disponibilites: {}, liste_matchs_libres: {}
};
function sansSalle(x) { return Object.assign({}, x, { code: null, mot_de_passe: null, noms: null }); }
const LECTURE_MAX = 300000;   // une copie trop grosse n'est pas gardée (la place de l'appareil est limitée)
const panneInternet = e => !!e && (navigator.onLine === false || RE_SANS_INTERNET.test(e.message || '') || e.message === SANS_INTERNET);
const attendre = (ms, v) => new Promise(ok => setTimeout(() => ok(v), ms));
const SANS_REPONSE = { data: null, error: { message: SANS_INTERNET } };
// Connexion présente mais sans réponse (forfait épuisé, réseau coupé) : la copie s'affiche au bout de quelques secondes.
// À l'ouverture : une seconde. L'administration et le briefing n'ont pas de copie : ils attendent la réponse.
const delaiReponse = () => RESEAU.etat === 'attente' && !/^#(admin|briefing)/.test(location.hash) ? GRACE_RESEAU : 8000;
// Le résultat d'une lecture renseigne l'état du réseau ; une exception devient une erreur ordinaire (la copie prend alors le relais).
const suivre = p => Promise.resolve(p).catch(e => ({ data: null, error: { message: String((e && e.message) || e) } }))
  .then(r => { reseau(r && r.error && RE_SANS_INTERNET.test(r.error.message || '') ? 'panne' : 'ok'); return r; });
const avecDelai = async (promesse, copie) => (await reponseOuRien(suivre(promesse), !!copie, copie ? delaiReponse() : 30000)) || SANS_REPONSE;
async function lectureGardee(cle, lire, o = {}) {
  const nom = 'l|' + cle, qui = persoQui();
  const copie = () => o.public ? copieLire(nom) : persoLire(nom);
  const secours = c => { horsConnexion(nom, c.t); return { data: o.relire ? o.relire(c.v) : c.v, error: null, copie: true }; };
  let c = copie();
  if (SESSION_HORS) return c ? secours(c) : SANS_REPONSE;   // connexion du membre expirée : la base ne répondrait qu'au bout de 30 secondes
  const vraie = suivre(lire()).then(r => {
    if (r.error || qui !== persoQui()) return r;
    const v = r.data == null ? null : o.garder ? o.garder(r.data) : r.data;
    if (v === null) { try { localStorage.removeItem((o.public ? COPIE_PREFIXE : PERSO_PREFIXE) + nom); } catch (e) { /* stockage indisponible */ } }
    else if (!(o.membre && ADMIN) && JSON.stringify(v).length <= LECTURE_MAX) (o.public ? copieGarder : persoGarder)(nom, v);
    return r;
  });
  const r = await reponseOuRien(vraie, !!c, c ? delaiReponse() : 30000);
  if (r && !r.error) { connexionRetrouvee(nom); return r; }
  if (qui !== persoQui()) return r || SANS_REPONSE;
  c = copie();
  return c && (!r || panneInternet(r.error)) ? secours(c) : r || SANS_REPONSE;
}
if (SB) {
  const rpcDirect = SB.rpc.bind(SB);
  SB.rpc = (nom, p, options) => {
    const o = Object.prototype.hasOwnProperty.call(LECTURES, nom) ? LECTURES[nom] : null;
    if (!o || options || (o.si && !o.si(p))) return rpcDirect(nom, p, options);
    const pub = typeof o.public === 'function' ? o.public(p) : o.public;
    return lectureGardee(cleLecture(nom, p), () => rpcDirect(nom, p), Object.assign({}, o, { public: pub }));
  };
}
const cleLecture = (nom, p) => { const q = Object.entries(p || {}).filter(x => x[1] != null); return nom + (q.length ? JSON.stringify(q) : ''); };
// Internet revenu : les pages affichées depuis ces copies sont oubliées, donc relues.
function oublierLectures() {
  Object.keys(HORS).filter(k => k.indexOf('l|') === 0).forEach(k => { delete HORS[k]; });
  VICT.t = 0; DISPO = null; CL.perime = true;
  if (UI.vue !== 'equipe') EQ.pub = null;
  if (UI.diSous !== 'joueurs') LJ.liste = null;
  if (!UI.clanId) CL.fiche = null;
  if (!SESSION_HORS) relireVue();   // sinon : dès que la connexion du membre est reprise (majSession)
  if (UI.vue === 'cagnotte') chargerCagnotte().then(() => { if (UI.vue === 'cagnotte') rendreCagnotte(); });
  rendreHorsConnexion();
}
// Page affichée depuis sa copie : relue sans repasser par « Chargement… ».
function relireVue() {
  if (UI.vue === 'equipe') rafraichirEnFond(EQ, 'pub', chargerEquipe, 'equipe', rendreEquipe, '#eq-zone');
  else if (UI.vue === 'discussions' && UI.diSous === 'joueurs' && LJ.liste) chargerListeJoueurs();
  else if (UI.vue === 'clans' && UI.clanId && CL.fiche) chargerFicheClan();
}
/* Préparation hors connexion : dès l'ouverture (puis au retour sur l'application), les pages que le
   joueur n'a pas ouvertes sont lues en arrière-plan, quelques-unes à la fois, pour être disponibles sans Internet.
   À chaque ouverture tout est relu, sauf les copies de moins de 2 minutes. Une lecture ratée n'arrête pas les autres. */
const PREPA = { minuterie: 0, prom: null, qui: null, t: 0, essais: 0 }, PREPA_FRAIS = 30 * 60000, PREPA_RECENT = 2 * 60000;
function preparerHorsConnexion(ms = 500) {
  if (!SB || MODE_BULLE || !PRET || SESSION_HORS || estVisiteur()) return;
  if (PREPA.qui === persoQui() && Date.now() - PREPA.t < PREPA_FRAIS) return;
  clearTimeout(PREPA.minuterie);
  PREPA.minuterie = setTimeout(() => {
    if (PREPA.prom) return preparerHorsConnexion(2000);
    PREPA.prom = lirePourPlusTard().catch(() => false).then(complet => {
      PREPA.prom = null;
      if (complet) PREPA.essais = 0;
      else if (++PREPA.essais <= 5) preparerHorsConnexion(20000);   // réseau instable : reprise, seules les pages manquantes sont lues
    });
  }, ms);
}
async function lirePourPlusTard() {
  const qui = persoQui(), images = [];
  let complet = true;
  const stop = () => qui !== persoQui() || SESSION_HORS || navigator.onLine === false || ['panne', 'muet'].includes(RESEAU.etat);
  const lire = async (nom, p) => {
    if (stop()) throw Error('arrêt');
    const o = LECTURES[nom], cle = 'l|' + cleLecture(nom, p), pub = typeof o.public === 'function' ? o.public(p) : o.public;
    const c = pub ? copieLire(cle) : persoLire(cle);
    if (c && Date.now() - c.t < PREPA_RECENT) return c.v;
    const r = await SB.rpc(nom, p);
    if (r.copie || panneInternet(r.error)) complet = false;
    return r.data;
  };
  const ensemble = l => Promise.all(l.map(f => f().catch(() => { complet = false; })));
  const clans = clansOuverts();
  // 1. Pages publiques.
  await ensemble([
    async () => { const eq = await lire('equipe_publique'); ((eq && eq.matchs) || []).forEach(m => ((m.rencontre && m.rencontre.manches) || []).forEach(x => { if (x.affiche) images.push(agAffiche(x.affiche)); })); },
    async () => {
      if (!AG.pub && !AG.prom) AG.prom = chargerAgenda().then(() => { AG.prom = null; if (UI.vue === 'agenda') rendreAgenda(); });
      await AG.prom;
      if (!AG.pub) complet = false;
      ((AG.pub && AG.pub.evenements) || []).forEach(e => { if (e.affiche) images.push(agAffiche(e.affiche)); });
    },
    async () => { await lire('equipe_derniere_victoire'); await lire('cagnotte_publique'); },
    async () => {
      if (!clans) return;
      await lire('nombre_clans_reconnus'); await lire('logos_clans');
      ((await lire('clans_publics')) || []).forEach(c => { if (c.logo) images.push(SB.storage.from('clans').getPublicUrl(c.logo).data.publicUrl); });
    }
  ]);
  // 2. Pages du membre.
  if (qui && seSouvenir() && !stop()) {
    const dossier = await lireDossier();
    if (stop()) return false;
    if (dossier.nouveau && !dossier.partiel) persoGarder('dossier', dossier.nouveau); else if (dossier.a.error) complet = false;
    const m = dossier.nouveau && dossier.nouveau.m, actif = m && m.matricule && m.statut === 'actif';
    await ensemble([
      async () => { if (actif) { await lire('prochains_evenements'); await lire('mes_disponibilites'); await lire('liste_matchs_libres', {}); } },
      async () => { if (actif) { await lire('liste_joueurs'); await lire('equipe_mes_chiffres'); if (clans) await lire('logos_clans', { p_profils: true }); } },
      async () => { if (actif) await preparerDiscussions(stop); },
      async () => { await lireActualites(); if (m && !ADMIN) { await lireMesSanctions(); await lireMesConvocations(m.id); await lireMesMessages(); } },
      async () => {
        if (!actif || !clans) return;
        const mien = ((await lire('mes_clans')) || []).find(c => ['chef', 'membre'].includes(c.etat));
        await lire('mes_dossiers_clan'); await lire('mes_defis'); await lire('mon_parcours'); await lire('annuaire_joueurs_clan');
        if (mien) { await lire('espace_clan', { p_clan: mien.id }); await lire('performances_clan', { p_clan: mien.id, p_partage: null }); }
        for (const c of ((await lire('annuaire_clans')) || []).slice(0, 30)) await lire('fiche_clan', { p_clan: Number(c.id) });
      }
    ]);
  }
  // 3. Affiches et logos.
  for (const u of [...new Set(images)].slice(0, 60)) { if (stop()) return false; await garderImage(u); }
  if (stop() || !complet) return false;
  PREPA.qui = qui; PREPA.t = Date.now();
  return true;
}
// Les 10 premières discussions, lues sans les marquer comme lues (fonction « discussions_copie », migration 0093).
async function preparerDiscussions(stop) {
  if (!DI.liste && !DI.prom) { DI.prom = chargerDiscussions().then(() => { DI.prom = null; if (UI.vue === 'discussions' && !saisieDans($('#di-zone'))) rendreDiscussions(); }); await DI.prom; }
  if (!DI.liste) return;
  diCopieFils();
  for (const g of (DI.liste.groupes || []).slice(0, 10)) {
    const f = DI.fils[g.cle], n = f && (f.messages || []).slice(-1)[0];
    if (g.cle === DI.cle || (f && (g.dernier ? g.dernier.le : null) === (n ? n.le : null))) continue;
    const { data, error } = await SB.rpc('discussions_copie', { p_cle: g.cle });
    if (stop()) return;
    if (!error && data && g.cle !== DI.cle) DI.fils[g.cle] = data;
  }
  const cles = Object.keys(DI.fils), garde = new Set(DI.liste.groupes.slice(0, 10).map(g => g.cle));
  for (const k of cles) if (Object.keys(DI.fils).length > 10 && !garde.has(k) && k !== DI.cle) delete DI.fils[k];
  diSauver();
}
/* Images publiques (affiches, logos des clans) : gardées après leur affichage, resservies hors connexion. */
const CACHE_IMAGES = 'dfmm-images', IMAGES_MAX = 150, IMAGE_POIDS_MAX = 600000;
const imagePublique = u => !!CFG && typeof u === 'string' && u.indexOf(CFG.supabaseUrl + '/storage/v1/object/public/') === 0 && u.indexOf('/briefing-cartes/') < 0;
async function garderImage(u) {
  try {
    if (!window.caches || !imagePublique(u)) return;
    const c = await caches.open(CACHE_IMAGES);
    if (await c.match(u)) return;
    const rep = await fetch(u); if (!rep.ok) return;
    if ((await rep.clone().blob()).size > IMAGE_POIDS_MAX) return;
    await c.put(u, rep);
    const cles = await c.keys(); for (const k of cles.slice(0, Math.max(0, cles.length - IMAGES_MAX))) await c.delete(k);
  } catch (e) { /* image illisible ou stockage plein : sans conséquence */ }
}
window.addEventListener('load', e => { const i = e.target; if (i && i.tagName === 'IMG' && !Object.keys(HORS).length) garderImage(i.src); }, true);
// Avant les autres écoutes de « error » (logo remplacé par un emblème) : la copie d'abord, sinon l'erreur suit son cours.
window.addEventListener('error', e => {
  const i = e.target;
  if (!i || i.tagName !== 'IMG' || i.dataset.copie || !window.caches || !imagePublique(i.src) || (navigator.onLine !== false && !Object.keys(HORS).length)) return;
  e.stopImmediatePropagation(); i.dataset.copie = '1';
  caches.open(CACHE_IMAGES).then(c => c.match(i.src)).then(r => r ? r.blob() : null).catch(() => null).then(b => {
    if (!b) { i.dispatchEvent(new Event('error')); return; }
    const u = URL.createObjectURL(b); i.addEventListener('load', () => URL.revokeObjectURL(u), { once: true }); i.src = u;
  });
}, true);
// Connexion gardée par la bibliothèque Supabase (jeton expiré, non renouvelable sans Internet) : lue seulement hors connexion.
function sessionGardee() {
  try {
    const ref = new URL(CFG.supabaseUrl).hostname.split('.')[0];
    const o = JSON.parse(STOCKAGE_CONNEXION.getItem('sb-' + ref + '-auth-token') || 'null');
    return o && o.user && o.user.id && o.refresh_token ? o : null;
  } catch (e) { return null; }
}
function rendreBandeau() {
  const b = $('#banner');
  if (!SB) { b.hidden = false; b.className = 'banner test'; b.textContent = 'Connexion à la base impossible pour le moment : vérifiez votre connexion Internet.'; return; }
  if (PARAM.version_test === false) { b.hidden = true; return; }
  b.hidden = false; b.className = 'banner test';
  b.textContent = 'Version de test : ' + (PARAM.inscriptions_ouvertes === true ? '' : 'les inscriptions sont fermées et ') + 'aucune donnée n’est officielle.';
}
async function majSession(session, hors = false) {
  const avant = SESSION?.user?.id;
  SESSION = session || null; SESSION_HORS = !!(SESSION && hors);
  if (SESSION) { SORTIE = false; persoEffacer(SESSION.user.id); }
  else if (avant) persoEffacer();   // une lecture finie pendant la déconnexion ne laisse aucune copie
  if (avant !== SESSION?.user?.id) { DOS = null; AG.pub = null; AG.prom = null; clansOublier(); }   // autre personne : pas de copie de la précédente
  // Fenêtre de la personne précédente, ouverte ou refermée : vidée aussi. Saisie d'un match en cours : laissée à l'écran.
  if (avant && avant !== SESSION?.user?.id && MODE !== 'editeur') { fermerModal(); for (const x of ['t','b','f']) $('#modal-' + x).replaceChildren(); }
  if (estVisiteur() && avant !== SESSION.user.id) location.hash = '#briefing';
  MOI = null;
  logosPublics = {};
  DISPO = null; DISPO_PROM = null;
  if (avant !== SESSION?.user?.id) { EQ.pub = null; EQ.prom = null; }
  EQ.sel = null; EQ.ajout = null;
  const reprise = SESSION && !SESSION_HORS && avant === SESSION.user.id;   // même personne : sa page reste à l'écran et se relit
  let adm = false;
  if (SB && SESSION && !SESSION_HORS) { const { data } = await SB.rpc('est_admin'); adm = data === true; }
  ADMIN = adm;
  if (ADMIN) await chargerCompteursAdmin();
  $('#nav-admin').hidden = !ADMIN; $('#top-admin').hidden = !ADMIN;
  document.body.classList.toggle('connecte', !!SESSION); document.body.classList.toggle('admin', ADMIN);
  await majPastilleCompte();
  UI.tabRendu = '';
  if (SESSION && avant !== SESSION.user.id) preparerHorsConnexion();
  if (reprise) relireVue();
  if (clansReprendre()) return;
  rendre();
}
const ICONE_OEIL = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
function rendreCompte() {
  const z = $('#compte-zone');
  $('#compte-wrap').className = 'wrap';
  const tete = $('#compte-tete'); if (tete) tete.hidden = !SESSION;
  if (!SB) { z.innerHTML = note('Connexion impossible pour le moment.', 'r'); return; }
  if (!PRET) { z.innerHTML = '<p class="mute attente" role="status"><span>Chargement…</span></p>'; return; }
  const lienPerime = !SESSION && (RETOUR_LIEN.erreur || RECUP);
  if ((SESSION && RECUP) || JETON_MDP) {
    if (tete) tete.hidden = true;
    z.innerHTML = '<form id="f-mdp" class="panel cx-form" novalidate><h3>Choisir un nouveau mot de passe</h3><p class="small mute">' + (JETON_MDP ? 'Ton lien est bien arrivé. ' : '') + 'Tape ton nouveau mot de passe (8 caractères au moins), puis appuie sur « Enregistrer ». L’œil permet de vérifier ce que tu as tapé.</p><label class="lab" for="n-mdp">Nouveau mot de passe</label><div class="cx-mdp"><input type="password" id="n-mdp" autocomplete="new-password" placeholder="8 caractères au moins"><button type="button" class="cx-oeil" data-act="voir-mdp" data-champ="n-mdp" aria-label="Afficher le mot de passe">' + ICONE_OEIL + '</button></div><div id="n-err" class="err" role="alert"></div><button class="btn btn-xl" type="submit">Enregistrer</button></form>';
    setTimeout(() => { const i = $('#n-mdp'); if (i) i.focus(); }, 50);
    return;
  }
  if (SESSION) {
    // Décision de Katana du 29/11/2026 (étape G, choix A) : l'administrateur voit aussi son dossier de joueur
    // (DFMM-6, hors concours, relié à sa connexion administrateur), sans démarches, messages ni effacement.
    const sous = SOUS_COMPTE[UI.compteSous] ? UI.compteSous : '';
    if (tete) tete.hidden = true;
    $('#compte-wrap').className = 'wrap ' + (sous && sous !== 'clans' ? 'cm-moyen' : 'cm-large');
    z.innerHTML = sous ? (sous === 'clans' ? teteEspace() : '<a class="cm-retour" href="#compte">‹ Mon compte</a><h1 class="cm-sous-t">' + esc(sous === 'notifs-reglages' ? SOUS_COMPTE.notifs : SOUS_COMPTE[sous]) + '</h1>') + '<div id="mon-dossier" data-sous="' + sous + '"><p class="mute attente" role="status"><span>Chargement…</span></p></div>' + (sous === 'dispos' ? '<div id="mes-dispos" class="panel" hidden></div>' : '')
      : '<div id="mon-dossier"><p class="mute attente" role="status"><span>Chargement de ton dossier…</span></p></div>';
    const md = $('#mon-dossier');
    if (!DOS) { const c = persoLire('dossier'); if (c) DOS = c.v; }
    if (DOS && (['', 'infos', 'notifs', 'comptes', 'demandes', 'matchs-libres'].includes(sous))) peindreDossier(md);   // copie affichée tout de suite
    chargerMonDossier(true); if (sous === 'dispos') afficherMesDispos();
    return;
  }
  z.innerHTML = (lienPerime ? ('<div class="note r cx-perime"><p>Ce lien n’est plus valable : il a déjà servi, ou un lien plus récent l’a remplacé.</p>' + (PARAM.mdp_oubli_actif === true ? '<p>Demande un nouveau lien : il arrive par e-mail en une minute.</p><p class="row-btns"><button type="button" class="btn" data-act="mdp-oublie">Recevoir un nouveau lien</button></p><p class="small">Pas d’e-mail ? ' + lienPageDfmm('Écris à l’administration sur Messenger') + '.</p>' : '<p>' + lienPageDfmm('Demande un nouveau lien à l’administration sur Messenger') + '.</p>') + '</div>') : '') + '<div class="cx-tete"><img src="' + ($('.brand img') || {}).src + '" alt="" width="72" height="79"><h1>Content de te revoir</h1><p class="mute">Connecte-toi à ton espace membre</p></div>'
    + '<form id="f-connexion" class="cx-form" novalidate><label class="lab" for="c-email">E-mail</label><input type="email" id="c-email" name="email" autocomplete="username" placeholder="ton@email.com" value="' + esc(lireLS(EMAIL_CLE) || '') + '"><label class="lab" for="c-mdp">Mot de passe</label><div class="cx-mdp"><input type="password" id="c-mdp" name="password" autocomplete="current-password" placeholder="8 caractères au moins"><button type="button" class="cx-oeil" data-act="voir-mdp" aria-label="Afficher le mot de passe"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button></div>' + '<label class="cx-souvenir"><input type="checkbox" id="c-souvenir"' + (garderIdentifiants() ? ' checked' : '') + '><span><b>Se souvenir de moi sur cet appareil</b><span class="small mute">' + (DANS_APK ? 'Si tu te déconnectes, ton e-mail reste écrit et ton téléphone peut proposer ton mot de passe.' : 'Tu restes connecté, même dans l’application installée, et ton téléphone propose d’enregistrer ton mot de passe.') + ' Décoche sur un appareil partagé.</span></span></label>' + '<div id="c-err" class="err" role="alert"></div><button class="btn btn-xl" type="submit">Se connecter</button>' + (PARAM.mdp_oubli_actif === true ? '<p class="cx-oubli"><button type="button" class="lien" data-act="mdp-oublie">Mot de passe oublié ?</button></p>' : '<p class="mute small cx-oubli">Mot de passe oublié ? ' + lienPageDfmm('Écris à l’administration sur Messenger') + ' : elle t’enverra un lien pour en choisir un nouveau.</p>') + '</form>'
    + '<div class="cx-pied"><p class="mute">Pas encore membre ?</p><a class="btn-contour" href="#inscription">Rejoindre DFMM Community</a></div>' + (PARAM.inscriptions_ouvertes === true ? '' : note('Les inscriptions à DFMM Community sont fermées pour le moment.'));
}
async function seConnecter(e) {
  e.preventDefault();
  const err = $('#c-err'), email = v('c-email'), mdp = $('#c-mdp').value, btn = e.submitter;
  err.textContent = '';
  if (!email || !mdp) { err.textContent = 'Indiquez votre e-mail et votre mot de passe.'; return; }
  const garder = !$('#c-souvenir') || $('#c-souvenir').checked;
  ecrireLS(SOUVENIR_CLE, garder ? null : 'non');
  if (btn) btn.disabled = true;
  const { error } = await SB.auth.signInWithPassword({ email, password: mdp });
  if (btn) btn.disabled = false;
  if (error) { err.textContent = 'Connexion impossible : e-mail ou mot de passe incorrect.'; return; }
  ecrireLS(EMAIL_CLE, garder ? email : null);
  // Propose d'enregistrer le mot de passe dans le gestionnaire du téléphone ou du navigateur
  // (Chrome, Android, Edge) ; ailleurs (iPhone, Firefox), le navigateur le propose de lui-même.
  if (garder && window.PasswordCredential && navigator.credentials) {
    try { await navigator.credentials.store(new window.PasswordCredential({ id: email, password: mdp, name: email })); } catch (x) { /* refusé ou indisponible : sans conséquence */ }
  }
}
// Mot de passe oublié en libre-service (migration 0056, demande de Katana du 18/12/2026) : 1 demande par adresse et par 24 h.
// Même réponse qu'un compte existe ou non : personne ne peut savoir quelles adresses sont inscrites.
// Fautes de frappe courantes dans le domaine de l'adresse (20/12/2026) : le site propose la correction en un appui.
const DOMAINES_COURANTS = ['gmail.com', 'mail.com', 'ymail.com', 'yahoo.fr', 'yahoo.com', 'hotmail.com', 'hotmail.fr', 'outlook.com', 'outlook.fr', 'icloud.com', 'live.fr', 'live.com'];
function distanceMots(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i].concat(Array(b.length).fill(0)));
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
function adresseProposee(email) {
  const m = /^([^\s@]+)@([^\s@]+)$/.exec(email || ''); if (!m) return '';
  const dom = m[2].toLowerCase(); if (DOMAINES_COURANTS.includes(dom)) return '';
  if (/^g?m?a?i?l\.?c?o?m?$/.test(dom) && dom.length < 6) return m[1] + '@gmail.com';
  let mieux = '', dmin = 3;
  DOMAINES_COURANTS.forEach(x => { const dd = distanceMots(dom, x); if (dd < dmin) { dmin = dd; mieux = x; } });
  return mieux ? m[1] + '@' + mieux : '';
}
// Mot de passe oublié en libre-service (migration 0056, demande de Katana du 18/12/2026), simplifié le 20/12/2026 :
// réglages mdp_oubli_par_jour (3 demandes par adresse en 24 h), correction proposée des fautes de frappe,
// demande refusée par la limite annoncée clairement (le seul message qui ne dit pas si un compte existe).
// Même réponse qu'un compte existe ou non : personne ne peut savoir quelles adresses sont inscrites.
ACTIONS['mdp-oublie'] = (b, adresse) => {
  modal('Mot de passe oublié', '<p>Tape l’adresse e-mail de ton compte (celle de ton inscription). Tu vas recevoir un e-mail avec un bouton pour choisir un nouveau mot de passe.</p>'
    + '<label class="lab" for="mo-email">E-mail</label><input type="email" id="mo-email" autocomplete="username" autocapitalize="none" spellcheck="false" inputmode="email" value="' + esc((typeof adresse === 'string' && adresse) || v('c-email') || lireLS(EMAIL_CLE) || '') + '">'
    + '<div id="mo-prop"></div><div id="mo-err" class="err" role="alert"></div>'
    + '<p class="small mute">Pas d’e-mail ? Regarde dans les spams, ou ' + lienPageDfmm('écris à l’administration sur Messenger') + '.</p>', [
    { label: 'Annuler', cls: 'ghost' },
    { label: 'Recevoir le lien', onClick: async el => {
      const email = v('mo-email').toLowerCase().replace(/\s+/g, ''), err = $('#mo-err'), prop = $('#mo-prop');
      err.textContent = '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Adresse e-mail incomplète : elle ressemble à prenom@gmail.com.'; return false; }
      const autre = adresseProposee(email);
      if (autre && prop.dataset.vu !== email) {
        prop.dataset.vu = email;
        prop.innerHTML = '<div class="note">Tu voulais dire <b>' + esc(autre) + '</b> ?<p class="row-btns"><button type="button" class="btn sm" id="mo-oui">Oui, corriger</button></p><p class="small mute">Sinon, appuie encore sur « Recevoir le lien ».</p></div>';
        $('#mo-oui').addEventListener('click', () => { $('#mo-email').value = autre; prop.innerHTML = ''; prop.dataset.vu = ''; });
        return false;
      }
      el.disabled = true;
      const { data, error } = await SB.functions.invoke('mdp-oublie', { body: { email } });
      el.disabled = false;
      if (error || !data || !data.ok) { err.textContent = await erreurFonction(data, error, 'L’e-mail n’a pas pu partir. Réessaie plus tard, ou écris à l’administration sur Messenger.'); return false; }
      if (data.limite) {
        modal('Déjà demandé aujourd’hui', '<p>Plusieurs liens ont déjà été demandés aujourd’hui pour <b>' + esc(email) + '</b>.</p><p>Ouvre <b>le dernier e-mail reçu</b> (regarde aussi dans les spams). Les liens plus anciens ne marchent plus.</p><p>Toujours bloqué ? ' + lienPageDfmm('Écris à l’administration sur Messenger') + ' : elle t’enverra un lien tout de suite.</p>', [{ label: 'Fermer' }]);
        return false;
      }
      modal('Regarde tes e-mails', '<p>Si <b>' + esc(email) + '</b> est l’adresse de ton compte, un e-mail arrive dans une minute avec le bouton rouge « Choisir un nouveau mot de passe ».</p><p class="small mute"><b>Rien reçu ? Regarde dans les spams.</b> Toujours rien après 5 minutes : l’adresse n’est peut-être pas celle de ton inscription. Tu peux la corriger ou ' + lienPageDfmm('écrire à l’administration sur Messenger') + '.</p>', [
        { label: 'Corriger l’adresse', cls: 'ghost', onClick: () => { setTimeout(() => ACTIONS['mdp-oublie'](null, email), 0); return true; } },
        { label: 'Fermer' }
      ]);
      return false;
    } }
  ]);
};
// Changer son mot de passe quand on est connecté (« Mon compte » > « Mes informations », 18/12/2026) :
// le mot de passe actuel est demandé d'abord.
ACTIONS['moi-mdp'] = () => {
  const champ = (id, lab, ac) => '<label class="lab" for="' + id + '">' + lab + '</label><input type="password" id="' + id + '" autocomplete="' + ac + '">';
  modal('Changer mon mot de passe', champ('mm-actuel', 'Mot de passe actuel', 'current-password') + champ('mm-n1', 'Nouveau mot de passe (8 caractères au moins)', 'new-password') + champ('mm-n2', 'Le même, une seconde fois', 'new-password') + '<div id="mm-err" class="err" role="alert"></div>', [
    { label: 'Annuler', cls: 'ghost' },
    { label: 'Enregistrer', onClick: async el => {
      const actuel = $('#mm-actuel').value, a = $('#mm-n1').value, b = $('#mm-n2').value, err = $('#mm-err');
      err.textContent = '';
      if (!actuel) { err.textContent = 'Tape ton mot de passe actuel.'; return false; }
      if (a.length < 8) { err.textContent = 'Le nouveau mot de passe doit faire 8 caractères au moins.'; return false; }
      if (a !== b) { err.textContent = 'Les deux nouveaux mots de passe ne sont pas identiques.'; return false; }
      if (a === actuel) { err.textContent = 'Le nouveau mot de passe doit être différent de l’actuel.'; return false; }
      el.disabled = true;
      const email = SESSION && SESSION.user && SESSION.user.email;
      const { error: e1 } = await SB.auth.signInWithPassword({ email, password: actuel });
      if (e1) { el.disabled = false; err.textContent = 'Mot de passe actuel incorrect.'; return false; }
      const { error } = await SB.auth.updateUser({ password: a });
      el.disabled = false;
      if (error) { err.textContent = 'Enregistrement impossible : ' + texteSysteme(error.message); return false; }
      toast('Nouveau mot de passe enregistré.');
      if (garderIdentifiants() && window.PasswordCredential && navigator.credentials) {
        try { await navigator.credentials.store(new window.PasswordCredential({ id: email, password: a, name: email })); } catch (x) { /* sans conséquence */ }
      }
      return true;
    } }
  ]);
};
async function changerMdp(e) {
  e.preventDefault();
  const a = $('#n-mdp').value, err = $('#n-err');
  err.textContent = '';
  if (a.length < 8) { err.textContent = 'Le mot de passe doit faire 8 caractères au moins (tu en as tapé ' + a.length + ').'; return; }
  const btn = e.submitter || $('#f-mdp button[type=submit]'); if (btn) btn.disabled = true;
  if (JETON_MDP) {
    // Le lien n'est utilisé qu'ici : il ouvre la connexion juste avant l'enregistrement du nouveau mot de passe.
    const { error: eLien } = await SB.auth.verifyOtp({ token_hash: JETON_MDP, type: 'recovery' });
    oublierJetonMdp();
    if (eLien) { if (btn) btn.disabled = false; RETOUR_LIEN.erreur = 'lien'; RECUP = false; rendreCompte(); return; }
    RECUP = true;
  }
  const { error } = await SB.auth.updateUser({ password: a });
  if (btn) btn.disabled = false;
  if (error) { err.textContent = 'Enregistrement impossible : ' + texteSysteme(error.message); return; }
  RECUP = false; RETOUR_LIEN.erreur = ''; toast('Nouveau mot de passe enregistré. Tu es connecté.');
  // Le téléphone propose d'enregistrer le nouveau mot de passe (Chrome, Android, Edge).
  const adr = SESSION && SESSION.user && SESSION.user.email;
  if (adr) ecrireLS(EMAIL_CLE, garderIdentifiants() ? adr : null);
  if (adr && garderIdentifiants() && window.PasswordCredential && navigator.credentials) {
    try { await navigator.credentials.store(new window.PasswordCredential({ id: adr, password: a, name: adr })); } catch (x) { /* sans conséquence */ }
  }
  rendreCompte();
}
// Déconnecte cet appareil seulement (les autres appareils restent connectés) ; l'e-mail retenu reste proposé.
async function seDeconnecter() { SORTIE = true; oublierBrouillonsDe(brQui()); persoEffacer(); await SB.auth.signOut({ scope: 'local' }); persoEffacer(); RECUP = false; toast('Vous êtes déconnecté.'); location.hash = '#accueil'; }

/* ----- Administration : paramètres ----- */
function champParam(p) {
  const id = 'p-' + p.cle, x = p.valeur;
  if (p.type === 'booleen') return '<select id="' + id + '"><option value="true"' + (x === true ? ' selected' : '') + '>Oui</option><option value="false"' + (x === false ? ' selected' : '') + '>Non</option></select>';
  if (p.type === 'jour') return '<select id="' + id + '">' + JOURS.map((j, i) => '<option value="' + i + '"' + (x === i ? ' selected' : '') + '>' + j + '</option>').join('') + '</select>';
  if (p.type === 'heure') return '<input type="time" id="' + id + '" value="' + esc(x) + '">';
  if (p.type === 'texte') return '<input type="text" id="' + id + '" value="' + esc(x) + '">';
  return '<input type="number" id="' + id + '" min="' + (p.minimum != null ? esc(p.minimum) : '0') + '" step="' + (p.type === 'decimal' ? '0.1' : '1') + '" inputmode="decimal" value="' + esc(x) + '">';
}
function lireParam(p) {
  const x = $('#p-' + p.cle).value;
  if (p.type === 'booleen') return x === 'true';
  if (p.type === 'jour') return Number(x);
  if (p.type === 'heure' || p.type === 'texte') return x;
  const n = Number(String(x).replace(',', '.'));
  return x === '' || isNaN(n) ? null : n;
}
TAB.parametres = {
  body: () => {
    if (!PARAMS.length) return note('Paramètres introuvables : la migration 0001 n’a pas encore été exécutée dans Supabase.', 'r');
    const sections = PARAMS.map(p => p.section).filter((x, i, a) => x !== 'Clans' && a.indexOf(x) === i);
    return note('Chaque changement s’applique tout de suite et reste dans l’historique.') + (PARAMS.some(p => p.cle === 'cartes_indisponibles') ? '' : note('Cartes disponibles : la migration 0030 n’a pas encore été exécutée dans Supabase.', 'a'))
      + '<p class="small"><a href="#admin-clans-reglages">Les réglages des clans sont dans la rubrique Clans.</a></p>' + sections.map(sectionParams).join('') + HIST_PARAMS;
  }
};
const HIST_PARAMS = '<div class="panel"><h3>Derniers changements</h3><div id="param-hist" class="mute small">Chargement…</div></div>';
const sectionParams = sec => '<section class="adm-params"><h3>' + esc(sec) + '</h3>'
  + '<table role="presentation"><tbody>' + PARAMS.filter(p => p.section === sec && p.cle !== 'cartes_indisponibles_motif').map(p =>
    p.cle === 'cartes_indisponibles' ? '<tr><td colspan="3">' + ligneCartes() + '</td></tr>' :
      '<tr><td><label for="p-' + esc(p.cle) + '">' + esc(texteSysteme(p.libelle)) + '</label></td>'
      + '<td>' + champParam(p) + '</td>'
      + '<td><button class="btn sm" type="button" data-act="param-enregistrer" data-k="' + esc(p.cle)
      + '" aria-label="Enregistrer — ' + esc(texteSysteme(p.libelle)) + '">Enregistrer</button></td></tr>'
  ).join('') + '</tbody></table></section>';
// Section « Clans » des paramètres, rangée dans la rubrique Clans (Katana, 22/12/2026).
TAB['clans-reglages'] = { body: () => note('Chaque changement s’applique tout de suite et reste dans l’historique.') + sectionParams('Clans') + HIST_PARAMS };
// Cartes disponibles (migration 0030) : une ligne « Cartes disponibles » dans la section Matchs, avec un bouton
// « Ouvrir » qui déroule le tableau des cartes du jeu, une case par carte (cochée = jouable), et un motif facultatif.
// Ces deux réglages se changent ici, jamais en texte séparé par des virgules.
function resumeCartes() { const n = cartesLibres().length, d = n - cartesIndispo().length; return d + ' disponible' + (d > 1 ? 's' : '') + ' sur ' + n; }
function ligneCartes(ouvert = false) {
  const ind = cartesIndispo();
  return '<details id="cartes-dispo" class="cartes-dispo"' + (ouvert ? ' open' : '') + '><summary><b>Cartes disponibles</b> <span class="small mute" id="cd-resume">(' + resumeCartes() + ')</span> <span class="btn sm"><span class="ouv">Ouvrir</span><span class="fer">Fermer</span></span></summary>'
    + '<p class="small mute">Cochez les cartes jouables. Le total en haut change après l’enregistrement.</p>'
    + '<div class="cd-liste">'
    + cartesLibres().map((c, i) => '<label for="cd-' + i + '"><input type="checkbox" id="cd-' + i + '" data-carte="' + esc(c) + '"' + (ind.indexOf(c) < 0 ? ' checked' : '') + '><span>' + esc(c) + '<small aria-hidden="true">Indisponible</small></span></label>').join('')
    + '</div>'
    + '<div class="cd-effets small"><b>Si vous décochez une carte</b>'
    + '<p>À l’enregistrement, la rotation de l’administration saute cette carte et les dates à venir sont recalculées immédiatement.</p>'
    + '<p>Pour les matchs libres, la carte ne peut plus être choisie. Si un match est déjà prévu sur cette carte, son organisateur reçoit une notification pour la changer.</p></div>'
    + '<label class="lab" for="cd-motif">Motif public (facultatif)</label><input type="text" id="cd-motif" maxlength="200" value="' + esc(PARAM.cartes_indisponibles_motif || '') + '" placeholder="Ex. Bug au démarrage">'
    + '<div class="row-btns"><button class="btn sm" type="button" data-act="cartes-enregistrer">Enregistrer les cartes</button></div>'
    + '<p class="small dim">Si le jeu ajoute ou retire une carte, modifiez « Cartes du jeu » dans Paramètres → Matchs.</p></details>';
}
async function enregistrerCartes() {
  const ind = Array.from(document.querySelectorAll('#cartes-dispo input[data-carte]')).filter(x => !x.checked).map(x => x.dataset.carte);
  const motif = v('cd-motif');
  // Le motif d'abord : la notification envoyée à l'organisateur le reprend.
  for (const [cle, val] of [['cartes_indisponibles_motif', motif], ['cartes_indisponibles', ind.join(', ')]]) {
    const { data, error } = await SB.from('parametres').update({ valeur: val }).eq('cle', cle).select();
    if (error) { toast('Refusé : ' + error.message, true); return; }
    if (!data || !data.length) { toast('Modification refusée : droits insuffisants.', true); return; }
    const p = PARAMS.find(x => x.cle === cle); if (p) p.valeur = data[0].valeur; PARAM[cle] = data[0].valeur;
  }
  toast('Cartes enregistrées : ' + resumeCartes() + '.');
  const r = document.getElementById('cd-resume'); if (r) r.textContent = '(' + resumeCartes() + ')';
  afficherParamsTextes(); chargerHistorique();
}
async function enregistrerParam(cle) {
  const p = PARAMS.find(x => x.cle === cle); if (!p) return;
  const val = lireParam(p);
  if (val === null) { toast('Valeur invalide.', true); return; }
  const { data, error } = await SB.from('parametres').update({ valeur: val }).eq('cle', cle).select();
  if (error) { toast('Refusé : ' + error.message, true); return; }
  if (!data || !data.length) { toast('Modification refusée : droits insuffisants.', true); return; }
  p.valeur = data[0].valeur; PARAM[cle] = p.valeur;
  toast('Paramètre enregistré.'); rendreBandeau(); afficherParamsTextes(); chargerHistorique();
}
async function chargerHistorique() {
  const z = $('#param-hist'); if (!z || !SB) return;
  const { data, error } = await (UI.tab === 'clans-reglages' ? SB.from('parametres_historique').select('*').in('cle', PARAMS.filter(p => p.section === 'Clans').map(p => p.cle)) : SB.from('parametres_historique').select('*')).order('modifie_le', { ascending: false }).limit(15);
  if (!$('#param-hist')) return;
  if (error) { z.textContent = 'Historique illisible : ' + error.message; return; }
  const lib = k => (PARAMS.find(p => p.cle === k) || {}).libelle || k;
  z.innerHTML = data.length ? '<ul class="taches">' + data.map(h => '<li><span>' + esc(lib(h.cle)) + ' : ' + esc(JSON.stringify(h.ancienne_valeur)) + ' → ' + esc(JSON.stringify(h.nouvelle_valeur)) + '</span><span class="dim nowrap">' + esc(new Date(h.modifie_le).toLocaleString('fr-FR', { timeZone: 'Indian/Antananarivo' })) + '</span></li>').join('') + '</ul>' : 'Aucun changement pour l’instant.';
}

/* ----- Administration : accès des joueurs ----- */
TAB.acces = {
  charger: () => chargerVolsever(),
  shell: () => `<div class="adm-acces">
    <section class="panel acces-mdp">
      <h3>Mot de passe oublié</h3>
      <p class="small mute" id="l-aide">Aucun e-mail n’est envoyé. Transmettez le lien au joueur en privé sur Messenger.</p>
      <label class="lab" for="l-email">E-mail du compte du joueur</label>
      <input type="email" id="l-email" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="l-aide">
      <button class="btn" type="button" data-act="lien-creer">Créer le lien</button>
      <p class="small mute">Usage unique · Valable 1 heure · Aussi dans la fiche de chaque membre (bouton « Lien de nouveau mot de passe »)</p>
      <div id="l-sortie" aria-live="polite"></div>
    </section>
    <section class="panel" id="vs-panneau"><h3>Appels à volsever</h3><p class="mute small attente" role="status"><span>Chargement…</span></p></section>
  </div>`,
  body: () => ''
};
// Lien « Choisir un nouveau mot de passe » créé par l'administration (envoyé par Messenger).
async function lienMdpPour(email) {
  const { data, error } = await SB.functions.invoke('lien-reinitialisation', { body: { email } });
  if (!error && data && data.lien) return { lien: data.lien };
  let m = data && data.erreur;
  if (!m && error && error.context && typeof error.context.json === 'function') { try { m = (await error.context.json()).erreur; } catch (e) { m = ''; } }
  return { erreur: m || 'Création impossible. La fonction « lien-reinitialisation » est-elle installée dans Supabase ?' };
}
// Message Messenger prêt à copier (20/12/2026) : le joueur n'a qu'à appuyer sur le lien puis taper son nouveau mot de passe.
const messageLienMdp = lien => 'Salut ! Voici ton lien pour choisir un nouveau mot de passe DFMM Community :\n\n' + lien
  + '\n\n1. Appuie sur le lien.\n2. Tape ton nouveau mot de passe (8 caractères au moins).\n3. Appuie sur « Enregistrer » : tu es connecté.\n\n'
  + 'Le lien sert une seule fois et reste valable 1 heure. Si un message « lien plus valable » s’affiche, réponds-moi ici.\n\nKatana — DFMM Community';
function sortieLienMdp(lien) {
  return '<label class="lab" for="l-lien">Message à envoyer au joueur sur Messenger</label><p class="small mute">Le lien ne sert qu’au moment où le joueur enregistre son nouveau mot de passe : l’aperçu de Messenger ne l’use plus.</p><textarea id="l-lien" class="msg-out" rows="9" readonly>' + esc(messageLienMdp(lien)) + '</textarea><div class="row-btns"><button class="btn" type="button" data-act="lien-copier">Copier le message</button></div>';
}
async function creerLien(b) {
  const email = v('l-email').toLowerCase(), out = $('#l-sortie');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { out.innerHTML = '<p class="err">Adresse e-mail invalide.</p>'; return; }
  b.disabled = true; out.innerHTML = '<p class="mute">Création du lien…</p>';
  const r = await lienMdpPour(email);
  b.disabled = false;
  out.innerHTML = r.lien ? sortieLienMdp(r.lien) : '<p class="err">' + esc(r.erreur) + '</p>';
}
// Depuis la fiche d'un membre : lien créé en un appui avec l'adresse de son inscription.
ACTIONS['fiche-lien-mdp'] = async b => {
  b.disabled = true;
  const r = await lienMdpPour(b.dataset.email || '');
  b.disabled = false;
  const z = $('#fi-lien-mdp'); if (!z) return;
  z.innerHTML = r.lien ? sortieLienMdp(r.lien) : '<p class="err">' + esc(r.erreur) + ' Si le joueur s’est inscrit avec une autre adresse, utilisez Administration > Accès.</p>';
};

/* ---------------- Lot 2A : inscription, membres, sauvegarde ---------------- */
const ADM = { matchs: [], dossiers: [], nbInsc: 0, derniereSauvegarde: null, sauvegardeEnRetard: false };
let INS = { cands: [], anciens: [] }, MB = [];
const STATUTS_MB = { en_attente: 'En attente', precisions: 'Précisions demandées', actif: 'Actif', refuse: 'Refusée', retire: 'Retiré', exclu: 'Exclu' };
const matTxt = n => n ? 'DFMM-' + n : '—';
async function chargerCompteursAdmin() {
  if (!SB) return;
  const [a, b, c, vs, mt, ct, li, ms, cn, dn, al, cl] = await Promise.all([
    SB.from('membres').select('id', { count: 'exact', head: true }).in('statut', ['en_attente', 'precisions']),
    SB.from('journal').select('date').eq('type', 'Sauvegarde').order('date', { ascending: false }).limit(1),
    SB.from('demandes').select('id', { count: 'exact', head: true }).eq('statut', 'en_attente'),
    SB.from('volsever_appels').select('id', { count: 'exact', head: true }).neq('resultat', 'quota').gte('cree_le', new Date(Date.now() - 86400000).toISOString()),
    SB.from('matchs').select('id', { count: 'exact' }).in('statut', ['brouillon', 'attente']).order('id'),
    SB.from('sanctions').select('id', { count: 'exact', head: true }).not('conteste_le', 'is', null).is('decision_recours', null).eq('statut', 'active'),
    SB.from('dossiers').select('id, match_id, matchs(fin)', { count: 'exact' }).eq('statut', 'ouvert'),
    SB.from('messages').select('id', { count: 'exact', head: true }).eq('de_katana', false).is('lu_le', null),
    SB.from('creneaux').select('id', { count: 'exact', head: true }).is('vu_le', null),
    SB.from('contributions').select('id', { count: 'exact', head: true }).eq('statut', 'declaree'),
    SB.from('alertes').select('type, nombre, cree_le, dernier_le').is('vue_le', null).order('dernier_le', { ascending: false }),
    SB.rpc('clans_a_traiter')
  ]);
  ADM.clans = (cl && cl.data) || {};   // avant la migration 0086 : fonction absente, compteurs à 0
  ADM.alertes = (al && !al.error && al.data) || [];   // avant la migration 0039 : table absente, aucune alerte
  ADM.nbDons = (dn && !dn.error && dn.count) || 0;   // avant la migration 0028 : table absente, compteur à 0
  ADM.nbCreneaux = (cn && cn.count) || 0;
  ADM.nbMessages = (ms && ms.count) || 0;
  ADM.nbDossiers = (li && li.count) || 0;
  ADM.nbMatchs = mt.count || 0;
  // Accès direct depuis le tableau de bord (priorité 5) : le seul match ou le seul dossier s'ouvre en un appui.
  ADM.matchs = (mt.data || []).map(x => x.id);
  ADM.dossiers = (li && li.data) || [];
  ADM.nbContest = (ct && ct.count) || 0;
  ADM.nbInsc = a.count || 0;
  ADM.nbDem = c.count || 0;
  ADM.vsJour = vs.count || 0;
  const limJ = Number(PARAM.volsever_max_jour), pctA = Number(PARAM.volsever_alerte_pct);
  ADM.vsAlerte = limJ > 0 && pctA > 0 && ADM.vsJour >= limJ * pctA / 100;
  ADM.derniereSauvegarde = b.data && b.data[0] ? b.data[0].date : null;
  ADM.sauvegardeEnRetard = !ADM.derniereSauvegarde || Date.now() - new Date(ADM.derniereSauvegarde).getTime() > 7 * 86400000;
}

function dessinerOnglets() {
  const z = $('#adm-tabs'); if (!z) return;
  const lien = k => { const n = compteurTab(k); return '<a href="#admin-' + k + '"' + (UI.admVue === 'tab' && UI.tab === k ? ' class="on" aria-current="page"' : '') + '>' + esc(libTab(k)) + (n ? '<span class="cpt">' + n + '</span>' : '') + '</a>'; };
  z.innerHTML = ADM_GRP.map(g => '<div class="adm-grp"><a class="adm-grp-t" href="#admin-r-' + g.k + '">' + esc(g.t.toUpperCase()) + '</a>' + g.tabs.filter(k => TABS_ACTIFS.indexOf(k) >= 0).map(lien).join('') + '</div>').join('');
}
function redessinerOnglets() { dessinerOnglets(); if (UI.vue === 'admin' && ADMIN && UI.admVue !== 'tab') rendrePageAdmin(); }

/* ----- Formulaire public d'inscription ----- */
// Inscription en 4 étapes (refonte du 06/12/2026) : un seul formulaire, découpé en pages ; l'envoi et les contrôles restent les mêmes.
const INS_PAGES = [
  { t: 'Identité', h: 'Qui es-tu ?', p: 'Toutes les informations sont obligatoires.', k: ['nom_reel', 'nom_gamer', '*alias-aide', 'email', '*mdp', 'date_naissance', 'genre', 'facebook'] },
  { t: 'Compte de jeu', h: 'Ton compte de jeu', p: 'On en a besoin pour relier tes matchs à ton matricule.', k: ['pseudo', 'uid', '*uid-aide', '*capture', '*compte2'] },
  { t: 'Origine', h: 'Origine et langue', p: 'DFMM Community est réservée aux joueurs malgaches, à Madagascar ou à l’étranger.', k: ['residence', 'province', 'zone', 'pays', 'comprend_mg', 'parle_mg', 'origine_mg'] },
  { t: 'Règlement', h: 'Dernière étape', p: 'Vérifie et accepte le règlement.', k: ['*recap', 'acc_dfmm', 'acc_uv', 'acc_donnees', 'acc_approbation'] }
];
const INS_EXTRA = {
  mdp: '<div class="fld"><label class="lab" for="i-mdp">Mot de passe <span class="dim">*</span></label><input type="password" id="i-mdp" autocomplete="new-password" placeholder="8 caractères au moins"></div><div class="fld"><label class="lab" for="i-mdp2">Confirmer le mot de passe <span class="dim">*</span></label><input type="password" id="i-mdp2" autocomplete="new-password" placeholder="Le même"></div>',
  'alias-aide': '<div class="fld full"><div class="carte-coins ins-aide"><b>Choisis bien ton alias</b><ol class="small">' + POURQUOI_ALIAS + '<li>Après ton inscription, tu pourras le changer toi-même <b>une seule fois</b>. Ensuite, il faudra l’accord de l’administration.</li></ol></div></div>',
  'uid-aide': '<div class="fld full"><div class="carte-coins ins-aide"><b>Où trouver mon UID ?</b><ol class="small"><li>Ouvre ton profil dans le jeu.</li><li>L’UID est sous ton pseudo.</li><li>Fais une capture de cet écran.</li></ol></div></div>',
  capture: '<div class="fld full"><label class="lab" for="i-capture">Capture du profil <span class="dim">*</span></label><label class="ins-fichier" for="i-capture"><span>' + '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3l2-3h6l2 3h3v13H4z"/><circle cx="12" cy="13" r="4"/></svg>' + '</span><b id="i-capture-nom">Ajouter la capture</b><span class="small mute">Pseudo et UID bien visibles</span></label><input type="file" id="i-capture" accept="image/*" class="ins-fichier-in"></div>',
  compte2: '<div class="fld full"><p class="small mute ins-note">Tu pourras ajouter un 2e compte plus tard, depuis ton espace membre.</p></div>',
  recap: '<div class="fld full"><div class="panel ins-recap" id="ins-recap"></div></div>'
};
function insPageHtml(D, i) {
  const P = INS_PAGES[i];
  return '<div class="ins-page" data-p="' + (i + 1) + '"><div class="surtitre">ÉTAPE ' + (i + 1) + ' SUR 4</div><h2>' + esc(P.h) + '</h2><p class="mute">' + esc(P.p) + '</p><div class="grid-f">'
    + P.k.map(k => k.charAt(0) === '*' ? INS_EXTRA[k.slice(1)] : champHtml(D.champs.find(f => f.k === k), {}, 'i-')).join('') + '</div></div>';
}
function insAller(n) {
  const f = $('#f-inscription'); if (!f) return;
  f.dataset.page = String(n);
  $$('#f-inscription .ins-prog li').forEach((li, i) => { li.classList.toggle('fait', i < n); li.classList.toggle('ici', i === n - 1); });
  $('#i-retour').textContent = 'Retour';
  $('#i-suite').hidden = n === 4; $('#i-envoyer').hidden = n !== 4;
  $('#i-err').textContent = '';
  if (n === 4) insRecap();
  const h = $('#f-inscription'); if (h && h.getBoundingClientRect().top < 0) window.scrollTo(0, window.scrollY + h.getBoundingClientRect().top - 80);
}
function insRecap() {
  const o = lireChamps(DEM.inscription.champs, 'i-'), z = $('#ins-recap'); if (!z) return;
  const res = o.residence === 'Madagascar' ? [o.province, o.zone].filter(Boolean).join(', ') || 'Madagascar' : o.residence === 'Étranger' ? 'Étranger' + (o.pays ? ' (' + o.pays + ')' : '') : '—';
  z.innerHTML = '<div class="surtitre">RÉCAPITULATIF</div><dl class="kv"><dt>Alias</dt><dd>' + esc(o.nom_gamer || '—') + '</dd><dt>Pseudo · UID</dt><dd>' + esc((o.pseudo || '—') + ' · ' + (L.normUid(o.uid || '') || '—')) + '</dd><dt>Résidence</dt><dd>' + esc(res) + '</dd></dl><button type="button" class="lien" data-act="ins-page" data-p="1">Modifier</button>';
}
// Contrôle d'une page avant « Continuer » : champs obligatoires de la page, puis les mêmes vérifications qu'à l'envoi.
function insVerifierPage(n) {
  const D = DEM.inscription, o = lireChamps(D.champs, 'i-'); if (o.uid) o.uid = L.normUid(o.uid);
  const champs = D.champs.filter(f => INS_PAGES[n - 1].k.indexOf(f.k) >= 0);
  let m = verifierChamps(champs, o) || (D.verif ? D.verif(o) : '');
  if (!m && n === 1) { const mdp = $('#i-mdp').value; if (mdp.length < 8) m = 'Le mot de passe doit faire 8 caractères au moins.'; else if (mdp !== $('#i-mdp2').value) m = 'Les deux mots de passe ne sont pas identiques.'; }
  if (!m && n === 2 && !$('#i-capture').files[0]) m = 'Ajoute la capture de ton profil de jeu.';
  return m;
}
ACTIONS['cl-ouvrir'] = b => { const k = b.dataset.k; UI.clOuvert[k] = !UI.clOuvert[k]; const s2 = b.closest('.cl-acc'); s2.classList.toggle('ouvert', UI.clOuvert[k]); b.setAttribute('aria-expanded', UI.clOuvert[k]); };
ACTIONS['cl-top10'] = b => { const k = b.dataset.k; UI.clTop10[k] = !UI.clTop10[k]; const s2 = b.closest('.cl-acc'); s2.classList.toggle('top10', UI.clTop10[k]); b.textContent = UI.clTop10[k] ? 'Voir seulement le top 3' : 'Voir le top 10'; };
ACTIONS['cl-archives'] = () => { const a = $('#cl-archives'); a.hidden = !a.hidden; if (!a.hidden) $('#cl-arch').focus(); };
ACTIONS['voir-mdp'] = b => { const i = $('#' + (b.dataset.champ || 'c-mdp')); if (!i) return; i.type = i.type === 'password' ? 'text' : 'password'; b.setAttribute('aria-label', i.type === 'password' ? 'Afficher le mot de passe' : 'Cacher le mot de passe'); };
ACTIONS['ins-page'] = b => insAller(Number(b.dataset.p));
ACTIONS['ins-suite'] = async () => {
  const f = $('#f-inscription'), n = Number(f.dataset.page || 1), m = insVerifierPage(n), b = $('#i-suite');
  if (m) { $('#i-err').textContent = m; return; }
  if (n === 1) {   // alias déjà pris ou ressemblant : dit tout de suite ; sans réponse, la fonction « inscription » revérifie à l'envoi
    if (b.disabled) return;
    b.disabled = true;
    let libre = null;
    try { libre = (await Promise.race([SB.rpc('alias_disponible', { p_alias: v('i-nom_gamer') }), new Promise(ok => setTimeout(ok, 6000, {}))])).data; } catch (x) { /* revérifié à l'envoi */ }
    b.disabled = false;
    if (!f.isConnected || f.dataset.page !== '1') return;
    if (libre === false) { $('#i-err').textContent = ALIAS_PRIS; $('#i-nom_gamer').focus(); return; }
  }
  insAller(n + 1);
};
ACTIONS['ins-retour'] = () => { const n = Number($('#f-inscription').dataset.page || 1); if (n > 1) insAller(n - 1); else location.hash = '#accueil'; };
document.addEventListener('change', e => { if (e.target.id === 'i-capture') { const f = e.target.files[0], b = $('#i-capture-nom'); if (b) b.textContent = f ? 'Capture ajoutée : ' + f.name : 'Ajouter la capture'; } });
function rendreInscription() {
  const z = $('#ins-zone');
  if (!PRET) { z.innerHTML = '<p class="mute attente" role="status"><span>Chargement…</span></p>'; return; }
  if (!SB) { z.innerHTML = note('Inscription impossible pour le moment : connexion à la base indisponible.', 'r'); return; }
  if (PARAM.inscriptions_ouvertes !== true) { z.innerHTML = note('Les inscriptions à DFMM Community sont fermées pour le moment. Les membres déjà approuvés (DFMM-1 à DFMM-25) se réinscriront à ce moment-là et garderont leur matricule.'); return; }
  if (SESSION) { z.innerHTML = note('Vous êtes connecté : votre inscription est déjà enregistrée. Suivez-la dans « Mon compte ».') + '<a class="btn" href="#compte">Mon compte</a>'; return; }
  if ($('#f-inscription')) return;
  const D = DEM.inscription;
  z.innerHTML = '<form id="f-inscription" class="ins-form" novalidate data-brouillon="inscription" data-page="1"><ol class="ins-prog">' + INS_PAGES.map(x => '<li><span></span>' + esc(x.t) + '</li>').join('') + '</ol>'
    + '<div id="ins-champs">' + INS_PAGES.map((x, i) => insPageHtml(D, i)).join('') + '</div>'
    + '<p class="small mute ins-info">UID et e-mail vérifiés automatiquement. Après l’envoi, tu recevras un code à envoyer à la page DFMM sur Messenger (' + lienPageDfmm('ouvrir la page Facebook DFMM') + '), depuis le compte Facebook indiqué. Tes réponses sont gardées sur cet appareil jusqu’à l’envoi (' + BROUILLON_JOURS + ' jours au plus), sauf le mot de passe et la capture : tu peux quitter la page pour chercher une information.</p>'
    + '<div id="i-err" class="err" role="alert"></div><div class="ins-btns"><button class="btn ghost" type="button" data-act="ins-retour" id="i-retour">Retour</button><button class="btn" type="button" data-act="ins-suite" id="i-suite">Continuer</button><button class="btn" type="submit" id="i-envoyer" hidden>Envoyer mon inscription</button></div></form>';
  insAller(1);
  majVisibilite(D.champs, 'i-', $('#ins-champs'));
}
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('#ins-champs')) majVisibilite(DEM.inscription.champs, 'i-', $('#ins-champs')); if (e.target.id === 'mb2-rech') afficherMembres(); });
document.addEventListener('change', e => { if (e.target.closest && e.target.closest('#ins-champs')) majVisibilite(DEM.inscription.champs, 'i-', $('#ins-champs')); });
async function erreurFonction(data, error, defaut) {
  let t = data && data.erreur;
  if (!t && error && error.context && typeof error.context.json === 'function') { try { t = (await error.context.json()).erreur; } catch (x) { t = ''; } }
  return texteSysteme(t || defaut);
}
// Code que le joueur envoie à la page DFMM sur Messenger, depuis le compte Facebook indiqué (preuve que le profil est le sien).
function blocCodeMessenger(code) {
  return '<div class="panel" style="margin:12px 0"><h3>Dernière étape : votre code Messenger</h3><p>Envoyez ce code en message privé à la ' + lienPageDfmm() + ', <b>depuis le compte Facebook que vous avez indiqué</b> :</p><p style="font-size:1.6em;letter-spacing:.12em"><b>' + esc(code) + '</b></p><p class="small">1. Touchez le bouton ci-dessous : la page DFMM s’ouvre (dans l’application Facebook si elle est installée).<br>2. Touchez « Message » (ou « Envoyer un message »).<br>3. Collez ou tapez le code, puis envoyez.</p><div class="row-btns">' + lienPageDfmm('Ouvrir la page DFMM', 'btn') + '</div><p class="mute small">L’administration vérifie que le code vient bien de ce compte avant d’approuver votre inscription. Vous retrouverez ce code dans « Mon compte ».</p></div>';
}
// Code de confirmation par e-mail (migration 0044, choix de Katana du 13/12/2026) : bloc de « Mon compte »
// pour une inscription en attente. Rien n'apparaît tant que le réglage « code_email_actif » est à non.
async function afficherCodeEmail(erreur) {
  const z = $('#cm-code-email'); if (!z || !SB) return;
  const { data: e, error } = await SB.rpc('etat_code_email');
  if (!z.isConnected) return;
  if (error || !e || (!e.actif && !e.confirme_le)) { z.innerHTML = ''; return; }
  if (e.confirme_le) { z.innerHTML = note('✓ Ton adresse e-mail est confirmée (' + dateLoc(e.confirme_le) + ').'); return; }
  const enCours = e.code_envoye && !e.expire && e.essais_restants > 0;
  z.innerHTML = '<div class="panel" style="margin:12px 0"><h3>Confirme ton adresse e-mail</h3>'
    + '<p>' + (enCours ? 'Un e-mail t’a été envoyé. <b>Pensez à vérifier vos spams dans Gmail.</b> (regarde aussi « Promotions »). Appuie sur le bouton « Confirmer mon adresse » de l’e-mail, ou tape ici le code à 6 chiffres qu’il contient :'
      : e.code_envoye && e.expire ? 'Ton code a expiré : demande un nouveau code.'
      : e.code_envoye ? 'Trop d’essais avec ce code : demande un nouveau code.'
      : 'Demande ton code : il arrive par e-mail. <b>Pensez à vérifier vos spams dans Gmail.</b>') + '</p>'
    + (enCours ? '<label class="lab" for="cm-code-email-v">Code reçu par e-mail</label><input id="cm-code-email-v" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456" style="max-width:10em;letter-spacing:.12em">' : '')
    + '<p class="err" id="cm-code-email-err">' + esc(erreur || '') + '</p>'
    + '<div class="row-btns">' + (enCours ? '<button class="btn" type="button" data-act="moi-code-email">Confirmer</button>' : '')
    + (e.envois_restants > 0 ? '<button class="btn ghost" type="button" data-act="moi-code-email-renvoi">' + (e.code_envoye ? 'Renvoyer le code' : 'Recevoir le code') + '</button>' : '') + '</div>'
    + '<p class="mute small">' + (enCours ? 'Essais restants : ' + e.essais_restants + '. ' : '') + (e.envois_restants > 0 ? 'Envois encore possibles sur 24 heures : ' + e.envois_restants + '.' : 'Plus d’envoi possible pour le moment : réessaie dans 24 heures.') + ' L’administration voit si ton adresse est confirmée.</p></div>';
}
// Délai de traitement annoncé aux joueurs (réglage « delai_traitement_h », migration 0019 ; 0 ou absent = rien).
function delaiTraitement() { const h = Number(PARAM.delai_traitement_h); return Number.isFinite(h) && h > 0 ? 'jusqu’à ' + h + ' h' : ''; }
async function soumettreInscription(e) {
  e.preventDefault();
  const D = DEM.inscription, err = $('#i-err'), btn = e.submitter;
  if ($('#f-inscription').dataset.page !== '4') { ACTIONS['ins-suite'](); return; }   // touche Entrée avant la dernière étape = « Continuer »
  const o = lireChamps(D.champs, 'i-');
  if (o.uid) o.uid = L.normUid(o.uid);
  const mdp = $('#i-mdp').value, f = $('#i-capture').files[0];
  let m = verifierChamps(D.champs, o) || (D.verif ? D.verif(o) : '');
  if (!m && mdp.length < 8) m = 'Le mot de passe doit faire 8 caractères au moins.';
  if (!m && mdp !== $('#i-mdp2').value) m = 'Les deux mots de passe ne sont pas identiques.';
  if (!m && !f) m = 'Ajoutez la capture de votre profil de jeu.';
  err.textContent = m;
  if (m) return;
  if (btn) btn.disabled = true;
  try {
    const img = await reduireImage(f, 1600, 0.85);
    const fd = new FormData();
    fd.append('donnees', JSON.stringify(Object.assign({}, o, { mot_de_passe: mdp })));
    fd.append('capture', new File([img], 'profil.jpg', { type: 'image/jpeg' }));
    const { data, error } = await SB.functions.invoke('inscription', { body: fd });
    if (error || !data || !data.ok) throw new Error(await erreurFonction(data, error, 'Inscription impossible pour le moment. Réessayez plus tard.'));
    oublierBrouillon('inscription');
    $('#ins-zone').innerHTML = note('Inscription envoyée. L’administration vérifie chaque inscription à la main' + (delaiTraitement() ? ' : comptez ' + delaiTraitement() + ' après l’envoi de votre code Messenger' : '') + '. Vous pouvez déjà vous connecter avec votre e-mail et votre mot de passe pour suivre son état.')
      + (data.code_messenger ? blocCodeMessenger(data.code_messenger) : '')
      + (data.code_email === 'envoye' ? note('Un e-mail de confirmation a été envoyé à votre adresse. Appuyez sur son bouton « Confirmer mon adresse ». <b>Pensez à vérifier vos spams dans Gmail.</b>')
        : data.code_email === 'echec' || data.code_email === 'limite' ? note('Le code de confirmation par e-mail n’a pas pu partir : vous pourrez le redemander dans « Mon compte ».', 'a') : '')
      + (data.ecart_pseudo ? note('Le pseudo lu sur votre profil de jeu est « ' + esc(data.pseudo_retenu) + ' » : c’est celui-ci qui est enregistré. L’administration va vérifier.', 'a') : '')
      + '<a class="btn" href="#compte">Me connecter</a>';
    window.scrollTo(0, 0);
  } catch (x) { err.textContent = x.message; }
  finally { if (btn) btn.disabled = false; }
}

/* ----- Mon compte : dossier du membre ----- */
/* ----- Mon compte (lot 2B) : comptes, notifications, demandes, démarches ----- */
let DOS = null;
const TYPES_DEM = { compte2: 'Ajout d’un 2e compte', compte_actif: 'Changement de compte actif', retrait: 'Retrait', pseudo: 'Changement de pseudo', effacement: 'Effacement des données', alias: 'Changement d’alias' };
const STATUTS_DEM = { en_attente: 'En attente', precisions: 'Précisions demandées', acceptee: 'Acceptée', refusee: 'Refusée', annulee: 'Annulée' };
const STATUTS_CPT = { actif: 'actif', en_pause: 'en pause', remplace: 'remplacé' };
const dateLoc = iso => iso ? fDT(L.versLocal(iso)) : '—';
async function majPastilleCompte() {
  const lien = $('#nav-compte');
  if (UI.vue !== 'accueil') chargerActualites().then(majPastilleActus);
  if (!SESSION) { MOI = null; etiquetteNav(lien, 'Mon compte', 0); return; }
  let n = 0;
  if (SESSION_HORS) { const c = persoLire('dossier'); MOI = c ? c.v.m : null; n = c ? c.v.notif.filter(x => !x.lu).length : 0; }   // hors connexion : la copie
  else {
  if (SB && !MOI) { const r = await SB.from('membres').select('id, matricule, nom_gamer, statut, hors_concours, comptes_jeu(pseudo, statut)').eq('user_id', SESSION.user.id).maybeSingle(); MOI = (r && r.data) || (panneInternet(r && r.error) && (persoLire('dossier') || { v: {} }).v.m) || null; if (MOI && UI.vue === 'classements') rendreClassementsPublic(); }
  if (SB && !ADMIN) {
    const [r, mg] = await Promise.all([SB.from('notifications').select('id', { count: 'exact', head: true }).eq('lu', false), SB.from('messages').select('id', { count: 'exact', head: true }).eq('de_katana', true).is('lu_le', null)]);
    n = (r.count || 0) + ((mg && mg.count) || 0);
  } else if (SB && ADMIN) {
    // Administrateur relié à une fiche de joueur (DFMM-6) : seulement les notifications non lues de cette fiche.
    const { data: moi } = await SB.from('membres').select('id').eq('user_id', SESSION.user.id).maybeSingle();
    if (moi) { const r = await SB.from('notifications').select('id', { count: 'exact', head: true }).eq('membre_id', moi.id).eq('lu', false); n = r.count || 0; }
  }
  }
  etiquetteNav(lien, 'Mon compte', n, 'notification(s) non lue(s)');
  etiquetteNav($('#top-moi'), pseudoMoi() || 'Mon compte', n, 'notification(s) non lue(s)');
  const cl = $('#top-cloche'); if (cl) { cl.querySelector('.pt').hidden = !n; cl.setAttribute('aria-label', 'Notifications' + (n ? ' : ' + n + ' non lue(s)' : '')); }
}
function pseudoMoi() {
  if (!MOI) return '';
  const c = (MOI.comptes_jeu || []).find(x => x.statut === 'actif') || (MOI.comptes_jeu || [])[0];
  return (c && c.pseudo) || MOI.nom_gamer || '';
}
// Libellé d'une entrée du menu (l'icône est gardée) et pastille rouge du nombre de nouveautés.
function etiquetteNav(a, texte, n, quoi) {
  if (!a) return;
  const lb = a.querySelector('.lb'); if (lb) lb.textContent = texte; else a.textContent = texte;
  const old = a.querySelector('.cpt'); if (old) old.remove();
  if (n) a.insertAdjacentHTML('beforeend', '<span class="cpt" aria-label="' + n + ' ' + esc(quoi || '') + '">' + n + '</span>');
}
function historiquePseudos(c) {
  const anciens = (c.pseudos_historique || []).filter(h => h.fin).sort((a, b) => String(b.fin).localeCompare(String(a.fin)));
  return anciens.length ? anciens.map(h => esc(h.pseudo) + ' (jusqu’au ' + fDc(L.versLocal(h.fin)) + ')').join(', ') : '—';
}
// Mon compte en cartes (refonte du 06/12/2026, maquettes validées le 30/11). Les démarches, contrôles et appels à la base
// sont inchangés : seule la mise en page change. Depuis le 22/12/2026 (demande de Katana), la page est rangée par activité
// (Mon profil, Communauté, LEAGUE UV, Soutenir), une ligne par sujet ; chaque ligne ouvre son sous-écran (SOUS_COMPTE).
const ICO_CHEV = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const SOUS_COMPTE = { comptes: 'Mes comptes de jeu', demandes: 'Mes demandes', 'matchs-libres': 'Matchs libres', clans: 'Mon clan', dispos: 'Mes disponibilités', messages: 'Messages avec l’administration', notifs: 'Notifications', 'notifs-reglages': 'Réglage notifications', infos: 'Mes informations' };
const boutonCm = (act, txt, droite) => '<button class="cm-ligne" type="button" data-act="' + act + '"><span>' + txt + '</span><span class="cm-d">' + (droite ? '<span class="dim small">' + droite + '</span>' : '') + ICO_CHEV + '</span></button>';
// « Ma saison » : lue dans le classement publié (public) : matchs validés et meilleure place, en une ligne.
function maSaison(m) {
  const p = PUB && PUB.pub, mat = matTxt(m.matricule);
  if (!p || !p.categories) return 'Aucun classement publié pour le moment';
  let n = 0, best = null;
  p.categories.forEach(c => { const cat = L.CATS.find(x => x.key === c.key); (c.lignes || []).forEach(l => { if (l.mat !== mat) return; n = Math.max(n, Number(l.n) || 0); if (!l.hc && l.rang && (!best || l.rang < best.rang)) best = { rang: l.rang, egal: l.egal, titre: cat ? cat.label : c.key }; }); });
  return n + (n > 1 ? ' matchs validés' : ' match validé') + (m.hors_concours === true ? ' · hors concours' : best ? ' · ' + best.rang + (best.rang === 1 ? 'er' : 'e') + (best.egal ? '=' : '') + ' en ' + esc(best.titre) : '')
    + '<br>' + (p.type === 'Final' ? 'Classement final' : 'Classement provisoire du ' + fD(p.publie_le));
}
// Rubriques de Mon compte (22/12/2026) : une activité par rubrique, une ligne par sujet.
const ICO_RUB = {
  manette: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4M15.5 11.5h.01M18 14h.01"/>',
  fiche: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  bouclier: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  grille: '<path d="M3 4h18v16H3zM3 9h18M3 14h18M9 4v16M15 4v16"/>',
  bulle: '<path d="M4 5h16v11H9l-5 4z"/>',
  liste: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  coupe: '<path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3c0 3 1.5 5 4 5M17 6h4c0 3-1.5 5-4 5M12 15v5M8 20h8"/>',
  epees: '<path d="M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M15 15l5 5M9 15l-5 5"/>',
  coeur: '<path d="M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20z"/>'
};
const ligneRub = (attr, icone, titre, sous, droite) => { const t = /^href=/.test(attr) ? 'a' : 'button';
  return '<' + t + (t === 'button' ? ' type="button"' : '') + ' class="cm-ligne" ' + attr + '><span>' + (ICO_RUB[icone] ? '<svg class="cm-ico" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICO_RUB[icone] + '</svg>' : icone)
    + '<span class="cm-l"><b>' + titre + '</b>' + (sous ? '<span>' + sous + '</span>' : '') + '</span></span><span class="cm-d">' + (droite || '') + ICO_CHEV + '</span></' + t + '>'; };
const rubriqueCm = (titre, lignes, cls) => lignes ? '<section class="cm-rub' + (cls ? ' cm-rub-' + cls : '') + '"><h2>' + titre + '</h2><div class="cm-carte">' + lignes + '</div></section>' : '';
function carteCm(titre, corps, droite, cls) { return '<section class="cm-carte' + (cls ? ' ' + cls : '') + '"><header><h2>' + titre + '</h2>' + (droite || '') + '</header>' + corps + '</section>'; }
const PHOTOS = new Map(Object.entries({
  "d-wolf": "D-Wolf",
  "vyron": "Vyron",
  "nox": "Nox",
  "tempest": "Tempest",
  "shepherd": "Shepherd",
  "martelo": "Martelo",
  "uluru": "Uluru",
  "sineva": "Sineva",
  "gizmo": "Gizmo",
  "rover": "Rover",
  "n-two": "N-Two",
  "luna": "Luna",
  "stinger": "Stinger",
  "hackclaw": "Hackclaw",
  "toxik": "Toxik",
  "raptor": "Raptor",
  "vlinder": "Vlinder",
  "morse": "Morse",
  "assaut": "Assaut",
  "ingenieur": "Ingénieur",
  "soutien": "Soutien",
  "sniper": "Sniper",
  "reconnaissance": "Reconnaissance",
  "polyvalent": "Polyvalent",
  "conducteur": "Conducteur",
  "infiltration": "Infiltration",
  "destructeur-de-vehicules": "Destructeur de véhicules",
  "commandant": "Commandant",
  "mecano": "Mécano"
}));
function imageProfil(code, taille) {
  return PHOTOS.has(code) ? '<img class="photo-profil" alt="" width="' + taille + '" height="' + taille + '" src="icons/profils/' + code + '.svg">' : '';
}
function boutonPhoto(m) {
  return imageProfil(m.photo_profil, 56) + (m.photo_profil ? 'Modifier' : 'Choisir une photo');
}
const GROUPES_PHOTOS = [
  ['Rouge', '#FF5058', ['d-wolf', 'vyron', 'nox', 'tempest', 'martelo', 'assaut']],
  ['Jaune', '#FFD039', ['shepherd', 'uluru', 'sineva', 'gizmo', 'n-two', 'ingenieur', 'mecano']],
  ['Vert', '#34DE90', ['rover', 'stinger', 'toxik', 'vlinder', 'soutien']],
  ['Bleu', '#49ABFF', ['luna', 'hackclaw', 'raptor', 'morse', 'sniper', 'reconnaissance']],
  ['Polyvalent', 'linear-gradient(90deg,#FF5058,#FFD039,#34DE90,#49ABFF)', ['polyvalent']],
  ['Gris', '#ADB8C6', ['conducteur', 'infiltration', 'destructeur-de-vehicules']],
  ['Commandant', '#E0AF54', ['commandant']]
];
ACTIONS['photo-demande'] = () => { fermerModal(); location.hash = '#compte-messages'; };
ACTIONS['ma-photo'] = async bouton => {
  const m = DOS.m;
  bouton.disabled = true;
  const { data, error } = await SB.rpc('photo_commandant_autorisee');
  bouton.disabled = false;
  if (!bouton.isConnected || DOS?.m !== m) return;
  const autorise = !error && data === true;
  const choix = code => '<label><input type="radio" name="ma-photo" value="' + code + '"' +
    (code === 'commandant' && !autorise ? ' disabled' : m.photo_profil === code ? ' checked' : '') +
    '><span>' + imageProfil(code, 44) + esc(PHOTOS.get(code)) + '</span></label>';
  const groupes = GROUPES_PHOTOS.map(([titre, couleur, codes]) =>
    '<h3 class="photos-titre"><i style="background:' + couleur + '"></i>' + titre + '</h3>' +
    '<div class="photos">' + codes.map(choix).join('') + '</div>').join('');
  const reserve = autorise ? '' : '<p class="mute small">' +
    (error ? 'Autorisation impossible à vérifier. Réessaie plus tard.' :
      'Cette photo est réservée aux commandants nommés par l’administration.' +
      (ADMIN ? '' : ' <button type="button" class="btn ghost sm" data-act="photo-demande">Écrire à l’administration</button>')) + '</p>';
  modal('Photo de profil', '<p class="mute">Ta photo apparaît dans les discussions. Une fois choisie, tu peux la remplacer à tout moment.</p>' +
    '<div role="radiogroup" aria-label="Photo de profil" aria-required="true">' + groupes + '</div>' + reserve, [
    { label: 'Annuler', cls: 'ghost' },
    { label: 'Enregistrer', id: 'photo-valider', onClick: async el => {
      const code = $('#modal-b input[name="ma-photo"]:checked')?.value;
      if (!code || !PHOTOS.has(code)) return false;
      const { error } = await SB.rpc('choisir_photo_profil', { p_photo: code });
      if (error) {
        toast(error.code === '42501' ? 'Photo réservée aux commandants.' : 'Photo non enregistrée. Réessaie.', true);
        return false;
      }
      m.photo_profil = code;
      bouton.innerHTML = boutonPhoto(m);
      toast('Photo enregistrée.');
      return el.isConnected;
    } }
  ]);
  const valider = $('#photo-valider');
  valider.disabled = true;
  $('#modal-b [role="radiogroup"]').onchange = e => { valider.disabled = e.target.value === m.photo_profil; };
};

function htmlMonDossier(m) {
  const cpts = m.comptes_jeu || [], motif = esc((m.decision || {}).motif || '');
  const etat = { en_attente: ['Ton inscription est en attente de vérification par l’administration' + (delaiTraitement() ? ' (délai : ' + delaiTraitement() + ' après l’envoi de ton code Messenger)' : '') + '.', ''], precisions: ['L’administration demande des précisions : ' + motif + '. Réponds-lui sur Messenger.', 'a'], refuse: ['Ton inscription n’a pas été acceptée. Motif : ' + motif + '.', 'r'], actif: ['', ''], retire: ['Tu as quitté la ligue. Pour revenir, demande ta réintégration à l’administration sur Messenger : tu garderas ton matricule.', ''], exclu: ['Ton accès à la ligue est fermé.', 'r'] }[m.statut] || ['', ''];
  const pseudo = ((cpts.find(x => x.statut === 'actif') || cpts[0] || {}).pseudo) || m.nom_gamer;
  let h = '<div class="cm-tete grid-fond">' + (m.donnees_effacees ? '' : '<button type="button" class="cm-photo" data-act="ma-photo" aria-label="Choisir ou modifier ma photo de profil">' + boutonPhoto(m) + '</button>') + '<div style="flex:1;min-width:0"><p class="mute" style="margin:0">Salut,</p><h1><span data-profil-clan="' + matTxt(m.matricule) + '"></span>' + esc(pseudo) + '</h1><div class="cm-puces">' + (m.matricule ? '<span class="puce-mat">' + matTxt(m.matricule) + '</span>' : '') + '<span class="puce-st st-' + esc(m.statut) + '">' + esc(STATUTS_MB[m.statut] || m.statut) + '</span>' + (m.hors_concours === true ? '<span class="puce-st">Hors concours</span>' : '') + '<span class="puce-st st-suspendu" id="cm-susp" hidden>Suspendu</span></div></div>'
    + '<a class="btn ghost cm-cloche" href="#compte-notifs"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg><span class="pc-seul">Notifications</span>' + (DOS.notif.some(n => !n.lu) ? '<span class="cpt">' + DOS.notif.filter(n => !n.lu).length + '</span>' : '') + '</a></div>';
  if (etat[0]) h += note(etat[0], etat[1]);
  const codeM = (un(m.membres_prives) || {}).code_messenger;
  if (codeM && (m.statut === 'en_attente' || m.statut === 'precisions')) h += blocCodeMessenger(codeM);
  if (!ADMIN && (m.statut === 'en_attente' || m.statut === 'precisions')) h += '<div id="cm-code-email"></div>';
  if (ADMIN) h += '<p class="mute small">Compte administrateur : les démarches (2e compte, compte actif, pseudo, retrait), les messages à l’administration et l’effacement des données ne sont pas proposés ici.</p>';
  const actif = m.statut === 'actif', membre = actif || !!m.matricule;
  const encours = DOS.dem.filter(d => d.statut === 'en_attente' || d.statut === 'precisions').length;
  // Décisions et convocations : en tête, visibles seulement s'il y en a (délai de contestation de 48 h).
  h += ADMIN ? '' : '<div class="cm-alertes"><div id="mes-sanctions"></div><div id="mes-convocations"></div></div>';
  const profil = (cpts.length ? ligneRub('href="#compte-comptes"', 'manette', 'Mes comptes de jeu', cpts.filter(x => x.statut !== 'remplace').map(x => esc(x.pseudo)).join(' · ')) : '')
    + ligneRub('href="#compte-infos"', 'fiche', 'Mes informations', 'Dossier, mot de passe, données');
  const commu = (m.matricule && !m.donnees_effacees && clansOuverts() ? '<div id="cm-clan" aria-busy="true">' + htmlMonClan(m) + '</div>' : '')
    + (actif ? ligneRub('href="#compte-dispos" id="cm-dispo"', 'grille', 'Mes disponibilités', 'Quand tu peux jouer', '<span id="cm-dispo-etat"></span>') : '')
    + (ADMIN ? '' : ligneRub('href="#compte-messages"', 'bulle', 'Messages à l’administration', '', '<span id="cm-msg-n"></span>'))
    + (DOS.dem.length ? ligneRub('href="#compte-demandes"', 'liste', 'Mes demandes', encours ? encours + ' en cours' : 'Aucune en cours') : '');
  const ligue = membre ? ligneRub('href="#classements"', 'coupe', 'Ma saison', maSaison(m)) + ligneRub('href="#compte-matchs-libres"', 'epees', 'Matchs libres', 'Déclarer, envoyer une capture', '<span id="cm-ml-n"></span>') : '';
  const don = cagOuverte() ? ligneRub('href="#cagnotte"', 'coeur', 'Faire un don', 'Communauté ou LEAGUE UV, par MVola') : '';
  h += '<div class="cm-rubs">' + rubriqueCm('Mon profil', profil) + rubriqueCm('Communauté', commu, 'v') + rubriqueCm('LEAGUE UV', ligue, 'r') + rubriqueCm('Soutenir', don) + '</div>' + BLOC_MAJ_APPLI() + BOUTON_SORTIE;
  return h;
}
// Sous-écran « Mes comptes de jeu » : comptes, pseudo, 2e compte, UID visible ou non.
function htmlMesComptes(m) {
  const cpts = m.comptes_jeu || [];
  let comptes = cpts.map(x => '<div class="cm-ligne statique"><span class="cm-cpt"><span class="cm-av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg></span><span><b>' + esc(x.pseudo) + '</b><span class="dim small" style="display:block">UID ' + esc(x.uid) + (historiquePseudos(x) !== '—' ? ' · anciens pseudos : ' + historiquePseudos(x) : '') + '</span></span></span>' + badge((STATUTS_CPT[x.statut] || x.statut).toUpperCase(), x.statut === 'actif' ? 'g plein' : 'o') + '</div>').join('');
  if (m.statut === 'actif' && !ADMIN) {
    const encours = t => DOS.dem.some(d => d.type === t && (d.statut === 'en_attente' || d.statut === 'precisions'));
    const nb = cpts.filter(x => x.statut !== 'remplace').length, pause = cpts.filter(x => x.statut === 'en_pause');
    const R = reglesSite();
    const prochain = R && m.dernier_changement_compte ? new Date(new Date(m.dernier_changement_compte).getTime() + R.delai_changement_compte_jours * 86400000) : null;
    const attente = prochain && prochain > new Date();
    comptes += (cpts.some(x => x.statut !== 'remplace') ? boutonCm('moi-pseudo', 'Déclarer un nouveau pseudo') : '')
      + (R && nb < R.comptes_max && !encours('compte2') ? boutonCm('moi-compte2', 'Ajouter un 2e compte') : '')
      + (pause.length && !encours('compte_actif') && !attente ? boutonCm('moi-actif', 'Changer de compte actif', R ? 'délai ' + R.delai_changement_compte_jours + ' jours' : '') : '')
      + (attente ? '<p class="cm-pied-c">Prochain changement de compte actif possible le ' + fDT(L.versLocal(prochain.toISOString())) + '.</p>' : '');
  }
  if (m.statut === 'actif' && m.matricule && !m.donnees_effacees) comptes += '<div class="cm-ligne statique"><label class="coche"><input type="checkbox" id="cm-uid-public"' + (m.uid_public ? ' checked' : '') + '><span>Afficher mon UID aux membres<span class="dim small" style="display:block">Dans la <a href="#discussions-joueurs">liste des joueurs</a>, visible seulement par les membres inscrits connectés.</span></span></label></div>';
  return cpts.length ? '<section class="cm-carte">' + comptes + '</section>' : note('Aucun compte de jeu enregistré.');
}
// Sous-écran « Mes demandes » : suivi des démarches envoyées à l'administration.
function htmlMesDemandes() {
  return DOS.dem.length ? '<section class="cm-carte">' + DOS.dem.map(d => '<div class="cm-ligne statique"><span>' + esc(TYPES_DEM[d.type] || d.type) + '<span class="dim small" style="display:block">' + dateLoc(d.cree_le) + (d.motif_decision ? ' · ' + esc(d.motif_decision) : '') + '</span></span>' + badgeStatut(STATUTS_DEM[d.statut]) + '</div>').join('') + '</section>' : note('Aucune demande pour le moment.');
}
// Bouton « Se déconnecter » bien visible, tout en bas de Mon compte (demande de Katana du 13/12/2026).
// Bloc « Application » (15/12/2026) : bouton « Mettre à jour l’application » juste au-dessus de « Se déconnecter ».
const BLOC_MAJ_APPLI = () => '<div class="cm-appli"><p class="small mute"><strong>Application DFMM</strong><span class="maj-version">' + esc(texteVersionAppli()) + '</span></p>' + (DANS_APK && !MODE_BULLE ? '<a class="btn ghost" href="#telephone">Mon téléphone</a><a class="btn ghost" href="#avis-appli">Donner mon avis</a>' : '') + '<button class="btn ghost" type="button" data-act="maj-appli"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 16-1l1 2M3 14l1 2a8.5 8.5 0 0 0 16-1"/></svg>Mettre à jour l’application</button></div>';
const BOUTON_SORTIE = '<div class="cm-sortie"><button class="btn cm-deco" type="button" data-act="deconnexion"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>Se déconnecter</button></div>';

// Sous-écran « Mes informations » : fiche, connexion, effacement des données.
function htmlMesInfos(m) {
  const aliasEnCours = DOS.dem.find(d => d.type === 'alias' && (d.statut === 'en_attente' || d.statut === 'precisions'));
  const aliasTicket = m.statut === 'actif' && !m.donnees_effacees && !m.alias_ticket_le;
  let h = carteCm('Mon dossier', '<div class="cm-corps"><dl class="kv"><dt>Pseudo affiché</dt><dd>' + esc(m.nom_gamer) + '</dd><dt>Alias</dt><dd>' + esc(m.alias || '—') + (aliasEnCours ? '<span class="dim small" style="display:block">Demandé : ' + esc((aliasEnCours.details || {}).alias || '') + ' (en attente de l’administration)</span>' : m.statut === 'actif' && !m.donnees_effacees ? '<span class="dim small" style="display:block">' + (aliasTicket ? '1 ticket : tu peux le changer une fois' : 'Ticket utilisé le ' + fDc(L.versLocal(m.alias_ticket_le))) + '</span>' : '') + '</dd><dt>Matricule</dt><dd>' + matTxt(m.matricule) + '</dd><dt>Statut</dt><dd>' + esc(STATUTS_MB[m.statut] || m.statut) + '</dd>' + (m.hors_concours === true ? '<dt>Classement</dt><dd>Hors concours : « HC » à la place du rang, ni titre ni lot.</dd>' : '') + '<dt>Connexion</dt><dd>' + esc(SESSION.user.email) + (ADMIN ? ' · administrateur' : '') + '</dd></dl></div>');
  h += '<div class="row-btns">' + (ADMIN ? '<a class="btn" href="#admin">Administration</a>' : '') + ''
    + '<button class="btn ghost" type="button" data-act="moi-mdp">Changer mon mot de passe</button>'
    + (aliasTicket || (m.statut === 'actif' && !ADMIN && !m.donnees_effacees && !aliasEnCours) ? '<button class="btn ghost" type="button" data-act="moi-alias">' + (aliasTicket ? 'Changer mon alias' : 'Demander un autre alias') + '</button>' : '')
    + (m.statut === 'actif' && !ADMIN ? '<button class="btn ghost" type="button" data-act="moi-retrait">Demander mon retrait</button>' : '')
    + (!ADMIN && !m.donnees_effacees && !DOS.dem.some(d => d.type === 'effacement' && (d.statut === 'en_attente' || d.statut === 'precisions')) ? '<button class="btn ghost" type="button" data-act="moi-effacement">Demander l’effacement de mes données</button>' : '') + '</div>'
    + '<p class="small"><a href="#reglement" data-act="voir-donnees">Données personnelles</a> : ce qui est gardé, pourquoi, qui peut le voir, combien de temps.</p>' + BOUTON_SORTIE;
  return h;
}
const CLAN_ACTIONS = { creer: 'Ajouter un clan', nommer: 'Changer de chef' };

function imageClan(logo, nom = 'Logo du clan') {
  return logo ? '<img class="clan-mini" width="22" height="22" alt="' + esc(nom) + '" src="'
    + esc(SB.storage.from('clans').getPublicUrl(logo).data.publicUrl) + '">' : '';
}
let logosPublics = {};
function nomClasse(l) {
  return imageClan(logosPublics[l.mat]) + esc(l.nom);
}
// Les publications ne sont jamais modifiées. Relire les affiliations à chaque visite.
async function chargerLogosPublics() {
  const session = SESSION;
  const { data } = await SB.rpc('logos_clans');
  if (SESSION !== session) return;
  logosPublics = data || {};
  if (UI.vue === 'classements') rendreClassementsPublic();
  if (['activites','league-uv'].includes(UI.vue)) rendreBlocsLeague();
}
function logoProfil(c) {
  return c ? '<span title="' + esc(c.nom) + '">' + (imageClan(c.logo,c.nom) || esc(c.nom) + ' · ') + '</span>' : '';
}
async function afficherClansProfils(zone) {
  if (!(ADMIN || PARAM.clans_actifs === true) || !SESSION || !zone) return;
  const profil = zone.querySelector('[data-profil-clan]');
  if (!profil) return;
  const { data } = await SB.rpc('logos_clans',{ p_profils:true });
  if (profil.isConnected && data) profil.innerHTML = logoProfil(data[profil.dataset.profilClan]);
}

async function ouvrirAnnuaireJoueurs() {
  modal('Joueurs qui cherchent un clan','<p id="an-attente" role="status">Chargement…</p>',[{label:'Fermer',cls:'ghost'}]);
  const attente = $('#an-attente');
  const { data, error } = await SB.rpc('annuaire_joueurs_clan');
  if (!attente.isConnected || $('#modal').hidden) return;
  if (error || !data) { attente.textContent = 'Annuaire indisponible.'; return; }
  $('#modal-b').innerHTML = '<div class="clan-detail"><p class="mute">Pour apparaître ici, coche « Je cherche un clan » dans Candidatures et invitations.</p>'
    + (data.map(j => '<div class="clan-joueur"><b>' + esc(j.nom) + '</b> · ' + esc(matTxt(j.matricule)) + '</div>').join('')
      || '<p>Aucun joueur pour le moment.</p>') + '</div>';
}
ACTIONS['annuaire-joueurs'] = ouvrirAnnuaireJoueurs;

/* ---------------- Page « Clans » (docs/REFONTE-CLAN.md, étape 1, migration 0089) ----------------
   #clans : les cartes. #clans-<id> : la fiche, réservée aux inscrits validés.
   Un visiteur appelle seulement « clans_publics » (identifiant, nom, logo, recrutement).
   L'ordre vient de la base, le même pour tous : ne jamais trier ici. */
const CLANS_PAR_LOT = 12;
const FILTRES_VIDES = { q:'', province:'', mode:'', ouvert:false };
const CL = { liste:null, prive:false, err:'', filtres:{ ...FILTRES_VIDES }, n:CLANS_PAR_LOT, y:0, carte:'', perime:false,
  fiche:null, ficheErr:'', vise:'', retour:'', prom:null, focus:null,
  miens:null, dossier:false, disc:'', versDossier:false };   // « Mon clan » : en mémoire seulement, jamais dans la copie de l'appareil
const clanInscrit = () => !!(SESSION && MOI && MOI.matricule && MOI.statut === 'actif');
const clansOuverts = () => ADMIN || PARAM.clans_actifs === true;
const clansLarge = () => matchMedia('(min-width:1080px)').matches;
const rechercheTag = (c, q) => sansAccent(c.tag || '').includes(q)
  || (/[\p{L}\p{N}]/u.test(q) && cleTagClan(sansAccent(c.tag || '')).includes(cleTagClan(q)));
const AIDE_CLANS = '<details class="clan-aide"><summary>Comment utiliser les clans ?</summary>'
    + '<p>Pour rejoindre un clan, ouvre sa fiche dans l’annuaire et choisis « Postuler ». Tu peux envoyer plusieurs candidatures. Dès que tu rejoins un clan, les autres demandes deviennent inactives.</p>'
    + '<p>Dans « Candidatures et invitations », suis tes demandes ou indique que tu cherches un clan. Ton parcours reste privé sauf si tu acceptes de le partager pour une candidature.</p>'
    + '<p>Déjà affilié ? Dans « Mon compte », touche « Ouvrir mon clan » pour discuter ou signaler ta disponibilité. Consulte les rôles dans l’effectif et les résultats dans « Performances LEAGUE UV ».</p>'
    + '<p>Pour proposer un défi, ouvre la fiche du clan adverse. Pour organiser une rencontre avec ton clan, utilise « Compétitions et rencontres ».</p></details>';

// Changement de personne : aucune donnée de la précédente ne reste, ni en mémoire ni dans la page.
function clansOublier() {
  Object.assign(CL, { miens:null, dossier:false, disc:'', versDossier:false });
  if (clanPage()) $('#mon-dossier')?.replaceChildren();
  Object.assign(CL, { liste:null, prive:false, err:'', fiche:null, ficheErr:'', prom:null, n:CLANS_PAR_LOT, filtres:{ ...FILTRES_VIDES } });
  $('#clans-zone').replaceChildren();
}
// Avant l'affichage : garder la place dans la liste en ouvrant une fiche, repartir de zéro en venant d'ailleurs.
function clansNaviguer(vue, avant) {
  if (vue !== 'clans') {
    if (!['compte','inscription'].includes(vue)) CL.vise = '';
    if (UI.vue === 'clans') $('#clans-zone').replaceChildren();
    return;
  }
  if (UI.vue === 'clans' && !avant && UI.clanId) CL.carte = UI.clanId;
  if (UI.vue !== 'clans') Object.assign(CL, { y:0, carte:'', n:CLANS_PAR_LOT, filtres:{ ...FILTRES_VIDES }, perime:true });
  CL.fiche = null; CL.ficheErr = '';
  $('#clans-zone').replaceChildren();
}
// Après l'affichage : revenir à la carte ouverte, sinon placer le lecteur d'écran sur le titre.
function clansPlacer(avant) {
  const carte = avant && !UI.clanId && $('#clans-zone [data-carte="' + CL.carte + '"]');
  if (carte) { window.scrollTo(0, CL.y); carte.focus({ preventScroll:true }); return; }
  $('#clans-zone h1')?.focus({ preventScroll:true });
}
// Fenêtre ou filtres ouverts : une étape de plus dans l'historique, que « Retour » referme avant de quitter la page.
function clanCouche() {
  if (history.state?.couche) return;
  CL.focus = document.activeElement;
  history.pushState({ couche:1 }, '');
}
// Pages des clans et espace « Mon clan » de Mon compte.
const clanPage = () => UI.vue === 'clans' || (UI.vue === 'compte' && UI.compteSous === 'clans') || clansAdmin();
const clanCoucheVide = () => $('#modal').hidden && !$('#clans-zone .cla-filtres.ouvert');
function clanCoucheFin() {
  setTimeout(() => {   // laisse passer un changement de page ou une autre fenêtre ouverte aussitôt
    if (!clanPage() || !clanCoucheVide()) return;
    if (history.state?.couche) history.back();
    if (CL.focus?.isConnected) CL.focus.focus({ preventScroll:true });
    CL.focus = null;
  }, 0);
}
function clansRetour() {
  if (!clanPage() || history.state?.couche) return;
  if ($('#clans-zone .cla-filtres.ouvert')) fermerFiltres();
  if (!$('#modal').hidden) fermerModal();
}
// Connexion demandée depuis une carte : reprendre la fiche visée une fois le compte ouvert.
function clansReprendre() {
  if (!CL.vise || !clanInscrit() || UI.vue !== 'compte' || UI.compteSous || RECUP || JETON_MDP) return false;
  CL.retour = CL.vise; CL.vise = '';
  location.replace('#clans-' + CL.retour);
  return true;
}

// Couleur du clan (migration 0090) : mêmes valeurs que « couleur_clan » dans la base, codes dans index.html (« .clc- »).
// Accent de la fiche seulement : jamais sur un bouton ni un texte, jamais sur les cartes de l'annuaire.
const COULEURS_CLAN = { acier:'Acier', glace:'Glace', cyan:'Cyan', ocean:'Océan', indigo:'Indigo', violet:'Violet', turquoise:'Turquoise', sauge:'Sauge' };
const couleurClan = c => COULEURS_CLAN[c.couleur] ? c.couleur : 'acier';
// Emblème automatique : bouclier et initiales du nom, jamais un tag.
function initialesClan(nom) {
  const mots = String(nom || '').normalize('NFC').match(/[\p{L}\p{N}]+/gu) || [];
  const signes = mots.length > 1 ? [...mots[0]].slice(0,1).concat([...mots[1]].slice(0,1)) : [...(mots[0] || '')].slice(0,2);
  return [...signes.join('').toLocaleUpperCase('fr')].slice(0,2).join('');
}
function emblemeClan(nom) {
  const i = initialesClan(nom);
  return '<svg class="clan-embleme" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4 58 12V36L49 49 32 60 15 49 6 36V12Z" fill="#16181E" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>'
    + '<path d="' + (i ? 'M37 51 50 40M41 53 52 44' : 'M22 37 40 22M25 43 43 28') + '" class="clan-trait" stroke-width="2.5"/>'
    + (i ? '<text x="32" y="28" text-anchor="middle" dominant-baseline="central" fill="#fff" font-size="22" font-weight="700">' + esc(i) + '</text>' : '') + '</svg>';
}
const grandLogoClan = c => '<span class="clan-logo">' + (c.logo ? '<img alt="" width="112" height="112" loading="lazy" decoding="async" data-nom="' + esc(c.nom)
  + '" src="' + esc(SB.storage.from('clans').getPublicUrl(c.logo).data.publicUrl) + '">' : emblemeClan(c.nom)) + '</span>';
const badgeRecrutement = c => '<span class="cla-recrut' + (c.recrutement_ouvert ? ' oui' : '') + '">' + (c.recrutement_ouvert ? 'Recrutement ouvert' : 'Recrutement fermé') + '</span>';

function rendreClans() {
  const z = $('#clans-zone');
  if (!PRET) { z.innerHTML = '<h1 tabindex="-1">Clans</h1><p class="mute" role="status">Chargement des clans…</p>'; return; }
  if (!SB) { z.innerHTML = note('Connexion impossible pour le moment.','r'); return; }
  if (!clansOuverts()) { z.innerHTML = '<h1 tabindex="-1">Clans</h1>' + note('Les clans sont momentanément indisponibles.'); return; }
  if (UI.clanId) return rendreFicheClan();
  // Même page, mêmes données : un simple rafraîchissement ne touche ni la saisie ni la place.
  if (CL.liste && !CL.perime && z.querySelector('#cla-cartes')) return;
  if (CL.liste) { if (!z.querySelector('#cla-cartes')) peindreClans(); }
  else if (!CL.prom) z.innerHTML = teteClans() + '<p class="mute" role="status">Chargement des clans…</p><div class="cla-cartes" aria-hidden="true">'
    + '<div class="cla-carte cla-vide"></div>'.repeat(3) + '</div>';
  chargerClans();
}
const teteClans = () => '<div class="cla-tete"><h1 tabindex="-1">Clans</h1>' + (clanInscrit() ? '<a href="#compte-clans">Mon espace</a>' : '') + '</div>';
function chargerClans() {
  if (CL.prom) return CL.prom;
  const qui = persoQui(), inscrit = clanInscrit();
  const prom = (async () => {
    let r = inscrit ? await SB.rpc('annuaire_clans') : null, prive = inscrit;
    // Compte non validé ou suspendu : la base ne renvoie rien, il garde les cartes publiques.
    if (!r || (!r.error && !(r.data || []).length)) { r = await SB.rpc('clans_publics'); prive = inscrit && !(r.data || []).length; }
    if (CL.prom !== prom) return;
    CL.prom = null;
    if (qui !== persoQui() || inscrit !== clanInscrit()) { CL.liste = null; if (UI.vue === 'clans' && !UI.clanId) rendreClans(); return; }
    if (r.error || !r.data) CL.err = navigator.onLine === false || RE_SANS_INTERNET.test(r.error?.message || '') ? 'Tu es hors connexion.' : 'Annuaire indisponible.';
    else {
      const pareil = CL.liste && CL.prive === prive && JSON.stringify(CL.liste) === JSON.stringify(r.data);
      Object.assign(CL, { err:'', perime:false, prive, liste:r.data });
      if (pareil && UI.vue === 'clans' && $('#cla-cartes') && !$('#cla-panne')) return;
    }
    if (UI.vue === 'clans' && !UI.clanId) peindreClans();
  })();
  CL.prom = prom;
  return prom;
}
ACTIONS['clans-relire'] = b => { b.disabled = true; if (UI.vue === 'compte') { if (UI.compteSous) afficherClans($('#mon-dossier'), DOS.m); else afficherMonClan(DOS.m); } else if (UI.clanId) chargerFicheClan(); else chargerClans(); };
const panneClans = t => '<div class="note" id="cla-panne" role="alert"><p>' + t + '</p><button type="button" class="btn ghost" data-act="clans-relire">Réessayer</button></div>';
function peindreClans() {
  const z = $('#clans-zone'), avant = document.activeElement, saisie = z.contains(avant) && avant.id, titre = z.contains(avant) && avant.tagName === 'H1';
  const ouvert = !!$('.cla-filtres.ouvert', z), y = window.scrollY;
  let h = teteClans() + (CL.err ? panneClans(CL.err) : '');
  const f = CL.filtres;
  if (CL.liste && CL.liste.length) {
    if (CL.prive) {
      const provinces = [...new Set(CL.liste.map(c => (c.province || '').trim()).filter(Boolean))].sort((a,b) => a.localeCompare(b,'fr'));
      h += '<div class="cla-outils"><label class="cla-q"><span class="cla-sr">Nom ou tag</span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>'
        + '<input type="search" id="cla-q" placeholder="Nom ou tag" autocomplete="off" value="' + esc(f.q) + '"></label>'
        + '<button type="button" class="btn ghost" id="cla-bouton" data-act="clans-filtres" aria-controls="cla-filtres"></button>'
        + '<div class="cla-filtres" id="cla-filtres"><label><span>Province</span><select id="cla-province"><option value="">Toutes les provinces</option>'
        + provinces.map(p => '<option value="' + esc(p) + '">' + esc(p) + '</option>').join('') + '</select></label>'
        + '<label><span>Mode prioritaire</span><select id="cla-mode"><option value="">Tous les modes</option>'
        + Object.entries(MODES_CLAN).map(([k,t]) => '<option value="' + k + '">' + t + '</option>').join('') + '</select></label>'
        + '<label class="coche"><input type="checkbox" id="cla-ouvert"> Recrutement ouvert</label>'
        + '<div class="cla-filtres-b"><button type="button" class="btn" data-act="clans-appliquer">Appliquer</button><button type="button" class="btn ghost" data-act="clans-raz">Réinitialiser</button></div></div></div>';
    }
    h += '<div class="cla-compte"><p id="cla-compte" role="status"></p><button type="button" class="cla-lien" id="cla-raz" data-act="clans-raz" hidden>Réinitialiser</button></div>'
      + '<div id="cla-cartes" class="cla-cartes"></div><div id="cla-suite"></div>';
  } else if (CL.liste) h += '<div id="cla-cartes"><p>Aucun clan disponible pour le moment.</p></div>';
  if (CL.prive) h += AIDE_CLANS;
  z.innerHTML = h;
  if (CL.liste && CL.liste.length) {
    if (CL.prive) { remplirFiltres(); if (ouvert) $('#cla-filtres').classList.add('ouvert'); }
    filtrerClans();
  }
  if (saisie) document.getElementById(saisie)?.focus({ preventScroll:true });
  else if (titre) $('h1', z)?.focus({ preventScroll:true });
  if (y) window.scrollTo(0, y);
}
function remplirFiltres() {
  const f = CL.filtres, p = $('#cla-province');
  p.value = f.province; if (p.value !== f.province) { f.province = ''; p.value = ''; }
  $('#cla-mode').value = f.mode; $('#cla-ouvert').checked = f.ouvert;
  majBoutonFiltres();
}
function majBoutonFiltres() {
  const f = CL.filtres, n = [f.province,f.mode,f.ouvert].filter(Boolean).length, b = $('#cla-bouton');
  b.textContent = 'Filtres' + (n ? ' · ' + n : '');
  b.setAttribute('aria-expanded', String(!!$('#cla-filtres').classList.contains('ouvert')));
}
function clansFiltres() {
  const f = CL.filtres, q = sansAccent(f.q.trim());
  if (!CL.prive) return CL.liste;
  return CL.liste.filter(c => (!q || sansAccent(c.nom).includes(q) || rechercheTag(c, q)) && (!f.province || (c.province || '').trim() === f.province)
    && (!f.mode || Number(c.modes?.[f.mode]) === 1) && (!f.ouvert || c.recrutement_ouvert));
}
function filtrerClans() {
  const liste = clansFiltres(), f = CL.filtres;
  $('#cla-compte').textContent = liste.length + (liste.length > 1 ? ' clans' : ' clan');
  $('#cla-raz').hidden = !(f.q || f.province || f.mode || f.ouvert);
  $('#cla-cartes').innerHTML = liste.slice(0, CL.n).map(carteClan).join('')
    || '<div class="cla-rien"><p>Aucun clan ne correspond à ta recherche.</p><button type="button" class="btn ghost" data-act="clans-raz">Réinitialiser</button></div>';
  $('#cla-suite').innerHTML = liste.length > CL.n ? '<button type="button" class="btn ghost" data-act="clans-suite">Voir plus de clans</button>' : '';
}
function carteClan(c) {
  const mode = CL.prive && Object.keys(MODES_CLAN).find(k => Number(c.modes?.[k]) === 1);
  const detail = CL.prive ? [MODES_CLAN[mode], esc((c.province || '').trim())].filter(Boolean).join(' · ') : '';
  const corps = grandLogoClan(c) + '<span class="cla-texte"><span class="cla-nom"><b>' + esc(c.nom) + '</b>' + (CL.prive && c.tag ? '<span class="cla-tag">' + esc(c.tag) + '</span>' : '') + '</span>'
    + badgeRecrutement(c) + (detail ? '<span class="cla-detail">' + detail + '</span>' : '') + '</span>' + ICO_CHEV;
  const id = ' class="cla-carte" data-carte="' + esc(c.id) + '"';
  return CL.prive ? '<a' + id + ' href="#clans-' + esc(c.id) + '">' + corps + '</a>'
    : '<button type="button"' + id + ' data-act="clan-invite">' + corps + '</button>';
}
ACTIONS['clans-suite'] = () => {
  const n = CL.n;
  CL.n += CLANS_PAR_LOT;
  filtrerClans();
  $$('#cla-cartes .cla-carte')[n]?.focus({ preventScroll:true });
};
ACTIONS['clans-filtres'] = () => {
  if ($('#cla-filtres').classList.contains('ouvert')) { fermerFiltres(); clanCoucheFin(); return; }
  clanCouche();
  $('#cla-filtres').classList.add('ouvert'); majBoutonFiltres();
};
// Fermer sans « Appliquer » : les choix non appliqués sont annulés.
function fermerFiltres() { $('#cla-filtres').classList.remove('ouvert'); remplirFiltres(); }
function lireFiltres() {
  Object.assign(CL.filtres, { province:$('#cla-province').value, mode:$('#cla-mode').value, ouvert:$('#cla-ouvert').checked });
  CL.n = CLANS_PAR_LOT; majBoutonFiltres(); filtrerClans();
}
ACTIONS['clans-appliquer'] = () => { lireFiltres(); fermerFiltres(); clanCoucheFin(); };
ACTIONS['clans-raz'] = () => {
  CL.filtres = { ...FILTRES_VIDES }; CL.n = CLANS_PAR_LOT;
  $('#cla-q').value = ''; fermerFiltres(); filtrerClans(); clanCoucheFin();
  if (clansLarge() || !$('#cla-bouton').offsetParent) $('#cla-q').focus({ preventScroll:true }); else $('#cla-bouton').focus({ preventScroll:true });
};
function lierClans() {
  const z = $('#clans-zone');
  z.addEventListener('input', e => { if (e.target.id === 'cla-q') { CL.filtres.q = e.target.value; CL.n = CLANS_PAR_LOT; filtrerClans(); } });
  z.addEventListener('change', e => { if (clansLarge() && e.target.closest('.cla-filtres')) lireFiltres(); });
  z.addEventListener('click', e => { if (e.target.closest('a.cla-carte')) CL.y = window.scrollY; });
  // Logo illisible : emblème dans le même cadre (l'évènement « error » ne remonte pas, d'où la capture).
  // Petit logo à côté d'un nom : retiré, ou remplacé par le nom du clan comme pour un clan sans logo.
  document.addEventListener('error', e => {
    if (e.target.matches?.('.clan-logo img')) e.target.outerHTML = emblemeClan(e.target.dataset.nom);
    else if (e.target.matches?.('.clan-mini')) { const nom = e.target.closest('[data-profil-clan] [title]')?.title; e.target.replaceWith(nom ? nom + ' · ' : ''); }
  }, true);
}
ACTIONS['clan-invite'] = b => inviterConnexion(b.dataset.carte);
function inviterConnexion(id) {
  const aller = page => () => { CL.vise = String(id); fermerModal(); location.replace(page); };
  if (SESSION) return modal('Fiche réservée aux inscrits validés', '<p>La fiche complète s’ouvre quand ton compte est validé et actif. Tu peux suivre l’état de ton compte dans « Mon compte ».</p>',
    [{ label:'Annuler', cls:'ghost' }, { label:'Mon compte', onClick:aller('#compte') }]);
  modal('Connecte-toi pour voir cette fiche', '<p>La fiche complète est réservée aux inscrits de DFMM Community.</p>',
    [{ label:'Annuler', cls:'ghost' }, { label:'S’inscrire', cls:'ghost', onClick:aller('#inscription') }, { label:'Se connecter', onClick:aller('#compte') }]);
}
ACTIONS['clan-connexion'] = b => { CL.vise = UI.clanId; location.hash = b.dataset.page; };

/* Fiche d'un clan. Une seule lecture (« fiche_clan »), jamais demandée par un visiteur. */
const RETOUR_CLANS = '<a class="cm-retour cf-retour" href="#clans">‹ Clans</a>';
const ligneFiche = (t, val) => '<div class="cf-ligne"><span>' + t + '</span><b>' + val + '</b></div>';
function rendreFicheClan() {
  const z = $('#clans-zone');
  if (!clanInscrit()) {
    z.innerHTML = RETOUR_CLANS + '<section class="panel cf-porte"><h1 tabindex="-1">' + (SESSION ? 'Fiche réservée aux inscrits validés' : 'Connecte-toi pour voir cette fiche') + '</h1><p>'
      + (SESSION ? 'La fiche complète s’ouvre quand ton compte est validé et actif.' : 'La fiche complète est réservée aux inscrits de DFMM Community.') + '</p><div class="row-btns">'
      + (SESSION ? '<a class="btn" href="#compte">Mon compte</a>' : '<button type="button" class="btn" data-act="clan-connexion" data-page="#compte">Se connecter</button><button type="button" class="btn ghost" data-act="clan-connexion" data-page="#inscription">S’inscrire</button>') + '</div></section>';
    return;
  }
  if (CL.fiche && String(CL.fiche.id) === UI.clanId && $('#cf-page')) return;
  if (CL.fiche) return peindreFicheClan();
  z.innerHTML = RETOUR_CLANS + '<h1 class="cla-sr" tabindex="-1">Fiche du clan</h1><p class="mute" role="status">Chargement de la fiche…</p>';
  chargerFicheClan();
}
async function chargerFicheClan() {
  const id = UI.clanId, qui = persoQui();
  if (UI.vue !== 'clans' || !id || !clanInscrit()) return;
  const ici = () => UI.vue === 'clans' && UI.clanId === id && qui === persoQui();
  const { data:c, error } = await SB.rpc('fiche_clan', { p_clan:Number(id) });
  if (!ici()) return;
  if (c) { CL.fiche = c; CL.retour = ''; return peindreFicheClan(); }
  const hors = error && (navigator.onLine === false || RE_SANS_INTERNET.test(error.message || ''));
  if (!error && CL.retour === id) { CL.retour = ''; toast('Ce clan n’est plus disponible.'); return location.replace('#clans'); }
  if (CL.fiche && error) return toast(hors ? 'Tu es hors connexion.' : 'Fiche indisponible.', true);
  CL.fiche = null;
  $('#clans-zone').innerHTML = RETOUR_CLANS + '<h1 tabindex="-1">Fiche indisponible</h1>'
    + (error ? panneClans(hors ? 'Tu es hors connexion.' : 'Fiche indisponible.') : note('Fiche indisponible.')) + '<a class="btn ghost" href="#clans">Retour aux clans</a>';
}
// L'action principale de la fiche, une seule à la fois. La base revérifie chaque droit.
function actionFicheClan(c) {
  if (c.affilie) return '<a class="btn" href="#compte-clans">Ouvrir mon clan</a>';
  if (c.defier) return '<button type="button" class="btn" data-act="fiche-defi" data-action="defier" data-clan="' + esc(c.id) + '">Défier ce clan</button>';
  if (c.blocage === 'Candidature déjà envoyée.') return '<button type="button" class="btn" data-act="recrutement-clan">Suivre ma candidature</button>';
  if (c.recrutement_ouvert && !c.blocage && !c.gestion) return '<button type="button" class="btn" data-act="clan-postuler">Postuler</button>';
  return '';
}
// Plus de quatre lignes à l'écran : « Lire la suite » (le bouton reste caché si tout tient).
const texteLong = t => '<div class="cf-long"><p>' + esc(t) + '</p><button type="button" class="cla-lien" data-act="clan-suite" aria-expanded="false" hidden>Lire la suite</button></div>';
ACTIONS['clan-suite'] = b => {
  const ouvert = b.parentElement.classList.toggle('ouvert');
  b.textContent = ouvert ? 'Réduire' : 'Lire la suite'; b.setAttribute('aria-expanded', String(ouvert));
};
function peindreFicheClan() {
  const c = CL.fiche, z = $('#clans-zone'), y = window.scrollY, titre = document.activeElement?.tagName === 'H1' || !z.contains(document.activeElement);
  const surAction = !!document.activeElement?.closest('.cf-action');
  const action = actionFicheClan(c), bloc = (t, corps, cls = '') => corps ? '<section class="panel cf-bloc ' + cls + '"><h2>' + t + '</h2>' + corps + '</section>' : '';
  const courbes = '<svg class="cf-courbes" viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60Q50 55 62 0M0 80Q70 72 84 0M0 100Q92 90 106 0M300 60Q250 55 238 0M300 80Q230 72 216 0M300 140Q250 145 238 200M300 120Q230 128 216 200M0 140Q50 145 62 200M0 120Q70 128 84 200"/></svg>';
  const statut = !c.affilie && !c.defier && !c.gestion && c.blocage ? '<p class="cf-statut">' + esc(c.blocage) + '</p>' : '';
  const age = c.cree_le ? Math.max(0, Math.floor((Date.now() - Date.parse(c.cree_le)) / 86400000)) : null;
  const rang = k => c.modes?.[k] === 'non_pratique' ? 9 : Number(c.modes?.[k]) || 0;
  const modes = Object.keys(MODES_CLAN).filter(rang).sort((a,b) => rang(a) - rang(b))
    .map(k => rang(k) === 9 ? '<p class="mute">' + MODES_CLAN[k] + ' · Non pratiqué</p>' : '<p class="cf-mode"><b aria-label="Priorité ' + rang(k) + '">' + rang(k) + '</b> ' + MODES_CLAN[k] + '</p>').join('');
  const liens = (c.liens || []).filter(l => /^https:\/\//.test(l)).map(l => '<p><a target="_blank" rel="noopener noreferrer" href="' + esc(l) + '">' + esc(l) + '</a></p>').join('');
  // Seuls le chef et les vice-chefs arrivent de la base. Sans cette réponse, le bloc est absent.
  const resp = c.responsables, nomsDe = r => (resp || []).filter(x => x.role === r).map(x => ligneFiche(ROLES_CLAN[r], esc(x.nom))).join('');
  const encadrement = resp ? (nomsDe('chef') || '<p>Sans chef actif</p>') + nomsDe('vice_chef') : '';
  z.innerHTML = RETOUR_CLANS + '<div id="cf-page" class="cf-page' + (action ? ' cf-avec-action' : '') + '"><div class="cf-gauche"><section class="panel cf-identite clc-' + couleurClan(c) + '">' + courbes
    + grandLogoClan(c) + '<h1 tabindex="-1">' + esc(c.nom) + '</h1>' + (c.tag ? '<p class="cla-tag">' + esc(c.tag) + '</p>' : '') + badgeRecrutement(c)
    + '<p>' + Number(c.effectif) + (c.effectif > 1 ? ' affiliés' : ' affilié') + '</p>' + (c.devise ? '<p class="cf-devise">' + esc(c.devise) + '</p>' : '') + statut
    + (c.gestion ? (!c.tag || !c.logo || !c.fondation ? '<p class="cf-statut">Fiche à compléter</p>' : '') + '<button type="button" class="cla-lien" data-act="clan-modifier">Modifier la fiche</button>' : '')
    + '</section>' + (action ? '<div class="cf-action">' + action + '</div>' : '') + bloc('Encadrement', encadrement, 'cf-encadrement') + '</div><div class="cf-droite">'
    + bloc('Modes de jeu', modes, 'cf-modes') + bloc('Conditions de recrutement', c.conditions_recrutement ? texteLong(c.conditions_recrutement) : '', 'cf-conditions')
    + bloc('Présentation', (c.province ? ligneFiche('Province', esc(c.province)) : '') + (c.fondation ? ligneFiche('Fondation', esc(c.fondation)) : '')
      + (age == null ? '' : ligneFiche('Ancienneté DFMM', age + (age > 1 ? ' jours' : ' jour'))) + (c.description ? texteLong(c.description) : ''))
    + (c.reglement ? '<details class="panel cf-bloc"><summary>Règlement interne</summary><p>' + esc(c.reglement) + '</p></details>' : '')
    + bloc('Liens', liens) + chiffresClan(c) + bloc('Matchs amicaux', amicauxClan(c)) + '</div></div>';
  $$('.cf-long', z).forEach(d => { const t = $('p', d); $('button', d).hidden = t.scrollHeight <= t.clientHeight + 1; });
  if ($('#modal').hidden && (titre || surAction)) ((surAction && $('.cf-action .btn', z)) || $('h1', z)).focus({ preventScroll:true });
  if (y) window.scrollTo(0, y);
}
ACTIONS['clan-postuler'] = () => {
  const c = CL.fiche;
  modal('Postuler à ' + c.nom, '<div class="clan-detail"><label class="coche"><input type="checkbox" id="cr-accord"> <span>J’autorise les responsables de ce clan à voir mes anciens clans, dates et rôles pendant cette candidature.</span></label>'
    + '<p class="mute small">Facultatif. Expiration après ' + PARAM.clan_candidature_jours + ' jours. Limite de ' + PARAM.clan_candidatures_par_jour + ' candidatures en 24 h.</p></div>',
    [{ label:'Annuler', cls:'ghost' }, { label:'Envoyer ma candidature', onClick:el => envoyerRecrutement({ p_action:'postuler',p_clan:c.id,p_accord:$('#cr-accord').checked },el) }]);
};
ACTIONS['clan-modifier'] = async el => {
  el.disabled = true;
  const [{ data, error }, fiche] = await Promise.all([SB.rpc('tags_clans'), el.dataset.clan ? SB.rpc('fiche_clan', { p_clan:Number(el.dataset.clan) }) : { data:CL.fiche }]);
  el.disabled = false;
  if (!el.isConnected) return;
  const c = fiche.data;
  if (!c) return toast(erreurRpc(fiche.error) || 'Fiche indisponible.', true);
  if (error) return toast('Tags indisponibles. Réessaie.', true);
  editerFicheClan(c, data.filter(t => t.id !== c.id));
};

/* ---------------- « Mon clan » et « Mon espace » (docs/REFONTE-CLAN.md, étape 3, parties C4 et C5) ----------------
   Tout vient de « mes_clans » (son propre rôle et le logo de son propre clan), sans nouvelle donnée ni migration.
   Une erreur n'est jamais présentée comme une absence de clan. */
const monClan = () => (CL.miens || []).find(c => ['chef','membre'].includes(c.etat));
// Jamais « Vice-chef » déduit du seul droit de gestion : sans rôle précis, « Affilié ».
const roleClan = c => ROLES_CLAN[c.role] || (c.etat === 'chef' ? 'Chef' : 'Affilié');
const titreEspace = () => CL.miens && !monClan() ? 'Mon espace' : 'Mon clan';
const teteEspace = () => '<a class="cm-retour cf-retour" href="#compte">‹ Mon compte</a><div class="cla-tete mc-tete"><h1 class="cm-sous-t" tabindex="-1">' + titreEspace() + '</h1>'
  + (clansOuverts() ? '<a href="#clans">Voir les clans</a>' : '') + '</div>';
const mcLigne = (attr, txt, droite = '') => (/^href=/.test(attr) ? '<a' : '<button type="button"') + ' class="cm-ligne mc-ligne" ' + attr + '><span>' + txt + '</span><span class="cm-d">' + droite + ICO_CHEV + '</span>' + (/^href=/.test(attr) ? '</a>' : '</button>');
// Dossier de création encore ouvert, ou confirmation attendue : jamais présenté comme une affiliation.
const dossierEnCours = r => (r?.dossiers || []).some(d => ['collecte','examen'].includes(d.etat) || (d.etat === 'valide' && d.demandeur !== r.moi));

// Ligne de Mon compte. La dernière réponse reste en mémoire pour un affichage immédiat.
function htmlMonClan(m, panne) {
  const c = monClan();
  if (c) return ligneRub('href="#compte-clans"', grandLogoClan(c), 'Mon clan', esc(c.nom) + ' · ' + roleClan(c));
  if (CL.miens) return CL.dossier ? ligneRub('href="#compte-clans" data-act="clan-dossier"', 'bouclier', 'Mon clan', 'Suivre ma demande de création')
    : ligneRub('href="#compte-clans"', 'bouclier', 'Mon clan', 'Tu n’as pas encore de clan');
  if (panne) return ligneRub('data-act="clans-relire"', 'bouclier', 'Mon clan', 'Clan indisponible pour le moment. Touche pour réessayer.');
  return ligneRub('href="#compte-clans"', 'bouclier', 'Mon clan', 'Chargement…');
}
async function afficherMonClan(m) {
  const z = $('#cm-clan'), qui = persoQui();
  if (!z) return;
  const { data, error } = await SB.rpc('mes_clans');
  if (!z.isConnected || qui !== persoQui()) return;
  let dossier = false;
  if (data && !data.some(c => ['chef','membre'].includes(c.etat)) && m.statut === 'actif') {
    const r = await SB.rpc('mes_dossiers_clan');
    if (!z.isConnected || qui !== persoQui()) return;
    dossier = dossierEnCours(r.data);
  }
  const avant = z.peint || htmlMonClan(m);
  if (data && !error) Object.assign(CL, { miens:data, dossier });
  const h = htmlMonClan(m, true);
  if (avant !== h) z.innerHTML = h;   // identique : rien à redessiner, le focus reste
  z.peint = h;
  z.removeAttribute('aria-busy');
}
ACTIONS['clan-dossier'] = () => { CL.versDossier = true; location.hash = '#compte-clans'; };
// Avant un changement de page : rien de l'espace ne reste dans la page, et une discussion ouverte d'ici sait où revenir.
function espaceQuitter(vue) {
  const espace = vue === 'compte' && UI.compteSous === 'clans';
  if (UI.espaceAvant && !espace) $('#mon-dossier')?.replaceChildren();
  if (vue === 'discussions' && UI.espaceAvant && /^[cd]-/.test(UI.diSous)) CL.disc = UI.diSous;
  else if (!espace && !(vue === 'discussions' && CL.disc === UI.diSous)) CL.disc = '';
  if (!espace) CL.versDossier = false;
}

async function afficherClans(z, m) {
  if (!clansOuverts()) {
    z.innerHTML = note('Les clans sont momentanément indisponibles.');
    return;
  }
  const qui = persoQui(), ici = () => z.isConnected && qui === persoQui();
  const { data, error } = await SB.rpc('mes_clans');
  if (!ici()) return;
  if (error || !data) {
    z.innerHTML = '<div class="clans-wrap">' + panneClans(RE_SANS_INTERNET.test(error?.message || '') || navigator.onLine === false ? 'Tu es hors connexion.' : 'Impossible de charger ton clan.') + '</div>';
    return;
  }
  CL.miens = data;
  const actif = !!m.matricule && m.statut === 'actif', mien = monClan();
  const [dos, espace, fiche] = await Promise.all([actif ? SB.rpc('mes_dossiers_clan') : {},
    actif && mien ? SB.rpc('espace_clan', { p_clan:mien.id }) : {}, actif && mien ? SB.rpc('fiche_clan', { p_clan:mien.id }) : {}]);
  if (!ici() || !$('.mc-tete')) return;
  $('.mc-tete h1').textContent = titreEspace();
  const cible = c => 'data-clan="' + esc(c.id) + '" data-nom="' + esc(c.nom) + '"';
  const bloc = (titre, corps, attr = '') => corps ? '<section class="panel mc-bloc clan-fiche"' + attr + '>' + (titre ? '<h2>' + titre + '</h2>' : '') + corps + '</section>' : '';
  const suspendu = data.some(c => c.suspendu), dossiers = dos.data ? htmlDossiersClan(dos.data,false) : '';
  const indispo = actif && !dos.data ? note(suspendu ? 'Pendant ta suspension, les candidatures, les créations de clan, les défis et ton parcours ne sont pas accessibles.' : erreurRpc(dos.error) || 'Recrutement indisponible.') : '';
  const defis = dos.data ? mcLigne('data-act="defis-clan"', 'Défis et amicaux') : '';
  const joueurs = dos.data ? mcLigne('data-act="annuaire-joueurs"', 'Joueurs qui cherchent un clan') : '';
  const parcours = dos.data ? mcLigne('data-act="parcours-clan"', 'Mon parcours') : '';
  const recrutement = titre => dos.data ? mcLigne('data-act="recrutement-clan"', titre) : '';

  // Autres clans : candidature en attente, accès interdit, délais avant de postuler.
  let suivi = '';
  for (const c of data.filter(c => c !== mien && ['demande','banni'].includes(c.etat)))
    suivi += (actif ? mcLigne('href="#clans-' + esc(c.id) + '"', esc(c.nom), badge(c.etat === 'banni' ? 'Accès interdit' : 'Candidature en attente', c.etat === 'banni' ? 'r' : 'o'))
      : '<p>' + esc(c.nom) + ' · ' + (c.etat === 'banni' ? 'Accès interdit' : 'Candidature en attente') + '</p>');
  if (actif) {
    const autres = data.filter(c => c !== mien);
    for (const t of new Set(autres.map(c => c.restriction).filter(Boolean))) {
      const vises = autres.filter(c => c.restriction === t);
      suivi += '<p class="small">' + (vises.length === autres.length && vises.length > 1 ? '' : esc(vises.map(c => c.nom).join(', ')) + ' · ') + esc(t) + '</p>';
    }
  }

  let h = '';
  if (mien) {
    const f = fiche.data, gestion = actif && mien.gestion;
    // Première rangée : identité et gestion. Ensuite la vie privée du clan, puis le reste.
    h += '<div class="mc-haut"><section class="panel mc-bloc mc-id clc-' + couleurClan(f || {}) + '">' + grandLogoClan(mien) + '<div><h2>' + esc(mien.nom) + '</h2><p class="mute">' + roleClan(mien) + (mien.chef ? '' : ' · Sans chef actif, intérim en cours') + '</p>'
      + (actif ? '<a class="cla-lien" href="#clans-' + esc(mien.id) + '">Voir la fiche</a>' : '') + '</div></section>'
      + (gestion ? bloc('Gestion', mcLigne('data-act="clan-modifier" ' + cible(mien), 'Modifier la fiche')
        + mcLigne('data-act="recrutement-clan" ' + cible(mien), 'Candidatures et invitations')
        + mcLigne('data-act="recrutement-clan" data-inviter="1" ' + cible(mien), 'Inviter un joueur') + defis
        + mcLigne('href="#discussions-c-' + esc(mien.id) + '-general"', 'Publier dans « Général »'), ' id="mc-gestion"') : '') + '</div>';
    h += '<div class="mc-g" id="mc-espace">' + (espace.data ? htmlEspaceClan(espace.data) : actif ? panneClans('Discussions et disponibilités indisponibles.') : '') + '</div><div class="mc-d">';
    if (actif) h += bloc('Vie du clan', mcLigne('data-act="effectif-clan" ' + cible(mien), 'Effectif et rôles')
        + mcLigne('data-act="performances-clan" ' + cible(mien), 'Performances LEAGUE UV') + (gestion ? '' : defis))
      + (f ? bloc('Matchs amicaux', amicauxClan(f,true), ' id="mc-amicaux"') : fiche.error ? bloc('Matchs amicaux', '<p class="mute">Historique indisponible pour le moment.</p>') : '');
    h += indispo + bloc('Mes outils', parcours + recrutement('Mes candidatures et invitations') + joueurs + suivi) + (dossiers ? '<div id="mc-dossiers">' + dossiers + '</div>' : '') + AIDE_CLANS;
    if (actif && mien.periode) h += bloc('', (mien.suspendu && mien.depart ? '<p class="small">Pendant ta suspension, tu peux quitter ce clan, mais pas en rejoindre un autre.</p>' : '')
      + (mien.depart ? boutonSortie(mien.id,mien.periode,mien.nom,'depart',mien.etat === 'chef')
        : '<p class="small">' + (mien.suspendu ? 'Tu pourras partir après ta suspension, une fois un successeur proposé.' : 'Avant de partir, propose un successeur disponible dans l’effectif.') + '</p>'), ' id="mc-depart"');
    h += '</div>';
  } else {
    h += '<div class="mc-g">' + bloc('Rejoindre un clan', '<a class="btn" href="#clans">' + (actif ? 'Trouver un clan' : 'Voir les clans') + '</a>' + recrutement('Candidatures et invitations') + suivi) + indispo + '</div><div class="mc-d">'
      + (dossiers ? '<div id="mc-dossiers"><h2>Créer un clan</h2>' + dossiers + '</div>' : '') + bloc('Mes outils', parcours + joueurs + defis) + AIDE_CLANS + '</div>';
  }
  h = '<div class="clans-wrap mc-page' + (mien ? '' : ' mc-sans') + '">' + h + '</div>';

  // Page relue après une action : le bouton touché garde le focus.
  const touche = z.contains(document.activeElement) && document.activeElement.dataset;
  z.innerHTML = h;
  let el = null;
  if (CL.versDossier) { el = $('#mc-dossiers'); el?.setAttribute('tabindex','-1'); }
  else if (CL.disc) el = $('#mc-espace [href="#discussions-' + CL.disc + '"]');
  else if (touche?.act) $('[data-act="' + touche.act + '"]' + (touche.action ? '[data-action="' + touche.action + '"]' : ''), z)?.focus({ preventScroll:true });
  CL.versDossier = false; CL.disc = '';
  if (el) { el.scrollIntoView({ block:'center' }); el.focus({ preventScroll:true }); }
}
/* ----- Administration, rubrique Clans (22/12/2026) : liste, créations, défis à trancher, réglages. Une ligne par clan, ouverte au besoin. ----- */
const clansAdmin = () => ADMIN && UI.vue === 'admin' && UI.admVue === 'tab' && UI.tab.startsWith('clans');
const ongletClans = charger => ({ shell: () => '<div id="adm-clans" class="clan-fiche"><p class="mute">Chargement…</p></div>', charger });
const panneOngletClans = (z, texte) => { z.innerHTML = note(texte, 'r') + '<button type="button" class="btn sm ghost" data-act="clans-admin-relire">Réessayer</button>'; };
TAB.clans = ongletClans(() => chargerClansAdmin());
TAB['clans-creations'] = ongletClans(() => examinerClans());
TAB['clans-defis'] = ongletClans(() => trancherDefis());
async function chargerClansAdmin() {
  const z = $('#adm-clans'), qui = persoQui();
  if (!z) return;
  const [{ data, error }, t] = await Promise.all([SB.rpc('mes_clans'), SB.rpc('clans_a_traiter')]);
  if (!z.isConnected || qui !== persoQui() || !ADMIN) return;
  if (error || !data) {
    panneOngletClans(z, 'Clans indisponibles pour le moment.');
    return;
  }
  const att = t.data || {}, urgents = String(att.clans || '').split(', ');
  const cible = c => 'data-clan="' + esc(c.id) + '" data-nom="' + esc(c.nom) + '"';
  const btn = (attr, txt) => '<button type="button" class="btn sm ghost" ' + attr + '>' + txt + '</button>';
  const agir = (action, attr) => btn('data-act="clan" data-action="' + action + '" ' + attr, CLAN_ACTIONS[action]);
  const ouverts = new Set([...z.querySelectorAll('details[open]')].map(d => d.dataset.id));
  const focus = z.contains(document.activeElement) && document.activeElement.closest('details')?.dataset.id;
  z.innerHTML = '<div class="row-btns">' + agir('creer', 'data-clan="" data-nom=""') + '</div>'
    + data.map(c => '<details class="adm-clan" data-id="' + esc(c.id) + '"' + (ouverts.has(String(c.id)) ? ' open' : '') + '><summary><span><b>' + esc(c.nom) + '</b><span class="mute small">' + (c.chef ? 'Chef · ' + esc(c.chef) : 'Sans chef actif · Intérim') + '</span></span>'
      + (urgents.includes(c.nom) ? badge('À décider', 'o') : '') + ICO_CHEV + '</summary><div class="row-btns">'
      + '<a class="btn sm ghost" href="#clans-' + esc(c.id) + '">Voir la fiche</a>' + (c.gestion ? btn('data-act="recrutement-clan" ' + cible(c), 'Recrutement') : '')
      + btn('data-act="effectif-clan" ' + cible(c), 'Gestion et effectif') + agir('nommer', cible(c)) + '</div></details>').join('')
    + (data.length ? '' : '<p>Aucun clan pour le moment.</p>');
  if (focus) $('details[data-id="' + focus + '"]>summary', z)?.focus({ preventScroll:true });
}
ACTIONS['clans-admin-relire'] = b => { b.disabled = true; TAB[UI.tab].charger(); };
// La recherche ne sort pas du navigateur. Les choix gardent le matricule pour l'envoi.
function joueursPublies() {
  const liste = new Map();
  for (const p of PUBS) for (const c of p.categories || []) for (const l of c.lignes || []) {
    const mat = RECH.matricule(l.mat);
    if (mat && !liste.has(mat)) liste.set(mat, { mat, nom: l.nom, alias: l.alias || '', pseudos: l.pseudos || [] });
  }
  return liste;
}
// Ne conserver que les options autorisées par le formulaire, même à la recherche par pseudo.
function filtrerChoixMembre(sel, membres, champ) {
  if (!sel) return;
  const parId = new Map((membres || []).map(m => [String(m.id), m]));
  const options = [...sel.options].filter(o => parId.has(o.value));
  const choix = sel.querySelector('option[value=""]');
  if (!champ) {
    document.getElementById(sel.id + '-q')?.remove();
    champ = document.createElement('input');
    champ.type = 'search';
    champ.id = sel.id + '-q';
    champ.autocomplete = 'off';
    champ.placeholder = 'Pseudo, alias, matricule…';
    champ.setAttribute('aria-label', 'Filtrer les membres par pseudo, alias ou matricule');
    sel.before(champ);
  }
  champ.addEventListener('input', async () => {
    const q = champ.value;
    sel.value = '';
    if (ADMIN && q) {
      sel.replaceChildren(new Option('Recherche…', ''));
      eqChargerMembres();
      if (EQ.mbrProm) await EQ.mbrProm;
      if (!champ.isConnected || champ.value !== q || !ADMIN) return;
    }
    const pseudos = new Map((ADMIN && EQ.mbr || []).map(m => [String(m.id), [m.pseudo, m.nom]]));
    const trouve = RECH.filtreJoueur(q);
    const visibles = options.filter(o => {
      const m = parId.get(o.value);
      return trouve(m.matricule, m.nom || m.nom_gamer, ...(pseudos.get(o.value) || []));
    });
    sel.replaceChildren(...(choix ? [choix] : []), ...visibles);
    sel.value = '';
    if (!visibles.length) sel.replaceChildren(new Option('Aucun membre trouvé', ''));
  });
}
function champJoueur(id, titre, valeur = '') {
  return '<label class="lab" for="' + id + '">' + titre + '</label><input type="search" id="' + id
    + '" value="' + esc(valeur) + '" autocomplete="off" placeholder="Pseudo, alias, matricule…" aria-controls="' + id + '-liste">'
    + '<div id="' + id + '-liste" aria-live="polite"></div>';
}
function proposerJoueurs(id, joueurs) {
  const champ = $('#' + id), zone = $('#' + id + '-liste');
  if (!champ) return;
  champ.addEventListener('input', async () => {
    const q = champ.value.trim();
    zone.replaceChildren();
    if (!q) return;
    if (ADMIN) {
      // Même sélecteur réservé à Katana que dans l'équipe nationale.
      eqChargerMembres();
      if (EQ.mbrProm) {
        zone.textContent = 'Chargement des membres…';
        await EQ.mbrProm;
        if (!champ.isConnected || champ.value.trim() !== q || !ADMIN) return;
      }
    }
    const trouve = RECH.filtreJoueur(q);
    const liste = ADMIN && EQ.mbr && !EQ.mbrErr
      ? eqMbTrouver(q).filter(m => m.statut === 'actif')
      : [...joueurs.values()].filter(m => trouve(m.mat, m.nom, m.alias, ...m.pseudos));
    zone.replaceChildren();
    if (!liste.length) {
      zone.textContent = 'Aucun résultat dans la liste disponible. Tu peux saisir le matricule complet.';
      return;
    }
    for (const m of liste.slice(0, 8)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'eq-mb';
      b.textContent = [...new Set([...(m.pseudos ? [m.nom, ...m.pseudos] : [m.pseudo, m.nom]), matTxt(m.mat)].filter(Boolean))].join(' · ');
      b.addEventListener('click', () => {
        champ.value = matTxt(m.mat);
        zone.textContent = b.textContent;
        champ.focus();
      });
      zone.append(b);
    }
    if (liste.length > 8) zone.append('Précise ta recherche pour voir les autres joueurs.');
  });
}

const MODES_CLAN = { guerre: 'Guerre', extraction: 'Extraction', detonation: 'Détonation' };
const RANG_CLAN = { 1: 'Priorité 1', 2: 'Priorité 2', 3: 'Priorité 3', non_pratique: 'Non pratiqué' };
const ETATS_RECRUTEMENT = { attente:'En attente', acceptee:'Acceptée', refusee:'Refusée',
  retiree:'Retirée', expiree:'Expirée', archivee:'Clan archivé', inactive:'Ce joueur appartient déjà à un autre clan' };

function ligneRecrutement(d, gestion) {
  const invitation = d.type === 'invitation';
  const minutes = Math.ceil((Date.parse(d.expire_le) - Date.now()) / 60000);
  const attente = d.statut === 'attente' && (!d.expire_le || minutes > 0);
  const reste = minutes > 1440 ? Math.ceil(minutes/1440) + ' j' : minutes > 60 ? Math.ceil(minutes/60) + ' h' : minutes + ' min';
  let h = '<article class="clan-joueur"><b>' + (gestion ? esc(d.nom) + ' · DFMM-' + d.matricule : esc(d.clan))
    + '</b><p>' + (attente ? badge('En attente','o') : invitation && d.statut === 'retiree' ? 'Annulée par le clan' : ETATS_RECRUTEMENT[d.statut === 'attente' ? 'expiree' : d.statut]) + '</p>'
    + (d.message ? '<p>« ' + esc(d.message) + ' »</p>' : '')
    + '<p class="small mute">' + (d.cree_le ? 'Envoi · ' + dateLoc(d.cree_le) : 'Date d’envoi inconnue')
    + (d.decide_le ? '<br>Fin · ' + dateLoc(d.decide_le) : d.expire_le ? '<br>Échéance · ' + dateLoc(d.expire_le)
      + (attente ? ' · Reste ' + reste : '') : '') + '</p>';
  if (gestion && d.parcours) h += '<details><summary>Parcours partagé</summary>'
    + (d.parcours.map(p => '<p>' + esc(p.clan) + ' · ' + ROLES_CLAN[p.role] + '<br>'
      + (p.depuis ? dateLoc(p.depuis) + ' → ' : 'Fin · ') + dateLoc(p.fin) + '</p>').join('') || '<p>Aucun ancien clan connu.</p>') + '</details>';
  if (attente) {
    const bouton = (a,t) => '<button class="btn sm' + (a === 'accepter' ? '' : ' ghost')
      + '" data-act="decision-recrutement" data-action="' + a + '" data-id="' + d.id + '" data-clan="' + d.clan_id + '">' + t + '</button>';
    h += '<div class="row-btns">' + (gestion && invitation ? bouton('annuler','Annuler l’invitation')
      : gestion || invitation ? bouton('accepter','Accepter') + bouton('refuser','Refuser')
      : bouton('retirer','Retirer')) + '</div>';
  }
  return h + '</article>';
}

async function envoyerRecrutement(p, el) {
  el.disabled = true;
  const { error } = await SB.rpc('repondre_clan', p);
  el.disabled = false;
  // Fenêtre fermée pendant l'envoi : la réponse est quand même annoncée et l'écran relu.
  const ouverte = el.isConnected && !$('#modal').hidden;
  if (error) {
    toast(erreurRpc(error),true);
    if (UI.vue === 'clans' && !RE_SANS_INTERNET.test(error.message || '')) { CL.perime = true; chargerFicheClan(); }
    return false;
  }
  toast(p.p_action === 'inviter' ? 'Invitation envoyée.' : p.p_action === 'postuler' ? 'Candidature envoyée.'
    : p.p_action === 'annuler' ? 'Invitation annulée.' : 'Modification enregistrée.');
  if (clansAdmin()) majCompteursAdmin();
  else if (UI.compteSous === 'clans') chargerMonDossier();
  if (UI.vue === 'clans') { CL.perime = true; chargerFicheClan(); }
  return ouverte;
}
ACTIONS['decision-recrutement'] = async el => {
  const p = { p_action:el.dataset.action, p_id:Number(el.dataset.id), p_clan:Number(el.dataset.clan) };
  if (await envoyerRecrutement(p,el)) fermerModal();
};

ACTIONS['recrutement-clan'] = async el => {
  const id = Number(el.dataset.clan) || null;
  el.disabled = true;
  const [{ data, error }, choix] = await Promise.all([SB.rpc('recrutement_clan',{ p_clan:id }),
    id ? null : SB.rpc('recherche_clan')]);
  el.disabled = false;
  if (!el.isConnected) return;
  if (error || !data) return toast(erreurRpc(error) || 'Recrutement indisponible.',true);
  let h = '<div class="clan-detail clan-recrutement">';
  if (id) h += '<h3>Inviter un joueur</h3><label class="lab" for="cr-nom">Matricule, pseudo ou alias</label>'
    + '<input id="cr-nom" type="search" maxlength="60" autocomplete="off"><div class="row-btns" id="cr-liste" aria-live="polite"></div>'
    + '<label class="lab" for="cr-message">Message facultatif · 200 caractères</label>'
    + '<textarea id="cr-message" rows="2" maxlength="200"></textarea><button class="btn sm" id="cr-inviter" disabled>Envoyer l’invitation</button>';
  else if (choix.data) h += '<label class="coche"><input id="cr-cherche" type="checkbox"' + (choix.data.cherche ? ' checked' : '')
    + '> Je cherche un clan</label><p class="small mute">' + (choix.data.libre ? 'Ton pseudo et ton matricule apparaîtront dans l’annuaire des inscrits. Décoche une option avant de choisir l’autre.' : 'La recherche est réservée aux joueurs libres.') + '</p>'
    + '<label class="coche"><input id="cr-refus" type="checkbox"' + (data.refus ? ' checked' : '')
    + '> Je ne veux pas recevoir d’invitations</label>';
  else h += note('Préférences indisponibles.');
  for (const invitation of [false,true]) {
    const liste = data.demandes.filter(d => d.type === (invitation ? 'invitation' : 'candidature'));
    const titre = invitation ? (id ? 'Invitations envoyées' : 'Mes invitations') : (id ? 'Candidatures reçues' : 'Mes candidatures');
    h += '<h3>' + titre + '</h3>';
    if (!liste.length) h += '<p class="mute small">Aucune pour le moment.</p>';
    h += liste.filter(d => d.statut === 'attente').map(d => ligneRecrutement(d,!!id)).join('');
    const finies = liste.filter(d => d.statut !== 'attente');
    if (finies.length) h += '<details><summary>Historique · ' + finies.length + '</summary>'
      + finies.map(d => ligneRecrutement(d,!!id)).join('') + '</details>';
  }
  modal(id ? 'Recrutement · ' + el.dataset.nom : 'Candidatures et invitations',h + '</div>',[{ label:'Fermer',cls:'ghost' }]);
  if (!id) {
    if (!choix.data) return;
    const refus = $('#cr-refus'), cherche = $('#cr-cherche');
    const regler = () => {
      refus.disabled = cherche.checked;
      cherche.disabled = refus.checked || (!choix.data.libre && !cherche.checked);
    };
    regler();
    refus.onchange = cherche.onchange = async e => {
      const caseChoisie = e.target;
      refus.disabled = cherche.disabled = true;
      const r = caseChoisie === refus
        ? await SB.rpc('repondre_clan',{ p_action:'preference',p_accord:refus.checked })
        : await SB.rpc('recherche_clan',{ p_cherche:cherche.checked });
      if (r.error) caseChoisie.checked = !caseChoisie.checked;
      regler();
      toast(r.error ? 'Préférence non enregistrée. Rouvre les invitations.' : 'Préférence enregistrée.',!!r.error);
    };
    return;
  }
  const champ = $('#cr-nom'), liste = $('#cr-liste'), inviter = $('#cr-inviter');
  if (el.dataset.inviter) champ.focus();
  champ.oninput = async () => {
    inviter.disabled = true;
    liste.textContent = '';
    const q = champ.value.trim();
    if (!q) return;
    const r = await SB.rpc('inviter_recherche_clan',{ p_clan:id,p_texte:q });
    if (champ.value.trim() !== q) return;
    if (r.error || !r.data?.length) liste.textContent = r.error ? 'Recherche indisponible.' : 'Aucun joueur trouvé.';
    for (const j of r.data || []) {
      const b = document.createElement('button');
      b.className = 'btn sm ghost';
      b.textContent = j.nom + ' · DFMM-' + j.matricule;
      b.onclick = () => {
        champ.value = b.textContent;
        liste.textContent = '';
        inviter.disabled = false;
        inviter.onclick = async () => {
          if (await envoyerRecrutement({ p_action:'inviter',p_clan:id,p_joueur:j.id,p_message:$('#cr-message').value },inviter)) fermerModal();
        };
      };
      liste.appendChild(b);
    }
  };
};

const CHAMPS_CLAN = { conditions_recrutement: 'Conditions de recrutement', devise: 'Devise', province: 'Province ou zone d’origine', description: 'Description', reglement: 'Règlement interne' };
// Mêmes limites que la base (migration 0072).
const LONGUEUR_CLAN = { conditions_recrutement: 1000, devise: 120, province: 60, description: 1000, reglement: 5000 };

// Espace privé du clan (migration 0080), dans la page « Mon clan » : ses discussions et « Disponible pour jouer maintenant ».
function htmlEspaceClan(e) {
  const fin = iso => { const l = isoLoc(iso); return l ? l.slice(11, 16) : ''; };
  return '<section class="panel mc-bloc"><h2>Discussions</h2><p class="small mute">Réservé aux affiliés du clan. L’administration n’a pas accès à ces discussions sur le site. Elles figurent seulement dans sa sauvegarde.</p>'
    + e.groupes.map(g => mcLigne('href="#discussions-' + esc(g.cle) + '"', esc(g.titre), g.non_lus > 0 ? '<span class="cpt">' + g.non_lus + (g.non_lus > 1 ? ' nouveaux' : ' nouveau') + '</span>' : '')).join('') + '</section>'
    + '<section class="panel mc-bloc"><h2>Disponible pour jouer maintenant</h2><p class="small mute">Ton clan voit que tu es prêt à jouer pendant ' + Number(e.minutes) + ' minutes, puis l’affichage s’arrête tout seul.</p>'
    + (e.agir ? '<button type="button" class="btn' + (e.moi ? ' ghost' : '') + '" data-act="clan-dispo" data-v="' + (e.moi ? '0' : '1') + '">'
      + (e.moi ? 'Je ne suis plus disponible' : 'Disponible pour jouer maintenant') + '</button>' + (e.moi ? '<p>Tu es disponible jusqu’à ' + fin(e.moi) + '.</p>' : '') : '')
    + (e.dispos.length ? e.dispos.map(d => '<div class="clan-joueur"><b>' + esc(d.moi ? 'Toi' : d.nom) + '</b> <span class="mute small">' + esc(matTxt(d.matricule)) + ' · jusqu’à ' + fin(d.jusqu_a) + '</span></div>').join('')
      : '<p class="mute small">Personne n’est disponible pour le moment.</p>') + '</section>';
}
ACTIONS['clan-dispo'] = async el => {
  el.disabled = true;
  const { data, error } = await SB.rpc('clan_disponible', { p_actif: el.dataset.v === '1' });
  if (error || !data) { el.disabled = false; return toast(error ? erreurRpc(error) : 'Action impossible.', true); }
  toast(el.dataset.v === '1' ? 'Ton clan voit que tu es disponible.' : 'Tu n’apparais plus comme disponible.');
  if (!el.isConnected) return;
  $('#mc-espace').innerHTML = htmlEspaceClan(data);
  $('[data-act="clan-dispo"]')?.focus({ preventScroll:true });
};
const resultatDefi = r => r === 0 ? 'Égalité' : r > 0 ? 'Victoire' : 'Défaite';
// Sur la fiche : seulement ce que le clan rend public. « interne » : espace du clan, avec l'historique privé et les réglages.
function amicauxClan(c, interne) {
  const bouton = (a, texte) => '<button type="button" class="btn sm ghost" data-act="fiche-defi" data-action="' + a + '" data-actif="' + (a === 'ouverture' ? !c.defis_ouverts : !c.amicaux_publics) + '" data-clan="' + esc(c.id) + '">' + texte + '</button>';
  const boutons = interne ? (c.gestion_defis ? bouton('ouverture', c.defis_ouverts ? 'Fermer les défis' : 'Ouvrir aux défis')
    + bouton('historique', c.amicaux_publics ? 'Rendre l’historique privé' : 'Publier l’historique') : '')
    : c.defis_ouverts && !c.gestion_defis ? bouton('relever','Relever le défi') : '';
  const liste = interne || c.amicaux_publics ? c.amicaux : null;
  return (boutons ? '<div class="row-btns">' + boutons + '</div>' : '') + '<p class="small mute">' + (c.defis_ouverts ? 'Ouvert aux défis' : 'Défis ouverts désactivés')
    + (liste ? (c.amicaux_publics ? ' · Historique public pour les inscrits' : ' · Historique privé du clan') : '') + '</p>'
    + (liste ? liste.map(x => '<p>' + esc(x.date.split('-').reverse().join('/')) + ' · '
      + esc(x.adversaire) + ' · <b>' + resultatDefi(x.resultat) + '</b></p>').join('') || '<p>Aucun résultat confirmé.</p>' : '');
}
ACTIONS['fiche-defi'] = async el => {
  const a = el.dataset.action, clan = Number(el.dataset.clan);
  if (['defier','relever'].includes(a)) return proposerDefi(a,{ clan });
  const actif = el.dataset.actif === 'true';
  el.disabled = true;
  const { error } = await SB.rpc('defi_clan',{ p_action:a, p:{ clan, actif } });
  el.disabled = false;
  if (error) return toast(erreurRpc(error),true);
  if (UI.compteSous === 'clans') chargerMonDossier(); else chargerFicheClan();
};
async function envoyerDefi(a,p,el) {
  el.disabled = true;
  const { error } = await SB.rpc('defi_clan',{ p_action:a, p });
  el.disabled = false;
  if (error) return toast(erreurRpc(error),true);
  toast('Défi mis à jour.');
  await voirDefis();
}
function proposerDefi(a,d) {
  const champ = (k,label,attrs) => '<label class="lab" for="df-' + k + '">' + label + '</label><input id="df-' + k
    + '" name="' + k + '" value="' + esc(d[k]) + '" ' + attrs + '>';
  let h = '<form id="df-form" class="clan-detail">';
  if (a === 'relever') h += champ('equipe','Décris ton équipe · joueurs étrangers et non inscrits bienvenus','required maxlength="300"');
  h += '<label class="lab" for="df-mode">Mode</label><select id="df-mode" name="mode"><option>Guerre</option><option'
    + (d.mode === 'Détonation' ? ' selected' : '') + '>Détonation</option></select>'
    + champ('taille','Joueurs par camp · 1 à 20 en Guerre, 1 à 5 en Détonation','type="number" min="1" required')
    + champ('date','Date et heure de Madagascar','type="datetime-local" required')
    + champ('carte','Carte','required maxlength="80"')
    + champ('enjeu','Enjeu facultatif · respecte le règlement et le fair-play','maxlength="300"')
    + champ('message','Message facultatif à l’autre camp','maxlength="500"')
    + '<p class="mute small">Décidez ensemble qui crée le salon. Toute diffusion demande l’accord des deux camps.</p></form>';
  modal(a === 'modifier' ? 'Contre-proposition' : a === 'relever' ? 'Relever le défi' : 'Défi privé',h,[
    { label:'Annuler',cls:'ghost' },{ label:'Envoyer',onClick:el => {
      const form = $('#df-form');
      $('#df-taille').max = $('#df-mode').value === 'Guerre' ? 20 : 5;
      for (const x of form.querySelectorAll('input:not([type])')) x.value = x.value.trim();
      if (form.reportValidity()) return envoyerDefi(a,{ clan:d.clan,id:d.id,revision:d.revision,...Object.fromEntries(new FormData(form)) },el);
    } }
  ]);
  $('#df-form').onsubmit = e => e.preventDefault();
}
ACTIONS['defis-clan'] = voirDefis;
async function voirDefis() {
  const { data,error } = await SB.rpc('mes_defis');
  if (error) return toast(erreurRpc(error),true);
  let h = '<div class="clan-detail"><p class="small mute">Pour lancer un défi, ouvre la fiche du clan.</p>';
  if (!$('#nav-agenda').hidden) h += '<a class="btn sm ghost" href="#agenda" data-act="fermer-modal-lien">Événements de l’agenda</a>';
  if (!data.length) h += '<p>Aucun défi pour le moment.</p>';
  for (const d of data) {
    const btn = (a,t,r='') => '<button class="btn sm ghost" data-id="' + d.id + '" data-defi="' + a + '" data-r="' + r + '">' + t + '</button>';
    const [jour,heure] = d.date.split('T');
    h += '<section class="panel clan-fiche"><h3>' + esc(d.a) + ' contre ' + esc(d.b) + '</h3>'
      + '<p>' + esc(jour.split('-').reverse().join('/') + ' à ' + heure) + ' · Madagascar</p>'
      + '<p>' + esc(d.mode) + ' · ' + d.taille + 'v' + d.taille + ' · ' + esc(d.carte) + '</p>';
    for (const [k,t] of [['equipe','Équipe'],['enjeu','Enjeu'],['message','Message']]) if (d[k]) h += '<p><b>' + t + '</b> · ' + esc(d[k]) + '</p>';
    let actions = '';
    if (d.litige) actions += '<a class="btn sm" href="#discussions-d-' + d.id + '" data-act="fermer-modal-lien">Discussion du litige</a>';
    if (d.fin) h += '<p><b>' + (d.fin === 'annule' ? 'Défi annulé par ' + esc(d.annule_a ? d.a : d.b)
      : d.fin === 'disparu' ? 'Défi fermé · Un camp n’existe plus sur le site' : 'Sans résultat · Décision de l’administration') + '</b></p>';
    else if (!d.accord_a || !d.accord_b) {
      h += '<p>Accord attendu · ' + esc([!d.accord_a && d.a,!d.accord_b && d.b].filter(Boolean).join(' et ')) + '</p>';
      if (d.date <= isoLoc(new Date().toISOString()).slice(0,16)) h += note('La date est passée. Propose une nouvelle date avec « Faire une contre-proposition ».');
      else if (d.signer && !(d.camp_a ? d.accord_a : d.accord_b)) actions += btn('confirmer','Confirmer les conditions');
      actions += btn('modifier','Faire une contre-proposition') + btn('refuser','Refuser ou retirer');
    } else if (d.resultat == null) {
      h += '<p>Match confirmé</p>';
      if (d.date > isoLoc(new Date().toISOString()).slice(0,16)) {
        h += '<p class="small mute">Le résultat se déclare après le début du match.</p>';
        if (d.signer) actions += btn('annuler','Annuler ce défi');
      } else if (d.signer) {
        h += '<p>' + (d.litige ? 'Résultats différents. Expliquez-vous dans la discussion du litige, puis déclarez le résultat de nouveau.' : 'Déclare le résultat de ton camp') + '</p>';
        for (const r of [1,0,-1]) actions += btn('declarer',resultatDefi(r),r);
      }
    } else {
      h += '<p><b>' + resultatDefi(d.camp_a ? d.resultat : -d.resultat) + '</b> de ton camp · ' + (d.par_admin ? 'Décision de l’administration' : d.termine ? 'Résultat confirmé' : 'À confirmer') + '</p>';
      if (!d.termine && d.signer && d.declare_a !== d.camp_a) actions += btn('valider','Confirmer le résultat') + btn('contester','Contester le résultat');
    }
    if (d.appel && !d.termine) h += '<p class="small mute">L’administration est prévenue et lit la discussion du litige. Vous pouvez encore vous mettre d’accord.</p>';
    else if (d.appel_possible && d.signer) actions += btn('appel','Faire appel à l’administration');
    h += '<div class="row-btns">' + actions + '</div></section>';
  }
  modal('Défis et amicaux',h + '</div>',[{ label:'Fermer',cls:'ghost' }]);
  for (const el of document.querySelectorAll('#modal-b [data-defi]')) el.onclick = () => {
    const d = data.find(x => x.id === Number(el.dataset.id)), a = el.dataset.defi;
    if (a === 'modifier') return proposerDefi(a,d);
    const p = { id:d.id,revision:d.revision,resultat:el.dataset.r };
    if (a === 'refuser') return modal('Retirer ce défi ?', '<p>Les deux camps ne verront plus ce défi.</p>',
      [{ label:'Retour',cls:'ghost',onClick:voirDefis },{ label:'Retirer',onClick:b => envoyerDefi(a,p,b) }]);
    const question = { annuler:['Annuler ce défi ?','L’autre camp sera prévenu. Pour rejouer, il faudra proposer un nouveau défi.','Annuler le défi'],
      appel:['Faire appel à l’administration ?','Elle pourra lire toute la discussion du litige, y compris les messages déjà écrits, puis décider du résultat.','Faire appel'] }[a];
    if (question) return modal(question[0], '<p>' + question[1] + '</p>',
      [{ label:'Retour',cls:'ghost',onClick:voirDefis },{ label:question[2],onClick:b => envoyerDefi(a,p,b) }]);
    return envoyerDefi(a,p,el);
  };
}
// Administration : défis pour lesquels un camp a fait appel (migration 0087).
async function trancherDefis() {
  const z = $('#adm-clans');
  if (!z) return;
  const { data, error } = await SB.rpc('defis_en_appel');
  if (!z.isConnected || !ADMIN) return;
  if (error || !data) return panneOngletClans(z, 'Défis indisponibles pour le moment.');
  let h = '<div class="clan-detail">';
  if (!data.length) h += '<p>Aucun défi à trancher.</p>';
  for (const d of data) {
    const [jour,heure] = d.date.split('T');
    const btn = (r,t) => '<button class="btn sm ghost" data-tranche="' + r + '" data-id="' + d.id + '">' + esc(t) + '</button>';
    h += '<section class="panel clan-fiche"><h3>' + esc(d.a) + ' contre ' + esc(d.b) + '</h3>'
      + '<p>' + esc(jour.split('-').reverse().join('/') + ' à ' + heure) + ' · ' + esc(d.mode) + ' · ' + d.taille + 'v' + d.taille + ' · ' + esc(d.carte) + '</p>'
      + (d.equipe ? '<p><b>Équipe</b> · ' + esc(d.equipe) + '</p>' : '') + (d.enjeu ? '<p><b>Enjeu</b> · ' + esc(d.enjeu) + '</p>' : '')
      + (d.resultat == null ? '' : '<p>Déclaré par ' + esc(d.declare_a ? d.a : d.b) + ' · ' + (d.resultat === 0 ? 'Égalité' : 'Victoire de ' + esc(d.resultat > 0 ? d.a : d.b)) + '</p>')
      + '<div class="row-btns"><a class="btn sm" href="#discussions-d-' + d.id + '">Discussion du litige</a>'
      + btn('1','Victoire de ' + d.a) + btn('-1','Victoire de ' + d.b) + btn('0','Égalité') + btn('sans_resultat','Sans résultat') + '</div></section>';
  }
  z.innerHTML = h + '</div>';
  for (const el of z.querySelectorAll('[data-tranche]')) el.onclick = () => {
    const d = data.find(x => x.id === Number(el.dataset.id));
    modal('Confirmer la décision', '<p><b>' + esc(d.a) + ' contre ' + esc(d.b) + '</b></p><p>' + esc(el.textContent) + '. La décision est définitive, les deux camps sont prévenus et la discussion se ferme.</p>', [
      { label:'Retour',cls:'ghost' },
      { label:'Confirmer',onClick:async () => {
        const r = await SB.rpc('trancher_defi',{ p_id:d.id,p_revision:d.revision,p_resultat:el.dataset.tranche });
        if (r.error) return toast(erreurRpc(r.error),true);
        toast('Décision enregistrée.');
        majCompteursAdmin();
        return true;
      } }
    ]);
  };
}

// Bloc absent tant qu'aucun match officiel n'existe (Katana, 22/12/2026).
function chiffresClan(c) {
  const matchs = c.officiels || [];
  if (!matchs.length) return '';
  const gagnes = matchs.filter(m => m.resultat > 0);
  return '<section class="panel cf-bloc"><h2>Résultats officiels</h2>'
    + ligneFiche('Matchs officiels DFMM', matchs.length) + ligneFiche('Taux de victoire', Math.round(100*gagnes.length/matchs.length) + ' %')
    + ligneFiche('Tournois gagnés', gagnes.filter(m => m.finale).length)
    + matchs.map(m => '<p>' + esc(m.jour.split('-').reverse().join('/')) + ' · ' + esc(m.adversaire)
      + ' · <b>' + resultatDefi(m.resultat) + '</b>' + (m.finale ? ' · Finale' : '') + '</p>').join('') + '</section>';
}

ACTIONS['performances-clan'] = el => performancesClan(Number(el.dataset.clan));
async function performancesClan(id, partage = null) {
  const { data:d, error } = await SB.rpc('performances_clan', { p_clan:id, p_partage:partage });
  if (error) return toast(erreurRpc(error),true);
  const boutons = [{ label:'Fermer', cls:'ghost' }];
  if (!d) return modal('Performances LEAGUE UV', note('Le classement interne n’est pas accessible.'), boutons);
  let h = '<div class="clan-detail"><h3>' + esc(d.saison || 'Aucune saison active') + '</h3>'
    + '<p class="small mute">MOST Eliminator · Éliminations, puis matchs joués et score. Seuls les matchs joués pour ce clan comptent.</p>';
  if (d.constate) h += '<p class="small mute">Sans date d’arrivée connue, les matchs d’un affilié comptent depuis le ' + esc(d.constate.split('-').reverse().join('/')) + '.</p>';
  if (d.meilleurs) h += '<p><b>Meilleur joueur du clan</b> · ' + (esc(d.meilleurs.join(', ')) || 'Aucun joueur classé') + '</p>';
  if (d.tableau) {
    h += '<label class="coche"><input id="partage-clan" type="checkbox"' + (d.partage ? ' checked' : '')
      + '><span>Montrer le classement interne aux affiliés</span></label><p class="small mute">Seuls les rangs et les noms seront partagés.</p>';
    boutons.push({ label:'Enregistrer', onClick:() => performancesClan(id,$('#partage-clan').checked) });
  }
  if (d.classement || d.tableau) {
    h += '<h3>Classement interne</h3>';
    for (const j of d.tableau || d.classement) {
      h += '<section class="panel clan-fiche"><b>' + (j.rang || '—') + ' · ' + esc(j.nom) + '</b>'
        + (j.ancien ? ' · Ancien affilié' : '');
      if (d.tableau) h += '<p>Matchs · ' + (j.n || 0) + '</p>' + (j.n ? '<p class="small">'
        + L.STATS.map(s => s.court + ' ' + (j[s.k] || 0)).join(' · ') + '</p>' : '');
      h += '</section>';
    }
    if (!d.tableau && !d.classement.length) h += '<p>Aucun joueur classé</p>';
  }
  modal('Performances LEAGUE UV', h + '</div>', boutons, { mode:'performances-clan' });
}

function cleTagClan(t) {
  return t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '') || t;
}
// Une lettre ajoutée, retirée ou remplacée. Katana tranche les ressemblances.
function tagsProches(a, b) {
  if (a.length > b.length) return tagsProches(b, a);
  if (!a || b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + Number(a.length === b.length)) === b.slice(i + 1);
}
async function logoClan(fichier) {
  const img = await createImageBitmap(fichier);
  const toile = document.createElement('canvas'), cote = Math.min(img.width, img.height);
  toile.width = toile.height = 256;
  toile.getContext('2d').drawImage(img, (img.width-cote)/2, (img.height-cote)/2, cote, cote, 0, 0, 256, 256);
  img.close();
  for (const qualite of [0.92, 0.75, 0.5, 0.3]) {
    const blob = await new Promise(ok => toile.toBlob(ok, 'image/webp', qualite));
    if (blob && blob.type === 'image/webp' && blob.size <= PARAM.clan_logo_ko * 1024) return blob;
  }
  throw new Error('Logo trop lourd ou conversion impossible.');
}
// Session C. Les réponses des autres joueurs restent réservées au demandeur et à Katana.
const ETATS_CREATION = { collecte: 'Confirmations en cours', examen: 'Transmis à Katana',
  valide: 'Clan reconnu', refuse: 'Demande refusée', expire: 'Dossier expiré' };
const RETOURS_CREATION = { retrait: 'Un joueur s’est retiré. Il manque des confirmations.',
  indisponible: 'Un joueur confirmé n’est plus disponible. Le clan n’a pas été créé.' };
function htmlDossiersClan(resultat, admin) {
  const { dossiers, libre, moi } = resultat;
  let h = !admin && libre ? '<button class="btn" data-act="nouveau-clan">Demander la création d’un clan</button>' : '';
  for (const d of dossiers) {
    const ouvert = ['collecte','examen'].includes(d.etat);
    const bouton = (action, texte, joueur = '', secondaire = false) =>
      '<button class="btn sm' + (secondaire ? ' ghost' : '') + '" data-act="dossier-clan" data-action="' + action
      + '" data-id="' + d.id + '" data-joueur="' + joueur + '">' + texte + '</button>';
    h += '<section class="panel clan-detail"><div class="clan-identite">' + grandLogoClan(d) + '<div><b>[' + esc(d.tag) + '] ' + esc(d.nom)
      + '</b><p>Chef · ' + esc(d.chef) + '</p></div></div>';
    if (!admin && d.demandeur !== moi && d.reponse === 'oui') {
      h += '<p>Tu as confirmé ta participation. Tu rejoindras le clan à sa validation par Katana.</p>'
        + '<div class="row-btns">' + bouton('retirer','Me retirer','',true) + '</div>';
    } else if (!admin && d.demandeur !== moi) {
      h += '<p>Confirme ta participation' + (d.fondateur ? ' comme fondateur' : '') + '. '
        + (d.etat === 'valide' ? 'Tu rejoindras le clan immédiatement.' : 'Tu rejoindras le clan à sa validation.') + '</p>'
        + (!libre ? note('Tu dois être libre de tout engagement pour confirmer.') : '')
        + '<div class="row-btns">' + (libre ? bouton('oui','Je confirme') : '') + bouton('non','Je refuse','',true) + '</div>';
    } else {
      const total = d.joueurs.filter(j => j.reponse === 'oui').length;
      h += '<p>' + badge(ETATS_CREATION[d.etat], d.etat === 'valide' ? 'g' : 'o') + '</p>'
        + '<p><b>' + total + ' / ' + d.minimum + ' confirmations</b> · ' + d.joueurs.length + ' déclarés</p>'
        + (d.etat === 'collecte' ? '<p>Échéance · ' + dateLoc(d.echeance) + '</p>' : '')
        + (d.fiche.motif ? note(esc(d.fiche.motif), 'r') : '')
        + (d.etat === 'collecte' && RETOURS_CREATION[d.fiche.retour] ? note(RETOURS_CREATION[d.fiche.retour]
          + (admin ? '' : ' Remplace les joueurs qui n’ont pas confirmé, ou attends leur réponse avant l’échéance.')) : '');
      if (ouvert) {
        h += '<progress aria-label="Confirmations" max="' + d.minimum + '" value="' + Math.min(total,d.minimum) + '"></progress>';
        for (const j of d.joueurs) {
          h += '<div class="clan-reponse"><span>' + esc(j.nom) + ' · DFMM-' + j.matricule
            + (j.fondateur ? ' · Fondateur' : '') + '</span><span class="small">' + ({ oui:'Confirmé', non:'Refusé', attente:'En attente' })[j.reponse]
            + (!admin && j.reponse !== 'oui' ? ' ' + bouton('remplacer','Remplacer',j.id,true) : '') + '</span></div>';
        }
        if (!admin) h += '<div class="row-btns">' + bouton('annuler','Annuler ma demande','',true) + '</div>';
        if (admin) {
          const f = d.fiche;
          h += '<details><summary>Fiche proposée</summary><p>Fondation · ' + esc(f.fondation || 'Date de validation') + '</p>';
          for (const [k,t] of Object.entries(CHAMPS_CLAN)) if (f[k]) h += '<p>' + t + ' · ' + esc(f[k]) + '</p>';
          for (const [k,t] of Object.entries(MODES_CLAN)) h += '<p>' + t + ' · ' + RANG_CLAN[f.modes[k]] + '</p>';
          h += '<p>' + (f.recrutement_ouvert ? 'Recrutement ouvert' : 'Recrutement fermé') + '</p>' + f.liens.map(l => '<p>' + esc(l) + '</p>').join('') + '</details>'
            + (d.exception ? note('Vérifie que ce clan existe déjà avant d’accorder la dérogation.') : '')
            + '<label class="lab">Motif obligatoire en cas de refus<textarea id="motif-clan-' + d.id + '" maxlength="500"></textarea></label>'
            + '<div class="row-btns">' + (d.exception ? bouton('exception','Valider exceptionnellement à 7') : bouton('valider','Valider le clan'))
            + bouton('refuser','Refuser le clan','',true) + '</div>';
        }
      }
    }
    h += '</section>';
  }
  return h;
}
async function examinerClans() {
  const z = $('#adm-clans');
  if (!z) return;
  const { data, error } = await SB.rpc('mes_dossiers_clan', { p_admin:true });
  if (!z.isConnected || !ADMIN) return;
  if (error || !data) return panneOngletClans(z, 'Dossiers indisponibles pour le moment.');
  z.innerHTML = htmlDossiersClan(data,true) || '<p>Aucun dossier à examiner.</p>';
}
ACTIONS['dossier-clan'] = async el => {
  const { action, id, joueur } = el.dataset;
  if (action === 'remplacer') {
    modal('Remplacer un joueur', choixConstitutifs(), [{ label:'Annuler', cls:'ghost' }, {
      label:'Remplacer', onClick: async () => {
        if (!liste.length) return toast('Choisis un joueur.', true);
        const { error } = await SB.rpc('creation_clan', { p_action:action, p_id:+id, p_data:{ ancien:+joueur, joueurs:liste } });
        if (error) return toast(erreurRpc(error),true);
        chargerMonDossier();
        return true;
      }
    }]);
    const liste = selectionClan([],1);
    return;
  }
  const motif = $('#motif-clan-' + id)?.value.trim();
  if (action === 'refuser' && !motif) {
    const champ = $('#motif-clan-' + id);
    champ.value = '';
    champ.required = true;
    champ.reportValidity();
    return;
  }
  const envoyer = async b => {
    b.disabled = true;
    const { data, error } = await SB.rpc('creation_clan', { p_action:action, p_id:+id, p_data:{ motif } });
    b.disabled = false;
    if (error) { toast(erreurRpc(error),true); return false; }
    if (['oui','non','retirer','annuler'].includes(action)) { chargerMonDossier(); return true; }
    // Sans numéro en retour, la base a remis le dossier en collecte (migration 0086).
    if (data == null && action !== 'refuser') toast('Clan non créé : un joueur confirmé n’est plus disponible. Le dossier attend de nouvelles confirmations et son demandeur est prévenu.',true);
    majCompteursAdmin();
    return true;
  };
  if (action === 'retirer') return modal('Te retirer de cette création ?', '<p>Tu seras libre de rejoindre un autre clan. Tu ne pourras plus confirmer toi-même cette création.</p>',
    [{ label:'Retour',cls:'ghost' },{ label:'Me retirer',onClick:envoyer }]);
  if (action === 'annuler') return modal('Annuler ta demande ?', '<p>Le dossier sera fermé. Tous les joueurs seront prévenus et redeviendront libres.</p>',
    [{ label:'Retour',cls:'ghost' },{ label:'Annuler ma demande',onClick:envoyer }]);
  return envoyer(el);
};
const majCompteursAdmin = () => chargerCompteursAdmin().then(() => { redessinerOnglets(); if (clansAdmin()) TAB[UI.tab].charger?.(); });
function choixConstitutifs() {
  return '<div class="clan-detail"><p>Coche uniquement les véritables fondateurs.</p><div id="cc-liste"></div>'
    + '<label class="lab" for="cc-nom">Matricule, pseudo ou alias</label><input id="cc-nom" type="search" maxlength="60">'
    + '<div id="cc-resultats" aria-live="polite"></div></div>';
}
function selectionClan(liste, max) {
  const recherche = $('#cc-nom'), zone = $('#cc-liste'), resultats = $('#cc-resultats');
  function peindre() {
    zone.innerHTML = liste.map(j => '<div class="clan-joueur"><b>' + esc(j.nom) + '</b> · DFMM-' + j.matricule
      + (j.chef ? ' · Futur chef' : '') + '<div class="row-btns"><label><input type="checkbox"' + (j.fondateur ? ' checked' : '')
      + '> Fondateur</label>' + (j.chef ? '' : '<button type="button" class="btn sm ghost">Retirer</button>') + '</div></div>').join('');
    [...zone.children].forEach((ligne,i) => {
      ligne.querySelector('input').onchange = e => { liste[i].fondateur = e.target.checked; };
      if (!liste[i].chef) ligne.querySelector('button').onclick = () => { liste.splice(i,1); peindre(); };
    });
    recherche.disabled = liste.length >= max;
    resultats.innerHTML = '';
    recherche.value = '';
  }
  peindre();
  recherche.oninput = async () => {
    const q = recherche.value.trim();
    resultats.innerHTML = '';
    if (!q) return;
    const { data, error } = await SB.rpc('chercher_creation_clan', { p_texte:q });
    if (recherche.value.trim() !== q) return;
    if (error) { resultats.textContent = 'Recherche indisponible.'; return; }
    for (const j of data.filter(x => !liste.some(y => y.id === x.id))) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn sm ghost';
      b.textContent = j.nom + ' · DFMM-' + j.matricule;
      b.onclick = () => { liste.push(j); peindre(); recherche.focus(); };
      resultats.append(b);
    }
    if (!resultats.children.length) resultats.textContent = 'Aucun autre joueur trouvé.';
  };
  return liste;
}
ACTIONS['nouveau-clan'] = async () => {
  const { data, error } = await SB.rpc('tags_clans');
  if (error) return toast('Tags indisponibles.',true);
  const m = DOS.m;
  editerFicheClan({ creation:true, liens:[], recrutement_ouvert:true,
    modes:{ guerre:'non_pratique', extraction:'non_pratique', detonation:'non_pratique' },
    joueurs:[{ id:m.id, nom:m.nom_gamer, matricule:m.matricule, chef:true }] }, data);
};

function editerFicheClan(c, tags) {
  const champ = (k, titre, attrs = '', long = false) => '<label class="lab" for="cf-' + k + '">' + titre + '</label>'
    + (long ? '<textarea id="cf-' + k + '" ' + attrs + '>' + esc(k === 'liens' ? c.liens.join('\n') : c[k]) + '</textarea>'
      : '<input type="text" id="cf-' + k + '" value="' + esc(c[k]) + '" ' + attrs + '>');
  let h = '<div class="clan-detail cf-form"><h3>Identité</h3>' + champ('nom', 'Nom du clan', 'required maxlength="60"')
    + champ('tag', 'Tag sans espaces', 'required maxlength="24" pattern="\\S+"')
    + '<p class="small mute">Tags pris · ' + (tags.map(t => esc(t.tag)).join(', ') || 'Aucun') + '</p><p id="cf-aide" role="status"></p>'
    + '<label class="lab" for="cf-logo">Logo public · carré centré</label><input id="cf-logo" type="file" accept="image/*"' + (c.logo ? '' : ' required') + '>'
    + (c.creation ? '' : '<fieldset class="cf-couleurs"><legend class="lab">Couleur du clan</legend><div id="cf-apercu" class="clc-' + couleurClan(c) + '">' + grandLogoClan(c) + '</div><div class="cf-choix">'
      + Object.entries(COULEURS_CLAN).map(([k, t]) => '<label class="clc-' + k + '"><input type="radio" name="cf-couleur" value="' + k + '"' + (k === couleurClan(c) ? ' checked' : '') + '><i aria-hidden="true"></i><span>' + t + '</span></label>').join('')
      + '</div></fieldset>')
    + champ('fondation', 'Fondation · année, mois ou date', 'maxlength="60"' + (c.creation || c.cree_le ? ' placeholder="Sinon, date de validation DFMM"' : ' required'))
    + '<h3>Modes de jeu</h3>';
  for (const [k, titre] of Object.entries(MODES_CLAN)) {
    h += '<label class="lab" for="cf-' + k + '">' + titre + '</label><select id="cf-' + k + '">'
      + Object.entries(RANG_CLAN).map(([r, nom]) => '<option value="' + r + '"' + (r === String(c.modes[k]) ? ' selected' : '') + '>' + nom + '</option>').join('') + '</select>';
  }
  h += '<label class="lab"><input type="checkbox" id="cf-ouvert"' + (c.recrutement_ouvert ? ' checked' : '') + '> Recrutement ouvert</label><h3>Facultatif</h3>';
  for (const [k, titre] of Object.entries(CHAMPS_CLAN)) h += champ(k, titre, 'maxlength="' + LONGUEUR_CLAN[k] + '"', ['conditions_recrutement','description','reglement'].includes(k));
  h += champ('liens', 'Réseaux sociaux · cinq liens HTTPS au plus, un par ligne, sans Messenger', 'maxlength="1504"', true);
  if (c.creation) h += '<h3>Joueurs · toi compris</h3><p>De ' + PARAM.clan_creation_min + ' à ' + PARAM.clan_creation_max_declares
    + ' joueurs. Tu confirmes en envoyant le dossier. Les autres ont ' + PARAM.clan_creation_jours + ' jours pour atteindre le minimum.</p>'
    + '<label><input type="checkbox" id="cc-existant"> Clan déjà existant (dérogation possible à 7)</label>' + choixConstitutifs();
  h += '<div class="err" id="cf-erreur" role="alert"></div></div>';
  if (c.creation) {
    modal('Demander la création', h, [{ label:'Annuler', cls:'ghost' }, { label:'Envoyer', onClick:el => enregistrerFicheClan(c,el) }]);
    selectionClan(c.joueurs,PARAM.clan_creation_max_declares);
  } else modal('Modifier la fiche', h, [{ label: 'Annuler', cls: 'ghost' },
    { label: 'Enregistrer', onClick: el => enregistrerFicheClan(c, el) }]);
  $$('[name="cf-couleur"]').forEach(r => { r.onchange = () => { $('#cf-apercu').className = 'clc-' + r.value; }; });
  const tag = $('#cf-tag');
  tag.oninput = () => {
    const cle = cleTagClan(tag.value.trim());
    const pris = tags.some(t => cle === cleTagClan(t.tag));
    const proches = tags.filter(t => tagsProches(cle, cleTagClan(t.tag))).map(t => t.tag);
    tag.setCustomValidity(pris ? 'Tag déjà pris.' : '');
    $('#cf-aide').textContent = pris ? 'Tag déjà pris.' : proches.length ? 'Tags proches · ' + proches.join(', ') : '';
  };
  tag.oninput();
}
async function enregistrerFicheClan(c, el) {
  for (const input of document.querySelectorAll('.clan-detail input, .clan-detail textarea')) if (!input.reportValidity()) return;
  const lire = k => $('#cf-' + k).value.trim();
  const f = { logo: c.logo, modes: {}, recrutement_ouvert: $('#cf-ouvert').checked, liens: lire('liens').split(/\s+/).filter(Boolean) };
  for (const k of ['nom','tag','fondation',...Object.keys(CHAMPS_CLAN)]) f[k] = lire(k);
  for (const k of Object.keys(MODES_CLAN)) f.modes[k] = lire(k);
  if (!c.creation) f.couleur = radio('cf-couleur');
  const fichier = $('#cf-logo').files[0], err = $('#cf-erreur');
  err.textContent = '';
  try {
    if (c.creation && c.joueurs.length < ($('#cc-existant').checked ? Math.min(7,PARAM.clan_creation_min) : PARAM.clan_creation_min))
      throw new Error('Ajoute les joueurs nécessaires avant d’envoyer le dossier.');
    const stockage = SB.storage.from('clans');
    if (fichier) {
      const blob = await logoClan(fichier);
      if (!el.isConnected) return;
      if (c.creation) {
        const r = await SB.rpc('creation_clan', { p_action:'preparer' });
        if (r.error) throw new Error(erreurRpc(r.error));
        c.id = r.data;
      }
      f.logo = c.id + '/' + crypto.randomUUID() + '.webp';
      const envoi = await stockage.upload(f.logo, blob, { contentType: 'image/webp' });
      if (envoi.error) throw new Error(/row-level security|violates|policy|unauthorized|403/i.test(String(envoi.error.message || ''))
        ? 'Envoi du logo refusé : trois fichiers au plus par clan. Écris à l’administration.' : 'Envoi du logo impossible.');
    }
    const { error } = c.creation ? await SB.rpc('creation_clan', { p_action:'deposer', p_id:c.id,
      p_data:{ fiche:f, existant:$('#cc-existant').checked, joueurs:c.joueurs.map(({id,fondateur}) => ({id,fondateur:!!fondateur})) } })
      : await SB.rpc('modifier_clan', { p_clan: c.id, p_fiche: f });
    if (error) {
      if (fichier) await stockage.remove([f.logo]);
      throw new Error(erreurRpc(error));
    }
    if (fichier && c.logo) await stockage.remove([c.logo]);
    if (UI.vue === 'clans') { CL.perime = true; chargerFicheClan(); }
    if (el.isConnected) { chargerMonDossier(); if (!c.creation) toast('Fiche enregistrée.'); return true; }
  } catch (e) {
    err.textContent = e.name === 'InvalidStateError' ? 'Choisis une image lisible.' : e.message;
    err.scrollIntoView({ block: 'nearest' });
  }
}

const ROLES_CLAN = { chef: 'Chef', vice_chef: 'Vice-chef', capitaine: 'Capitaine', affilie: 'Affilié', recrue: 'Recrue' };
const DECISIONS_CLAN = {
  absence: 'Signaler l’absence du chef', retour: 'Confirmer le retour du chef',
  essai: 'Régler la période d’essai', fin_essai: 'Désactiver les recrues',
  fondateur: 'Attribuer le titre de fondateur', succession: 'Proposer comme successeur',
  bannissement: 'Demander le bannissement', depart: 'Accepter mon départ',
  contester: 'Contester la demande', defense: 'Présenter ma défense',
  valider: 'Approuver', refuser: 'Refuser', role: 'Changer le rôle'
};

const MOTIFS_CLAN = ['Manque de disponibilité','Manque d’activité du clan','Mauvaise ambiance',
  'Problème avec la direction','Conflit avec un membre','Objectifs différents','Souhait de rejoindre un autre clan',
  'Création de son propre clan','Arrêt du jeu','Raison personnelle','Je préfère ne pas préciser'];
const DUREE_BAN = '<label class="lab" for="cs-jours">Durée du bannissement</label><select id="cs-jours">'
  + '<option value="">Choisir la durée</option>' + [1,3,7,14,30,90,0].map(n => '<option value="' + n + '">'
    + (n === 0 ? 'Permanent' : n === 1 ? '24 heures' : n + ' jours') + '</option>').join('') + '</select>';
const SORTIES_CLAN = { depart:'Quitter le clan', exclusion:'Exclure', bannissement:'Bannir', lever:'Lever le bannissement' };

function boutonSortie(c,id,nom,action,chef) {
  return '<button class="btn sm ghost clan-danger" data-act="sortie-clan" data-action="' + action
    + (chef ? '" data-chef="1' : '') + '" data-clan="' + c + '" data-id="' + id + '" data-nom="' + esc(nom) + '">' + SORTIES_CLAN[action] + '</button>';
}

function dureeClan(s) {
  if (s == null) return 'Durée inconnue';
  if (s < 60) return 'Moins d’une minute';
  return [Math.floor(s/86400) + ' j', Math.floor(s/3600)%24 + ' h', Math.floor(s/60)%60 + ' min']
    .filter(t => !t.startsWith('0 ')).join(' ');
}

ACTIONS['parcours-clan'] = async el => {
  const { data, error } = await SB.rpc('mon_parcours');
  if (!el.isConnected) return;
  if (error || !data) return toast('Parcours indisponible.',true);
  let h = '<div class="clan-detail clan-recrutement"><p class="mute small">Privé · Seuls tes anciens clans, tes dates et ton dernier rôle peuvent être partagés avec ton accord lors d’une candidature.</p>';
  if (!data.length) h += note('Aucune affiliation enregistrée.');
  const vus = new Set();
  for (const p of data) {
    if (vus.has(p.clan)) continue;
    vus.add(p.clan);
    const periodes = data.filter(x => x.clan === p.clan);
    h += '<h3>' + esc(p.clan) + (p.fondateur ? ' · Fondateur' : '') + '</h3>'
      + (!p.fin ? '<p>Ancienneté actuelle · <b>' + dureeClan(p.secondes) + '</b></p>' : '')
      + '<p>Ancienneté cumulée · <b>' + dureeClan(p.cumul) + '</b></p>'
      + '<details' + (!p.fin ? ' open' : '') + '><summary>Périodes · ' + periodes.length + '</summary>'
      + periodes.map(x => '<div class="clan-joueur">' + x.roles.map(r => ROLES_CLAN[r]).join(' → ')
        + '<p class="small mute">' + (x.depuis ? dateLoc(x.depuis) : 'Entrée inconnue') + ' → '
        + (x.fin ? dateLoc(x.fin) : 'Aujourd’hui') + '</p>' + dureeClan(x.secondes) + '</div>').join('') + '</details>';
  }
  modal('Mon parcours',h + '</div>',[{ label:'Fermer' }]);
};

ACTIONS['sortie-clan'] = el => {
  const { action, clan, id, nom } = el.dataset;
  const depart = action === 'depart', ban = action === 'bannissement', lever = action === 'lever';
  const effet = {
    depart:'Ton départ est immédiat et définitif. Pour revenir, tu devras demander à rejoindre le clan. Attends '
      + PARAM.clan_delai_depart_h + ' h avant de postuler ailleurs. Tes résultats restent acquis. En compétition officielle, tu ne peux plus représenter de clan dans la même épreuve.',
    exclusion:'Le joueur quitte le clan immédiatement. Il peut postuler ici dans ' + PARAM.clan_delai_exclusion_h
      + ' h ou accepter une nouvelle invitation du chef dès maintenant. Il reste libre de rejoindre un autre clan.',
    bannissement:'Le joueur quitte le clan immédiatement. Il ne pourra revenir qu’après expiration ou levée, sur nouvelle demande ou invitation.',
    lever:'Le joueur pourra de nouveau postuler. Il ne rejoindra pas automatiquement le clan.'
  };
  let h = '<div class="clan-detail"><b>' + esc(nom) + '</b><p>' + effet[action] + '</p>';
  if (depart && el.dataset.chef) h += '<p>Chef du clan : Katana nomme le successeur proposé. Si tu es le dernier affilié, le clan est archivé.</p>';
  if (ban) h += DUREE_BAN;
  if (!lever) h += '<label for="cs-motif" class="lab">Motif obligatoire · Direction du clan uniquement</label>'
    + (depart ? '<select id="cs-motif"><option value="">Choisir un motif</option>' + MOTIFS_CLAN.map(m => '<option>' + m + '</option>').join('')
      + '</select><div hidden id="cs-perso"><label class="lab" for="cs-note">Commentaire facultatif</label><textarea id="cs-note" maxlength="500"></textarea></div>'
      : '<textarea id="cs-motif" maxlength="500"></textarea>');
  modal(SORTIES_CLAN[action], h + '<div id="cs-err" role="alert" class="err"></div></div>', [
    { label:'Annuler',cls:'ghost' }, { cls:lever ? '' : 'danger',label:depart ? 'Confirmer mon départ' : SORTIES_CLAN[action],onClick:async () => {
      const err = $('#cs-err'), p = { p_clan:Number(clan),p_id:Number(id),p_action:action };
      if (!lever && !(p.p_motif = v('cs-motif'))) { err.textContent = 'Indique un motif.'; return; }
      if (ban && !v('cs-jours')) { err.textContent = 'Choisis une durée.'; return; }
      if (ban) p.p_jours = Number(v('cs-jours'));
      if (depart && p.p_motif === 'Raison personnelle') p.p_commentaire = v('cs-note') || null;
      const { error } = await SB.rpc('sortie_clan',p);
      if (error) { err.textContent = erreurRpc(error); return; }
      if (clansAdmin()) majCompteursAdmin();
      else if (UI.compteSous === 'clans') chargerMonDossier();
      toast(depart ? 'Tu as quitté le clan.' : 'Décision enregistrée.');
      return err.isConnected;
    } }
  ]);
  if (depart) $('#cs-motif').onchange = () => { $('#cs-perso').hidden = v('cs-motif') !== 'Raison personnelle'; };
};

function historiqueClan(e,id) {
  let h = '';
  if (e.bans?.length) h += '<details><summary>Bannissements en cours · ' + e.bans.length + '</summary>'
    + e.bans.map(b => '<div class="clan-joueur"><b>' + esc(b.nom) + '</b><p>'
      + (b.echeance ? 'Fin · ' + dateLoc(b.echeance) : 'Jusqu’à la levée') + '</p>'
      + (b.par_admin ? '<p class="small mute">Décision de l’administration' + (b.levable ? '' : ' · Elle seule peut la lever') + '</p>' : '')
      + (b.levable ? boutonSortie(id,b.id,b.nom,'lever') : '') + '</div>').join('') + '</details>';
  if (e.sorties?.length) h += '<details><summary>Historique des sorties · ' + e.sorties.length + '</summary>'
    + e.sorties.map(s => '<div class="clan-joueur"><b>' + esc(s.nom) + '</b> · '
      + ({ depart:'Départ',exclusion:'Exclusion',bannissement:'Bannissement',ancien:'Ancienne affiliation' }[s.type])
      + '<p class="mute small">' + dateLoc(s.fin) + (s.leve_le ? ' · Levé le ' + dateLoc(s.leve_le)
        : s.echeance ? ' · Fin le ' + dateLoc(s.echeance) : '') + '</p>'
      + esc(s.motif || '') + (s.commentaire ? '<p>' + esc(s.commentaire) + '</p>' : '') + '</div>').join('') + '</details>';
  return h;
}

ACTIONS['effectif-clan'] = async el => {
  const id = Number(el.dataset.clan);
  const { data: e, error } = await SB.rpc('effectif_clan', { p_clan: id });
  if (!el.isConnected) return;
  if (!e || error) { toast('Effectif indisponible.'); return; }
  const bouton = (action, j, d) => '<button class="btn sm ghost" data-act="direction-clan" data-action="' + action
    + '" data-joueur="' + (j?.id || '') + '" data-demande="' + (d?.id || '') + '">'
    + DECISIONS_CLAN[action] + '</button>';
  const vice = e.joueurs.filter(j => j.role === 'vice_chef').length;
  let h = '<div class="clan-detail clan-fiche">';
  if (ADMIN) h += '<h3>Administration</h3>' + bouton(e.absence ? 'retour' : 'absence');
  if (e.relai !== 'chef') h += note('Intérim assuré par ' + (e.relai === 'admin' ? 'Katana.' : 'les vice-chefs.'));
  h += historiqueClan(e,id);
  if (e.pouvoir) h += '<p class="small mute">Une exclusion permet son retour. Un bannissement le bloque jusqu’à son échéance ou sa levée.</p>';
  for (const d of e.demandes) {
    const j = e.joueurs.find(x => x.id === d.cible);
    const ban = d.sujet === 'bannissement';
    h += '<section class="clan-joueur"><h3>' + (ban ? 'Bannissement demandé' : 'Succession proposée') + '</h3><p>'
      + esc(j?.nom || 'Affilié') + ' · Demande de ' + esc(d.demandeur) + '</p>'
      + (d.motif ? '<p>' + esc(d.motif) + '</p>' : '');
    if (ban && (ADMIN || d.cible === e.moi)) h += d.reponse
      ? '<p>Réponse · ' + DECISIONS_CLAN[d.reponse] + '</p><p>' + esc(d.argument || '') + '</p>'
        + (ADMIN ? '' : '<p>Ta réponse est transmise. La décision de Katana est encore attendue. Tu gardes ton rôle jusque-là.</p>')
      : '<p>Sans réponse pour le moment. Seule la décision de Katana prend effet.</p>';
    h += '<div class="row-btns">';
    if (ban && d.cible === e.moi && !d.reponse) h += ['depart','contester','defense'].map(a => bouton(a,j,d)).join('');
    if (ADMIN) h += (ban || d.eligible !== false ? bouton('valider',j,d) : 'Successeur indisponible. ') + bouton('refuser',j,d);
    h += '</div></section>';
  }
  h += '<h3>Recrues</h3><p>' + (e.essai ? 'Essai · ' + esc(e.essai) : 'Rôle désactivé') + '</p>';
  if (e.pouvoir) h += '<div class="row-btns">' + bouton('essai') + (e.essai ? bouton('fin_essai') : '') + '</div>';
  for (const [role, titre] of Object.entries(ROLES_CLAN)) {
    const liste = e.joueurs.filter(j => j.role === role);
    if (!liste.length) continue;
    h += '<h3>' + titre + ' · ' + liste.length + '</h3>';
    for (const j of liste) {
      h += '<div class="clan-joueur"><b>' + esc(j.nom) + '</b> · DFMM-' + esc(j.matricule)
        + (j.fondateur ? ' · Fondateur' : '') + '<div class="row-btns">';
      if (ADMIN && !j.fondateur) h += bouton('fondateur',j);
      if (e.pouvoir && role !== 'chef') {
        if (j.eligible !== false && !e.demandes.some(d => d.sujet === 'succession' && d.eligible !== false)) h += bouton('succession',j);
        if (j.id !== e.moi && !e.demandes.some(d => d.cible === j.id && d.sujet === 'bannissement')) {
          h += bouton('role',j) + boutonSortie(id,j.periode,j.nom,'exclusion');
          if (role !== 'vice_chef') h += boutonSortie(id,j.periode,j.nom,'bannissement');
          if (role === 'vice_chef') h += bouton('bannissement',j);
        }
      }
      h += '</div></div>';
    }
  }
  modal(el.dataset.nom + ' · Effectif', h + '</div>', [{ label: 'Fermer' }]);
  $('#modal-b .clan-detail').contexteClan = { el, id, e, vice };
};

ACTIONS['direction-clan'] = b => {
  const { el, id, e, vice } = b.closest('.clan-detail').contexteClan;
  const action = b.dataset.action;
  const j = e.joueurs.find(x => x.id === Number(b.dataset.joueur));
  const d = e.demandes.find(x => x.id === Number(b.dataset.demande));
  const titre = action === 'valider' ? (d.sujet === 'succession' ? 'Nommer chef' : 'Confirmer le bannissement') : DECISIONS_CLAN[action];
  let corps = '<p>' + esc(el.dataset.nom) + (j ? ' · ' + esc(j.nom) + ' · DFMM-' + esc(j.matricule) : '') + '</p>';
  const validerBan = action === 'valider' && d.sujet === 'bannissement';
  if (validerBan) corps += '<p>Départ immédiat. Retour interdit avant expiration ou levée.</p>' + DUREE_BAN;
  if (action === 'role') corps += '<label class="lab" for="cl-role">Nouveau rôle</label><select id="cl-role">'
    + Object.entries(ROLES_CLAN).filter(([r]) => r !== 'chef' && r !== j.role && (r !== 'vice_chef' || vice < 2) && (r !== 'recrue' || e.essai))
      .map(([r,t]) => '<option value="' + r + '">' + t + '</option>').join('') + '</select>';
  if (action === 'fin_essai') corps += '<p>Toutes les recrues deviendront de simples affiliés.</p>';
  if (action === 'fondateur') corps += '<p>Ce titre définitif ne donne aucun pouvoir.</p>';
  if (action === 'depart') corps += '<p>Ton départ n’est pas immédiat. Tu restes vice-chef tant que Katana n’a pas décidé.</p>';
  const champ = { essai: 'Durée et modalités de l’essai', bannissement: 'Motif et preuves éventuelles, visibles par le vice-chef et Katana',
    defense: 'Ta défense pour Katana', contester: 'Commentaire pour Katana (facultatif)' }[action];
  if (champ) corps += '<label class="lab" for="cl-texte">' + champ + '</label><textarea id="cl-texte" maxlength="'
    + (action === 'essai' ? 120 : 500) + '">' + esc(action === 'essai' ? e.essai || '' : '') + '</textarea>';
  modal(titre, '<div class="clan-detail">' + corps + '<div class="err" role="alert" id="cl-err"></div></div>', [
    { label: 'Retour', cls: 'ghost', onClick: () => ACTIONS['effectif-clan'](el) },
    { label: titre, cls:validerBan ? 'danger' : '', onClick: async () => {
      const err = $('#cl-err');
      if (validerBan && !v('cs-jours')) { err.textContent = 'Choisis une durée.'; return; }
      const { error } = await SB.rpc('direction_clan', { p_clan: id, p_action: action === 'role' ? v('cl-role') : action,
        p_joueur: j?.id || null, p_demande: d?.id || null, p_texte: validerBan ? v('cs-jours') : champ ? v('cl-texte') : null });
      if (error) { err.textContent = erreurRpc(error); return; }
      if (!clansAdmin()) chargerMonDossier();
      if (ADMIN) majCompteursAdmin();
      if (err.isConnected) { toast(['depart','contester','defense'].includes(action) ? 'Réponse transmise. La décision de Katana est encore attendue.' : 'Modification enregistrée.'); return true; }
    } }
  ]);
};

ACTIONS.clan = el => {
  const { action, clan, nom } = el.dataset;
  if (!ADMIN || !['creer','nommer'].includes(action)) return;
  let h = '<p style="overflow-wrap:anywhere"><b>' + esc(nom) + '</b></p>';
  if (action === 'creer') h += '<label class="lab" for="clan-nom">Nom du clan</label><input type="text" id="clan-nom" maxlength="60" required>';
  h += champJoueur('clan-chef', 'Chef du clan') + '<p class="mute small">Le nouveau chef devient membre dès la nomination. L’ancien chef reste membre.</p>';
  modal(CLAN_ACTIONS[action], h + '<div id="clan-erreur" role="alert" class="err"></div>', [
    { label: 'Retour', cls: 'ghost' }, { label: CLAN_ACTIONS[action], onClick: async () => {
      const err = $('#clan-erreur'), p = { p_action: action };
      if (clan) p.p_clan = Number(clan);
      p.p_matricule = Number(RECH.matricule(v('clan-chef')));
      if (!p.p_matricule) { err.textContent = 'Choisis un chef dans la liste ou saisis son matricule.'; return; }
      if (!clan && !(p.p_nom = $('#clan-nom').value.trim())) { err.textContent = 'Indique le nom du clan.'; return; }
      const { error } = await SB.rpc('gerer_clan', p);
      if (error) { err.textContent = erreurRpc(error); return; }
      toast('Modification enregistrée.');
      if (clansAdmin()) majCompteursAdmin();
      return err.isConnected;
    } }
  ]);
  proposerJoueurs('clan-chef', joueursPublies());
};

function htmlMesNotifs() {
  const nonLues = DOS.notif.filter(n => !n.lu).length;
  return DOS.notif.length ? '<ul class="taches">' + DOS.notif.map(n => '<li class="' + (n.lu ? '' : 'notif-nouv') + '"><span>' + esc(texteSysteme(n.texte)) + (ADMIN && ALERTE_CLAN_ADMIN.test(n.texte) ? ' <a class="btn sm" href="#admin-clans' + (/^Création/.test(n.texte) ? '-creations' : /^Défi à/.test(n.texte) ? '-defis' : '') + '">Clans</a>' : (ADMIN || PARAM.clans_actifs === true) && n.texte.startsWith('Fondation à confirmer · ') ? ' <a class="btn sm" href="#compte-clans">Répondre</a>' : (ADMIN || PARAM.clans_actifs === true) && /^(Invitation (expirée|à rejoindre) · |Demande refusée par |Tu es membre de |Fin de ton affiliation · )| · (Demande de bannissement|Bannissement confirmé|Bannissement refusé)| demande à rejoindre .*Mon compte → Clans|Mon compte → Clans\.$/.test(n.texte) ? ' <a class="btn sm" href="#compte-clans">Clans</a>' : '') + '</span><span class="dim small nowrap">' + dateLoc(n.cree_le) + '</span></li>').join('') + '</ul>' + (nonLues ? '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="notif-lues">Tout marquer comme lu</button></div>' : '') : '<p class="mute">Aucune notification.</p>';
}
// Toujours filtré sur la fiche de la personne connectée : l'administrateur, lui, a le droit de lire
// les fiches, demandes et notifications de tous les membres.
async function lireDossier() {
  const a = SESSION_HORS ? SANS_REPONSE : await avecDelai(SB.from('membres').select('id, matricule, nom_gamer, alias, alias_ticket_le, statut, decision, dernier_changement_compte, donnees_effacees, photo_profil, hors_concours, uid_public, membres_prives(code_messenger), comptes_jeu(id, uid, pseudo, statut, pseudos_historique(pseudo, debut, fin))').eq('user_id', SESSION.user.id).maybeSingle(), persoLire('dossier'));
  const m = a.data, k = persoLire('dossier');
  if (a.error || !m) return { a };
  const [b, c] = await Promise.all([
    ADMIN ? Promise.resolve({ data: [] }) : avecDelai(SB.from('demandes').select('id, type, statut, motif_decision, cree_le, decide_le, details').eq('membre_id', m.id).order('cree_le', { ascending: false }).limit(20), k),
    avecDelai(SB.from('notifications').select('id, texte, lu, cree_le').eq('membre_id', m.id).order('cree_le', { ascending: false }).limit(20), k)
  ]);
  if (k && (panneInternet(b.error) || panneInternet(c.error))) return { a: SANS_REPONSE };   // Internet perdu en route : la copie entière
  return { a, nouveau: { m, dem: b.data || [], notif: c.data || [] }, partiel: !!(b.error || c.error) };
}
async function chargerMonDossier(fond) {
  const z = $('#mon-dossier'); if (!z || !SB || !SESSION) return;
  const { a, nouveau, partiel } = await lireDossier();
  if (!z.isConnected) return;
  if (a.error) {
    const c = persoLire('dossier');
    if (!c) { z.innerHTML = note('Lecture impossible : ' + esc(texteSysteme(a.error.message)), 'r'); return; }
    horsConnexion('dossier', c.t);
    if (!(z.dataset.peint && JSON.stringify(c.v) === JSON.stringify(DOS))) { DOS = c.v; peindreDossier(z); }
    return;
  }
  const m = a.data;
  if (!m) { DOS = null; z.innerHTML = '<div class="panel"><h3>Tu es connecté</h3><p>' + esc(SESSION.user.email) + (ADMIN ? ' · administrateur' : '') + '</p>' + (ADMIN ? '' : '<p class="mute">Aucune inscription n’est liée à ce compte.</p>') + '<div class="row-btns">' + (ADMIN ? '<a class="btn" href="#admin">Administration</a>' : '') + '</div></div>' + (z.dataset.sous ? '' : BLOC_MAJ_APPLI()) + BOUTON_SORTIE; return; }
  if (!partiel) { persoGarder('dossier', nouveau); connexionRetrouvee('dossier'); }
  // Copie déjà affichée et identique : rien à redessiner ; saisie en cours : on ne l'efface pas.
  if (fond && z.dataset.peint && (JSON.stringify(nouveau) === JSON.stringify(DOS) || saisieDans(z))) { DOS = nouveau; return; }
  DOS = nouveau;
  peindreDossier(z);
}
function peindreDossier(z) {
  const m = DOS.m;
  z.dataset.peint = '1';
  const sous = z.dataset.sous || '';
  if (sous === 'clans') { afficherClans(z, m); return; }
  if (sous === 'infos') { z.innerHTML = htmlMesInfos(m); return; }
  if (sous === 'comptes') { z.innerHTML = htmlMesComptes(m); return; }
  if (sous === 'demandes') { z.innerHTML = htmlMesDemandes(); return; }
  if (sous === 'matchs-libres') { z.innerHTML = '<div id="mes-matchs-libres"><p class="mute attente" role="status"><span>Chargement…</span></p></div>'; afficherMesMatchsLibres(); return; }
  if (sous === 'notifs' || sous === 'notifs-reglages') {
    const reglages = sous === 'notifs-reglages';
    z.innerHTML = '<nav class="notif-onglets" aria-label="Notifications">'
      + '<a href="#compte-notifs"' + (reglages ? '' : ' aria-current="page"') + '>Reçues</a>'
      + '<a class="notif-reglages" href="#compte-notifs-reglages"' + (reglages ? ' aria-current="page"' : '') + '>'
      + '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>Réglage notifications</a></nav>'
      + (reglages ? '<div id="cm-rappels" class="panel"><p class="mute" role="status">Chargement…</p></div>' : htmlMesNotifs());
    if (reglages) majRappels();
    return;
  }
  if (sous === 'messages') { z.innerHTML = ADMIN ? note('Compte administrateur : pas de messagerie avec toi-même.') : '<div id="mes-messages" class="panel"></div>'; afficherMesMessages(); return; }
  if (sous === 'dispos') { z.innerHTML = ''; z.hidden = true; return; }
  z.innerHTML = htmlMonDossier(m);
  afficherClansProfils(z); afficherMonClan(m);
  afficherMesSanctions(); afficherMesConvocations(); majCarteCompte(); afficherCodeEmail();
}
// Pastilles de la page Mon compte : messages de Katana non lus, état des disponibilités, suspension en cours.
async function majCarteCompte() {
  const e = $('#cm-dispo-etat');
  if (e) { const d = await lireMesDispos(false); if (!d || d.etat === 'non_membre' || d.etat === 'non_actif') { const c = $('#cm-dispo'); if (c) c.hidden = true; } else { const s2 = $('#cm-susp'); if (s2 && d.etat === 'suspendu') s2.hidden = false; e.innerHTML = d.etat === 'suspendu' ? badge('INDISPONIBLE', 'o') : d.etat === 'vide' ? badge('À REMPLIR', 'r') : dispoAnciens(d.ligne) ? badge('À REFAIRE', 'r') : badge('À JOUR', 'g'); } }
  const ml = $('#cm-ml-n');
  if (ml && SB) SB.rpc('liste_matchs_libres', {}).then(({ data }) => {   // capture attendue : à voir sans ouvrir la page (délai court)
    const l = data || [], capture = l.some(x => x.peut_envoyer && !(x.mes_captures || []).length), n = l.filter(x => (x.moi_organisateur || x.moi_haavk || x.moi_gti) && new Date(x.debut) > new Date() && ['annonce', 'retenu'].includes(x.statut)).length;
    ml.innerHTML = capture ? badge('CAPTURE À ENVOYER', 'r') : n ? '<span class="small">' + n + ' à venir</span>' : '';
  });
  const mn = $('#cm-msg-n');
  if (mn && SB && !ADMIN) { const r = await SB.from('messages').select('id', { count: 'exact', head: true }).eq('de_katana', true).is('lu_le', null); const n = (r && r.count) || 0; mn.outerHTML = n ? '<span class="cpt">' + n + '</span>' : ''; }
}
function erreurRpc(error) { return error ? texteSysteme(String(error.message || error).replace(/^.*?: /, '')) : ''; }
// Refus d'une règle du stockage (migration 0038) : message clair au lieu du message technique.
function erreurStockage(error, dossier) {
  const m = String((error && error.message) || error || '');
  if (!/row-level security|violates|policy|unauthorized|403/i.test(m)) return m;
  const R = (typeof PARAM === 'object' && PARAM) || {};
  return dossier === 'profils'
    ? 'envoi refusé. Cette démarche est réservée aux membres actifs, et le nombre de captures est limité (' + (R.profils_depots_max_jour || 3) + ' par jour, ' + (R.profils_fichiers_max || 10) + ' en tout). Réessayez demain ou écrivez à l’administration.'
    : 'envoi refusé. La période d’envoi est peut-être fermée, ou vous avez atteint la limite de ' + (R.captures_fichiers_max || 4) + ' fichiers pour ce match : annulez une capture avant d’en envoyer une autre, ou écrivez à l’administration.';
}
function moiCompte2() {
  const R = reglesSite();
  modal('Ajouter un 2e compte', '<div data-brouillon="compte2"><p class="mute small">' + (R ? R.comptes_max : 2) + ' comptes au maximum par matricule, un seul actif à la fois. L’administration examine la demande.</p><label class="lab" for="d-pseudo">Pseudo exact du nouveau compte</label><input id="d-pseudo" type="text"><label class="lab" for="d-uid">UID du nouveau compte</label><input id="d-uid" type="text" inputmode="numeric"><label class="lab" for="d-capture">Capture du profil du nouveau compte (pseudo et UID visibles)</label><input id="d-capture" type="file" accept="image/*"><label class="lab" for="d-motif">Motif</label><textarea id="d-motif" rows="2"></textarea><label class="coche"><input type="checkbox" id="d-activer"><span>Je veux jouer avec ce compte dès son approbation. Le délai de ' + (R ? R.delai_changement_compte_jours : 7) + ' jours avant le changement suivant commence alors.</span></label><div id="d-err" class="err" role="alert"></div></div>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Envoyer la demande', onClick: async () => {
      const err = $('#d-err'), f = $('#d-capture').files[0], pseudo = $('#d-pseudo').value.trim(), uid = L.normUid(v('d-uid')), motif = v('d-motif');
      err.textContent = '';
      if (!pseudo || !uid || !motif || !f) { err.textContent = 'Pseudo, UID, capture et motif sont obligatoires.'; return false; }
      const img = await reduireImage(f, 1600, 0.85);
      const chemin = SESSION.user.id + '/compte2-' + Date.now() + '.jpg';
      const up = await SB.storage.from('profils').upload(chemin, img, { contentType: 'image/jpeg' });
      if (up.error) { err.textContent = 'Envoi de la capture impossible : ' + erreurStockage(up.error, 'profils'); return false; }
      const { error } = await SB.rpc('demander_compte2', { p_pseudo: pseudo, p_uid: uid, p_motif: motif, p_capture: chemin, p_activer: coche('d-activer') });
      // Demande refusée par la base : la capture déjà envoyée ne sert à rien, elle est supprimée (migration 0038).
      if (error) { await SB.storage.from('profils').remove([chemin]); err.textContent = erreurRpc(error); return false; }
      oublierBrouillon('compte2'); toast('Demande envoyée à l’administration.'); chargerMonDossier(); return true;
    } }]);
}
function moiActif() {
  const pause = ((DOS && DOS.m.comptes_jeu) || []).filter(x => x.statut === 'en_pause');
  modal('Changer de compte actif', '<div data-brouillon="compte-actif"><p class="mute small">Seul le compte actif est comptabilisé. L’administration approuve le changement.</p><label class="lab" for="d-cpt">Compte à activer</label><select id="d-cpt">' + pause.map(x => '<option value="' + x.id + '">' + esc(x.pseudo) + ' · UID ' + esc(x.uid) + '</option>').join('') + '</select><label class="lab" for="d-motif">Motif court</label><input id="d-motif" type="text"><div id="d-err" class="err" role="alert"></div></div>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Envoyer la demande', onClick: async () => {
      const err = $('#d-err'), motif = v('d-motif'); err.textContent = '';
      if (!motif) { err.textContent = 'Le motif est obligatoire.'; return false; }
      const { error } = await SB.rpc('demander_compte_actif', { p_compte: Number(v('d-cpt')), p_motif: motif });
      if (error) { err.textContent = erreurRpc(error); return false; }
      oublierBrouillon('compte-actif'); toast('Demande envoyée à l’administration.'); chargerMonDossier(); return true;
    } }]);
}
// Avec le ticket : changement immédiat, une seule fois. Sans ticket : demande à l'administration.
function moiAlias() {
  const m = (DOS && DOS.m) || {}, ticket = !m.alias_ticket_le;
  modal(ticket ? 'Changer mon alias' : 'Demander un autre alias',
    '<p>' + (ticket ? 'Tu as <b>1 ticket</b> : tu peux changer ton alias toi-même, <b>une seule fois</b>.' : 'Ton ticket est déjà utilisé. L’administration doit accepter ce changement.') + '</p>'
    + '<p class="small">Alias actuel : <b>' + esc(m.alias || '—') + '</b></p><label class="lab" for="d-alias">Nouvel alias</label><input id="d-alias" type="text" maxlength="100" autocomplete="off"><p class="mute small">' + AIDE_ALIAS + '</p>'
    + '<h3>Ce qui se passe après</h3><ul class="small"><li>' + (ticket ? 'Ton nouvel alias est visible tout de suite, et ton ticket est utilisé. Il ne revient pas, même pour une faute de frappe.' : 'Ton alias ne change pas tant que l’administration n’a pas accepté.') + '</li>'
    + (ticket ? '<li>Pour changer encore, tu devras faire une demande. L’administration peut la refuser.</li>' : '')
    + '<li>Les autres joueurs peuvent ne plus te reconnaître au début : préviens-les.</li><li>Ton ancien alias devient libre : un autre joueur peut le prendre. L’administration garde la trace que c’était le tien.</li><li>Ton pseudo, ton matricule et tes statistiques ne changent pas.</li></ul>'
    + '<h3>Pourquoi ces règles ?</h3><ul class="small">' + POURQUOI_ALIAS + '</ul>'
    + (ticket ? '<label class="coche"><input type="checkbox" id="d-ok"><span>J’ai bien vérifié mon nouvel alias. Je sais que mon ticket sera utilisé.</span></label>' : '') + '<div id="d-err" class="err" role="alert"></div>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: ticket ? 'Utiliser mon ticket' : 'Envoyer la demande', onClick: async () => {
      const err = $('#d-err'), a = v('d-alias'); err.textContent = '';
      if (!a) { err.textContent = 'Écris ton nouvel alias.'; return false; }
      if (ticket && !coche('d-ok')) { err.textContent = 'Coche la case pour confirmer.'; err.scrollIntoView({ block: 'nearest' }); return false; }
      const { error } = await SB.rpc(ticket ? 'utiliser_ticket_alias' : 'demander_alias', { p_alias: a });
      if (error) { err.textContent = erreurRpc(error); err.scrollIntoView({ block: 'nearest' }); return false; }
      toast(ticket ? 'Ton alias est changé.' : 'Demande envoyée à l’administration.'); chargerMonDossier(); return true;
    } }]);
}
function moiRetrait() {
  modal('Demander mon retrait', note('Si vous confirmez : votre période active se ferme, vos comptes de jeu deviennent inactifs et vos autres demandes sont annulées. Vous n’apparaissez plus dans les classements ni pour les lots. Votre matricule, vos statistiques et votre pseudo sont conservés, et vous pouvez demander votre réintégration à l’administration à tout moment.', 'a') + '<label class="lab" for="d-motif">Motif (facultatif)</label><textarea id="d-motif" rows="2"></textarea><label class="coche"><input type="checkbox" id="d-ok"><span>J’ai compris les conséquences de mon retrait.</span></label><div id="d-err" class="err" role="alert"></div>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Confirmer mon retrait', cls: 'danger', onClick: async () => {
      const err = $('#d-err'); err.textContent = '';
      if (!coche('d-ok')) { err.textContent = 'Cochez la case pour confirmer.'; return false; }
      const { data: rr, error } = await SB.rpc('demander_retrait', { p_motif: v('d-motif') || null });
      if (error) { err.textContent = erreurRpc(error); return false; }
      toast(rr === 'en_attente' ? 'Votre demande de retrait est transmise à l’administration, qui décidera.' : 'Votre retrait est enregistré.'); chargerMonDossier(); majPastilleCompte(); return true;
    } }]);
}
async function notifLues() {
  if (!DOS || !DOS.m) return;
  // Seulement les notifications de la personne connectée (l'administrateur peut modifier celles de tous).
  const { error } = await SB.from('notifications').update({ lu: true }).eq('membre_id', DOS.m.id).eq('lu', false);
  if (error) { toast('Impossible : ' + error.message, true); return; }
  chargerMonDossier(); majPastilleCompte();
}

/* ----- Administration : demandes des membres ----- */
TAB.demandes = { shell: () => '<div id="dem-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div>', body: () => '', charger: chargerDemandes };
let DEMS = [];
async function chargerDemandes() {
  const z = $('#dem-liste'); if (!z) return;
  const [a, b] = await Promise.all([
    SB.from('demandes').select('*, membres(matricule, nom_gamer, alias, dernier_changement_compte, comptes_jeu(id, uid, pseudo, statut), alias_anciens(alias, fin), membres_prives(nom_reel))').in('statut', ['en_attente', 'precisions']).order('cree_le'),
    SB.from('demandes').select('id, type, statut, motif_decision, decide_le, membres(matricule, nom_gamer)').in('statut', ['acceptee', 'refusee', 'annulee']).order('decide_le', { ascending: false }).limit(20)
  ]);
  if (!$('#dem-liste')) return;
  if (a.error || b.error) { z.innerHTML = note('Lecture impossible : ' + esc((a.error || b.error).message), 'r'); return; }
  DEMS = a.data || [];
  const faites = b.data || [];
  z.innerHTML = (DEMS.length ? '<p class="dem-compte" role="status"><b>' + DEMS.length + '</b> demande' + (DEMS.length > 1 ? 's' : '') + ' en cours' + (DEMS.some(d => d.statut === 'precisions') ? ', dont ' + DEMS.filter(d => d.statut === 'precisions').length + ' en attente de précisions' : '') + ', de la plus ancienne à la plus récente.</p>' : note('Aucune demande en attente.'))
    + DEMS.map(carteDemande).join('')
    + (faites.length ? '<div class="panel dem-faites"><h3>Demandes traitées récemment</h3><div class="scroll"><table><thead><tr><th>Demande</th><th>Membre</th><th>État</th><th>Décidée le</th><th>Motif</th></tr></thead><tbody>' + faites.map(d => '<tr><td><b>' + esc(TYPES_DEM[d.type] || d.type) + '</b></td><td class="nowrap" data-l="Membre">' + matTxt(d.membres && d.membres.matricule) + '</td><td>' + badgeStatut(STATUTS_DEM[d.statut]) + '</td><td class="nowrap small" data-l="Décidée le">' + dateLoc(d.decide_le) + '</td><td class="small"' + (d.motif_decision ? ' data-l="Motif"' : '') + '>' + esc(d.motif_decision || '') + '</td></tr>').join('') + '</tbody></table></div></div>' : '');
  for (const d of DEMS) {
    if (!d.details || !d.details.capture) continue;
    const { data } = await SB.storage.from('profils').createSignedUrl(d.details.capture, 600);
    const img = $('#dcap-' + d.id);
    if (img && data && data.signedUrl) { img.src = data.signedUrl; img.parentElement.href = data.signedUrl; img.parentElement.hidden = false; }
  }
}
const anciensAlias = l => (l || []).slice().sort((a, b) => String(b.fin).localeCompare(String(a.fin))).map(a => esc(a.alias) + ' (jusqu’au ' + fDc(L.versLocal(a.fin)) + ')').join(', ') || '—';
// Avertit l'administration sans bloquer : un joueur connu sous son pseudo peut le garder comme alias.
function aliasAvertissements(alias, cpts, nomReel) {
  const n = t => L.normPseudo(t || ''), a = n(alias), r = [];
  if (a && cpts.some(c => c.statut !== 'remplace' && n(c.pseudo) === a)) r.push('Même nom que son pseudo de jeu actuel.');
  const mots = t => String(t || '').toLowerCase().split(/\s+/).filter(w => w.length > 2), reel = mots(nomReel);
  if (a && (n(nomReel) === a || mots(alias).filter(w => reel.includes(w)).length > 1)) r.push('Ressemble à son vrai nom complet.');
  return r;
}
function carteDemande(d) {
  const m = d.membres || {}, x = d.details || {}, id = d.id, cpts = m.comptes_jeu || [];
  const actif = cpts.find(c => c.statut === 'actif');
  let det = [];
  if (d.type === 'compte2') det = [['Pseudo du nouveau compte', esc(x.pseudo)], ['UID', esc(x.uid) + (L.uidValide(x.uid || '') ? '' : ' <span class="err">format inhabituel</span>')], ['Actif dès l’approbation', x.activer ? 'Oui' : 'Non'], ['Motif', esc(x.motif)], ['Comptes actuels', cpts.map(c => esc(c.pseudo) + ' (' + (STATUTS_CPT[c.statut] || c.statut) + ')').join(', ') || '—']];
  else if (d.type === 'compte_actif') det = [['Compte à activer', esc(x.pseudo) + ' · UID ' + esc(x.uid)], ['Compte actif actuel', actif ? esc(actif.pseudo) + ' · UID ' + esc(actif.uid) : '—'], ['Dernier changement', dateLoc(m.dernier_changement_compte)], ['Motif', esc(x.motif)]];
  else if (d.type === 'pseudo') det = [['Compte', 'UID ' + esc(x.uid)], ['Pseudo déclaré', esc(x.pseudo_declare)], ['Pseudo lu par volsever', x.pseudo_volsever ? esc(x.pseudo_volsever) + ' (déjà appliqué)' : '—'], ['Raison', esc(x.raison || '')], ['Pseudo actuel', esc((cpts.find(c => String(c.id) === String(x.compte_id)) || {}).pseudo || '—')]];
  else if (d.type === 'alias') {
    const av = aliasAvertissements(x.alias, cpts, (un(m.membres_prives) || {}).nom_reel);
    det = [['Alias actuel', esc(m.alias || '—')], ['Nouvel alias demandé', '<b>' + esc(x.alias || '—') + '</b>' + av.map(t => '<span class="err" style="display:block">' + t + '</span>').join('')], ['Pseudos de jeu', cpts.filter(c => c.statut !== 'remplace').map(c => esc(c.pseudo)).join(', ') || '—'], ['Anciens alias', anciensAlias(m.alias_anciens)]];
  }
  else if (d.type === 'effacement') return carteEffacement(d);
  else det = Object.keys(x).map(k => [k, esc(typeof x[k] === 'object' ? JSON.stringify(x[k]) : x[k])]);
  const nom = esc(m.nom_gamer || matTxt(m.matricule));
  return '<article class="card-l ins-dossier dem-dossier"><header class="t"><div><h2>' + esc(TYPES_DEM[d.type] || d.type) + '</h2><div class="small dim">' + matTxt(m.matricule) + ' ' + esc(m.nom_gamer || '') + ' · déposée le ' + dateLoc(d.cree_le) + '</div></div>' + badgeStatut(STATUTS_DEM[d.statut]) + '</header>'
    + (d.statut === 'precisions' ? note('Précisions demandées : ' + esc(d.motif_decision || ''), 'a') : '')
    + '<section><h3>Ce que demande le membre</h3><dl class="kv">' + det.map(([k, val]) => '<dt>' + k + '</dt><dd>' + val + '</dd>').join('') + '</dl>'
    + (x.capture ? '<div class="thumbs"><a hidden target="_blank" rel="noopener"><img id="dcap-' + id + '" alt="Capture du profil du nouveau compte" style="width:220px;height:auto;max-height:none"></a></div>' : '') + '</section>'
    + '<section class="ins-decision"><h3 id="ddec-' + id + '">Décision pour ' + nom + '</h3>'
    + (d.type === 'pseudo' ? '<label class="lab" for="dp-' + id + '">Pseudo vérifié (si vous acceptez)</label><input id="dp-' + id + '" type="text" value="' + esc(x.pseudo_volsever || x.pseudo_declare || '') + '">' : '')
    + '<div class="choix" role="radiogroup" aria-labelledby="ddec-' + id + '"><label><input type="radio" name="dd-' + id + '" value="accepter"> Accepter</label><label><input type="radio" name="dd-' + id + '" value="precisions"> Demander des précisions</label><label><input type="radio" name="dd-' + id + '" value="refuser"> Refuser</label></div>'
    + '<label class="lab" for="dm-' + id + '">Motif (obligatoire pour refuser ou demander des précisions)</label><textarea id="dm-' + id + '" rows="2"></textarea><div id="de-' + id + '" class="err" role="alert"></div>'
    + '<div class="row-btns"><button class="btn" type="button" data-act="dem-decider" data-id="' + id + '">Enregistrer la décision</button></div></section></article>';
}
async function deciderDemandeSB(b) {
  const id = b.dataset.id, dec = radio('dd-' + id), motif = v('dm-' + id), err = $('#de-' + id);
  err.textContent = '';
  if (!dec) { err.textContent = 'Choisissez une décision.'; return; }
  if (dec !== 'accepter' && !motif) { err.textContent = 'Le motif est obligatoire pour refuser ou demander des précisions.'; return; }
  b.disabled = true;
  const { error } = await SB.rpc('decider_demande', { p_demande: Number(id), p_decision: dec, p_motif: motif || null, p_pseudo_valide: $('#dp-' + id) ? v('dp-' + id) : null });
  b.disabled = false;
  if (error) { err.textContent = erreurRpc(error); return; }
  toast('Décision enregistrée. Le membre est notifié.');
  await chargerCompteursAdmin(); UI.tabRendu = ''; rendreAdmin();
}

/* ----- Administration : fiche d'un membre ----- */
async function ouvrirFiche(id) {
  const { data: m, error } = await SB.from('membres').select('*, membres_prives(*), comptes_jeu(id, uid, pseudo, statut, ajoute_le, pseudos_historique(pseudo, debut, fin)), periodes(debut, fin), demandes(type, statut, cree_le, motif_decision), alias_anciens(alias, fin)').eq('id', id).single();
  if (error) { toast('Lecture impossible : ' + error.message, true); return; }
  const p = un(m.membres_prives) || {}, cpts = m.comptes_jeu || [];
  let h = '<div class="fi-profil"><section><h3>Informations du membre</h3><dl class="kv"><dt>Statut</dt><dd>' + badgeStatut(STATUTS_MB[m.statut]) + '</dd><dt>Alias</dt><dd>' + esc(m.alias || '—') + '</dd><dt>Anciens alias</dt><dd class="small">' + anciensAlias(m.alias_anciens) + '</dd><dt>Nom réel</dt><dd>' + esc(p.nom_reel || '—') + '</dd><dt>E-mail</dt><dd>' + esc(p.email || '—') + (p.email && m.statut !== 'en_attente' ? '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="fiche-lien-mdp" data-email="' + esc(p.email) + '">Lien de nouveau mot de passe</button></div><div id="fi-lien-mdp" aria-live="polite"></div>' : '') + '</dd><dt>Facebook</dt><dd>' + lienFb(p.facebook) + '</dd><dt>Approuvé le</dt><dd>' + (m.date_approbation ? fDc(L.versLocal(m.date_approbation)) : '—') + '</dd><dt>Dernier changement de compte</dt><dd>' + dateLoc(m.dernier_changement_compte) + '</dd><dt>Périodes actives</dt><dd>' + ((m.periodes || []).sort((a, b) => String(a.debut).localeCompare(String(b.debut))).map(x => 'du ' + dateLoc(x.debut) + (x.fin ? ' au ' + dateLoc(x.fin) : ' à aujourd’hui')).join('<br>') || '—') + '</dd></dl>';
  h += '</section><section><h3>Comptes de jeu</h3>' + (cpts.map(x =>
    '<dl class="kv fi-compte"><dt>Pseudo</dt><dd><b>' + esc(x.pseudo) + '</b></dd>'
    + '<dt>UID</dt><dd>' + esc(x.uid) + '</dd><dt>Statut</dt><dd>' + esc(STATUTS_CPT[x.statut] || x.statut) + '</dd>'
    + '<dt>Anciens pseudos</dt><dd class="small">' + historiquePseudos(x) + '</dd></dl>'
    + (m.statut === 'actif' && x.statut !== 'remplace' ? '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="fiche-pseudo" data-id="' + x.id + '" data-membre="' + m.id + '">Vérifier le pseudo</button></div><div id="fi-ps-' + x.id + '" class="small" role="status"></div>' : '')
  ).join('') || '<p class="mute">Aucun compte de jeu.</p>') + '</section></div>';
  if (typeof m.hors_concours === 'boolean' && m.statut === 'actif') {
    h += '<section><h3>Hors concours</h3><p class="mute small">Un membre hors concours (par exemple l’administrateur) figure au classement à titre indicatif, avec « HC » à la place du rang. Il ne reçoit ni titre ni lot, et ses statistiques n’entrent pas dans le calcul du seuil BEST ni du Q1. Ses matchs comptent normalement pour les contrôles des matchs.</p>'
      + '<p>Statut actuel : <b>' + (m.hors_concours ? 'hors concours' : 'en concours') + '</b></p>'
      + '<label class="coche"><input type="checkbox" id="fi-hc"' + (m.hors_concours ? ' checked' : '') + '><span>Hors concours</span></label>'
      + '<label class="lab" for="fi-hc-motif">Motif (obligatoire)</label><textarea id="fi-hc-motif" rows="2"></textarea><div id="fi-hc-err" class="err" role="alert"></div>'
      + '<div class="row-btns"><button class="btn sm" type="button" data-act="fiche-hc" data-id="' + m.id + '" data-avant="' + (m.hors_concours ? '1' : '0') + '">Enregistrer le statut hors concours</button></div></section>';
  }
  const dem = (m.demandes || []).sort((a, b) => String(b.cree_le).localeCompare(String(a.cree_le))).slice(0, 15);
  if (dem.length) h += '<section><h3>Demandes</h3><ul class="taches">' + dem.map(d => '<li><span>' + esc(TYPES_DEM[d.type] || d.type) + (d.motif_decision ? '<br><span class="mute small">' + esc(d.motif_decision) + '</span>' : '') + '</span><span class="nowrap">' + badgeStatut(STATUTS_DEM[d.statut]) + ' <span class="dim small">' + dateLoc(d.cree_le) + '</span></span></li>').join('') + '</ul></section>';
  const boutons = [{ label: 'Fermer', cls: 'ghost' }];
  if (m.statut === 'retire') {
    h += '<section><h3>Réintégration</h3><p class="mute small">Même matricule et même historique ; une nouvelle période commence maintenant.</p><label class="lab" for="fi-cpt">Compte à réactiver</label><select id="fi-cpt">' + cpts.filter(x => x.statut !== 'remplace').map(x => '<option value="' + x.id + '">' + esc(x.pseudo) + ' · UID ' + esc(x.uid) + '</option>').join('') + '</select><label class="lab" for="fi-motif">Motif ou commentaire</label><textarea id="fi-motif" rows="2"></textarea><div id="fi-err" class="err" role="alert"></div></section>';
    boutons.push({ label: 'Réintégrer', onClick: async () => {
      const { error: e } = await SB.rpc('reintegrer_membre', { p_membre: m.id, p_compte: Number(v('fi-cpt')), p_motif: v('fi-motif') || null });
      if (e) { $('#fi-err').textContent = erreurRpc(e); return false; }
      toast('Membre réintégré. Il est notifié.'); UI.tabRendu = ''; rendreAdmin(); return true;
    } });
  }
  modal(matTxt(m.matricule) + ' · ' + m.nom_gamer, '<div class="fi-membre">' + h + '</div>', boutons, { large: true });
}
ACTIONS['moi-compte2'] = () => moiCompte2();
ACTIONS['moi-actif'] = () => moiActif();
ACTIONS['moi-retrait'] = () => moiRetrait();
ACTIONS['moi-alias'] = () => moiAlias();
ACTIONS['notif-lues'] = () => notifLues();
ACTIONS['dem-decider'] = b => deciderDemandeSB(b);
ACTIONS['fiche-ouvrir'] = b => ouvrirFiche(Number(b.dataset.id));
// Pseudo relu chez volsever à la demande (migration 0091) : la relecture quotidienne en tient compte.
ACTIONS['fiche-pseudo'] = async b => {
  const id = Number(b.dataset.id), z = $('#fi-ps-' + id);
  z.className = 'small'; z.textContent = '';
  b.disabled = true; b.textContent = 'Vérification…';
  const { data, error } = await SB.functions.invoke('pseudo-volsever', { body: { verifier_pseudo_manuel: id } });
  const r = data && data.pseudo_manuel;
  let txt, rate = true;
  if (error || !r) txt = await erreurFonction(data, error, 'Vérification impossible pour le moment.');
  else if (r.resultat === 'trouve' || r.resultat === 'introuvable') {
    rate = r.resultat === 'introuvable';
    txt = (rate ? 'UID introuvable chez volsever, pseudo inchangé.' : r.change ? 'Pseudo mis à jour : ' + r.avant + ' → ' + r.apres + '. Le joueur est averti.' : 'Pseudo vérifié, aucun changement.')
      + (r.attend_rotation ? ' Prochaine vérification automatique à la rotation suivante.' : '');
  } else txt = 'Pseudo non vérifié : ' + (RAISON_VS[r.resultat] || r.resultat) + '. Réessaie plus tard.';
  if (r && r.change && $('#mb2-liste')) chargerMembres();
  if (!b.isConnected) { toast(txt, rate); return; }   // fiche fermée pendant la vérification
  if (r && r.change) await ouvrirFiche(Number(b.dataset.membre));
  else { b.disabled = false; b.textContent = 'Vérifier le pseudo'; }
  const f = $('#fi-ps-' + id);
  if (f) { f.className = rate ? 'err' : 'small'; f.textContent = txt; }
};
ACTIONS['fiche-hc'] = async b => {
  const err = $('#fi-hc-err'), val = coche('fi-hc'), motif = v('fi-hc-motif');
  err.textContent = '';
  if ((b.dataset.avant === '1') === val) { err.textContent = 'Cochez ou décochez « Hors concours » pour changer le statut.'; return; }
  if (!motif) { err.textContent = 'Le motif est obligatoire.'; return; }
  b.disabled = true;
  const { error } = await SB.rpc('definir_hors_concours', { p_membre: Number(b.dataset.id), p_valeur: val, p_motif: motif });
  b.disabled = false;
  if (error) { err.textContent = erreurRpc(error); return; }
  toast(val ? 'Membre déclaré hors concours : au classement sans titre ni lot.' : 'Membre remis en concours.');
  if (typeof chargerMembres === 'function' && $('#mb2-liste')) chargerMembres();
  ouvrirFiche(Number(b.dataset.id));
};

/* ----- Lot 2C : pseudo avec volsever, effacement des données ----- */
function moiPseudo() {
  const cpts = ((DOS && DOS.m.comptes_jeu) || []).filter(x => x.statut !== 'remplace');
  modal('Déclarer un nouveau pseudo', '<div data-brouillon="pseudo"><p class="mute small">Le site lit votre pseudo officiel à partir de votre UID. Le pseudo trouvé sur votre profil remplace l’actuel ; s’il diffère de celui que vous tapez, l’administration vérifie.</p><label class="lab" for="d-cpt">Compte</label><select id="d-cpt">' + cpts.map(x => '<option value="' + x.id + '">' + esc(x.pseudo) + ' · UID ' + esc(x.uid) + '</option>').join('') + '</select><label class="lab" for="d-pseudo">Nouveau pseudo exact (avec le tag de clan)</label><input id="d-pseudo" type="text"><div id="d-err" class="err" role="alert"></div><div id="d-ok"></div></div>',
    [{ label: 'Fermer', cls: 'ghost' }, { label: 'Déclarer', onClick: async b => {
      const err = $('#d-err'), ok = $('#d-ok'), pseudo = $('#d-pseudo').value.trim();
      err.textContent = ''; ok.innerHTML = '';
      if (!pseudo) { err.textContent = 'Tapez votre nouveau pseudo.'; return false; }
      ok.innerHTML = '<p class="mute small">Vérification auprès de volsever… (quelques secondes)</p>';
      const { data, error } = await SB.functions.invoke('pseudo-volsever', { body: { compte_id: Number(v('d-cpt')), pseudo } });
      if (error || !data || !data.issue) { ok.innerHTML = ''; err.textContent = await erreurFonction(data, error, 'Déclaration impossible pour le moment. Réessayez plus tard.'); return false; }
      oublierBrouillon('pseudo');
      ok.innerHTML = note(esc(texteSysteme(data.message)) + (data.pseudo_retenu ? ' Pseudo retenu : <b>' + esc(data.pseudo_retenu) + '</b>.' : ''), data.issue === 'conforme' || data.issue === 'modifie' ? '' : 'a');
      b.hidden = true; chargerMonDossier(); majPastilleCompte();
      return false;
    } }]);
}
function moiEffacement() {
  modal('Demander l’effacement de mes données', note('Seront effacés : nom réel, date de naissance, genre, résidence, langues, e-mail, lien Facebook et captures de profil. Votre accès au site sera fermé.', 'r') + '<p class="mute small">Seront gardés : votre matricule, vos pseudos et votre UID, vos statistiques, et une empreinte codée de votre e-mail et de votre lien Facebook (pour éviter une double inscription). Vos apparitions passées dans les classements restent publiques avec votre pseudo.</p><label class="coche"><input type="checkbox" id="d-ok"><span>J’ai compris ce qui est effacé et ce qui est gardé. Je sais que c’est définitif.</span></label><div id="d-err" class="err" role="alert"></div>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Envoyer la demande', cls: 'danger', onClick: async () => {
      const err = $('#d-err'); err.textContent = '';
      if (!coche('d-ok')) { err.textContent = 'Cochez la case pour confirmer.'; return false; }
      const { error } = await SB.rpc('demander_effacement');
      if (error) { err.textContent = erreurRpc(error); return false; }
      toast('Demande envoyée à l’administration.'); chargerMonDossier(); return true;
    } }]);
}
function carteEffacement(d) {
  const m = d.membres || {}, id = d.id;
  return '<article class="card-l ins-dossier dem-dossier"><header class="t"><div><h2>Effacement des données</h2><div class="small dim">' + matTxt(m.matricule) + ' ' + esc(m.nom_gamer || '') + ' · déposée le ' + dateLoc(d.cree_le) + '</div></div>' + badgeStatut(STATUTS_DEM[d.statut]) + '</header>'
    + (d.statut === 'precisions' ? note('Précisions demandées : ' + esc(d.motif_decision || ''), 'a') : '')
    + '<section class="dem-effacer"><h3>Effacer définitivement</h3>' + note('Effacement définitif : nom réel, date de naissance, genre, résidence, langues, e-mail, lien Facebook, captures de profil ; le compte de connexion est supprimé (accès fermé). Gardés : empreintes, matricule, UID, pseudos, statistiques.', 'r')
    + '<label class="coche"><input type="checkbox" id="ef-' + id + '"><span>Je confirme l’effacement définitif des données de ce membre.</span></label><div class="row-btns"><button class="btn danger" type="button" data-act="dem-effacer" data-id="' + id + '">Effacer définitivement</button></div></section>'
    + '<section class="ins-decision"><h3 id="ddec-' + id + '">Ou bien : autre décision</h3><div class="choix" role="radiogroup" aria-labelledby="ddec-' + id + '"><label><input type="radio" name="dd-' + id + '" value="precisions"> Demander des précisions</label><label><input type="radio" name="dd-' + id + '" value="refuser"> Refuser</label></div>'
    + '<label class="lab" for="dm-' + id + '">Motif</label><textarea id="dm-' + id + '" rows="2"></textarea><div id="de-' + id + '" class="err" role="alert"></div>'
    + '<div class="row-btns"><button class="btn ghost" type="button" data-act="dem-decider" data-id="' + id + '">Enregistrer la décision</button></div></section></article>';
}
async function effacerDemande(b) {
  const id = b.dataset.id, err = $('#de-' + id);
  err.textContent = '';
  if (!coche('ef-' + id)) { err.textContent = 'Cochez la case de confirmation.'; return; }
  b.disabled = true;
  const { data, error } = await SB.functions.invoke('effacer-donnees', { body: { demande_id: Number(id) } });
  b.disabled = false;
  if (error || !data || !data.ok) { err.textContent = await erreurFonction(data, error, 'Effacement impossible. La fonction « effacer-donnees » est-elle installée ?'); return; }
  toast('Données effacées. Captures supprimées : ' + data.fichiers_supprimes + '. Accès fermé : ' + (data.compte_supprime ? 'oui' : 'non, à vérifier') + '.', !data.compte_supprime);
  await chargerCompteursAdmin(); UI.tabRendu = ''; rendreAdmin();
}
async function chargerVolsever() {
  const z = $('#vs-panneau'); if (!z || !SB) return;
  const [j, mn, der] = await Promise.all([
    SB.from('volsever_appels').select('id', { count: 'exact', head: true }).neq('resultat', 'quota').gte('cree_le', new Date(Date.now() - 86400000).toISOString()),
    SB.from('volsever_appels').select('id', { count: 'exact', head: true }).neq('resultat', 'quota').gte('cree_le', new Date(Date.now() - 60000).toISOString()),
    SB.from('volsever_appels').select('cree_le, resultat').order('cree_le', { ascending: false }).limit(5)
  ]);
  if (!$('#vs-panneau')) return;
  if (j.error) { z.innerHTML = '<h3>Appels à volsever</h3>' + note('Lecture impossible : ' + esc(j.error.message), 'r'); return; }
  const maxJ = Number(PARAM.volsever_max_jour), maxM = Number(PARAM.volsever_max_minute), pct = Number(PARAM.volsever_alerte_pct);
  const alerte = maxJ > 0 && (j.count || 0) >= maxJ * pct / 100;
  const nomR = { trouve: 'pseudo trouvé', introuvable: 'UID introuvable', erreur: 'erreur', delai: 'sans réponse', quota: 'limite atteinte (pas d’appel)' };
  z.innerHTML = '<h3>Appels à volsever</h3><p class="small mute">Vérification des UID et des pseudos</p>'
    + '<dl class="acces-quotas"><div><dt>Sur 24 h</dt><dd><b>' + (j.count || 0) + '</b> sur ' + maxJ + '</dd></div>'
    + '<div><dt>Sur 1 min</dt><dd><b>' + (mn.count || 0) + '</b> sur ' + maxM + '</dd></div></dl>'
    + (alerte ? note('Seuil de ' + pct + ' % atteint sur 24 h. Une fois la limite atteinte, les déclarations de pseudo passent en validation manuelle.', 'r') : '')
    + ((der.data || []).length ? '<h4>Derniers appels</h4><ul class="acces-appels">'
      + der.data.map(x => '<li><span class="mute">' + dateLoc(x.cree_le) + '</span><span>' + esc(nomR[x.resultat] || x.resultat) + '</span></li>').join('')
      + '</ul>' : '<p class="mute small">Aucun appel pour l’instant.</p>');
}
ACTIONS['moi-pseudo'] = () => moiPseudo();
ACTIONS['moi-effacement'] = () => moiEffacement();
ACTIONS['moi-code-email'] = async (el) => {
  const v = $('#cm-code-email-v'), er = $('#cm-code-email-err'); if (!v || !SB) return;
  const code = v.value.replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) { if (er) er.textContent = 'Le code a 6 chiffres.'; return; }
  if (el) el.disabled = true;
  const { data, error } = await SB.rpc('confirmer_code_email', { p_code: code });
  if (el) el.disabled = false;
  if (error) { if (er) er.textContent = erreurRpc(error); return; }
  if (data === 'ok' || data === 'deja') { toast('Adresse e-mail confirmée.'); afficherCodeEmail(); return; }
  afficherCodeEmail({ faux: 'Code incorrect. Vérifie le dernier e-mail reçu.', expire: 'Ce code a expiré : demande un nouveau code.',
    trop_essais: 'Trop d’essais : demande un nouveau code.', sans_code: 'Aucun code en cours : demande un nouveau code.' }[data] || 'Confirmation impossible pour le moment.');
};
async function confirmerEmailParLien(lien) {
  const { data, error } = await SB.rpc('confirmer_email_lien', { p_lien: lien });
  const r = error ? 'erreur' : data;
  const textes = {
    ok: ['Adresse confirmée ✓', 'Merci ! Ton adresse e-mail est confirmée. Ton inscription reste vérifiée par l’administration : si ce n’est pas déjà fait, envoie aussi ton code Messenger (UV-…) à la page DFMM.'],
    expire: ['Lien expiré', 'Ce lien n’est plus valable. Connecte-toi, ouvre « Mon compte » et appuie sur « Renvoyer le code » : un nouvel e-mail arrive avec un nouveau bouton.'],
    inconnu: ['Lien déjà utilisé ou remplacé', 'Ce lien ne marche plus : soit ton adresse est déjà confirmée, soit un e-mail plus récent l’a remplacé (utilise le dernier reçu). Tu peux vérifier dans « Mon compte ».'],
    erreur: ['Confirmation impossible', 'La confirmation n’a pas pu se faire pour le moment. Réessaie dans quelques minutes en rouvrant le lien de l’e-mail.']
  };
  const [t, m] = textes[r] || textes.erreur;
  modal(t, '<p>' + esc(m) + '</p>', [{ label: 'Fermer' }]);
  if (r === 'ok' && $('#cm-code-email')) afficherCodeEmail();
}
ACTIONS['moi-code-email-renvoi'] = async (el) => {
  if (!SB) return;
  if (el) el.disabled = true;
  const { data, error } = await SB.functions.invoke('code-email', { body: {} });
  if (error || !data || !data.ok) { afficherCodeEmail(await erreurFonction(data, error, 'L’e-mail n’a pas pu partir. Réessaie dans quelques minutes.')); return; }
  toast(data.deja ? 'Ton adresse e-mail est déjà confirmée.' : 'E-mail envoyé : appuie sur « Confirmer mon adresse ». Pensez à vérifier vos spams dans Gmail.');
  afficherCodeEmail();
};
ACTIONS['dem-effacer'] = b => effacerDemande(b);

/* ----- Administration : inscriptions ----- */
TAB.inscriptions = {
  shell: () => '<div id="ins-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: chargerInscriptions
};
async function chargerInscriptions() {
  const z = $('#ins-liste'); if (!z) return;
  const [a, b] = await Promise.all([
    SB.from('membres').select('id, nom_gamer, alias, statut, cree_le, decision, membres_prives(*), comptes_jeu(uid, pseudo, statut)').in('statut', ['en_attente', 'precisions']).order('cree_le'),
    SB.from('matricules_anciens').select('*').is('repris_par', null).order('matricule')
  ]);
  if (!$('#ins-liste')) return;
  if (a.error || b.error) { z.innerHTML = note('Lecture impossible : ' + esc((a.error || b.error).message), 'r'); return; }
  INS = { cands: a.data || [], anciens: b.data || [] };
  // Un dossier replié par candidature : le détail s’ouvre au clic (demande de Katana du 19/12/2026).
  const groupe = (titre, aide, l) => l.length ? '<h2 class="ins-groupe">' + titre + ' <span class="mute small">(' + l.length + ')</span></h2><p class="mute small">' + aide + '</p>' + l.map(carteInscription).join('') : '';
  const aTraiter = INS.cands.filter(c => c.statut !== 'precisions'), enAttente = INS.cands.filter(c => c.statut === 'precisions');
  z.innerHTML = (INS.anciens.length ? '' : note('Aucun ancien matricule disponible : si vous attendez des réinscriptions (DFMM-1 à DFMM-25), importez d’abord la liste dans Supabase.', 'a'))
    + (INS.cands.length ? groupe('À traiter', 'Touchez un dossier pour voir le détail et décider.', aTraiter) + groupe('Précisions demandées', 'En attente d’une réponse du joueur.', enAttente) : note('Aucune candidature à traiter.'));
  if (!z.dataset.ecoute) {
    z.dataset.ecoute = '1';
    z.addEventListener('toggle', e => {
      const d = e.target; if (!d.matches || !d.matches('details.ins-dossier')) return;
      if (d.open) { INS_OUVERTS.add(d.dataset.id); chargerCaptureInscription(d.dataset.id); } else INS_OUVERTS.delete(d.dataset.id);
    }, true);
  }
  for (const c of INS.cands) if (INS_OUVERTS.has(String(c.id))) chargerCaptureInscription(c.id);
}
const INS_OUVERTS = new Set();   // dossiers laissés ouverts (gardés après « Revérifier »)
// Capture du profil : lien signé demandé seulement quand le dossier est ouvert.
async function chargerCaptureInscription(id) {
  const img = $('#cap-' + id); if (!img || img.dataset.charge) return;
  const c = INS.cands.find(x => String(x.id) === String(id)), chemin = c && (un(c.membres_prives) || {}).capture_profil; if (!chemin) return;
  img.dataset.charge = '1';
  const { data } = await SB.storage.from('profils').createSignedUrl(chemin, 600);
  if (data && data.signedUrl) { img.src = data.signedUrl; img.parentElement.href = data.signedUrl; img.parentElement.hidden = false; } else delete img.dataset.charge;
}
// Pastilles du dossier replié : ce qui est déjà confirmé ou manque encore.
function resumeInscription(c) {
  const p = un(c.membres_prives) || {}, vs = (p.verifications || {}).volsever, pas = [];
  pas.push(vs && vs.resultat === 'trouve' ? (vs.pseudo_officiel === vs.pseudo_declare ? badge('UID confirmé', 'g') : badge('Pseudo différent', 'a')) : badge(vs && vs.resultat === 'introuvable' ? 'UID inexistant' : 'UID non vérifié', 'r'));
  if (p.email_confirme_le) pas.push(badge('E-mail confirmé', 'g')); else if (PARAM.code_email_actif === true) pas.push(badge('E-mail non confirmé', 'a'));
  if (p.code_messenger) pas.push('<span class="mute small">Code ' + esc(p.code_messenger) + '</span>');
  return pas.join(' ');
}
const un = x => Array.isArray(x) ? x[0] : x;   // ligne liée unique (membres_prives)
// Résultats des vérifications automatiques (migration 0014), pour Administration > Inscriptions.
function verifsInscription(c) {
  const p = un(c.membres_prives) || {}, V = p.verifications || {}, vs = V.volsever, em = V.email, id = c.id;
  const muet = { erreur: 'volsever indisponible (ou clé absente)', delai: 'volsever n’a pas répondu à temps', quota: 'limite d’appels à volsever atteinte' };
  let uid;
  if (!vs) uid = '<span class="mute">non vérifié (inscription reçue avant les vérifications automatiques)</span>';
  else if (vs.resultat === 'trouve' && vs.pseudo_officiel === vs.pseudo_declare) uid = '<b>UID et pseudo confirmés</b> (' + esc(vs.pseudo_officiel) + ')';
  else if (vs.resultat === 'trouve') uid = '<span class="err">Pseudo différent</span> : déclaré « ' + esc(vs.pseudo_declare) + ' », officiel « <b>' + esc(vs.pseudo_officiel) + '</b> » (le pseudo officiel est enregistré)';
  else if (vs.resultat === 'introuvable') uid = '<span class="err">UID inexistant chez volsever</span>';
  else uid = '<span class="err">Non vérifié</span> : ' + esc(muet[vs.resultat] || vs.resultat);
  if (vs && vs.le) uid += ' <span class="mute small">· ' + esc(dateLoc(vs.le)) + '</span>';
  const reverif = !vs || vs.resultat !== 'trouve' ? '<button class="btn ghost" type="button" data-act="ins-reverifier" data-id="' + id + '">Revérifier</button>' : '';
  const nomE = { ok: 'domaine existant, qui reçoit des e-mails', non_verifie: '<span class="err">domaine non vérifié</span> (services DNS muets au moment de l’inscription)' };
  const mail = !em ? '<span class="mute">non vérifié</span>' : (nomE[em.resultat] || esc(em.resultat));
  return '<h3>Vérifications automatiques</h3><dl class="kv"><dt>UID (volsever)</dt><dd>' + uid + (reverif ? ' ' + reverif : '') + '<div id="rv-' + id + '" class="err" role="alert"></div></dd><dt>E-mail</dt><dd>' + mail + '</dd>'
    + (p.email_confirme_le ? '<dt>Code par e-mail</dt><dd><b>Adresse confirmée</b> <span class="mute small">· ' + esc(dateLoc(p.email_confirme_le)) + '</span></dd>'
      : PARAM.code_email_actif === true ? '<dt>Code par e-mail</dt><dd><span class="err">Adresse pas encore confirmée</span></dd>' : '')
    + (p.code_messenger ? '<dt>Code Messenger attendu</dt><dd><b style="letter-spacing:.08em">' + esc(p.code_messenger) + '</b></dd>' : '') + '</dl>';
}
async function reverifierInscription(b) {
  const id = b.dataset.id, err = $('#rv-' + id);
  if (err) err.textContent = '';
  b.disabled = true; b.textContent = 'Vérification…';
  const { data, error } = await SB.functions.invoke('pseudo-volsever', { body: { reverifier_inscription: Number(id) } });
  b.disabled = false; b.textContent = 'Revérifier';
  if (error || !data || !data.verification) { if (err) err.textContent = await erreurFonction(data, error, 'Revérification impossible pour le moment.'); return; }
  UI.tabRendu = ''; rendreAdmin();
}
function lienFb(u) { u = String(u || '').trim(); if (!u) return '—'; const h = /^https?:\/\//i.test(u) ? u : 'https://' + u; return '<a href="' + esc(h) + '" target="_blank" rel="noopener noreferrer">' + esc(u) + '</a>'; }
function carteInscription(c) {
  const p = un(c.membres_prives) || {}, cpt = (c.comptes_jeu || [])[0] || {}, id = c.id;
  const age = p.date_naissance ? Math.floor((Date.now() - new Date(p.date_naissance).getTime()) / 31557600000) + ' ans' : '';
  const kv = [['Alias', esc(c.alias || '—')], ['Nom réel', esc(p.nom_reel)], ['E-mail', esc(p.email)], ['Naissance', p.date_naissance ? fDc(p.date_naissance) + ' (' + age + ')' : '—'], ['Genre', esc(p.genre)], ['Facebook', lienFb(p.facebook)], ['Pseudo en jeu', esc(cpt.pseudo)], ['UID', esc(cpt.uid) + (L.uidValide(cpt.uid || '') ? '' : ' <span class="err">format inhabituel</span>')], ['Résidence', p.residence === 'Étranger' ? 'Étranger, ' + esc(p.pays) : 'Madagascar, ' + esc(p.province) + ', ' + esc(p.zone)], ['Comprend le malgache', p.comprend_mg ? 'Oui' : 'Non'], ['Parle le malgache', p.parle_mg ? 'Oui' : 'Non (information seulement)'], ['Origine malgache déclarée', p.origine_mg ? 'Oui' : 'Non'], ['Reçue le', fDT(L.versLocal(c.cree_le))]];
  const sugg = INS.anciens.filter(x => x.nom_gamer && L.normPseudo(x.nom_gamer) === L.normPseudo(c.alias || c.nom_gamer));
  const autres = INS.anciens.filter(x => sugg.indexOf(x) < 0);
  const opt = x => '<option value="' + x.matricule + '">DFMM-' + x.matricule + ' · ' + esc(x.nom_gamer || '') + ' · approuvé le ' + fDc(x.date_approbation) + '</option>';
  return '<details class="card-l ins-dossier" data-id="' + id + '"' + (INS_OUVERTS.has(String(id)) ? ' open' : '') + '><summary class="t"><span class="ins-titre"><b>' + esc(c.nom_gamer) + '</b><span class="mute small">Reçue le ' + fDT(L.versLocal(c.cree_le)) + '</span></span><span class="ins-pastilles">' + badgeStatut(STATUTS_MB[c.statut]) + ' ' + resumeInscription(c) + '</span></summary>'
    + (c.statut === 'precisions' ? note('Précisions demandées : ' + esc((c.decision || {}).motif || ''), 'a') : '')
    + '<div class="ins-colonnes"><section><h3>Profil du candidat</h3>'
    + '<dl class="kv">' + kv.map(([k, x]) => '<dt>' + k + '</dt><dd>' + x + '</dd>').join('') + '</dl>'
    + '<div class="thumbs"><a hidden target="_blank" rel="noopener"><img id="cap-' + id + '" alt="Capture du profil de ' + esc(c.nom_gamer) + '" style="width:220px;height:auto;max-height:none"></a></div>'
    + '</section><div><section>' + verifsInscription(c) + '</section>'
    + '<section><h3>À vérifier</h3><label class="coche"><input type="checkbox" id="vc-' + id + '"><span>Capture du profil vérifiée : le pseudo et l’UID correspondent.</span></label><label class="coche"><input type="checkbox" id="vo-' + id + '"><span>Nationalité ou origine malgache vérifiée.</span></label>'
    + (p.code_messenger ? '<label class="coche"><input type="checkbox" id="vm-' + id + '"><span>Code ' + esc(p.code_messenger) + ' reçu sur Messenger depuis le compte Facebook indiqué.</span></label>' : '')
    + '</section></div></div>'
    + '<section class="ins-decision"><h3 id="decision-' + id + '">Décision pour ' + esc(c.nom_gamer) + '</h3>'
    + '<div class="choix" role="radiogroup" aria-labelledby="decision-' + id + '"><label><input type="radio" name="dec-' + id + '" value="approuver"> Approuver</label><label><input type="radio" name="dec-' + id + '" value="precisions"> Demander des précisions</label><label><input type="radio" name="dec-' + id + '" value="refuser"> Refuser</label></div>'
    + '<label class="lab" for="ma-' + id + '">Matricule (si vous approuvez)</label><select id="ma-' + id + '" aria-describedby="aide-ma-' + id + '"><option value="">Nouveau matricule</option>' + (sugg.length ? '<optgroup label="Même alias">' + sugg.map(opt).join('') + '</optgroup>' : '') + (autres.length ? '<optgroup label="Autres anciens matricules">' + autres.map(opt).join('') + '</optgroup>' : '') + '</select>'
    + '<div class="small mute" id="aide-ma-' + id + '">Pour un nouveau matricule, le site attribue le numéro suivant à partir de DFMM-26.</div>'
    + '<label class="lab" for="mo-' + id + '">Motif ou commentaire (obligatoire pour refuser ou demander des précisions)</label><textarea id="mo-' + id + '" rows="2"></textarea><div id="er-' + id + '" class="err" role="alert"></div>'
    + '<div class="row-btns"><button class="btn" type="button" data-act="ins-decider" data-id="' + id + '">Enregistrer la décision</button></div></section></details>';
}
function messageInscription(c, dec, motif, mat) {
  const nom = c ? c.nom_gamer : '', cpt = c && (c.comptes_jeu || [])[0];
  if (dec === 'approuver') return 'Bonjour ' + nom + ',\n\nVotre inscription à DFMM Community est approuvée.\nVotre matricule : DFMM-' + mat + '\nCompte enregistré : ' + (cpt ? cpt.pseudo : '') + '\n\nGardez ce matricule : il vous sera demandé pour vos démarches.\n\nBienvenue dans la communauté !\nL’administration, DFMM Community';
  if (dec === 'refuser') return 'Bonjour ' + nom + ',\n\nVotre demande d’inscription à DFMM Community n’a pas été acceptée.\nMotif : ' + motif + '\n\nVous pouvez nous répondre ici pour toute question.\nL’administration, DFMM Community';
  return 'Bonjour ' + nom + ',\n\nPour terminer l’examen de votre inscription, il nous manque une information :\n' + motif + '\n\nMerci de nous répondre ici.\nL’administration, DFMM Community';
}
async function deciderInscriptionSB(b) {
  const id = b.dataset.id, dec = radio('dec-' + id), motif = v('mo-' + id), anc = v('ma-' + id), err = $('#er-' + id);
  err.textContent = '';
  if (!dec) { err.textContent = 'Choisissez une décision.'; return; }
  if (dec !== 'approuver' && !motif) { err.textContent = 'Le motif est obligatoire pour refuser ou demander des précisions.'; return; }
  const avecCode = !!$('#vm-' + id);
  if (dec === 'approuver' && (!coche('vc-' + id) || !coche('vo-' + id) || (avecCode && !coche('vm-' + id)))) { err.textContent = avecCode ? 'Cochez les trois vérifications avant d’approuver.' : 'Cochez les deux vérifications avant d’approuver.'; return; }
  b.disabled = true;
  const { data, error } = await SB.rpc('decider_inscription', { p_membre: Number(id), p_decision: dec, p_motif: motif || null, p_matricule_ancien: dec === 'approuver' && anc ? Number(anc) : null });
  b.disabled = false;
  if (error) { err.textContent = error.message; return; }
  const c = INS.cands.find(x => String(x.id) === String(id));
  modalTexte('Message à envoyer au joueur', 'Envoyez ce message en privé sur Messenger.', messageInscription(c, dec, motif, data));
  await chargerCompteursAdmin();
  UI.tabRendu = ''; rendreAdmin();
}

/* ----- Administration : membres ----- */
TAB.membres = {
  shell: () => '<label class="lab" for="mb2-rech">Rechercher un membre</label><input type="search" id="mb2-rech" placeholder="Nom, matricule, pseudo, UID…"><div id="mb2-liste" style="margin-top:12px"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: chargerMembres
};
async function chargerMembres() {
  const { data, error } = await SB.from('membres').select('*, comptes_jeu(uid, pseudo, statut)').not('matricule', 'is', null).order('matricule');
  const z = $('#mb2-liste'); if (!z) return;
  if (error) { z.innerHTML = note('Lecture impossible : ' + esc(error.message), 'r'); return; }
  MB = data || []; afficherMembres();
}
function afficherMembres() {
  const z = $('#mb2-liste'); if (!z) return;
  const trouve = RECH.filtreJoueur(v('mb2-rech'));
  const l = MB.filter(m => trouve(m.matricule, m.nom_gamer, m.alias, ...(m.comptes_jeu || []).flatMap(c => [c.pseudo, c.uid])));
  if (!MB.length) { z.innerHTML = note('Aucun membre pour le moment. Les membres apparaissent ici une fois leur inscription approuvée.'); return; }
  if (!l.length) { z.innerHTML = note('Aucun membre ne correspond.'); return; }
  z.innerHTML = '<p class="mute small" role="status">' + l.length + (l.length > 1 ? ' membres' : ' membre') + '</p>'
    + '<ul class="mb-cartes">' + l.map(m => {
      const c = (m.comptes_jeu || []).find(x => x.statut === 'actif');
      return '<li><div class="mb-entete"><b>' + matTxt(m.matricule) + '</b>' + badgeStatut(STATUTS_MB[m.statut]) + '</div>'
        + '<h3>' + esc(m.nom_gamer) + (m.hors_concours ? ' ' + badge('Hors concours', 'o') : '') + '</h3>'
        + (aliasDiff(m.alias, m.nom_gamer) ? '<p class="mute small" style="margin:0">Alias : ' + esc(m.alias) + '</p>' : '')
        + '<div class="mb-compte"><span class="mute small">Compte actif</span>'
        + (c ? '<b>' + esc(c.pseudo) + '</b><span class="mute small">UID ' + esc(c.uid) + '</span>' : '—') + '</div>'
        + '<div class="mb-pied"><span class="small mute">Approuvé le<br>' + (m.date_approbation ? fDc(L.versLocal(m.date_approbation)) : '—') + '</span>'
        + '<button class="btn sm ghost" type="button" data-act="fiche-ouvrir" data-id="' + m.id
        + '" aria-label="Ouvrir la fiche de ' + esc(m.nom_gamer) + ' · ' + matTxt(m.matricule) + '">Ouvrir ' + ICO_CHEV + '</button></div></li>';
    }).join('') + '</ul>';
}

/* ----- Administration : sauvegarde hebdomadaire ----- */
const TABLES_SAUVEGARDE = ['clans', 'clan_joueurs', 'clan_candidatures', 'clan_preferences', 'clan_anciens', 'clan_parcours', 'clan_motifs', 'clan_bannissements', 'clan_dossiers', 'clan_dossier_joueurs', 'clan_historique', 'clan_fondateurs', 'clan_demandes_direction', 'clan_dispos', 'clan_defis', 'clan_envois', 'clan_officiels', 'briefing_visiteurs', 'alertes', 'discussions_groupes', 'discussions_messages', 'discussions_lus', 'discussions_reactions', 'parametres', 'parametres_historique', 'saisons', 'membres', 'membres_prives', 'alias_anciens', 'periodes', 'comptes_jeu', 'comptes_periodes', 'pseudos_historique', 'matricules_anciens', 'journal', 'publications', 'admins', 'demandes', 'notifications', 'volsever_appels', 'matchs', 'match_lignes', 'captures', 'registre', 'sanctions', 'dossiers', 'convocations', 'messages_litige', 'lots', 'actualites', 'messages', 'creneaux', 'inscription_essais', 'declarations_pseudo', 'jours_match', 'salles', 'participations', 'evenements', 'abonnements_push', 'rappels_envoyes', 'rappels_essais', 'contributions', 'cagnotte_compteur', 'matchs_exceptions', 'disponibilites', 'equipe_joueurs', 'equipe_pseudos_historique', 'equipe_matchs', 'equipe_compositions', 'equipe_propositions', 'equipe_commandants', 'equipe_demandes', 'equipe_resultats', 'equipe_participations', 'agenda_evenements', 'agenda_equipes', 'agenda_inscrits', 'agenda_rencontres', 'briefing_cartes', 'briefing_calques', 'briefing_icones', 'briefing_seances', 'briefing_invites', 'briefing_flux', 'tel_sources', 'tel_puces', 'tel_exigences', 'tel_reglages'];
TAB.sauvegarde = {
  shell: () => '<div class="adm-sv"><section class="panel"><h3>Sauvegarde hebdomadaire</h3>'
    + '<div id="sv-derniere" role="status"></div>'
    + '<p>Le forfait gratuit de Supabase ne prévoit aucune sauvegarde automatique. Télécharge le fichier chaque semaine.</p>'
    + '<div class="adm-sv-prive"><b>Fichier confidentiel</b><br>Il contient des données personnelles. Garde-le dans le dossier privé « Sauvegarde app dfmm » de Google Drive. Ne partage ni le fichier ni le dossier.</div>'
    + '<button class="btn" type="button" data-act="sv2-json">Télécharger la sauvegarde</button>'
    + '<div id="sv-etat" class="mute small" role="status"></div>'
    + '<p class="mute small"><b>Hors sauvegarde</b> · Les images et les comptes de connexion (adresses et mots de passe) restent dans Supabase.</p></section>'
    + '<section class="panel"><h3>Stockage des images</h3><div id="st-etat" class="small">Chargement…</div></section></div>',
  body: () => '',
  charger: () => { chargerStockage(); const z = $('#sv-derniere'); if (z) z.innerHTML = '<span class="mute small">Dernière sauvegarde</span><b>' + (ADM.derniereSauvegarde ? fDT(L.versLocal(ADM.derniereSauvegarde)) : 'jamais') + '</b>' + (ADM.sauvegardeEnRetard ? '<strong class="adm-sv-retard">À faire</strong>' : ''); }
};
async function telechargerSauvegarde(b) {
  const etat = $('#sv-etat'); b.disabled = true;
  const out = { format: 'DFMM-LEAGUE-UV', version: 2, exporte_le: new Date().toISOString(), tables: {} };
  try {
    for (const t of TABLES_SAUVEGARDE) {
      etat.textContent = 'Lecture : ' + t + '…';
      let rows = [], de = 0;
      for (;;) {
        const { data, error } = await SB.from(t).select('*').range(de, de + 999);
        // Tables de la cagnotte (migration 0028) et des disponibilités (migration 0032) absentes tant que la migration n'est pas exécutée : sauvegarde sans elles.
        if (error && ['contributions', 'cagnotte_compteur', 'disponibilites'].indexOf(t) >= 0 && /exist|schema cache|introuvable/i.test(error.message)) break;
        if (error) throw new Error(t + ' : ' + error.message);
        rows = rows.concat(data || []);
        if (!data || data.length < 1000) break;
        de += 1000;
      }
      out.tables[t] = rows;
    }
    const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'DFMM_Community_sauvegarde_' + now().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    const { error } = await SB.from('journal').insert({ type: 'Sauvegarde', decision: 'Sauvegarde complète téléchargée' });
    etat.textContent = error ? 'Fichier téléchargé, mais la date n’a pas pu être notée : ' + error.message : 'Sauvegarde téléchargée.';
    await chargerCompteursAdmin(); TAB.sauvegarde.charger();
    redessinerOnglets();
  } catch (x) { etat.textContent = 'Échec : ' + x.message; }
  finally { b.disabled = false; }
}
ACTIONS['ins-decider'] = b => deciderInscriptionSB(b);
ACTIONS['ins-reverifier'] = b => reverifierInscription(b);
ACTIONS['sv2-json'] = b => telechargerSauvegarde(b);
// Stockage des images (migration 0038) : place utilisée et fichiers orphelins (plus d'une heure, cités par aucune ligne).
let STOCKAGE = null;
function tailleTxt(o) { o = Number(o) || 0; return o >= 1048576 ? (o / 1048576).toFixed(1).replace('.', ',') + ' Mo' : Math.max(1, Math.round(o / 1024)) + ' Ko'; }
async function chargerStockage() {
  const z = $('#st-etat'); if (!z) return;
  const { data, error } = await SB.rpc('stockage_etat');
  if (error || !data) { z.textContent = 'Lecture impossible : ' + (error ? erreurRpc(error) : 'réponse vide') + '.'; return; }
  STOCKAGE = data;
  const d = data.dossiers || {}, p = d.profils || { fichiers: 0, octets: 0 }, c = d.captures || { fichiers: 0, octets: 0 };
  const a = d.affiches || { fichiers: 0, octets: 0 };
  const total = Number(p.octets) + Number(c.octets) + Number(a.octets), pct = total / 1073741824 * 100, orph = data.orphelins || [];
  const ligne = (titre, dossier) => '<li><span>' + titre + ' : ' + dossier.fichiers + (dossier.fichiers > 1 ? ' fichiers' : ' fichier')
    + '</span><b>' + (Number(dossier.octets) ? tailleTxt(dossier.octets) : '0 Ko') + '</b></li>';
  z.innerHTML = '<p>Place utilisée : <b>' + (total ? tailleTxt(total) : '0 Ko') + '</b> sur 1 Go (' + (pct > 0 && pct < 1 ? 'moins de 1' : Math.round(pct)) + ' %)' + (pct >= 80 ? ' · <span class="err">bientôt plein</span>' : '') + '</p>'
    + '<progress aria-label="Place utilisée sur 1 Go" max="100" value="' + Math.min(100, pct) + '"></progress>'
    + '<ul>' + ligne('Captures de match', c) + ligne('Captures de profil', p) + ligne('Affiches des rencontres', a) + '</ul>'
    + (orph.length ? '<div class="adm-sv-net"><b>Fichiers orphelins : ' + orph.length + '</b> (' + tailleTxt(orph.reduce((n, x) => n + Number(x.octets || 0), 0)) + ')'
      + '<p class="mute">Ces fichiers ont été envoyés il y a plus d’une heure. Aucun match, aucune demande ni aucun événement ne les utilise.</p>'
      + '<button class="btn ghost" type="button" data-act="st-orphelins">Supprimer les fichiers orphelins</button></div>'
      : '<p class="mute">Aucun fichier orphelin.</p>');
}
ACTIONS['alertes-vues'] = async b => {
  b.disabled = true;
  const { error } = await SB.rpc('marquer_alertes_vues');
  if (error) { toast(erreurRpc(error), true); b.disabled = false; return; }
  ADM.alertes = [];
  const z = $('#adm-alertes'); if (z) z.remove();
  toast('Alertes marquées comme vues.');
};
ACTIONS['st-orphelins'] = async b => {
  const orph = (STOCKAGE && STOCKAGE.orphelins) || []; if (!orph.length) return;
  if (!confirm('Supprimer définitivement ' + orph.length + ' fichier(s) orphelin(s) ? Ils ne sont utilisés par aucun match, aucune demande ni aucun événement.')) return;
  b.disabled = true; let n = 0, err = '';
  for (const dossier of ['captures', 'profils', 'affiches']) {
    const noms = orph.filter(x => x.dossier === dossier).map(x => x.nom); if (!noms.length) continue;
    const r = await SB.storage.from(dossier).remove(noms);
    if (r.error) err = r.error.message; else n += (r.data || []).length;
  }
  toast(err ? 'Suppression incomplète : ' + err : n + ' fichier(s) supprimé(s).', !!err);
  chargerStockage();
};

/* ----- Lot 3A : saisons et matchs de Katana (Supabase) ----- */
let SA = [], CX = null, MA = [];
const ST_MATCH = { brouillon: 'Brouillon', valide: 'Validé', attente: 'En attente', refuse: 'Refusé', annule: 'Annulé' };
const RES_DB = { auto: 'auto', manuel: 'manuel', a_identifier: 'à identifier', non_inscrit: 'non inscrit', non_inscrit_confirme: 'non inscrit confirmé' };
const RES_JS = { 'auto': 'auto', 'manuel': 'manuel', 'à identifier': 'a_identifier', 'non inscrit': 'non_inscrit', 'non inscrit confirmé': 'non_inscrit_confirme', '': 'non_inscrit' };
const TYPES_REG = { match_declare: 'Match enregistré', capture_recue: 'Capture reçue', capture_acceptee: 'Capture acceptée', capture_refusee: 'Capture refusée', capture_annulee: 'Capture annulée par l’envoyeur', capture_ecartee: 'Capture écartée', match_en_attente: 'Match en attente', litige_ouvert: 'Litige ouvert', decision: 'Décision', sanction: 'Sanction' };
const STATUTS_SA = { preparation: 'En préparation', en_cours: 'En cours', cloture: 'Clôturée (vérification)', terminee: 'Terminée' };
const locISO = s => L.validDT(s) ? s + ':00+03:00' : null;          // heure de Madagascar → instant
const isoLoc = iso => iso ? L.versLocal(iso) : '';                  // instant → heure de Madagascar
const saisonSB = id => SA.find(s => String(s.id) === String(id)) || null;
const saisonActiveSB = () => SA.find(s => s.active) || null;
const saisonJS = s => s ? { id: s.id, nom: s.nom, debut: s.debut, fin: s.fin, premier_provisoire: s.premier_provisoire || '' } : null;
function optSaisonsSB(sel) { return SA.map(s => '<option value="' + esc(s.id) + '"' + (String(s.id) === String(sel) ? ' selected' : '') + '>' + esc(s.nom) + (s.active ? ' (active)' : '') + '</option>').join(''); }
async function chargerSaisons() {
  const { data, error } = await SB.from('saisons').select('*').order('debut', { ascending: false });
  if (error) throw new Error(error.message);
  SA = data || []; return SA;
}

/* Saisons */
TAB.saison = {
  shell: () => '<div class="row-btns" style="margin:0 0 12px"><button class="btn" type="button" data-act="sa-nouvelle">Nouvelle saison</button></div><div id="sa-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: afficherSaisons
};
async function afficherSaisons() {
  const z = $('#sa-liste'); if (!z) return;
  try { await chargerSaisons(); } catch (e) { z.innerHTML = note('Lecture impossible : ' + esc(e.message), 'r'); return; }
  const R = reglesSite();
  if (!SA.length) { z.innerHTML = note('Aucune saison. Créez la première avec le nom de la saison du jeu (par exemple « Aurora ») et ses dates.'); return; }
  z.innerHTML = SA.map(s => {
    const S0 = saisonJS(s), pr = R ? L.publicationsPrevues(S0, now().slice(0, 10), 3, R) : [];
    const verif = R ? L.finVerificationFinale(S0, R) : null, pub = R ? L.publicationFinale(S0, R) : null;
    return '<div class="card-l"><div class="t"><div><b>' + esc(s.nom) + '</b> ' + (s.active ? badge('Saison active', 'g') : '') + '<div class="small dim">du ' + fD(s.debut) + ' au ' + fD(s.fin) + ' · ' + esc(STATUTS_SA[s.statut] || s.statut) + '</div></div>'
      + '<div class="row-btns" style="margin:0"><button class="btn sm ghost" type="button" data-act="sa-modifier" data-id="' + esc(s.id) + '">Modifier</button>' + (s.active ? '' : '<button class="btn sm ghost" type="button" data-act="sa-activer" data-id="' + esc(s.id) + '">Rendre active</button>') + '</div></div>'
      + (s.fin_confirmee ? '' : note('Date de fin <b>estimée</b> : corrigez-la dès que le jeu annonce la fin officielle. Un match terminé après cette date est refusé.', 'a'))
      + '<dl class="kv"><dt>Les matchs comptent jusqu’au</dt><dd>' + fD(s.fin) + ' inclus</dd><dt>Vérification de fin de saison</dt><dd>jusqu’au ' + (verif ? fDT(verif) : '—') + '</dd><dt>Classement final</dt><dd>' + (pub ? fD(pub) : '—') + '</dd>'
      + '<dt>Prochains provisoires</dt><dd>' + (pr.length ? pr.map(fDc).join(', ') : (s.premier_provisoire ? '—' : 'date du premier provisoire à renseigner')) + '</dd></dl></div>';
  }).join('');
}
function modifierSaisonSB(id) {
  const s = id ? saisonSB(id) : null;
  const val = k => s && s[k] != null ? s[k] : '';
  const h = '<div class="grid-f"><div><label class="lab" for="s-nom">Nom (celui de la saison du jeu)</label><input type="text" id="s-nom" value="' + esc(val('nom')) + '" placeholder="Aurora"></div>'
    + '<div><label class="lab" for="s-debut">Premier jour</label><input type="date" id="s-debut" value="' + esc(val('debut')) + '"></div>'
    + '<div><label class="lab" for="s-fin">Dernier jour (fin officielle)</label><input type="date" id="s-fin" value="' + esc(val('fin')) + '"></div>'
    + '<div><label class="lab" for="s-pp">Premier classement provisoire (un dimanche)</label><input type="date" id="s-pp" value="' + esc(val('premier_provisoire')) + '"></div>'
    + '<div><label class="lab" for="s-statut">État</label><select id="s-statut">' + Object.keys(STATUTS_SA).map(k => '<option value="' + k + '"' + ((s ? s.statut : 'preparation') === k ? ' selected' : '') + '>' + STATUTS_SA[k] + '</option>').join('') + '</select></div></div>'
    + '<label class="coche"><input type="checkbox" id="s-confirmee"' + (s && s.fin_confirmee ? ' checked' : '') + '><span>La date de fin est annoncée officiellement par le jeu (sinon : estimation).</span></label><div id="a-err" class="err" role="alert"></div>';
  modal(s ? 'Modifier ' + s.nom : 'Nouvelle saison', h, [{ label: 'Annuler', cls: 'ghost' }, { label: 'Enregistrer', onClick: async () => {
    const o = { nom: v('s-nom'), debut: v('s-debut'), fin: v('s-fin'), premier_provisoire: v('s-pp') || null, statut: v('s-statut'), fin_confirmee: coche('s-confirmee') };
    const R = reglesSite();
    if (!o.nom) return erreurA('Le nom est obligatoire.');
    if (!L.validD(o.debut) || !L.validD(o.fin) || o.fin <= o.debut) return erreurA('Dates invalides : le dernier jour doit suivre le premier.');
    if (o.premier_provisoire && R && L.dow(o.premier_provisoire) !== R.publication_jour) return erreurA('Le premier classement provisoire doit tomber un ' + JOURS[R.publication_jour].toLowerCase() + '.');
    const r = s ? await SB.from('saisons').update(o).eq('id', s.id).select() : await SB.from('saisons').insert(o).select();
    if (r.error) return erreurA('Enregistrement impossible : ' + r.error.message);
    const nouv = r.data && r.data[0];
    await SB.from('journal').insert({ type: 'Saison', objet: o.nom, decision: s ? 'Saison modifiée (du ' + o.debut + ' au ' + o.fin + (o.fin_confirmee ? ', fin officielle' : ', fin estimée') + ')' : 'Saison créée (du ' + o.debut + ' au ' + o.fin + ')' });
    if (!s && nouv && !saisonActiveSB()) await SB.rpc('activer_saison', { p_saison: nouv.id });
    toast('Saison enregistrée.'); afficherSaisons(); return true;
  } }]);
}
async function activerSaisonSB(id) {
  const { error } = await SB.rpc('activer_saison', { p_saison: Number(id) });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Saison active changée.'); afficherSaisons();
}
ACTIONS['sa-nouvelle'] = () => modifierSaisonSB('');
ACTIONS['sa-modifier'] = b => modifierSaisonSB(b.dataset.id);
ACTIONS['sa-activer'] = b => activerSaisonSB(b.dataset.id);

/* Contexte des règles : membres, comptes et matchs de la saison, en heure de Madagascar */
// Membres pour le calcul. Repli sans « hors_concours » tant que la migration 0021 n'est pas exécutée.
async function lireMembresCalcul() {
  const r = await SB.from('membres').select('id, matricule, nom_gamer, alias, statut, hors_concours, periodes(debut, fin)').not('matricule', 'is', null);
  if (!r.error || !/hors_concours/.test(r.error.message || '')) return r;
  return SB.from('membres').select('id, matricule, nom_gamer, statut, periodes(debut, fin)').not('matricule', 'is', null);
}
async function chargerContexte(saisonId) {
  const [a, b, c, sx, cr, ex] = await Promise.all([
    lireMembresCalcul(),
    SB.from('comptes_jeu').select('id, membre_id, uid, pseudo, statut, comptes_periodes(debut, fin), pseudos_historique(pseudo, debut, fin)'),
    saisonId ? SB.from('matchs').select('id, saison_id, type, demarrage, carte, mode, fin, debut_annonce, jour_id, statut, motif, notes, valide_le, seuil_membres_pct, attente_decide_le, creneau_id, match_lignes(*), captures(id, envoyee_le, statut, exception)').eq('saison_id', saisonId) : Promise.resolve({ data: [] }),
    SB.from('sanctions').select('membre_id, type, debut, fin, statut, match_id').in('type', ['suspension', 'retrait_statistiques']),
    saisonId ? SB.from('creneaux').select('id, debut, statut').eq('saison_id', saisonId) : Promise.resolve({ data: [] }),
    // Exceptions sur les contrôles (migration 0031) : lisibles par l'administrateur seul ; table absente = aucune.
    SB.from('matchs_exceptions').select('match_id, critere, motif, cree_le')
  ]);
  const err = a.error || b.error || c.error; if (err) throw new Error(err.message);
  const per = l => (l || []).map(p => ({ debut: isoLoc(p.debut), fin: p.fin ? isoLoc(p.fin) : '' }));
  const membres = {}, parId = {}, comptes = {};
  (a.data || []).forEach(m => { const mat = matTxt(m.matricule); parId[m.id] = mat; membres[mat] = { matricule: mat, id: m.id, nom_gamer: m.nom_gamer, alias: m.alias || '', statut: STATUTS_MB[m.statut] || m.statut, hc: m.hors_concours === true, periodes: per(m.periodes), suspensions: [] }; });
  (b.data || []).forEach(x => { if (!parId[x.membre_id]) return; comptes[String(x.id)] = { id: String(x.id), matricule: parId[x.membre_id], uid: x.uid, pseudo: x.pseudo, statut: x.statut, periodes: per(x.comptes_periodes), pseudos: (x.pseudos_historique || []).map(p => ({ pseudo: p.pseudo, debut: isoLoc(p.debut), fin: p.fin ? isoLoc(p.fin) : '' })) }; });
  CX = { membres, comptes, parId, comptesList: Object.values(comptes), creneaux: {}, matchsList: [] };
  // Sanctions (lot 4A) : suspensions (matchs de la période non comptés) et statistiques retirées dans un match.
  const sanc = (sx && !sx.error && sx.data) || [];
  sanc.filter(x => x.type === 'suspension' && CX.parId[x.membre_id]).forEach(x => { CX.membres[CX.parId[x.membre_id]].suspensions.push({ debut: isoLoc(x.debut), fin: isoLoc(x.fin), annulee: x.statut === 'levee' }); });
  // Créneaux des matchs libres (lot 3B) : plage de l'heure de fin et un seul match par créneau.
  ((cr && !cr.error && cr.data) || []).forEach(x => { const d = isoLoc(x.debut); CX.creneaux[x.id] = { id: x.id, date: d.slice(0, 10), debut: d.slice(11, 16), statut: ST_CR[x.statut] || x.statut }; });
  CX.exceptions = exceptionsParMatch((ex && !ex.error && ex.data) || []);
  CX.matchsList = (c.data || []).map(matchJS);
  const retraits = sanc.filter(x => x.type === 'retrait_statistiques' && x.statut === 'active');
  CX.matchsList.forEach(m => m.lignes.forEach(l => { if (retraits.some(x => x.match_id === m.dbid && CX.parId[x.membre_id] === l.mat)) l.exclue_sanction = true; }));
  return CX;
}
// Exceptions accordées par Katana (décision du 02/12/2026) : { match_id: { critere: { motif, le } } }.
function exceptionsParMatch(rows) {
  const o = {};
  rows.forEach(x => { (o[x.match_id] = o[x.match_id] || {})[x.critere] = { motif: x.motif, le: isoLoc(x.cree_le) }; });
  return o;
}
function ligneJS(l) {
  const o = { id: l.id, faction: l.faction || '', pseudo: l.pseudo || '', cpt: l.compte_id ? String(l.compte_id) : '', mat: l.membre_id ? (CX.parId[l.membre_id] || '') : '', res: RES_DB[l.resolution] || 'non inscrit', identifie_le: isoLoc(l.identifie_le) };
  L.STATS.forEach(s => { o[s.k] = l[s.k] == null ? '' : Number(l[s.k]); });
  return o;
}
// Heure d'envoi contrôlée : la première capture valable sans retard accepté ; si toutes ont un retard accepté
// par Katana (échec technique prouvé), le délai ne bloque plus.
// envoi_cap : la première capture valable, retard accepté ou non ; elle sert à la coupure du classement
// (un retard accepté ne fait pas sortir le match du classement).
const capValable = x => x.statut !== 'refusee' && x.statut !== 'ecartee' && x.statut !== 'annulee';
function envoiDepuis(caps) {
  const ok = (caps || []).filter(capValable), sans = ok.filter(x => !x.exception).map(x => x.envoyee_le).sort();
  const toutes = ok.map(x => x.envoyee_le).filter(Boolean).sort();
  return { envoi: sans.length ? isoLoc(sans[0]) : '', envoi_cap: toutes.length ? isoLoc(toutes[0]) : '', delai_exception: !!ok.length && !sans.length };
}
function matchJS(m) {
  const e = envoiDepuis(m.captures);
  return { id: 'M-' + m.id, dbid: m.id, saison_id: m.saison_id, type: m.type === 'libre' ? 'Libre' : 'Katana', creneau_id: m.creneau_id || null, demarrage: !!m.demarrage, carte: m.carte || '', mode: m.mode || '', notes: m.notes || '',
    fin: isoLoc(m.fin), debut_annonce: isoLoc(m.debut_annonce), jour_id: m.jour_id || null, envoi: e.envoi, envoi_cap: e.envoi_cap, delai_exception: e.delai_exception, statut: ST_MATCH[m.statut] || m.statut, statut_db: m.statut, motif: m.motif || '', valide_le: isoLoc(m.valide_le), seuil_pct: m.seuil_membres_pct ?? null, attente_decide_le: isoLoc(m.attente_decide_le),
    captures: (m.captures || []).filter(capValable).map(x => x.id), exceptions: (CX && CX.exceptions && CX.exceptions[m.id]) || {},
    lignes: (m.match_lignes || []).slice().sort((x, y) => x.rang - y.rang).map(ligneJS) };
}

/* Liste des matchs */
TAB.matchs = {
  shell: () => '<div class="ma-outils"><div><label class="lab" for="ma-s">Saison</label><select id="ma-s"></select></div><button class="btn" type="button" data-act="m-nouveau">Nouveau match de l’administration</button></div><div id="ma-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: afficherMatchs
};
async function afficherMatchs() {
  const z = $('#ma-liste'); if (!z) return;
  try {
    await chargerSaisons();
    if (!UI.matchSaison || !saisonSB(UI.matchSaison)) UI.matchSaison = (saisonActiveSB() || SA[0] || {}).id || '';
    const sel = $('#ma-s'); if (sel) sel.innerHTML = optSaisonsSB(UI.matchSaison);
    if (!SA.length) { z.innerHTML = note('Créez d’abord la saison dans l’onglet « Saison ».', 'a'); return; }
    await chargerContexte(UI.matchSaison);
  } catch (e) { z.innerHTML = note('Lecture impossible : ' + esc(e.message), 'r'); return; }
  const R = reglesSite(), s = saisonJS(saisonSB(UI.matchSaison));
  MA = CX.matchsList.slice().sort((a, b) => String(b.fin || '9').localeCompare(String(a.fin || '9')) || b.dbid - a.dbid);
  if (!MA.length) { z.innerHTML = note('Aucun match pour cette saison. Cliquez sur « Nouveau match de l’administration » pour saisir un match avec sa capture.'); return; }
  const liste = MA;
  const carte = m => m.carte || 'Carte à préciser';
  const jour = m => m.fin ? fDc(m.fin) : 'Fin à préciser';
  const categorie = m => m.type === 'Libre' ? 'Libre' : 'Administration';
  const criteres = [
    ['jour', 'Date de fin', 'Toutes', jour],
    ['carte', 'Carte', 'Toutes', carte],
    ['statut', 'Statut', 'Tous', m => m.statut],
    ['type', 'Type de match', 'Tous', categorie]
  ];
  z.innerHTML = '<div class="ma-filtres" role="search" aria-label="Rechercher un match">'
    + '<label class="lab">Numéro du match<input id="ma-num" type="search" inputmode="numeric" placeholder="Ex. M-12"></label>'
    + criteres.map(([id, titre, tous, valeur]) => {
      const choix = [...new Set(liste.map(valeur))];
      if (id !== 'jour') choix.sort((a, b) => a.localeCompare(b, 'fr'));
      return '<label class="lab">' + titre + '<select id="ma-' + id + '"><option value="">' + tous + '</option>'
        + choix.map(v => '<option value="' + esc(v) + '">' + esc(v) + '</option>').join('') + '</select></label>';
    }).join('') + '</div>'
    + '<div class="ma-bilan"><span class="small mute" role="status"></span><button type="button" class="btn sm ghost">Réinitialiser</button></div>'
    + '<div class="ma-grille">' + MA.map(m => {
    const c = R ? L.controlesMatch(m, CX, s, R) : { bloquants: [], alertes: [], h: 0, g: 0, membres: 0, total: 0 };
    const aid = m.lignes.filter(l => l.res === 'à identifier').length;
    const type = m.type === 'Libre' ? 'Libre' + (m.creneau_id ? ' · L-' + esc(m.creneau_id) : '') : 'Administration';
    const controles = m.statut === 'Brouillon' || m.statut === 'En attente';
    return '<article class="card-l"><div class="t"><b>' + esc(m.id) + '</b>' + badgeStatut(m.statut) + '</div>'
      + '<div class="small mute">' + type + (m.demarrage ? ' · Démarrage' : '') + '</div>'
      + '<div class="ma-carte">' + esc(m.carte || 'Carte à préciser') + '</div>'
      + '<div class="small mute">' + (m.fin ? 'Fin : ' + fDT(m.fin) : 'Fin à préciser') + '</div>'
      + '<dl class="ma-effectif"><div><dt>HAAVK</dt><dd>' + c.h + '</dd></div><div><dt>GTI</dt><dd>' + c.g + '</dd></div>'
      + '<div><dt>Membres</dt><dd>' + c.membres + '/' + c.total + '</dd></div></dl>'
      + (controles ? (!R ? '<span class="small">Contrôles indisponibles</span>' : c.bloquants.length
        ? '<details><summary>Blocages (' + c.bloquants.length + ')</summary><ul>' + c.bloquants.map(msg => '<li>' + esc(msg) + '</li>').join('') + '</ul></details>'
        : '<span class="res auto">Aucun blocage</span>') : '')
      + (aid ? '<span class="res aid">' + aid + ' à identifier</span>' : '')
      + '<button class="btn sm ghost" type="button" data-act="m-ouvrir" data-id="' + m.dbid + '" aria-label="Ouvrir le match ' + esc(m.id) + '">Ouvrir</button></article>';
  }).join('') + '</div>';
  const numero = z.querySelector('#ma-num');
  const filtres = criteres.map(([id, , , valeur]) => [z.querySelector('#ma-' + id), valeur]);
  const fiches = z.querySelectorAll('.ma-grille > article');
  function filtrer() {
    const recherche = numero.value.trim().replace(/^m\s*-?\s*/i, '');
    let visibles = 0, valides = 0;
    liste.forEach((m, i) => {
      const visible = (!recherche || String(m.dbid) === recherche)
        && filtres.every(([champ, valeur]) => !champ.value || champ.value === valeur(m));
      fiches[i].hidden = !visible;
      if (visible) {
        visibles++;
        if (m.statut === 'Validé') valides++;
      }
    });
    z.querySelector('.ma-bilan [role="status"]').textContent = visibles
      ? 'Matchs : ' + visibles + ' sur ' + liste.length + ' · Validés : ' + valides
      : 'Aucun match trouvé. Modifiez les filtres.';
  }
  numero.addEventListener('input', filtrer);
  filtres.forEach(([champ]) => champ.addEventListener('change', filtrer));
  z.querySelector('.ma-bilan button').addEventListener('click', () => {
    numero.value = '';
    filtres.forEach(([champ]) => { champ.value = ''; });
    filtrer();
    numero.focus();
  });
  filtrer();
}

/* Éditeur d'un match */
const PROMPT_CLAUDE = 'Tu lis une ou plusieurs captures d’écran du tableau de fin de match de Delta Force Mobile, avec les factions HAAVK et GTI.\nExtrais :\n- "carte" : le nom de la carte affiché dans l’en-tête, ou null ;\n- "mode" : le mode affiché, ou null ;\n- "fin" : la date et l’heure de fin affichées, au format AAAA-MM-JJTHH:MM, ou null si elles ne sont pas visibles ;\n- "vainqueur" : "HAAVK" ou "GTI" selon la faction indiquée gagnante (victoire), ou null si ce n’est pas visible ;\n- "lisible" : false si une partie de la capture est floue, coupée ou illisible, sinon true ;\n- "effectif" : le nombre de lignes de chaque tableau, d’après les numéros affichés à gauche (1, 2, 3…), sous la forme {"HAAVK": n, "GTI": n}, en comptant aussi les joueurs grisés (sur deux captures, le plus grand numéro de chaque tableau) ;\n- "lignes" : un objet par ligne numérotée de chaque tableau, SANS EN SAUTER AUCUNE : les joueurs grisés (partis pendant le match) comptent aussi, et un pseudo fait de points, de symboles ou d’écriture étrangère (par exemple « · · · · · · ˎ ») est un vrai pseudo à recopier tel quel. Chaque objet a "faction" ("HAAVK" ou "GTI", selon le côté du tableau où il apparaît), "pseudo" (recopié exactement, caractère par caractère : majuscules, chiffres, symboles et tags de clan comme ¬ ou 么), puis les 8 colonnes chiffrées dans l’ordre de gauche à droite : "score", "elim" (éliminations), "morts", "assist" (assistances), "med" (contribution médicale), "ing" (contribution ingénieur), "obj" (contribution aux objectifs), "tac" (contribution tactique).\nAjoute "parti": true pour un joueur grisé, sinon false.\nRègles : n’invente rien ; si une valeur est illisible, mets null, et si le pseudo est vraiment illisible, mets "pseudo": null mais garde la ligne. Vérifie avant de répondre que le nombre de lignes de chaque faction est égal à "effectif". Ignore les médailles et les badges. Si deux captures montrent le même joueur (haut et bas du tableau), ne le répète pas.\nRéponds uniquement avec un objet JSON de la forme {"carte":…,"mode":…,"fin":…,"vainqueur":…,"lisible":…,"effectif":{"HAAVK":…,"GTI":…},"lignes":[…]}, sans aucun texte autour.';
function resoudreLigne(l) {
  if (!CX || l.res === 'manuel' || l.res === 'non inscrit confirmé') return;
  const r = L.resoudre(l, CX.comptesList, L.validDT(ED && ED.fin) ? ED.fin : now());
  l.mat = r.mat; l.cpt = r.cpt ? String(r.cpt) : ''; l.res = r.res; l.sugg = r.sugg || []; l.note = r.note || '';
}
function optComptesCX(sel) {
  return CX.comptesList.filter(c => c.statut !== 'remplace').sort((a, b) => String(a.pseudo).localeCompare(String(b.pseudo))).map(c => '<option value="' + esc(c.id) + '"' + (String(sel) === c.id ? ' selected' : '') + '>' + esc(c.pseudo + ' · ' + c.matricule) + '</option>').join('');
}
function resCell(l, lock) {
  const lab = l.res === 'auto' ? '<span class="res auto">' + esc(l.mat) + '</span>' : l.res === 'manuel' ? '<span class="res auto">' + esc(l.mat) + ' (choisi)</span>' : l.res === 'à identifier' ? '<span class="res aid" title="' + esc(l.note || '') + '">À identifier</span>' : l.res === 'non inscrit confirmé' ? '<span class="res ni">Non inscrit (confirmé)</span>' : '<span class="res ni">Non inscrit</span>';
  const i = ED.lignes.indexOf(l);
  if (lock) {
    if (ED.statut === 'Validé' && l.res === 'à identifier' && l.id) return lab + '<br><select id="idf-' + i + '" aria-label="Compte de la ligne ' + (i + 1) + '"><option value="">Choisir…</option>' + optComptesCX('') + '<option value="__ni">Non inscrit (confirmer)</option></select> <button class="btn sm" type="button" data-act="ed-identifier" data-i="' + i + '">Identifier</button>';
    return lab + (l.identifie_le ? '<div class="dim small">identifiée le ' + fDT(l.identifie_le) + '</div>' : '');
  }
  const sg = (l.sugg || []).map(x => CX.comptes[String(x)]).filter(Boolean);
  const o = c => '<option value="' + esc(c.id) + '">' + esc(c.pseudo + ' · ' + c.matricule) + '</option>';
  return lab + '<br><select data-f="lien" aria-label="Rattacher la ligne ' + (i + 1) + '"><option value="">' + (l.res === 'auto' ? 'Automatique' : 'Choisir…') + '</option>' + (sg.length ? '<optgroup label="Suggestions">' + sg.map(o).join('') + '</optgroup>' : '') + '<optgroup label="Tous les comptes">' + optComptesCX(l.res === 'manuel' ? l.cpt : '') + '</optgroup><option value="__ni"' + (l.res === 'non inscrit confirmé' ? ' selected' : '') + '>Non inscrit (confirmer)</option></select>';
}
function tableLignes(lock) {
  const d = lock ? ' disabled' : '';
  let h = '<thead><tr><th>#</th><th>Faction</th><th>Pseudo</th>' + L.STATS.map(s => '<th title="' + esc(s.label) + '">' + esc(s.court) + '</th>').join('') + '<th>Joueur</th><th></th></tr></thead><tbody>';
  ED.lignes.forEach((l, i) => {
    h += '<tr data-i="' + i + '" data-fac="' + esc(l.faction || '') + '" data-v="' + (ligneAVerifier(l) ? '1' : '') + '"><td class="dim c-n">' + (i + 1) + '</td><td class="c-fac"><select data-f="faction"' + d + ' aria-label="Faction ligne ' + (i + 1) + '"><option value=""></option><option' + (l.faction === 'HAAVK' ? ' selected' : '') + '>HAAVK</option><option' + (l.faction === 'GTI' ? ' selected' : '') + '>GTI</option></select></td>'
      + '<td class="c-ps"><input class="ps" type="text" data-f="pseudo" value="' + esc(l.pseudo) + '"' + d + ' aria-label="Pseudo ligne ' + (i + 1) + '"></td>'
      + L.STATS.map(s => '<td class="c-st" data-l="' + esc(s.court) + '"><input type="number" inputmode="decimal" min="0" step="any" data-f="' + s.k + '" value="' + esc(l[s.k]) + '"' + d + ' aria-label="' + esc(s.label) + ' ligne ' + (i + 1) + '"></td>').join('')
      + '<td class="c-res" id="res-' + i + '">' + resCell(l, lock) + '</td><td class="c-x">' + (lock ? '' : '<button type="button" class="lien" data-act="ed-suppr-ligne" data-i="' + i + '" aria-label="Supprimer la ligne ' + (i + 1) + '">✕</button>') + '</td></tr>';
  });
  if (!ED.lignes.length) h += '<tr><td colspan="14" class="dim">Aucune ligne. Collez la réponse de claude.ai ci-dessus, ou ajoutez les lignes à la main.</td></tr>';
  return h + '</tbody>';
}
function docMatchSB() {
  return { id: ED.dbid || null, saison_id: Number(ED.saison_id), carte: ED.carte, mode: ED.mode, fin: locISO(ED.fin), notes: ED.notes,
    debut_annonce: locISO(ED.debut_annonce), jour_id: ED.jour_id || null,
    lignes: ED.lignes.map(l => { const o = { faction: l.faction || '', pseudo: String(l.pseudo || '').trim(), compte_id: l.cpt ? Number(l.cpt) : null, resolution: RES_JS[l.res] || 'non_inscrit' }; L.STATS.forEach(s => { o[s.k] = l[s.k] === '' || l[s.k] == null ? null : Number(l[s.k]); }); return o; }) };
}
function matchCourant() {
  return Object.assign({}, ED, envoiDepuis(ED.caps), { id: ED.dbid ? 'M-' + ED.dbid : '(nouveau)', type: ED.type || 'Katana', creneau_id: ED.creneau_id || null, demarrage: ED.demarrage, captures: ED.caps.filter(capValable).map(c => c.id) });
}
function majControles() {
  const box = $('#ed-ctrl'); if (!box || !ED) return;
  const R = reglesSite(); if (!R) { box.innerHTML = note('Réglages de la ligue non chargés.', 'r'); return; }
  const c = L.controlesMatch(matchCourant(), CX, saisonJS(saisonSB(ED.saison_id)), R);
  const ETAT_C = { ok: 'o', non: 'b', attente: 'w', alerte: 'w', exception: 'x', sans_objet: 's' };
  if (ED.lectureR) ED.lecture = L.verifierLecture(ED.lectureR, ED.lignes);
  const crit = '<ul class="chk crit" id="ed-criteres">' + c.criteres.map(x => '<li class="' + ETAT_C[x.etat] + '" data-cle="' + esc(x.cle) + '"><div class="crit-l"><span>' + esc(x.nom) + (x.detail ? ' <span class="dim">(' + esc(x.detail) + ')</span>' : '')
    + (x.etat === 'attente' ? ' <span class="dim">— match en attente</span>' : x.etat === 'alerte' ? ' <span class="dim">— le match reste valide</span>' : x.etat === 'sans_objet' ? ' <span class="dim">— non exigé</span>' : '')
    + (x.exception ? '<br><span class="exc-m"><b>Exception</b>' + (x.etat === 'exception' ? '' : ' (critère rempli, sans effet)') + ' : ' + esc(x.exception.motif) + (x.exception.le ? ' <span class="dim">· ' + fDT(x.exception.le) + '</span>' : '') + '</span>' : '')
    + '</span>' + boutonException(x) + '</div>' + (UI.excOuverte === x.cle ? formException(x) : '') + '</li>').join('') + '</ul>';
  const echec = c.bloquants.length || c.attente.length;
  box.innerHTML = '<b>' + c.total + ' participant(s)</b> · HAAVK ' + c.h + ' · GTI ' + c.g + ' · membres confirmés ' + c.membres + ' (minimum ' + c.requis + ')'
    + (ED.lecture && ED.lecture.problemes.length ? '<h4 style="margin:10px 0 0">Lecture de la capture à corriger</h4>' + chk({ B: ED.lecture.problemes }) : '')
    + crit
    + (echec ? chk({ B: c.bloquants.concat(c.attente) }) + (ED.lock ? '' : '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="ed-motif-auto">Mettre les critères non remplis dans le motif</button></div>')
      : '<ul class="chk"><li class="o">Tous les critères automatiques sont remplis. Vérifiez la capture, puis validez.</li></ul>')
    + (c.alertes.length ? '<h4 style="margin:10px 0 0">Alertes</h4>' + chk({ W: c.alertes }) : '');
  const b = $('#ed-valider'); if (b) b.disabled = !!echec;
  majProgression(c);
}
// Exceptions (décision de Katana du 02/12/2026) : un bouton à droite de chaque ligne des vérifications, motif obligatoire,
// enregistré dans la base (matchs_exceptions, administrateur seul) ; ni l'heure de fin (indispensable aux calculs) ni l'écart
// entre les factions (« sans exception », confirmé le 02/12/2026) n'en reçoivent.
function boutonException(x) {
  if (L.SANS_EXCEPTION.indexOf(x.cle) >= 0 || ED.lock) return '';
  if (x.exception) return '<button class="btn sm ghost" type="button" data-act="ed-exc-retirer" data-cle="' + esc(x.cle) + '">Annuler l’exception</button>';
  if (UI.excOuverte === x.cle) return '';
  return '<button class="btn sm ghost" type="button" data-act="ed-exc" data-cle="' + esc(x.cle) + '"' + (ED.dbid ? '' : ' disabled title="Enregistrez d’abord le match"') + '>Exception</button>';
}
function formException(x) {
  return '<div class="exc-f"><label class="lab" for="exc-motif">Motif de l’exception (obligatoire, visible par vous seul)</label>'
    + '<textarea id="exc-motif" rows="2" maxlength="1000" placeholder="Par exemple : après un problème de réseau, le jeu affiche l’heure de début du match au lieu de l’heure de fin"></textarea>'
    + '<div class="row-btns"><button class="btn sm" type="button" data-act="ed-exc-ok" data-cle="' + esc(x.cle) + '">Enregistrer l’exception</button><button class="btn sm ghost" type="button" data-act="ed-exc-fermer">Fermer</button></div>'
    + '<p class="err small" id="exc-err" role="alert"></p></div>';
}
async function rechargerExceptions() {
  const { data, error } = await SB.from('matchs_exceptions').select('match_id, critere, motif, cree_le').eq('match_id', ED.dbid);
  if (error) throw new Error(error.message);
  ED.exceptions = exceptionsParMatch(data || [])[ED.dbid] || {};
  if (CX) { CX.exceptions = CX.exceptions || {}; CX.exceptions[ED.dbid] = ED.exceptions; }
}
ACTIONS['ed-exc'] = b => {
  if (!ED || !ED.dbid) { toast('Enregistrez d’abord le match.', true); return; }
  UI.excOuverte = b.dataset.cle; majControles(); const z = $('#exc-motif'); if (z) z.focus();
};
ACTIONS['ed-exc-fermer'] = () => { UI.excOuverte = null; majControles(); };
ACTIONS['ed-exc-ok'] = async b => {
  const motif = v('exc-motif'), err = $('#exc-err');
  if (!motif) { if (err) err.textContent = 'Écrivez le motif de l’exception.'; const z = $('#exc-motif'); if (z) z.focus(); return; }
  if (ED.modifie && !(await sauverMatchSB(false))) return;
  const { error } = await SB.rpc('poser_exception_match', { p_match: ED.dbid, p_critere: b.dataset.cle, p_motif: motif });
  if (error) { if (err) err.textContent = erreurRpc(error); return; }
  try { await rechargerExceptions(); } catch (e) { toast('Exception enregistrée, mais relecture impossible : ' + e.message, true); }
  UI.excOuverte = null; majControles(); toast('Exception enregistrée : cette ligne ne bloque plus la validation.');
};
ACTIONS['ed-exc-retirer'] = async b => {
  if (!confirm('Annuler cette exception ? La ligne redeviendra bloquante si le critère n’est pas rempli.')) return;
  const { error } = await SB.rpc('retirer_exception_match', { p_match: ED.dbid, p_critere: b.dataset.cle });
  if (error) { toast(erreurRpc(error), true); return; }
  try { await rechargerExceptions(); } catch (e) { toast('Exception annulée, mais relecture impossible : ' + e.message, true); }
  majControles(); toast('Exception annulée.');
};
ACTIONS['ed-motif-auto'] = () => {
  const R = reglesSite(), z = $('#e-motif'); if (!R || !z || !ED) return;
  const m = L.motifDepuisControles(L.controlesMatch(matchCourant(), CX, saisonJS(saisonSB(ED.saison_id)), R));
  if (!m) { toast('Tous les critères sont remplis : aucun motif à proposer.'); return; }
  z.value = m; z.focus(); toast('Motif proposé : relisez-le, puis choisissez Refuser, Mettre en attente ou Annuler.');
};
function redessinerLignes() { const t = $('#ed-table'); if (t) t.innerHTML = tableLignes(ED.lock); majComparaison(); majControles(); }
function surSaisieEditeur(e) {
  const el = e.target, tr = el.closest('tr[data-i]');
  if (ED.lock) return;
  if (tr && el.dataset.f) {
    const i = +tr.dataset.i, l = ED.lignes[i], f = el.dataset.f;
    if (f === 'lien') {
      if (e.type !== 'change') return;
      if (el.value === '__ni') { l.res = 'non inscrit confirmé'; l.mat = ''; l.cpt = ''; }
      else if (el.value) { const c = CX.comptes[el.value]; l.res = 'manuel'; l.mat = c.matricule; l.cpt = c.id; }
      else { l.res = ''; resoudreLigne(l); }
      $('#res-' + i).innerHTML = resCell(l, false);
    } else if (f === 'pseudo') { l.pseudo = el.value; if (l.res !== 'manuel' && l.res !== 'non inscrit confirmé') { resoudreLigne(l); $('#res-' + i).innerHTML = resCell(l, false); } }
    else if (f === 'faction') l.faction = el.value;
    else {
      const nv = el.value === '' ? '' : Number(el.value);
      // Déjà pris en compte à la frappe : ne pas redessiner les contrôles quand le champ perd la main
      // (sinon le premier clic sur un bouton des contrôles, par exemple « Exception », serait perdu).
      if (e.type === 'change' && l[f] === nv) return;
      l[f] = nv;
    }
    if (f !== 'lien' && l.vu) { l.vu = false; majComparaison(); }   // valeur changée : à comparer de nouveau
    tr.dataset.fac = l.faction || ''; tr.dataset.v = ligneAVerifier(l) ? '1' : '';
    ED.modifie = true; majControles(); return;
  }
  const id = el.id;
  if (id === 'e-fin') { ED.fin = L.normDT(el.value); ED.lignes.forEach((l, i) => { resoudreLigne(l); const td = $('#res-' + i); if (td) td.innerHTML = resCell(l, false); }); if (ED.type === 'Libre') afficherCaptures(); }
  else if (id === 'e-debut') ED.debut_annonce = L.normDT(el.value);
  else if (id === 'e-saison') ED.saison_id = el.value;
  else if (id === 'e-carte') ED.carte = el.value;
  else if (id === 'e-mode') ED.mode = el.value;
  else if (id === 'e-notes') ED.notes = el.value;
  else return;
  ED.modifie = true; majControles();
}
// jour : date du calendrier (Administration > Calendrier > « Saisir ce match ») : carte et début annoncé repris.
async function ouvrirMatch(id, jour) {
  try {
    await chargerSaisons();
    const s = saisonActiveSB();
    if (!id && !s) { toast('Créez d’abord la saison (onglet « Saison ») et rendez-la active.', true); return; }
    let m = null, reg = [];
    if (id) {
      const [a, b] = await Promise.all([
        SB.from('matchs').select('*, match_lignes(*), captures(*)').eq('id', id).single(),
        SB.from('registre').select('date, type, detail').eq('match_id', id).order('date')
      ]);
      if (a.error) throw new Error(a.error.message);
      m = a.data; reg = b.data || [];
      if (m.creneau_id) { const r = await SB.from('creneaux').select('*').eq('id', m.creneau_id).single(); if (!r.error) m.cr = r.data; }
    }
    await chargerContexte(m ? m.saison_id : s.id);
    const j = m ? matchJS(m) : null;
    ED = j ? Object.assign(j, { caps: (m.captures || []).filter(x => x.statut !== 'annulee').sort((x, y) => String(x.envoyee_le).localeCompare(String(y.envoyee_le))), reg, cr: m.cr || null })
           : { dbid: null, saison_id: s.id, carte: (jour && jour.carte) || '', mode: '', fin: '', notes: '', statut: 'Brouillon', motif: '', demarrage: PARAM.phase_demarrage === true, envoi: '', caps: [], reg: [], lignes: [], exceptions: {},
               debut_annonce: jour ? isoLoc(jour.debut) : '', jour_id: jour ? jour.id : null };
    ED.lock = !(ED.statut === 'Brouillon' || ED.statut === 'En attente');
    if (!ED.lock) ED.lignes.forEach(resoudreLigne);
    UI.excOuverte = null;
  } catch (e) { toast('Ouverture impossible : ' + e.message, true); return; }
  rendreEditeur();
}
function rendreEditeur() {
  const btns = [{ label: 'Fermer', cls: 'ghost', onClick: async () => { if (ED && ED.modifie && !confirm('Fermer sans enregistrer les changements ?')) return false; await afficherMatchs(); if ($('#cal-liste')) afficherCalendrierAdmin(); return true; } }];
  if (ED.lock) {
    btns.push({ label: 'Repasser en brouillon', cls: 'ghost', onClick: () => deciderMatchSB('brouillon') });
    if (ED.statut !== 'Annulé') btns.push({ label: 'Annuler le match', cls: 'danger', onClick: () => deciderMatchSB('annuler') });
  } else {
    btns.push({ label: 'Enregistrer', cls: 'ghost', onClick: async () => { await sauverMatchSB(true); return false; } });
    if (ED.statut === 'Brouillon' && ED.dbid) btns.push({ label: 'Mettre en attente', cls: 'ghost', onClick: () => deciderMatchSB('attente') });
    if (ED.dbid) btns.push({ label: 'Refuser', cls: 'danger', onClick: () => deciderMatchSB('refuser') });
    btns.push({ label: 'Valider le match', id: 'ed-valider', onClick: () => deciderMatchSB('valider') });
  }
  modal((ED.dbid ? (ED.type === 'Libre' ? 'Match libre M-' : 'Match M-') + ED.dbid : 'Nouveau match de l’administration') + ' · ' + ED.statut, editeurHtmlSB(), btns, { large: true, mode: 'editeur' });
  majControles(); afficherCaptures();
  const mb = $('#modal-b'); if (mb && !mb.dataset.edEtapes) { mb.dataset.edEtapes = '1'; mb.addEventListener('scroll', () => requestAnimationFrame(etapeVisible), { passive: true }); }
  etapeVisible();
}
// Saisie guidée en cinq étapes (priorité 1 de l'administration, relais du 17/12/2026) : barre de progression collée en haut,
// bouton « Suivant » au bas de chaque étape, fiches par joueur sur téléphone. Aucune règle ni contrôle modifié.
const ETAPES_ED = ['Infos', 'Captures', 'Lecture', 'Joueurs', 'Validation'];
function barreEtapes() {
  return '<nav class="ed-prog" id="ed-prog" aria-label="Étapes de la saisie"><p class="ed-prog-t small" id="ed-prog-t"></p><div class="ed-prog-b">'
    + ETAPES_ED.map((t, i) => '<button type="button" class="ed-pas" data-act="ed-aller" data-e="' + (i + 1) + '" id="ed-pas-' + (i + 1) + '"><span class="ed-pas-n">' + (i + 1) + '</span><span class="ed-pas-l">' + t + '</span></button>').join('')
    + '</div></nav>';
}
function suivantEtape(n) {
  return ED.lock ? '' : '<div class="row-btns ed-suiv"><button class="btn sm ghost" type="button" data-act="ed-aller" data-e="' + n + '">Étape suivante : ' + ETAPES_ED[n - 1] + ' ›</button></div>';
}
function ligneAVerifier(l) {
  return !l.faction || !String(l.pseudo || '').trim() || l.res === 'à identifier' || L.STATS.some(s => l[s.k] === '' || l[s.k] == null);
}
function majProgression(c) {
  if (!ED) return;
  const nb = { tous: ED.lignes.length, HAAVK: 0, GTI: 0, verif: 0 };
  ED.lignes.forEach(l => { if (l.faction === 'HAAVK') nb.HAAVK++; if (l.faction === 'GTI') nb.GTI++; if (ligneAVerifier(l)) nb.verif++; });
  document.querySelectorAll('#ed-filtre [data-n]').forEach(b => { b.textContent = nb[b.dataset.n]; });
  if (!$('#ed-prog')) return;
  const pb = ED.lecture && ED.lecture.problemes.length;
  const etat = [
    ED.carte && L.validDT(ED.fin) && (ED.type === 'Libre' || L.validDT(ED.debut_annonce)) ? 'fait' : '',
    ED.caps.filter(capValable).length ? 'fait' : '',
    ED.lignes.length ? 'fait' : '',
    !ED.lignes.length ? '' : nb.verif || pb ? 'alerte' : 'fait',
    c && !(c.bloquants.length || c.attente.length) ? 'fait' : ED.lignes.length ? 'alerte' : ''
  ];
  etat.forEach((e, i) => { const b = $('#ed-pas-' + (i + 1)); if (b) { b.classList.toggle('fait', e === 'fait'); b.classList.toggle('alerte', e === 'alerte'); b.title = ETAPES_ED[i] + (e === 'fait' ? ' : fait' : e === 'alerte' ? ' : à corriger' : ' : à faire'); } });
  const faits = etat.filter(e => e === 'fait').length, t = $('#ed-prog-t');
  if (t) t.innerHTML = '<b>' + faits + ' étape' + (faits > 1 ? 's' : '') + ' sur 5</b>' + (nb.verif ? ' · ' + nb.verif + ' ligne' + (nb.verif > 1 ? 's' : '') + ' à vérifier' : '') + (c && c.bloquants.length ? ' · ' + c.bloquants.length + ' critère' + (c.bloquants.length > 1 ? 's' : '') + ' bloquant' + (c.bloquants.length > 1 ? 's' : '') : '');
  $('#ed-prog').style.setProperty('--avance', (faits * 20) + '%');
}
function etapeVisible() {
  const b = $('#modal-b'), nav = $('#ed-prog'); if (!b || !nav || MODE !== 'editeur') return;
  const haut = nav.getBoundingClientRect().bottom + 8; let n = 1;
  for (let i = 1; i <= 5; i++) { const s = $('#ed-e' + i); if (s && s.getBoundingClientRect().top <= haut) n = i; }
  if (b.scrollTop + b.clientHeight >= b.scrollHeight - 4) n = 5;
  document.querySelectorAll('.ed-pas').forEach(x => { const on = +x.dataset.e === n; x.classList.toggle('on', on); if (on) x.setAttribute('aria-current', 'step'); else x.removeAttribute('aria-current'); });
}
ACTIONS['ed-aller'] = b => {
  const s = $('#ed-e' + b.dataset.e); if (!s) return;
  s.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const champ = s.querySelector('input:not([disabled]):not([type=file]),select:not([disabled]),textarea:not([readonly])');
  if (champ && b.closest('.ed-suiv')) setTimeout(() => champ.focus({ preventScroll: true }), 350);
};
// Comparaison d'un joueur avec la capture (priorité 8 de l'administration) : la capture agrandie reste affichée au même
// endroit pendant que les lignes défilent une par une. « Conforme » est un simple repère, gardé tant que le match est ouvert.
const capsAComparer = () => ED.caps.filter(capValable);
const dansFiltre = l => { const f = UI.edFiltre || 'tous'; return f === 'tous' || (f === 'verif' ? ligneAVerifier(l) : l.faction === f); };
function majComparaison() {
  const b = $('#ed-cmp-btn'), z = $('#ed-cmp'); if (!b || !ED) return;
  const n = ED.lignes.length, vus = ED.lignes.filter(l => l.vu).length;
  if (ED.cmp && (!n || !capsAComparer().length)) ED.cmp = null;
  const on = !!ED.cmp;
  b.hidden = on || !n || !capsAComparer().length;
  b.textContent = 'Comparer avec la capture' + (vus ? ' · ' + vus + ' sur ' + n : '');
  z.hidden = !on; $('#ed-cmp-ok').hidden = !on; $('#ed-e4').classList.toggle('cmp', on);
  if (on) ED.cmp.i = Math.min(ED.cmp.i, n - 1);
  document.querySelectorAll('#ed-table tr[data-i]').forEach(tr => { const i = +tr.dataset.i; tr.classList.toggle('cmp-on', on && i === ED.cmp.i); tr.dataset.vu = ED.lignes[i] && ED.lignes[i].vu ? '1' : ''; });
  if (on) $('#ed-cmp-t').innerHTML = '<b>Ligne ' + (ED.cmp.i + 1) + ' sur ' + n + '</b>' + (ED.lignes[ED.cmp.i].vu ? ' · conforme' : '') + '<br><span class="small mute">' + vus + ' conforme' + (vus > 1 ? 's' : '') + ' sur ' + n + '</span>';
}
async function montrerCaptureCmp(k) {
  const c = capsAComparer()[k], img = $('#ed-cmp-img'); if (!c || !img) return;
  ED.cmp.k = k;
  document.querySelectorAll('#ed-cmp [data-act="ed-cmp-cap"]').forEach(x => { const on = +x.dataset.k === k; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
  const { data } = await SB.storage.from('captures').createSignedUrl(c.chemin, 600);
  if (!img.isConnected || !ED || !ED.cmp || ED.cmp.k !== k) return;
  if (data && data.signedUrl) img.src = data.signedUrl; else toast('Capture illisible pour le moment.', true);
}
function zoomCmp(z) {
  const vue = $('#ed-cmp-vue'), img = $('#ed-cmp-img'), avant = ED.cmp.z; z = Math.max(1, Math.min(5, z));
  const x = (vue.scrollLeft + vue.clientWidth / 2) / avant, y = (vue.scrollTop + vue.clientHeight / 2) / avant;
  ED.cmp.z = z; img.style.width = (z * 100) + '%'; $('#ed-cmp-z').textContent = Math.round(z * 100) + ' %';
  if (avant !== z) { vue.scrollLeft = x * z - vue.clientWidth / 2; vue.scrollTop = y * z - vue.clientHeight / 2; }
}
function allerCmp(sens) {
  for (let i = ED.cmp.i + sens; i >= 0 && i < ED.lignes.length; i += sens) if (dansFiltre(ED.lignes[i])) { ED.cmp.i = i; majComparaison(); return true; }
  return false;
}
ACTIONS['ed-cmp-ouvrir'] = () => {
  const caps = capsAComparer(), L1 = ED.lignes; if (!caps.length || !L1.length) return;
  const debut = [l => dansFiltre(l) && !l.vu, dansFiltre, () => true].map(f => L1.findIndex(f)).find(i => i >= 0);
  const z = matchMedia('(max-width:699px)').matches ? 2 : 1;
  ED.cmp = { i: debut, k: 0, z };
  const petit = (act, t, nom) => '<button type="button" class="btn sm ghost" data-act="' + act + '" aria-label="' + nom + '">' + t + '</button>';
  $('#ed-cmp').innerHTML = '<div class="ed-cmp-o">' + (caps.length > 1 ? caps.map((c, k) => '<button type="button" class="chip-f" data-act="ed-cmp-cap" data-k="' + k + '">Capture ' + (k + 1) + (PARTIES[c.partie] ? ' · ' + esc(PARTIES[c.partie]) : '') + '</button>').join('') : '')
    + '<span class="ed-cmp-zoom">' + petit('ed-cmp-moins', '−', 'Réduire la capture') + '<span id="ed-cmp-z" class="small"></span>' + petit('ed-cmp-plus', '+', 'Agrandir la capture') + '</span>' + petit('ed-cmp-fin', 'Terminer', 'Terminer la comparaison') + '</div>'
    + '<div id="ed-cmp-vue" tabindex="0" role="group" aria-label="Capture du match, à faire glisser"><img id="ed-cmp-img" alt="Capture du match"></div>'
    + '<div class="ed-cmp-n">' + petit('ed-cmp-prec', '‹', 'Ligne précédente') + '<p id="ed-cmp-t" role="status"></p>' + petit('ed-cmp-suiv', '›', 'Ligne suivante') + '</div>';
  majComparaison(); zoomCmp(z); montrerCaptureCmp(0);
  $('#ed-cmp').scrollIntoView({ block: 'start' });
};
ACTIONS['ed-cmp-fin'] = () => { ED.cmp = null; majComparaison(); $('#ed-cmp').innerHTML = ''; $('#ed-e4').scrollIntoView({ block: 'start' }); };
ACTIONS['ed-cmp-cap'] = b => montrerCaptureCmp(+b.dataset.k);
ACTIONS['ed-cmp-moins'] = () => zoomCmp(ED.cmp.z - 0.5);
ACTIONS['ed-cmp-plus'] = () => zoomCmp(ED.cmp.z + 0.5);
ACTIONS['ed-cmp-prec'] = () => { allerCmp(-1); };
ACTIONS['ed-cmp-suiv'] = () => { allerCmp(1); };
ACTIONS['ed-cmp-ok'] = () => {
  ED.lignes[ED.cmp.i].vu = true;
  const n = ED.lignes.length, reste = l => dansFiltre(l) && !l.vu;
  for (let k = 1; k < n; k++) { const i = (ED.cmp.i + k) % n; if (reste(ED.lignes[i])) { ED.cmp.i = i; majComparaison(); return; } }
  ACTIONS['ed-cmp-fin'](); toast('Comparaison terminée : ' + ED.lignes.filter(l => l.vu).length + ' ligne(s) conforme(s) sur ' + n + '.');
};
ACTIONS['ed-filtre'] = b => {
  UI.edFiltre = b.dataset.f; const t = $('#ed-table'); if (!t) return;
  t.className = 'lignes-t f-' + UI.edFiltre;
  document.querySelectorAll('#ed-filtre .chip-f').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
};
function editeurHtmlSB() {
  const d = ED.lock ? ' disabled' : '';
  let h = (ED.statut !== 'Brouillon' ? note('Match ' + ED.statut.toLowerCase() + (ED.valide_le ? ' le ' + fDT(ED.valide_le) : '') + (ED.statut === 'Validé' && ED.seuil_pct !== null && ED.seuil_pct !== undefined ? ' (seuil de membres confirmés à la validation : ' + ED.seuil_pct + ' %, gardé même si le réglage change)' : '') + (ED.motif ? '. Motif : ' + esc(ED.motif) : '') + (ED.lock ? '. Pour le modifier, repassez-le en brouillon.' : '.'), ED.statut === 'Validé' ? '' : 'a') : '');
  if (ED.demarrage) h += note('<b>Saisie de démarrage</b> : votre seule capture suffit, sans délai de 10 minutes. Les autres règles s’appliquent.');
  if (ED.type !== 'Libre') h += note(ED.jour_id ? '<b>Match du calendrier</b> : carte et début annoncé repris de la date. L’heure de fin doit tomber au plus ' + esc(PARAM.plage_fin_h) + ' h après le début annoncé, sinon le match est mis en attente.'
    : 'Début annoncé obligatoire : l’heure de fin doit tomber au plus ' + esc(PARAM.plage_fin_h) + ' h après, sinon le match est mis en attente.');
  if (ED.cr) { const n = id => { const mat = CX.parId[id]; return mat ? mat + ' ' + esc(CX.membres[mat].nom_gamer) : '—'; };
    h += note('<b>Match libre L-' + ED.cr.id + '</b> · début annoncé le ' + dateLoc(ED.cr.debut) + ' · organisateur ' + n(ED.cr.organisateur_id) + ' · HAAVK ' + n(ED.cr.resp_haavk_id) + ' · GTI ' + n(ED.cr.resp_gti_id)
      + '. L’heure de fin doit tomber dans l’heure qui suit le début annoncé ; chaque capture envoyée plus de ' + PARAM.delai_capture_min + ' min après l’heure de fin est rejetée seule à la validation.' + (ED.cr.statut === 'annule' ? ' <b>Créneau annulé.</b>' : '')); }
  h += '<section class="ed-etape" id="ed-e1">' + (ED.lock ? '' : '<h3 class="ed-h">1. Informations du match</h3>')
    + '<div class="grid-f"><div><label class="lab" for="e-saison">Saison</label><select id="e-saison"' + d + '>' + optSaisonsSB(ED.saison_id) + '</select></div>'
    + '<div><label class="lab" for="e-carte">Carte</label><select id="e-carte"' + d + '><option value="">Choisir…</option>' + cartesConnues().concat(ED.carte && cartesConnues().indexOf(ED.carte) < 0 ? [ED.carte] : []).concat(['Autre']).map(c => '<option' + (c === ED.carte ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></div>'
    + '<div><label class="lab" for="e-mode">Mode</label><input type="text" id="e-mode" value="' + esc(ED.mode) + '"' + d + '></div>'
    + (ED.type === 'Libre' ? '' : '<div><label class="lab" for="e-debut">Début annoncé (heure de Madagascar' + (ED.jour_id ? ', repris du calendrier' : ', à taper pour un match joué avant le calendrier') + ')</label><input type="datetime-local" id="e-debut" value="' + esc(ED.debut_annonce || '') + '"' + d + '></div>')
    + '<div><label class="lab" for="e-fin">Fin du match (heure lue sur la capture, heure de Madagascar)</label><input type="datetime-local" id="e-fin" value="' + esc(ED.fin) + '"' + d + '></div></div>'
    + '<label class="lab" for="e-notes">Notes</label><textarea id="e-notes" rows="2"' + d + '>' + esc(ED.notes) + '</textarea>' + suivantEtape(2) + '</section>';
  h += '<section class="ed-etape" id="ed-e2"><h3 class="ed-h">' + (ED.lock ? '' : '2. ') + 'Captures</h3><div class="thumbs" id="ed-thumbs"></div>'
    + (ED.lock ? '' : '<input type="file" id="e-files" accept="image/*" multiple><div class="row-btns"><button class="btn sm" type="button" data-act="ed-envoyer">Envoyer la ou les captures</button></div><p class="dim small" id="ed-info">Au-delà de 8 joueurs par faction, envoyez les deux captures (haut puis bas). L’heure d’envoi est notée par le serveur.</p>') + suivantEtape(3) + '</section>';
  if (!ED.lock) h += '<section class="ed-etape" id="ed-e3"><h3 class="ed-h">3. Lecture par claude.ai</h3><ol class="small"><li>Copiez le texte de consigne.</li><li>Dans claude.ai, nouvelle conversation : joignez la ou les captures, collez la consigne, envoyez.</li><li>Copiez toute la réponse de claude.ai et collez-la ci-dessous.</li></ol>'
    + '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="ed-consigne">Copier la consigne pour claude.ai</button></div><textarea id="e-consigne" rows="5" readonly hidden></textarea>'
    + '<label class="lab" for="e-coller">Réponse de claude.ai (ou lignes : faction, pseudo, puis 8 nombres)</label><textarea id="e-coller" rows="5" placeholder="{&quot;carte&quot;: …, &quot;lignes&quot;: […]}"></textarea><div class="row-btns"><button class="btn sm" type="button" data-act="ed-coller">Lire la réponse</button></div>'
    + htmlLecturesLibre() + suivantEtape(4) + '</section>';
  h += '<section class="ed-etape" id="ed-e4"><h3 class="ed-h">' + (ED.lock ? 'Participants' : '4. Joueurs HAAVK et GTI : vérifier chaque ligne avec la capture') + '</h3>'
    + '<div class="ed-filtre" id="ed-filtre" role="group" aria-label="Afficher les lignes">' + [['tous', 'Toutes'], ['HAAVK', 'HAAVK'], ['GTI', 'GTI'], ['verif', 'À vérifier']].map(f => '<button type="button" class="chip-f' + ((UI.edFiltre || 'tous') === f[0] ? ' on' : '') + '" data-act="ed-filtre" data-f="' + f[0] + '" aria-pressed="' + ((UI.edFiltre || 'tous') === f[0]) + '">' + f[1] + ' <b data-n="' + f[0] + '">0</b></button>').join('') + '</div>'
    + '<button type="button" class="btn sm ghost" id="ed-cmp-btn" data-act="ed-cmp-ouvrir" aria-controls="ed-cmp" hidden>Comparer avec la capture</button><div id="ed-cmp" hidden></div>'
    + '<div class="scroll"><table class="lignes-t f-' + (UI.edFiltre || 'tous') + '" id="ed-table">' + tableLignes(ED.lock) + '</table></div><button type="button" class="btn" id="ed-cmp-ok" data-act="ed-cmp-ok" hidden>Conforme, ligne suivante</button>';
  if (!ED.lock) h += '<div class="row-btns ed-lignes-btns"><button class="btn sm ghost" type="button" data-act="ed-ajout-ligne">Ajouter une ligne</button><button class="btn sm ghost" type="button" data-act="ed-vider">Effacer toutes les lignes</button></div>';
  h += suivantEtape(5) + '</section>';
  if (ED.reg.length) h += '<h3 style="margin-top:16px">Registre</h3><ul class="taches">' + ED.reg.map(r => '<li><span>' + esc(TYPES_REG[r.type] || r.type) + (r.detail ? ' : ' + esc(r.detail) : '') + '</span><span class="dim small nowrap">' + dateLoc(r.date) + '</span></li>').join('') + '</ul>';
  // Critères et motif tout en bas de la fenêtre (demande de Katana du 22/11/2026 : le cadre collé cachait le tableau).
  h += '<section class="ed-etape" id="ed-e5"><h3 class="ed-h">' + (ED.lock ? 'Critères du match' : '5. Corriger les erreurs et valider') + '</h3><div class="ctrl-box" id="ed-ctrl" aria-live="polite"></div>';
  h += '<label class="lab" for="e-motif">Motif (obligatoire pour mettre en attente, refuser, annuler ou repasser en brouillon)</label><textarea id="e-motif" rows="2"></textarea><div id="ed-err" class="err" role="alert"></div>'
    + (ED.lock ? '' : '<p class="dim small ed-fin">Quand tout est vert, touchez « Valider le match » en bas de la fenêtre.</p>') + '</section>';
  return (ED.lock ? '' : barreEtapes()) + h;
}
async function afficherCaptures() {
  const z = $('#ed-thumbs'); if (!z || !ED) return;
  majComparaison();
  if (!ED.caps.length) { z.innerHTML = '<p class="mute small">Aucune capture pour l’instant.</p>'; return; }
  const ST_C = { recue: 'reçue', retenue: 'retenue', refusee: 'refusée', ecartee: 'écartée', annulee: 'annulée' };
  const lim = Number(PARAM.delai_capture_min);
  z.innerHTML = ED.caps.map(c => {
    const d = ED.type === 'Libre' && !ED.demarrage ? minutesApres(ED.fin, c.envoyee_le) : null, retard = d !== null && d > lim && !c.exception && c.statut === 'recue';
    return '<figure style="margin:0"><a hidden target="_blank" rel="noopener" id="capl-' + c.id + '"><img id="capi-' + c.id + '" alt="Capture du match" style="width:220px;height:auto;max-height:none"></a><figcaption class="small dim">'
      + (ED.type === 'Libre' ? esc(nomEnvoyeur(c)) + ' · ' + esc(PARTIES[c.partie] || '') + '<br>' : '') + esc(ST_C[c.statut] || c.statut) + (c.motif ? ' (' + esc(c.motif) + ')' : '') + ' · envoyée le ' + dateLoc(c.envoyee_le)
      + (d !== null ? ' · ' + d + ' min après la fin' : '') + (c.exception ? '<br>retard accepté : ' + esc(c.exception) : '')
      + (retard ? '<br><span class="err">en retard : sera rejetée à la validation</span>' + (ED.lock ? '' : '<br><button class="btn sm ghost" type="button" data-act="ed-retard" data-id="' + c.id + '">Accepter le retard (échec technique prouvé)</button>') : '') + '</figcaption></figure>';
  }).join('');
  for (const c of ED.caps) {
    const { data } = await SB.storage.from('captures').createSignedUrl(c.chemin, 600);
    const a = $('#capl-' + c.id), i = $('#capi-' + c.id);
    if (data && data.signedUrl && a && i) { a.href = data.signedUrl; i.src = data.signedUrl; a.hidden = false; }
  }
}
async function sauverMatchSB(avecMessage) {
  const err = $('#ed-err'); if (err) err.textContent = '';
  const { data, error } = await SB.rpc('enregistrer_match', { p: docMatchSB() });
  if (error) { if (err) err.textContent = erreurRpc(error); else toast(erreurRpc(error), true); return false; }
  const neuf = !ED.dbid; ED.dbid = data; ED.modifie = false;
  if (neuf) { $('#modal-t').textContent = 'Match M-' + ED.dbid + ' · ' + ED.statut; majControles(); }
  if (avecMessage) toast('Brouillon enregistré.');
  return true;
}
async function envoyerCaptures() {
  const files = Array.from(($('#e-files') || {}).files || []);
  const info = $('#ed-info');
  if (!files.length) { toast('Choisissez d’abord la ou les captures.', true); return; }
  if (!ED.dbid && !(await sauverMatchSB(false))) return;
  info.textContent = 'Envoi en cours…';
  let n = 0;
  for (const f of files) {
    try {
      const img = await reduireImage(f, 2000, 0.88);
      const chemin = ED.dbid + '/' + Date.now() + '-' + n + '.jpg';
      const up = await SB.storage.from('captures').upload(chemin, img, { contentType: 'image/jpeg' });
      if (up.error) throw new Error(up.error.message);
      const r = await SB.from('captures').insert({ match_id: ED.dbid, chemin }).select().single();
      if (r.error) throw new Error(r.error.message);
      ED.caps.push(r.data); n++;
    } catch (e) { info.textContent = 'Envoi impossible : ' + e.message; break; }
  }
  if (n) {
    Object.assign(ED, envoiDepuis(ED.caps));
    info.textContent = n + ' capture(s) envoyée(s). Faites-les lire par claude.ai (étape 2).';
    $('#e-files').value = '';
    afficherCaptures(); majControles();
  }
}
function lireReponseClaude() {
  const t = v('e-coller'); if (!t) { toast('Collez d’abord la réponse de claude.ai.', true); return; }
  let r = null;
  try { r = JSON.parse(extraireJSON(t)); } catch (e) { r = null; }
  let n = 0, ign = [];
  if (r && Array.isArray(r.lignes)) n = remplirDepuisLecture(r, true);
  else {
    const p = L.parseLignes(t, '');
    p.lignes.forEach(l => { ED.lignes.push(l); n++; }); ign = p.erreurs;
  }
  ED.lignes.forEach(resoudreLigne);
  ED.modifie = true; redessinerLignes(); $('#e-coller').value = '';
  const pb = ED.lecture && ED.lecture.problemes.length ? ED.lecture.problemes : [];
  toast(n + ' ligne(s) ajoutée(s)' + (ign.length ? ', ' + ign.length + ' ignorée(s) : ' + ign[0] : pb.length ? '. ATTENTION : ' + pb[0] : '. Vérifiez chaque valeur avec la capture.'), !!ign.length || !n || !!pb.length);
}
// Remplir l'éditeur avec une lecture de claude.ai (objet JSON) ; renvoie le nombre de lignes ajoutées.
function remplirDepuisLecture(r, sansRedessin) {
  const val = x => (x === null || x === undefined || x === '' || isNaN(Number(x))) ? '' : Number(x);
  let n = 0;
  {
    (r.lignes || []).forEach(x => {
      const l = { faction: /gti/i.test(x.faction) ? 'GTI' : /haavk/i.test(x.faction) ? 'HAAVK' : '', pseudo: x.pseudo === null || x.pseudo === undefined ? '' : String(x.pseudo).trim() };
      L.STATS.forEach(s => { l[s.k] = val(x[s.k]); });
      // Une ligne sans pseudo lisible est gardée (le joueur compte dans l'effectif) : pseudo à recopier depuis la capture.
      if (l.pseudo && ED.lignes.some(e => L.normPseudo(e.pseudo) === L.normPseudo(l.pseudo) && e.faction === l.faction)) return;
      ED.lignes.push(l); n++;
    });
    const fin = L.normDT(r.fin || '');
    if (!ED.fin && L.validDT(fin)) { ED.fin = fin; $('#e-fin').value = fin; }
    if (!ED.carte && r.carte) { const c = cartesConnues().find(x => L.normPseudo(x) === L.normPseudo(r.carte)); ED.carte = c || String(r.carte); $('#e-carte').innerHTML = $('#e-carte').innerHTML + (c ? '' : '<option>' + esc(r.carte) + '</option>'); $('#e-carte').value = ED.carte; }
    if (!ED.mode && r.mode) { ED.mode = String(r.mode); $('#e-mode').value = ED.mode; }
  }
  ED.lectureR = r; ED.lecture = L.verifierLecture(r, ED.lignes);
  if (!sansRedessin) { ED.lignes.forEach(resoudreLigne); ED.modifie = true; redessinerLignes(); }
  return n;
}
async function deciderMatchSB(decision) {
  const err = $('#ed-err'); if (err) err.textContent = '';
  const motif = v('e-motif');
  if (decision !== 'valider' && !motif) { if (err) err.textContent = 'Écrivez le motif dans le champ « Motif ».'; const m = $('#e-motif'); if (m) m.focus(); return false; }
  if (decision === 'valider') {
    const R = reglesSite(), c = L.controlesMatch(matchCourant(), CX, saisonJS(saisonSB(ED.saison_id)), R);
    if (c.bloquants.length || c.attente.length) { err.textContent = 'Validation impossible : ' + (c.bloquants[0] || c.attente[0]); return false; }
  }
  if (decision === 'annuler' && !confirm('Annuler ce match pour tous les joueurs ? Ses statistiques ne compteront plus.')) return false;
  if (!ED.lock && !(await sauverMatchSB(false))) return false;
  const { error } = await SB.rpc('decider_match', { p_match: ED.dbid, p_decision: decision, p_motif: motif || null });
  if (error) { if (err) err.textContent = erreurRpc(error); return false; }
  toast({ valider: 'Match validé.', attente: 'Match mis en attente.', refuser: 'Match refusé (gardé avec le motif).', annuler: 'Match annulé.', brouillon: 'Match repassé en brouillon.' }[decision]);
  chargerCompteursAdmin().then(redessinerOnglets);
  const id = ED.dbid; ED.modifie = false; await ouvrirMatch(id);
  return false;
}
async function identifierLigneSB(i) {
  const l = ED.lignes[i], x = v('idf-' + i);
  if (!x) { toast('Choisissez le compte, ou « Non inscrit ».', true); return; }
  const { error } = await SB.rpc('identifier_ligne', { p_ligne: l.id, p_compte: x === '__ni' ? null : Number(x) });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Ligne identifiée : elle comptera pour les classements suivants.'); await ouvrirMatch(ED.dbid);
}
ACTIONS['m-nouveau'] = () => ouvrirMatch(null);
ACTIONS['m-ouvrir'] = b => ouvrirMatch(Number(b.dataset.id));
ACTIONS['ed-envoyer'] = () => envoyerCaptures();
ACTIONS['ed-consigne'] = () => modalConsigne();
ACTIONS['ed-coller'] = () => lireReponseClaude();
ACTIONS['ed-identifier'] = b => identifierLigneSB(+b.dataset.i);
ACTIONS['ed-ajout-ligne'] = () => { const l = { faction: '', pseudo: '' }; L.STATS.forEach(s => { l[s.k] = ''; }); resoudreLigne(l); ED.lignes.push(l); ED.modifie = true; redessinerLignes(); };
ACTIONS['ed-vider'] = b => { if (!b.dataset.ok) { b.dataset.ok = '1'; b.textContent = 'Confirmer : tout effacer'; return; } ED.lignes = []; ED.modifie = true; redessinerLignes(); b.dataset.ok = ''; b.textContent = 'Effacer toutes les lignes'; };
ACTIONS['ed-suppr-ligne'] = b => { ED.lignes.splice(+b.dataset.i, 1); ED.modifie = true; redessinerLignes(); };
async function modalConsigne() {
  try { await copierTexte(PROMPT_CLAUDE); toast('Consigne copiée : collez-la dans claude.ai avec la capture.'); }
  catch (e) { const z = $('#e-consigne'); if (z) { z.value = PROMPT_CLAUDE; z.hidden = false; z.focus(); z.select(); } toast('Copie automatique refusée : le texte est sélectionné sous le bouton, copiez-le à la main.', true); }
}
document.addEventListener('change', e => { if (e.target && e.target.id === 'ma-s') { UI.matchSaison = e.target.value; afficherMatchs(); } });

/* ----- Lot 3C : classements calculés sur les matchs validés et publiés dans Supabase ----- */
let PUBS = [], CLC = null;
function pubDepuisLigne(r) {
  const c = r.contenu || {};
  return Object.assign({}, c, { id: r.id, saison_id: r.saison_id, type: r.type === 'final' ? 'Final' : 'Provisoire', numero: r.numero, publie_le: isoLoc(r.publie_le), publie_le_iso: r.publie_le, coupure: isoLoc(r.coupure) });
}
// Règle de Katana du 22/12/2026 (migration 0097) : le classement publié reste figé, mais il montre les pseudos actuels.
// Le nom affiché est le pseudo du compte actif ; dans les classements publiés avant le 22/12/2026, « nom » était l'alias.
function pseudosActuels(pubs, actuels) {
  (pubs || []).forEach(p => ((p.contenu && p.contenu.categories) || []).forEach(c => [...(c.lignes || []), ...(c.laureats || [])].forEach(l => {
    const ps = (actuels && actuels[l.mat]) || l.pseudos; if (!ps || !ps.length) return;
    if (!l.alias) l.alias = l.nom;
    l.nom = ps[0]; if (l.pseudos) l.pseudos = ps;
  })));
  return pubs;
}
async function chargerPublic() {
  if (!SB) return;
  const copie = copieLire('classements');
  const [a, b, ps] = await Promise.all([
    avecDelai(SB.from('publications').select('*').order('publie_le', { ascending: false }), copie),
    avecDelai(SB.from('saisons').select('*').eq('active', true), copie),
    avecDelai(SB.rpc('pseudos_publies'), copie)
  ]);
  let pubs = a.data, saisons = b.data;
  if (a.error || b.error) {
    console.warn('Classements illisibles :', (a.error || b.error).message);
    const c = copieLire('classements');
    if (!c || PUBS.length) { if (PUBS.length) horsConnexion('classements'); return; }
    pubs = c.v.pubs; saisons = c.v.saisons; horsConnexion('classements');
  } else { pseudosActuels(pubs, !ps.error && ps.data); copieGarder('classements', { pubs: pubs || [], saisons: saisons || [] }); connexionRetrouvee('classements'); }
  PUBS = (pubs || []).map(pubDepuisLigne);
  const s = (saisons || [])[0] || null;
  PUB = { saison: s ? saisonJS(s) : null, pub: (s && PUBS.find(p => String(p.saison_id) === String(s.id))) || PUBS[0] || null };
}
function nomMat(mat) { const m = CX && CX.membres[mat]; return (m && m.nom_gamer) || mat; }
function pseudosMat(mat) { return CX ? CX.comptesList.filter(c => c.matricule === mat && c.statut !== 'remplace').map(c => c.pseudo) : []; }
function datePubDefaut(s, R) {
  const auj = now().slice(0, 10);
  const pr = L.publicationsPrevues(s, auj, 1, R)[0];
  if (pr) return pr;
  let d = auj; for (let k = 0; k < 7 && L.dow(d) !== R.publication_jour; k++) d = L.addDays(d, 1);
  return d;
}

TAB.classements = {
  shell: () => '<div class="panel"><div class="grid-f"><div><label class="lab" for="cl-s">Saison</label><select id="cl-s"></select></div>'
    + '<div><label class="lab" for="cl-type">Type</label><select id="cl-type"><option value="Provisoire">Provisoire</option><option value="Final">Final</option></select></div>'
    + '<div id="cl-date-z"><label class="lab" for="cl-date">Date de publication (un dimanche)</label><input type="date" id="cl-date"></div></div>'
    + '<p class="mute small" id="cl-coupure-txt"></p><div class="row-btns"><button class="btn" type="button" data-act="cl-calculer">Calculer le classement</button></div></div>'
    + '<div id="cl-res"></div><div class="panel"><h3>Classements publiés</h3><div id="cl-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div></div>',
  body: () => '',
  charger: initClassements
};
async function initClassements() {
  try { await chargerSaisons(); } catch (e) { $('#cl-res').innerHTML = note('Lecture impossible : ' + esc(e.message), 'r'); return; }
  const R = reglesSite();
  if (!SA.length) { $('#cl-res').innerHTML = note('Créez d’abord la saison (onglet « Saison »).', 'a'); return; }
  if (!UI.clSaison || !saisonSB(UI.clSaison)) UI.clSaison = (saisonActiveSB() || SA[0]).id;
  $('#cl-s').innerHTML = optSaisonsSB(UI.clSaison);
  $('#cl-type').value = UI.clType === 'Final' ? 'Final' : 'Provisoire';
  if (R) $('#cl-date').value = datePubDefaut(saisonJS(saisonSB(UI.clSaison)), R);
  majCoupureTxt(); afficherPubliees();
}
function parametresCalcul() {
  const R = reglesSite(), s = saisonJS(saisonSB(UI.clSaison)), type = v('cl-type') || 'Provisoire';
  if (type === 'Final') return { R, s, type, coupure: L.coupureFinale(s), lim: now(), datePub: L.publicationFinale(s, R), finVerif: L.finVerificationFinale(s, R) };
  const d = v('cl-date');
  return { R, s, type, datePub: d, coupure: L.validD(d) ? L.coupurePour(d, R) : null, lim: L.validD(d) ? L.coupurePour(d, R) : null };
}
function majCoupureTxt() {
  const z = $('#cl-coupure-txt'); if (!z) return;
  const R = reglesSite(); if (!R || !UI.clSaison) { z.textContent = ''; return; }
  const P = parametresCalcul();
  $('#cl-date-z').hidden = P.type === 'Final';
  z.innerHTML = P.type === 'Final'
    ? 'Classement final : tous les matchs validés terminés jusqu’au ' + fD(P.s.fin) + ' inclus ; vérification jusqu’au ' + fDT(P.finVerif) + ' ; publication prévue le ' + fD(P.datePub) + '. Les décisions comptent jusqu’à la publication.'
    : (P.coupure ? 'Coupure : <b>' + fDT(P.coupure) + '</b> (heure d’envoi de la capture). Vos matchs comptent s’ils sont validés avant la publication ; une ligne identifiée ou un match en attente tranché après la coupure compte pour le classement suivant.' : 'Choisissez la date de publication.');
}
function controleClassement(P, agg, cl) {
  const items = [], inclus = CX.matchsList.filter(m => L.matchDansClassement(m, P.s, { coupure: P.coupure, limiteDecisions: P.lim }));
  const pb = inclus.filter(m => L.controlesMatch(m, CX, P.s, P.R).bloquants.length);
  pb.forEach(m => items.push([false, m.id + ' est validé mais ne passe plus les contrôles : ' + L.controlesMatch(m, CX, P.s, P.R).bloquants.join(' ') + ' Repassez-le en brouillon pour corriger.', [m]]));
  if (!pb.length) items.push([true, 'Les ' + inclus.length + ' match(s) inclus passent les contrôles du cahier.']);
  items.push([agg.nbMatchs > 0, agg.nbMatchs ? agg.nbMatchs + ' match(s) compté(s).' : 'Aucun match validé à compter : rien à publier.']);
  const attente = CX.matchsList.filter(m => (m.statut === 'Brouillon' || m.statut === 'En attente') && L.validDT(m.fin) && m.fin < (P.coupure || '9'));
  if (attente.length) items.push([null, attente.length + ' match(s) en brouillon ou en attente, terminés avant la coupure, ne comptent pas : ' + attente.map(m => m.id).join(', ') + '.', attente]);
  const aid = inclus.reduce((n, m) => n + m.lignes.filter(l => l.res === 'à identifier').length, 0);
  if (aid) items.push([null, aid + ' ligne(s) « à identifier » dans les matchs comptés : elles ne comptent pas tant qu’elles ne sont pas identifiées.', inclus.filter(m => m.lignes.some(l => l.res === 'à identifier'))]);
  const actifs = {}; CX.comptesList.filter(c => c.statut === 'actif').forEach(c => { actifs[c.matricule] = (actifs[c.matricule] || 0) + 1; });
  const multi = Object.keys(actifs).filter(k => actifs[k] > 1);
  items.push([!multi.length, multi.length ? 'Plusieurs comptes actifs : ' + multi.join(', ') + '.' : 'Un seul compte actif par matricule.']);
  if (P.type === 'Final') {
    items.push([!!P.finVerif && now() >= P.finVerif, P.finVerif && now() >= P.finVerif ? 'Vérification de fin de saison terminée.' : 'Vérification de fin de saison en cours jusqu’au ' + fDT(P.finVerif) + ' : publication impossible avant.']);
    if (P.datePub && now().slice(0, 10) !== P.datePub) items.push([null, 'Publication prévue le ' + fD(P.datePub) + '.']);
    if (PUBS.some(p => String(p.saison_id) === String(P.s.id) && p.type === 'Final')) items.push([false, 'Le classement final de cette saison est déjà publié.']);
  } else {
    items.push([L.validD(P.datePub) && L.dow(P.datePub) === P.R.publication_jour, 'Publication un ' + JOURS[P.R.publication_jour].toLowerCase() + ' : ' + (L.validD(P.datePub) ? fD(P.datePub) : '—') + '.']);
    items.push([!!P.coupure && P.coupure <= now(), P.coupure && P.coupure <= now() ? 'Coupure passée (' + fDT(P.coupure) + ').' : 'Coupure pas encore passée : attendez le ' + fDT(P.coupure) + '.']);
    if (PUBS.some(p => String(p.saison_id) === String(P.s.id) && p.type === 'Provisoire' && p.coupure === P.coupure)) items.push([false, 'Un classement provisoire avec cette coupure est déjà publié.']);
  }
  items.push([true, 'Seuil BEST : médiane des matchs joués, arrondie au supérieur = ' + cl.seuil + '. Q1 du score moyen = ' + fN(cl.q1, 2) + '.' + (cl.hc && cl.hc.length ? ' Calculés sans les joueurs hors concours.' : '')]);
  if (cl.hc && cl.hc.length) {
    const titreHC = cl.cats.some(c => c.laureats.some(j => CX.membres[j.mat] && CX.membres[j.mat].hc));
    items.push([!titreHC, titreHC ? 'Un joueur hors concours est lauréat : anomalie, ne publiez pas.' : 'Hors concours (' + cl.hc.map(j => j.mat).join(', ') + ') : « HC » à la place du rang, lauréat d’aucun titre.']);
  }
  const co = cl.cats.filter(c => c.statut === 'Co-lauréats').map(c => c.label);
  if (co.length) items.push([true, 'Égalité parfaite en tête (co-lauréats) : ' + co.join(', ') + '.']);
  const vp = etatPseudosCl(P, cl);
  if (vp) items.push(vp);
  return items;
}
// Pseudos des joueurs en tête relus chez volsever entre le calcul et la publication (décision de Katana du
// 29/11/2026 : 1A seulement les joueurs en tête, co-lauréats compris ; 2 un pseudo différent remplace l'actuel ;
// 3 obligatoire avant de publier, sauf si volsever ne répond pas). Le calcul n'appelle jamais volsever.
// VP garde les résultats pour une même saison, un même type et une même coupure (jusqu'au rechargement de la page).
let VP = { cle: '', mats: {} };
const cleVP = P => P.s.id + '|' + P.type + '|' + P.coupure;
function matsEnTete(cl) {
  const l = [];
  cl.cats.forEach(c => c.laureats.forEach(j => { if (l.indexOf(j.mat) < 0 && !(CX.membres[j.mat] && CX.membres[j.mat].hc)) l.push(j.mat); }));
  return l;
}
function etatPseudosCl(P, cl) {
  const mats = matsEnTete(cl); if (!mats.length) return null;
  const r = VP.cle === cleVP(P) ? VP.mats : {}, reste = mats.filter(m => !r[m]);
  if (reste.length) return [false, 'Pseudos des joueurs en tête à vérifier chez volsever avant de publier : ' + reste.length + ' joueur(s), ' + reste.length + ' appel(s) (bouton « Vérifier les pseudos »).'];
  const ch = mats.filter(m => r[m].etat === 'change'), muets = mats.filter(m => r[m].etat === 'muet');
  if (muets.length) return [null, 'Pseudos vérifiés chez volsever, sauf pour ' + muets.map(m => m + (r[m].raison ? ' (' + r[m].raison + ')' : '')).join(', ') + ' : pseudo enregistré gardé, vous pouvez publier ou réessayer.' + (ch.length ? ' Changés : ' + ch.map(m => m + ' ' + r[m].avant + ' → ' + r[m].apres).join(', ') + '.' : '')];
  return [true, 'Pseudos des ' + mats.length + ' joueur(s) en tête vérifiés chez volsever' + (ch.length ? ' ; changés : ' + ch.map(m => m + ' ' + r[m].avant + ' → ' + r[m].apres).join(', ') + '.' : ', aucun changement.')];
}
const RAISON_VS = { introuvable: 'UID introuvable', quota: 'limite d’appels atteinte', delai: 'pas de réponse à temps', erreur: 'volsever indisponible' };
// Un match ouvert depuis le contrôle a pu changer : l'aperçu est recalculé dès que l'éditeur se ferme, jamais publié tel quel.
function editeurFerme() {
  if (CLC && UI.vue === 'admin' && UI.admVue === 'tab' && UI.tab === 'classements') { CLC = null; calculerClassement(); }
}
async function verifierPseudosCl(b) {
  if (!CLC) { toast('Calculez d’abord le classement.', true); return; }
  const { P, cl } = CLC, cle = cleVP(P);
  if (VP.cle !== cle) VP = { cle, mats: {} };
  // On ne relit que les joueurs pas encore vérifiés, ou sans réponse la dernière fois (économie des appels).
  const mats = matsEnTete(cl).filter(m => !VP.mats[m] || VP.mats[m].etat === 'muet');
  if (!mats.length) { toast('Pseudos déjà vérifiés pour ce classement.'); return; }
  b.disabled = true;
  for (let i = 0; i < mats.length; i++) {
    const mat = mats[i], c = CX.comptesList.find(x => x.matricule === mat && x.statut === 'actif');
    b.textContent = 'Vérification ' + (i + 1) + '/' + mats.length + '…';
    if (!c) { VP.mats[mat] = { etat: 'muet', raison: 'aucun compte actif' }; continue; }
    const { data, error } = await SB.functions.invoke('pseudo-volsever', { body: { verifier_pseudo_classement: Number(c.id) } });
    const x = data && data.pseudo_classement;
    if (error || !x) { VP.mats[mat] = { etat: 'muet', raison: await erreurFonction(data, error, 'vérification impossible') }; continue; }
    if (x.resultat !== 'trouve') { VP.mats[mat] = { etat: 'muet', raison: RAISON_VS[x.resultat] || x.resultat }; continue; }
    VP.mats[mat] = { etat: x.change ? 'change' : 'inchange', avant: x.avant, apres: x.apres };
  }
  const n = mats.filter(m => VP.mats[m].etat === 'change').length;
  toast(n ? n + ' pseudo(s) mis à jour : l’aperçu est recalculé.' : 'Vérification terminée.');
  await calculerClassement();
}
// Anomalies en évidence (priorité 6 de l'administration) : bilan en tête, ce qui bloque, ce qui reste à vérifier avec un
// bouton vers chaque match concerné, puis les contrôles réussis repliés. Les contrôles eux-mêmes ne changent pas.
function htmlControleCl(ctl) {
  const nb = (n, un, des) => n + ' ' + (n > 1 ? des : un);
  const blocs = ctl.filter(x => x[0] === false), averif = ctl.filter(x => x[0] === null), bons = ctl.filter(x => x[0] === true);
  const liste = (l, c) => '<ul>' + l.map(([, t, matchs]) => '<li class="' + c + '">' + esc(t)
    + (matchs ? '<div class="cl-ouvrir">' + matchs.map(m => '<button class="btn sm ghost" type="button" data-act="m-ouvrir" data-id="' + m.dbid + '">Ouvrir ' + esc(m.id) + '</button>').join('') + '</div>' : '') + '</li>').join('') + '</ul>';
  return '<div class="chk cl-ctl"><p class="cl-bilan ' + (blocs.length ? 'b' : averif.length ? 'w' : 'o') + '" role="status"><b>'
    + (blocs.length ? 'Publication bloquée : ' + nb(blocs.length, 'point à corriger', 'points à corriger') : averif.length ? 'Publication possible, mais ' + nb(averif.length, 'point à vérifier', 'points à vérifier') : 'Aucune anomalie') + '</b>'
    + (blocs.length && averif.length ? '<span>et ' + nb(averif.length, 'point à vérifier', 'points à vérifier') + '</span>' : '') + '</p>'
    + (blocs.length ? '<h4>À corriger</h4>' + liste(blocs, 'b') : '') + (averif.length ? '<h4>À vérifier</h4>' + liste(averif, 'w') : '')
    + (bons.length ? '<details><summary>' + nb(bons.length, 'contrôle réussi', 'contrôles réussis') + '</summary>' + liste(bons, 'o') + '</details>' : '') + '</div>';
}
async function calculerClassement() {
  const z = $('#cl-res'), R = reglesSite();
  if (!R) { z.innerHTML = note('Réglages de la ligue non chargés.', 'r'); return; }
  const P = parametresCalcul();
  if (!P.coupure) { z.innerHTML = note('Choisissez une date de publication.', 'a'); return; }
  z.innerHTML = '<p class="mute">Calcul en cours…</p>';
  try { await chargerContexte(P.s.id); await chargerPublic(); } catch (e) { z.innerHTML = note('Lecture impossible : ' + esc(e.message), 'r'); return; }
  const agg = L.agreger(CX, P.s, { coupure: P.coupure, limiteDecisions: P.lim });
  const cl = L.classer(agg, CX.membres, P.coupure);
  const ctl = controleClassement(P, agg, cl);
  CLC = { P, agg, cl, ctl };
  const numero = PUBS.filter(p => String(p.saison_id) === String(P.s.id) && p.type === 'Provisoire').length + 1;
  let h = '<div class="kpis">' + [[agg.nbMatchs, 'matchs comptés'], [cl.pop.length + (cl.hc && cl.hc.length ? ' + ' + cl.hc.length + ' HC' : ''), 'joueurs classés' + (cl.hc && cl.hc.length ? ' + hors concours' : '')], [cl.seuil, 'seuil BEST (matchs)'], [fN(cl.q1, 2), 'Q1 du score moyen']].map(([a, b]) => '<div class="kpi"><b>' + a + '</b><span>' + b + '</span></div>').join('') + '</div>';
  h += '<p class="mute">Aperçu du classement ' + (P.type === 'Final' ? 'final' : 'provisoire n° ' + numero) + ' de ' + esc(P.s.nom) + '.</p>';
  h += '<div class="panel"><h3>Contrôle avant publication</h3>' + htmlControleCl(ctl)
    + '<h3 style="margin-top:12px">Vérifications manuelles</h3><label class="coche"><input type="checkbox" id="cl-v1"><span>Les captures des matchs comptés ont été vérifiées.</span></label><label class="coche"><input type="checkbox" id="cl-v2"><span>Les réclamations en cours ont été traitées ou n’affectent pas ce classement.</span></label><label class="coche"><input type="checkbox" id="cl-v3"><span>La publication ne contient aucune donnée personnelle (seulement pseudos, alias, matricules et statistiques).</span></label>'
    + '<div class="row-btns">' + (matsEnTete(cl).length ? '<button class="btn ghost" type="button" data-act="cl-pseudos">Vérifier les pseudos (volsever)</button>' : '') + '<button class="btn" type="button" data-act="cl-publier"' + (ctl.some(([ok]) => ok === false) ? ' disabled' : '') + '>Publier ce classement</button><button class="btn ghost" type="button" data-act="cl-facebook">Texte pour Facebook</button></div></div>';
  const apercu = { type: P.type, seuil: cl.seuil, q1: cl.q1 };
  h += '<div class="cl-grid">' + contenuClassement(P, agg, cl).categories.map(c => carteCl(c, apercu, true)).join('') + '</div>';
  z.innerHTML = h;
}
function contenuClassement(P, agg, cl) {
  const R = P.R;
  return {
    saison: { id: P.s.id, nom: P.s.nom, debut: P.s.debut, fin: P.s.fin }, recours_jusqu: P.type === 'Final' ? null : L.addMinutes(now(), R.reclamation_h * 60),
    nb_matchs: agg.nbMatchs, nb_joueurs: cl.pop.length, nb_hc: (cl.hc || []).length, seuil: cl.seuil, q1: cl.q1,
    categories: cl.cats.map(c => ({ key: c.key, label: c.label, kind: c.kind, statut: c.statut,
      laureats: c.laureats.map(j => ({ mat: j.mat, nom: nomMat(j.mat), val: c.lignes.find(l => l.j === j).val })),
      lignes: c.lignes.map(l => Object.assign({ rang: l.rang, egal: l.egal, mat: l.j.mat, nom: nomMat(l.j.mat), alias: (CX.membres[l.j.mat] || {}).alias || '', pseudos: pseudosMat(l.j.mat), val: l.val, n: l.j.n }, l.hc ? { hc: true } : {})) }))
  };
}
// Version du site chargée (audit de décembre 2026, n° 15) : le classement est calculé par le code de la page ouverte.
// Avant de publier, on vérifie que js/regles.js et js/app.js n'ont pas changé en ligne depuis l'ouverture de la page
// (empreintes ETag ou date de modification, demandées sans télécharger les fichiers).
let VERSION_SITE = null;
async function empreinteSite() {
  try {
    const r = await Promise.all(['js/regles.js', 'js/app.js'].map(f => fetch(f, { method: 'HEAD', cache: 'no-store' })));
    if (r.some(x => !x.ok)) return null;
    const e = r.map(x => x.headers.get('etag') || x.headers.get('last-modified') || '');
    return e.every(Boolean) ? e.join('|') : null;
  } catch (e) { return null; }
}
async function publierClassementSB(b) {
  if (!CLC) return;
  const { P, agg, cl, ctl } = CLC;
  if (ctl.some(([ok]) => ok === false)) { toast('Contrôle non satisfait : corrigez les points en rouge avant de publier.', true); return; }
  if (!coche('cl-v1') || !coche('cl-v2') || !coche('cl-v3')) { toast('Cochez les trois vérifications manuelles avant de publier.', true); return; }
  const v = await empreinteSite();
  if (VERSION_SITE && v && v !== VERSION_SITE) { toast('Une nouvelle version du site est en ligne depuis l’ouverture de cette page : rechargez la page, puis refaites l’aperçu avant de publier.', true); return; }
  const averif = ctl.filter(([ok]) => ok === null).length;
  if (!confirm((averif ? averif + ' point(s) « À vérifier » restent signalés.\n\n' : '') + 'Publier ce classement ? Une fois publié, il ne peut plus être modifié ni supprimé.')) return;
  b.disabled = true;
  const { error } = await SB.from('publications').insert({ saison_id: P.s.id, type: P.type === 'Final' ? 'final' : 'provisoire', coupure: locISO(P.coupure), contenu: contenuClassement(P, agg, cl) });
  b.disabled = false;
  if (error) { toast('Publication impossible : ' + erreurRpc(error), true); return; }
  await chargerPublic();
  toast('Classement publié : il est visible sur la page Classements.');
  CLC = null; $('#cl-res').innerHTML = ''; afficherPubliees();
}
function afficherPubliees() {
  const z = $('#cl-liste'); if (!z) return;
  const l = PUBS.filter(p => !UI.clSaison || String(p.saison_id) === String(UI.clSaison));
  z.innerHTML = l.length ? '<ul class="taches">' + l.map(p => '<li><span>' + esc(libPub(p)) + ' · ' + p.nb_matchs + ' match(s), ' + nbClasses(p) + '</span><button class="btn sm ghost" type="button" data-act="cl-fb-pub" data-id="' + p.id + '">Texte pour Facebook</button></li>').join('') + '</ul>' : '<p class="mute small">Aucun classement publié pour cette saison.</p>';
}
function texteFacebook(p) {
  const l = ['LEAGUE UV · ' + (p.type === 'Final' ? 'CLASSEMENT FINAL' : 'CLASSEMENT PROVISOIRE N° ' + p.numero), (p.saison ? p.saison.nom + ' · ' : '') + 'matchs jusqu’au ' + fDT(p.coupure), ''];
  p.categories.forEach(c => { l.push(c.label + ' : ' + (c.laureats.length ? c.laureats.map(x => x.nom).join(' et ') + ' (' + fV(c.kind, c.laureats[0].val) + ')' + (c.laureats.length > 1 ? ', co-lauréats' : '') : 'aucun joueur éligible')); });
  l.push('', p.type === 'Final' ? 'Félicitations à tous les participants.' : 'Réclamations en message privé à l’administration jusqu’au ' + fDT(p.recours_jusqu) + '.', '', '#LeagueUV #DeltaForceMobile #DeltaForceMadagascar');
  return l.join('\n');
}
ACTIONS['cl-calculer'] = () => calculerClassement();
ACTIONS['cl-publier'] = b => publierClassementSB(b);
ACTIONS['cl-pseudos'] = b => verifierPseudosCl(b);
ACTIONS['cl-facebook'] = () => {
  if (!CLC || !CLC.agg.nbMatchs) { toast('Aucun classement calculé à résumer.', true); return; }
  const num = PUBS.filter(p => String(p.saison_id) === String(CLC.P.s.id) && p.type === 'Provisoire').length + 1;
  modalTexte('Texte pour Facebook', 'Aperçu (publiez d’abord le classement pour qu’il soit officiel).', texteFacebook(Object.assign(contenuClassement(CLC.P, CLC.agg, CLC.cl), { type: CLC.P.type, numero: num, coupure: CLC.P.coupure })));
};
ACTIONS['cl-fb-pub'] = b => { const p = PUBS.find(x => String(x.id) === b.dataset.id); if (p) modalTexte('Texte pour Facebook', 'Texte du classement publié, à copier sur Facebook.', texteFacebook(p)); };
document.addEventListener('change', e => {
  const t = e.target; if (!t) return;
  if (t.id === 'cl-s') { UI.clSaison = t.value; const R = reglesSite(); if (R) $('#cl-date').value = datePubDefaut(saisonJS(saisonSB(UI.clSaison)), R); CLC = null; $('#cl-res').innerHTML = ''; majCoupureTxt(); afficherPubliees(); }
  else if (t.id === 'cl-type') { UI.clType = t.value; CLC = null; $('#cl-res').innerHTML = ''; majCoupureTxt(); }
  else if (t.id === 'cl-date') { CLC = null; $('#cl-res').innerHTML = ''; majCoupureTxt(); }
});

/* ----- Lot 4A : sanctions (jamais publiées) ----- */
const TYPES_SANC = { avertissement: 'Avertissement', suspension: 'Suspension', exclusion: 'Exclusion', retrait_statistiques: 'Statistiques d’un match retirées' };
// Tableau-guide du cahier (section 9) : Katana décide au cas par cas.
const GUIDE_SANC = [
  ['Comportement toxique prouvé, première fois', 'avertissement'], ['Comportement toxique répété', 'suspension'],
  ['Capture falsifiée', 'suspension'], ['Deux comptes d’une même personne dans un même match, ou compte prêté', 'retrait_statistiques'],
  ['Compte d’un ami inscrit comme le sien', 'suspension'], ['Farming ou entente pour manipuler un match', 'exclusion'],
  ['Récidive après une suspension', 'exclusion'], ['Divulgation d’un litige, première fois', 'avertissement'],
  ['Divulgation répétée', 'suspension'], ['Divulgation qui nuit gravement à une personne', 'exclusion'], ['Autre', '']
];
let SANC = [];
function etatRecours(s) {
  if (s.statut === 'levee') return badge('Levée', 'o');
  if (s.conteste_le && !s.decision_recours) return badge('Contestée', 'a');
  if (s.decision_recours === 'maintenue') return badge('Maintenue', 'r');
  return new Date(s.recours_jusqu) > new Date() ? badge('Recours ouvert', 'a') : badge('Définitive', 'r');
}
function periodeSanc(s) {
  return s.type === 'suspension' ? 'du ' + dateLoc(s.debut) + ' au ' + dateLoc(s.fin) : 'le ' + dateLoc(s.debut);
}
TAB.sanctions = {
  shell: () => '<div class="row-btns" style="margin:0 0 12px"><button class="btn" type="button" data-act="sa2-nouvelle">Nouvelle sanction</button></div>' + note('Les sanctions ne sont jamais publiées (ni nom, ni motif). Le joueur reçoit le motif et peut contester dans le délai réglé (« Recours »).') + '<div id="sa2-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: afficherSanctions
};
async function afficherSanctions() {
  const z = $('#sa2-liste'); if (!z) return;
  const { data, error } = await SB.from('sanctions').select('*, membres(matricule, nom_gamer)').order('cree_le', { ascending: false });
  if (error) { z.innerHTML = note('Lecture impossible : ' + esc(error.message), 'r'); return; }
  SANC = data || [];
  if (!SANC.length) { z.innerHTML = note('Aucune sanction.'); return; }
  const joueurs = new Map(), maintenant = Date.now();
  for (const s of SANC) {
    if (!joueurs.has(s.membre_id)) joueurs.set(s.membre_id, { membre: s.membres, actives: [], terminees: [] });
    const joueur = joueurs.get(s.membre_id);
    const terminee = s.statut === 'levee' || (s.type === 'suspension' && s.fin && Date.parse(s.fin) <= maintenant);
    (terminee ? joueur.terminees : joueur.actives).push(s);
  }
  const fiche = s => '<div class="card-l"><div class="t"><div><b>' + esc(TYPES_SANC[s.type]) + '</b>'
    + '<div class="small dim">' + periodeSanc(s) + (s.match_id ? ' · match M-' + s.match_id : '') + (s.categorie ? ' · ' + esc(s.categorie) : '') + '</div></div>' + etatRecours(s) + '</div>'
    + '<dl class="kv"><dt>Motif communiqué</dt><dd>' + esc(s.motif) + '</dd><dt>Recours</dt><dd>jusqu’au ' + dateLoc(s.recours_jusqu) + '</dd>'
    + (s.contestation ? '<dt>Contestation</dt><dd>' + esc(s.contestation) + ' <span class="dim small">(' + dateLoc(s.conteste_le) + ')</span></dd>' : '')
    + (s.motif_recours ? '<dt>Décision</dt><dd>' + esc(s.motif_recours) + ' <span class="dim small">(' + dateLoc(s.recours_decide_le) + ')</span></dd>' : '') + '</dl>'
    + (s.statut === 'active' ? '<div class="row-btns">' + (s.conteste_le && !s.decision_recours ? '<button class="btn sm" type="button" data-act="sa2-trancher" data-id="' + s.id + '">Trancher la contestation</button>' : '') + '<button class="btn sm ghost" type="button" data-act="sa2-lever" data-id="' + s.id + '">Lever la sanction</button></div>' : '')
    + '</div>';
  z.innerHTML = Array.from(joueurs.values()).sort((a, b) => Number(!!b.actives.length) - Number(!!a.actives.length))
    .map(({ membre, actives, terminees }) => {
      // Une suspension expirée peut encore faire l’objet d’une contestation.
      const enAttente = terminees.some(s => s.statut === 'active' && s.conteste_le && !s.decision_recours);
      return '<section class="sa-joueur"><h3>' + matTxt(membre && membre.matricule) + ' <span>' + esc(membre?.nom_gamer || '') + '</span></h3>'
        + (actives.length ? '<h4>Actives (' + actives.length + ')</h4>' + actives.map(fiche).join('') : '')
        + (terminees.length ? '<details' + (enAttente ? ' open' : '') + '><summary>Terminées (' + terminees.length + ')</summary>'
          + terminees.map(fiche).join('') + '</details>' : '') + '</section>';
    }).join('');
}
async function nouvelleSanction(opts) {
  opts = opts || {};
  const { data, error } = await SB.from('membres').select('id, matricule, nom_gamer, statut').not('matricule', 'is', null).order('matricule');
  if (error) { toast('Lecture impossible : ' + error.message, true); return; }
  const R = reglesSite(), auj = now().slice(0, 10), max = R ? L.addDays(auj, R.suspension_max_jours) : '';
  const h = '<label class="lab" for="sn-m">Membre</label><select id="sn-m"><option value="">Choisir…</option>' + (data || []).map(m => '<option value="' + m.id + '">' + esc(matTxt(m.matricule) + ' · ' + m.nom_gamer + (m.statut !== 'actif' ? ' (' + (STATUTS_MB[m.statut] || m.statut) + ')' : '')) + '</option>').join('') + '</select>'
    + '<label class="lab" for="sn-cat">Cas (tableau-guide du cahier)</label><select id="sn-cat"><option value="">Choisir…</option>' + GUIDE_SANC.map(([c, t]) => '<option value="' + esc(c) + '" data-t="' + t + '">' + esc(c) + '</option>').join('') + '</select>'
    + '<label class="lab" for="sn-type">Décision</label><select id="sn-type">' + Object.keys(TYPES_SANC).map(k => '<option value="' + k + '">' + TYPES_SANC[k] + '</option>').join('') + '</select>'
    + '<div id="sn-susp" hidden><label class="lab" for="sn-fin">Dernier jour de la suspension (inclus ; au plus tard le ' + fDc(max) + ')</label><input type="date" id="sn-fin" min="' + auj + '" max="' + max + '"></div>'
    + '<div id="sn-match" hidden><label class="lab" for="sn-mid">Numéro du match (M-…)</label><input type="number" id="sn-mid" min="1" inputmode="numeric"></div>'
    + '<label class="lab" for="sn-motif">Motif (communiqué au joueur)</label><textarea id="sn-motif" rows="3"></textarea>'
    + note('La décision s’applique tout de suite. Le joueur est averti dans « Mon compte » et peut contester pendant ' + (R ? R.recours_h : 48) + ' h. Fausse identité ou double inscription (compte supprimé, accès fermé) : à traiter à part, avec Claude.', 'a')
    + '<div id="a-err" class="err" role="alert"></div>';
  modal('Nouvelle sanction', h, [{ label: 'Annuler', cls: 'ghost' }, { label: 'Appliquer la décision', cls: 'danger', onClick: async () => {
    const type = v('sn-type'), p = { membre_id: Number(v('sn-m')), type, motif: v('sn-motif'), categorie: v('sn-cat') || null };
    if (!p.membre_id) return erreurA('Choisissez le membre.');
    if (!p.motif) return erreurA('Le motif est obligatoire : il est communiqué au joueur.');
    if (type === 'suspension') { p.fin_jour = v('sn-fin'); if (!L.validD(p.fin_jour)) return erreurA('Indiquez le dernier jour de la suspension.'); }
    if (type === 'retrait_statistiques') { p.match_id = Number(v('sn-mid')); if (!p.match_id) return erreurA('Indiquez le numéro du match.'); }
    if (!confirm('Appliquer cette décision maintenant ?')) return false;
    const { data: sid, error: e } = await SB.rpc('sanctionner', { p });
    if (e) return erreurA(erreurRpc(e));
    if (opts.dossier) { await SB.rpc('sanctionner_dossier', { p_sanction: sid, p_dossier: opts.dossier }); toast('Décision appliquée et liée au dossier n° ' + opts.dossier + '.'); chargerCompteursAdmin(); setTimeout(() => ouvrirDossier(opts.dossier), 0); return true; }
    toast('Décision appliquée. Le joueur est averti.'); chargerCompteursAdmin(); afficherSanctions(); return true;
  } }]);
  filtrerChoixMembre($('#sn-m'), data);
  const maj = () => { const t = v('sn-type'); $('#sn-susp').hidden = t !== 'suspension'; $('#sn-match').hidden = t !== 'retrait_statistiques'; };
  $('#sn-type').addEventListener('change', maj);
  $('#sn-cat').addEventListener('change', e => { const o = e.target.selectedOptions[0]; if (o && o.dataset.t) { $('#sn-type').value = o.dataset.t; maj(); } });
}
function deciderSanctionUI(id, decision) {
  const s = SANC.find(x => String(x.id) === String(id)); if (!s) return;
  const h = (decision === 'trancher' ? '<p><b>Contestation :</b> ' + esc(s.contestation) + '</p><div class="choix"><label><input type="radio" name="sd" value="maintenir" checked> Maintenir la décision</label><label><input type="radio" name="sd" value="lever"> Lever la sanction (matchs recomptés)</label></div>'
    : note('Lever la sanction : ses effets s’arrêtent et les matchs concernés sont recomptés.' + (s.type === 'exclusion' ? ' Le membre redevient actif avec sa période et son compte d’avant.' : ''), 'a'))
    + '<label class="lab" for="sd-motif">Motif (communiqué au joueur)</label><textarea id="sd-motif" rows="2"></textarea><div id="a-err" class="err" role="alert"></div>';
  modal(decision === 'trancher' ? 'Trancher la contestation' : 'Lever la sanction', h, [{ label: 'Annuler', cls: 'ghost' }, { label: 'Enregistrer', onClick: async () => {
    const d = decision === 'trancher' ? (document.querySelector('input[name="sd"]:checked') || {}).value : 'lever';
    if (!v('sd-motif')) return erreurA('Le motif est obligatoire.');
    const { error } = await SB.rpc('decider_sanction', { p_sanction: s.id, p_decision: d, p_motif: v('sd-motif') });
    if (error) return erreurA(erreurRpc(error));
    toast(d === 'lever' ? 'Sanction levée.' : 'Décision maintenue.'); chargerCompteursAdmin(); afficherSanctions(); return true;
  } }]);
}
ACTIONS['sa2-nouvelle'] = () => nouvelleSanction();
ACTIONS['sa2-trancher'] = b => deciderSanctionUI(b.dataset.id, 'trancher');
ACTIONS['sa2-lever'] = b => deciderSanctionUI(b.dataset.id, 'lever');

/* Mon compte : mes sanctions et contestation */
const lireMesSanctions = () => lectureGardee('sanctions', () => SB.from('sanctions').select('id, type, motif, debut, fin, match_id, recours_jusqu, contestation, conteste_le, statut, decision_recours, motif_recours').order('debut', { ascending: false }), { membre: true });
async function afficherMesSanctions() {
  const z = $('#mes-sanctions'); if (!z || !SB) return;
  const { data, error } = await lireMesSanctions();
  if (error || !data || !data.length) { z.innerHTML = ''; return; }
  z.innerHTML = '<h3 style="margin-top:12px">Décisions de l’administration</h3>' + data.map(s => '<div class="card-l"><div class="t"><div><b>' + esc(TYPES_SANC[s.type]) + '</b><div class="small dim">' + periodeSanc(s) + (s.match_id ? ' · match M-' + s.match_id : '') + '</div></div>' + etatRecours(s) + '</div>'
    + '<p class="small">Motif : ' + esc(s.motif) + '</p>' + (s.contestation ? '<p class="small dim">Votre contestation : ' + esc(s.contestation) + '</p>' : '') + (s.motif_recours ? '<p class="small">Réponse : ' + esc(s.motif_recours) + '</p>' : '')
    + (s.statut === 'active' && !s.conteste_le && new Date(s.recours_jusqu) > new Date() ? '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="moi-contester" data-id="' + s.id + '">Contester (jusqu’au ' + dateLoc(s.recours_jusqu) + ')</button></div>' : '') + '</div>').join('');
}
function contesterUI(id) {
  modal('Contester la décision', '<div data-brouillon="contester-' + id + '"><p class="mute small">Expliquez à l’administration pourquoi vous contestez. Une seule contestation est possible, avant la fin du délai. La décision reste appliquée en attendant sa réponse.</p><label class="lab" for="ct-txt">Votre explication</label><textarea id="ct-txt" rows="4"></textarea><div id="ct-err" class="err" role="alert"></div></div>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Envoyer', onClick: async () => {
      const err = $('#ct-err'); err.textContent = '';
      if (!v('ct-txt')) { err.textContent = 'Écrivez votre explication.'; return false; }
      const { error } = await SB.rpc('contester_sanction', { p_sanction: Number(id), p_texte: v('ct-txt') });
      if (error) { err.textContent = erreurRpc(error); return false; }
      oublierBrouillon('contester-' + id); toast('Contestation envoyée à l’administration.'); afficherMesSanctions(); return true;
    } }]);
}
ACTIONS['moi-contester'] = b => contesterUI(b.dataset.id);

/* ----- Lot 4B : matchs en attente et litiges (confidentiel : Katana et les convoqués) ----- */
const ROLES_LIT = { organisateur: 'Organisateur', responsable: 'Responsable', joueur: 'Joueur concerné', temoin: 'Témoin' };
const DECISIONS_LIT = { capture_retenue: 'Vraie capture retenue, match validé', match_refuse: 'Match refusé (gardé, non compté)', match_annule: 'Match annulé pour tous' };
const ST_DOS = { ouvert: 'En cours', tranche: 'Tranché', archive: 'Archivé' };
const PROMPT_SYNTHESE = 'Tu rédiges la synthèse d’un dossier de litige de la LEAGUE UV (ligue communautaire de Delta Force Mobile, Madagascar). Le dossier complet suit.\nUtilise uniquement ce qui est écrit dans le dossier : n’invente rien, ne juge pas, garde les matricules (DFMM-…) et les heures.\nPlan, en français simple :\n1. Faits constatés.\n2. Témoignages : qui a dit quoi, avec l’heure du message d’origine.\n3. Participants consultés.\n4. Décision et motif.\n5. Sanction éventuelle et motif.\n6. Délai de recours et suppression des captures écartées.\nRéponds seulement avec la synthèse, en texte simple, sans tableau.';
let DL = null;
function echeanceDossier(d, R) {
  const fin = d.matchs && d.matchs.fin;
  if (!fin || !R) return null;
  const limite = Date.parse(fin) + R.attente_h * 3600000;
  return Number.isFinite(limite) ? limite : null;
}
function actualiserDelais(grille) {
  if (!grille.isConnected) return;
  const maintenant = Date.now();
  let prochain = Infinity;
  for (const el of grille.querySelectorAll('[data-limite]')) {
    const reste = Number(el.dataset.limite) - maintenant;
    const minutes = Math.ceil(reste / 60000);
    const h = Math.floor(minutes / 60), m = minutes % 60;
    el.textContent = reste <= 0 ? 'Délai dépassé' : 'Reste ' + (h ? h + ' h ' : '') + (m ? m + ' min' : '');
    el.closest('article').classList.toggle('li-retard', reste <= 0);
    if (reste > 0) prochain = Math.min(prochain, reste % 60000 || 60000);
  }
  if (Number.isFinite(prochain)) setTimeout(() => actualiserDelais(grille), prochain);
}
TAB.litiges = {
  shell: () => note('Un dossier s’ouvre tout seul quand un match passe « en attente ». Tout est confidentiel : seuls vous et les personnes convoquées voyez un dossier.') + '<div id="li-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: afficherDossiers
};
async function afficherDossiers() {
  const z = $('#li-liste'); if (!z) return;
  const { data, error } = await SB.from('dossiers').select('*, matchs(id, fin, carte, statut, motif), convocations(id, confirme_le)').order('ouvert_le', { ascending: false });
  if (error) { z.innerHTML = note('Lecture impossible : ' + esc(error.message), 'r'); return; }
  const R = reglesSite();
  if (!data?.length) { z.innerHTML = note('Aucun dossier. Un dossier s’ouvre quand vous mettez un match « en attente ».'); return; }
  // Les dossiers ouverts sans échéance suivent ceux à trancher, avant l’historique.
  const fiches = data.map(d => ({ d, ouvert: d.statut === 'ouvert', limite: echeanceDossier(d, R) }));
  fiches.sort((a, b) => {
    if (a.ouvert !== b.ouvert) return a.ouvert ? -1 : 1;
    if (!a.ouvert || a.limite === b.limite) return 0;
    return (a.limite ?? Infinity) - (b.limite ?? Infinity);
  });
  z.innerHTML = '<div class="ma-grille">' + fiches.map(({ d, ouvert, limite }) => {
    const conv = d.convocations || [], conf = conv.filter(c => c.confirme_le).length;
    const qualification = d.est_litige ? 'Litige' : d.est_litige === false ? 'Sans litige' : 'À qualifier';
    return '<article class="card-l"><div class="t"><b>Dossier n° ' + d.id + '</b>'
      + badge(ST_DOS[d.statut], ouvert ? 'a' : d.statut === 'tranche' ? 'g' : 'o') + '</div>'
      + '<div>M-' + d.match_id + (d.matchs?.carte ? ' · ' + esc(d.matchs.carte) : '') + ' · ' + qualification + '</div>'
      + (ouvert ? '<div class="li-delai">' + (limite == null ? 'Échéance inconnue'
        : '<strong data-limite="' + limite + '"></strong>Échéance · ' + dateLoc(new Date(limite).toISOString())) + '</div>' : '')
      + '<div class="small mute">Ouvert le ' + dateLoc(d.ouvert_le) + '</div>'
      + '<div class="small">' + (conv.length ? 'Convocations confirmées · ' + conf + '/' + conv.length : 'Aucune convocation') + '</div>'
      + '<button class="btn sm ghost" type="button" data-act="li-ouvrir" data-id="' + d.id + '" aria-label="Ouvrir le dossier n° ' + d.id + '">Ouvrir le dossier</button></article>';
  }).join('') + '</div>';
  actualiserDelais(z.firstElementChild);
}
async function chargerDossier(id) {
  const [a, b] = await Promise.all([
    SB.from('dossiers').select('*, matchs(*), convocations(*, membres(matricule, nom_gamer)), messages_litige(*, membres(matricule, nom_gamer))').eq('id', id).single(),
    SB.from('sanctions').select('*, membres(matricule, nom_gamer)').eq('dossier_id', id)
  ]);
  if (a.error) throw new Error(a.error.message);
  const d = a.data;
  const caps = await SB.from('captures').select('*').eq('match_id', d.match_id).order('envoyee_le');
  return { d, sanctions: (b.data || []), caps: caps.data || [] };
}
function auteurMsg(x, moi) {
  if (!x.membre_id) return 'L’administration';
  if (moi && x.membre_id === moi) return 'Vous';
  return x.membres ? matTxt(x.membres.matricule) + ' ' + (x.membres.nom_gamer || '') : 'Participant convoqué';
}
async function ouvrirDossier(id) {
  try { DL = await chargerDossier(id); } catch (e) { toast('Ouverture impossible : ' + e.message, true); return; }
  rendreDossier();
}
function rendreDossier() {
  const { d, sanctions, caps } = DL, R = reglesSite(), ouvert = d.statut === 'ouvert';
  const m = d.matchs || {};
  const limite = echeanceDossier(d, R);
  const lim = limite == null ? null : new Date(limite).toISOString();
  let h = '<dl class="kv"><dt>Ouvert le</dt><dd>' + dateLoc(d.ouvert_le) + '</dd><dt>Match</dt><dd>M-' + d.match_id + ' · fin ' + dateLoc(m.fin) + ' · ' + esc(m.carte || '—') + ' · ' + esc(ST_MATCH[m.statut] || m.statut || '') + (m.motif ? ' · ' + esc(m.motif) : '') + '</dd>'
    + (ouvert && lim ? '<dt>À trancher avant</dt><dd>' + dateLoc(lim) + '</dd>' : '') + '<dt>État</dt><dd>' + esc(ST_DOS[d.statut]) + '</dd></dl>'
    + (ouvert ? '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="li-match" data-id="' + d.match_id + '">Ouvrir le match (corriger les lignes)</button></div>' : '');
  // Qualification et faits
  h += '<h3 style="margin-top:14px">Qualification</h3>' + (ouvert
    ? '<div class="choix"><label><input type="radio" name="li-q" value="oui"' + (d.est_litige === true ? ' checked' : '') + '> Litige (capture contradictoire ou falsifiée, fraude)</label><label><input type="radio" name="li-q" value="non"' + (d.est_litige === false ? ' checked' : '') + '> Pas un litige (simple problème)</label></div>'
      + '<label class="lab" for="li-faits">Faits constatés</label><textarea id="li-faits" rows="3">' + esc(d.faits || '') + '</textarea><div class="row-btns"><button class="btn sm ghost" type="button" data-act="li-qualifier">Enregistrer</button></div>'
    : '<p>' + (d.est_litige ? 'Litige' : d.est_litige === false ? 'Pas un litige' : 'Non qualifié') + (d.faits ? ' · ' + esc(d.faits) : '') + '</p>');
  // Captures
  const ST_C = { recue: 'reçue', retenue: 'retenue', refusee: 'refusée', ecartee: 'écartée' };
  h += '<h3 style="margin-top:14px">Captures reçues</h3>' + (caps.length ? '<div class="thumbs">' + caps.map(c => '<figure style="margin:0"><a hidden target="_blank" rel="noopener" id="dcl-' + c.id + '"><img id="dci-' + c.id + '" alt="Capture" style="width:200px;height:auto;max-height:none"></a><figcaption class="small">'
    + (ouvert && (c.statut === 'recue' || c.statut === 'retenue') ? '<label><input type="radio" name="li-cap" value="' + c.id + '"> vraie capture</label><br>' : '') + esc(ST_C[c.statut] || c.statut) + ' · envoyée le ' + dateLoc(c.envoyee_le) + '</figcaption></figure>').join('') + '</div>' : '<p class="mute small">Aucune capture.</p>');
  // Convocations
  const conv = d.convocations || [];
  h += '<h3 style="margin-top:14px">Personnes convoquées</h3>' + (conv.length ? '<ul class="taches">' + conv.map(c => {
    const limC = R ? new Date(new Date(c.convoque_le).getTime() + R.convocation_h * 3600000).toISOString() : null;
    return '<li><span>' + esc(ROLES_LIT[c.role]) + ' : ' + matTxt(c.membres && c.membres.matricule) + ' ' + esc((c.membres && c.membres.nom_gamer) || '') + '</span><span class="small nowrap ' + (c.confirme_le ? 'dim' : 'err') + '">' + (c.confirme_le ? 'réception confirmée le ' + dateLoc(c.confirme_le) : 'à confirmer avant le ' + dateLoc(limC)) + '</span></li>';
  }).join('') + '</ul>' : '<p class="mute small">Personne n’est convoqué.</p>')
    + (ouvert ? '<div class="grid-f"><div><label class="lab" for="li-mb">Convoquer un membre</label><select id="li-mb"><option value="">Chargement…</option></select></div><div><label class="lab" for="li-role">Rôle</label><select id="li-role">' + Object.keys(ROLES_LIT).map(k => '<option value="' + k + '">' + ROLES_LIT[k] + '</option>').join('') + '</select></div></div><div class="row-btns"><button class="btn sm ghost" type="button" data-act="li-convoquer">Convoquer</button></div>' : '');
  // Discussion
  const msgs = (d.messages_litige || []).slice().sort((x, y) => String(x.cree_le).localeCompare(String(y.cree_le)));
  h += '<h3 style="margin-top:14px">Discussion</h3>' + (msgs.length ? '<ul class="taches">' + msgs.map(x => '<li><span><b>' + esc(auteurMsg(x)) + '</b> : ' + esc(x.texte) + '</span><span class="dim small nowrap">' + dateLoc(x.cree_le) + '</span></li>').join('') + '</ul>' : '<p class="mute small">Aucun message.</p>')
    + (ouvert ? '<label class="lab" for="li-msg">Votre message</label><textarea id="li-msg" rows="2"></textarea><div class="row-btns"><button class="btn sm ghost" type="button" data-act="li-ecrire">Envoyer</button></div>' : '<p class="mute small">Discussion fermée.</p>');
  // Sanctions liées
  h += '<h3 style="margin-top:14px">Sanctions liées</h3>' + (sanctions.length ? '<ul class="taches">' + sanctions.map(s => '<li><span>' + esc(TYPES_SANC[s.type]) + ' · ' + matTxt(s.membres && s.membres.matricule) + ' · ' + esc(s.motif) + '</span>' + etatRecours(s) + '</li>').join('') + '</ul>' : '<p class="mute small">Aucune.</p>')
    + (d.statut !== 'archive' ? '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="li-sanctionner">Sanctionner un joueur</button></div>' : '');
  // Décision
  if (ouvert) h += '<h3 style="margin-top:14px">Décision</h3><div class="choix">' + Object.keys(DECISIONS_LIT).map(k => '<label><input type="radio" name="li-dec" value="' + k + '"> ' + DECISIONS_LIT[k] + '</label>').join('') + '</div>'
    + '<label class="lab" for="li-motif">Motif de la décision</label><textarea id="li-motif" rows="2"></textarea>' + note('« Vraie capture retenue » : choisissez la capture ci-dessus et vérifiez d’abord les lignes du match. La discussion se fermera.', 'a')
    + '<div class="row-btns"><button class="btn" type="button" data-act="li-trancher">Trancher le dossier</button></div>';
  else h += '<h3 style="margin-top:14px">Décision</h3><p>' + esc(DECISIONS_LIT[d.decision] || '') + ' · ' + dateLoc(d.decide_le) + (d.motif_decision ? '<br>Motif : ' + esc(d.motif_decision) : '') + '</p>';
  // Captures écartées
  if (!ouvert) {
    const nbE = caps.filter(c => c.statut === 'ecartee').length;
    h += '<h3 style="margin-top:14px">Captures écartées</h3>' + (d.captures_supprimees_le ? '<p class="small">Supprimées le ' + dateLoc(d.captures_supprimees_le) + '.</p>' : nbE ? '<p class="small">' + nbE + ' capture(s) écartée(s) : à supprimer (tout de suite sans sanction, après le délai de recours avec sanction).</p><div class="row-btns"><button class="btn sm ghost" type="button" data-act="li-supprimer">Supprimer les captures écartées</button></div>' : '<p class="mute small">Aucune.</p>');
  }
  // Synthèse
  if (d.statut === 'tranche') h += '<h3 style="margin-top:14px">Synthèse</h3><ol class="small"><li>Copiez le dossier complet.</li><li>Dans claude.ai, nouvelle conversation : collez-le et envoyez.</li><li>Relisez la synthèse, collez-la ci-dessous, puis validez : le dossier est archivé.</li></ol>'
    + '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="li-export">Copier le dossier pour claude.ai</button></div><textarea id="li-export-txt" rows="5" readonly hidden></textarea>'
    + '<label class="lab" for="li-syn">Synthèse relue</label><textarea id="li-syn" rows="5"></textarea><div class="row-btns"><button class="btn" type="button" data-act="li-synthese">Valider et archiver</button></div>';
  else if (d.statut === 'archive') h += '<h3 style="margin-top:14px">Synthèse validée</h3><p class="small">' + esc(d.synthese || '') + '</p><p class="dim small">Validée le ' + dateLoc(d.synthese_validee_le) + '.</p>';
  h += '<div id="li-err" class="err" role="alert"></div>';
  modal('Dossier n° ' + d.id + (d.est_litige ? ' · litige' : ''), h, [{ label: 'Fermer', cls: 'ghost', onClick: async () => { await afficherDossiers(); return true; } }], { large: true, mode: 'dossier' });
  if (ouvert) SB.from('membres').select('id, matricule, nom_gamer, statut').not('matricule', 'is', null).order('matricule').then(({ data }) => {
    const s = $('#li-mb'); if (s) s.innerHTML = '<option value="">Choisir…</option>' + (data || []).filter(x => !conv.some(c => c.membre_id === x.id)).map(x => '<option value="' + x.id + '">' + esc(matTxt(x.matricule) + ' · ' + x.nom_gamer) + '</option>').join('');
    filtrerChoixMembre(s, data);
  });
  caps.forEach(async c => { const { data } = await SB.storage.from('captures').createSignedUrl(c.chemin, 600); const a = $('#dcl-' + c.id), i = $('#dci-' + c.id); if (data && data.signedUrl && a && i) { a.href = data.signedUrl; i.src = data.signedUrl; a.hidden = false; } });
}
function exportDossier() {
  const { d, sanctions, caps } = DL, m = d.matchs || {}, R = reglesSite();
  const l = ['# Dossier de litige n° ' + d.id, '', 'Ouvert le ' + dateLoc(d.ouvert_le) + ' · match M-' + d.match_id + ' (fin ' + dateLoc(m.fin) + ', ' + (m.carte || 'carte inconnue') + ')', 'Qualification : ' + (d.est_litige ? 'litige' : d.est_litige === false ? 'pas un litige' : 'non qualifié'), '',
    '## Faits constatés', d.faits || '(non renseignés)', '', '## Matricules impliqués'];
  (d.convocations || []).forEach(c => l.push('- ' + ROLES_LIT[c.role] + ' : ' + matTxt(c.membres && c.membres.matricule) + ' ' + ((c.membres && c.membres.nom_gamer) || '') + ' (convoqué le ' + dateLoc(c.convoque_le) + (c.confirme_le ? ', réception confirmée le ' + dateLoc(c.confirme_le) : ', réception non confirmée') + ')'));
  l.push('', '## Captures reçues'); caps.forEach(c => l.push('- Capture ' + c.id + ' : envoyée le ' + dateLoc(c.envoyee_le) + ', ' + ({ recue: 'reçue', retenue: 'retenue', refusee: 'refusée', ecartee: 'écartée' }[c.statut] || c.statut)));
  l.push('', '## Témoignages (discussion)'); (d.messages_litige || []).slice().sort((x, y) => String(x.cree_le).localeCompare(String(y.cree_le))).forEach(x => l.push('- ' + dateLoc(x.cree_le) + ' · ' + auteurMsg(x) + ' : ' + x.texte));
  l.push('', '## Participants consultés'); (d.convocations || []).filter(c => c.confirme_le || (d.messages_litige || []).some(x => x.membre_id === c.membre_id)).forEach(c => l.push('- ' + matTxt(c.membres && c.membres.matricule)));
  l.push('', '## Décision', (DECISIONS_LIT[d.decision] || '') + ' le ' + dateLoc(d.decide_le) + '. Motif : ' + (d.motif_decision || ''));
  l.push('', '## Sanction éventuelle'); if (sanctions.length) sanctions.forEach(s => l.push('- ' + TYPES_SANC[s.type] + ' · ' + matTxt(s.membres && s.membres.matricule) + ' · motif : ' + s.motif + ' · recours jusqu’au ' + dateLoc(s.recours_jusqu))); else l.push('Aucune.');
  l.push('', '## Délai de recours et captures écartées', sanctions.length ? 'Captures écartées supprimées après le délai de recours (' + (R ? R.recours_h : 48) + ' h).' : 'Sans sanction : captures écartées supprimées tout de suite.');
  return PROMPT_SYNTHESE + '\n\n---\n\n' + l.join('\n');
}
async function actionDossier(nom, fn) {
  const err = $('#li-err'); if (err) err.textContent = '';
  const { error } = await fn();
  if (error) { if (err) err.textContent = erreurRpc(error); else toast(erreurRpc(error), true); return false; }
  if (nom) toast(nom);
  DL = await chargerDossier(DL.d.id); rendreDossier(); chargerCompteursAdmin(); return true;
}
ACTIONS['li-ouvrir'] = b => ouvrirDossier(Number(b.dataset.id));
ACTIONS['li-match'] = b => { fermerModal(); ouvrirMatch(Number(b.dataset.id)); };
ACTIONS['li-qualifier'] = () => { const q = (document.querySelector('input[name="li-q"]:checked') || {}).value; if (!q) { toast('Choisissez « litige » ou « pas un litige ».', true); return; } actionDossier('Qualification enregistrée.', () => SB.rpc('qualifier_dossier', { p_dossier: DL.d.id, p_litige: q === 'oui', p_faits: v('li-faits') })); };
ACTIONS['li-convoquer'] = () => { const mb = Number(v('li-mb')); if (!mb) { toast('Choisissez le membre à convoquer.', true); return; } actionDossier('Membre convoqué et averti.', () => SB.rpc('convoquer', { p_dossier: DL.d.id, p_membre: mb, p_role: v('li-role') })); };
ACTIONS['li-ecrire'] = () => { if (!v('li-msg')) return; actionDossier('', () => SB.rpc('ecrire_litige', { p_dossier: DL.d.id, p_texte: v('li-msg') })); };
ACTIONS['li-trancher'] = async () => {
  const dec = (document.querySelector('input[name="li-dec"]:checked') || {}).value, cap = Number((document.querySelector('input[name="li-cap"]:checked') || {}).value || 0);
  const err = $('#li-err'); err.textContent = '';
  if (!dec) { err.textContent = 'Choisissez la décision.'; return; }
  if (!v('li-motif')) { err.textContent = 'Le motif de la décision est obligatoire.'; return; }
  if (dec === 'capture_retenue') {
    if (!cap) { err.textContent = 'Choisissez la vraie capture.'; return; }
    try {
      await chargerSaisons(); await chargerContexte(DL.d.matchs.saison_id);
      const mm = CX.matchsList.find(x => x.dbid === DL.d.match_id), R = reglesSite();
      const c = L.controlesMatch(Object.assign({}, mm, { demarrage: true }), CX, saisonJS(saisonSB(mm.saison_id)), R);
      if (c.bloquants.length) { err.textContent = 'Le match ne passe pas les contrôles : ' + c.bloquants[0] + ' Corrigez ses lignes (« Ouvrir le match »).'; return; }
    } catch (e) { err.textContent = 'Contrôle impossible : ' + e.message; return; }
  }
  if (!confirm('Trancher ce dossier ? La discussion sera fermée.')) return;
  actionDossier('Dossier tranché. Les convoqués sont avertis.', () => SB.rpc('trancher_dossier', { p_dossier: DL.d.id, p_decision: dec, p_capture: cap || null, p_motif: v('li-motif') }));
};
ACTIONS['li-sanctionner'] = () => nouvelleSanction({ dossier: DL.d.id });
ACTIONS['li-export'] = async () => {
  const t = exportDossier();
  try { await copierTexte(t); toast('Dossier copié : collez-le dans claude.ai.'); }
  catch (e) { const z = $('#li-export-txt'); z.value = t; z.hidden = false; z.focus(); z.select(); toast('Copie automatique refusée : le texte est sélectionné, copiez-le à la main.', true); }
};
ACTIONS['li-synthese'] = () => { if (!v('li-syn')) { toast('Collez d’abord la synthèse relue.', true); return; } if (!confirm('Valider cette synthèse et archiver le dossier ?')) return; actionDossier('Synthèse validée, dossier archivé.', () => SB.rpc('valider_synthese', { p_dossier: DL.d.id, p_synthese: v('li-syn') })); };
ACTIONS['li-supprimer'] = async () => {
  const err = $('#li-err'); err.textContent = '';
  const { data, error } = await SB.rpc('captures_a_supprimer', { p_dossier: DL.d.id });
  if (error) { err.textContent = erreurRpc(error); return; }
  if (!confirm('Supprimer définitivement ' + (data || []).length + ' capture(s) écartée(s) ? Le registre et la synthèse restent.')) return;
  if ((data || []).length) { const r = await SB.storage.from('captures').remove(data); if (r.error) { err.textContent = 'Suppression impossible : ' + r.error.message; return; } }
  actionDossier('Captures écartées supprimées.', () => SB.rpc('noter_captures_supprimees', { p_dossier: DL.d.id }));
};

/* Mon compte : mes convocations (discussion confidentielle) */
const lireMesConvocations = id => lectureGardee('convocations', () => SB.from('convocations').select('*, dossiers(id, match_id, statut, ouvert_le, messages_litige(*))').eq('membre_id', id).order('convoque_le', { ascending: false }), { membre: true });
async function afficherMesConvocations() {
  const z = $('#mes-convocations'); if (!z || !SB || !DOS || !DOS.m) return;
  const { data, error } = await lireMesConvocations(DOS.m.id);
  if (error || !data || !data.length) { z.innerHTML = ''; return; }
  const R = reglesSite();
  z.innerHTML = '<h3 style="margin-top:12px">Mes convocations</h3>' + note('Confidentiel : ne divulguez ni la discussion, ni les témoignages, ni les captures. Vous pouvez dire que vous êtes convoqué et parler de ce qui vous concerne directement.', 'a')
    + data.map(c => { const d = c.dossiers || {}, ouvert = d.statut === 'ouvert', msgs = (d.messages_litige || []).slice().sort((x, y) => String(x.cree_le).localeCompare(String(y.cree_le)));
      const limC = R ? new Date(new Date(c.convoque_le).getTime() + R.convocation_h * 3600000).toISOString() : null;
      return '<div class="card-l"><div class="t"><div><b>Dossier n° ' + d.id + '</b> · match M-' + d.match_id + '<div class="small dim">' + esc(ROLES_LIT[c.role]) + ' · convoqué le ' + dateLoc(c.convoque_le) + '</div></div>' + badge(ouvert ? 'En cours' : 'Tranché', ouvert ? 'a' : 'o') + '</div>'
        + (c.confirme_le ? '<p class="small dim">Réception confirmée le ' + dateLoc(c.confirme_le) + '.</p>' : '<div class="row-btns"><button class="btn sm" type="button" data-act="moi-confirmer" data-id="' + d.id + '">Je confirme la réception' + (limC ? ' (avant le ' + dateLoc(limC) + ')' : '') + '</button></div>')
        + (msgs.length ? '<ul class="taches">' + msgs.map(x => '<li><span><b>' + esc(auteurMsg(x, DOS.m.id)) + '</b> : ' + esc(x.texte) + '</span><span class="dim small nowrap">' + dateLoc(x.cree_le) + '</span></li>').join('') + '</ul>' : '<p class="mute small">Aucun message.</p>')
        + (ouvert ? '<div data-brouillon="litige-' + d.id + '"><label class="lab" for="mc-' + d.id + '">Votre message à l’administration</label><textarea id="mc-' + d.id + '" rows="2"></textarea><div class="row-btns"><button class="btn sm ghost" type="button" data-act="moi-ecrire-lit" data-id="' + d.id + '">Envoyer</button></div></div>' : '<p class="mute small">Discussion fermée.</p>') + '</div>';
    }).join('');
}
ACTIONS['moi-confirmer'] = async b => { const { error } = await SB.rpc('confirmer_convocation', { p_dossier: Number(b.dataset.id) }); if (error) { toast(erreurRpc(error), true); return; } toast('Réception confirmée.'); afficherMesConvocations(); };
ACTIONS['moi-ecrire-lit'] = async b => { const t = v('mc-' + b.dataset.id); if (!t) return; const { error } = await SB.rpc('ecrire_litige', { p_dossier: Number(b.dataset.id), p_texte: t }); if (error) { toast(erreurRpc(error), true); return; } oublierBrouillon('litige-' + b.dataset.id); toast('Message envoyé.'); afficherMesConvocations(); };

/* ----- Titres et lots : lots débloqués par la cagnotte (migration 0028), un par un dans l'ordre officiel ----- */
let LOTS = [], LOTA = null;
TAB.lots = {
  shell: () => '<div class="row-btns" style="margin:0 0 12px;align-items:flex-end"><div style="min-width:220px"><label class="lab" for="lo2-s">Saison</label><select id="lo2-s"></select></div></div>'
    + note('Les lots sont débloqués par la cagnotte, un par un dans l’ordre officiel (page publique « Cagnotte / Don »). L’attribution reste réservée à l’administration. Un joueur reçoit au plus un lot, dans l’ordre de priorité du cahier ; des co-lauréats gardent le titre sans lot.', 'a')
    + '<div id="lo-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div><div id="lo-attr"></div>',
  body: () => '',
  charger: afficherLots
};
async function afficherLots() {
  const z = $('#lo-liste'), za = $('#lo-attr'); if (!z) return;
  try { await chargerSaisons(); } catch (e) { z.innerHTML = note('Lecture impossible : ' + esc(e.message), 'r'); return; }
  if (!SA.length) { z.innerHTML = note('Créez d’abord la saison (onglet « Saison »).', 'a'); return; }
  if (!UI.lotSaison || !saisonSB(UI.lotSaison)) UI.lotSaison = (saisonActiveSB() || SA[0]).id;
  $('#lo2-s').innerHTML = optSaisonsSB(UI.lotSaison);
  // Lots débloqués par la cagnotte → lots « confirmés » de la saison (avant la migration 0028 : aucun lot débloqué).
  const sy = await SB.rpc('synchroniser_lots_cagnotte', { p_saison: Number(UI.lotSaison) });
  const cagErr = sy.error ? note('Cagnotte pas encore installée (migration 0028) : aucun lot débloqué.', 'a') : '';
  const [a, b] = await Promise.all([
    SB.from('lots').select('*, membres(matricule, nom_gamer)').eq('saison_id', UI.lotSaison),
    SB.from('publications').select('*').eq('saison_id', UI.lotSaison).eq('type', 'final')
  ]);
  if (a.error) { z.innerHTML = note('Lecture impossible : ' + esc(a.error.message), 'r'); return; }
  LOTS = a.data || [];
  const lot = k => LOTS.find(x => x.categorie === k) || {};
  const nbDeb = LOTS.filter(x => x.confirme).length;
  z.innerHTML = cagErr + '<div class="panel"><h3>Lots de la saison</h3><p class="mute small">' + nbDeb + ' lot(s) débloqué(s) par la cagnotte (1 lot = 1 Pass Deluxe, ' + fAr(PARAM.cagnotte_valeur_lot || 0) + '). Seuls les lots débloqués sont attribués. Vous pouvez préciser le contenu de chaque lot.</p><div class="scroll"><table><thead><tr><th>Ordre</th><th>Distinction</th><th>Lot</th><th>Cagnotte</th></tr></thead><tbody>'
    + L.CATS.map(c => '<tr><td>' + c.prio + '</td><td><b>' + esc(c.label) + '</b></td><td><input type="text" id="lo-d-' + c.key + '" value="' + esc(lot(c.key).description || '') + '" aria-label="Lot ' + esc(c.label) + '"></td><td id="lo-c-' + c.key + '">' + (lot(c.key).confirme ? badge('Débloqué', 'g') : '<span class="dim">non débloqué</span>') + '</td></tr>').join('')
    + '</tbody></table></div><div class="row-btns"><button class="btn sm" type="button" data-act="lo-enregistrer">Enregistrer les lots</button></div></div>';
  // Attribution : sur le classement final publié (figé), sinon prévision sur les matchs validés.
  const pub = (b.data || [])[0] || null, sj = saisonJS(saisonSB(UI.lotSaison)), R = reglesSite();
  let cl, noms = {}, source;
  if (pub) {
    const ps = await SB.rpc('pseudos_publies'); pseudosActuels([pub], !ps.error && ps.data);
    cl = L.classementDepuisPublication(pub.contenu);
    (pub.contenu.categories || []).forEach(c => (c.lignes || []).forEach(l => { noms[l.mat] = l.nom; }));
    source = 'Classement final publié le ' + dateLoc(pub.publie_le) + '.';
  } else {
    try { await chargerContexte(UI.lotSaison); } catch (e) { za.innerHTML = note('Lecture impossible : ' + esc(e.message), 'r'); return; }
    const coupure = L.coupureFinale(sj);
    cl = L.classer(L.agreger(CX, sj, { coupure, limiteDecisions: now() }), CX.membres, coupure);
    source = 'Prévision : le classement final n’est pas encore publié (prévu le ' + (R ? fD(L.publicationFinale(sj, R)) : '—') + '). L’attribution s’enregistrera après sa publication.';
  }
  const nom = mat => noms[mat] || nomMat(mat);
  const dispo = {}; LOTS.filter(x => x.confirme).forEach(x => { dispo[x.categorie] = true; });
  const r = L.attribuerLots(cl, dispo);
  LOTA = { pub, r };
  const lotis = r.filter(x => x.beneficiaire).map(x => x.beneficiaire), unique = lotis.length === new Set(lotis).size;
  za.innerHTML = '<div class="panel"><h3>Attribution</h3><p class="mute small">' + esc(source) + '</p><div class="scroll"><table><thead><tr><th>Ordre</th><th>Distinction</th><th>Lot</th><th>Titre</th><th>Bénéficiaire du lot</th><th>Statut</th>' + (pub ? '<th>Remise</th>' : '') + '</tr></thead><tbody>'
    + r.map(x => { const l = lot(x.key);
      return '<tr><td>' + x.prio + '</td><td><b>' + esc(x.label) + '</b></td><td class="small">' + (x.lot ? esc(l.description || 'débloqué') : '<span class="dim">non débloqué</span>') + '</td>'
        + '<td class="small">' + (x.laureats.length ? x.laureats.map(m => esc(nom(m)) + ' <span class="dim">' + esc(m) + '</span>').join('<br>') : '<span class="dim">' + esc(x.statutTitre) + '</span>') + '</td>'
        + '<td class="small">' + (x.beneficiaire ? esc(nom(x.beneficiaire)) + ' <span class="dim">' + esc(x.beneficiaire) + '</span>' : '—') + '</td>'
        + '<td>' + badge(x.statut, x.statut.indexOf('Attribué') === 0 ? 'g' : x.statut === 'Non attribué' ? 'r' : 'o') + (x.explication ? '<div class="dim small">' + esc(x.explication) + '</div>' : '') + '</td>'
        + (pub ? '<td class="small">' + (l.remis_le ? 'remis le ' + dateLoc(l.remis_le) : l.beneficiaire_id ? '<button class="btn sm ghost" type="button" data-act="lo-remis" data-id="' + l.id + '">Marquer comme remis</button>' : '—') + '</td>' : '') + '</tr>';
    }).join('') + '</tbody></table></div>'
    + '<ul class="chk"><li class="' + (unique ? 'o' : 'b') + '">' + (unique ? 'Chaque joueur reçoit au plus un lot (' + lotis.length + ' lot(s) attribué(s)).' : 'Un joueur reçoit plusieurs lots : anomalie.') + '</li><li class="o">Ordre de priorité des 11 catégories et redistribution appliqués ; co-lauréats sans lot ; égalité entre bénéficiaires d’une redistribution : lot non attribué.</li></ul>'
    + (pub ? '<div class="row-btns"><button class="btn" type="button" data-act="lo-attribuer">Enregistrer l’attribution</button></div>' + (LOTS.some(x => x.attribue_le) ? '<p class="dim small">Dernière attribution enregistrée le ' + dateLoc(LOTS.filter(x => x.attribue_le).map(x => x.attribue_le).sort().pop()) + '.</p>' : '') : '') + '</div>';
}
ACTIONS['lo-enregistrer'] = async () => {
  // « confirme » n'est plus coché à la main : il vient de la cagnotte (synchroniser_lots_cagnotte).
  const lignes = L.CATS.map(c => ({ saison_id: Number(UI.lotSaison), categorie: c.key, description: v('lo-d-' + c.key) || null }))
    .filter(x => x.description || LOTS.some(l => l.categorie === x.categorie));
  const { error } = await SB.from('lots').upsert(lignes, { onConflict: 'saison_id,categorie' });
  if (error) { toast('Enregistrement impossible : ' + error.message, true); return; }
  await SB.from('journal').insert({ type: 'Lots', objet: (saisonSB(UI.lotSaison) || {}).nom, decision: 'Description des lots de la saison mise à jour' });
  toast('Lots enregistrés.'); afficherLots();
};
ACTIONS['lo-attribuer'] = async () => {
  if (!LOTA || !LOTA.pub) return;
  const res = LOTA.r.filter(x => x.lot).map(x => ({ categorie: x.key, beneficiaire_matricule: x.beneficiaire ? Number(String(x.beneficiaire).replace(/\D/g, '')) : null, statut: x.statut, explication: x.explication }));
  if (!confirm('Enregistrer l’attribution des ' + res.length + ' lot(s) débloqué(s) par la cagnotte ?')) return;
  const { data, error } = await SB.rpc('enregistrer_attribution', { p_publication: LOTA.pub.id, p_resultats: res });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Attribution enregistrée : ' + data + ' lot(s).'); afficherLots();
};
ACTIONS['lo-remis'] = async b => {
  if (!confirm('Marquer ce lot comme remis au bénéficiaire ?')) return;
  const { error } = await SB.rpc('marquer_lot_remis', { p_lot: Number(b.dataset.id) });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Lot marqué comme remis.'); afficherLots();
};
document.addEventListener('change', e => { if (e.target && e.target.id === 'lo2-s') { UI.lotSaison = e.target.value; afficherLots(); } });

/* ----- Cagnotte / Don (migration 0028, note de conception du 29/11/2026) ----- */
// Public : seulement les dons confirmés (code, nom affiché ou « Anonyme », montant) ; jamais de référence ni de numéro.
// Deux dons séparés depuis le 22/12/2026 (migration 0092) : « ligue » (lots des gagnants) et « communaute » (soutien, utilisation
// libre par l'administration ; en public, le nom choisi mais jamais le montant). Textes validés par Katana.
const DONS_POUR = {
  communaute: { nom: 'Communauté', titre: 'Soutenir la communauté', texte: 'Ce don soutient l’organisation et l’administration de DFMM Community. L’administration décide librement de son utilisation. Il ne finance pas les lots de la LEAGUE UV. Aucun remboursement.' },
  ligue: { nom: 'LEAGUE UV', titre: 'Donner à la LEAGUE UV', texte: 'Ce don finance les lots des gagnants de la LEAGUE UV.' }
};
const donsCommu = () => !!CAG && Array.isArray(CAG.soutiens);   // base pas encore à jour : cagnotte LEAGUE UV seulement
let CAG = null, CAG_ERR = '', CAG_PAGES = 1, CAG_DON = null;
const fAr = n => fN(n) + ' Ar';
// Ouverte seulement avec le numéro MVola de DFMM ET le titulaire du compte (migration 0029), pour éviter une erreur de destinataire.
function cagOuverte() { return PARAM.cagnotte_ouverte === true && /\d/.test(String(PARAM.cagnotte_numero_mvola || '')) && String(PARAM.cagnotte_titulaire_mvola || '').trim() !== ''; }
async function chargerCagnotte() {
  if (!SB) return;
  const { data, error } = await SB.rpc('cagnotte_publique');
  if (error) { CAG = null; CAG_ERR = error.message || 'indisponible'; } else { CAG = data || null; CAG_ERR = ''; }
  majBoutonDon();
}
// « ouverte » avant le vendredi 23 h 59, « grace » jusqu'au samedi 12 h, puis « fermee » (instants donnés par la base).
function etatCag() {
  if (!CAG || !CAG.saison || !CAG.fin_lots) return 'ouverte';
  const t = Date.now();
  if (t < new Date(CAG.fin_lots).getTime()) return 'ouverte';
  return CAG.fin_grace && t < new Date(CAG.fin_grace).getTime() ? 'grace' : 'fermee';
}
function texteCloture() {
  if (!CAG || !CAG.saison) return 'Clôture : vendredi précédant la publication du classement final (date annoncée plus tard).';
  if (!CAG.saison.fin_confirmee) return 'Clôture : vendredi précédant la publication du classement final (date annoncée plus tard).';
  const c = L.clotureCagnotte(CAG.saison);
  return 'Clôture : ' + fD(c) + ' à 23 h 59 (heure de Madagascar).';
}
function majBoutonDon() {
  const b = $('#btn-don'), n = $('#nav-cagnotte'); if (!b || !n) return;
  const ouv = cagOuverte();
  b.hidden = !ouv; n.hidden = !ouv;
  b.textContent = 'Faire un don';   // un don à la communauté est possible toute l'année
}
function rendreCagnotte() {
  const z = $('#cg-zone'); if (!z) return;
  if (!PRET) { z.innerHTML = '<p class="mute attente" role="status"><span>Chargement…</span></p>'; return; }
  if (!cagOuverte()) { z.innerHTML = note('La cagnotte ouvrira bientôt. Elle financera les lots de la saison.'); return; }
  if (!CAG) { z.innerHTML = CAG_ERR ? note('Cagnotte indisponible pour le moment. Réessayez plus tard.', 'r') : '<p class="mute attente" role="status"><span>Chargement…</span></p>'; if (!CAG_ERR) chargerCagnotte().then(() => { if (UI.vue === 'cagnotte' && CAG) rendreCagnotte(); }); return; }
  const delai = Number(PARAM.cagnotte_delai_verification_h) || 48;
  const ico = d => '<span>' + icoSvg(d, 18) + '</span>';
  const choix = '<div class="cg-choix">' + Object.keys(DONS_POUR).filter(k => k === 'ligue' ? CAG.saison : donsCommu()).map(k => '<section class="cg-don cg-don-' + k + '"><h2>' + DONS_POUR[k].nom + '</h2><p>' + DONS_POUR[k].texte + '</p><button class="btn btn-xl" type="button" data-act="don-ouvrir" data-pour="' + k + '">' + DONS_POUR[k].titre + '</button></section>').join('') + '</div>'
    + '<p class="cg-deja"><span class="mute">Déjà payé ?</span><button type="button" class="lien" data-act="don-declarer">Déclarer mon don</button></p>';
  const soutiens = CAG.soutiens || [];
  const merci = donsCommu() ? '<h2 class="cg-h2">Ils soutiennent la communauté</h2>' + (soutiens.length ? '<div class="cg-carte cg-liste"><table class="cg-tab" id="cg-soutiens"><tbody>' + soutiens.map(x => '<tr><td class="cg-code-l">' + esc(x.code) + '</td><td>' + (x.nom ? esc(x.nom) : '<i class="dim">Anonyme</i>') + '</td></tr>').join('') + '</tbody></table></div><p class="small mute">Merci à eux. Les montants ne sont pas publiés.</p>' : '<p class="mute">Aucun don vérifié pour le moment. Sois le premier !</p>') : '';
  if (!CAG.saison) { z.innerHTML = note('Aucune saison en cours : la cagnotte de la LEAGUE UV est fermée.') + choix + merci; return; }
  const v = Number(PARAM.cagnotte_valeur_lot), c = L.cagnotte(CAG.total, v), et = etatCag(), fin = et === 'fermee';
  const horsLots = Number(CAG.hors_lots) || 0, nonAttr = Number(CAG.non_attribues) || 0;
  const reste = fin ? c.reste + horsLots + nonAttr * v : c.reste;
  const nbD = c.items.filter(x => x.debloque).length, cocheSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
  const tab = '<div class="cg-carte carte-coins"><p class="surtitre">CAGNOTTE LEAGUE UV · ' + esc(String(CAG.saison.nom).toUpperCase()) + '</p><table class="cg-tab"><tbody>'
    + '<tr class="cg-tot"><td>Total réuni</td><td>' + fAr(c.total) + '</td></tr>'
    + '<tr class="cg-reste"><td>' + (fin ? 'Rendu à la communauté' : 'Reste') + '</td><td>' + fAr(reste) + '</td></tr>'
    + (!fin && horsLots ? '<tr><td class="small">Dons faits après la clôture (rendus à la communauté)</td><td class="small">' + fAr(horsLots) + '</td></tr>' : '')
    + '<tr class="cg-seg-l"><td colspan="2"><div class="cg-seg" aria-hidden="true">' + c.items.map(x => '<span' + (x.debloque ? ' class="ok"' : '') + '></span>').join('') + '</div><span class="small mute">' + nbD + ' lot' + (nbD > 1 ? 's' : '') + ' débloqué' + (nbD > 1 ? 's' : '') + ' sur ' + c.items.length + '</span></td></tr>'
    + c.items.map(x => '<tr class="cg-lot' + (x.debloque ? ' ok' : '') + '"><td>' + esc(x.label) + '</td><td>' + (x.debloque ? '<span class="cg-ok">' + cocheSvg + 'Débloqué</span>' : 'Il manque ' + fAr(x.manque)) + '</td></tr>').join('')
    + '</tbody></table><p class="small mute cg-pied">1 lot = 1 Pass Deluxe (' + fAr(v) + '). Le titre est attribué à chaque lauréat ; le Pass seulement si le lot est débloqué.</p></div>';
  const liste = CAG.contributeurs || [], parPage = Number(PARAM.cagnotte_contributeurs_page) || 10, vus = liste.slice(0, parPage * CAG_PAGES);
  const contrib = '<h2 class="cg-h2">Contributeurs LEAGUE UV</h2>'
    + (liste.length ? '<div class="cg-carte cg-liste"><table class="cg-tab" id="cg-contrib"><tbody>' + vus.map(x => '<tr><td class="cg-code-l">' + esc(x.code) + '</td><td>' + (x.nom ? esc(x.nom) : '<i class="dim">Anonyme</i>') + (x.hors_lots ? ' <span class="dim small">(communauté)</span>' : '') + '</td><td><b>' + fAr(x.montant) + '</b></td></tr>').join('') + '</tbody></table>'
      + (liste.length > vus.length ? '<button class="cg-plus" type="button" data-act="cg-plus">Voir plus</button>' : '') + '</div><p class="small mute">Le plus récent en haut. Seuls les dons vérifiés apparaissent.</p>'
      : '<p class="mute">Aucun don vérifié pour le moment. Sois le premier !</p>');
  const info = '<div class="cg-info"><ul>'
    + '<li>' + ico('<rect x="3" y="6" width="18" height="12"/><circle cx="12" cy="12" r="2.5"/>') + '<span>Minimum : ' + fAr(PARAM.cagnotte_minimum) + ' par don, par MVola.</span></li>'
    + '<li>' + ico('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>') + '<span>Chaque don est vérifié sous ' + delai + ' h environ ; seuls les dons vérifiés apparaissent ici.</span></li>'
    + '<li>' + ico(ICO_CAL) + '<span>' + esc(texteCloture()) + ' Un paiement fait avant la clôture peut encore être déclaré jusqu’au samedi 12 h.</span></li>'
    + '<li>' + ico('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>') + '<span>Aucun remboursement. Le reste de la cagnotte LEAGUE UV (argent qui ne suffit pas à débloquer un lot, ou qui n’a pas pu être attribué) est rendu à la communauté par des activités ou des compétitions.</span></li>'
    + '<li>' + ico('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>') + '<span>La LEAGUE UV est une compétition communautaire indépendante de l’éditeur du jeu.</span></li></ul></div>';
  z.innerHTML = (et === 'grace' ? note('La cagnotte est clôturée depuis vendredi 23 h 59. Un paiement fait avant la clôture peut encore être déclaré jusqu’au samedi 12 h.', 'a') : '')
    + (fin ? note('Cagnotte LEAGUE UV fermée : résultat définitif de la saison.', 'a') : '')
    + choix + '<div class="cg-grid"><div class="cg-col">' + tab + '</div><div class="cg-col">' + merci + contrib + info + '</div></div>';
}
ACTIONS['cg-plus'] = () => { CAG_PAGES++; rendreCagnotte(); };

// Fenêtre « Faire un don » : 1. comment payer, 2. déclarer, 3. code DON-n.
ACTIONS['don-ouvrir'] = async (b, suite) => {
  if (!SB) { toast('Connexion à la base impossible pour le moment.', true); return; }
  if (!CAG) await chargerCagnotte();
  const pour = (b && b.dataset && b.dataset.pour) || (!donsCommu() ? 'ligue' : CAG.saison ? '' : 'communaute');
  CAG_DON = { pour, suite: suite === 2 ? donEcran2 : donEcran1, montant: '', reference: '', numero: '', nom: '', anonyme: false, paiement: '' };
  if (pour) CAG_DON.suite(); else donChoix();
};
// « Pour qui est ton don ? » : choix obligatoire, sauf depuis un des deux boutons de la page Cagnotte.
function donChoix() {
  modal('Pour qui est ton don ?', '<div class="cg-choix">' + Object.keys(DONS_POUR).map(k => '<button type="button" class="cg-don cg-don-' + k + '" data-act="don-pour" data-pour="' + k + '"><b>' + DONS_POUR[k].nom + '</b><span>' + DONS_POUR[k].texte + '</span></button>').join('') + '</div>', [{ label: 'Fermer', cls: 'ghost' }], { cls: 'don' });
}
ACTIONS['don-pour'] = b => { if (!CAG_DON) return; CAG_DON.pour = b.dataset.pour; CAG_DON.suite(); };
const donPour = () => DONS_POUR[CAG_DON.pour];
const etatDon = () => CAG_DON.pour === 'communaute' ? 'ouverte' : etatCag();   // la clôture ne concerne que la LEAGUE UV
const donRappel = () => '<p class="don-pour">Don : <b>' + donPour().nom + '</b></p>';
// « Déjà payé ? Déclarer mon don » : directement à l'étape 2.
ACTIONS['don-declarer'] = () => ACTIONS['don-ouvrir'](null, 2);
const donEtape = n => '<div class="don-prog" aria-hidden="true">' + [1, 2, 3].map(i => '<span' + (i <= n ? ' class="ok"' : '') + '></span>').join('') + '</div>' + (n < 3 ? '<p class="surtitre">ÉTAPE ' + n + ' SUR 3</p>' : '');
function donEcran1() {
  const et = etatDon(), num = String(PARAM.cagnotte_numero_mvola || '');
  modal('Envoie ton don par MVola', donEtape(1) + donRappel() + '<p class="small">' + donPour().texte + '</p>'
    + (et === 'grace' ? note('La cagnotte est clôturée depuis vendredi 23 h 59. Un paiement fait <b>avant</b> la clôture peut encore être déclaré jusqu’au samedi 12 h (heure du paiement demandée).', 'a') : '')
    + (et === 'fermee' ? note('Cagnotte des lots fermée. Un don reste possible, mais il ne compte pas pour les lots : il est rendu à la communauté (activités, compétitions).', 'a') : '')
    + '<div class="don-num"><span class="small mute">Numéro MVola de DFMM</span><div class="don-num-l"><p class="cg-num" id="don-num">' + esc(num) + '</p><button type="button" class="btn-contour sm" data-act="copier" data-v="' + esc(num.replace(/\s+/g, '')) + '">Copier</button></div>'
    + '<p class="small" style="margin:0">Titulaire du compte : <b id="don-titulaire">' + esc(String(PARAM.cagnotte_titulaire_mvola || '').trim()) + '</b></p>'
    + '<p class="small mute" style="margin:0">Minimum <b class="blanc">' + fAr(PARAM.cagnotte_minimum) + '</b> · Motif conseillé <b class="blanc">DFMM</b> (facultatif)</p></div>'
    + note('Avant de confirmer l’envoi, vérifie que MVola affiche bien ce nom. Si le nom est différent, n’envoie pas : vérifie le numéro.', 'a')
    + '<ol class="don-etapes"><li><span>1</span>Envoie l’argent depuis ton téléphone ou dans un Cash Point, quand tu veux.</li><li><span>2</span><span>Garde le SMS MVola : il contient la <b>référence</b> de la transaction.</span></li><li><span>3</span>Déclare ton don ici. L’administration le vérifie sous ' + (Number(PARAM.cagnotte_delai_verification_h) || 48) + ' h environ.</li></ol>'
    + '<p class="small mute don-centre">' + (CAG_DON.pour === 'ligue' ? 'Aucun remboursement. Le reste est rendu à la communauté. La LEAGUE UV' : 'DFMM Community') + ' est indépendante de l’éditeur du jeu.</p>',
    [{ label: 'Fermer', cls: 'ghost' }, { label: 'J’ai payé, déclarer mon don', onClick: () => { donEcran2(); } }], { cls: 'don' });
}
function donEcran2() {
  const et = etatDon(), d = CAG_DON;
  modal('Déclare ton don', donEtape(2) + donRappel() + '<p class="small mute">Recopie les informations de ton SMS MVola.</p>'
    + '<label class="lab" for="don-montant">Montant envoyé (Ar) <span class="dim">*</span></label><input type="text" inputmode="numeric" id="don-montant" value="' + esc(d.montant) + '" placeholder="' + esc(PARAM.cagnotte_minimum) + ' au minimum" autocomplete="off">'
    + '<label class="lab" for="don-ref">Référence MVola <span class="dim">*</span></label><input type="text" inputmode="numeric" id="don-ref" value="' + esc(d.reference) + '" placeholder="Suite de chiffres dans le SMS" autocomplete="off">'
    + '<label class="lab" for="don-numero">Numéro de l’expéditeur <span class="dim">(facultatif)</span></label><input type="tel" id="don-numero" value="' + esc(d.numero) + '" placeholder="Vide si payé en Cash Point" autocomplete="off">'
    + '<label class="lab" for="don-nom">Nom affiché <span class="dim">*</span></label><input type="text" id="don-nom" maxlength="40" value="' + esc(d.nom) + '"' + (d.anonyme ? ' disabled' : '') + ' placeholder="Ton nom ou ton pseudo">'
    + '<label class="coche"><input type="checkbox" id="don-anonyme"' + (d.anonyme ? ' checked' : '') + '><span>Afficher « Anonyme » à la place</span></label>'
    + (et === 'grace' ? '<label class="lab" for="don-paiement">Heure du paiement (lue sur le SMS MVola) <span class="dim">*</span></label><input type="datetime-local" id="don-paiement" value="' + esc(d.paiement) + '">' : '')
    + '<p class="small mute">La référence et le numéro ne sont jamais publiés.' + (d.pour === 'communaute' ? ' Le montant non plus.' : '') + '</p><div id="don-err" class="err" role="alert"></div>',
    [{ label: 'Retour', cls: 'ghost', onClick: () => { lireDon(); donEcran1(); } }, { label: 'Envoyer ma déclaration', onClick: envoyerDon }], { cls: 'don' });
}
function lireDon() {
  const d = CAG_DON; d.montant = v('don-montant'); d.reference = v('don-ref'); d.numero = v('don-numero'); d.nom = v('don-nom');
  d.anonyme = coche('don-anonyme'); d.paiement = v('don-paiement');
}
async function envoyerDon() {
  lireDon();
  const d = CAG_DON, et = etatDon(), err = m => { $('#don-err').textContent = m; };
  const montant = d.montant.replace(/[\s.  ]/g, '');
  if (!L.montantDonValide(montant, PARAM.cagnotte_minimum)) { err('Montant : un nombre entier, au moins ' + fAr(PARAM.cagnotte_minimum) + '.'); return; }
  if (!L.referenceValide(d.reference)) { err('Référence MVola : recopiez les chiffres de la référence du SMS.'); return; }
  if (!d.anonyme && !d.nom) { err('Indiquez un nom affiché, ou cochez « Anonyme ».'); return; }
  if (et === 'grace' && !d.paiement) { err('Indiquez l’heure du paiement lue sur le SMS MVola.'); return; }
  const { data, error } = await SB.rpc('declarer_don', { p: { pour: d.pour, montant, reference: L.normReference(d.reference), numero: d.numero, nom: d.anonyme ? '' : d.nom, anonyme: d.anonyme, paiement: d.paiement } });
  if (error) { err(erreurRpc(error)); return; }
  donEcran3(data || {});
}
function donEcran3(r) {
  const delai = Number(PARAM.cagnotte_delai_verification_h) || 48;
  modal('Déclaration reçue', donEtape(3) + donRappel()
    + '<div class="don-fin"><span class="don-ok">' + icoSvg('<path d="M5 12l5 5 9-10"/>', 34) + '</span><div class="don-code-b"><span class="small mute">Ton code</span><p class="cg-code" id="don-code">' + esc(r.code || '') + '</p></div>'
    + '<p>Déclaration reçue, en attente de vérification (sous ' + delai + ' h environ). Ton code apparaîtra dans la liste des contributeurs une fois le don vérifié.</p>'
    + (r.hors_lots && r.pour !== 'communaute' ? note('Ce don arrive après la clôture : il ne compte pas pour les lots et sera rendu à la communauté.', 'a') : '')
    + (SESSION ? '<p class="small mute">Membre connecté : tu recevras aussi une notification dans « Mon compte » après la vérification.</p>' : '<p class="small mute">Note ton code. Le site n’envoie ni e-mail ni SMS.</p>') + '</div>',
    [{ label: 'Retour à la cagnotte', onClick: () => true }], { cls: 'don' });
}

// Administration > Cagnotte : dons à vérifier (du plus ancien au plus récent), confirmer, refuser, ajouter, rembourser.
let DONS = [];
TAB.cagnotte = {
  shell: () => '<div id="cg-adm"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: afficherCagnotteAdmin
};
const ST_DON = { declaree: 'Déclarée', confirmee: 'Confirmée', refusee: 'Refusée', remboursee: 'Remboursée' };
async function afficherCagnotteAdmin() {
  const z = $('#cg-adm'); if (!z) return;
  try { await chargerSaisons(); } catch (e) { z.innerHTML = note('Lecture impossible : ' + esc(e.message), 'r'); return; }
  const sa = saisonActiveSB();
  const [a] = await Promise.all([SB.from('contributions').select('*').order('declare_le', { ascending: true }), chargerCagnotte()]);
  if (a.error) { z.innerHTML = note('Cagnotte pas encore installée : la migration 0028 n’a pas encore été exécutée dans Supabase.', 'a'); return; }
  DONS = a.data || [];
  // Un don à la communauté, ou encore à vérifier, reste visible quelle que soit la saison.
  const dons = sa ? DONS.filter(d => String(d.saison_id) === String(sa.id) || d.pour === 'communaute' || d.statut === 'declaree') : DONS;
  const att = dons.filter(d => d.statut === 'declaree'), traites = dons.filter(d => d.statut !== 'declaree').sort((x, y) => String(y.traite_le || y.confirme_le || '').localeCompare(String(x.traite_le || x.confirme_le || '')));
  const v = Number(PARAM.cagnotte_valeur_lot) || 0, tot = L.totauxCagnotte(dons.filter(d => d.pour !== 'communaute' && (!sa || String(d.saison_id) === String(sa.id)))), c = v > 0 ? L.cagnotte(tot.lots, v) : null;
  const avert = !cagOuverte() ? note('La cagnotte n’est pas visible du public : saisissez le numéro MVola de DFMM et le titulaire du compte dans Paramètres > Cagnotte, puis mettez « Cagnotte ouverte » à oui.', 'a') : '';
  const commu = dons.filter(d => d.pour === 'communaute' && d.statut === 'confirmee').reduce((n, d) => n + Number(d.montant_confirme || 0), 0);
  const recap = '<div class="panel"><h3>Récapitulatif' + (sa ? ' · ' + esc(sa.nom) : '') + '</h3>'
    + (c ? '<div class="kpis"><div class="kpi"><b>' + fAr(c.total) + '</b><span>LEAGUE UV (lots)</span></div><div class="kpi"><b>' + fAr(commu) + '</b><span>Communauté (depuis le début, privé)</span></div><div class="kpi"><b>' + c.lots + ' / 11</b><span>Lots débloqués</span></div><div class="kpi"><b>' + fAr(c.reste) + '</b><span>Reste</span></div><div class="kpi"><b>' + fAr(tot.horsLots) + '</b><span>LEAGUE UV après la clôture</span></div><div class="kpi"><b>' + att.length + '</b><span>En attente</span></div></div>' : '')
    + (sa ? '<p class="small mute">Clôture calculée : ' + fDT(L.clotureCagnotte(sa)) + (sa.fin_confirmee ? '' : ' (fin de saison estimée : le public voit « date annoncée plus tard »)') + ' · déclarations encore acceptées jusqu’au ' + (CAG && CAG.fin_grace ? dateLoc(CAG.fin_grace) : '—') + ' pour un paiement fait avant la clôture ; ensuite, dons « hors lots ».</p>' : note('Aucune saison active.', 'a'))
    + '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="cg-ajouter">Ajouter un don non déclaré</button></div></div>';
  const ligneAtt = d => '<tr><td><b>DON-' + d.numero + '</b><div class="dim small nowrap">' + pourAdm(d) + '</div></td><td>' + fAr(d.montant_declare) + '</td><td class="nowrap">' + esc(d.reference || '—') + '</td><td>' + esc(d.numero_expediteur || '—') + '</td><td>' + (d.anonyme ? '<span class="dim">Anonyme</span>' : esc(d.nom_affiche || '')) + '</td><td class="small">' + dateLoc(d.declare_le) + '</td><td class="small">' + (d.paiement_declare ? dateLoc(d.paiement_declare) : '—') + '</td>'
    + '<td><div class="row-btns" style="margin:0"><button class="btn sm" type="button" data-act="cg-confirmer" data-id="' + d.id + '">Confirmer</button><button class="btn sm ghost" type="button" data-act="cg-refuser" data-id="' + d.id + '">Refuser</button></div></td></tr>';
  const enAtt = '<div class="panel"><h3>Dons à vérifier (' + att.length + ')</h3>'
    + (att.length ? '<p class="small mute">Du plus ancien au plus récent. Vérifiez chaque référence dans vos SMS MVola : le SMS fait foi.</p><div class="scroll"><table><thead><tr><th>Code</th><th>Montant déclaré</th><th>Référence</th><th>Numéro</th><th>Nom affiché</th><th>Déclaré le</th><th>Paiement (déclaré)</th><th></th></tr></thead><tbody>' + att.map(ligneAtt).join('') + '</tbody></table></div>' : '<p class="mute">Aucun don en attente.</p>') + '</div>';
  const ligneT = d => '<tr><td><b>DON-' + d.numero + '</b><div class="dim small nowrap">' + pourAdm(d) + '</div></td><td>' + (d.anonyme ? '<span class="dim">Anonyme</span>' : esc(d.nom_affiche || '')) + '</td><td>' + (d.montant_confirme ? fAr(d.montant_confirme) : fAr(d.montant_declare)) + '</td><td>' + badgeStatut(ST_DON[d.statut]) + (d.hors_lots && d.pour !== 'communaute' && d.statut === 'confirmee' ? ' ' + badge('Hors lots', 'o') : '') + (d.ajout_admin ? ' <span class="dim small">ajouté</span>' : '') + (d.motif ? '<div class="dim small">' + esc(d.motif) + '</div>' : '') + '</td><td class="small">' + (d.paiement_le ? dateLoc(d.paiement_le) : '—') + '</td>'
    + '<td>' + (d.statut === 'confirmee' ? '<button class="btn sm ghost" type="button" data-act="cg-rembourser" data-id="' + d.id + '">Rembourser</button>' : '') + '</td></tr>';
  const histo = '<div class="panel"><h3>Dons traités (' + traites.length + ')</h3>' + (traites.length ? '<div class="scroll"><table><thead><tr><th>Code</th><th>Nom affiché</th><th>Montant</th><th>Statut</th><th>Paiement (SMS)</th><th></th></tr></thead><tbody>' + traites.map(ligneT).join('') + '</tbody></table></div>' : '<p class="mute">Aucun don traité.</p>') + '</div>';
  const prive = '<div class="panel"><h3>Données privées de la cagnotte</h3><p class="small mute">Après la publication du classement final : efface les références MVola et les numéros des expéditeurs de la saison (code, nom affiché, montants et statut restent).</p><div class="row-btns"><button class="btn sm danger" type="button" data-act="cg-effacer">Effacer les données privées de la cagnotte</button></div></div>';
  z.innerHTML = avert + recap + enAtt + histo + prive;
}
const pourAdm = d => DONS_POUR[d.pour === 'communaute' ? 'communaute' : 'ligue'].nom;
function donAdm(id) { return DONS.find(d => String(d.id) === String(id)); }
async function apresDonAdm(msg) { toast(msg); await chargerCompteursAdmin(); redessinerOnglets(); afficherCagnotteAdmin(); return true; }
ACTIONS['cg-confirmer'] = b => {
  const d = donAdm(b.dataset.id); if (!d) return;
  modal('Confirmer DON-' + d.numero + ' · ' + pourAdm(d),
    note('Cherchez la référence <b>' + esc(d.reference || '') + '</b> dans vos SMS MVola. Le SMS fait foi : corrigez le montant si besoin.', 'a')
    + '<label class="lab" for="cg-m">Montant reçu, lu sur le SMS (Ar) <span class="dim">*</span></label><input type="text" inputmode="numeric" id="cg-m" value="' + esc(d.montant_declare || '') + '">'
    + '<label class="lab" for="cg-h">Heure du paiement, lue sur le SMS <span class="dim">*</span></label><input type="datetime-local" id="cg-h" value="' + esc(d.paiement_declare ? L.versLocal(d.paiement_declare) : '') + '">'
    + '<div id="a-err" class="err" role="alert"></div>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Confirmer le don', onClick: async () => {
      const m = v('cg-m').replace(/[\s.  ]/g, ''), h = v('cg-h');
      if (!/^\d+$/.test(m) || Number(m) <= 0) { $('#a-err').textContent = 'Montant : un nombre entier.'; return; }
      if (!h) { $('#a-err').textContent = 'L’heure du paiement est obligatoire.'; return; }
      const { error } = await SB.rpc('confirmer_don', { p_id: d.id, p_montant: Number(m), p_paiement: h });
      if (error) { $('#a-err').textContent = erreurRpc(error); return; }
      return apresDonAdm('DON-' + d.numero + ' confirmé.');
    } }]);
};
ACTIONS['cg-refuser'] = b => {
  const d = donAdm(b.dataset.id); if (!d) return;
  modal('Refuser DON-' + d.numero, '<p>Le don n’apparaîtra jamais en public.</p>' + formMotif(true),
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Refuser', cls: 'danger', onClick: async () => {
      const motif = v('a-motif'); if (!motif) { $('#a-err').textContent = 'Le motif est obligatoire.'; return; }
      const { error } = await SB.rpc('refuser_don', { p_id: d.id, p_motif: motif });
      if (error) { $('#a-err').textContent = erreurRpc(error); return; }
      return apresDonAdm('DON-' + d.numero + ' refusé.');
    } }]);
};
ACTIONS['cg-rembourser'] = b => {
  const d = donAdm(b.dataset.id); if (!d) return;
  modal('Rembourser DON-' + d.numero, note('Exceptionnel : la règle est « aucun remboursement ». Le don sort du total.', 'a') + formMotif(true),
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Marquer comme remboursé', cls: 'danger', onClick: async () => {
      const motif = v('a-motif'); if (!motif) { $('#a-err').textContent = 'Le motif est obligatoire.'; return; }
      const { error } = await SB.rpc('rembourser_don', { p_id: d.id, p_motif: motif });
      if (error) { $('#a-err').textContent = erreurRpc(error); return; }
      return apresDonAdm('DON-' + d.numero + ' marqué comme remboursé.');
    } }]);
};
ACTIONS['cg-ajouter'] = () => {
  modal('Ajouter un don non déclaré', '<p class="small mute">Quelqu’un a payé sans déclarer : recopiez le SMS MVola. Le don est confirmé tout de suite.</p>'
    + '<label class="lab" for="cg-pour">Don pour <span class="dim">*</span></label><select id="cg-pour"><option value="ligue">LEAGUE UV (lots des gagnants)</option><option value="communaute">Communauté (utilisation libre)</option></select>'
    + '<label class="lab" for="cg-m">Montant reçu (Ar) <span class="dim">*</span></label><input type="text" inputmode="numeric" id="cg-m">'
    + '<label class="lab" for="cg-r">Référence MVola <span class="dim">*</span></label><input type="text" inputmode="numeric" id="cg-r">'
    + '<label class="lab" for="cg-h">Heure du paiement <span class="dim">*</span></label><input type="datetime-local" id="cg-h">'
    + '<label class="lab" for="cg-n">Nom affiché <span class="dim">(vide = Anonyme)</span></label><input type="text" id="cg-n" maxlength="40"><div id="a-err" class="err" role="alert"></div>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Ajouter', onClick: async () => {
      const m = v('cg-m').replace(/[\s.  ]/g, ''), r = v('cg-r'), h = v('cg-h');
      if (!/^\d+$/.test(m) || Number(m) <= 0) { $('#a-err').textContent = 'Montant : un nombre entier.'; return; }
      if (!L.referenceValide(r)) { $('#a-err').textContent = 'Référence MVola : chiffres seulement.'; return; }
      if (!h) { $('#a-err').textContent = 'L’heure du paiement est obligatoire.'; return; }
      const { data, error } = await SB.rpc('ajouter_don', { p: { pour: v('cg-pour'), montant: m, reference: L.normReference(r), paiement: h, nom: v('cg-n') } });
      if (error) { $('#a-err').textContent = erreurRpc(error); return; }
      return apresDonAdm((data || 'Don') + ' ajouté.');
    } }]);
};
ACTIONS['cg-effacer'] = () => {
  const sa = saisonActiveSB(); if (!sa) { toast('Aucune saison active.', true); return; }
  modal('Effacer les données privées · ' + sa.nom, note('Efface les références MVola et les numéros des expéditeurs des dons de la saison. Possible seulement après la publication du classement final. Définitif.', 'a')
    + '<label class="coche"><input type="checkbox" id="cg-ok"><span>Je confirme l’effacement. Il est définitif.</span></label><div id="a-err" class="err" role="alert"></div>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Effacer', cls: 'danger', onClick: async () => {
      if (!coche('cg-ok')) { $('#a-err').textContent = 'Cochez la case pour confirmer.'; return; }
      const { data, error } = await SB.rpc('effacer_donnees_cagnotte', { p_saison: sa.id });
      if (error) { $('#a-err').textContent = erreurRpc(error); return; }
      return apresDonAdm('Données privées effacées : ' + (data || 0) + ' don(s).');
    } }]);
};

/* ----- Lot 5 : actualités (membres connectés) et messagerie avec Katana ----- */
let ACTUS = [], CONV = [];
const VU_ACTUS = 'dfmm_actus_vues';
function lireVu() { try { return localStorage.getItem(VU_ACTUS) || ''; } catch (e) { return ''; } }
function noterVu(d) { try { localStorage.setItem(VU_ACTUS, d); } catch (e) { /* stockage indisponible : sans conséquence */ } }
const lireActualites = () => lectureGardee('actualites', () => SB.from('actualites').select('*').is('retire_le', null).order('publie_le', { ascending: false }).limit(20));
async function chargerActualites() {
  if (!SB || !SESSION) { ACTUS = []; return; }
  const { data, error } = await lireActualites();
  ACTUS = error ? [] : (data || []);
}
async function afficherActualites() {
  const band = $('#home-actus-band'), z = $('#home-actus'); if (!band || !z) return;
  await chargerActualites();
  if (!SESSION || !ACTUS.length) { band.hidden = true; majPastilleActus(); return; }
  const vu = lireVu();
  band.hidden = false;
  z.innerHTML = ACTUS.map(a => '<div class="card-l"><div class="t"><div><b>' + esc(a.titre) + '</b><div class="small dim">' + dateLoc(a.publie_le) + '</div></div>' + (a.publie_le > vu ? badge('Nouveau', 'g') : '') + '</div><p style="white-space:pre-line">' + esc(a.texte) + '</p></div>').join('');
  if (UI.vue === 'accueil') noterVu(ACTUS[0].publie_le);
  majPastilleActus();
}
function majPastilleActus() {
  const l = document.querySelector('[data-nav="accueil"]'); if (!l) return;
  const n = UI.vue === 'accueil' ? 0 : ACTUS.filter(a => a.publie_le > lireVu()).length;
  etiquetteNav(l, 'Accueil', n, 'actualité(s) nouvelle(s)');
}

/* Administration : actualités */
TAB.actualites = {
  shell: () => '<div class="panel"><h3>Nouvelle actualité</h3><p class="mute small">Visible seulement par les membres connectés (pas par le public). Les membres lisent, sans pouvoir répondre ici.</p>'
    + '<label class="lab" for="ac-titre">Titre</label><input type="text" id="ac-titre"><label class="lab" for="ac-texte">Texte</label><textarea id="ac-texte" rows="5"></textarea>'
    + '<div class="row-btns"><button class="btn" type="button" data-act="ac-publier">Publier</button></div></div><div id="ac-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: afficherActualitesAdmin
};
async function afficherActualitesAdmin() {
  const z = $('#ac-liste'); if (!z) return;
  const { data, error } = await SB.from('actualites').select('*').order('publie_le', { ascending: false });
  if (error) { z.innerHTML = note('Lecture impossible : ' + esc(error.message), 'r'); return; }
  z.innerHTML = (data || []).length ? data.map(a => '<div class="card-l"><div class="t"><div><b>' + esc(a.titre) + '</b><div class="small dim">publiée le ' + dateLoc(a.publie_le) + (a.retire_le ? ' · retirée le ' + dateLoc(a.retire_le) : '') + '</div></div>' + (a.retire_le ? badge('Retirée', 'o') : badge('En ligne', 'g')) + '</div><p style="white-space:pre-line">' + esc(a.texte) + '</p>'
    + (a.retire_le ? '' : '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="ac-retirer" data-id="' + a.id + '">Retirer</button></div>') + '</div>').join('') : note('Aucune actualité pour l’instant.');
}
ACTIONS['ac-publier'] = async () => {
  const titre = v('ac-titre'), texte = v('ac-texte');
  if (!titre || !texte) { toast('Le titre et le texte sont obligatoires.', true); return; }
  const { error } = await SB.from('actualites').insert({ titre, texte });
  if (error) { toast('Publication impossible : ' + error.message, true); return; }
  await SB.from('journal').insert({ type: 'Actualité', objet: titre, decision: 'Actualité publiée' });
  $('#ac-titre').value = ''; $('#ac-texte').value = ''; toast('Actualité publiée : les membres la voient sur l’accueil.'); afficherActualitesAdmin();
};
ACTIONS['ac-retirer'] = async b => {
  if (!confirm('Retirer cette actualité ? Les membres ne la verront plus.')) return;
  const { error } = await SB.from('actualites').update({ retire_le: new Date().toISOString() }).eq('id', Number(b.dataset.id));
  if (error) { toast('Impossible : ' + error.message, true); return; }
  toast('Actualité retirée.'); afficherActualitesAdmin();
};

/* Administration : messages */
TAB.messages = {
  shell: () => '<div class="row-btns" style="margin:0 0 12px;align-items:flex-end"><div style="min-width:240px"><label class="lab" for="ms-mb">Écrire à un membre</label><select id="ms-mb"><option value="">Choisir…</option></select></div><button class="btn sm ghost" type="button" data-act="ms-nouveau">Ouvrir la conversation</button></div>'
    + note('Messagerie privée entre vous et chaque membre. Pas de messagerie entre joueurs. Les réclamations sur un classement arrivent ici (48 h après sa publication).') + '<div id="ms-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: afficherConversations
};
async function afficherConversations() {
  const z = $('#ms-liste'); if (!z) return;
  const [a, b] = await Promise.all([
    SB.from('messages').select('*, membres(matricule, nom_gamer)').order('cree_le', { ascending: false }),
    SB.from('membres').select('id, matricule, nom_gamer').not('matricule', 'is', null).order('matricule')
  ]);
  if (a.error) { z.innerHTML = note('Lecture impossible : ' + esc(a.error.message), 'r'); return; }
  const sel = $('#ms-mb'); if (sel) sel.innerHTML = '<option value="">Choisir…</option>' + (b.data || []).map(m => '<option value="' + m.id + '">' + esc(matTxt(m.matricule) + ' · ' + m.nom_gamer) + '</option>').join('');
  filtrerChoixMembre(sel, b.data);
  const parMb = {};
  (a.data || []).forEach(x => { const c = parMb[x.membre_id] = parMb[x.membre_id] || { membre_id: x.membre_id, m: x.membres, dernier: x, nonLus: 0, recl: 0 }; if (!x.de_katana && !x.lu_le) c.nonLus++; if (x.publication_id && !x.de_katana && !x.lu_le) c.recl++; });
  CONV = Object.values(parMb);
  if (!CONV.length) { z.innerHTML = note('Aucun message pour l’instant.'); return; }
  z.innerHTML = '<ul class="taches">' + CONV.map(c => '<li><span><b>' + esc(matTxt(c.m && c.m.matricule) + ' ' + ((c.m && c.m.nom_gamer) || '')) + '</b>' + (c.nonLus ? ' <span class="cpt">' + c.nonLus + '</span>' : '') + (c.recl ? ' ' + badge('Réclamation', 'a') : '') + '<div class="small dim">' + esc((c.dernier.de_katana ? 'Vous : ' : '') + String(c.dernier.texte).slice(0, 80)) + ' · ' + dateLoc(c.dernier.cree_le) + '</div></span>'
    + '<button class="btn sm ghost" type="button" data-act="ms-ouvrir" data-id="' + c.membre_id + '">Ouvrir</button></li>').join('') + '</ul>';
}
async function ouvrirConversation(membreId) {
  const [a, b] = await Promise.all([
    SB.from('messages').select('*').eq('membre_id', membreId).order('cree_le'),
    SB.from('membres').select('matricule, nom_gamer').eq('id', membreId).single()
  ]);
  if (a.error || b.error) { toast('Lecture impossible.', true); return; }
  await SB.rpc('marquer_messages_lus', { p_membre: membreId });
  const pubs = {}; PUBS.forEach(p => { pubs[p.id] = p; });
  const h = (a.data || []).length ? '<ul class="taches">' + a.data.map(x => '<li><span><b>' + (x.de_katana ? 'Vous' : esc(b.data.nom_gamer)) + '</b>' + (x.publication_id ? ' ' + badge('Réclamation · ' + (pubs[x.publication_id] ? libPub(pubs[x.publication_id]) : 'classement'), 'a') : '') + ' : <span style="white-space:pre-line">' + esc(x.texte) + '</span></span><span class="dim small nowrap">' + dateLoc(x.cree_le) + '</span></li>').join('') + '</ul>' : '<p class="mute small">Aucun message.</p>';
  modal('Messages · ' + matTxt(b.data.matricule) + ' ' + b.data.nom_gamer, h + '<label class="lab" for="ms-rep">Votre réponse</label><textarea id="ms-rep" rows="3"></textarea><div id="ms-err" class="err" role="alert"></div>',
    [{ label: 'Fermer', cls: 'ghost', onClick: async () => { await afficherConversations(); await chargerCompteursAdmin(); redessinerOnglets(); return true; } },
     { label: 'Envoyer', onClick: async () => {
       if (!v('ms-rep')) { $('#ms-err').textContent = 'Écrivez votre réponse.'; return false; }
       const { error } = await SB.rpc('repondre_membre', { p_membre: membreId, p_texte: v('ms-rep') });
       if (error) { $('#ms-err').textContent = erreurRpc(error); return false; }
       toast('Message envoyé. Le membre est averti.'); ouvrirConversation(membreId); return false;
     } }]);
}
ACTIONS['ms-ouvrir'] = b => ouvrirConversation(Number(b.dataset.id));
ACTIONS['ms-nouveau'] = () => { const id = Number(v('ms-mb')); if (!id) { toast('Choisissez le membre.', true); return; } ouvrirConversation(id); };

/* Mon compte : messages avec Katana */
const lireMesMessages = () => lectureGardee('messages', () => SB.from('messages').select('*').order('cree_le'), { membre: true });
async function afficherMesMessages() {
  const z = $('#mes-messages'); if (!z || !SB || !DOS || !DOS.m) return;
  const { data, error } = await lireMesMessages();
  if (error) { z.innerHTML = panneInternet(error) ? note(SANS_INTERNET) : ''; return; }
  const R = reglesSite(), lim = R ? R.reclamation_h * 3600000 : 0;
  const recl = PUBS.filter(p => Date.now() - new Date(p.publie_le_iso || 0).getTime() < lim);
  const pubs = {}; PUBS.forEach(p => { pubs[p.id] = p; });
  z.innerHTML = '<h3 style="margin-top:12px">Messages avec l’administration</h3>' + ((data || []).length ? '<ul class="taches">' + data.map(x => '<li><span><b>' + (x.de_katana ? 'L’administration' : 'Vous') + '</b>' + (x.publication_id ? ' ' + badge('Réclamation · ' + (pubs[x.publication_id] ? libPub(pubs[x.publication_id]) : 'classement'), 'a') : '') + ' : <span style="white-space:pre-line">' + esc(x.texte) + '</span></span><span class="dim small nowrap">' + dateLoc(x.cree_le) + '</span></li>').join('') + '</ul>' : '<p class="mute small">Aucun message. Écrivez à l’administration pour toute question, précision ou contestation.</p>')
    + '<div data-brouillon="message-katana">' + (recl.length ? '<label class="lab" for="mm-pub">Concerne</label><select id="mm-pub"><option value="">Message simple</option>' + recl.map(p => '<option value="' + p.id + '">Réclamation : ' + esc(libPub(p)) + '</option>').join('') + '</select>' : '')
    + '<label class="lab" for="mm-txt">Votre message à l’administration</label><textarea id="mm-txt" rows="3"></textarea><div class="row-btns"><button class="btn sm" type="button" data-act="mm-envoyer">Envoyer</button></div></div>';
  if ((data || []).some(x => x.de_katana && !x.lu_le)) { await SB.rpc('marquer_messages_lus', {}); majPastilleCompte(); }
}
ACTIONS['mm-envoyer'] = async () => {
  const t = v('mm-txt'); if (!t) { toast('Écrivez votre message.', true); return; }
  const pub = v('mm-pub');
  const { error } = await SB.rpc('ecrire_a_katana', { p_texte: t, p_publication: pub ? Number(pub) : null });
  if (error) { toast(erreurRpc(error), true); return; }
  oublierBrouillon('message-katana'); toast(pub ? 'Réclamation envoyée à l’administration.' : 'Message envoyé à l’administration.'); afficherMesMessages();
};

/* ----- Lot 3B : matchs libres (créneaux, captures des responsables, concordance) ----- */
const ST_CR = { annonce: 'Annoncé', retenu: 'En attente de l’administration', refuse: 'Non retenu', annule: 'Annulé' };
const PARTIES = { unique: 'capture complète', haut: 'haut du tableau', bas: 'bas du tableau' };
function badgeCr(s) { return badge(ST_CR[s] || s, { annonce: 'g', retenu: 'a', refuse: 'r', annule: 'o' }[s] || 'o'); }
function minutesApres(fin, iso) { return L.validDT(fin) && iso ? L.diffMinutes(fin, isoLoc(iso)) : null; }
function nomEnvoyeur(c) {
  if (!c.envoyeur_id) return 'L’administration';
  const mat = CX && CX.parId[c.envoyeur_id]; const r = [];
  if (ED && ED.cr) { if (ED.cr.organisateur_id === c.envoyeur_id) r.push('organisateur'); if (ED.cr.resp_haavk_id === c.envoyeur_id) r.push('responsable HAAVK'); if (ED.cr.resp_gti_id === c.envoyeur_id) r.push('responsable GTI'); }
  return (mat || 'membre') + (CX && mat && CX.membres[mat] ? ' ' + CX.membres[mat].nom_gamer : '') + (r.length ? ' (' + r.join(', ') + ')' : '');
}
// Envois groupés par envoyeur (1 ou 2 captures : haut et bas) ; une lecture de claude.ai par envoyeur.
function groupesEnvois() {
  const g = {};
  ED.caps.filter(c => c.statut === 'recue' || c.statut === 'retenue').forEach(c => { const k = String(c.envoyeur_id || 'katana'); (g[k] = g[k] || { k, caps: [], nom: nomEnvoyeur(c) }).caps.push(c); });
  return Object.values(g);
}
function htmlLecturesLibre() {
  const gs = groupesEnvois();
  if (gs.length < 2) return '';
  return '<h3 style="margin-top:16px">2 bis. Plusieurs envois : une lecture par envoyeur</h3><p class="small mute">Faites lire par claude.ai les captures de chaque envoyeur séparément (même consigne), collez chaque réponse ici, puis comparez. Captures identiques : une seule est conservée ; captures différentes : le match passe en attente.</p>'
    + gs.map(gr => { const l = gr.caps.find(c => c.lecture); return '<label class="lab" for="lec-' + gr.k + '">Lecture de claude.ai · ' + esc(gr.nom) + ' · ' + gr.caps.map(c => PARTIES[c.partie] || '').join(' + ') + '</label><textarea id="lec-' + gr.k + '" rows="3">' + (l ? esc(JSON.stringify(l.lecture)) : '') + '</textarea>'; }).join('')
    + '<div class="row-btns"><button class="btn sm" type="button" data-act="ed-comparer">Comparer les lectures</button></div><div id="ed-conc" aria-live="polite"></div>';
}
async function comparerLecturesSB() {
  const z = $('#ed-conc'), gs = groupesEnvois(), lectures = [];
  for (const gr of gs) {
    const t = v('lec-' + gr.k); if (!t) { z.innerHTML = note('Collez la lecture de ' + esc(gr.nom) + '.', 'r'); return; }
    let r; try { r = JSON.parse(extraireJSON(t)); } catch (e) { z.innerHTML = note('Lecture de ' + esc(gr.nom) + ' illisible : collez toute la réponse de claude.ai.', 'r'); return; }
    lectures.push({ nom: gr.nom, k: gr.k, caps: gr.caps, lecture: r });
    const { error } = await SB.rpc('noter_lecture', { p_captures: gr.caps.map(c => c.id), p_lecture: r });
    if (error) { z.innerHTML = note('Lecture non enregistrée : ' + esc(erreurRpc(error)), 'r'); return; }
    gr.caps.forEach(c => { c.lecture = r; });
  }
  ED.lectures = lectures;
  const c = L.comparerLectures(lectures);
  let h = c.alertes.length ? chk({ W: c.alertes }) : '';
  if (c.concordant) {
    h += note('<b>Captures concordantes</b> : mêmes joueurs, mêmes statistiques, même carte, même vainqueur. Gardez la capture la plus lisible ; les autres sont écartées et supprimées.')
      + '<label class="lab" for="ed-garder">Capture à garder</label><select id="ed-garder">' + lectures.map((x, i) => '<option value="' + i + '">' + esc(x.nom) + '</option>').join('') + '</select>'
      + '<div class="row-btns"><button class="btn sm" type="button" data-act="ed-garder">Garder celle-ci, écarter les autres et remplir le tableau</button></div>';
  } else {
    h += note('<b>Captures différentes</b> : le match doit passer en attente (un dossier s’ouvre dans « Litiges »).', 'a') + chk({ B: c.ecarts.slice(0, 12) }) + (c.ecarts.length > 12 ? '<p class="small dim">… et ' + (c.ecarts.length - 12) + ' autre(s) écart(s).</p>' : '')
      + '<div class="row-btns"><button class="btn sm" type="button" data-act="ed-attente-conc">Mettre en attente : captures différentes</button></div>';
  }
  z.innerHTML = h;
}
async function garderLectureSB() {
  const x = ED.lectures && ED.lectures[Number(v('ed-garder'))]; if (!x) return;
  const autres = ED.lectures.filter(y => y !== x).flatMap(y => y.caps.map(c => c.id));
  if (!confirm('Écarter et supprimer ' + autres.length + ' capture(s) identique(s) ? Seule celle de ' + x.nom + ' est conservée.')) return;
  const { data, error } = await SB.rpc('ecarter_captures', { p_match: ED.dbid, p_captures: autres, p_motif: 'Capture identique : une seule conservée' });
  if (error) { toast(erreurRpc(error), true); return; }
  if ((data || []).length) { const r = await SB.storage.from('captures').remove(data); if (r.error) toast('Captures écartées, mais fichiers non supprimés : ' + r.error.message, true); }
  ED.caps.forEach(c => { if (autres.indexOf(c.id) >= 0) c.statut = 'ecartee'; });
  ED.lignes = []; remplirDepuisLecture(x.lecture);
  toast('Capture de ' + x.nom + ' conservée, tableau rempli. Vérifiez chaque ligne, puis validez.');
  const z = $('#ed-conc'); if (z) z.innerHTML = ''; afficherCaptures();
}
async function accepterRetardSB(id) {
  const motif = prompt('Retard accepté pour un échec technique prouvé. Écrivez la preuve reçue (obligatoire) :');
  if (!motif || !motif.trim()) return;
  const { error } = await SB.rpc('accepter_capture_retard', { p_capture: id, p_motif: motif.trim() });
  if (error) { toast(erreurRpc(error), true); return; }
  const c = ED.caps.find(x => x.id === id); if (c) { c.exception = motif.trim(); c.statut = 'recue'; }
  Object.assign(ED, envoiDepuis(ED.caps)); toast('Retard accepté : la capture comptera.'); afficherCaptures(); majControles();
}
ACTIONS['ed-comparer'] = () => comparerLecturesSB();
ACTIONS['ed-garder'] = () => garderLectureSB();
ACTIONS['ed-attente-conc'] = () => { const c = L.comparerLectures(ED.lectures || []); const m = $('#e-motif'); if (m) m.value = 'Captures différentes : ' + c.ecarts.slice(0, 3).join(' '); deciderMatchSB('attente'); };
ACTIONS['ed-retard'] = b => accepterRetardSB(Number(b.dataset.id));

/* Administration : créneaux des matchs libres */
TAB.creneaux = {
  shell: () => '<div id="cr-etat"></div><div id="cr-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: afficherCreneaux
};
async function afficherCreneaux() {
  const z = $('#cr-liste'); if (!z) return;
  $('#cr-etat').innerHTML = PARAM.matchs_libres_ouverts === true ? note('Matchs libres <b>ouverts</b> : les membres peuvent en déclarer (au moins ' + PARAM.delai_declaration_h + ' h avant).') : note('Matchs libres <b>fermés</b> (réglage « matchs_libres_ouverts » dans Paramètres) : les membres ne peuvent pas encore en déclarer.', 'a');
  const { data, error } = await SB.from('creneaux').select('*, matchs(id, statut, captures(id, statut))').order('debut', { ascending: false }).limit(100);
  if (error) { z.innerHTML = note('Lecture impossible : ' + esc(error.message), 'r'); return; }
  await chargerContexte(null).catch(() => null);
  const nom = id => { const mat = CX && CX.parId[id]; return mat ? mat + ' ' + esc(CX.membres[mat].nom_gamer) : '—'; };
  const l = (data || []).slice().sort((a, b) => (a.statut === 'retenu' ? 0 : 1) - (b.statut === 'retenu' ? 0 : 1));
  z.innerHTML = l.length ? l.map(c => {
    const m = (c.matchs || [])[0], nCap = m ? (m.captures || []).filter(x => x.statut !== 'annulee').length : 0;
    // Captures dont le fichier est encore dans le stockage (une capture écartée ou annulée n'en a plus).
    const nFich = m ? (m.captures || []).filter(x => ['recue', 'retenue', 'refusee'].indexOf(x.statut) >= 0).length : 0;
    const passe = new Date(c.debut) < new Date(), finEnvoi = new Date(new Date(c.debut).getTime() + (Number(PARAM.plage_fin_h) * 60 + Number(PARAM.delai_capture_min)) * 60000);
    return '<div class="card-l"><div class="t"><b>L-' + c.id + ' · ' + dateLoc(c.debut) + '</b>'
      + '<div class="cr-badges">' + (c.vu_le ? '' : badge('Nouveau', 'a')) + badgeCr(c.statut) + '</div></div>'
      + '<dl class="cr-infos"><div><dt>carte prévue : </dt><dd>' + esc(c.carte_prevue || '—') + '</dd></div>'
      + '<div><dt>Organisateur </dt><dd>' + nom(c.organisateur_id) + '</dd></div>'
      + '<div><dt>HAAVK </dt><dd>' + nom(c.resp_haavk_id) + '</dd></div>'
      + '<div><dt>GTI </dt><dd>' + nom(c.resp_gti_id) + '</dd></div></dl>'
      + avertCarte(c, ' : l’organisateur a reçu une notification pour la changer')
      + (c.statut === 'retenu' ? note('Demande retenue. ' + esc(c.retenu_motif || '') + '. Le joueur a reçu un message neutre. Acceptez-la (le match est enregistré) ou refusez-la.', 'a') : '')
      + (c.motif ? '<p class="small">Motif : ' + esc(c.motif) + '</p>' : '')
      + (m ? '<p class="small">Match M-' + m.id + ' · ' + esc(ST_MATCH[m.statut] || m.statut) + ' · ' + nCap + ' capture(s)' + (c.statut === 'annonce' && passe && new Date() > finEnvoi && !nCap ? ' · <span class="err">aucune capture reçue : à refuser</span>' : '') + '</p>' : '')
      + '<div class="row-btns">' + (m ? '<button class="btn sm ghost" type="button" data-act="m-ouvrir" data-id="' + m.id + '">Ouvrir le match</button>' : '')
      + (c.statut === 'retenu' ? '<button class="btn sm" type="button" data-act="cr-decider" data-d="accepter" data-id="' + c.id + '">Accepter</button><button class="btn sm danger" type="button" data-act="cr-decider" data-d="refuser" data-id="' + c.id + '">Refuser</button>' : '')
      + ((c.statut === 'annonce' || c.statut === 'retenu') && !(m && m.statut === 'valide') ? '<button class="btn sm ghost" type="button" data-act="cr-annuler" data-id="' + c.id + '">Annuler</button>' : '')
      + (m && m.statut === 'annule' && nFich ? '<button class="btn sm danger" type="button" data-act="cr-suppr-captures" data-id="' + m.id + '">Supprimer les captures (' + nFich + ')</button>' : '') + '</div>'
      + ((c.statut === 'annonce' || c.statut === 'retenu') && !(m && m.statut === 'valide') ? '<details><summary class="small">Changer la carte prévue</summary><label>Nouvelle carte' + selectCartesLibres('cr-c-' + c.id, c.carte_prevue || '') + '</label><div class="row-btns"><button class="btn sm ghost" type="button" data-act="cr-carte" data-id="' + c.id + '">Enregistrer la carte prévue</button></div></details>' : '') + '</div>';
  }).join('') : note('Aucun match libre déclaré.');
  if ((data || []).some(c => !c.vu_le && c.statut !== 'retenu')) { await SB.rpc('marquer_creneaux_vus', {}); chargerCompteursAdmin().then(redessinerOnglets); }
}
ACTIONS['cr-decider'] = async b => {
  const d = b.dataset.d, motif = d === 'refuser' ? prompt('Motif du refus (facultatif, jamais montré au joueur) :') : '';
  if (motif === null) return;
  const { error } = await SB.rpc('decider_creneau', { p_creneau: Number(b.dataset.id), p_decision: d, p_motif: motif || null });
  if (error) { toast(erreurRpc(error), true); return; }
  toast(d === 'accepter' ? 'Demande acceptée : le match est enregistré et les responsables sont avertis.' : 'Demande refusée : le joueur a reçu un message neutre.');
  await afficherCreneaux(); await chargerCompteursAdmin(); redessinerOnglets();
};
ACTIONS['cr-carte'] = async b => {
  const carte = v('cr-c-' + b.dataset.id);
  if (!carte) { toast('Choisissez la carte prévue.', true); return; }
  const { error } = await SB.rpc('modifier_carte_prevue', { p_creneau: Number(b.dataset.id), p_carte: carte });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Carte prévue enregistrée : ' + carte + '.'); afficherCreneaux();
};
ACTIONS['cr-annuler'] = async b => {
  const motif = prompt('Annuler ce match libre. Motif (facultatif, envoyé aux joueurs concernés) :');
  if (motif === null) return;
  const { error } = await SB.rpc('annuler_creneau', { p_creneau: Number(b.dataset.id), p_motif: motif || null });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Match libre annulé : l’organisateur et les responsables sont avertis.'); afficherCreneaux();
};
// Match annulé : ses captures n'ont pas à être gardées (décision de Katana du 29/11/2026, migration 0026).
// 1. liste des fichiers, 2. suppression dans le stockage, 3. captures notées « écartées » et registre.
ACTIONS['cr-suppr-captures'] = async b => {
  const id = Number(b.dataset.id);
  const { data, error } = await SB.rpc('captures_match_annule', { p_match: id });
  if (error) { toast(erreurRpc(error), true); return; }
  const l = data || [];
  if (!confirm('Supprimer définitivement ' + l.length + ' capture(s) du match annulé M-' + id + ' ? Le registre du match reste.')) return;
  if (l.length) { const r = await SB.storage.from('captures').remove(l); if (r.error) { toast('Suppression impossible : ' + r.error.message, true); return; } }
  const n = await SB.rpc('noter_captures_match_annule', { p_match: id });
  if (n.error) { toast('Fichiers supprimés, mais captures non notées : ' + erreurRpc(n.error) + '. Recommencez.', true); return; }
  toast(n.data + ' capture(s) supprimée(s).'); afficherCreneaux();
};
// Lien « Données personnelles » (bas de page, inscription) : ouvre le chapitre 13 du règlement.
ACTIONS['voir-donnees'] = () => {
  if (location.hash !== '#reglement') { location.hash = 'reglement'; router(); }
  ouvrirChap('r-donnees');
};
/* Règlement (refonte du 06/12/2026) : textes inchangés. Téléphone : recherche, « L'essentiel en 5 points » et liste des chapitres,
   puis un chapitre à la fois ; ordinateur : sommaire à gauche, un chapitre à la fois à droite. */
const ICO_ESS = ['<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', '<path d="M5 20V10M10 20V4M15 20v-8M20 20v-5"/>', '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>', '<path d="M5 12l5 5 9-10"/>', '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'];
const reglTel = () => !matchMedia('(min-width:900px)').matches;
function initRegl() {
  const r = $('#regl'); if (!r || r.dataset.init) return; r.dataset.init = '1';
  $$('#toc button').forEach(b => { const m = b.textContent.match(/^(\d+)\. (.*)$/); b.innerHTML = '<span class="tn">' + (m ? m[1] : '') + '</span><span>' + esc(m ? m[2] : b.textContent) + '</span>' + ICO_CHEV; });
  const ul = $('#r-principes ul');
  if (ul) {
    const ess = '<div class="regl-ess carte-coins"><p class="surtitre">L’ESSENTIEL EN 5 POINTS</p><ul>' + $$('li', ul).map((li, i) => '<li><span>' + icoSvg(ICO_ESS[i] || ICO_ESS[4], 18) + '</span><span>' + li.innerHTML + '</span></li>').join('') + '</ul></div>';
    ul.insertAdjacentHTML('beforebegin', ess); ul.hidden = true;
    $('#regl-index-ess').innerHTML = ess.replace('regl-ess', 'regl-ess regl-ess-i');
  }
  $('#regl-q').addEventListener('input', majRegl);
  matchMedia('(min-width:900px)').addEventListener('change', majRegl);
}
function ouvrirChap(id) {
  if (UI.vue !== 'reglement') { location.hash = 'reglement'; router(); }
  UI.chap = id; const q = $('#regl-q'); if (q) q.value = '';
  majRegl();
  const el = document.getElementById(id); if (el) el.scrollIntoView({ block: 'start' });
}
const sansAccent = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function majRegl() {
  initRegl();
  const r = $('#regl'); if (!r) return;
  const arts = $$('#regl .chap'), q = sansAccent(($('#regl-q') || {}).value || '').trim().replace(/\s+/g, ' ');
  const res = $('#regl-res');
  if (q) {
    const tr = arts.map(a => { const t = a.textContent.replace(/\s+/g, ' '), i = sansAccent(t).indexOf(q); return i < 0 ? null : { a, t, i }; }).filter(Boolean);
    res.innerHTML = '<p class="surtitre">' + tr.length + ' CHAPITRE' + (tr.length > 1 ? 'S' : '') + ' POUR « ' + esc(($('#regl-q').value || '').trim()) + ' »</p>' + (tr.length ? tr.map(x => { const d = Math.max(0, x.i - 50); return '<button type="button" class="regl-r" data-goto="' + x.a.id + '"><b>' + esc(x.a.querySelector('h2').textContent.replace(/^(\d+)/, '$1. ')) + '</b><span class="small mute">' + (d ? '…' : '') + esc(x.t.slice(d, x.i)) + '<mark>' + esc(x.t.slice(x.i, x.i + q.length)) + '</mark>' + esc(x.t.slice(x.i + q.length, x.i + q.length + 90)) + '…</span></button>'; }).join('') : '<p class="mute">Aucun chapitre ne contient ce mot. Essaie un autre mot, ou écris à l’administration.</p>');
    res.hidden = false; r.classList.add('regl-cherche'); return;
  }
  res.hidden = true; r.classList.remove('regl-cherche');
  const cur = UI.chap || (reglTel() ? '' : 'r-principes');
  r.classList.toggle('regl-ouvert', !!cur);
  arts.forEach(a => a.classList.toggle('vu', a.id === cur));
  $$('#toc button').forEach(b => b.classList.toggle('on', b.dataset.goto === cur));
  const i = arts.findIndex(a => a.id === cur), suite = $('#regl-suite');
  const lib = a => esc(a.querySelector('h2').textContent.replace(/^(\d+)/, '$1. '));
  suite.innerHTML = i < 0 ? '' : (i > 0 ? '<button type="button" class="lien" data-goto="' + arts[i - 1].id + '">‹ ' + lib(arts[i - 1]) + '</button>' : '<span></span>') + (i < arts.length - 1 ? '<button type="button" class="lien" data-goto="' + arts[i + 1].id + '">' + lib(arts[i + 1]) + ' ›</button>' : '');
}
ACTIONS['regl-index'] = () => { UI.chap = ''; majRegl(); window.scrollTo(0, 0); };

/* Mon compte : matchs libres */
async function afficherMesMatchsLibres() {
  const z = $('#mes-matchs-libres'); if (!z || !SB || !DOS || !DOS.m) return;
  const { data, error } = await SB.rpc('liste_matchs_libres', {});
  if (error) { z.innerHTML = note('Matchs libres indisponibles pour le moment : ' + esc(texteSysteme(error.message)), 'r'); return; }
  const ouverts = PARAM.matchs_libres_ouverts === true, actif = DOS.m.statut === 'actif';
  let h = '';
  if (!ouverts) h += note('Les matchs libres ouvriront au lancement de la ligue. En attendant, seuls les matchs de l’administration comptent.');
  const l = data || [];
  h += l.length ? l.map(c => {
    const moi = [c.moi_organisateur ? 'organisateur' : '', c.moi_haavk ? 'responsable HAAVK' : '', c.moi_gti ? 'responsable GTI' : ''].filter(Boolean);
    const p = x => matTxt(x.matricule) + ' ' + esc(x.nom_gamer);
    let b = '<div class="card-l"><div class="t"><div><b>' + dateLoc(c.debut) + '</b><div class="small dim">carte prévue : ' + esc(c.carte_prevue || '—') + ' · organisateur ' + p(c.organisateur) + ' · HAAVK ' + p(c.haavk) + ' · GTI ' + p(c.gti) + '</div>'
      + (moi.length ? '<div class="small">Vous : ' + moi.join(', ') + '</div>' : '') + '</div>' + badgeCr(c.statut) + '</div>'
      + avertCarte(c, c.moi_organisateur ? ' : choisissez-en une autre avant l’heure de début' : '');
    if (c.statut === 'retenu') b += '<p class="small">Votre demande est transmise à l’administration, qui vous répondra.</p>';
    if (c.peut_envoyer) {
      b += note('Envoi des captures ouvert jusqu’au ' + dateLoc(c.fin_envoi) + '. Envoyez la capture de fin <b>au plus tard ' + PARAM.delai_capture_min + ' min après l’heure de fin affichée</b> : une capture en retard est rejetée. Au-delà de 8 joueurs par faction, envoyez le haut puis le bas du tableau.')
        + '<label class="lab" for="ml-f-' + c.id + '">Capture de fin de match</label><input type="file" id="ml-f-' + c.id + '" accept="image/*">'
        + '<label class="lab" for="ml-p-' + c.id + '">Partie</label><select id="ml-p-' + c.id + '"><option value="unique">Tableau complet</option><option value="haut">Haut du tableau</option><option value="bas">Bas du tableau</option></select>'
        + '<div class="row-btns"><button class="btn sm" type="button" data-act="ml-envoyer" data-id="' + c.id + '" data-m="' + c.match_id + '">Envoyer la capture</button></div>';
    }
    if ((c.mes_captures || []).length) b += '<ul class="taches">' + c.mes_captures.map(x => '<li><span>Capture envoyée (' + esc(PARTIES[x.partie] || x.partie) + ') le ' + dateLoc(x.envoyee_le) + '</span>' + (c.peut_envoyer && x.statut === 'recue' ? '<button class="btn sm ghost" type="button" data-act="ml-annuler-cap" data-id="' + x.id + '">Annuler pour renvoyer</button>' : '') + '</li>').join('') + '</ul>';
    if (c.moi_organisateur && (c.statut === 'annonce' || c.statut === 'retenu') && new Date(c.debut) > new Date()) b += '<label class="lab" for="ml-c-' + c.id + '">Carte prévue (modifiable jusqu’à l’heure de début)</label>' + selectCartesLibres('ml-c-' + c.id, c.carte_prevue)
      + '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="ml-carte" data-id="' + c.id + '">Changer la carte prévue</button><button class="btn sm ghost" type="button" data-act="ml-annuler" data-id="' + c.id + '">Annuler ce match</button></div>';
    return b + '</div>';
  }).join('') : '<p class="mute small">Aucun match libre annoncé pour l’instant.</p>';
  if (ouverts && actif) {
    h += '<details class="card-l" data-brouillon="match-libre"><summary><b>Déclarer un match libre</b></summary><p class="small mute">Au moins ' + PARAM.delai_declaration_h + ' h avant l’heure de début. Les deux responsables doivent être membres ; vous pouvez en être un, et une même personne peut l’être des deux factions. Un créneau = un match.</p>'
      + '<label class="lab" for="ml-debut">Date et heure de début (heure de Madagascar)</label><input type="datetime-local" id="ml-debut">'
      + '<label class="lab" for="ml-carte">Carte prévue</label>' + noteCartesIndispo() + selectCartesLibres('ml-carte', '') + '<p class="small dim">La carte peut changer le jour du match selon les cartes disponibles pour les joueurs présents. Vous pourrez changer la carte prévue jusqu’à l’heure de début.</p>'
      + champJoueur('ml-h', 'Responsable HAAVK', DOS.m.matricule || '') + '<div class="err small" id="ml-h-err"></div>'
      + champJoueur('ml-g', 'Responsable GTI') + '<div class="err small" id="ml-g-err"></div><div class="err small" id="ml-o-err"></div>'
      + '<div class="row-btns"><button class="btn sm" type="button" data-act="ml-declarer">Déclarer le match</button></div></details>';
  }
  z.innerHTML = h;
  if (ouverts && actif) {
    const joueurs = joueursPublies();
    for (const m of l.flatMap(c => [c.organisateur, c.haavk, c.gti]).concat(DOS.m)) {
      if (!m?.matricule) continue;
      const mat = String(m.matricule);
      const pseudos = m === DOS.m ? (m.comptes_jeu || []).map(c => c.pseudo) : joueurs.get(mat)?.pseudos || [];
      joueurs.set(mat, { mat, nom: m.nom_gamer, pseudos });
    }
    proposerJoueurs('ml-h', joueurs);
    proposerJoueurs('ml-g', joueurs);
  }
}
const NEUTRE = 'Ce matricule ne peut pas être retenu pour l’instant. Votre demande est transmise à l’administration, qui vous répondra.';
// Cartes du jeu (réglage « cartes_matchs_libres », migrations 0025 et 0030) et cartes indisponibles pour le moment
// (réglages « cartes_indisponibles » et « cartes_indisponibles_motif », migration 0030).
const listeCartes = x => String(x || '').split(',').map(y => y.trim()).filter(Boolean);
function cartesLibres() { return listeCartes(PARAM.cartes_matchs_libres); }
function cartesIndispo() { return listeCartes(PARAM.cartes_indisponibles); }
const carteIndispo = c => !!c && cartesIndispo().indexOf(c) >= 0;
// Message affiché quand au moins une carte est indisponible (texte simple, à passer dans esc).
function texteCartesIndispo() {
  const l = cartesIndispo(); if (!l.length) return '';
  const m = String(PARAM.cartes_indisponibles_motif || '').trim();
  return 'Certaines cartes sont indisponibles pour le moment : ' + l.join(', ') + '.' + (m ? ' Motif : ' + m : '');
}
const noteCartesIndispo = () => texteCartesIndispo() ? note(esc(texteCartesIndispo()), 'a') : '';
// Avertissement sur un match libre à venir dont la carte prévue est devenue indisponible.
function avertCarte(c, quoi) {
  if (!carteIndispo(c.carte_prevue) || ['annonce', 'retenu'].indexOf(c.statut || 'annonce') < 0 || new Date(c.debut) <= new Date()) return '';
  return note('La carte prévue (' + esc(c.carte_prevue) + ') est indisponible pour le moment' + (quoi || '') + '.', 'a');
}
// Cartes de l'éditeur de match : rotation des matchs de Katana puis cartes des matchs libres (réglages), sans doublon.
function cartesConnues() {
  const l = String(PARAM.rotation_cartes || '').split(',').map(x => x.trim()).filter(Boolean).concat(cartesLibres());
  const u = l.filter((x, i) => l.indexOf(x) === i);
  return u.length ? u : L.CARTES.slice();
}
// Choix de la carte prévue : cartes du jeu disponibles seulement ; la carte déjà choisie reste affichée.
function selectCartesLibres(id, val) {
  const l = cartesLibres().filter(x => !carteIndispo(x));
  if (val && l.indexOf(val) < 0) l.unshift(val);
  return '<select id="' + id + '"><option value="">— Choisir la carte —</option>' + l.map(x => '<option value="' + esc(x) + '"' + (x === val ? ' selected' : '') + '>' + esc(x) + (carteIndispo(x) ? ' (indisponible)' : '') + '</option>').join('') + '</select>';
}
ACTIONS['ml-declarer'] = async () => {
  ['ml-h-err', 'ml-g-err', 'ml-o-err'].forEach(i => { $('#' + i).textContent = ''; });
  const debut = L.normDT(v('ml-debut'));
  if (!L.validDT(debut)) { toast('Indiquez la date et l’heure de début.', true); return; }
  if (!v('ml-carte')) { toast('Choisissez la carte prévue.', true); return; }
  for (const id of ['ml-h', 'ml-g']) {
    if (!RECH.matricule(v(id))) {
      $('#' + id + '-err').textContent = 'Choisis un responsable dans la liste ou saisis son matricule.';
      $('#' + id).focus();
      return;
    }
  }
  const { data, error } = await SB.rpc('declarer_match_libre', { p: { debut: locISO(debut), carte: v('ml-carte'), resp_haavk: Number(RECH.matricule(v('ml-h'))), resp_gti: Number(RECH.matricule(v('ml-g'))) } });
  if (error) { toast(erreurRpc(error), true); return; }
  if (data.statut === 'retenu') {
    const ch = data.champs || [];
    if (ch.indexOf('resp_haavk') >= 0) $('#ml-h-err').textContent = NEUTRE;
    if (ch.indexOf('resp_gti') >= 0) $('#ml-g-err').textContent = NEUTRE;
    if (ch.indexOf('organisateur') >= 0) $('#ml-o-err').textContent = 'Votre demande ne peut pas être enregistrée pour l’instant. Elle est transmise à l’administration, qui vous répondra.';
    oublierBrouillon('match-libre'); toast('Demande transmise à l’administration.', true); return;
  }
  oublierBrouillon('match-libre'); toast('Match libre enregistré. Les responsables sont avertis.'); afficherMesMatchsLibres();
};
ACTIONS['ml-carte'] = async b => {
  const carte = v('ml-c-' + b.dataset.id);
  if (!carte) { toast('Choisissez la carte prévue.', true); return; }
  const { error } = await SB.rpc('modifier_carte_prevue', { p_creneau: Number(b.dataset.id), p_carte: carte });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Carte prévue enregistrée : ' + carte + '.'); afficherMesMatchsLibres();
};
ACTIONS['ml-annuler'] = async b => {
  if (!confirm('Annuler ce match libre ? Les responsables seront avertis.')) return;
  const { error } = await SB.rpc('annuler_creneau', { p_creneau: Number(b.dataset.id), p_motif: null });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Match libre annulé.'); afficherMesMatchsLibres();
};
ACTIONS['ml-envoyer'] = async b => {
  const id = b.dataset.id, match = b.dataset.m, f = ($('#ml-f-' + id).files || [])[0];
  if (!f) { toast('Choisissez d’abord la capture.', true); return; }
  b.disabled = true; b.textContent = 'Envoi en cours…';
  try {
    const img = await reduireImage(f, 2000, 0.88);
    const chemin = match + '/m' + DOS.m.id + '-' + Date.now() + '.jpg';
    const up = await SB.storage.from('captures').upload(chemin, img, { contentType: 'image/jpeg' });
    if (up.error) throw new Error(erreurStockage(up.error, 'captures'));
    const { error } = await SB.rpc('envoyer_capture', { p_chemin: chemin, p_partie: v('ml-p-' + id) });
    if (error) { await SB.storage.from('captures').remove([chemin]); throw new Error(erreurRpc(error)); }
    toast('Capture envoyée. L’heure d’envoi est notée par le serveur.');
  } catch (e) { toast('Envoi impossible : ' + e.message, true); }
  afficherMesMatchsLibres();
};
ACTIONS['ml-annuler-cap'] = async b => {
  if (!confirm('Annuler cette capture pour en envoyer une autre ?')) return;
  const { data, error } = await SB.rpc('annuler_ma_capture', { p_capture: Number(b.dataset.id) });
  if (error) { toast(erreurRpc(error), true); return; }
  if (data) await SB.storage.from('captures').remove([data]);
  toast('Capture annulée : envoyez la bonne.'); afficherMesMatchsLibres();
};

/* ----- Sondage permanent des disponibilités (migration 0032, demande de Katana du 03/12/2026) ----- */
// Aucune date de clôture : ouvert en permanence. Une seule réponse par membre, modifiable à tout moment (la nouvelle
// remplace l'ancienne). Réservé aux membres actifs non suspendus ; le suspendu voit le même message que pour ses démarches.
const DISPO_JOURS = [['lun', 'Lun', 'Lundi'], ['mar', 'Mar', 'Mardi'], ['mer', 'Mer', 'Mercredi'], ['jeu', 'Jeu', 'Jeudi'], ['ven', 'Ven', 'Vendredi'], ['sam', 'Sam', 'Samedi'], ['dim', 'Dim', 'Dimanche']];
// Créneaux changés le 03/12/2026 (demande de Katana, migration 0033) : avant, 17h–19h, 19h–21h et 21h–23h. Une réponse
// enregistrée avec ces anciens créneaux est gardée telle quelle dans la base, mais ces cases ne sont plus affichées ni comptées :
// le membre voit un message pour refaire sa grille, et le bandeau de l'Accueil revient tant qu'il ne l'a pas fait.
const DISPO_CRENEAUX = [['12-14', '12h–14h'], ['14-16', '14h–16h'], ['16-18', '16h–18h'], ['18-20', '18h–20h'], ['20-22', '20h–22h']];
const dispoConnue = c => DISPO_JOURS.some(x => x[0] === c.jour) && DISPO_CRENEAUX.some(x => x[0] === c.creneau);
const dispoAnciens = l => !!l && (l.cases || []).some(c => !dispoConnue(c));
const DISPO_OBSTACLES = [['horaires', 'Horaires'], ['connexion', 'Connexion ou forfait'], ['annonce_tardive', 'Annonce trop tardive'], ['matchs_longs', 'Matchs trop longs'], ['niveau', 'Niveau'], ['rien', 'Rien, je joue souvent'], ['autre', 'Autre']];
const DISPO_PREAVIS = [['jour_meme', 'Le jour même'], ['veille', 'La veille'], ['2_3_jours', '2–3 jours avant']];
const DISPO_NIV = { possible: 'Possible', ideal: 'Idéal' }, DISPO_SYM = { possible: '✓', ideal: '★' };
// Délais cochés (migration 0060 : plusieurs choix) ; une réponse d'avant la 0060 n'a que le délai unique « preavis ».
const dispoPreavis = l => (l && (l.preavis_choix && l.preavis_choix.length ? l.preavis_choix : l.preavis ? [l.preavis] : [])) || [];
const DISPO_PERM = 'Ouvert en permanence. Modifiable à tout moment.';
const dispoLib = (liste, k) => (liste.find(x => x[0] === k) || [k, k])[1];
const dispoCase = k => { const [j, c] = k.split(' '); return dispoLib(DISPO_JOURS.map(x => [x[0], x[2]]), j) + ', ' + dispoLib(DISPO_CRENEAUX, c); };
let DISPO = null, DISPO_PROM = null, DISPO_GRILLE = {};
// État du membre connecté (mes_disponibilites) : non_membre, non_actif, suspendu, vide ou rempli. null : migration 0032 absente.
function lireMesDispos(force) {
  if (!SB || !SESSION) return Promise.resolve(null);
  const uid = SESSION.user.id;
  if (!force && DISPO && DISPO.uid === uid) return Promise.resolve(DISPO);
  if (!force && DISPO_PROM && DISPO_PROM.uid === uid) return DISPO_PROM;
  const pr = SB.rpc('mes_disponibilites').then(({ data, error }) => { if (error || !data || !SESSION || SESSION.user.id !== uid) return null; DISPO = Object.assign({ uid }, data); return DISPO; });
  pr.uid = uid; DISPO_PROM = pr; return pr;
}
async function afficherMesDispos(apres) {
  const z = $('#mes-dispos'); if (!z) return;
  const d = await lireMesDispos(true);
  if (!z.isConnected) return;
  if (!d || d.etat === 'non_membre' || d.etat === 'non_actif') { z.hidden = true; z.innerHTML = ''; return; }
  z.hidden = false;
  z.innerHTML = d.etat === 'suspendu' ? '<h3>Mes disponibilités</h3>' + note(esc(d.message || 'Démarche impossible pendant une suspension.'), 'a') : htmlMesDispos(d);
  majCompteurDispos();
  if (apres) apres();
  if (UI.versDispos) { UI.versDispos = false; z.scrollIntoView({ block: 'start' }); }
}
function htmlMesDispos(d) {
  const l = d.etat === 'rempli' ? d.ligne || {} : null;
  DISPO_GRILLE = {}; ((l && l.cases) || []).filter(dispoConnue).forEach(c => { DISPO_GRILLE[c.jour + ' ' + c.creneau] = c.niveau; });
  const obs = (l && l.obstacles) || [], pre = dispoPreavis(l);
  const cel = k => { const n = DISPO_GRILLE[k] || ''; return '<button type="button" class="dp-c' + (n ? ' ' + n[0] : '') + '" data-act="dispo-case" data-k="' + k + '" aria-label="' + esc(dispoCase(k) + ' : ' + (DISPO_NIV[n] || 'vide')) + '"><span aria-hidden="true">' + (DISPO_SYM[n] || '') + '</span></button>'; };
  return '<h3>Mes disponibilités</h3><p class="dispo-perm">' + DISPO_PERM + '</p>'
    + (l ? '<p class="small mute" id="dp-maj">Mis à jour le ' + dateLoc(l.maj_le) + '</p>'
      + (dispoAnciens(l) ? '<div id="dp-anciens">' + note('Les horaires ont changé : ' + DISPO_CRENEAUX.map(c => c[1]).join(', ') + '. Ta réponse utilisait les anciens horaires (17h–19h, 19h–21h ou 21h–23h) : ces cases ont été retirées de ta grille. Vérifie ta grille et enregistre de nouveau.', 'a') + '</div>' : '')
      : '<div class="dispo-vide"><b>Indique quand tu peux jouer</b><p class="small" style="margin:4px 0 0">Tes réponses aident l’administration à choisir les jours et les heures des matchs LEAGUE UV. Tu n’as encore rien rempli.</p></div>')
    + '<fieldset class="dispo-q"><legend>1. Quand peux-tu jouer ?</legend><p class="small mute">Heure de Madagascar. Touche une case : une fois = Possible, deux fois = Idéal, trois fois = case vide.</p>'
    + '<div class="dispo-leg" aria-hidden="true"><span><i></i>Vide</span><span><i class="p">' + DISPO_SYM.possible + '</i>Possible</span><span><i class="i">' + DISPO_SYM.ideal + '</i>Idéal</span></div>'
    + '<div class="dispo-grille" role="group" aria-label="Grille des disponibilités"><span></span>' + DISPO_CRENEAUX.map(c => '<span class="dh">' + c[1].replace('–', '–<br>') + '</span>').join('')
    + DISPO_JOURS.map(j => '<span class="dj">' + j[1] + '</span>' + DISPO_CRENEAUX.map(c => cel(j[0] + ' ' + c[0])).join('')).join('') + '</div>'
    + '<p class="small" id="dp-cpt" aria-live="polite"></p></fieldset>'
    + '<fieldset class="dispo-q"><legend>2. Qu’est-ce qui t’empêche de jouer plus souvent ?</legend><p class="small mute">Plusieurs choix possibles.</p><div class="dispo-opts">'
    + DISPO_OBSTACLES.map(o => '<label class="coche"><input type="checkbox" name="dp-obs" value="' + o[0] + '"' + (obs.indexOf(o[0]) >= 0 ? ' checked' : '') + '><span>' + esc(o[1]) + '</span></label>').join('') + '</div>'
    + '<label class="lab" for="dp-obs-autre">Autre réponse : écris-la (facultatif, 100 caractères au plus)</label><input type="text" id="dp-obs-autre" maxlength="100" value="' + esc((l && l.obstacles_autre) || '') + '" placeholder="Exemple : mon travail le soir"></fieldset>'
    + '<fieldset class="dispo-q"><legend>3. Prévenu combien de temps avant ?</legend><p class="small mute">Plusieurs choix possibles.</p><div class="dispo-opts">'
    + DISPO_PREAVIS.map(o => '<label class="coche"><input type="checkbox" name="dp-pre" value="' + o[0] + '"' + (pre.indexOf(o[0]) >= 0 ? ' checked' : '') + '><span>' + esc(o[1]) + '</span></label>').join('') + '</div>'
    + '<label class="lab" for="dp-pre-autre">Autre réponse : écris-la (facultatif, 100 caractères au plus)</label><input type="text" id="dp-pre-autre" maxlength="100" value="' + esc((l && l.preavis_autre) || '') + '" placeholder="Exemple : une semaine avant"></fieldset>'
    + '<fieldset class="dispo-q"><legend>4. Autre créneau ou commentaire</legend><label class="lab" for="dp-com">Facultatif, 200 caractères au plus</label><input type="text" id="dp-com" maxlength="200" value="' + esc((l && l.commentaire) || '') + '" placeholder="Exemple : le dimanche matin aussi"></fieldset>'
    + '<div id="dp-err" class="err dp-err" role="alert"></div><div class="row-btns"><button class="btn" type="button" data-act="dispo-enregistrer">Enregistrer mes disponibilités</button></div><div id="dp-ok" aria-live="polite"></div>';
}
function majCompteurDispos() {
  const z = $('#dp-cpt'); if (!z) return;
  const v = Object.values(DISPO_GRILLE), i = v.filter(x => x === 'ideal').length, p = v.filter(x => x === 'possible').length, n = i + p;
  z.textContent = n ? n + (n > 1 ? ' cases cochées' : ' case cochée') + ' : ' + i + (i > 1 ? ' idéales' : ' idéale') + ', ' + p + (p > 1 ? ' possibles' : ' possible') + '.' : 'Aucune case cochée.';
}
ACTIONS['dispo-case'] = b => {
  const k = b.dataset.k, n = { '': 'possible', possible: 'ideal', ideal: '' }[DISPO_GRILLE[k] || ''];
  if (n) DISPO_GRILLE[k] = n; else delete DISPO_GRILLE[k];
  b.className = 'dp-c' + (n ? ' ' + n[0] : ''); b.firstChild.textContent = DISPO_SYM[n] || '';
  b.setAttribute('aria-label', dispoCase(k) + ' : ' + (DISPO_NIV[n] || 'vide'));
  majCompteurDispos(); const e = $('#dp-err'); if (e) e.textContent = ''; const ok = $('#dp-ok'); if (ok) ok.innerHTML = '';
};
ACTIONS['dispo-enregistrer'] = async b => {
  const err = $('#dp-err'), ok = $('#dp-ok'); err.textContent = ''; ok.innerHTML = '';
  // Ordre de la grille (lundi d'abord, puis les créneaux dans l'ordre de la journée).
  const cases = [];
  DISPO_JOURS.forEach(j => DISPO_CRENEAUX.forEach(c => { const n = DISPO_GRILLE[j[0] + ' ' + c[0]]; if (n) cases.push({ jour: j[0], creneau: c[0], niveau: n }); }));
  if (!cases.length) { err.textContent = 'Coche au moins une case dans la grille.'; return; }
  const obstacles = Array.from(document.querySelectorAll('input[name="dp-obs"]:checked')).map(x => x.value);
  const preavis_choix = Array.from(document.querySelectorAll('input[name="dp-pre"]:checked')).map(x => x.value);
  const obstacles_autre = v('dp-obs-autre') || null, preavis_autre = v('dp-pre-autre') || null, commentaire = v('dp-com') || null;
  b.disabled = true;
  const { data, error } = await SB.rpc('enregistrer_disponibilites', { p_cases: cases, p_obstacles: obstacles, p_commentaire: commentaire, p_preavis_choix: preavis_choix, p_preavis_autre: preavis_autre, p_obstacles_autre: obstacles_autre });
  b.disabled = false;
  if (error) { err.textContent = 'Enregistrement impossible : ' + erreurRpc(error); return; }
  DISPO = { uid: SESSION.user.id, etat: 'rempli', ligne: { cases, obstacles, obstacles_autre, preavis: preavis_choix[0] || null, preavis_choix, preavis_autre, commentaire, maj_le: data || new Date().toISOString() } }; DISPO_PROM = null;
  const z = $('#mes-dispos'); z.innerHTML = htmlMesDispos(DISPO); majCompteurDispos();
  const o = $('#dp-ok'); o.innerHTML = note('Enregistré. Tu peux modifier à tout moment.'); o.setAttribute('tabindex', '-1'); o.focus({ preventScroll: false });
};

/* Administration > Disponibilités : grille des réponses (membres actifs), listes par case, obstacles, préavis, export CSV. */
let DPA = null;
TAB.disponibilites = {
  shell: () => '<div id="dp-adm"><p class="mute attente" role="status"><span>Chargement…</span></p></div>',
  body: () => '',
  charger: afficherDisposAdmin
};
async function afficherDisposAdmin() {
  const z = $('#dp-adm'); if (!z || !SB) return;
  const [a, b] = await Promise.all([
    SB.from('disponibilites').select('membre_id, cases, obstacles, obstacles_autre, preavis, preavis_choix, preavis_autre, commentaire, maj_le'),
    SB.from('membres').select('id, matricule, nom_gamer, alias, statut, comptes_jeu(pseudo, statut)').eq('statut', 'actif')
  ]);
  if (!z.isConnected) return;
  if (a.error) { z.innerHTML = note(/exist|schema cache|introuvable/i.test(a.error.message) ? 'Disponibilités : la migration 0032 n’a pas encore été exécutée dans Supabase.' : 'Lecture impossible : ' + esc(a.error.message), 'r'); return; }
  if (b.error) { z.innerHTML = note('Lecture impossible : ' + esc(b.error.message), 'r'); return; }
  const actifs = {};
  (b.data || []).forEach(m => { const c = (m.comptes_jeu || []).find(x => x.statut === 'actif') || (m.comptes_jeu || []).find(x => x.statut !== 'remplace') || null; actifs[m.id] = { mat: m.matricule, nom: m.alias || m.nom_gamer, pseudo: c ? c.pseudo : '' }; });
  const toutes = (a.data || []).map(d => Object.assign({}, d, { anciens: dispoAnciens(d), cases: (d.cases || []).filter(dispoConnue) }));
  const lignes = toutes.filter(d => actifs[d.membre_id]).map(d => Object.assign({ m: actifs[d.membre_id] }, d)).sort((x, y) => (x.m.mat || 0) - (y.m.mat || 0));
  DPA = { lignes, nbActifs: Object.keys(actifs).length, ignorees: toutes.length - lignes.length, anciens: lignes.filter(d => d.anciens).length, sel: DPA && DPA.sel };
  const cpt = {};
  lignes.forEach(d => (d.cases || []).forEach(c => { const k = c.jour + ' ' + c.creneau; cpt[k] = cpt[k] || { possible: 0, ideal: 0 }; if (cpt[k][c.niveau] !== undefined) cpt[k][c.niveau]++; }));
  DPA.cpt = cpt;
  if (!DPA.sel || !cpt[DPA.sel]) DPA.sel = Object.keys(cpt).sort((x, y) => (cpt[y].possible + cpt[y].ideal) - (cpt[x].possible + cpt[x].ideal) || cpt[y].ideal - cpt[x].ideal)[0] || null;
  z.innerHTML = htmlDisposAdmin();
}
function htmlDisposAdmin() {
  const { lignes, nbActifs, ignorees, anciens, cpt } = DPA, X = lignes.length;
  const max = Math.max(1, ...Object.values(cpt).map(c => c.possible + c.ideal));
  const cel = k => {
    const c = cpt[k] || { possible: 0, ideal: 0 }, t = c.possible + c.ideal, al = t ? 0.12 + 0.68 * t / max : 0;
    return '<button type="button" class="dpa-c' + (al > 0.5 ? ' fonce' : '') + (t ? '' : ' zero') + (DPA.sel === k ? ' on' : '') + '" data-act="dispo-adm-case" data-k="' + k + '"' + (t ? ' style="background:rgba(53,214,111,' + al.toFixed(2) + ');border-color:var(--green2)"' : '')
      + ' aria-label="' + esc(dispoCase(k) + ' : ' + t + ' joueur' + (t > 1 ? 's' : '') + ', dont ' + c.possible + ' possible et ' + c.ideal + ' idéal') + '"' + (DPA.sel === k ? ' aria-pressed="true"' : '') + '>'
      + '<span aria-hidden="true">' + t + '</span><small aria-hidden="true">' + DISPO_SYM.possible + c.possible + ' ' + DISPO_SYM.ideal + c.ideal + '</small></button>';
  };
  const compte = (liste, cle) => liste.map(o => [o[1], lignes.filter(d => cle(d, o[0])).length]);
  const tableau = (titre, col, rows) => '<div class="panel"><h3>' + titre + '</h3><div class="scroll"><table><thead><tr><th>' + col + '</th><th>Réponses</th><th>Part</th></tr></thead><tbody>'
    + rows.map(([l, n]) => '<tr><td>' + esc(l) + '</td><td class="num"><b>' + n + '</b></td><td class="num small">' + (X ? Math.round(100 * n / X) + ' %' : '—') + '</td></tr>').join('') + '</tbody></table></div></div>';
  let h = '<div class="panel"><div class="dpa-bilan"><p class="dpa-ind"><b>' + X + '</b> inscrit' + (X > 1 ? 's ont' : ' a') + ' répondu sur <b>' + nbActifs + '</b></p>'
    + '<button class="btn sm" type="button" data-act="dispo-csv"' + (X ? '' : ' disabled') + '>Exporter en CSV</button></div>'
    + '<p class="small mute">Sondage ouvert en permanence, modifiable à tout moment par chaque membre. Inscrits = membres actifs ; seules leurs réponses sont comptées' + (ignorees ? ' (' + ignorees + ' réponse' + (ignorees > 1 ? 's' : '') + ' de membres qui ne sont plus actifs, non comptée' + (ignorees > 1 ? 's' : '') + ')' : '') + '.</p>'
    + (anciens ? note(anciens + ' réponse' + (anciens > 1 ? 's utilisent' : ' utilise') + ' encore les anciens horaires (17h–19h, 19h–21h, 21h–23h, avant le 03/12/2026) : ces cases ne sont pas comptées. Le membre voit un message pour refaire sa grille.', 'a') : '')
    + '</div>';
  h += '<div class="panel"><h3>Joueurs disponibles par créneau</h3><p class="small mute">Heure de Madagascar. Sélectionnez une case pour voir les joueurs. Le vert le plus vif indique le plus grand nombre de joueurs.</p>'
    + '<div class="dpa-legende"><b>Total</b><span>' + DISPO_SYM.possible + ' Possible</span><span>' + DISPO_SYM.ideal + ' Idéal</span></div>'
    + '<div class="dispo-grille"><span></span>' + DISPO_CRENEAUX.map(c => '<span class="dh">' + c[1].replace('–', '–<br>') + '</span>').join('')
    + DISPO_JOURS.map(j => '<span class="dj">' + j[1] + '</span>' + DISPO_CRENEAUX.map(c => cel(j[0] + ' ' + c[0])).join('')).join('') + '</div>'
    + '<div id="dpa-liste" aria-live="polite" aria-atomic="true">' + htmlListeDispo() + '</div></div>';
  h += '<div class="dpa-stats">' + tableau('Ce qui empêche de jouer plus souvent', 'Réponse', compte(DISPO_OBSTACLES, (d, k) => (d.obstacles || []).indexOf(k) >= 0).concat([['Autre réponse écrite', lignes.filter(d => d.obstacles_autre).length]]));
  h += tableau('Prévenu combien de temps avant (plusieurs choix possibles)', 'Délai', compte(DISPO_PREAVIS, (d, k) => dispoPreavis(d).indexOf(k) >= 0)
    .concat([['Autre réponse écrite', lignes.filter(d => d.preavis_autre).length], ['Sans réponse', lignes.filter(d => !dispoPreavis(d).length && !d.preavis_autre).length]])) + '</div>';
  const libres = (titre, cle) => { const ls = lignes.filter(d => d[cle]); return '<div class="panel"><h3>' + titre + '</h3>' + (ls.length ? '<ul class="taches">' + ls.map(d => '<li><span><b>' + matTxt(d.m.mat) + '</b> · ' + esc(d[cle]) + '</span><span class="dim small nowrap">' + dateLoc(d.maj_le) + '</span></li>').join('') + '</ul>' : '<p class="mute small">Aucune autre réponse.</p>') + '</div>'; };
  h += libres('Ce qui empêche de jouer : autres réponses écrites', 'obstacles_autre');
  h += libres('Délai de prévenance : autres réponses écrites', 'preavis_autre');
  const com = lignes.filter(d => d.commentaire);
  h += '<div class="panel"><h3>Autres créneaux et commentaires</h3>' + (com.length ? '<ul class="taches">' + com.map(d => '<li><span><b>' + matTxt(d.m.mat) + '</b> · ' + esc(d.commentaire) + '</span><span class="dim small nowrap">' + dateLoc(d.maj_le) + '</span></li>').join('') + '</ul>' : '<p class="mute small">Aucun commentaire.</p>') + '</div>';
  return h;
}
function htmlListeDispo() {
  const k = DPA.sel;
  if (!k) return '<p class="mute small" style="margin-top:12px">' + (DPA.lignes.length ? 'Touchez une case pour voir la liste des joueurs.' : 'Aucune réponse pour le moment.') + '</p>';
  const ls = DPA.lignes.map(d => ({ d, n: ((d.cases || []).find(c => c.jour + ' ' + c.creneau === k) || {}).niveau })).filter(x => x.n).sort((x, y) => (x.n === 'ideal' ? 0 : 1) - (y.n === 'ideal' ? 0 : 1) || (x.d.m.mat || 0) - (y.d.m.mat || 0));
  return '<h3 id="dpa-selection">' + esc(dispoCase(k)) + ' · ' + ls.length + ' joueur' + (ls.length > 1 ? 's' : '') + '</h3>'
    + (ls.length ? '<div class="scroll"><table aria-labelledby="dpa-selection"><thead><tr><th>Matricule</th><th>Pseudo</th><th>Alias</th><th>Statut</th></tr></thead><tbody>'
      + ls.map(x => '<tr><td class="nowrap">' + matTxt(x.d.m.mat) + '</td><td data-label="Pseudo">' + esc(x.d.m.pseudo || '—') + '</td><td data-label="Alias">' + esc(x.d.m.nom) + '</td><td>' + badge(DISPO_NIV[x.n], x.n === 'ideal' ? 'g' : 'o') + '</td></tr>').join('') + '</tbody></table></div>'
      : '<p class="mute small">Personne n’est disponible sur ce créneau.</p>');
}
ACTIONS['dispo-adm-case'] = b => {
  if (!DPA) return; DPA.sel = b.dataset.k;
  document.querySelectorAll('#dp-adm .dpa-c').forEach(x => { const on = x.dataset.k === DPA.sel; x.classList.toggle('on', on); if (on) x.setAttribute('aria-pressed', 'true'); else x.removeAttribute('aria-pressed'); });
  $('#dpa-liste').innerHTML = htmlListeDispo();
};
ACTIONS['dispo-csv'] = () => {
  if (!DPA || !DPA.lignes.length) return;
  const cols = ['matricule', 'pseudo', 'alias', 'mis_a_jour'], tete = ['Matricule', 'Pseudo', 'Alias', 'Mis à jour le'];
  DISPO_JOURS.forEach(j => DISPO_CRENEAUX.forEach(c => { cols.push(j[0] + ' ' + c[0]); tete.push(j[1] + ' ' + c[1]); }));
  cols.push('obstacles', 'obstacles_autre', 'preavis', 'preavis_autre', 'commentaire'); tete.push('Ce qui empêche de jouer', 'Ce qui empêche de jouer (autre réponse)', 'Prévenu avant', 'Prévenu avant (autre réponse)', 'Commentaire');
  const rows = DPA.lignes.map(d => {
    const r = { matricule: matTxt(d.m.mat), alias: d.m.nom, pseudo: d.m.pseudo, mis_a_jour: dateLoc(d.maj_le),
      obstacles: (d.obstacles || []).map(o => dispoLib(DISPO_OBSTACLES, o)).join(', '), obstacles_autre: d.obstacles_autre || '', preavis: dispoPreavis(d).map(o => dispoLib(DISPO_PREAVIS, o)).join(', '), preavis_autre: d.preavis_autre || '', commentaire: d.commentaire || '' };
    (d.cases || []).forEach(c => { r[c.jour + ' ' + c.creneau] = DISPO_NIV[c.niveau] || ''; });
    return r;
  });
  const t = csv(rows, cols).replace(/^(﻿)[^\r\n]*/, (x, bom) => bom + tete.join(';'));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv;charset=utf-8' })); a.download = 'DFMM_disponibilites_' + now().slice(0, 10) + '.csv';
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  toast('Fichier CSV téléchargé (' + rows.length + ' réponse' + (rows.length > 1 ? 's' : '') + ').');
};

/* ----- Prochains événements (migration 0016, décisions de Katana du 22/11/2026) ----- */
// Rubrique des membres connectés : prochain match de Katana (calendrier automatique, rotation des cartes, « Je participe »,
// code et mot de passe de la salle pour les membres actifs non suspendus), matchs libres annoncés, événements communautaires.
const ST_JOUR = { prevu: 'Prévu', reporte: 'Reporté', annule: 'Annulé' };
const heureLoc = loc => loc ? loc.slice(11, 13) + ' h ' + loc.slice(14, 16) : '—';
const jourTxt = iso => { const l = isoLoc(iso); return l ? fD(l.slice(0, 10)) + ' à ' + heureLoc(l) : '—'; };
const ouvertureTxt = (iso, min) => { if (!iso) return ''; return heureLoc(L.versLocal(new Date(new Date(iso).getTime() - Number(min || 0) * 60000).toISOString())); };
let EVT_SEQ = 0, EVT = null;
async function rendreEvenements() {
  const z = $('#ev-zone'); if (!z) return;
  if (!SB) { z.innerHTML = note('Connexion impossible pour le moment.', 'r'); return; }
  if (!PRET) { z.innerHTML = '<p class="mute attente" role="status"><span>Chargement…</span></p>'; return; }
  if (!SESSION) { z.innerHTML = '<div class="ev-visiteur carte-coins"><span class="ic-carre">' + icoSvg(ICO_CAL, 28) + '</span><h2>Réservé aux membres</h2><p class="mute">Les dates des matchs, les cartes, le code de la salle et les matchs libres sont visibles une fois connecté.</p><div class="row-btns"><a class="btn" href="#compte">Se connecter</a><a class="btn ghost" href="#inscription">Rejoindre la ligue</a></div></div>'; return; }
  const n = ++EVT_SEQ;
  if (!EVT) z.innerHTML = '<p class="mute attente" role="status"><span>Chargement…</span></p>';
  const { data, error } = await SB.rpc('prochains_evenements');
  if (n !== EVT_SEQ || !z.isConnected) return;
  if (error) { z.innerHTML = note(esc(erreurRpc(error)) + (/membres/.test(error.message || '') ? ' Votre inscription doit être approuvée.' : ''), 'a'); return; }
  EVT = data; z.innerHTML = htmlEvenements(data);
  majRappels();
}
// Événements (refonte du 06/12/2026) : filtres, « Cette semaine » puis « Plus tard », une carte par événement qui se déplie
// (le prochain match de Katana et les matchs libres que j'organise sont dépliés d'office), rotation des cartes et rappels à côté.
const ICO_CAL = '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5"/>';
const ICO_CADENAS = '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
const JOURS_AB = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM'], MOIS_AB = ['JANV.', 'FÉVR.', 'MARS', 'AVR.', 'MAI', 'JUIN', 'JUIL.', 'AOÛT', 'SEPT.', 'OCT.', 'NOV.', 'DÉC.'];
function blocDate(iso, mois) { const l = isoLoc(iso) || ''; const d = l.slice(0, 10); return '<span class="ev-date"><small>' + (L.validD(d) ? (mois ? MOIS_AB[Number(d.slice(5, 7)) - 1] : JOURS_AB[L.dow(d)]) : '') + '</small><b>' + (L.validD(d) ? Number(d.slice(8, 10)) : '—') + '</b></span>'; }
function blocSalle(code, mdp, voit, saisie, ouverture) {
  if (!voit) return '<p class="mute small">Code et mot de passe de la salle : réservés aux membres actifs non suspendus.</p>';
  if (!code && !mdp) return '<p class="mute small">' + (saisie ? 'Code et mot de passe : pas encore saisis.' : 'Le code et le mot de passe de la salle seront affichés ici' + (ouverture ? ' vers ' + ouverture : '') + ', à la création de la salle.') + '</p>';
  const champ = (t, x) => '<div class="ev-code"><div><span class="small mute">' + t + '</span><b class="code-salle">' + esc(x || '—') + '</b></div>' + (x ? '<button type="button" class="btn-contour sm" data-act="copier" data-v="' + esc(x) + '">Copier</button>' : '') + '</div>';
  return '<div class="ev-salle carte-coins"><div class="ev-salle-t"><span class="surtitre">SALLE PERSONNALISÉE</span>' + (ouverture ? '<span class="badge plein">OUVERTE À ' + esc(ouverture.toUpperCase()) + '</span>' : '') + '</div>' + champ('Code de la salle', code) + champ('Mot de passe', mdp) + '</div>'
    + '<div class="ev-alerte"><span>' + icoSvg(ICO_CADENAS, 18) + '</span><p><b>Ne partage jamais</b> le code ni le mot de passe <b>hors du lieu prévu</b> (règlement, section 4) : avertissement, puis suspension en cas de récidive.</p></div>';
}
function htmlEvenements(d) {
  const jours = d.jours || [], prochain = jours.find(j => j.statut === 'prevu');
  const maint = new Date(d.maintenant || Date.now()), semaine = maint.getTime() + 7 * 86400000;
  if (!UI.evOuvert) { UI.evOuvert = {}; if (prochain) UI.evOuvert['k' + prochain.id] = true; (d.libres || []).forEach(c => { if (c.moi_organisateur) UI.evOuvert['l' + c.id] = true; }); }
  const per = x => x ? esc(matTxt(x.matricule) + ' ' + x.nom_gamer) : '—';
  const items = [];
  jours.forEach(j => {
    const commence = j === prochain && new Date(j.debut) <= maint, etat = j.statut !== 'prevu';
    let corps = '';
    if (j === prochain) {
      corps += '<p class="surtitre">' + (commence ? 'Match en cours' : 'Prochain match de l’administration') + ' · ' + esc(jourTxt(j.debut)) + '</p>';
      if (j.reporte_de) corps += note('Match reporté du ' + esc(fD(j.reporte_de)) + ' (carte manquante) : il garde sa carte.', 'a');
      if (d.peut_participer && !commence) corps += j.moi ? '<button class="btn btn-xl ev-oui" type="button" data-act="ev-participer" data-id="' + j.id + '" data-oui="0">✓ Je participe</button><p class="small mute ev-centre"><span class="res auto">Vous participez</span> · touche encore pour annuler (« Je ne participe plus »)</p>' : '<button class="btn btn-xl" type="button" data-act="ev-participer" data-id="' + j.id + '" data-oui="1">Je participe</button>';
      corps += '<p class="small ev-centre"><b><span id="ev-nb">' + Number(j.participants || 0) + '</span> participant' + (Number(j.participants || 0) > 1 ? 's' : '') + '</b> <span class="mute">· noms visibles par l’administration seulement</span></p>';
      if (j.noms) corps += '<p class="small"><b>Noms</b> (visibles par vous seulement) : ' + (j.noms.length ? j.noms.map(x => esc(matTxt(x.matricule) + ' ' + x.nom_gamer)).join(', ') : 'personne pour l’instant') + '</p>';
      corps += '<dl class="kv"><dt>Carte</dt><dd><b>' + esc(j.carte || 'à confirmer') + '</b> (rotation)</dd><dt>Salle ouverte</dt><dd>vers ' + esc(ouvertureTxt(j.debut, d.salle_ouverture_min)) + '</dd><dt>Organisateur</dt><dd>L’administration</dd></dl>';
      corps += blocSalle(j.code, j.mot_de_passe, d.voit_code, j.salle_saisie, ouvertureTxt(j.debut, d.salle_ouverture_min));
      corps += '<p class="small mute">Télécharge la carte avant d’entrer dans la salle. Carte manquante dans le jeu : match reporté au jour de match suivant, avec la même carte.</p>';
    } else corps = '<dl class="kv"><dt>Date</dt><dd>' + esc(jourTxt(j.debut)) + '</dd><dt>Carte</dt><dd>' + esc(j.statut === 'annule' ? '—' : (j.carte || '—')) + ' (rotation)</dd><dt>État</dt><dd>' + esc(ST_JOUR[j.statut] || j.statut) + (j.motif ? ' (' + esc(j.motif) + ')' : '') + '</dd></dl>';
    items.push({ cle: 'k' + j.id, t: new Date(j.debut).getTime(), type: 'ligue', id: j === prochain ? 'ev-prochain' : '', etat,
      tete: blocDate(j.debut) + '<span class="ev-tx">' + (etat ? badge(ST_JOUR[j.statut] || j.statut, j.statut === 'annule' ? 'r' : 'o') : '<span class="badge plein">LEAGUE UV</span>') + '<b>Match de l’administration · ' + esc(heureLoc(isoLoc(j.debut)).replace(/ h 00$/, ' h')) + '</b><span class="mute small">Carte ' + esc(j.statut === 'annule' ? '—' : (j.carte || 'à confirmer')) + (j === prochain && d.voit_code && j.code ? ' · code de la salle ' + esc(j.code) : '') + (j.motif ? ' · ' + esc(j.motif) : '') + '</span></span>', corps });
  });
  (d.libres || []).forEach(c => {
    let corps = '<p class="small dim">L-' + c.id + ' · carte prévue : ' + esc(c.carte_prevue || 'au choix de l’organisateur') + (carteIndispo(c.carte_prevue) ? ' (indisponible pour le moment : elle peut changer)' : '') + '</p>'
      + '<dl class="kv"><dt>Début</dt><dd>' + esc(jourTxt(c.debut)) + '</dd><dt>Organisateur</dt><dd>' + per(c.organisateur) + '</dd><dt>Responsable HAAVK</dt><dd>' + per(c.haavk) + '</dd><dt>Responsable GTI</dt><dd>' + per(c.gti) + '</dd></dl>'
      + blocSalle(c.code, c.mot_de_passe, d.voit_code || c.moi_organisateur, c.salle_saisie, ouvertureTxt(c.debut, d.salle_ouverture_min));
    if (c.moi_organisateur && d.peut_participer) corps += '<div class="grid-f"><div><label class="lab" for="evl-code-' + c.id + '">Code de la salle</label><input type="text" id="evl-code-' + c.id + '" value="' + esc(c.code || '') + '" maxlength="100" autocomplete="off"></div>'
      + '<div><label class="lab" for="evl-mdp-' + c.id + '">Mot de passe</label><input type="text" id="evl-mdp-' + c.id + '" value="' + esc(c.mot_de_passe || '') + '" maxlength="100" autocomplete="off"></div></div>'
      + '<div class="row-btns"><button class="btn sm" type="button" data-act="ev-salle-libre" data-id="' + c.id + '">Enregistrer le code</button></div><p class="dim small">Tu es l’organisateur : saisis le code et le mot de passe vers la création de la salle, environ ' + Number(d.salle_ouverture_min || 15) + ' min avant le début. Les vider les efface.</p>';
    const nomP = x => x ? esc(x.nom_gamer) : '—';
    items.push({ cle: 'l' + c.id, t: new Date(c.debut).getTime(), type: 'libres',
      tete: blocDate(c.debut) + '<span class="ev-tx"><span class="badge contour">MATCH LIBRE</span><b>' + esc(heureLoc(isoLoc(c.debut))) + ' · organisé par ' + nomP(c.organisateur) + '</b><span class="mute small">Carte prévue : ' + esc(c.carte_prevue || 'au choix') + '</span><span class="ev-puces"><span>HAAVK · ' + nomP(c.haavk) + '</span><span>GTI · ' + nomP(c.gti) + '</span></span></span>', corps });
  });
  (d.evenements || []).forEach(e => {
    items.push({ cle: 'e' + (e.id || e.titre), t: new Date(e.debut).getTime(), type: 'communaute',
      tete: blocDate(e.debut, true) + '<span class="ev-tx"><span class="badge contour blanc">COMMUNAUTÉ</span><b>' + esc(e.titre) + '</b><span class="mute small">' + esc(jourTxt(e.debut)) + (e.fin ? ' → ' + esc(jourTxt(e.fin)) : '') + '</span></span>',
      corps: e.description ? '<p style="white-space:pre-line;margin:0">' + esc(e.description) + '</p>' : '<p class="mute small" style="margin:0">Pas de description.</p>' });
  });
  items.sort((x, y) => x.t - y.t);
  const vus = items.filter(x => UI.evF === 'tout' || x.type === UI.evF);
  const carte = x => '<section class="ev-carte' + (x.type === 'ligue' && !x.etat ? ' ev-k' : '') + (x.etat ? ' ev-etat' : '') + (UI.evOuvert[x.cle] ? ' ouvert' : '') + '"' + (x.id ? ' id="' + x.id + '"' : '') + ' data-cle="' + esc(x.cle) + '"><button type="button" class="ev-tete" data-act="ev-ouvrir" data-cle="' + esc(x.cle) + '" aria-expanded="' + !!UI.evOuvert[x.cle] + '">' + x.tete + ICO_CHEV.replace('class="chev"', 'class="chev ev-chev"') + '</button><div class="ev-corps">' + x.corps + '</div></section>';
  const groupe = (t, l) => l.length ? '<h2 class="ev-groupe">' + t + '</h2>' + l.map(carte).join('') : '';
  const FILTRES = [['tout', 'Tout'], ['ligue', 'LEAGUE UV'], ['libres', 'Matchs libres'], ['communaute', 'Communauté']];
  let h = '<div class="seg ev-filtres" role="tablist">' + FILTRES.map(f => '<button type="button" data-act="ev-filtre" data-f="' + f[0] + '" class="' + (UI.evF === f[0] ? 'on' : '') + '" aria-selected="' + (UI.evF === f[0]) + '">' + f[1] + '</button>').join('') + '</div>';
  h += '<div class="ev-grille"><div id="ev-ligue" class="ev-liste">' + noteCartesIndispo();
  h += vus.length ? groupe('Cette semaine', vus.filter(x => x.t <= semaine)) + groupe('Plus tard', vus.filter(x => x.t > semaine))
    : '<p class="mute">' + (UI.evF === 'libres' ? 'Aucun match libre annoncé.' + (PARAM.matchs_libres_ouverts === true ? '' : ' Les matchs libres ouvriront au lancement de la LEAGUE UV.') : UI.evF === 'communaute' ? 'Aucun événement communautaire annoncé.' : UI.evF === 'ligue' ? 'Aucun match de l’administration prévu pour l’instant.' : 'Aucun événement annoncé pour l’instant.') + '</p>';
  h += '</div><aside class="ev-cote">';
  if ((d.rotation || []).length) h += '<div class="panel ev-rot"><p class="surtitre">ROTATION DES MATCHS DE KATANA</p><div class="ev-cartes">' + d.rotation.map(x => '<div class="ev-cm' + (carteIndispo(x) ? ' indispo' : '') + '"><span class="ev-cm-img">' + (carteIndispo(x) ? '<span class="badge r">' + icoSvg(ICO_CADENAS, 11) + ' INDISPONIBLE</span>' : '') + '</span><span>' + esc(x) + '</span></div>').join('') + '</div>'
    + '<p class="small mute">En boucle : ' + d.rotation.map(x => esc(x) + (carteIndispo(x) ? ' (indisponible pour le moment)' : '')).join(' → ') + '. ' + esc(calendrierTxt().replace(/^l/, 'L')) + '. Une carte indisponible est sautée.</p></div>';
  if (d.peut_participer) h += '<div class="ev-orga"><span class="ic-vert">' + icoSvg(ICO_CAL, 28) + '</span><h3>Tu veux organiser un match ?</h3><p class="mute">Déclare un match libre au moins 2 h avant, depuis Mon compte, rubrique LEAGUE UV. L’administration est avertie ; le match apparaît ici, avec les responsables de chaque faction.</p><a class="btn-contour" href="#compte-matchs-libres">Déclarer un match libre</a></div>';
  h += '<div class="panel" id="ev-rappels">' + (RAP.html || '<p class="mute attente" role="status"><span>Chargement…</span></p>') + '</div></aside></div>';
  return h;
}
ACTIONS['ev-ouvrir'] = b => { const k = b.dataset.cle; UI.evOuvert[k] = !UI.evOuvert[k]; const c = b.closest('.ev-carte'); c.classList.toggle('ouvert', UI.evOuvert[k]); b.setAttribute('aria-expanded', UI.evOuvert[k]); };
ACTIONS['ev-filtre'] = b => { UI.evF = b.dataset.f; if (EVT) { const z = $('#ev-zone'); z.innerHTML = htmlEvenements(EVT); majRappels(); } };
ACTIONS['copier'] = async b => { try { await copierTexte(b.dataset.v); toast('Copié.'); } catch (e) { toast('Copie impossible : recopie-le à la main.', true); } };
ACTIONS['ev-participer'] = async b => {
  b.disabled = true;
  const { error } = await SB.rpc('participer', { p_jour: Number(b.dataset.id), p_oui: b.dataset.oui === '1' });
  if (error) { toast(erreurRpc(error), true); b.disabled = false; return; }
  toast(b.dataset.oui === '1' ? 'C’est noté : vous participez.' : 'C’est noté : vous ne participez plus.'); if (UI.vue === 'evenements') rendreEvenements();
};
ACTIONS['ev-salle-libre'] = async b => {
  const id = b.dataset.id;
  const { error } = await SB.rpc('noter_salle', { p: { creneau_id: Number(id), code: v('evl-code-' + id), mot_de_passe: v('evl-mdp-' + id) } });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Code de la salle enregistré : les membres actifs non suspendus le voient.'); rendreEvenements();
};

/* ----- Rappels sur le téléphone (migration 0020, demande de Katana du 25/11/2026 : choix A, 1b, 2a, 3a) -----
   Notifications envoyées par la fonction « rappels », même site fermé ; jamais le code ni le mot de passe de la salle.
   Agenda du téléphone (.ics) : rappel qui sonne même sans Internet. */
const RAP = { etat: null, html: '' };
const estIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const estInstalle = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
// Application Android (session 2 du projet APPDROID, 20/12/2026) : Capacitor ajoute « DFMMAndroid » à l'agent du navigateur.
// Dans l'APK, pas de service worker ni de Web Push : notifications par Firebase (session 8, plus bas).
// Bulle de discussion (session 8 bis) : fenêtre BulleActivity de l'application, ouverte sur ?bulle=1#discussions…
// Seulement la discussion : ni en-tête, ni menu, ni pied de page ; pas de mise à jour ni d'inscription aux notifications
// (la fenêtre principale s'en charge).
const MODE_BULLE = DANS_APK && /[?&]bulle=1(&|$)/.test(location.search);
const pushPossible = () => !DANS_APK && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && location.protocol === 'https:';
/* Notifications dans l'application Android (session 8 du projet APPDROID, migration 0064) : Firebase Cloud Messaging, par le
   module « PushNotifications » de Capacitor. Un APK construit avec le fichier Firebase ajoute « DFMMFCM » à l'agent du
   navigateur (app-android/preparer.sh) : sans lui (APK plus ancien), l'application propose de télécharger la nouvelle.
   Le jeton Firebase de l'appareil est rangé dans la même table que les téléphones du site (abonner_rappels, type « fcm »). */
const PUSH_APK = DANS_APK && /\bDFMMFCM\b/.test(navigator.userAgent) && !!(window.Capacitor && window.Capacitor.nativePromise && window.Capacitor.addListener);
const notifPossible = () => PUSH_APK || pushPossible();
const JETON_FCM = 'dfmm-fcm-jeton';
const pnAppel = (m, o) => window.Capacitor.nativePromise('PushNotifications', m, o || {});
let FCM_ATTENTES = [];
async function permApk() {
  try { const r = await pnAppel('checkPermissions'); return r && r.receive === 'granted' ? 'granted' : r && r.receive === 'denied' ? 'denied' : 'default'; }
  catch (e) { return 'default'; }
}
// Jeton de l'appareil demandé à Firebase (20 s au plus).
function jetonFirebase() {
  return new Promise((ok, ko) => {
    FCM_ATTENTES.push({ ok, ko });
    setTimeout(() => ko(new Error('Firebase ne répond pas. Réessayez.')), 20000);
    pnAppel('register').catch(ko);
  });
}
// Jeton donné par Firebase : réponse attendue, ou jeton renouvelé (l'appareil garde ses choix, renouveler_jeton_rappels).
async function jetonRecu(jeton) {
  const attentes = FCM_ATTENTES; FCM_ATTENTES = [];
  attentes.forEach(a => a.ok(jeton));
  const ancien = lireLS(JETON_FCM);
  if (attentes.length || !jeton || !ancien || ancien === jeton || !SB || !SESSION) return;
  const { error } = await SB.rpc('renouveler_jeton_rappels', { p_ancien: ancien, p_nouveau: jeton });
  if (!error) ecrireLS(JETON_FCM, jeton);
}
// Démarrage de l'application (après la lecture de la connexion) : canal des notifications, écoutes, jeton relu.
function apkNotifs() {
  if (!PUSH_APK || apkNotifs.fait) return;
  apkNotifs.fait = true;
  pnAppel('createChannel', { id: 'dfmm', name: 'DFMM Community', description: 'Rappels des matchs et notifications choisies dans Mon compte',
    importance: 4, visibility: 1, vibration: true }).catch(() => {});
  window.Capacitor.addListener('PushNotifications', 'registration', t => { jetonRecu(t && t.value); });
  window.Capacitor.addListener('PushNotifications', 'registrationError', e => {
    const attentes = FCM_ATTENTES; FCM_ATTENTES = [];
    attentes.forEach(a => a.ko(new Error('Firebase indisponible' + (e && e.error ? ' : ' + e.error : '.'))));
  });
  // Notification touchée : la page qu'elle annonce (comme sur le site).
  window.Capacitor.addListener('PushNotifications', 'pushNotificationActionPerformed', a => {
    const page = /^\.\/#([a-z0-9-]+)$/.exec((a && a.notification && a.notification.data && a.notification.data.url) || '');
    if (page) location.hash = '#' + page[1];
  });
  if (lireLS(JETON_FCM)) permApk().then(p => { if (p === 'granted') pnAppel('register').catch(() => {}); });
}
function b64uVersOctets(t) { const s = String(t).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s + '='.repeat((4 - s.length % 4) % 4)), c => c.charCodeAt(0)); }
function memeCle(sub, cle) {
  const k = sub && sub.options && sub.options.applicationServerKey; if (!k) return true;
  const a = new Uint8Array(k); return a.length === cle.length && a.every((x, i) => x === cle[i]);
}
async function abonnementTel() {
  if (PUSH_APK) { const j = lireLS(JETON_FCM); return j && await permApk() === 'granted' ? { endpoint: j } : null; }
  if (!pushPossible()) return null; const reg = await navigator.serviceWorker.getRegistration(); return reg ? reg.pushManager.getSubscription() : null; }
function envoyerAbonnement(sub) { const j = sub.toJSON(); return SB.rpc('abonner_rappels', { p: { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth } }); }
const JOURS_COURTS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const jourCourt = iso => { const l = isoLoc(iso); return l ? JOURS_COURTS[L.dow(l.slice(0, 10))] + ' ' + l.slice(8, 10) + '/' + l.slice(5, 7) : '—'; };
const optsAgenda = () => ({ avantMin: Number(PARAM.rappel_avant_katana_min || 35), heureMatin: PARAM.rappel_matin_heure || '10:00',
  ouvertureMin: Number((EVT && EVT.salle_ouverture_min) || PARAM.salle_ouverture_min || 15), plageMin: Number(PARAM.plage_fin_h || 1) * 60, url: location.origin + location.pathname });
const SUJETS_TEL = [
  ['compte', 'Mon compte', 'Messages de l’administration, demandes, clans, convocations et décisions'],
  ['resultats', 'Résultats', 'Mes matchs validés et les classements publiés'],
  ['annonces', 'Annonces', 'Actualités de l’administration'],
  ['agenda', 'Agenda', 'Nouveaux événements et rappel 30 min avant mes rendez-vous'],
  ['discussions', 'Discussions réservées', 'Messages non lus de mes groupes, une alerte à chaque nouveau message'],
  ['disc_general', 'Discussion Général DFMM', 'Messages non lus de toute la communauté, une alerte à chaque nouveau message'],
  ['disc_league', 'Discussion LEAGUE UV', 'Messages non lus des joueurs de la LEAGUE UV, une alerte à chaque nouveau message']
];
function choixTel(sujets, actif) {
  return '<fieldset class="rap-choix"><legend>En plus des rappels de match</legend>' +
    SUJETS_TEL.map(([id, titre, detail]) => '<label class="coche"><input type="checkbox" value="' + id + '"' +
      (sujets.includes(id) ? ' checked' : '') + '><span><b>' + titre + '</b><br><span class="small mute">' + detail + '</span></span></label>').join('') +
    '</fieldset><p class="small dim">Les détails privés restent sur le site.</p>' +
    (actif ? '<button class="btn sm" type="button" data-act="rap-choix">Enregistrer mes choix</button>' : '');
}
async function sauverSujets(b, sub) {
  const sujets = Array.from(b.closest('.panel').querySelectorAll('.rap-choix input:checked'), el => el.value);
  const { data, error } = await SB.rpc('sujets_telephone', { p_endpoint: sub.endpoint, p_sujets: sujets });
  if (error || !data) throw new Error('Choix non enregistrés. Réessayez.');
}
ACTIONS['rap-choix'] = async b => {
  b.disabled = true;
  try {
    const sub = await abonnementTel();
    if (!sub) throw new Error('Réactivez les notifications sur ce téléphone.');
    await sauverSujets(b, sub);
    toast('Choix enregistrés sur ce téléphone.');
  } catch (e) { toast(e.message, true); }
  finally { b.disabled = false; }
};
async function majRappels() {
  const compte = UI.vue === 'compte';
  const z = $(compte ? '#cm-rappels' : '#ev-rappels'); if (!z || !SB || !SESSION) return;
  const { data: r, error } = await avecDelai(SB.rpc('rappels_moi'), RESEAU.etat !== 'ok');
  if (!z.isConnected) return;
  if (error || !r) { z.innerHTML = note('Notifications indisponibles. Réessayez plus tard.'); return; }
  RAP.etat = r;
  let sub = null, sujets = null, perm = 'default';
  try {
    perm = PUSH_APK ? await permApk() : pushPossible() ? Notification.permission : 'default';
    sub = await abonnementTel();
    if (sub && r.peut && r.actifs && perm === 'granted') {
      const res = await SB.rpc('sujets_telephone', { p_endpoint: sub.endpoint });
      if (res.error) throw res.error;
      sujets = res.data;
    }
  } catch (e) { z.innerHTML = note('Impossible de lire vos choix. Réessayez plus tard.'); return; }
  if (!z.isConnected) return;
  z.hidden = false; z.innerHTML = htmlRappels(r, sujets, compte, perm);
  if (!compte) RAP.html = z.innerHTML;
}
function htmlRappels(r, sujets, compte, perm) {
  let h = '<h2 style="margin-top:0">Rappels sur ce téléphone</h2>';
  const horaires = 'le jour du match à ' + esc(heureLoc('0000-00-00T' + (PARAM.rappel_matin_heure || '10:00'))) + ', ' + Number(PARAM.rappel_avant_katana_min || 35)
    + ' min avant un match du mercredi ou du samedi, ' + Number(PARAM.rappel_avant_libre_min || 30) + ' min avant un match libre, et quand le code de la salle est disponible';
  const actifIci = Array.isArray(sujets);
  if (!r.peut) h += note('Les rappels sont réservés aux membres actifs.');
  else if (!r.actifs) h += note('Les rappels sont arrêtés pour le moment par l’administration.');
  else if (DANS_APK && !PUSH_APK) h += note('Pour recevoir les notifications, installez la nouvelle version de l’application.', 'a')
    + '<div class="row-btns"><a class="btn sm" href="' + APK_LIEN + '" target="_blank" rel="noopener">Télécharger l’application</a></div>';
  else if (!notifPossible()) h += note(estIOS() && !estInstalle() ? 'Sur iPhone : installez d’abord le site sur l’écran d’accueil (bouton <b>Partager</b>, puis <b>Sur l’écran d’accueil</b>), ouvrez-le depuis la nouvelle icône, puis revenez ici.' : 'Ce navigateur ne permet pas les notifications. Sur Android, ouvrez le site avec <b>Chrome</b>.', 'a');
  else if (perm === 'denied' && PUSH_APK) h += note('Les notifications sont bloquées pour l’application. Pour les autoriser : ouvrez les <b>Paramètres</b> du téléphone, <b>Applications</b>, <b>DFMM Community</b>, <b>Notifications</b>, puis activez-les. Revenez ensuite ici.', 'a');
  else if (perm === 'denied') h += note('Les notifications sont bloquées pour ce site. Pour les autoriser : touchez le cadenas à gauche de l’adresse du site (ou ouvrez les réglages de l’application), puis <b>Notifications</b> &gt; <b>Autoriser</b>. Revenez ensuite ici.', 'a');
  else if (!PUSH_APK && !r.cle_publique) h += note('Les rappels seront prêts dans quelques minutes : revenez plus tard.');
  else if (actifIci) h += '<p><span class="res auto">✓ Rappels activés sur ce téléphone</span></p><p class="small">Vous recevez une notification ' + horaires + '. Le code lui-même n’est jamais dans la notification : il reste sur le site.</p>'
    + choixTel(sujets, true) + '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="rap-essai">Envoyer un essai</button><button class="btn sm ghost" type="button" data-act="rap-arreter">Arrêter les rappels</button></div>';
  else h += '<p class="small">Recevez une notification ' + horaires + ', même quand le site est fermé.</p>' + choixTel(['compte', 'resultats', 'annonces', 'agenda'], false) + '<div class="row-btns"><button class="btn" type="button" data-act="rap-activer">Recevoir les rappels</button></div><p class="dim small">Le téléphone vous demande l’autorisation : touchez <b>Autoriser</b>.</p>';
  h += '<p class="dim small">Une notification a besoin d’Internet pour arriver : sans connexion, elle arrive au retour de la connexion. Pour un rappel qui sonne même sans Internet, ajoutez les matchs à l’agenda du téléphone.</p>';
  if (compte) return h;
  const jours = ((EVT && EVT.jours) || []).filter(j => j.statut === 'prevu' && new Date(j.debut) > new Date());
  if (jours.length) h += '<h3>Agenda du téléphone (rappel même sans Internet)</h3><div class="row-btns"><button class="btn sm" type="button" data-act="rap-agenda">Ajouter ' + (jours.length > 1 ? 'les ' + jours.length + ' prochains matchs' : 'le prochain match') + ' à mon agenda</button></div>'
    + '<p class="small">Ou un match à la fois dans Google Agenda : ' + jours.map(j => '<a href="' + esc(L.lienGoogleAgenda(j, optsAgenda())) + '" target="_blank" rel="noopener">' + esc(jourCourt(j.debut)) + ' (' + esc(j.carte || '—') + ')</a>').join(' · ') + '</p>'
    + '<p class="dim small">L’agenda garde l’heure et la carte prévues au moment de l’ajout : en cas de report ou d’annulation, il ne change pas tout seul (le site et les notifications, oui). Revenez ajouter les dates suivantes de temps en temps.</p>';
  return h;
}
ACTIONS['rap-activer'] = async b => {
  b.disabled = true;
  try {
    if (PUSH_APK) {
      const p = await pnAppel('requestPermissions');
      if (!p || p.receive !== 'granted') { toast('Notifications non autorisées : les rappels ne peuvent pas arriver sur ce téléphone.', true); return; }
      const jeton = await jetonFirebase();
      const { error } = await SB.rpc('abonner_rappels', { p: { type: 'fcm', endpoint: jeton } });
      if (error) { toast(erreurRpc(error), true); return; }
      ecrireLS(JETON_FCM, jeton);
      await sauverSujets(b, { endpoint: jeton });
      toast('Rappels activés sur ce téléphone.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Notifications non autorisées : les rappels ne peuvent pas arriver sur ce téléphone.', true); return; }
    const reg = await navigator.serviceWorker.ready, cle = b64uVersOctets(RAP.etat.cle_publique);
    let sub = await reg.pushManager.getSubscription();
    if (sub && !memeCle(sub, cle)) { await sub.unsubscribe(); sub = null; }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle });
    const { error } = await envoyerAbonnement(sub);
    if (error) { toast(erreurRpc(error), true); return; }
    await sauverSujets(b, sub);
    reg.showNotification('DFMM Community — rappels activés', { body: 'Vous recevrez les rappels des matchs sur ce téléphone.', icon: 'icons/icone-192.png', badge: 'icons/badge-96.png', tag: 'league-uv-active', lang: 'fr' }).catch(() => {});
    toast('Rappels activés sur ce téléphone.');
  } catch (e) { toast('Activation impossible : ' + ((e && e.message) || e), true); }
  finally { majRappels(); }
};
ACTIONS['rap-arreter'] = async b => {
  if (!confirm('Arrêter les rappels sur ce téléphone ?')) return;
  b.disabled = true;
  try {
    const sub = await abonnementTel();
    if (PUSH_APK) {
      const j = lireLS(JETON_FCM);
      if (j) await SB.rpc('desabonner_rappels', { p_endpoint: j });
      await pnAppel('unregister').catch(() => {});
      ecrireLS(JETON_FCM, null);
    } else if (sub) { const ep = sub.endpoint; await sub.unsubscribe().catch(() => {}); await SB.rpc('desabonner_rappels', { p_endpoint: ep }); }
    toast('Rappels arrêtés sur ce téléphone.');
  } catch (e) { toast('Impossible : ' + ((e && e.message) || e), true); }
  majRappels();
};
ACTIONS['rap-essai'] = async b => {
  b.disabled = true;
  const { error } = await SB.rpc('essai_rappel');
  if (error) { toast(erreurRpc(error), true); b.disabled = false; return; }
  toast('Essai demandé : la notification arrive dans 1 à 2 minutes.');
};
ACTIONS['rap-agenda'] = () => {
  const ics = L.agendaIcs((EVT && EVT.jours) || [], Object.assign({ maintenant: new Date().toISOString() }, optsAgenda()));
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = 'league-uv-matchs.ics'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast('Fichier agenda téléchargé : ouvrez-le et choisissez votre agenda pour ajouter les matchs.');
};
// Katana : état des rappels (Administration > Calendrier).
async function afficherRappelsAdmin() {
  const z = $('#cal-rappels'); if (!z) return;
  const { data: r, error } = await SB.rpc('rappels_admin');
  if (!z.isConnected) return;
  if (error || !r) { z.innerHTML = note('Rappels : ' + (error ? esc(erreurRpc(error)) : 'état illisible') + ' (migration 0020 pas encore exécutée ?).', 'a'); return; }
  const b = r.dernier_bilan || {}, quand = x => x ? dateLoc(x) : 'jamais';
  let alerte = '';
  if (!r.actifs) alerte = 'Rappels arrêtés (Paramètres > Rappels).';
  else if (!r.tache) alerte = 'La tâche de chaque minute (« dfmm-rappels ») est absente : les rappels ne partent pas.';
  else if (!r.cle_prete) alerte = 'Clé des notifications pas encore créée : la fonction « rappels » est-elle installée (Verify JWT désactivé) ?';
  z.innerHTML = '<div class="panel" id="cal-rappels-etat"><h3 style="margin-top:0">Rappels sur les téléphones</h3>' + (alerte ? note(esc(alerte), 'a') : '')
    + '<dl class="kv"><dt>État</dt><dd>' + (r.actifs ? badge('Activés', 'g') : badge('Arrêtés', 'o')) + '</dd>'
    + '<dt>Téléphones inscrits</dt><dd>' + Number(r.telephones || 0) + ' (' + Number(r.personnes || 0) + ' personne(s)' + (r.en_echec ? ', ' + Number(r.en_echec) + ' en échec' : '') + ')</dd>'
    + '<dt>Dernier envoi</dt><dd>' + esc(quand(r.dernier_envoi)) + (r.dernier_envoi ? ' — ' + Number(b.envoyes || 0) + ' reçu(s), ' + Number(b.echecs || 0) + ' échec(s)' : '') + '</dd>'
    + '<dt>Rappels envoyés (7 jours)</dt><dd>' + Number(r.envoyes_7j || 0) + '</dd></dl>'
    + '<p class="dim small">Envoyés tout seuls : le jour du match à ' + esc(heureLoc('0000-00-00T' + (PARAM.rappel_matin_heure || '10:00'))) + ', ' + Number(PARAM.rappel_avant_katana_min || 35) + ' min avant (' + esc(calendrierTxt(true)) + '), ' + Number(PARAM.rappel_avant_libre_min || 30)
    + ' min avant un match libre, « code disponible » 1 min après l’enregistrement du code, et un avis si la date est reportée ou annulée. Pour essayer sur votre téléphone : Prochains événements > Rappels > Envoyer un essai.</p></div>';
}

/* Administration : calendrier des matchs de Katana et événements communautaires */
TAB.calendrier = {
  shell: () => note('Calendrier automatique : ' + esc(calendrierTxt()) + ' (réglages dans Paramètres > Calendrier). Carte manquante : « Reporter » (la date suivante garde la carte). « Annuler la date » : pas de carte, la rotation continue.')
    + '<div id="cal-rappels"></div><div id="cal-liste"><p class="mute attente" role="status"><span>Chargement…</span></p></div>'
    + '<div class="panel" style="margin-top:16px"><h3>Nouvel événement communautaire</h3><p class="mute small">Visible seulement par les membres connectés, dans « Prochains événements », jusqu’à sa fin (ou jusqu’au lendemain s’il n’a pas de fin).</p>'
    + '<label class="lab" for="evc-titre">Titre</label><input type="text" id="evc-titre" maxlength="100">'
    + '<div class="grid-f"><div><label class="lab" for="evc-debut">Début (heure de Madagascar)</label><input type="datetime-local" id="evc-debut"></div><div><label class="lab" for="evc-fin">Fin (facultative)</label><input type="datetime-local" id="evc-fin"></div></div>'
    + '<label class="lab" for="evc-desc">Description</label><textarea id="evc-desc" rows="3"></textarea><div class="row-btns"><button class="btn" type="button" data-act="evc-creer">Créer l’événement</button></div></div>'
    + '<div id="evc-liste"></div>',
  body: () => '',
  charger: afficherCalendrierAdmin
};
let CAL = [];
async function afficherCalendrierAdmin() {
  const z = $('#cal-liste'); if (!z) return;
  afficherRappelsAdmin();
  const [r, e] = await Promise.all([SB.rpc('calendrier_admin'), SB.from('evenements').select('*').order('debut', { ascending: false })]);
  if (!z.isConnected) return;
  if (r.error) { z.innerHTML = note('Lecture impossible : ' + esc(erreurRpc(r.error)), 'r'); return; }
  CAL = r.data || [];
  z.innerHTML = CAL.length ? CAL.map(j => {
    const loc = isoLoc(j.debut);
    const etat = j.statut === 'prevu' ? (j.passe ? badge('Passé', 'o') : badge('Prévu', 'g')) : badge(ST_JOUR[j.statut], j.statut === 'reporte' ? 'a' : 'o');
    let h = '<div class="card-l" data-jour="' + j.id + '"><div class="t"><b>' + esc(fD(loc.slice(0, 10))) + ' <span>à ' + esc(heureLoc(loc)) + '</span></b>' + etat + '</div>'
      + '<div class="cal-carte">Carte : <strong>' + esc(j.statut === 'annule' ? '—' : (j.carte || '—')) + '</strong></div>'
      + (j.motif ? '<p class="small">Motif : ' + esc(j.motif) + '</p>' : '');
    h += j.noms.length ? '<details class="cal-inscrits"><summary>Participants : <b>' + j.noms.length + '</b></summary><ul>'
      + j.noms.map(x => '<li><b>' + esc(matTxt(x.matricule)) + '</b> ' + esc(x.nom_gamer) + '</li>').join('') + '</ul></details>'
      : '<p class="cal-vide">Participants : <b>0</b></p>';
    if (j.statut === 'prevu' && j.salle_ouverte) h += '<div class="cal-salle"><div><label class="lab" for="cal-code-' + j.id + '">Code de la salle</label><input type="text" id="cal-code-' + j.id + '" value="' + esc(j.code || '') + '" maxlength="100" autocomplete="off"></div>'
      + '<div><label class="lab" for="cal-mdp-' + j.id + '">Mot de passe</label><input type="text" id="cal-mdp-' + j.id + '" value="' + esc(j.mot_de_passe || '') + '" maxlength="100" autocomplete="off"></div>'
      + '<button class="btn sm" type="button" data-act="cal-salle" data-id="' + j.id + '">Enregistrer le code</button></div>';
    else if (j.code || j.mot_de_passe) h += '<p class="small mute">Accès masqués aux membres</p><div class="small">Code de la salle : ' + esc(j.code || '—') + '<br>Mot de passe : ' + esc(j.mot_de_passe || '—') + '</div>';
    const btn = [];
    if (j.match_id) btn.push('<button class="btn sm ghost" type="button" data-act="m-ouvrir" data-id="' + j.match_id + '">Ouvrir le match M-' + j.match_id + '</button>');
    else if (j.statut === 'prevu') btn.push('<button class="btn sm ghost" type="button" data-act="cal-saisir" data-id="' + j.id + '">Saisir ce match</button>');
    if (j.modifiable && !j.match_id && j.statut === 'prevu') btn.push('<button class="btn sm ghost" type="button" data-act="cal-decider" data-d="reporter" data-id="' + j.id + '">Reporter (carte manquante)</button><button class="btn sm danger" type="button" data-act="cal-decider" data-d="annuler" data-id="' + j.id + '">Annuler la date</button>');
    if (j.modifiable && j.statut !== 'prevu') btn.push('<button class="btn sm ghost" type="button" data-act="cal-decider" data-d="retablir" data-id="' + j.id + '">Rétablir</button>');
    return h + (btn.length ? '<div class="row-btns">' + btn.join('') + '</div>' : '') + '</div>';
  }).join('') : note('Aucune date dans le calendrier.');
  const zl = $('#evc-liste'); if (!zl) return;
  const ev = (e && !e.error && e.data) || [];
  zl.innerHTML = ev.length ? '<h3>Événements communautaires</h3>' + ev.map(x => '<div class="card-l"><div class="t"><div><b>' + esc(x.titre) + '</b><div class="small dim">' + esc(jourTxt(x.debut)) + (x.fin ? ' → ' + esc(jourTxt(x.fin)) : '') + (x.retire_le ? ' · retiré le ' + dateLoc(x.retire_le) : '') + '</div></div>' + (x.retire_le ? badge('Retiré', 'o') : badge('En ligne', 'g')) + '</div>'
    + (x.description ? '<p style="white-space:pre-line">' + esc(x.description) + '</p>' : '') + (x.retire_le ? '' : '<div class="row-btns"><button class="btn sm ghost" type="button" data-act="evc-modifier" data-id="' + x.id + '">Modifier</button><button class="btn sm ghost" type="button" data-act="evc-retirer" data-id="' + x.id + '">Retirer</button></div>') + '</div>').join('') : '';
  UI.evc = ev;
}
ACTIONS['cal-salle'] = async b => {
  const id = b.dataset.id;
  const { error } = await SB.rpc('noter_salle', { p: { jour_id: Number(id), code: v('cal-code-' + id), mot_de_passe: v('cal-mdp-' + id) } });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Code de la salle enregistré : les membres actifs non suspendus le voient dans « Prochains événements ».'); ADM_SEM_T = 0; afficherCalendrierAdmin();
};
ACTIONS['cal-decider'] = async b => {
  const d = b.dataset.d;
  const q = { reporter: 'Reporter ce match (carte manquante) ? La date suivante gardera sa carte. Motif (facultatif, « Carte manquante » par défaut) :', annuler: 'Annuler cette date ? Elle ne prend pas de carte ; la rotation continue au match suivant. Motif (facultatif, affiché aux membres) :' };
  let motif = null;
  if (q[d]) { motif = prompt(q[d]); if (motif === null) return; }
  const { error } = await SB.rpc('decider_jour', { p_jour: Number(b.dataset.id), p_decision: d, p_motif: motif || null });
  if (error) { toast(erreurRpc(error), true); return; }
  toast({ reporter: 'Match reporté : la date suivante garde sa carte.', annuler: 'Date annulée : la rotation continue au match suivant.', retablir: 'Date rétablie.' }[d]); ADM_SEM_T = 0; afficherCalendrierAdmin();
};
ACTIONS['cal-saisir'] = b => { const j = CAL.find(x => String(x.id) === b.dataset.id); if (j) ouvrirMatch('', j); };
function lireEvenementForm(pre) {
  return { titre: v(pre + '-titre'), description: v(pre + '-desc') || null, debut: locISO(L.normDT(v(pre + '-debut'))), fin: v(pre + '-fin') ? locISO(L.normDT(v(pre + '-fin'))) : null };
}
function erreurEvenement(o) {
  if (!o.titre) return 'Le titre est obligatoire.';
  if (!o.debut) return 'La date et l’heure de début sont obligatoires.';
  if (o.fin && new Date(o.fin) <= new Date(o.debut)) return 'La fin doit suivre le début.';
  return '';
}
ACTIONS['evc-creer'] = async () => {
  const o = lireEvenementForm('evc'), e = erreurEvenement(o);
  if (e) { toast(e, true); return; }
  const { error } = await SB.from('evenements').insert(o);
  if (error) { toast('Création impossible : ' + error.message, true); return; }
  await SB.from('journal').insert({ type: 'Événement', objet: o.titre, decision: 'Événement communautaire créé' });
  ['evc-titre', 'evc-debut', 'evc-fin', 'evc-desc'].forEach(i => { $('#' + i).value = ''; });
  toast('Événement créé : les membres le voient dans « Prochains événements ».'); afficherCalendrierAdmin();
};
ACTIONS['evc-modifier'] = b => {
  const x = (UI.evc || []).find(e => String(e.id) === b.dataset.id); if (!x) return;
  modal('Modifier l’événement', '<label class="lab" for="eve-titre">Titre</label><input type="text" id="eve-titre" maxlength="100" value="' + esc(x.titre) + '">'
    + '<div class="grid-f"><div><label class="lab" for="eve-debut">Début</label><input type="datetime-local" id="eve-debut" value="' + esc(isoLoc(x.debut)) + '"></div><div><label class="lab" for="eve-fin">Fin (facultative)</label><input type="datetime-local" id="eve-fin" value="' + esc(isoLoc(x.fin)) + '"></div></div>'
    + '<label class="lab" for="eve-desc">Description</label><textarea id="eve-desc" rows="3">' + esc(x.description || '') + '</textarea><div id="a-err" class="err" role="alert"></div>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Enregistrer', onClick: async () => {
      const o = lireEvenementForm('eve'), e = erreurEvenement(o);
      if (e) return erreurA(e);
      o.modifie_le = new Date().toISOString();
      const { error } = await SB.from('evenements').update(o).eq('id', x.id);
      if (error) return erreurA('Enregistrement impossible : ' + error.message);
      toast('Événement modifié.'); afficherCalendrierAdmin(); return true;
    } }]);
};
ACTIONS['evc-retirer'] = async b => {
  if (!confirm('Retirer cet événement ? Les membres ne le verront plus.')) return;
  const { error } = await SB.from('evenements').update({ retire_le: new Date().toISOString() }).eq('id', Number(b.dataset.id));
  if (error) { toast('Impossible : ' + error.message, true); return; }
  toast('Événement retiré.'); afficherCalendrierAdmin();
};

/* ----- Installer le site sur l'écran d'accueil (demande de Katana du 25/11/2026) -----
   Proposé dès l'ouverture sur téléphone, jamais quand le site est déjà installé :
   ouvert depuis l'icône, installation notée sur ce téléphone, ou application trouvée par Chrome.
   Android (Chrome, Samsung Internet…) : un seul bouton « Installer » (fenêtre du navigateur).
   Navigateur de Facebook ou Messenger : bouton « Ouvrir dans Chrome ». Sinon : chemin dans le menu.
   « Plus tard » : plus proposé pendant INSTALL_PLUS_TARD_JOURS ; le bouton du bas de page reste.
   Retiré le 20/12/2026, remis le 21/12/2026 (demande de Katana) tant que l'APK n'est pas finalisé ; jamais dans l'APK. */
const INSTALL_PLUS_TARD_JOURS = 7, INSTALL_CLE = 'dfmm-installation';
const INST = { evt: null, mode: null, pret: false };
const estAndroid = () => /android/i.test(navigator.userAgent);
const navIntegre = () => /FBAN|FBAV|FB_IAB|FB4A|FBIOS|Instagram|Messenger/i.test(navigator.userAgent);
function lireInst() { try { return JSON.parse(localStorage.getItem(INSTALL_CLE) || '{}') || {}; } catch (e) { return {}; } }
function noterInst(o) { try { localStorage.setItem(INSTALL_CLE, JSON.stringify(Object.assign(lireInst(), o))); } catch (e) { /* stockage indisponible : sans conséquence */ } }
async function siteInstalle() {
  if (estInstalle()) { noterInst({ installe: true }); return true; }
  if (lireInst().installe) return true;
  try {
    if (navigator.getInstalledRelatedApps) { const l = await navigator.getInstalledRelatedApps(); if (l && l.length) { noterInst({ installe: true }); return true; } }
  } catch (e) { /* question impossible : on continue */ }
  return false;
}
const plusTardEnCours = () => { const t = lireInst().plus_tard; return !!t && Date.now() - t < INSTALL_PLUS_TARD_JOURS * 864e5; };
function modeInstallation() {
  if (estInstalle()) return null;
  if (INST.evt) return 'bouton';
  if (lireInst().installe) return null;
  if (navIntegre()) return estAndroid() ? 'chrome' : 'safari';
  if (estAndroid()) return 'menu';
  if (estIOS()) return 'ios';
  return null;
}
function lienChrome() {
  const ici = location.origin + location.pathname;
  return 'intent://' + location.host + location.pathname + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(ici) + ';end';
}
function htmlInstallation(mode) {
  const tete = '<img src="icons/icone-192.png" alt=""><b>Installez DFMM Community sur votre téléphone</b>';
  const tard = '<button class="btn sm ghost" type="button" data-act="inst-plus-tard">Plus tard</button>';
  const fait = '<button class="btn sm ghost" type="button" data-act="inst-fait">C’est déjà fait</button>';
  if (mode === 'bouton') return tete + '<p>Une icône sur l’écran d’accueil, comme une application : le site s’ouvre en un geste.</p><div class="row-btns"><button class="btn" type="button" data-act="inst-installer">Installer</button>' + tard + '</div>';
  if (mode === 'chrome') return tete + '<p>Vous êtes dans Facebook ou Messenger, qui ne peut pas installer le site. Ouvrez-le dans Chrome, puis touchez <b>Installer</b>.</p><div class="row-btns"><a class="btn" href="' + esc(lienChrome()) + '">Ouvrir dans Chrome</a>' + fait + tard + '</div>';
  if (mode === 'safari') return tete + '<p>Vous êtes dans Facebook ou Messenger : touchez <b>⋯</b> (en haut ou en bas), puis <b>Ouvrir dans le navigateur</b>. Ensuite : bouton <b>Partager</b>, puis <b>Sur l’écran d’accueil</b>.</p><div class="row-btns">' + fait + tard + '</div>';
  if (mode === 'menu') return tete + '<p>Touchez <b>⋮</b> en haut à droite du navigateur, puis <b>Installer l’application</b> ou <b>Ajouter à l’écran d’accueil</b>, puis <b>Installer</b>.</p><div class="row-btns">' + fait + tard + '</div>';
  if (mode === 'ios') return tete + '<p>Touchez le bouton <b>Partager</b> (carré avec une flèche vers le haut), puis <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>.</p><div class="row-btns">' + fait + tard + '</div>';
  return '';
}
function montrerInstallation(mode) {
  const z = $('#inst'); if (!z) return;
  INST.mode = mode; z.innerHTML = htmlInstallation(mode); z.hidden = !mode;
}
function cacherInstallation() { const z = $('#inst'); if (z) { z.hidden = true; z.innerHTML = ''; } INST.mode = null; }
function majBoutonPied() { const b = $('#inst-pied'); if (b) b.hidden = !INST.pret || !modeInstallation(); }
async function proposerInstallation() {
  if (DANS_APK) return;   // dans l'application Android : jamais proposé (21/12/2026)
  const deja = await siteInstalle() && !INST.evt;
  INST.pret = true; majBoutonPied();
  if (deja) return;
  const telephone = estAndroid() || estIOS();
  if (!telephone || plusTardEnCours()) return;
  // Chrome peut annoncer l'installation un peu après l'ouverture : petite attente avant le chemin par le menu.
  const mode = modeInstallation();
  if (mode === 'menu' && !INST.evt) { setTimeout(() => { if (!INST.mode && !plusTardEnCours()) montrerInstallation(modeInstallation()); }, 4000); return; }
  if (mode) montrerInstallation(mode);
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); if (DANS_APK) return; INST.evt = e;
  noterInst({ installe: false });   // le navigateur ne le propose que si le site n'est pas installé
  majBoutonPied();
  if ((estAndroid() || estIOS()) && !plusTardEnCours() && INST.pret) montrerInstallation('bouton');
  else if (INST.mode) montrerInstallation('bouton');
});
window.addEventListener('appinstalled', () => {
  noterInst({ installe: true }); INST.evt = null; cacherInstallation(); majBoutonPied();
  toast('L’application DFMM Community est installée : l’icône est sur l’écran d’accueil.');
});
ACTIONS['inst-installer'] = async b => {
  const e = INST.evt;
  if (!e) { montrerInstallation(modeInstallation()); return; }
  b.disabled = true; INST.evt = null;
  try {
    await e.prompt();
    const r = await e.userChoice;
    if (r && r.outcome === 'accepted') { noterInst({ installe: true }); cacherInstallation(); toast('Installation en cours : l’icône DFMM Community arrive sur l’écran d’accueil.'); }
    else { noterInst({ plus_tard: Date.now() }); cacherInstallation(); }
  } catch (err) { montrerInstallation(estAndroid() ? 'menu' : null); }
  majBoutonPied();
};
ACTIONS['inst-plus-tard'] = () => { noterInst({ plus_tard: Date.now() }); cacherInstallation(); };
ACTIONS['inst-fait'] = () => { noterInst({ installe: true }); cacherInstallation(); majBoutonPied(); };
ACTIONS['inst-montrer'] = () => { const m = modeInstallation() || (estAndroid() ? 'menu' : null); if (m) montrerInstallation(m); };

/* ---------------- Mise à jour de l'application (15/12/2026) ----------------
   Le raccourci installé n'a pas de bouton « Actualiser » : sans cela, il fallait désinstaller et réinstaller.
   1) Détection automatique : à l'ouverture, au retour sur l'application et toutes les 30 minutes, on compare
      les empreintes (ETag) de index.html, js/app.js et js/regles.js avec celles de la page ouverte ;
      si elles ont changé, un avis apparaît dans Mon compte.
   2) Bouton manuel « Mettre à jour l’application » : en bas de Mon compte uniquement.
   Mettre à jour = vider les copies du service worker, lui demander de se mettre à jour, puis recharger la page.
   Les données (connexion, réglages) ne sont pas touchées. */
var MAJ = { version: null, date: null, dernier: 0, refuse: null };
const FICHIERS_MAJ = ['index.html', 'js/app.js', 'js/regles.js'];
async function lireVersionEnLigne() {
  if (APK_MAJ) { try { const d = await manifesteEnLigne(); return { cle: d.version, date: new Date(d.date), dist: d }; } catch (e) { return null; } }
  try {
    const r = await Promise.all(FICHIERS_MAJ.map(f => fetch(f, { method: 'HEAD', cache: 'no-store' })));
    if (r.some(x => !x.ok)) return null;
    const e = r.map(x => x.headers.get('etag') || x.headers.get('last-modified') || '');
    const dates = r.map(x => Date.parse(x.headers.get('last-modified') || '')).filter(n => !isNaN(n));
    return { cle: e.every(Boolean) ? e.join('|') : null, date: dates.length ? new Date(Math.max(...dates)) : null };
  } catch (e) { return null; }
}
function texteVersionAppli() {
  if (!MAJ.date) return 'version du site chargée';
  const p = {}; new Intl.DateTimeFormat('fr-FR', { timeZone: 'Indian/Antananarivo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(MAJ.date).forEach(x => { p[x.type] = x.value; });
  return 'version du ' + p.day + '/' + p.month + '/' + p.year + ' à ' + p.hour + ' h ' + p.minute;
}
function majTexteVersion() { document.querySelectorAll('.maj-version').forEach(x => { x.textContent = texteVersionAppli(); }); }
function montrerBandeauMaj() {
  const z = $('#maj'); if (!z || !z.hidden) return;
  z.innerHTML = '<b>Nouvelle version disponible</b><button class="btn sm ghost" type="button" data-act="maj-plus-tard">Plus tard</button>';
  z.hidden = false;
}
async function verifierMiseAJour(force) {
  if (MODE_BULLE) return;
  if (!force && Date.now() - MAJ.dernier < 10 * 60 * 1000) return;
  MAJ.dernier = Date.now();
  // Application Android : la version de référence est celle des fichiers de l'application, pas la première lecture.
  if (APK_MAJ && !MAJ.version) { const l = await manifesteLocal(); if (l) { MAJ.version = l.version; MAJ.date = new Date(l.date); majTexteVersion(); } }
  const v = await lireVersionEnLigne();
  if (!v || !v.cle) return;
  if (!MAJ.version) { MAJ.version = v.cle; MAJ.date = v.date; majTexteVersion(); return; }
  if (v.cle === MAJ.version || (APK_MAJ && listePlusAncienne(v.dist, MAJ))) return;
  if (APK_MAJ) apkNouvelleVersion(v.dist);
  else if (v.cle !== MAJ.refuse) montrerBandeauMaj();
}
async function mettreAJourAppli() {
  if (APK_MAJ) return mettreAJourApk();
  toast('Mise à jour en cours…');
  try {
    if (window.caches) { const cles = await caches.keys(); await Promise.all(cles.filter(k => k !== CACHE_IMAGES).map(k => caches.delete(k))); }
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    if (reg) {
      await reg.update().catch(() => {});
      const nouveau = reg.installing || reg.waiting;
      // Le nouveau service worker s'active seul (skipWaiting) : on l'attend au plus 5 secondes.
      if (nouveau) await new Promise(ok => { const t = setTimeout(ok, 5000); nouveau.addEventListener('statechange', () => { if (nouveau.state === 'activated' || nouveau.state === 'redundant') { clearTimeout(t); ok(); } }); });
    }
  } catch (e) { /* on recharge quand même */ }
  location.reload();
}
ACTIONS['maj-appli'] = b => { if (b) b.disabled = true; mettreAJourAppli().finally(() => { if (b) b.disabled = false; }); };
ACTIONS['maj-plus-tard'] = () => { const z = $('#maj'); if (z) { z.hidden = true; z.innerHTML = ''; } lireVersionEnLigne().then(v => { if (v) MAJ.refuse = v.cle; }); };

/* Outil de compatibilité, session 9 du projet APPDROID (20/12/2026) : écran brut « Mon téléphone », application seulement.
   Le module natif « DfmmTelephone » (app-android/natif/TelephonePlugin.java) lit le téléphone ; la puce graphique vue par le
   navigateur (WebGL) est ajoutée pour comparaison. Rien n'est envoyé ni gardé. Note et réglages conseillés : session 11 (plus bas).
   Un APK construit avant la session 9 n'a pas le module : il propose de télécharger la nouvelle application. */
const TEL = { d: null, err: '', prom: null };
const telDispo = () => !!(window.Capacitor && window.Capacitor.nativePromise) && (window.Capacitor.PluginHeaders || []).some(h => h && h.name === 'DfmmTelephone');
function gpuNavigateur() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return '';
    const x = gl.getExtension('WEBGL_debug_renderer_info');
    const t = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    const p = gl.getExtension('WEBGL_lose_context'); if (p) p.loseContext();
    return t;
  } catch (e) { return ''; }
}
const telGo = (o, b) => o ? fN(o / b) + ' Go' : '';
// Capacité annoncée la plus proche (Android montre un peu moins que la capacité vendue).
const telRamAnnoncee = o => { const g = o / 1073741824; return [1, 1.5, 2, 3, 4, 6, 8, 10, 12, 16, 18, 24, 32].find(x => x >= g * 0.98) || Math.ceil(g); };
function telFrequences(f) {
  if (!f || !f.length || f.every(x => !x)) return '';
  const g = {}; f.forEach(x => { g[x] = (g[x] || 0) + 1; });
  return Object.keys(g).map(Number).sort((a, b) => b - a).map(k => g[k] + ' × ' + (k ? fN(k / 1e6) + ' GHz' : 'illisible')).join(' + ');
}
function telLignes(d) {
  const L = [];
  const aj = (groupe, lib, v) => L.push([groupe, lib, v === undefined || v === null || v === '' ? '' : String(v)]);
  aj('Appareil', 'Fabricant', d.fabricant); aj('Appareil', 'Marque', d.marque); aj('Appareil', 'Modèle', d.modele); aj('Appareil', 'Nom de code', d.appareil);
  aj('Système', 'Android', d.android ? d.android + (d.sdk ? ' (API ' + d.sdk + ')' : '') : '');
  aj('Système', 'Android Go', d.androidGo === undefined ? '' : d.androidGo ? 'oui' : 'non');
  aj('Processeur', 'Puce (Android 12 et plus)', [d.socFabricant, d.socModele].filter(x => x && x !== 'unknown').join(' '));
  aj('Processeur', 'Code matériel', d.hardware); aj('Processeur', 'Plateforme', d.plateforme); aj('Processeur', 'Carte', d.carte);
  aj('Processeur', 'Nom de puce (ro.chipname)', d.chipname); aj('Processeur', 'Hardware (/proc/cpuinfo)', d.cpuinfo);
  aj('Processeur', 'Cœurs', d.coeurs); aj('Processeur', 'Fréquences maximales', telFrequences(d.frequences));
  aj('Processeur', 'Architecture', (d.abis || []).join(', '));
  aj('Puce graphique', 'Nom', d.gpu); aj('Puce graphique', 'Fabricant', d.gpuFabricant); aj('Puce graphique', 'OpenGL ES', d.gpuVersion);
  aj('Puce graphique', 'Vulkan', d.vulkan === '' ? 'non déclaré' : d.vulkan); aj('Puce graphique', 'Vue par le navigateur', d.gpuWeb);
  aj('Jeu', 'Delta Force Mobile', d.jeuInstalle === undefined ? '' : d.jeuInstalle ? 'installé' + (d.jeuVersion ? ', version ' + d.jeuVersion : '') + (d.jeuPaquet && d.jeuPaquet !== 'com.proxima.dfm' ? ' (' + d.jeuPaquet + ')' : '') : 'non trouvé');
  aj('Mémoire', 'RAM totale', d.ramTotale ? telGo(d.ramTotale, 1073741824) + ' (environ ' + fN(telRamAnnoncee(d.ramTotale)) + ' Go annoncés)' : '');
  aj('Mémoire', 'RAM libre maintenant', telGo(d.ramDisponible, 1073741824));
  aj('Stockage', 'Espace total', telGo(d.stockageTotal, 1e9)); aj('Stockage', 'Espace libre', telGo(d.stockageLibre, 1e9));
  aj('Écran', 'Définition', d.ecranLargeur ? d.ecranLargeur + ' × ' + d.ecranHauteur + ' pixels' : '');
  aj('Écran', 'Densité', d.ecranDpi ? d.ecranDpi + ' dpi' : '');
  aj('Écran', 'Fréquence', d.ecranHz ? d.ecranHz + ' Hz' + (d.ecranHzMax > d.ecranHz ? ' (jusqu’à ' + d.ecranHzMax + ' Hz)' : '') : '');
  return L;
}
async function lireTelephone() {
  if (TEL.prom) return TEL.prom;
  TEL.err = '';
  TEL.prom = window.Capacitor.nativePromise('DfmmTelephone', 'lire', {})
    .then(d => { TEL.d = Object.assign({}, d, { gpuWeb: gpuNavigateur() }); })
    .catch(e => { TEL.err = (e && e.message) || 'lecture impossible'; })
    .finally(() => { TEL.prom = null; if (UI.vue === 'telephone') rendreTelephone(); });
  return TEL.prom;
}
/* Session 11 (20/12/2026) : note sur 100, fourchette et réglages conseillés (L.telEvaluer, js/regles.js).
   Base de l'outil = tables publiques de la session 10, gardées sur l'appareil (copie « telephones ») ; au premier
   lancement sans Internet, la copie embarquée dans l'APK (outils/donnees-embarquees.mjs). Le résultat n'est ni envoyé ni gardé. */
const TELO = { base: null, t: 0, hors: false, prom: null, err: '' };
const TEL_COUL = { 'Incompatible': 'tel-r', 'Très limité': 'tel-r2', 'Jouable': 'tel-v1', 'Confortable': 'tel-v2', 'Excellent': 'tel-v3', 'Données insuffisantes': 'tel-g' };
const TEL_CONF = { A: 'élevée', B: 'bonne', C: 'moyenne', D: 'faible', U: 'aucune' };
function telBaseDepuis(v) { return v && v.puces && v.puces.length ? L.telBase(v.puces, v.exigences, v.reglages) : null; }
async function chargerTelOutil() {
  if (TELO.prom) return TELO.prom;
  TELO.prom = (async () => {
    try {
      if (!SB) throw Error('hors connexion');
      const r = await Promise.all([
        SB.from('tel_puces').select('id,nom,codes,coeurs,gpu,arm64,note_soc,nature_note,confiance_note'),
        SB.from('tel_exigences').select('type,niveau,valeur,statut').eq('statut', 'retenu'),
        SB.from('tel_reglages').select('id,categorie,profil,qualite,frequence,autres,justification,confiance,verifie')]);
      const e = r.find(x => x.error); if (e) throw e.error;
      const v = { puces: r[0].data, exigences: r[1].data, reglages: r[2].data };
      if (!telBaseDepuis(v)) throw Error('tables vides');
      TELO.base = telBaseDepuis(v); TELO.t = Date.now(); TELO.hors = false; TELO.err = '';
      copieGarder('telephones', v);
    } catch (e) {
      const c = copieLire('telephones');
      if (c && telBaseDepuis(c.v)) { TELO.base = telBaseDepuis(c.v); TELO.t = c.t; TELO.hors = true; }
      else TELO.err = 'Données de l’outil indisponibles : reconnectez-vous à Internet, puis touchez « Relire ».';
    }
  })().finally(() => { TELO.prom = null; if (UI.vue === 'telephone') rendreTelephone(); });
  return TELO.prom;
}
// « Jeu déjà installé » (demande de Katana du 20/12/2026) : la place du jeu est déjà prise, l'espace libre demandé ne compte plus.
// Réponse gardée sur l'appareil seulement (rien n'est envoyé).
const TEL_JEU = 'dfmm-tel-jeu-installe';
function telJeuInstalle() { try { return localStorage.getItem(TEL_JEU) === '1'; } catch (e) { return false; } }
// Détection automatique (APK récent : champ « jeuInstalle » lu par le module natif) ; la case reste pour les autres cas.
const telJeuDetecte = () => !!(TEL.d && TEL.d.jeuInstalle === true);
function telDonnees() { return Object.assign({}, TEL.d, { jeuInstalle: telJeuDetecte() || telJeuInstalle() }); }
document.addEventListener('change', e => {
  if (!e.target || e.target.id !== 'tel-jeu') return;
  try { if (e.target.checked) localStorage.setItem(TEL_JEU, '1'); else localStorage.removeItem(TEL_JEU); } catch (er) { /* rien */ }
  rendreTelephone();
});
function telResultat(R) {
  const c = R.categorie, p = R.plage, id = R.identification;
  const noteTxt = p ? (p[0] === p[1] ? p[0] : p[0] + ' à ' + p[1]) : '—';
  let h = '<div class="panel tel-res ' + TEL_COUL[c] + '"><div class="tel-res-t"><div><span class="mute small">Résultat pour Delta Force Mobile</span><b class="tel-cat">' + esc(c) + '</b></div>'
    + '<div class="tel-note" aria-label="Note du téléphone"><b>' + noteTxt + '</b><span>/100</span></div></div>'
    + '<p class="tel-expl">' + esc(TEL_EXPL[c]) + '</p>'
    + '<p class="mute small">Note estimée à partir des caractéristiques publiques du processeur et de la mémoire vive, <b>pas une mesure</b> (méthode ' + esc(R.methode) + ').'
    + ' Repères : Jouable dès ' + R.seuils.jouable + ', Confortable dès ' + R.seuils.confortable + ', Excellent dès ' + R.seuils.excellent + '.</p></div>';
  h += '<div class="panel tel-grp"><h3>Processeur</h3><dl class="tel-liste"><dt>Reconnu</dt><dd' + (id.candidats.length ? '' : ' class="dim"') + '>' + esc(id.nom) + '</dd>'
    + (id.methode ? '<dt>Reconnu par</dt><dd>' + esc(id.methode) + '</dd>' : '')
    + '<dt>Fiabilité</dt><dd>' + esc(TEL_CONF[id.confiance] || '—') + '</dd>'
    + (R.plageSoc ? '<dt>Puissance du processeur</dt><dd>' + (R.plageSoc[0] === R.plageSoc[1] ? R.plageSoc[0] : R.plageSoc[0] + ' à ' + R.plageSoc[1]) + ' / 100</dd>' : '')
    + (R.ram !== null ? '<dt>Mémoire vive comptée</dt><dd>' + fN(R.ram) + ' Go</dd>' : '') + '</dl></div>';
  h += telJeuDetecte()
    ? '<p class="tel-jeu tel-jeu-ok" id="tel-jeu-detecte">✓ Delta Force Mobile est installé sur ce téléphone' + (TEL.d.jeuVersion ? ' (version ' + esc(TEL.d.jeuVersion) + ')' : '') + '.</p>'
    : '<label class="coche tel-jeu"><input type="checkbox" id="tel-jeu"' + (telJeuInstalle() ? ' checked' : '') + '> Delta Force Mobile est déjà installé sur ce téléphone</label>';
  const ra = R.raisons.filter(x => x.type !== 'info'), info = R.raisons.filter(x => x.type === 'info');
  if (ra.length || info.length) h += '<div class="panel tel-grp"><h3>À savoir</h3><ul class="tel-raisons">'
    + ra.map(x => '<li class="' + (x.type === 'corrigeable' ? 'tel-corr' : 'tel-bloq') + '">' + esc(x.texte) + '</li>').join('')
    + info.map(x => '<li>' + esc(x.texte) + '</li>').join('') + '</ul></div>';
  if (R.reglages.length) h += '<div class="panel tel-grp"><h3>Réglages conseillés</h3><p class="mute small">Dans le jeu : Réglages › Graphismes et son › Graphismes. Propositions d’après les exigences officielles, pas encore vérifiées par des essais DFMM. Une option grisée n’est pas disponible sur ce téléphone.</p>'
    + R.reglages.map(g => '<div class="tel-rg"><b>' + esc(TEL_PROFILS[g.profil] || g.profil) + '</b><dl class="tel-liste"><dt>Qualité</dt><dd>' + esc(g.qualite) + '</dd><dt>FPS</dt><dd>' + esc(g.frequence) + '</dd>'
      + (g.autres ? '<dt>Autres options</dt><dd>' + esc(g.autres) + '</dd>' : '') + '</dl></div>').join('')
    + '<p class="mute small">Aucun nombre d’images par seconde n’est promis : utilisez le compteur de performances du jeu.</p></div>';
  return h;
}
const TEL_EXPL = {
  'Incompatible': 'Le jeu ne peut pas être installé ou lancé sur ce téléphone, pour la raison indiquée plus bas.',
  'Très limité': 'Le téléphone est sous les exigences minimales officielles ou très proche : le jeu risque d’être lent, de chauffer ou de se fermer.',
  'Jouable': 'Le téléphone dépasse le minimum officiel. Jouez avec des réglages bas pour rester fluide.',
  'Confortable': 'Le téléphone est proche du niveau recommandé officiel. Réglages moyens possibles.',
  'Excellent': 'Le téléphone dépasse nettement le niveau recommandé officiel. Réglages élevés possibles, selon la chauffe.',
  'Données insuffisantes': 'Le processeur n’a pas pu être reconnu : aucune note fiable n’est possible. Touchez « Copier les valeurs » et envoyez-les à DFMM pour qu’il soit ajouté.'
};
function rendreTelephone() {
  const z = $('#tel-zone'); if (!z) return;
  if (!telDispo()) {
    z.innerHTML = note('Cette version de l’application ne sait pas encore lire le téléphone. Installez la nouvelle version, puis rouvrez cet écran.') + '<div class="row-btns"><a class="btn" href="' + APK_LIEN + '" target="_blank" rel="noopener">Télécharger l’application</a></div>';
    return;
  }
  if (!TEL.d && !TEL.err && !TEL.prom) lireTelephone();
  if (!TELO.base && !TELO.err && !TELO.prom) chargerTelOutil();
  if (!TEL.d) { z.innerHTML = TEL.err ? note('Lecture impossible : ' + esc(TEL.err), 'r') + '<div class="row-btns"><button class="btn" type="button" data-act="tel-relire">Réessayer</button></div>' : '<p class="mute attente" role="status"><span>Lecture du téléphone…</span></p>'; return; }
  let g = '', h = '';
  telLignes(TEL.d).forEach(([grp, lib, v]) => {
    if (grp !== g) { h += (g ? '</dl></div>' : '') + '<div class="panel tel-grp"><h3>' + esc(grp) + '</h3><dl class="tel-liste">'; g = grp; }
    h += '<dt>' + esc(lib) + '</dt><dd' + (v ? '' : ' class="dim"') + '>' + esc(v || 'non lu') + '</dd>';
  });
  let r = '';
  if (TELO.base) {
    try { r = telResultat(L.telEvaluer(telDonnees(), TELO.base)); } catch (e) { r = note('Calcul impossible : ' + esc(e.message || e), 'r'); }
    if (TELO.hors) r += '<p class="mute small">Données de l’outil du ' + texteDateCopie(TELO.t) + ' (hors connexion).</p>';
  } else r = TELO.err ? note(esc(TELO.err), 'r') : '<p class="mute attente" role="status"><span>Calcul de la note…</span></p>';
  z.innerHTML = '<p class="mute small">Calculé sur ce téléphone. Rien n’est envoyé ni gardé.</p>' + r
    + '<details class="tel-details"><summary>Valeurs lues sur le téléphone</summary>' + h + '</dl></div></details>'
    + '<div class="row-btns"><button class="btn ghost" type="button" data-act="tel-relire">Relire</button><button class="btn" type="button" data-act="tel-copier">Copier les valeurs</button></div>'
    + '<p class="mute small">Données techniques en partie issues de Wikipedia (contributeurs de Wikipedia, CC BY-SA 4.0). Exigences : fiche officielle de Delta Force Mobile.</p>';
}
ACTIONS['tel-relire'] = () => { TEL.d = null; TEL.err = ''; if (TELO.err || TELO.hors) { TELO.base = null; TELO.err = ''; } rendreTelephone(); };
ACTIONS['tel-copier'] = async () => {
  if (!TEL.d) return;
  let R = null; try { R = TELO.base && L.telEvaluer(telDonnees(), TELO.base); } catch (e) { /* valeurs seules */ }
  const t = 'Mon téléphone (application DFMM)\n' + (R ? 'Résultat · ' + R.categorie + (R.plage ? ' · note ' + (R.plage[0] === R.plage[1] ? R.plage[0] : R.plage.join(' à ')) + '/100' : '') + ' · ' + R.identification.nom + '\n' : '') + 'Jeu déjà installé : ' + (telJeuDetecte() ? 'oui (détecté)' : telJeuInstalle() ? 'oui (coché)' : 'non') + '\n' + telLignes(TEL.d).map(([grp, lib, v]) => grp + ' · ' + lib + ' : ' + (v || 'non lu')).join('\n');
  try { await copierTexte(t); toast('Valeurs copiées.'); } catch (e) { modalTexte('Valeurs du téléphone', 'Copie automatique refusée : appuie longtemps sur le texte pour le copier.', t); }
};
/* ----- Application Android, session 13 (20/12/2026) : test pilote (docs/appdroid-dfmm.md, section 19) -----
   Écran « Test de l'application » (#avis-appli, application seulement) : le testeur coche chaque point et envoie
   le compte rendu dans la messagerie de l'administration (ecrire_a_katana, sans migration). Rien n'est envoyé seul :
   le résultat de « Mon téléphone » n'est joint que si la case est cochée. */
const AVIS_POINTS = [
  ['install', 'Installation', 'Le téléchargement et l’installation ont marché.'],
  ['demarrage', 'Démarrage', 'Maki sur fond noir, puis l’accueil, sans écran blanc.'],
  ['connexion', 'Connexion gardée', 'Après avoir fermé complètement l’application, tu es toujours connecté.'],
  ['hors', 'Sans Internet', 'En mode avion, l’accueil, l’agenda et les classements restent lisibles avec le bandeau « Hors connexion ».'],
  ['retour', 'Retour d’Internet', 'Le bandeau disparaît seul quand Internet revient.'],
  ['notif', 'Notifications', 'Les notifications arrivent, même application fermée.'],
  ['bulle', 'Bulles de discussion', 'Un message de discussion s’ouvre en bulle (Android 11 et plus).'],
  ['images', 'Photos et captures', 'Le choix d’une image s’ouvre (photo de profil, capture).'],
  ['liens', 'Facebook et Messenger', 'Les liens s’ouvrent dans Facebook ou Messenger.'],
  ['telephone', 'Mon téléphone', 'La puce est reconnue et la note semble juste.'],
  ['maj', 'Mise à jour', '« Mettre à jour l’application » marche.'],
  ['vitesse', 'Vitesse', 'L’application est fluide sur ton téléphone.']
];
const AVIS_CHOIX = [['', 'Pas essayé'], ['oui', 'Oui, ça marche'], ['non', 'Non, problème']];
function rendreAvisAppli() {
  const z = $('#avis-zone'); if (!z) return;
  if (!SESSION) { z.innerHTML = note('Connecte-toi pour envoyer ton avis.') + '<div class="row-btns"><a class="btn" href="#compte">Me connecter</a></div>'; return; }
  if (z.querySelector('[data-brouillon="avis-appli"]')) return;   // formulaire déjà affiché : on ne l'efface pas
  z.innerHTML = '<p class="mute small">Merci de tester l’application. Pour chaque point, choisis une réponse, puis touche « Envoyer ». Ton avis arrive dans la messagerie de l’administration (Mon compte).</p>'
    + '<div class="panel" data-brouillon="avis-appli"><ol class="avis-liste">' + AVIS_POINTS.map(([k, t, d]) =>
      '<li><label class="lab" for="avis-' + k + '"><b>' + esc(t) + '</b> <span class="mute small">' + esc(d) + '</span></label><select id="avis-' + k + '">'
      + AVIS_CHOIX.map(([v, l]) => '<option value="' + v + '">' + esc(l) + '</option>').join('') + '</select></li>').join('') + '</ol>'
    + '<label class="lab" for="avis-txt">Problèmes rencontrés, idées (facultatif)</label><textarea id="avis-txt" rows="4" maxlength="1500" placeholder="Ce qui ne marche pas, sur quel écran, ce que tu voudrais."></textarea>'
    + (telDispo() ? '<label class="coche"><input type="checkbox" id="avis-tel"> Joindre le résultat de « Mon téléphone » (modèle, Android, puce, mémoire, note)</label>' : '')
    + '<div class="row-btns"><button class="btn" type="button" data-act="avis-envoyer">Envoyer à l’administration</button></div></div>';
}
function texteAvisAppli() {
  const sym = { oui: '✔', non: '✘', '': '–' };
  const l = ['[Test de l’application]', 'Application : ' + texteVersionAppli()];
  AVIS_POINTS.forEach(([k, t]) => { const r = v('avis-' + k); l.push(sym[r] + ' ' + t + (r ? '' : ' : pas essayé')); });
  const t = v('avis-txt'); if (t) l.push('Remarques : ' + t);
  const c = $('#avis-tel');
  if (c && c.checked && TEL.d) {
    let R = null; try { R = TELO.base && L.telEvaluer(telDonnees(), TELO.base); } catch (e) { /* valeurs seules */ }
    const d = TEL.d, ram = d.ramTotale ? fN(telRamAnnoncee(d.ramTotale)) + ' Go' : 'non lue';
    l.push('Téléphone : ' + [d.marque, d.modele].filter(Boolean).join(' ') + ' · Android ' + (d.android || '?') + ' · RAM ' + ram
      + (R ? ' · ' + R.identification.nom + ' · ' + R.categorie + (R.plage ? ' (' + (R.plage[0] === R.plage[1] ? R.plage[0] : R.plage.join(' à ')) + '/100)' : '') : ''));
  }
  return l.join('\n');
}
ACTIONS['avis-envoyer'] = async b => {
  if (!AVIS_POINTS.some(([k]) => v('avis-' + k)) && !v('avis-txt')) { toast('Réponds au moins à un point.', true); return; }
  const c = $('#avis-tel');
  if (c && c.checked && !TEL.d && telDispo()) await lireTelephone();
  if (navigator.onLine === false) { toast(SANS_INTERNET, true); return; }
  b.disabled = true;
  const { error } = await SB.rpc('ecrire_a_katana', { p_texte: texteAvisAppli(), p_publication: null });
  b.disabled = false;
  if (error) { toast(erreurRpc(error), true); return; }
  oublierBrouillon('avis-appli');
  $('#avis-zone').innerHTML = note('<b>Merci !</b> Ton avis est arrivé à l’administration. Tu verras sa réponse dans Mon compte, rubrique « Messages ».') + '<div class="row-btns"><a class="btn ghost" href="#compte">‹ Mon compte</a></div>';
};
/* ----- Application Android, session 7 (20/12/2026) : mise à jour sans réinstaller (docs/appdroid-dfmm.md, section 12) -----
   L'APK contient une copie du site. À chaque publication, GitHub écrit version-appli.json (liste des fichiers et
   empreintes, outils/version-appli.mjs) et une copie de chaque fichier sous appli/<empreinte>. L'application compare
   cette liste à la sienne ; si elle a changé, elle prépare en arrière-plan un dossier complet sur le téléphone
   (maj-a ou maj-b, en alternance) : fichiers inchangés recopiés de l'application, fichiers changés téléchargés et
   vérifiés (empreinte). Le dossier est utilisé à la prochaine ouverture, ou tout de suite avec « Mettre à jour
   l'application » (module « WebView » de Capacitor). Un nouvel APK installé reprend toujours sa propre copie. */
const APK_MAJ = DANS_APK && !!(window.Capacitor && window.Capacitor.nativePromise);
const APK_CODE = +((navigator.userAgent.match(/\bDFMMAndroid\/(\d+)/) || [])[1] || 0);   // 0 : APK d'essai
const SITE_EN_LIGNE = 'https://zoomdaddykatana-sudo.github.io/dfmm-site/';
const APK_LIEN = 'https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/latest/download/DFMM-Community.apk';
const TEXTES_APPLI = /\.(html|js|css|json|svg|txt|webmanifest|xml)$|^LICENSE$/;   // comme outils/version-appli.mjs
const MAJ_PRETE = 'dfmm-maj-prete';
const PAGE_DEPART = '<!DOCTYPE html>\n<html lang="fr"><head><meta charset="utf-8"><title>DFMM Community</title>\n<meta http-equiv="refresh" content="0;url=dfmm-site/index.html">\n<style>html,body{background:#000;margin:0}</style></head><body></body></html>\n';
const natif = (p, m, o) => window.Capacitor.nativePromise(p, m, o || {});
const b64Octets = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function octetsB64(u) { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
const sha256 = async u => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', u)), x => x.toString(16).padStart(2, '0')).join('');
// Fonds de cartes du briefing lus en ligne dans l'application (session 6) : même retouche que app-android/preparer.sh.
const cspApk = h => h.replace(/img-src 'self' data: blob:(?! https:\/\/raw\.githubusercontent\.com)/, '$& https://raw.githubusercontent.com');
function majPrete() { try { return JSON.parse(lireLS(MAJ_PRETE) || 'null'); } catch (e) { return null; } }
async function manifesteLocal() { try { const r = await fetch('version-appli.json', { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
// Lectures en ligne par Android (CapacitorHttp) : dans l'application, l'adresse du site est servie par le téléphone.
async function manifesteEnLigne() {
  const r = await natif('CapacitorHttp', 'request', { url: SITE_EN_LIGNE + 'version-appli.json?t=' + Date.now(), method: 'GET', responseType: 'text' });
  const d = r.status === 200 ? (typeof r.data === 'string' ? JSON.parse(r.data) : r.data) : null;
  if (!d || !d.version || !d.fichiers) throw Error('liste des fichiers illisible (' + r.status + ')');
  return d;
}
// Dossier utilisé (maj-a, maj-b ou rien pour la copie de l'APK). Le module Filesystem rend l'adresse d'un dossier avec une
// barre à la fin (« …/maj-a/ ») : sans en tenir compte, l'application effaçait la mise à jour tout juste installée (22/12/2026).
const dossierMaj = chemin => (/\/(maj-[ab])\/*$/.exec(chemin || '') || [])[1] || null;
// GitHub Pages peut rendre pendant 10 minutes une liste plus ancienne que celle de l'application : ne jamais revenir en arrière.
const listePlusAncienne = (d, l) => !!l && Date.parse(d.date) < Date.parse(l.date);
let MENAGE_MAJ = Promise.resolve();   // effacement des anciens dossiers, à finir avant d'en préparer un nouveau
let MAJ_EN_COURS = null;
function preparerMajApk(d, suivi) { return MAJ_EN_COURS || (MAJ_EN_COURS = preparerMajApk_(d, suivi).finally(() => { MAJ_EN_COURS = null; })); }
async function preparerMajApk_(d, suivi) {
  const loc = await manifesteLocal();
  const { path: actuel } = await natif('WebView', 'getServerBasePath');
  const cible = dossierMaj(actuel) === 'maj-a' ? 'maj-b' : 'maj-a';
  await MENAGE_MAJ;
  const ecrire = (chemin, data, texte) => natif('Filesystem', 'writeFile', Object.assign({ path: cible + '/' + chemin, data, directory: 'DATA', recursive: true }, texte ? { encoding: 'utf8' } : {}));
  ecrireLS(MAJ_PRETE, null);
  await natif('Filesystem', 'rmdir', { path: cible, directory: 'DATA', recursive: true }).catch(() => {});
  const noms = Object.keys(d.fichiers), file = noms.slice();
  let fait = 0;
  const un = async n => {
    const f = d.fichiers[n], l = loc && loc.fichiers && loc.fichiers[n];
    let o;
    if (l && l.h === f.h) {   // inchangé : recopié depuis l'application, rien de téléchargé
      const r = await fetch(n, { cache: 'no-store' });
      if (!r.ok) throw Error(n + ' illisible');
      o = new Uint8Array(await r.arrayBuffer());
    } else {
      const r = await natif('CapacitorHttp', 'request', { url: SITE_EN_LIGNE + 'appli/' + f.h + (TEXTES_APPLI.test(n) ? '.txt' : '.bin'), method: 'GET', responseType: 'arraybuffer' });
      if (r.status !== 200 || typeof r.data !== 'string') throw Error(n + ' : réponse ' + r.status);
      o = b64Octets(r.data);
      if (await sha256(o) !== f.h) throw Error(n + ' : fichier abîmé');
      if (n === 'index.html') o = new TextEncoder().encode(cspApk(new TextDecoder().decode(o)));
    }
    await ecrire('dfmm-site/' + n, octetsB64(o));
    fait++; if (suivi && (fait % 10 === 0 || fait === noms.length)) suivi(fait, noms.length);
  };
  await Promise.all([0, 1, 2, 3].map(async () => { while (file.length) await un(file.shift()); }));
  try { const r = await fetch('donnees-embarquees.json'); if (r.ok) await ecrire('dfmm-site/donnees-embarquees.json', await r.text(), true); } catch (e) { /* facultatif */ }
  await ecrire('index.html', PAGE_DEPART, true);
  await ecrire('dfmm-site/version-appli.json', JSON.stringify(d), true);
  const { uri } = await natif('Filesystem', 'getUri', { path: cible, directory: 'DATA' });
  const p = { version: d.version, depuis: loc ? loc.version : null, cible, chemin: decodeURIComponent(uri.replace(/^file:\/\//, '')).replace(/\/+$/, '') };
  ecrireLS(MAJ_PRETE, JSON.stringify(p));
  return p;
}
async function appliquerMajApk(p) {
  await natif('WebView', 'setServerBasePath', { path: p.chemin });   // recharge l'application sur le nouveau dossier
  await natif('WebView', 'persistServerBasePath').catch(() => {});  // refait au démarrage suivant, au cas où
}
// Au démarrage : installe une version préparée, garde le dossier utilisé pour les ouvertures suivantes, efface les autres.
async function apkDemarrage() {
  try {
    const [{ path: actuel }, loc] = await Promise.all([natif('WebView', 'getServerBasePath'), manifesteLocal()]);
    const p = majPrete();
    if (p && loc && p.version !== loc.version && p.depuis === loc.version) {
      const ok = (await Promise.all(['index.html', 'dfmm-site/index.html', 'dfmm-site/version-appli.json'].map(f =>
        natif('Filesystem', 'stat', { path: p.cible + '/' + f, directory: 'DATA' }).then(() => true, () => false)))).every(Boolean);   // dossier complet (21/12/2026)
      if (ok) { await appliquerMajApk(p); return true; }
    }
    ecrireLS(MAJ_PRETE, null);
    const m = dossierMaj(actuel);
    if (m) await natif('WebView', 'persistServerBasePath');
    MENAGE_MAJ = Promise.all(['maj-a', 'maj-b'].filter(x => x !== m).map(x => natif('Filesystem', 'rmdir', { path: x, directory: 'DATA', recursive: true }).catch(() => {})));
  } catch (e) { console.warn('Mise à jour de l’application :', e); }
  return false;
}
function montrerBandeauApk() {
  const z = $('#maj'); if (!z) return;
  z.innerHTML = '<b>Nouvelle application à installer</b><a class="btn sm" href="' + APK_LIEN + '" target="_blank" rel="noopener">Télécharger</a>';
  z.hidden = false;
}
const apkTropAncien = d => !!(d.apk_min && APK_CODE && d.apk_min > APK_CODE);
function apkNouvelleVersion(d) {
  if (apkTropAncien(d)) { montrerBandeauApk(); return; }
  const p = majPrete();
  if (p && p.version === d.version) { if (d.version !== MAJ.refuse) montrerBandeauMaj(); return; }
  // Téléchargement discret des seuls fichiers changés ; installée à la prochaine ouverture.
  preparerMajApk(d).then(() => { if (d.version !== MAJ.refuse) montrerBandeauMaj(); }).catch(e => console.warn('Mise à jour de l’application :', e));
}
async function mettreAJourApk() {
  toast('Recherche d’une nouvelle version…');
  try {
    const [d, l] = await Promise.all([manifesteEnLigne(), manifesteLocal()]);
    if (l && (d.version === l.version || listePlusAncienne(d, l))) { toast('L’application est déjà à jour.'); return; }
    if (apkTropAncien(d)) { montrerBandeauApk(); toast('Cette mise à jour demande d’installer la nouvelle application : touchez « Télécharger ».', true); return; }
    let p = majPrete();
    if (!p || p.version !== d.version) p = await preparerMajApk(d, (n, t) => toast('Mise à jour : ' + n + ' fichiers sur ' + t + '…'));
    toast('Mise à jour installée, redémarrage…');
    await appliquerMajApk(p);
  } catch (e) {
    console.warn('Mise à jour de l’application :', e);
    toast(navigator.onLine === false ? SANS_INTERNET : 'Mise à jour impossible pour le moment. Réessayez plus tard.', true);
  }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verifierMiseAJour(); });
setInterval(() => { if (document.visibilityState === 'visible') verifierMiseAJour(true); }, 30 * 60 * 1000);

async function demarrer() {
  $('#app').replaceChildren($('#tpl').content.cloneNode(true));
  try { PUB = JSON.parse($('#pub-data').textContent || 'null'); } catch (e) { PUB = null; }
  lierEvenements();
  router();
  proposerInstallation();
  document.body.classList.toggle('apk', DANS_APK);   // application Android : pas d'animation à l'ouverture des onglets
  document.body.classList.toggle('bulle', MODE_BULLE);
  if (APK_MAJ && !MODE_BULLE && await apkDemarrage()) return;   // nouvelle version préparée : l'application redémarre dessus
  if (!DANS_APK && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  empreinteSite().then(v => { VERSION_SITE = v; });
  verifierMiseAJour(true);
  if (SB) {
    // Vitesse sur téléphone (18/12/2026) : session, réglages et classements publics demandés en même temps,
    // au lieu de l'un après l'autre (un aller-retour avec Supabase au lieu de trois).
    if (LIEN_MDP === '') RETOUR_LIEN.erreur = 'lien';   // lien abîmé (jeton illisible)
    // Copies affichées dès qu'Internet manque (échec), ou après une seconde sans réponse ; une connexion expirée ferait sinon
    // patienter la bibliothèque jusqu'à 30 secondes. Tout est relu dès qu'une réponse arrive (retourInternet).
    if (DANS_APK) await semerCopiesEmbarquees();
    const vraieSession = SB.auth.getSession(), session = reponseOuRien(vraieSession, !!sessionGardee(), sessionGardee() && copieLire('parametres') ? delaiReponse() : 8000);
    const [lue] = await Promise.all([
      session,
      chargerParametres(),
      chargerPublic().catch(e => { console.warn('Classements illisibles :', e); })
    ]);
    const horsReseau = RESEAU.etat !== 'ok' && 'parametres' in HORS;
    const { data } = lue || (horsReseau || navigator.onLine === false ? { data: { session: null } } : await vraieSession);
    PRET = true;
    if (RECUP || JETON_MDP || RETOUR_LIEN.erreur) location.hash = '#compte';
    // Hors connexion, connexion expirée : le membre garde la lecture de ses copies (session 5 de l'application).
    // Le membre garde la lecture de ses copies, que sa connexion soit encore valable ou expirée.
    const garde = data.session || (horsReseau || navigator.onLine === false ? sessionGardee() : null);
    await majSession(garde, horsReseau || (!!garde && !data.session));
    if (!MODE_BULLE) apkNotifs();
    if (LIEN_EMAIL !== null) confirmerEmailParLien(LIEN_EMAIL);
  } else PRET = true;
  rendreBandeau();
  router();
  if (RESEAU.etat === 'ok' && Object.keys(HORS).length) retourInternet();   // réponse arrivée pendant l'ouverture
  preparerHorsConnexion();
}
/* ---------------- Administration : refonte (maquettes du 05/12/2026) ---------------- */
// Seule l’apparence change : les onglets gardent leur contenu et leurs adresses (#admin-membres…).
// #admin = tableau de bord ; #admin-r-joueurs… = page d’une rubrique (téléphone) ; sur ordinateur, menu des rubriques à gauche.
const ICO_ADM = {
  joueur: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  cible: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/>',
  msg: '<path d="M4 5h16v11H9l-5 4z"/>',
  engrenage: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  cadeau: '<path d="M3 8h18v12H3zM12 8v12M3 12h18"/>',
  calPlus: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M12 13v4M10 15h4"/>',
  photo: '<path d="M4 7h4l2-3h4l2 3h4v13H4z"/><circle cx="12" cy="13" r="3.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  dossier: '<path d="M4 4h10l6 6v10H4zM14 4v6h6"/>',
  bouclier: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  disquette: '<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>',
  carte: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  cle: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3"/>',
  telephone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  liste: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  retour: '<path d="M15 5l-7 7 7 7"/>'
};
const ADM_GRP = [
  { k: 'joueurs', t: 'Joueurs', ico: 'joueur', tabs: ['inscriptions', 'demandes', 'membres', 'disponibilites', 'acces'] },
  { k: 'clans', t: 'Clans', ico: 'bouclier', tabs: ['clans', 'clans-creations', 'clans-defis', 'clans-reglages'] },
  { k: 'matchs', t: 'Matchs', ico: 'cible', tabs: ['calendrier', 'creneaux', 'matchs', 'litiges', 'sanctions'] },
  { k: 'resultats', t: 'Résultats', ico: 'radar', tabs: ['classements', 'statistiques', 'lots', 'cagnotte'] },
  { k: 'communication', t: 'Communication', ico: 'msg', tabs: ['messages', 'actualites'] },
  { k: 'systeme', t: 'Système', ico: 'engrenage', tabs: ['saison', 'parametres', 'cartes', 'telephones', 'sauvegarde', 'journal'] }
];
const ADM_TAB_INFO = {
  inscriptions: ['joueur', 'Dossiers à approuver, demander des précisions ou refuser'],
  demandes: ['dossier', '2e compte, compte actif, pseudo, retrait, effacement'],
  membres: ['joueur', 'Fiches, statuts, hors concours'],
  clans: ['bouclier', 'Fiches, chefs, effectifs, recrutement, ajout d’un clan'],
  'clans-creations': ['dossier', 'Dossiers à valider ou refuser'],
  'clans-defis': ['cible', 'Résultats contestés, en appel devant l’administration'],
  'clans-reglages': ['engrenage', 'Limites, délais et durées des clans'],
  disponibilites: ['calPlus', 'Sondage permanent : quand les inscrits peuvent jouer'],
  acces: ['cle', 'Lien pour un nouveau mot de passe (Messenger)'],
  calendrier: ['calPlus', 'Matchs de l’administration : carte, code de la salle, report'],
  creneaux: ['calPlus', 'Matchs libres déclarés : carte prévue, annulation'],
  matchs: ['photo', 'Captures, lecture claude.ai, vérifications, validation'],
  litiges: ['info', 'Matchs en attente : convocations, décision sous 48 h'],
  sanctions: ['bouclier', 'Avertissements, suspensions, contestations'],
  classements: ['radar', 'Calculer, contrôler, publier (provisoire ou final)'],
  lots: ['cadeau', '11 distinctions, lots débloqués par la cagnotte'],
  cagnotte: ['cadeau', 'Dons à vérifier avec tes SMS MVola'],
  statistiques: ['radar', 'Chiffres de tous les joueurs, tris et filtres'],
  messages: ['msg', 'Messagerie privée avec chaque membre'],
  actualites: ['msg', 'Annonces réservées aux membres, sur l’accueil'],
  saison: ['calPlus', 'Nom, dates, fin officielle ou estimée'],
  parametres: ['engrenage', 'Tous les réglages de la ligue, par section'],
  cartes: ['carte', 'Cartes jouables (rotation et matchs libres)'],
  telephones: ['telephone', 'Puces, exigences du jeu et réglages conseillés (application)'],
  sauvegarde: ['disquette', 'Chaque semaine, rangée dans le Drive DFMM'],
  journal: ['liste', 'Qui a fait quoi, et quand']
};
const icoAdm = (k, t) => icoSvg(ICO_ADM[k] || ICO_ADM.liste, t || 24);
const libTab = k => (TABS.find(x => x[0] === k) || [k, k])[1];
const grpDe = k => ADM_GRP.find(g => g.tabs.indexOf(k) >= 0) || ADM_GRP[ADM_GRP.length - 1];
const totalGrp = g => g.tabs.reduce((n, k) => n + (k === 'sauvegarde' || k === 'acces' ? 0 : Number(compteurTab(k) || 0)), 0);

function teteAdmin(vue) {
  const surt = '<span class="adm-sur">ADMINISTRATION</span>';
  if (vue === 'bord') return '<div class="adm-salut"><h1>Bonjour, l’administration</h1><p class="mute">Ce qui attend ton action, du plus urgent au moins urgent.</p></div>';
  const g = vue === 'tab' ? grpDe(UI.tab) : ADM_GRP.find(x => x.k === vue.slice(4)) || ADM_GRP[0];
  const titre = vue === 'tab' ? libTab(UI.tab) : g.t, retour = vue === 'tab' ? '#admin-r-' + g.k : '#admin';
  return '<div class="adm-tete"><a class="adm-retour" href="' + retour + '" aria-label="Retour">' + icoAdm('retour', 20) + '</a><div><h1>' + esc(titre) + '</h1>' + surt + '</div></div>'
    + '<p class="adm-fil"><a href="#admin">Administration</a> › ' + (vue === 'tab' ? '<a href="#admin-r-' + g.k + '">' + esc(g.t) + '</a> › <span>' + esc(titre) + '</span>' : '<span>' + esc(g.t) + '</span>') + '</p>';
}

function ligneAdm(href, ico, titre, sous, n, toujours, act) {
  const z = !Number(n);
  return '<a class="adm-af" href="' + href + '"' + (act ? ' data-act="' + act + '"' : '') + '><span class="adm-ic">' + icoAdm(ico) + '</span><span class="adm-af-t"><b>' + esc(titre) + '</b><span>' + esc(sous) + '</span></span>'
    + (toujours || !z ? '<span class="adm-n' + (z ? ' zero' : '') + '">' + Number(n || 0) + '</span>' : '') + ICO_CHEV + '</a>';
}
// Du plus urgent au moins urgent (priorité 5 de l'administration) : salle du match du jour sans code, puis dossiers dont
// l'échéance approche. Un seul match ou un seul dossier en attente : la ligne l'ouvre directement.
function urgencesAdmin(af) {
  const ligne = k => af.find(x => x[0] === k), R = reglesSite();
  const lim = ADM.dossiers.map(d => echeanceDossier(d, R)).filter(x => x != null).sort((a, b) => a - b)[0];
  const li = ligne('litiges'), mt = ligne('matchs');
  if (ADM.dossiers.length === 1) { li[3] = 'M-' + ADM.dossiers[0].match_id; li[5] = 'adm-dossier'; }
  if (lim != null) {
    const min = Math.ceil((lim - Date.now()) / 60000);
    li[3] = (li[5] ? li[3] + ' · ' : 'Le plus urgent : ') + (min <= 0 ? 'délai dépassé' : 'reste ' + (min >= 60 ? Math.floor(min / 60) + ' h' : min + ' min'));
    af.splice(af.indexOf(li), 1); af.unshift(li);
  }
  if (ADM.matchs.length === 1) { mt[3] = 'Ouvrir M-' + ADM.matchs[0]; mt[5] = 'adm-match'; }
  const salles = (ADM_SEM && ADM_SEM.d && ADM_SEM.d.jours || []).filter(sansCodeDuJour);
  if (salles.length) af.unshift(['calendrier', 'cle', 'Code de la salle à saisir', 'Match d’aujourd’hui à ' + heureLoc(isoLoc(salles[0].debut)), salles.length]);
}
const sansCodeDuJour = j => j.statut === 'prevu' && !j.code && isoLoc(j.debut).slice(0, 10) === now().slice(0, 10);
ACTIONS['adm-match'] = () => ouvrirMatch(ADM.matchs[0]);
ACTIONS['adm-dossier'] = () => ouvrirDossier(ADM.dossiers[0].id);
function tableauDeBord() {
  const af = [
    ['inscriptions', 'joueur', 'Inscriptions à vérifier', 'Code Messenger, capture, origine', ADM.nbInsc],
    ['cagnotte', 'cadeau', 'Dons à vérifier', 'Avec tes SMS MVola', ADM.nbDons],
    ['creneaux', 'calPlus', 'Nouveaux matchs libres', 'Déclarés, pas encore regardés', ADM.nbCreneaux],
    ['matchs', 'photo', 'Matchs à saisir ou valider', 'Captures reçues', ADM.nbMatchs],
    ['litiges', 'info', 'Litiges en cours', 'Décision sous 48 h', ADM.nbDossiers],
    ['messages', 'msg', 'Messages non lus', 'Joueurs', ADM.nbMessages],
    ['clans-creations', 'bouclier', 'Créations de clans', 'Dossiers à examiner', ADM.clans?.dossiers],
    ['clans-defis', 'bouclier', 'Défis de clans à trancher', 'Appel d’un camp', ADM.clans?.defis]
  ];
  if (ADM.clans?.directions) af.push(['clans', 'bouclier', 'Demandes de direction des clans', 'Succession ou bannissement · ' + ADM.clans.clans, ADM.clans.directions]);
  if (ADM.nbDem) af.push(['demandes', 'dossier', 'Demandes des membres', '2e compte, compte actif, pseudo, retrait, effacement', ADM.nbDem]);
  if (ADM.nbContest) af.push(['sanctions', 'bouclier', 'Sanctions contestées', 'Décision sur la contestation', ADM.nbContest]);
  if (ADM.sauvegardeEnRetard) af.push(['sauvegarde', 'disquette', 'Sauvegarde de la semaine à faire', ADM.derniereSauvegarde ? 'Dernière le ' + jourTxt(ADM.derniereSauvegarde) : 'Aucune sauvegarde enregistrée', 1]);
  urgencesAdmin(af);
  af.sort((a, b) => (b[4] ? 1 : 0) - (a[4] ? 1 : 0));   // ce qui attend une action d’abord, l’ordre d’urgence ensuite
  const rien = af.every(x => !x[4]);
  let h = '<div class="adm-bord"><div class="adm-bord-g">' + htmlAlertesAdmin();
  const liste = lignes => '<div class="adm-liste">' + lignes.map(x => ligneAdm(!x[0] ? '#admin' : x[0][0] === '#' ? x[0] : '#admin-' + x[0], x[1], x[2], x[3], x[4], true, x[5])).join('') + '</div>';
  h += '<section class="adm-actions"><h2 class="adm-titre-sec">À FAIRE MAINTENANT</h2>'
    + (rien ? '<p class="adm-rien">Rien n’attend ton action pour le moment.</p>' : liste(af.filter(x => x[4]))) + '</section>';
  h += '<section class="cm-carte" id="adm-semaine-c"><header><h2>Cette semaine</h2><a class="cm-lien" href="#admin-calendrier">Calendrier</a></header><div id="adm-semaine">' + htmlSemaineAdmin() + '</div></section>';
  const aJour = af.filter(x => !x[4]);
  if (aJour.length) h += '<section class="adm-a-jour"><h2 class="adm-titre-sec">À JOUR</h2>' + liste(aJour) + '</section>';
  h += '<h2 class="adm-titre-sec adm-tel">RUBRIQUES</h2><div class="adm-rubs">' + ADM_GRP.map(g => { const n = totalGrp(g); return '<a class="adm-rub" href="#admin-r-' + g.k + '">' + icoAdm(g.ico, 26) + '<b>' + esc(g.t) + '</b><small>' + g.tabs.length + ' onglets</small>' + (n ? '<span class="cpt">' + n + '</span>' : '') + '</a>'; }).join('') + '</div>';
  h += '</div><div class="adm-bord-d">';
  const sv = ADM.derniereSauvegarde, nInd = PARAMS.length ? cartesIndispo().length : 0;
  const rap = [
    ['#admin-sauvegarde', 'disquette', 'Sauvegarde de la semaine', sv ? 'Dernière sauvegarde le ' + jourTxt(sv) : 'Aucune sauvegarde enregistrée', ADM.sauvegardeEnRetard ? 'À faire' : ''],
    ['#admin-cartes', 'carte', 'Cartes disponibles', PARAMS.length ? resumeCartes() : '—', nInd ? nInd + ' indisponible' + (nInd > 1 ? 's' : '') : ''],
    ['#admin-classements', 'radar', 'Classement provisoire', 'Tous les 14 jours, coupure le samedi à 16 h', '']
  ];
  if (ADM.vsAlerte) rap.push(['#admin-acces', 'cle', 'Appels à volsever', ADM.vsJour + ' sur les dernières 24 h', 'Limite bientôt atteinte']);
  h += '<section class="cm-carte coins"><header><h2>Rappels</h2></header>'
    + rap.map(([lien, icone, titre, detail, etat]) =>
      '<a class="adm-rap" href="' + lien + '"><span class="adm-rap-ic">' + icoAdm(icone, 20) + '</span>'
      + '<span class="adm-af-t"><b>' + esc(titre) + '</b><span>' + esc(detail) + '</span>'
      + (etat ? '<strong>' + esc(etat) + '</strong>' : '') + '</span>' + ICO_CHEV + '</a>'
    ).join('') + '</section>';
  h += '</div></div>';
  return h;
}
// Alertes contre les robots (migration 0039) : limites de l'heure atteintes, vérifications volsever du jour épuisées.
const TEXTES_ALERTES = {
  inscriptions_limite: ['Limite d’inscriptions de l’heure atteinte', 'Des inscriptions ont été refusées. Si cela se répète, c’est peut-être un robot : regarde les inscriptions à vérifier.', '#admin-inscriptions'],
  volsever_quota: ['Vérifications d’UID du jour épuisées', 'Les inscriptions sont refusées (« réessayez demain ») jusqu’à ce que le quota volsever se libère.', '#admin-acces'],
  cagnotte_limite: ['Limite de déclarations de dons de l’heure atteinte', 'Les déclarations suivantes sont refusées pendant l’heure. Vérifie les dons déclarés.', '#admin-cagnotte']
};
function htmlAlertesAdmin() {
  const l = (ADM.alertes || []).filter(x => TEXTES_ALERTES[x.type]);
  if (!l.length) return '';
  return '<section class="adm-alertes" id="adm-alertes"><h2 class="adm-titre-sec rouge">ALERTES</h2>'
    + l.map(x => {
      const t = TEXTES_ALERTES[x.type];
      return '<a class="adm-alerte" href="' + t[2] + '"><strong>' + esc(t[0])
        + (x.nombre > 1 ? ' <span>(' + x.nombre + ' fois)</span>' : '') + '</strong>'
        + '<small>Dernière alerte le ' + esc(dateLoc(x.dernier_le)) + '</small>'
        + '<span>' + esc(t[1]) + '</span></a>';
    }).join('')
    + '<div class="adm-alertes-fin"><span>Marquer toutes les alertes comme vues</span>'
    + '<button class="btn sm" type="button" data-act="alertes-vues">J’ai vu</button></div></section>';
}
// « Cette semaine » (téléphone et ordinateur) : matchs de Katana et matchs libres des 7 prochains jours, lus par la même fonction que la page Événements.
let ADM_SEM = null, ADM_SEM_T = 0;
function htmlSemaineAdmin() {
  if (!ADM_SEM) return '<p class="cm-corps mute small attente" role="status"><span>Chargement…</span></p>';
  if (ADM_SEM.err) return '<p class="cm-corps mute small">' + esc(ADM_SEM.err) + '</p>';
  const d = ADM_SEM.d, maint = new Date(d.maintenant || Date.now()).getTime(), fin = maint + 7 * 86400000;
  const dans = iso => { const t = new Date(iso).getTime(); return t >= maint - 3 * 3600000 && t <= fin; };
  const it = [];
  (d.jours || []).filter(j => dans(j.debut)).forEach(j => it.push({ t: j.debut, lien: 'calendrier', h: '<b>Match de l’administration · ' + esc(heureLoc(isoLoc(j.debut)).replace(/ h 00$/, ' h')) + '</b><span class="small mute">' + (j.statut === 'annule' ? 'Annulé' : 'Carte ' + esc(j.carte || 'à confirmer') + (j.statut === 'reporte' ? ' · reporté' : '')) + '</span>' + (j.statut === 'prevu' && !j.code ? '<strong' + (sansCodeDuJour(j) ? ' class="urgent"' : '') + '>Code de la salle à saisir</strong>' : '') }));
  (d.libres || []).filter(c => dans(c.debut)).forEach(c => it.push({ t: c.debut, lien: 'creneaux', h: '<b>Match libre · ' + esc(heureLoc(isoLoc(c.debut))) + '</b><span class="small mute">Organisé par ' + esc(c.organisateur ? matTxt(c.organisateur.matricule) + ' ' + c.organisateur.nom_gamer : '—') + ' · carte prévue ' + esc(c.carte_prevue || '—') + '</span>' }));
  if (!it.length) return '<p class="cm-corps mute small">Aucun match dans les 7 prochains jours.</p>';
  return it.sort((a, b) => String(a.t).localeCompare(String(b.t))).map(x => '<a class="adm-sem" href="#admin-' + x.lien + '">' + blocDate(x.t) + '<span class="adm-af-t">' + x.h + '</span>' + ICO_CHEV + '</a>').join('');
}
async function chargerSemaineAdmin() {
  if (!SB || Date.now() - ADM_SEM_T < 60000) return;
  ADM_SEM_T = Date.now();
  const { data, error } = await SB.rpc('prochains_evenements');
  ADM_SEM = error ? { err: 'Calendrier illisible pour le moment.' } : { d: data || {} };
  if (UI.vue === 'admin' && UI.admVue === 'bord') rendrePageAdmin();   // « À faire maintenant » dépend aussi du calendrier
}

function pageRubrique(k) {
  const g = ADM_GRP.find(x => x.k === k) || ADM_GRP[0];
  let h = '<div class="adm-liste">' + g.tabs.map(t => ligneAdm('#admin-' + t, ADM_TAB_INFO[t][0], libTab(t), ADM_TAB_INFO[t][1], t === 'sauvegarde' || t === 'acces' ? 0 : compteurTab(t))).join('') + '</div>';
  h += '<h2 class="adm-titre-sec" id="adm-autres-titre">LES AUTRES RUBRIQUES</h2>'
    + '<nav class="adm-autres" aria-labelledby="adm-autres-titre">' + ADM_GRP.filter(x => x !== g).map(x =>
      '<div class="cm-carte"><a class="adm-autre" href="#admin-r-' + x.k + '">'
      + '<span class="adm-rap-ic">' + icoAdm(x.ico, 20) + '</span><b>' + esc(x.t) + '</b>' + ICO_CHEV + '</a>'
      + '<div class="adm-raccourcis">' + x.tabs.map(t => '<a href="#admin-' + t + '">' + esc(libTab(t)) + '</a>').join('')
      + '</div></div>').join('') + '</nav>';
  return h;
}

// Onglet « Cartes disponibles » (rubrique Système) : le même formulaire que dans Paramètres, ouvert d’office.
TAB.cartes = {
  body: () => {
    if (!PARAMS.length) return note('Paramètres introuvables : la migration 0001 n’a pas encore été exécutée dans Supabase.', 'r');
    if (!PARAMS.some(p => p.cle === 'cartes_indisponibles')) return note('Cartes disponibles : la migration 0030 n’a pas encore été exécutée dans Supabase.', 'a');
    return '<div class="panel">' + ligneCartes(true) + '</div>';
  }
};

/* ----- Téléphones (application Android, session 10) : tables de l'outil « Mon téléphone », Katana seul -----
   Puces (note sur 100 et sources), exigences du jeu par version, réglages conseillés (migration 0065).
   Données reprises de la base DFMM HARDWARE DATABASE V1 ; notes = estimations. L'outil de l'application les lit (session 11). */
const TELA = { puces: [], sources: {}, exigences: [], reglages: [], rech: '', charge: false };
const TEL_TYPES = { android_version: 'Version d’Android', ram_physical: 'Mémoire vive (RAM physique)', storage_free: 'Stockage libre', soc_reference: 'Processeur de référence', min_sdk_apk: 'Android minimal de l’APK (API)', abi: 'Architecture (ABI)', frame_rate_max: 'Images par seconde au plus' };
const TEL_NIVEAUX = { minimum: 'Minimum', recommended: 'Recommandé', technique: 'Technique', information: 'Information' };
const TEL_STATUTS = { retenu: 'Retenu (lu par l’outil)', historique: 'Historique', a_verifier: 'À vérifier', non_retenu: 'Non retenu' };
const TEL_PROFILS = { fluidite: 'Fluidité', equilibre: 'Équilibre', qualite: 'Qualité', economie: 'Économie' };
const TEL_CATS = ['Très limité', 'Jouable', 'Confortable', 'Excellent', 'Données insuffisantes'];
const TEL_UNITES = { GB: 'Go', version: '', api: '', abi: '', fps: 'images/s', puce: '' };
TAB.telephones = {
  shell: () => '<p class="mute small">Tables lues par l’outil « Mon téléphone » de l’application Android (rien sur le site). Les notes des puces sont des <b>estimations</b> calculées à partir des caractéristiques publiques (base DFMM HARDWARE DATABASE V1, méthode DFMM-SCORE-1.0-provisoire), pas des mesures.</p>'
    + '<section class="adm-params"><h3>Exigences du jeu</h3><p class="mute small">À chaque mise à jour du jeu, passer l’ancienne valeur en « Historique » et ajouter la nouvelle avec sa source. Une seule valeur « Retenu » par élément et par niveau.</p><div class="row-btns" style="margin:0 0 10px"><button class="btn sm" type="button" data-act="tel-ex-ajouter">Ajouter une exigence</button></div><div id="tel-ex"><p class="mute attente" role="status"><span>Chargement…</span></p></div></section>'
    + '<section class="adm-params"><h3>Réglages conseillés</h3><p class="mute small">D’après les minimums officiels seulement. Cocher « Confirmé » quand les noms des options sont vérifiés sur une capture du jeu.</p><div id="tel-rg"></div></section>'
    + '<section class="adm-params"><h3>Puces (processeurs)</h3><label class="lab" for="tel-rech">Chercher une puce (nom, code Android, fabricant)</label><input type="search" id="tel-rech" placeholder="Helio G85, mt6768, Snapdragon 680…"><div id="tel-pu"></div></section>',
  apres: () => { $('#tel-rech').addEventListener('input', () => { TELA.rech = v('tel-rech'); afficherPuces(); }); },
  charger: () => chargerTelephones(),
  body: () => ''
};
async function chargerTelephones() {
  const z = $('#tel-ex'); if (!z) return;
  const lire = (t, ordre) => SB.from(t).select('*').order(ordre);
  const r = await Promise.all([lire('tel_puces', 'nom'), lire('tel_sources', 'id'), lire('tel_exigences', 'id'), lire('tel_reglages', 'id')]);
  const err = r.find(x => x.error);
  if (err) { z.innerHTML = note(/tel_/.test(err.error.message) ? 'Tables absentes : la migration 0065 n’a pas encore été exécutée dans Supabase.' : 'Lecture impossible : ' + esc(err.error.message), 'r'); return; }
  TELA.puces = r[0].data || []; TELA.sources = {}; (r[1].data || []).forEach(s => { TELA.sources[s.id] = s; });
  TELA.exigences = r[2].data || []; TELA.reglages = r[3].data || []; TELA.charge = true;
  afficherExigences(); afficherReglagesTel(); afficherPuces();
}
// Source : identifiant du registre (lien et titre), lien direct ou simple texte.
function telSource(s) {
  if (!s) return '<span class="dim">source à indiquer</span>';
  const x = TELA.sources[s];
  if (x) return x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.titre) + '</a>' : esc(x.titre);
  return /^https?:\/\//.test(s) ? '<a href="' + esc(s) + '" target="_blank" rel="noopener">' + esc(s) + '</a>' : esc(s);
}
function telValeur(e) {
  if (e.valeur == null || e.valeur === '') return '—';
  if (e.type === 'soc_reference') { const p = TELA.puces.find(x => x.id === e.valeur); return p ? esc(p.nom) + ' (note ' + (p.note_soc != null ? p.note_soc : '—') + ')' : esc(e.valeur); }
  return esc(e.valeur) + (TEL_UNITES[e.unite] ? ' ' + TEL_UNITES[e.unite] : '');
}
function afficherExigences() {
  const z = $('#tel-ex'); if (!z) return;
  const rang = { retenu: 0, a_verifier: 1, historique: 2, non_retenu: 3 }, nv = Object.keys(TEL_NIVEAUX), ty = Object.keys(TEL_TYPES);
  const l = TELA.exigences.slice().sort((a, b) => rang[a.statut] - rang[b.statut] || nv.indexOf(a.niveau) - nv.indexOf(b.niveau) || ty.indexOf(a.type) - ty.indexOf(b.type));
  z.innerHTML = l.length ? l.map(e => '<div class="card-l"><div class="t"><div><b>' + esc(TEL_TYPES[e.type] || e.type) + ' · ' + esc(TEL_NIVEAUX[e.niveau] || e.niveau) + ' : ' + telValeur(e) + '</b>'
    + '<div class="small dim">' + esc(e.version_jeu) + ' · classe ' + esc(e.classe) + (e.bloquant ? ' · bloquant' : '') + '</div></div>'
    + badge(TEL_STATUTS[e.statut] || e.statut, e.statut === 'retenu' ? 'g' : e.statut === 'a_verifier' ? 'o' : '') + '</div>'
    + '<p class="small">Source : ' + telSource(e.source) + (e.notes ? '<br>' + esc(e.notes) : '') + '</p>'
    + '<div class="row-btns" style="margin:0"><button class="btn sm ghost" type="button" data-act="tel-ex-modifier" data-id="' + e.id + '">Modifier</button></div></div>').join('') : note('Aucune exigence enregistrée.');
}
function afficherReglagesTel() {
  const z = $('#tel-rg'); if (!z) return;
  z.innerHTML = TEL_CATS.map(c => {
    const l = TELA.reglages.filter(r => r.categorie === c); if (!l.length) return '';
    return '<h4 class="adm-titre-sec">' + esc(c.toUpperCase()) + '</h4>' + l.map(r => '<div class="card-l"><div class="t"><div><b>' + esc(TEL_PROFILS[r.profil] || r.profil) + '</b> · qualité ' + esc(r.qualite) + ' · images/s ' + esc(r.frequence)
      + (r.autres ? '<div class="small">' + esc(r.autres) + '</div>' : '') + '<div class="small dim">' + esc(r.justification || '') + ' · confiance ' + esc(r.confiance) + '</div></div>'
      + (r.verifie ? badge('Confirmé', 'g') : badge('À confirmer', 'o')) + '</div>'
      + '<div class="row-btns" style="margin:0"><button class="btn sm ghost" type="button" data-act="tel-rg-modifier" data-id="' + esc(r.id) + '">Modifier</button></div></div>').join('');
  }).join('') || note('Aucun réglage enregistré.');
}
const telNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_-]/g, '');
function afficherPuces() {
  const z = $('#tel-pu'); if (!z) return;
  const q = telNorm(TELA.rech);
  if (!q) { z.innerHTML = '<p class="mute small">' + TELA.puces.length + ' puces enregistrées. Écrivez quelques lettres pour en afficher.</p>'; return; }
  const l = TELA.puces.filter(p => [p.nom, p.id, p.fabricant, p.famille].concat(p.codes || []).some(x => telNorm(x).indexOf(q) >= 0));
  z.innerHTML = (l.length ? '<p class="mute small">' + l.length + ' puce' + (l.length > 1 ? 's' : '') + (l.length > 30 ? ', les 30 premières affichées' : '') + '.</p>' : note('Aucune puce trouvée. Le code d’un téléphone ancien peut manquer : l’ajouter à la bonne puce.'))
    + l.slice(0, 30).map(p => '<div class="card-l"><div class="t"><div><b>' + esc(p.nom) + '</b> <span class="small dim">' + esc(p.fabricant) + (p.annee ? ' · ' + p.annee : '') + '</span>'
      + '<div class="small">' + esc(p.coeurs || '—') + ' · ' + esc(p.gpu || '—') + (p.arm64 ? '' : ' · <b>32 bits</b>') + '</div>'
      + '<div class="small dim">Codes : ' + esc((p.codes || []).join(', ') || '—') + '</div>'
      + '<div class="small dim">Sources : ' + ((p.sources || []).map(telSource).join(' · ') || '—') + (p.remarques ? ' · ' + esc(p.remarques) : '') + '</div></div>'
      + '<div style="text-align:right">' + badge('Note ' + (p.note_soc != null ? p.note_soc : '—') + ' / 100', p.nature_note === 'correction' ? 'o' : '') + '<div class="small dim">' + (p.nature_note === 'correction' ? 'corrigée' : 'estimation') + '</div></div></div>'
      + '<div class="row-btns" style="margin:0"><button class="btn sm ghost" type="button" data-act="tel-pu-modifier" data-id="' + esc(p.id) + '">Modifier</button></div></div>').join('');
}
const telOpts = (o, val) => Object.keys(o).map(k => '<option value="' + esc(k) + '"' + (k === val ? ' selected' : '') + '>' + esc(o[k] || k) + '</option>').join('');
async function telJournal(objet, decision) { await SB.from('journal').insert({ type: 'Téléphones', objet, decision }); }
function modifierExigence(id) {
  const e = id ? TELA.exigences.find(x => x.id === id) : null, val = k => e && e[k] != null ? e[k] : '';
  const h = '<div class="grid-f"><div><label class="lab" for="te-version">Version du jeu</label><input type="text" id="te-version" maxlength="100" value="' + esc(val('version_jeu')) + '" placeholder="Saison… (mois année)"></div>'
    + '<div><label class="lab" for="te-type">Élément</label><select id="te-type">' + telOpts(TEL_TYPES, e ? e.type : 'ram_physical') + '</select></div>'
    + '<div><label class="lab" for="te-niveau">Niveau</label><select id="te-niveau">' + telOpts(TEL_NIVEAUX, e ? e.niveau : 'minimum') + '</select></div>'
    + '<div><label class="lab" for="te-valeur">Valeur (processeur : identifiant de la puce, ex. QC-SD450)</label><input type="text" id="te-valeur" maxlength="100" value="' + esc(val('valeur')) + '"></div>'
    + '<div><label class="lab" for="te-unite">Unité</label><select id="te-unite">' + telOpts({ GB: 'Go', version: 'version', api: 'API', abi: 'ABI', fps: 'images/s', puce: 'puce' }, e ? e.unite : 'GB') + '</select></div>'
    + '<div><label class="lab" for="te-classe">Origine</label><select id="te-classe">' + telOpts({ A: 'A · officielle actuelle', B: 'B · officielle ancienne ou relayée', C: 'C · publication technique', D: 'D · essai réel', E: 'E · témoignage', F: 'F · non confirmée', U: 'U · aucune' }, e ? e.classe : 'A') + '</select></div>'
    + '<div><label class="lab" for="te-statut">État</label><select id="te-statut">' + telOpts(TEL_STATUTS, e ? e.statut : 'retenu') + '</select></div></div>'
    + '<label class="lab" for="te-source">Source (lien, ou identifiant du registre comme DF-FB-2025)</label><input type="text" id="te-source" maxlength="300" value="' + esc(val('source')) + '">'
    + '<label class="lab" for="te-notes">Remarque</label><textarea id="te-notes" rows="2" maxlength="500">' + esc(val('notes')) + '</textarea>'
    + '<label class="coche"><input type="checkbox" id="te-bloquant"' + (e && e.bloquant ? ' checked' : '') + '><span>Bloquant : sans cela, le jeu ne s’installe pas.</span></label><div id="a-err" class="err" role="alert"></div>';
  const boutons = [{ label: 'Annuler', cls: 'ghost' }];
  if (e) boutons.push({ label: 'Supprimer', cls: 'ghost', onClick: async () => {
    if (!confirm('Supprimer cette exigence ? Préférez « Historique » pour garder la trace d’une ancienne valeur.')) return false;
    const { error } = await SB.from('tel_exigences').delete().eq('id', e.id);
    if (error) return erreurA('Impossible : ' + error.message);
    await telJournal(TEL_TYPES[e.type] + ' · ' + TEL_NIVEAUX[e.niveau], 'Exigence supprimée (' + e.version_jeu + ')'); toast('Exigence supprimée.'); chargerTelephones(); return true;
  } });
  boutons.push({ label: 'Enregistrer', onClick: async () => {
    const o = { version_jeu: v('te-version'), type: v('te-type'), niveau: v('te-niveau'), valeur: v('te-valeur') || null, unite: v('te-unite'), classe: v('te-classe'), statut: v('te-statut'), source: v('te-source') || null, notes: v('te-notes') || null, bloquant: coche('te-bloquant') };
    if (!o.version_jeu) return erreurA('Indiquez la version du jeu.');
    if (o.statut === 'retenu' && !o.valeur) return erreurA('Une exigence retenue doit avoir une valeur.');
    if (o.statut === 'retenu' && !o.source) return erreurA('Indiquez la source de la valeur retenue.');
    if (o.type === 'soc_reference' && o.valeur && !TELA.puces.some(p => p.id === o.valeur)) return erreurA('Puce inconnue : utilisez l’identifiant affiché dans « Puces » (ex. QC-SD450).');
    const autre = o.statut === 'retenu' && TELA.exigences.find(x => x.statut === 'retenu' && x.type === o.type && x.niveau === o.niveau && (!e || x.id !== e.id));
    if (autre) {
      if (!confirm('Une valeur est déjà retenue pour cet élément (' + autre.valeur + ', ' + autre.version_jeu + '). Elle passera en « Historique ». Continuer ?')) return false;
      const r0 = await SB.from('tel_exigences').update({ statut: 'historique' }).eq('id', autre.id);
      if (r0.error) return erreurA('Impossible : ' + r0.error.message);
    }
    const { error } = e ? await SB.from('tel_exigences').update(o).eq('id', e.id) : await SB.from('tel_exigences').insert(o);
    if (error) return erreurA('Enregistrement impossible : ' + error.message);
    await telJournal(TEL_TYPES[o.type] + ' · ' + TEL_NIVEAUX[o.niveau], (e ? 'Exigence modifiée : ' : 'Exigence ajoutée : ') + (o.valeur || '—') + ' (' + o.version_jeu + ', ' + o.statut + ')');
    toast('Exigence enregistrée.'); chargerTelephones(); return true;
  } });
  modal(e ? 'Modifier une exigence' : 'Nouvelle exigence du jeu', h, boutons);
}
function modifierReglageTel(id) {
  const r = TELA.reglages.find(x => x.id === id); if (!r) return;
  const champ = (k, lab, max) => '<label class="lab" for="tr-' + k + '">' + lab + '</label><input type="text" id="tr-' + k + '" maxlength="' + max + '" value="' + esc(r[k] || '') + '">';
  const h = '<p class="small dim">' + esc(r.categorie) + ' · ' + esc(TEL_PROFILS[r.profil]) + '</p>' + champ('qualite', 'Qualité graphique', 200) + champ('frequence', 'Images par seconde', 200) + champ('autres', 'Autres réglages', 300) + champ('justification', 'Pourquoi', 300)
    + '<label class="lab" for="tr-confiance">Confiance</label><select id="tr-confiance">' + telOpts({ A: 'A · officielle', B: 'B · sources concordantes', C: 'C · source secondaire', D: 'D · à vérifier', U: 'U · inconnue' }, r.confiance) + '</select>'
    + champ('notes', 'Remarque', 300) + '<label class="coche"><input type="checkbox" id="tr-verifie"' + (r.verifie ? ' checked' : '') + '><span>Confirmé : noms des options vérifiés sur une capture du jeu.</span></label><div id="a-err" class="err" role="alert"></div>';
  modal('Réglage conseillé', h, [{ label: 'Annuler', cls: 'ghost' }, { label: 'Enregistrer', onClick: async () => {
    const o = { qualite: v('tr-qualite'), frequence: v('tr-frequence'), autres: v('tr-autres') || null, justification: v('tr-justification') || null, confiance: v('tr-confiance'), notes: v('tr-notes') || null, verifie: coche('tr-verifie') };
    if (!o.qualite || !o.frequence) return erreurA('La qualité et les images par seconde sont obligatoires.');
    const { error } = await SB.from('tel_reglages').update(o).eq('id', r.id);
    if (error) return erreurA('Enregistrement impossible : ' + error.message);
    await telJournal('Réglage ' + r.categorie + ' · ' + TEL_PROFILS[r.profil], 'Réglage conseillé modifié'); toast('Réglage enregistré.'); chargerTelephones(); return true;
  } }]);
}
function modifierPuce(id) {
  const p = TELA.puces.find(x => x.id === id); if (!p) return;
  const h = '<p class="small dim">' + esc(p.id) + ' · ' + esc(p.coeurs || '') + ' · ' + esc(p.gpu || '') + '</p>'
    + '<label class="lab" for="tp-codes">Codes Android (séparés par des virgules ; ex. MT6769Z)</label><input type="text" id="tp-codes" value="' + esc((p.codes || []).join(', ')) + '">'
    + '<label class="lab" for="tp-note">Note de puissance sur 100 (estimation : ' + (p.note_soc != null ? p.note_soc : '—') + ')</label><input type="number" id="tp-note" min="0" max="100" step="1" value="' + (p.note_soc != null ? p.note_soc : '') + '">'
    + '<label class="lab" for="tp-sources">Sources (identifiants ou liens, séparés par des virgules)</label><input type="text" id="tp-sources" value="' + esc((p.sources || []).join(', ')) + '">'
    + '<label class="lab" for="tp-rem">Remarque</label><textarea id="tp-rem" rows="2" maxlength="500">' + esc(p.remarques || '') + '</textarea>'
    + '<p class="small dim">Changer la note la marque « corrigée » : indiquez alors la source qui la justifie.</p><div id="a-err" class="err" role="alert"></div>';
  modal(p.nom, h, [{ label: 'Annuler', cls: 'ghost' }, { label: 'Enregistrer', onClick: async () => {
    const liste = id2 => v(id2).split(',').map(x => x.trim()).filter(Boolean);
    const n = v('tp-note'), note2 = n === '' ? null : Number(n);
    if (note2 != null && !(Number.isInteger(note2) && note2 >= 0 && note2 <= 100)) return erreurA('La note est un nombre entier de 0 à 100.');
    const o = { codes: liste('tp-codes'), sources: liste('tp-sources'), remarques: v('tp-rem') || null };
    const change = note2 !== p.note_soc;
    if (change) {
      if (JSON.stringify(o.sources) === JSON.stringify(p.sources || [])) return erreurA('Note changée : ajoutez la source qui la justifie.');
      o.note_soc = note2; o.nature_note = 'correction';
    }
    const { error } = await SB.from('tel_puces').update(o).eq('id', p.id);
    if (error) return erreurA('Enregistrement impossible : ' + error.message);
    await telJournal(p.nom, change ? 'Note corrigée : ' + (p.note_soc != null ? p.note_soc : '—') + ' → ' + (note2 != null ? note2 : '—') : 'Puce modifiée (codes, sources ou remarque)');
    toast('Puce enregistrée.'); chargerTelephones(); return true;
  } }]);
}
ACTIONS['tel-ex-ajouter'] = () => modifierExigence(null);
ACTIONS['tel-ex-modifier'] = b => modifierExigence(Number(b.dataset.id));
ACTIONS['tel-rg-modifier'] = b => modifierReglageTel(b.dataset.id);
ACTIONS['tel-pu-modifier'] = b => modifierPuce(b.dataset.id);

// Onglet « Journal » (rubrique Système) : lecture seule de la table journal, la plus récente d’abord.
let JRN = null;
TAB.journal = {
  shell: () => '<p class="mute small">Les actions les plus récentes apparaissent en premier. Rien ne s’efface.</p><div class="grid-f"><div><label class="lab" for="j-type">Type d’action</label><select id="j-type"><option value="">Toutes les actions</option></select></div><div><label class="lab" for="j-rech">Rechercher</label><input type="search" id="j-rech" placeholder="Matricule, match, motif…"></div>'
    + '<div><label class="lab" for="j-per">Période</label><select id="j-per"><option value="">Tout l’historique</option><option value="0">Aujourd’hui</option><option value="6">7 derniers jours</option><option value="29">30 derniers jours</option><option value="dates">Dates au choix</option></select></div>'
    + '<div class="j-dates" id="j-dates" hidden><div><label class="lab" for="j-du">Du</label><input type="date" id="j-du"></div><div><label class="lab" for="j-au">Au</label><input type="date" id="j-au"></div></div></div>'
    + '<button class="btn sm ghost" type="button" id="j-raz" hidden>Réinitialiser</button><section class="cm-carte adm-jrn" id="j-liste" aria-label="Actions du journal"><p class="cm-corps mute attente" role="status"><span>Chargement…</span></p></section>',
  apres: () => {
    const filtrer = () => { UI.jMax = 100; $('#j-dates').hidden = v('j-per') !== 'dates'; afficherJournal(); };
    ['j-type', 'j-per', 'j-du', 'j-au'].forEach(id => $('#' + id).addEventListener('change', filtrer));
    $('#j-rech').addEventListener('input', filtrer);
    $('#j-raz').addEventListener('click', () => { ['j-type', 'j-rech', 'j-per', 'j-du', 'j-au'].forEach(id => { $('#' + id).value = ''; }); filtrer(); $('#j-rech').focus(); });
  },
  charger: () => chargerJournal(),
  body: () => ''
};
/* ----- Statistiques des joueurs (demande de Katana du 07/12/2026) : Administration > Résultats, Katana seul ----- */
// Tous les joueurs des matchs validés, inscrits (par matricule) ou non (par pseudo exact). Calcul dans le navigateur.
// Rien ici ne touche aux classements officiels. « Exceller » = faire partie des meilleurs X % (moins de morts = meilleur).
const ST = { tout: [], calcule: false, le: '', nbMatchs: 0, saison: null, mode: 'moyenne', tri: 'score', dir: -1, qui: 'tous', min: 1, pct: 25, ex: [], rech: '' };
TAB.statistiques = {
  shell: () => '<p class="mute small">Chiffres de <b>tous les joueurs</b> des matchs <b>validés</b> : un membre inscrit est regroupé sous son matricule (tous ses pseudos), un joueur non inscrit sous son pseudo exact (un pseudo changé compte comme un autre joueur). Un joueur inscrit après avoir joué retrouve ses anciens matchs si le pseudo du match est exactement l’un de ses pseudos. Lignes laissées de côté : statistiques retirées par décision, et un même membre avec deux comptes dans un match. Ce tableau n’est pas un classement officiel. Touchez « Calculer », puis le titre d’une colonne pour trier.</p>'
    + '<div class="grid-f"><div><label class="lab" for="st-s">Saison</label><select id="st-s"></select></div>'
    + '<div><label class="lab" for="st-mode">Chiffres</label><select id="st-mode"><option value="moyenne">Moyenne par match</option><option value="total">Total</option></select></div>'
    + '<div><label class="lab" for="st-qui">Joueurs</label><select id="st-qui"><option value="tous">Tous</option><option value="inscrits">Inscrits seulement</option><option value="non">Non inscrits seulement</option></select></div>'
    + '<div><label class="lab" for="st-min">Au moins … match(s) joué(s)</label><input type="number" id="st-min" min="1" step="1" inputmode="numeric"></div>'
    + '<div><label class="lab" for="st-rech">Rechercher un joueur</label><input type="search" id="st-rech" placeholder="Pseudo, alias, matricule…"></div></div>'
    + '<section class="cm-carte" style="margin:12px 0"><div class="cm-corps"><h3 style="margin:0 0 4px">Filtre avancé : excelle à la fois en…</h3><p class="mute small" style="margin:0">Cochez une ou plusieurs statistiques : seuls restent les joueurs qui sont dans les meilleurs X % de <b>chacune</b>. Pour « Morts », le meilleur est celui qui meurt le moins. Les cases en vert montrent les meilleurs X % de chaque colonne.</p>'
    + '<div class="st-ex">' + L.STATS.map(x => '<label class="coche"><input type="checkbox" data-st-ex="' + x.k + '"><span>' + esc(x.k === 'morts' ? 'Moins de morts' : x.label) + '</span></label>').join('') + '</div>'
    + '<div class="row-btns" style="align-items:flex-end"><div style="max-width:200px"><label class="lab" for="st-pct">Meilleurs X % (X =)</label><input type="number" id="st-pct" min="1" max="100" step="1" inputmode="numeric"></div><button class="btn sm ghost" type="button" data-act="st-effacer">Effacer les filtres</button></div></div></section>'
    + '<div class="row-btns"><button class="btn" type="button" data-act="st-calculer">Calculer</button></div>'
    + '<div id="st-liste">' + (ST.calcule ? '' : '<p class="mute">Choisissez la saison, puis touchez « Calculer ».</p>') + '</div>',
  apres: () => {
    $('#st-mode').value = ST.mode; $('#st-qui').value = ST.qui; $('#st-min').value = ST.min; $('#st-pct').value = ST.pct; $('#st-rech').value = ST.rech;
    document.querySelectorAll('[data-st-ex]').forEach(c => { c.checked = ST.ex.indexOf(c.dataset.stEx) >= 0; });
    $('#st-s').addEventListener('change', e => { ST.saison = e.target.value; ST.calcule = false; ST.tout = []; $('#st-liste').innerHTML = '<p class="mute">Saison changée : touchez « Calculer ».</p>'; });
    $('#st-mode').addEventListener('change', e => { ST.mode = e.target.value; afficherStats(); });
    $('#st-qui').addEventListener('change', e => { ST.qui = e.target.value; afficherStats(); });
    $('#st-min').addEventListener('input', e => { ST.min = Math.max(1, parseInt(e.target.value, 10) || 1); afficherStats(); });
    $('#st-pct').addEventListener('input', e => { const v = parseInt(e.target.value, 10); ST.pct = v >= 1 && v <= 100 ? v : 25; afficherStats(); });
    $('#st-rech').addEventListener('input', e => { ST.rech = e.target.value; afficherStats(); });
    document.querySelectorAll('[data-st-ex]').forEach(c => c.addEventListener('change', () => { ST.ex = Array.from(document.querySelectorAll('[data-st-ex]')).filter(x => x.checked).map(x => x.dataset.stEx); afficherStats(); }));
  },
  // À l'ouverture : seulement la liste des saisons ; le calcul se fait au bouton « Calculer » (demande de Katana du 07/12/2026).
  charger: () => listeSaisonsStats().then(() => { if (ST.calcule) afficherStats(); }),
  body: () => ''
};
async function listeSaisonsStats() {
  if (!SB) return;
  try { await chargerSaisons(); } catch (e) { if ($('#st-liste')) $('#st-liste').innerHTML = note('Lecture impossible : ' + esc(e.message), 'r'); return; }
  if (ST.saison !== 'toutes' && !saisonSB(ST.saison) && SA.length) ST.saison = String((saisonActiveSB() || SA[0]).id);
  const sel = $('#st-s'); if (sel) sel.innerHTML = optSaisonsSB(ST.saison) + '<option value="toutes"' + (ST.saison === 'toutes' ? ' selected' : '') + '>Toutes les saisons</option>';
}
async function chargerStats() {
  const z = $('#st-liste'); if (!z || !SB) return;
  z.innerHTML = '<p class="mute">Calcul en cours…</p>';
  try {
    await listeSaisonsStats();
    if (!SA.length) { z.innerHTML = note('Créez d’abord la saison dans l’onglet « Saison ».', 'a'); return; }
    const ids = ST.saison === 'toutes' ? SA.map(x => x.id) : [ST.saison];
    let matchs = [], cx = null;
    for (const id of ids) { cx = await chargerContexte(id); matchs = matchs.concat(cx.matchsList); }
    ST.nbMatchs = matchs.filter(m => m.statut === 'Validé').length;
    ST.tout = L.statsJoueurs(matchs, cx); ST.calcule = true; ST.le = now();
  } catch (e) { if ($('#st-liste')) $('#st-liste').innerHTML = note('Lecture impossible : ' + esc(e.message), 'r'); return; }
  afficherStats();
}
// Joueurs retenus (avant la recherche) et meilleurs X % calculés parmi eux.
function statsVue() {
  const base = ST.tout.filter(j => j.matchs >= ST.min && (ST.qui === 'tous' || (ST.qui === 'inscrits') === j.inscrit));
  const top = L.topStats(base, ST.pct, ST.mode);
  const q = ST.rech.trim().toLowerCase();
  const nomJ = j => j.pseudo || j.nom_gamer || j.mat;
  let l = base.filter(j => ST.ex.every(k => top[k][j.cle]));
  if (q) {
    const trouve = RECH.filtreJoueur(q);
    l = l.filter(j => trouve(j.mat, j.nom_gamer, j.alias, j.pseudo, ...j.pseudos));
  }
  const v = j => ST.tri === 'joueur' ? nomJ(j).toLowerCase() : ST.tri === 'matchs' ? j.matchs : L.valeurStat(j, ST.tri, ST.mode);
  l.sort((a, b) => {
    const x = v(a), y = v(b);
    if (x === null && y === null) return 0; if (x === null) return 1; if (y === null) return -1;
    const c = typeof x === 'string' ? x.localeCompare(y, 'fr') : x - y;
    return c * ST.dir || nomJ(a).localeCompare(nomJ(b), 'fr');
  });
  return { base, top, l, nomJ };
}
function fStat(x) { if (x === null) return '—'; return Math.abs(x) >= 100 || Number.isInteger(x) ? Math.round(x).toLocaleString('fr-FR') : x.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
function afficherStats() {
  const z = $('#st-liste'); if (!z || !ST.calcule) return;
  const nomS = ST.saison === 'toutes' ? 'toutes les saisons' : 'la saison ' + ((saisonSB(ST.saison) || {}).nom || '');
  if (!ST.tout.length) { z.innerHTML = note('Rien à afficher : aucun match <b>validé</b> trouvé pour ' + esc(nomS) + ' (' + ST.nbMatchs + ' match(s) validé(s), aucune ligne de joueur).', 'a'); return; }
  const { base, top, l, nomJ } = statsVue();
  const th = (k, lib, cls) => '<th class="' + (cls || '') + (ST.tri === k ? ' tri' : '') + '"><button type="button" data-act="st-tri" data-k="' + k + '" aria-label="Trier par ' + esc(lib) + '">' + esc(lib) + (ST.tri === k ? (ST.dir < 0 ? ' ▼' : ' ▲') : '') + '</button></th>';
  const resume = 'Calculé à ' + String(ST.le).slice(11, 16).replace(':', ' h ') + ' pour ' + nomS + ' · ' + ST.nbMatchs + ' match(s) validé(s) · ' + ST.tout.length + ' joueur(s) au total (' + ST.tout.filter(j => j.inscrit).length + ' inscrit(s), ' + ST.tout.filter(j => !j.inscrit).length + ' non inscrit(s)) · ' + l.length + ' affiché(s)'
    + (ST.ex.length ? ' · dans les meilleurs ' + ST.pct + ' % en ' + ST.ex.map(k => k === 'morts' ? 'Moins de morts' : (L.STATS.find(x => x.k === k) || {}).court).join(' + ') : '');
  if (!l.length) { z.innerHTML = '<p class="mute small">' + esc(resume) + '</p>' + note(ST.ex.length ? 'Aucun joueur n’est dans les meilleurs ' + ST.pct + ' % de toutes les statistiques cochées. Essayez un X plus grand ou moins de cases.' : 'Aucun joueur ne correspond.'); return; }
  z.innerHTML = '<p class="mute small">' + esc(resume) + '</p><div class="scroll"><table class="st-tab"><thead><tr><th class="r">#</th>' + th('joueur', 'Joueur') + th('matchs', 'Matchs', 'r')
    + L.STATS.map(x => th(x.k, x.court, 'r')).join('') + '</tr></thead><tbody>'
    + l.map((j, i) => '<tr><td class="num dim">' + (i + 1) + '</td><td><div class="st-j">' + esc(nomJ(j)) + (j.hc ? ' <span class="badge o">HC</span>' : '') + '</div><div class="dim small">' + (j.inscrit ? esc(j.mat) + ' · inscrit' + (j.avant ? ' · ' + j.avant + ' match(s) joué(s) avant l’inscription' : '') : 'non inscrit') + '</div>'
      + (j.pseudos.some(p => p !== j.pseudo) ? '<div class="dim small">aussi : ' + esc(j.pseudos.filter(p => p !== j.pseudo).join(', ')) + '</div>' : '') + '</td><td class="num">' + j.matchs + '</td>'
      + L.STATS.map(x => '<td class="num' + (top[x.k][j.cle] ? ' st-top' : '') + '">' + fStat(L.valeurStat(j, x.k, ST.mode)) + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>' + (base.length < 4 ? '<p class="dim small">Peu de joueurs : les meilleurs ' + ST.pct + ' % ne veulent pas dire grand-chose pour le moment.</p>' : '');
}
ACTIONS['st-tri'] = b => { const k = b.dataset.k; if (ST.tri === k) ST.dir = -ST.dir; else { ST.tri = k; ST.dir = k === 'joueur' || k === 'morts' ? 1 : -1; } afficherStats(); };
ACTIONS['st-effacer'] = () => {
  Object.assign(ST, { qui: 'tous', min: 1, pct: 25, ex: [], rech: '' });
  $('#st-qui').value = 'tous'; $('#st-min').value = 1; $('#st-pct').value = 25; $('#st-rech').value = '';
  document.querySelectorAll('[data-st-ex]').forEach(c => { c.checked = false; });
  afficherStats();
};
ACTIONS['st-calculer'] = () => chargerStats();
// Tout l'historique est lu (par pages de 1000, limite de Supabase) : la recherche ne se limite plus aux dernières lignes.
async function chargerJournal() {
  if (!SB) return;
  const lus = new Map(); let error = null;
  for (let de = 0; ; de += 1000) {
    const r = await SB.from('journal').select('id,date,type,objet,decision,motif,auteur').order('date', { ascending: false }).order('id', { ascending: false }).range(de, de + 999);
    if (r.error) { error = r.error; break; }
    r.data.forEach(x => lus.set(x.id, x));
    if (r.data.length < 1000) break;
  }
  if (!$('#j-liste')) return;
  if (error) { $('#j-liste').innerHTML = '<p class="cm-corps">' + note('Journal illisible : ' + esc(error.message), 'r') + '</p>'; return; }
  JRN = [...lus.values()].map(x => ({ ...x, jour: isoLoc(x.date).slice(0, 10), type: texteSysteme(x.type), decision: texteSysteme(x.decision) }));
  const types = JRN.map(x => x.type).filter((x, i, a) => x && a.indexOf(x) === i).sort();
  const sel = $('#j-type'), cur = sel.value;
  sel.innerHTML = '<option value="">Toutes les actions</option>' + types.map(t => '<option' + (t === cur ? ' selected' : '') + '>' + esc(t) + '</option>').join('');
  afficherJournal();
}
function afficherJournal() {
  const z = $('#j-liste'); if (!z || !JRN) return;
  const ty = $('#j-type').value, q = v('j-rech'), trouve = RECH.filtreTexte(q);
  const moi = SESSION && SESSION.user ? SESSION.user.id : '';
  const per = v('j-per'), auj = now().slice(0, 10);
  let du = '', au = '';
  if (per === 'dates') { du = v('j-du'); au = v('j-au'); if (du && au && du > au) [du, au] = [au, du]; }
  else if (per) { const d = new Date(auj + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - Number(per)); du = d.toISOString().slice(0, 10); au = auj; }
  const filtre = !!(ty || q || per); $('#j-raz').hidden = !filtre;
  const l = JRN.filter(x => (!ty || x.type === ty) && (!du || x.jour >= du) && (!au || x.jour <= au) && (!q || trouve([x.type, x.objet, x.decision, x.motif].join(' '))));
  const vus = l.slice(0, UI.jMax);
  z.innerHTML = '<div class="adm-j-total small" role="status">' + l.length + (l.length === 1 ? ' action' : ' actions') + (filtre ? ' sur ' + JRN.length : '') + (vus.length < l.length ? ' · ' + vus.length + ' affichées' : '') + '</div>'
    + (l.length ? vus.map(x => '<article class="adm-jl">'
      + '<div class="adm-j-meta small"><strong>' + esc(x.type) + '</strong><span class="mute">' + esc(jourTxt(x.date)) + '</span></div>'
      + '<div class="adm-j-detail"><b>' + esc(x.decision) + '</b>'
      + (x.objet ? ' <span class="adm-j-objet small">' + esc(x.objet) + '</span>' : '')
      + (x.motif ? '<div class="adm-j-motif small"><b>Motif</b> ' + esc(x.motif) + '</div>' : '') + '</div>'
      + '<span class="adm-j-auteur small mute">' + (!x.auteur ? 'Site (automatique)' : x.auteur === moi ? 'L’administration' : 'Membre') + '</span></article>').join('')
      : '<p class="cm-corps mute">' + (filtre ? 'Aucune action ne correspond. Modifie la recherche, le type d’action ou la période.' : 'Aucune action enregistrée.') + '</p>')
    + (l.length > vus.length ? '<div class="cm-corps"><button class="btn sm ghost" type="button" data-act="jrn-plus">Voir plus</button></div>' : '');
}
ACTIONS['jrn-plus'] = () => { UI.jMax += 100; afficherJournal(); };

/* ---------------- Équipe nationale (migration 0034, décisions de Katana du 12/12/2026) ----------------
   Écran visible par tous (#equipe). Sous-écrans : #equipe-joueurs, #equipe-joueur-<id>, #equipe-match-<id>,
   #equipe-rejoindre, #equipe-demandes (commandants et Katana), #equipe-selection-<id> (proposition d'un commandant),
   #equipe-propositions-<id>, #equipe-composition-<id> (Katana seul), #equipe-ajout[-<demande>], #equipe-saisie-match[-<id>],
   #equipe-commandants. Référence de l'apparence : maquette « Maquette plateforme DFMM » (écran Équipe nationale).
   L'UID n'est lu que par Katana (fonction equipe_admin) : jamais affiché à quelqu'un d'autre. */
const EQ_CATS = ['Medic', 'Driver', 'Destructeur', 'Assaut Kill', 'Commandant', 'Infiltration', 'Polyvalent'];
const EQ_SQ = [{ code: 'Ar', nom: 'rouge', c: '#E53935', t: '#FFFFFF' }, { code: 'Bvi', nom: 'violet', c: '#9B59B6', t: '#FFFFFF' },
  { code: 'Co', nom: 'orange', c: '#F39C12', t: '#1A0E00' }, { code: 'Dv', nom: 'vert', c: '#2E9E4F', t: '#FFFFFF' }, { code: 'Eb', nom: 'bleu', c: '#2D7FF9', t: '#FFFFFF' }];
const EQ_REMP = { code: 'Remp.', nom: 'remplaçant', c: '#AAB5AF', t: '#04110A' };
const EQ = { pub: null, moi: null, cmd: null, adm: null, prom: null, err: '', panne: false, filtre: 'tout', q: '', sel: null, ajout: null, dispos: {} };
const eqSq = code => EQ_SQ.find(q => q.code === code);
const eqLoc = iso => isoLoc(iso);   // instant → « AAAA-MM-JJTHH:MM » à l'heure de Madagascar
const eqHeure = iso => { const l = eqLoc(iso); return l ? l.slice(11, 13) + ' h ' + l.slice(14, 16) : ''; };
const eqQuand = iso => { const l = eqLoc(iso); return l ? fD(l.slice(0, 10)).replace(/^./, c => c.toUpperCase()) + ' · ' + eqHeure(iso) : '—'; };
const eqJoueur = id => ((EQ.pub && EQ.pub.joueurs) || []).find(j => String(j.id) === String(id));
const eqMatch = id => ((EQ.pub && EQ.pub.matchs) || []).find(m => String(m.id) === String(id));
const eqTitre = m => 'DFMM contre ' + m.adversaire;
// Match à venir : prévu et pas commencé depuis plus de 4 heures (il reste affiché pendant qu'il se joue).
const eqAVenir = () => ((EQ.pub && EQ.pub.matchs) || []).filter(m => m.statut === 'prevu' && new Date(m.debut).getTime() + 4 * 3600000 > Date.now());
const eqCommence = m => new Date(m.debut).getTime() <= Date.now();
const eqAdmin = () => !!(EQ.pub && EQ.pub.moi && EQ.pub.moi.admin);
const eqCmd = () => !!(EQ.pub && EQ.pub.moi && EQ.pub.moi.commandant);
async function eqRpc(nom, p) {
  const { data, error } = await SB.rpc(nom, p || {});
  if (error) throw new Error(error.message);
  return data;
}
async function chargerEquipe() {
  if (!SB) { EQ.err = 'Connexion à la base impossible pour le moment.'; return; }
  try {
    EQ.pub = await eqRpc('equipe_publique');
    const moi = (EQ.pub && EQ.pub.moi) || {};
    const [a, b, c] = await Promise.all([
      moi.connecte ? eqRpc('equipe_mes_chiffres').catch(() => null) : null,
      moi.commandant ? eqRpc('equipe_espace_commandants').catch(() => null) : null,
      moi.admin ? eqRpc('equipe_admin').catch(() => null) : null]);
    EQ.moi = a; EQ.cmd = b; EQ.adm = c; EQ.err = ''; EQ.panne = false;
  } catch (e) { EQ.err = panneInternet(e) ? SANS_INTERNET : 'Lecture impossible : ' + e.message; }
}
function eqRecharger() { EQ.pub = null; EQ.prom = null; rendreEquipe(); }
function rendreEquipe() {
  const z = $('#eq-zone'); if (!z) return;
  if (!PRET || (!EQ.pub && !EQ.err)) {
    z.innerHTML = '<p class="mute attente" role="status"><span>Chargement de l’équipe nationale…</span></p>';
    if (PRET && !EQ.prom) EQ.prom = chargerEquipe().then(() => { EQ.prom = null; if (UI.vue === 'equipe') rendreEquipe(); });
    return;
  }
  if (EQ.err) { z.innerHTML = EQ.err === SANS_INTERNET ? note(SANS_INTERNET) : note(esc(EQ.err), 'r'); EQ.err = ''; EQ.panne = true; return; }
  const s = UI.eqSous || '', id = (s.match(/-(d?\d+)$/) || [])[1] || '';
  let h;
  if (s === 'joueurs') h = eqVueJoueurs();
  else if (/^joueur-\d+$/.test(s)) h = eqVueFiche(id);
  else if (/^match-\d+$/.test(s)) h = eqVueMatch(id);
  else if (s === 'rejoindre') h = eqVueRejoindre();
  else if (s === 'demandes') h = eqVueDemandes();
  else if (/^(selection|composition)-\d+$/.test(s)) h = eqVueSelection(id, s.indexOf('composition') === 0);
  else if (/^propositions-\d+$/.test(s)) h = eqVuePropositions(id);
  else if (/^ajout(-d\d+)?$/.test(s)) h = eqVueAjout(id ? id.slice(1) : '');
  else if (/^saisie-match(-\d+)?$/.test(s)) h = eqVueSaisieMatch(id);
  else if (s === 'commandants') h = eqVueCommandants();
  else if (/^resultats-\d+$/.test(s)) h = eqVueResultats(id);
  else if (s === 'fiches') h = eqVueFiches();
  else h = eqVueAccueil();
  const retour = s ? (/^joueur-/.test(s) ? '#equipe-joueurs' : /^(selection|composition|propositions|resultats)-/.test(s) ? '#equipe-match-' + id : '#equipe') : '';
  z.innerHTML = (retour ? '<a class="cm-retour" href="' + retour + '">‹ Retour</a>' : '') + h;
  if (s === 'joueurs') { const q = $('#eq-q'); if (q && EQ.focusQ) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
  if (/^joueur-\d+$/.test(s)) eqChargerDispos(id);
  if (/^ajout-d\d+$/.test(s)) eqPrefillDemande(id.slice(1));
}
const eqNbJ = n => n + ' joueur' + (n > 1 ? 's' : '');
const eqTag = (t, cls) => '<span class="eq-tag' + (cls ? ' ' + cls : '') + '">' + esc(t) + '</span>';
const eqLbl = (t, cls) => '<p class="eq-lbl' + (cls ? ' ' + cls : '') + '">' + esc(t) + '</p>';
function eqCarteMatch(m, grand) {
  const man = (m.manches || []).map(x => '<div class="eq-ligne"><b>' + (x.carte ? esc(x.carte) : '<span class="mute">Manche ' + x.n + ' : carte pas encore décidée</span>') + '</b>'
    + (x.cote ? eqTag(x.cote === 'defense' ? 'DFMM en défense' : 'DFMM en attaque', x.cote === 'defense' ? 'g' : 'r') : '') + '</div>').join('');
  const compo = m.composition_le ? '<b class="vert">Publiée</b>' : '<b class="mute">Pas encore choisie</b>';
  if (!grand) return '<a class="eq-carte eq-tap" href="#equipe-match-' + m.id + '"><span class="eq-ligne"><b>' + esc(eqTitre(m)) + '</b>' + eqTag(m.format) + '</span><span class="mute small">' + esc(eqQuand(m.debut)) + (m.type === 'scrim' ? ' · scrim' : '') + '</span>'
    + '<span class="mute small">' + esc((m.manches || []).map(x => x.carte).filter(Boolean).join(' · ') || 'Cartes pas encore décidées') + '</span></a>';
  return '<div class="eq-carte eq-affiche">' + eqLbl(eqCommence(m) ? 'Rencontre du jour' : m.type === 'scrim' ? 'Prochain scrim' : 'Prochain match', 'r')
    + '<div class="eq-ligne" style="align-items:flex-end"><div><p class="mute" style="margin:0">DFMM contre</p><p class="eq-adv">' + esc(m.adversaire) + '</p></div>' + eqTag(m.format) + '</div>'
    + '<p style="margin:0"><b>' + esc(eqQuand(m.debut)) + '</b> <span class="mute small">(heure de Madagascar)</span></p>'
    + (man ? '<div>' + eqLbl('Cartes en jeu') + '<div class="eq-pile">' + man + '</div></div>' : '')
    + (m.notes ? '<p class="mute small" style="margin:0">' + esc(m.notes) + '</p>' : '')
    + '<p style="margin:0"><span class="eq-lbl" style="display:inline">Composition : </span>' + compo + '</p>'
    + '<a class="btn" href="#equipe-match-' + m.id + '">Détail du match →</a></div>';
}
function eqVueAccueil() {
  const P = EQ.pub, actuels = P.joueurs.filter(j => !j.ancien), av = eqAVenir(), adm = eqAdmin(), cmd = eqCmd();
  const nbDem = EQ.cmd ? EQ.cmd.demandes.filter(d => d.statut === 'en_attente' || d.statut === 'proposee').length : 0;
  let h = '<header class="eq-banniere act-intro" data-ag="equipe"><img src="icons/accueil/equipe-480.webp" srcset="icons/accueil/equipe-480.webp 480w, icons/accueil/equipe-800.webp 800w" sizes="(min-width:760px) min(40vw, 530px), 92vw" alt="" width="480" height="218" loading="lazy">'
    + '<div class="act-texte"><span class="eq-pays">Madagascar</span><h1>Équipe nationale DFMM</h1>'
    + '<p>Nos joueurs représentent Madagascar face aux équipes étrangères. Ils préparent les tournois en jouant des matchs d’entraînement appelés scrims. Découvre les joueurs retenus et les cartes du prochain match. Pour rejoindre la sélection, montre ta spécialité en LEAGUE UV.</p>'
    + '<div class="eq-acces"><a href="#equipe-joueurs" data-act="eq-filtre" data-f="tout">' + eqNbJ(actuels.length) + ' →</a><a href="#equipe-rejoindre">Nous rejoindre →</a></div></div></header>'
    + '<div class="eq-col"><div class="eq-duo">'
    + (av.length ? eqCarteMatch(av[0], true) : '<div class="eq-carte eq-affiche">' + eqLbl('Prochain match', 'r') + '<p>Aucun match prévu pour le moment.</p><p class="mute">Les cartes, l’adversaire et la composition seront affichés ici dès leur annonce.</p></div>')
    + '<section class="eq-carte eq-effectif"><div class="eq-ligne"><h2>Effectif</h2>' + eqTag(eqNbJ(actuels.length), 'g') + '</div>'
    + actuels.slice(0, 4).map(j => '<a class="eq-li" href="#equipe-joueur-' + j.id + '"><b>' + esc(j.pseudo) + '</b><span class="mute small">' + esc(j.categories.join(' · ')) + '</span></a>').join('')
    + '<a class="btn-contour" href="#equipe-joueurs" data-act="eq-filtre" data-f="tout">Voir les fiches →</a>'
    + (actuels.length ? '<div class="eq-rub" role="group" aria-label="Joueurs par rôle">' + EQ_CATS.map(c => {
      const n = actuels.filter(j => j.categories.indexOf(c) >= 0).length;
      return n ? '<button type="button" class="eq-chip" data-act="eq-filtre" data-f="' + esc(c) + '">' + esc(c) + ' <b>' + n + '</b></button>' : '';
    }).join('') + '</div>' : '') + '</section></div>'
    + '<section class="eq-carte eq-recrut"><h2>Rejoindre l’équipe nationale</h2>'
    + '<p>Montre ta spécialité en <b>LEAGUE UV</b>. Tu peux te distinguer par tes soins, les objectifs que tu captures ou tes éliminations.</p>'
    + (PARAM.equipe_min_matchs != null && PARAM.equipe_top_pct != null ? '<div class="eq-seuils"><p><strong>' + esc(String(PARAM.equipe_min_matchs)) + '</strong> matchs validés au minimum cette saison</p>'
      + '<p><strong>Top ' + esc(String(PARAM.equipe_top_pct)) + ' %</strong> dans au moins une statistique en moyenne par match</p></div>' : '')
    + '<a class="btn" href="#equipe-rejoindre">Comment rejoindre →</a></section>'
    + (cmd ? '<a class="btn-contour" href="#equipe-demandes">Demandes pour rejoindre · ' + nbDem + '</a>' : '');
  if (av.length > 1) h += eqLbl('Matchs à venir · les plus proches en haut') + av.slice(1).map(m => eqCarteMatch(m, false)).join('');
  if (cmd && av.length) {
    const m = av[0], np = EQ.cmd ? EQ.cmd.propositions.filter(p => String(p.match_id) === String(m.id)).length : 0;
    h += '<div class="eq-carte vert"><div class="eq-ligne">' + eqLbl('Espace commandants', 'g') + eqTag('Commandants seulement', 'g') + '</div>'
      + '<p class="mute small" style="margin:0">' + esc(eqTitre(m)) + ' · ' + np + ' proposition(s)</p>'
      + (eqCommence(m) ? '<p class="mute small" style="margin:0">Le match a commencé : plus de proposition.</p>' : '<a class="btn" href="#equipe-selection-' + m.id + '">Joueurs à sélectionner</a>')
      + '<a class="btn-contour" href="#equipe-propositions-' + m.id + '">Voir les propositions</a></div>';
  }
  if (adm) {
    const v = EQ.adm && EQ.adm.volsever, reste = v ? Math.max(0, Number(v.max_jour) - Number(v.jour)) : '—';
    h += '<div class="eq-carte rouge"><div class="eq-ligne">' + eqLbl('Gestion de l’équipe', 'r') + eqTag('L’administration seule', 'r') + '</div>'
      + '<p class="mute small" style="margin:0">Un joueur est ajouté par son UID : le site lit son pseudo chez volsever. Pas besoin qu’il soit inscrit sur le site.</p>'
      + '<a class="btn" href="#equipe-ajout">Ajouter un joueur (UID)</a>'
      + '<button class="btn-contour" type="button" data-act="eq-maj-pseudos">Mettre à jour les pseudos</button>'
      + '<a class="btn-contour" href="#equipe-saisie-match">Ajouter un match ou un scrim</a>'
      + '<a class="btn-contour" href="#equipe-commandants">Commandants · ' + (EQ.adm ? EQ.adm.commandants.length : 0) + '</a>'
      + '<a class="btn-contour" href="#equipe-fiches">Fiches des joueurs · ' + (EQ.adm ? EQ.adm.joueurs.length : 0) + '</a>'
      + '<p class="mute small" style="margin:0">Les pseudos des retenus et des remplaçants sont aussi relus tout seuls avant chaque match (réglage « ' + esc(String(PARAM.equipe_pseudos_avant_h == null ? 2 : PARAM.equipe_pseudos_avant_h)) + ' h avant »). volsever : ' + esc(String(v ? v.max_jour : 45)) + ' demandes par jour, reste ' + esc(String(reste)) + ' sur les dernières 24 heures.</p></div>';
  }
  const renc = eqRencontresJouees();
  if (renc.length) h += '<section class="eq-col" aria-labelledby="eq-renc-t"><h2 id="eq-renc-t">Rencontres jouées</h2><p class="mute small" style="margin:0">De la plus récente à la plus ancienne · touche une rencontre pour voir les manches et les joueurs.</p>' + renc.map(eqCarteRencontre).join('') + '</section>';
  const passes = P.matchs.filter(m => av.indexOf(m) < 0 && m.statut === 'prevu' && !m.rencontre).reverse();
  if (passes.length) h += eqLbl('Matchs joués') + passes.map(m => eqCarteMatch(m, false)).join('');
  return h + '</div>';
}
function eqListeFiltree() {
  const trouve = RECH.filtreJoueur(EQ.q), f = EQ.filtre;
  return EQ.pub.joueurs.filter(j => (f === 'anciens' ? j.ancien : !j.ancien) && (f === 'tout' || f === 'anciens' || j.categories.indexOf(f) >= 0) && trouve(j.matricule, j.pseudo, j.nom_gamer));
}
function eqListeHtml() {
  const l = eqListeFiltree(); let der = '';
  if (!l.length) return '<p class="mute">Aucun joueur ne correspond.</p>';
  return '<div class="eq-carte eq-liste">' + l.map(j => {
    const lettre = (j.pseudo.trim()[0] || '#').toUpperCase(), tete = lettre !== der; der = lettre;
    return (tete ? '<p class="eq-lettre">' + esc(lettre) + '</p>' : '') + '<a class="eq-li" href="#equipe-joueur-' + j.id + '"><b>' + esc(j.pseudo) + '</b><span class="mute small">'
      + esc(j.ancien ? 'ancien joueur' : j.categories.join(' · ') || '—') + '</span></a>';
  }).join('') + '</div>';
}
function eqVueJoueurs() {
  const act = EQ.pub.joueurs.filter(j => !j.ancien), anc = EQ.pub.joueurs.filter(j => j.ancien), f = EQ.filtre;
  const chip = (k, lab, n) => '<button type="button" class="eq-chip' + (f === k ? ' on' : '') + '" data-act="eq-filtre" data-f="' + esc(k) + '" data-reste="1">' + esc(lab) + ' · ' + n + '</button>';
  return '<h1 class="eq-h1">Joueurs de l’équipe</h1><p class="mute" id="eq-nb">' + esc(f === 'tout' ? 'Tous les joueurs' : f === 'anciens' ? 'Anciens joueurs' : f) + ' · ' + eqListeFiltree().length + ' joueurs · ordre alphabétique</p>'
    + '<label class="lab" for="eq-q">Chercher un joueur</label><input id="eq-q" type="search" value="' + esc(EQ.q) + '" placeholder="Une lettre ou un pseudo…" autocomplete="off">'
    + '<div class="eq-chips">' + chip('tout', 'Tout', act.length) + EQ_CATS.map(c => chip(c, c, act.filter(j => j.categories.indexOf(c) >= 0).length)).join('') + (anc.length ? chip('anciens', 'Anciens joueurs', anc.length) : '') + '</div>'
    + '<div id="eq-liste">' + eqListeHtml() + '</div>';
}
function eqPlace(m, jid) {
  const c = (m.composition || []).find(x => String(x.joueur_id) === String(jid));
  if (!m.composition_le) return { t: 'Composition pas encore choisie', cls: 'mute' };
  if (!c) return { t: 'Pas dans la composition', cls: 'mute' };
  if (c.role === 'remplacant') return { t: 'Remplaçant', cls: '' };
  const q = eqSq(c.squad); return { t: 'Retenu' + (q ? ' · Squad ' + q.code + ' (' + q.nom + ')' : ''), cls: 'vert', c: q ? q.c : '' };
}
function eqVueFiche(id) {
  const j = eqJoueur(id); if (!j) { const i = eqInvite(id); return i ? eqVueFicheInvite(i) : note('Joueur introuvable.', 'a'); }
  const adm = eqAdmin(), a = adm && EQ.adm ? EQ.adm.joueurs.find(x => String(x.id) === String(id)) : null;
  const av = eqAVenir()[0], joues = EQ.pub.matchs.filter(m => (m.composition || []).some(c => String(c.joueur_id) === String(id)) && eqCommence(m));
  let h = '<div class="eq-fiche-t"><div class="eq-av">' + esc((j.pseudo.trim()[0] || '#').toUpperCase()) + '</div><div><h1 class="eq-h1" style="margin:0">' + esc(j.pseudo) + '</h1>'
    + '<p class="mute small" style="margin:0">' + (j.ancien ? 'Ancien joueur de l’équipe nationale' : 'Équipe nationale · depuis le ' + esc(fDc(j.entree_le))) + '</p>'
    + '<p class="mute small" style="margin:2px 0 0">Pseudo lu chez volsever · ' + (j.inscrit ? 'inscrit sur le site' : 'pas inscrit sur le site') + '</p>'
    + (a ? '<p class="small" style="margin:2px 0 0"><span class="eq-tag r">L’administration seule</span> UID : <b>' + esc(a.uid) + '</b>' + (a.pseudo_lu_le ? ' · pseudo relu le ' + esc(fDT(eqLoc(a.pseudo_lu_le))) : '') + '</p>' : '') + '</div></div>';
  h += '<div>' + eqLbl('Catégories') + '<div class="eq-chips">' + (j.categories.length ? j.categories.map(c => eqTag(c, 'g')).join('') : '<span class="mute small">Aucune catégorie</span>') + '</div></div>';
  if (av && !j.ancien) { const p = eqPlace(av, id); h += '<div class="eq-carte">' + eqLbl(eqTitre(av)) + '<p style="margin:0"><b class="' + p.cls + '"' + (p.c ? ' style="color:' + p.c + '"' : '') + '>' + esc(p.t) + '</b></p></div>'; }
  h += '<div class="eq-carte">' + eqLbl('Disponibilités habituelles');
  if (!j.inscrit) h += '<p style="margin:0"><b class="mute">Pas inscrit sur le site</b></p><p class="mute small" style="margin:0">La grille apparaîtra quand le joueur s’inscrira : son UID reliera sa fiche à son compte.</p>';
  else if (adm) h += '<div id="eq-dispos"><p class="mute small attente" role="status"><span>Chargement…</span></p></div>';
  else h += '<p style="margin:0"><b>Inscrit sur le site</b></p><p class="mute small" style="margin:0">Ses disponibilités sont vues par l’administration pour préparer les matchs.</p>';
  h += '</div><div class="eq-carte">' + eqLbl('Matchs avec l’équipe')
    + (joues.length ? joues.map(m => { const p = eqPlace(m, id); return '<a class="eq-li" href="#equipe-match-' + m.id + '"><b>' + esc(eqTitre(m)) + '</b><span class="mute small">' + esc(fDc(eqLoc(m.debut)) + ' · ' + p.t) + '</span></a>'; }).join('')
      : '<p class="mute small" style="margin:0">Aucun match joué pour le moment.</p>') + '</div>' + eqRencontresDuJoueur(id);
  if (adm) h += '<div class="eq-carte rouge">' + eqLbl('Gestion de la fiche', 'r') + '<button class="btn-contour" type="button" data-act="eq-modifier-joueur" data-id="' + j.id + '">Modifier (catégories, ancien joueur)</button>'
    + '<button class="btn-contour danger-t" type="button" data-act="eq-supprimer-joueur" data-id="' + j.id + '">Supprimer la fiche (à la demande du joueur)</button></div>';
  return h;
}
async function eqChargerDispos(id) {
  const z = $('#eq-dispos'); if (!z || !EQ.adm) return;
  const a = EQ.adm.joueurs.find(x => String(x.id) === String(id));
  if (!a || !a.membre_id) { z.innerHTML = '<p class="mute small">Compte du site introuvable.</p>'; return; }
  const { data } = await SB.from('disponibilites').select('cases, maj_le').eq('membre_id', a.membre_id).maybeSingle();
  if (!$('#eq-dispos')) return;
  if (!data) { z.innerHTML = '<p style="margin:0"><b class="mute">Pas encore remplie</b></p><p class="mute small" style="margin:0">Le joueur est inscrit mais n’a pas rempli « Mes disponibilités ».</p>'; return; }
  const G = {}; (data.cases || []).filter(dispoConnue).forEach(c => { G[c.jour + ' ' + c.creneau] = c.niveau; });
  z.innerHTML = '<div class="dispo-grille" aria-label="Disponibilités du joueur"><span></span>' + DISPO_CRENEAUX.map(c => '<span class="dh">' + c[1].replace('–', '–<br>') + '</span>').join('')
    + DISPO_JOURS.map(jj => '<span class="dj">' + jj[1] + '</span>' + DISPO_CRENEAUX.map(c => { const n = G[jj[0] + ' ' + c[0]] || ''; return '<span class="dp-c' + (n ? ' ' + n[0] : '') + '" aria-label="' + esc(dispoCase(jj[0] + ' ' + c[0]) + ' : ' + (DISPO_NIV[n] || 'vide')) + '">' + (DISPO_SYM[n] || '') + '</span>'; }).join('')).join('')
    + '</div><p class="mute small" style="margin:0">✓ possible, ★ idéal. Rempli par le joueur, mis à jour le ' + esc(fDT(eqLoc(data.maj_le))) + '. Visible par toi seul.</p>';
}
function eqGroupes(liste, nomDe) {
  const g = EQ_SQ.map(q => ({ q, n: liste.filter(x => x.role === 'retenu' && x.squad === q.code) })).filter(x => x.n.length);
  const sans = liste.filter(x => x.role === 'retenu' && !x.squad), remp = liste.filter(x => x.role === 'remplacant');
  return g.map(x => '<div class="eq-grp" style="border-left-color:' + x.q.c + '">' + eqLbl('Squad ' + x.q.code + ' · ' + x.q.nom).replace('class="eq-lbl"', 'class="eq-lbl" style="color:' + x.q.c + '"') + '<p style="margin:2px 0 0">' + x.n.map(nomDe).map(esc).join(', ') + '</p></div>').join('')
    + (sans.length ? '<div class="eq-grp">' + eqLbl(g.length ? 'Retenus sans squad' : 'Retenus') + '<p style="margin:2px 0 0">' + sans.map(nomDe).map(esc).join(', ') + '</p></div>' : '')
    + (remp.length ? '<div class="eq-grp" style="border-left-color:' + EQ_REMP.c + '">' + eqLbl('Remplaçants') + '<p style="margin:2px 0 0">' + remp.map(nomDe).map(esc).join(', ') + '</p></div>' : '');
}
function eqVueMatch(id) {
  const m = eqMatch(id); if (!m) return note('Match introuvable.', 'a');
  const adm = eqAdmin(), cmd = eqCmd(), commence = eqCommence(m), np = EQ.cmd ? EQ.cmd.propositions.filter(p => String(p.match_id) === String(m.id)).length : 0;
  let h = '<div class="eq-tete">' + eqTag(m.type === 'scrim' ? 'Scrim' : 'Match', 'r') + (m.statut === 'annule' ? ' ' + eqTag('Annulé', 'r') : '') + '<h1 class="eq-h1">' + esc(eqTitre(m)) + '</h1><p class="mute">' + esc(eqQuand(m.debut)) + ' (heure de Madagascar)</p></div>'
    + '<div class="eq-carte eq-2col"><div>' + eqLbl('Adversaire') + '<p style="margin:2px 0 0"><b>' + esc(m.adversaire) + '</b></p></div><div>' + eqLbl('Format') + '<p style="margin:2px 0 0"><b>' + esc(m.format) + '</b></p></div></div>';
  // Rencontre jouée : page publique (ou aperçu de Katana avant publication), à la place du programme.
  if (eqRencontre(m)) {
    h += eqBlocRencontre(m);
    if (adm) h += '<a class="btn-contour" href="#equipe-resultats-' + m.id + '">Saisie des manches</a><a class="btn-contour" href="#equipe-saisie-match-' + m.id + '">Modifier le match</a>';
    return h;
  }
  if ((m.manches || []).length) h += eqLbl('Manches') + m.manches.map(x => '<div class="eq-carte eq-manche"><p class="eq-mn">Manche ' + x.n + '</p><div><p style="margin:0"><b>' + esc(x.debut ? eqQuand(x.debut) : 'Date et heure : celles du match') + '</b></p>'
    + '<p class="mute small" style="margin:2px 0 0">Carte : ' + esc(x.carte || 'pas encore décidée') + (x.cote ? ' · ' + (x.cote === 'defense' ? 'DFMM en défense' : 'DFMM en attaque') : '') + '</p>'
    + (x.note ? '<p class="small" style="margin:2px 0 0;color:#FF6B66">' + esc(x.note) + '</p>' : '') + '</div></div>').join('');
  if (m.notes) h += '<p class="mute small">' + esc(m.notes) + '</p>';
  h += '<div class="eq-carte"><div class="eq-ligne">' + eqLbl('Composition finale') + (m.composition_le ? eqTag('Publiée', 'g') : '') + '</div>'
    + (m.composition_le ? eqGroupes(m.composition, x => x.pseudo) + '<p class="mute small" style="margin:0">Choisie par l’administration' + (commence ? '.' : ', modifiable jusqu’au début du match.') + ' Les retenus et les remplaçants inscrits sur le site sont prévenus (notification).</p>'
      : '<p class="mute small" style="margin:0">Pas encore choisie. Elle sera visible ici par tout le monde, avec ses squads.</p>')
    + (adm && !commence && m.statut === 'prevu' ? '<a class="btn" href="#equipe-composition-' + m.id + '">' + (m.composition_le ? 'Modifier la composition finale' : 'Choisir la composition finale') + '</a>' : '') + '</div>';
  if (cmd) h += (!commence && m.statut === 'prevu' ? '<a class="btn" href="#equipe-selection-' + m.id + '">Joueurs à sélectionner</a>' : '') + '<a class="btn-contour" href="#equipe-propositions-' + m.id + '">Propositions des commandants · ' + np + '</a>';
  if (SESSION && (adm || cmd || m.composition_le)) h += '<a class="btn-contour" href="#discussions-m-' + m.id + '">Groupe du match</a><p class="mute small" style="margin:0">Pour les retenus, les remplaçants, les commandants et l’administration ; fermé après le match.</p>';
  if (adm) h += '<a class="btn-contour" href="#equipe-saisie-match-' + m.id + '">Modifier le match</a>';
  if (adm && eqCommence(m)) h += '<a class="btn" href="#equipe-resultats-' + m.id + '">Résultats de la rencontre</a>';
  return h;
}
// Sélection : proposition d'un commandant (finale = false) ou composition finale de Katana (finale = true).
function eqInitSel(m, finale, depuis) {
  const cle = (finale ? 'f' : 'p') + m.id;
  if (EQ.sel && EQ.sel.cle === cle && !depuis) return EQ.sel;
  const ch = {}; let com = '';
  let src = depuis || null;
  if (!src && finale) src = m.composition;
  if (!src && !finale && EQ.cmd) { const p = EQ.cmd.propositions.find(x => String(x.match_id) === String(m.id) && x.moi); if (p) { src = p.joueurs; com = p.commentaire || ''; } }
  (src || []).forEach(x => { if (x.joueur_id && eqJoueur(x.joueur_id) && !eqJoueur(x.joueur_id).ancien) ch[x.joueur_id] = { role: x.role, squad: x.squad || null }; });
  EQ.sel = { cle, ch, com, filtre: 'tout' };
  return EQ.sel;
}
function eqVueSelection(id, finale) {
  const m = eqMatch(id); if (!m) return note('Match introuvable.', 'a');
  if (finale ? !eqAdmin() : !eqCmd()) return note(finale ? 'Réservé à l’administration.' : 'Réservé aux commandants.', 'a');
  if (eqCommence(m) || m.statut !== 'prevu') return note('Le match a commencé ou il est annulé : la sélection est fermée.', 'a');
  const S = eqInitSel(m, finale), act = EQ.pub.joueurs.filter(j => !j.ancien), nb = Object.keys(S.ch).length;
  const nSq = code => Object.values(S.ch).filter(x => x.role === 'retenu' && x.squad === code).length;
  const l = act.filter(j => S.filtre === 'tout' || j.categories.indexOf(S.filtre) >= 0);
  const chip = (k, lab, n) => '<button type="button" class="eq-chip' + (S.filtre === k ? ' on' : '') + '" data-act="eq-sel-filtre" data-f="' + esc(k) + '">' + esc(lab) + ' · ' + n + '</button>';
  const bt = (j, q, on, plein) => '<button type="button" class="eq-sq' + (on ? ' on' : '') + '" data-act="eq-sel-squad" data-id="' + j.id + '" data-sq="' + q.code + '"' + (plein && !on ? ' disabled' : '')
    + ' style="--c:' + q.c + ';--t:' + q.t + '" aria-label="' + esc(q === EQ_REMP ? 'Remplaçant' : 'Squad ' + q.code + ' ' + q.nom) + '" aria-pressed="' + on + '">' + esc(q.code) + '</button>';
  return '<div class="eq-tete">' + eqTag(finale ? 'L’administration seule' : 'Commandants seulement', finale ? 'r' : 'g') + '<h1 class="eq-h1">' + (finale ? 'Composition finale' : 'Joueurs à sélectionner') + '</h1><p class="mute">' + esc(eqTitre(m) + ' · ' + eqQuand(m.debut)) + '</p></div>'
    + '<div class="eq-carte eq-ligne"><b id="eq-nbsel">' + nb + ' joueur' + (nb > 1 ? 's' : '') + ' choisi' + (nb > 1 ? 's' : '') + '</b>' + (finale && EQ.cmd && EQ.cmd.propositions.some(p => String(p.match_id) === String(m.id)) ? '<a class="small" href="#equipe-propositions-' + m.id + '">Voir les propositions</a>' : '') + '</div>'
    + '<div class="eq-chips">' + chip('tout', 'Tout', act.length) + EQ_CATS.map(c => chip(c, c, act.filter(j => j.categories.indexOf(c) >= 0).length)).join('') + '</div>'
    + '<p class="mute small" style="margin:0">Coche les joueurs. Squad (facultatif) : 4 joueurs maximum par squad, de Ar à Eb. Une squad pleine ne peut plus être choisie. « Remp. » = remplaçant (sans maximum).</p>'
    + '<div class="eq-chips">' + EQ_SQ.map(q => '<span class="eq-leg" style="border-color:' + q.c + ';color:' + q.c + '">' + q.code + ' · ' + q.nom + ' ' + nSq(q.code) + '/4</span>').join('') + '<span class="eq-leg" style="border-color:' + EQ_REMP.c + ';color:' + EQ_REMP.c + '">Remp. ' + Object.values(S.ch).filter(x => x.role === 'remplacant').length + '</span></div>'
    + '<div class="eq-carte eq-liste">' + (l.length ? l.map(j => {
      const c = S.ch[j.id];
      return '<div class="eq-sel"><button type="button" class="eq-case' + (c ? ' on' : '') + '" data-act="eq-sel-cocher" data-id="' + j.id + '" aria-label="Choisir ' + esc(j.pseudo) + '" aria-pressed="' + !!c + '">' + (c ? '✓' : '') + '</button>'
        + '<div class="eq-sel-c"><div><b>' + esc(j.pseudo) + '</b><p class="mute" style="margin:0;font-size:12px">' + esc(j.categories.join(' · ') || '—') + '</p></div>'
        + (c ? '<div class="eq-chips">' + EQ_SQ.map(q => bt(j, q, c.role === 'retenu' && c.squad === q.code, nSq(q.code) >= 4)).join('') + bt(j, EQ_REMP, c.role === 'remplacant', false) + '</div>' : '') + '</div></div>';
    }).join('') : '<p class="mute">Aucun joueur dans l’équipe pour le moment.</p>') + '</div>'
    + (finale ? '' : '<label class="lab" for="eq-com">Commentaire (facultatif)</label><input id="eq-com" type="text" maxlength="300" value="' + esc(S.com) + '" placeholder="Pourquoi ces choix…">')
    + '<button class="btn" type="button" data-act="eq-sel-envoyer" data-id="' + m.id + '" data-finale="' + (finale ? 1 : 0) + '">' + (finale ? 'Publier la composition finale' : 'Envoyer ma proposition') + '</button>'
    + (finale ? '<p class="mute small">La composition devient visible par tout le monde. Les retenus et les remplaçants inscrits sur le site sont prévenus ; ensuite, seuls ceux dont la place change sont prévenus.</p>' : '<p class="mute small">Ta proposition est vue par l’administration et les autres commandants. Une nouvelle proposition remplace la tienne.</p>');
}
function eqVuePropositions(id) {
  const m = eqMatch(id); if (!m) return note('Match introuvable.', 'a');
  if (!eqCmd()) return note('Réservé aux commandants.', 'a');
  const l = EQ.cmd ? EQ.cmd.propositions.filter(p => String(p.match_id) === String(id)) : [], adm = eqAdmin();
  const nom = x => { const j = eqJoueur(x.joueur_id); return j ? j.pseudo : 'joueur retiré'; };
  return '<div class="eq-tete">' + eqTag('Commandants seulement', 'g') + '<h1 class="eq-h1">Propositions</h1><p class="mute">' + esc(eqTitre(m)) + ' · chaque commandant propose, l’administration décide.</p></div>'
    + (l.length ? l.map(p => '<div class="eq-carte"><div class="eq-ligne"><b>' + esc(texteSysteme(p.auteur_nom)) + (p.moi ? ' (toi)' : '') + '</b><span class="mute small">' + esc(fDT(eqLoc(p.cree_le))) + '</span></div>'
      + eqGroupes(p.joueurs, nom) + (p.commentaire ? '<p class="mute small" style="margin:0">' + esc(p.commentaire) + '</p>' : '')
      + (adm && !eqCommence(m) ? '<button class="btn-contour" type="button" data-act="eq-partir-prop" data-id="' + p.id + '" data-m="' + m.id + '">Choisir comme composition finale</button>' : '') + '</div>').join('')
      : '<p class="mute">Aucune proposition pour le moment.</p>')
    + '<p class="mute small">Les boutons « Choisir » sont visibles seulement par l’administration. La composition choisie devient visible par tout le monde.</p>';
}
function eqVueRejoindre() {
  const P = EQ.pub, mo = EQ.moi, c = mo && mo.chiffres, minM = c ? c.min_matchs : (PARAM.equipe_min_matchs == null ? 5 : PARAM.equipe_min_matchs), pct = c ? c.top_pct : (PARAM.equipe_top_pct == null ? 25 : PARAM.equipe_top_pct);
  let h = '<div class="eq-tete">' + eqTag('Équipe nationale', 'r') + '<h1 class="eq-h1">Rejoindre l’équipe nationale</h1><p class="mute">Pas de nouvelle sélection officielle. Celui qui veut entrer joue la LEAGUE UV et montre son niveau.</p></div>'
    + '<div class="eq-carte">' + eqLbl('Les 2 conditions')
    + '<div class="eq-cond"><span class="eq-tag g">1</span><p style="margin:0"><b>Au moins ' + esc(String(minM)) + ' matchs validés</b> dans la LEAGUE UV (saison en cours).</p></div>'
    + '<div class="eq-cond"><span class="eq-tag g">2</span><p style="margin:0"><b>Faire partie des meilleurs ' + esc(String(pct)) + ' %</b> dans au moins une statistique (moyenne par match) : éliminations, contribution médicale, ingénieur, objectifs, tactique… Un bon Medic ou un bon Driver compte autant qu’un bon tireur.</p></div></div>'
    + '<div class="eq-carte">' + eqLbl('Ensuite') + '<p style="margin:0"><b>1.</b> Tu fais ta demande (bouton ci-dessous, ou Messenger).</p><p style="margin:0"><b>2.</b> Les commandants regardent ton niveau et te proposent.</p><p style="margin:0"><b>3.</b> L’administration décide et crée ta fiche à partir de ton UID.</p>'
    + '<p class="mute small" style="margin:0">Exception : l’administration peut faire entrer un joueur qui ne joue pas la LEAGUE UV.</p></div>';
  if (!P.moi.connecte) h += '<div class="eq-carte">' + eqLbl('Ta progression') + '<p style="margin:0"><a href="#compte">Connecte-toi</a> pour voir ta progression et faire ta demande.</p></div>';
  else if (!mo || mo.etat === 'non_membre' || mo.etat === 'non_actif') h += '<div class="eq-carte">' + eqLbl('Ta progression') + '<p class="mute" style="margin:0">La demande est réservée aux membres actifs de la LEAGUE UV.</p></div>';
  else if (mo.etat === 'dans_equipe') h += '<div class="eq-carte vert"><p style="margin:0" class="vert"><b>Tu fais partie de l’équipe nationale.</b></p></div>';
  else {
    const b = c.meilleure, d = mo.demande, ouverte = d && (d.statut === 'en_attente' || d.statut === 'proposee'), ok = c.ok_matchs && c.ok_stat;
    h += '<div class="eq-carte">' + eqLbl('Ta progression')
      + '<div class="eq-ligne"><span>Matchs validés</span><b class="' + (c.ok_matchs ? 'vert' : 'rouge-t') + '">' + c.matchs + ' sur ' + c.min_matchs + (c.ok_matchs ? ' ✓' : '') + '</b></div>'
      + '<div class="eq-ligne"><span>' + esc(b ? b.nom : 'Meilleure statistique') + '</span><b class="' + (c.ok_stat ? 'vert' : 'rouge-t') + '">' + (b ? esc(b.rang + (b.rang === 1 ? 'er' : 'e') + ' sur ' + b.n) + (c.ok_stat ? ' · meilleurs ' + c.top_pct + ' % ✓' : '') : 'pas encore de match') + '</b></div>'
      + '<p class="mute small" style="margin:0">Chiffres de la saison en cours, matchs validés seulement. Visible seulement par toi.</p></div>';
    if (mo.etat === 'suspendu') h += note('Démarche impossible pendant une suspension.', 'a');
    else if (ouverte) h += '<div class="eq-carte vert"><p style="margin:0" class="vert"><b>Demande envoyée</b> le ' + esc(fDT(eqLoc(d.cree_le))) + '.</p><p class="mute small" style="margin:4px 0 0">L’administration et les commandants la voient. Tu seras prévenu de la réponse.</p></div>';
    else {
      if (d && d.statut === 'refusee') h += note('Ta dernière demande (' + fDc(eqLoc(d.cree_le)) + ') n’a pas été retenue' + (d.motif ? ' : ' + esc(d.motif) : '') + '. Tu peux redemander.', 'a');
      h += ok ? '<button class="btn" type="button" data-act="eq-demander">Je veux rejoindre</button>'
        : '<button class="btn" type="button" disabled>Je veux rejoindre</button><p class="mute small" style="margin:0">Le bouton s’ouvre quand les 2 conditions sont remplies.</p>';
    }
  }
  h += '<div class="eq-carte">' + eqLbl('Pas de compte sur le site ?') + '<p style="margin:0">Écris à la page DFMM sur Messenger avec ton <b>UID</b> et ton pseudo.</p>'
    + '<a class="btn-contour" href="' + esc(PAGE_DFMM) + '" target="_blank" rel="noopener">Écrire à la page DFMM</a></div>'
    + '<div class="eq-carte">' + eqLbl('L’inscription sur le site est encouragée') + '<p style="margin:0">Elle te permet de jouer la LEAGUE UV, de suivre ta progression et de remplir tes disponibilités pour les matchs de l’équipe.</p>'
    + '<p class="mute small" style="margin:0">Une fiche = un UID, c’est-à-dire un compte du jeu, pas une personne.</p>' + (P.moi.connecte ? '' : '<a class="btn-contour" href="#inscription">S’inscrire</a>') + '</div>';
  return h;
}
const EQ_DEM_ETAT = { en_attente: ['En attente', ''], proposee: ['Proposée à l’administration', 'vert'], acceptee: ['Acceptée', 'vert'], refusee: ['Refusée', 'rouge-t'] };
function eqVueDemandes() {
  if (!eqCmd()) return note('Réservé aux commandants et à l’administration.', 'a');
  const l = (EQ.cmd && EQ.cmd.demandes) || [], adm = eqAdmin();
  const st = c => c && c.stat ? c.nom + ', ' + c.rang + (c.rang === 1 ? 'er' : 'e') + ' sur ' + c.n : 'aucune statistique';
  return '<div class="eq-tete">' + eqTag('Commandants et l’administration', 'g') + '<h1 class="eq-h1">Demandes pour rejoindre</h1><p class="mute">Les commandants proposent, l’administration décide.</p></div>'
    + (l.length ? l.map(d => {
      const e = EQ_DEM_ETAT[d.statut] || [d.statut, ''], ouverte = d.statut === 'en_attente' || d.statut === 'proposee', cd = d.chiffres_demande || {}, ca = d.chiffres;
      return '<div class="eq-carte"><div class="eq-ligne"><b>' + esc(d.nom_gamer) + (d.matricule ? ' · DFMM-' + d.matricule : '') + '</b>' + eqTag('Site') + '</div>'
        + '<p class="mute small" style="margin:0">Demande du ' + esc(fDT(eqLoc(d.cree_le))) + ' : ' + cd.matchs + ' matchs validés · meilleure statistique : ' + esc(st(cd)) + '</p>'
        + (ca ? '<p class="mute small" style="margin:0">Aujourd’hui : ' + ca.matchs + ' matchs validés · ' + esc(st(ca.meilleure ? { stat: 1, nom: ca.meilleure.nom, rang: ca.meilleure.rang, n: ca.meilleure.n } : null)) + '</p>' : '')
        + '<p style="margin:0" class="' + e[1] + '"><b>' + esc(e[0]) + '</b>' + (d.proposee_par ? '<span class="mute small"> · par ' + esc(texteSysteme(d.proposee_par)) + '</span>' : '') + (d.motif ? '<span class="mute small"> · ' + esc(d.motif) + '</span>' : '') + '</p>'
        + (!adm && d.statut === 'en_attente' ? '<button class="btn-contour" type="button" data-act="eq-proposer-dem" data-id="' + d.id + '">Proposer à l’administration</button>' : '')
        + (adm && ouverte ? '<div class="eq-2btn"><a class="btn" href="#equipe-ajout-d' + d.id + '">Accepter (UID)</a><button class="btn-contour" type="button" data-act="eq-refuser-dem" data-id="' + d.id + '">Refuser</button></div>' : '') + '</div>';
    }).join('') : '<p class="mute">Aucune demande pour le moment.</p>')
    + (adm ? '<p class="mute small">Accepter ouvre « Ajouter un joueur » : la fiche est créée à partir de l’UID de son compte (pseudo lu chez volsever). Demandes par Messenger : utilise directement « Ajouter un joueur ».</p>' : '')
    + '<p class="mute small">Les demandes sont supprimées 6 mois après la décision.</p>';
}
// Recherche d'un membre inscrit (Katana seul) : pseudo du jeu, nom sur le site ou matricule.
// Sert à « Ajouter un joueur » (UID et pseudo repris de son compte de jeu) et à « Nommer un commandant ».
const EQ_MB_STATUT = { en_attente: 'inscription en attente', refuse: 'inscription refusée', retire: 'retiré', exclu: 'exclu' };
function eqChargerMembres() {
  if (EQ.mbr || EQ.mbrProm || !SB) return;
  EQ.mbrProm = SB.from('membres').select('id, matricule, nom_gamer, alias, statut, comptes_jeu(uid, pseudo, statut)').not('matricule', 'is', null).order('matricule').then(({ data, error }) => {
    EQ.mbrProm = null; EQ.mbrErr = error ? error.message : '';
    EQ.mbr = (data || []).map(m => {
      const c = (m.comptes_jeu || []).find(x => x.statut === 'actif') || (m.comptes_jeu || []).find(x => x.statut !== 'remplace') || null;
      return { id: m.id, mat: m.matricule, nom: m.alias || m.nom_gamer || '', statut: m.statut, pseudo: c ? c.pseudo : '', uid: c ? c.uid : '' };
    });
    eqMbMaj();
  });
}
function eqMbTrouver(q) {
  const t = sansAccent(q).trim(); if (!t) return [];
  const trouve = RECH.filtreJoueur(t), numero = RECH.matricule(t), debut = RECH.cle(t);
  const l = (EQ.mbr || []).filter(m => trouve(m.mat, m.pseudo, m.nom));
  const rang = m => String(m.mat) === numero ? 0 : [m.pseudo, m.nom].some(n => RECH.cle(n).startsWith(debut)) ? 1 : 2;
  return l.sort((a, b) => rang(a) - rang(b) || a.mat - b.mat);
}
// Repère dans la liste : déjà dans l'équipe (ajout) ou déjà commandant (commandants).
function eqMbDeja(m, mode) {
  if (mode === 'cmd') return ((EQ.adm && EQ.adm.commandants) || []).some(c => String(c.membre_id) === String(m.id)) ? 'déjà commandant' : '';
  const j = ((EQ.adm && EQ.adm.joueurs) || []).find(x => String(x.membre_id) === String(m.id) || (m.uid && x.uid === m.uid));
  return j && !(eqJoueur(j.id) || {}).ancien ? 'déjà dans l’équipe' : '';
}
const eqMbSurligne = (txt, q) => {
  const t = sansAccent(q).trim(), i = t ? sansAccent(txt).indexOf(t) : -1;
  return i < 0 ? esc(txt) : esc(txt.slice(0, i)) + '<mark>' + esc(txt.slice(i, i + t.length)) + '</mark>' + esc(txt.slice(i + t.length));
};
function eqMbResultats(mode) {
  const q = EQ.mbQ || '';
  if (!q.trim()) return '<p class="mute small" style="margin:4px 0 0">Tape une lettre du nom ou du pseudo (exemple : H) ou un matricule (exemple : 12).</p>';
  if (!EQ.mbr) return '<p class="mute small attente" role="status" style="margin:4px 0 0"><span>Chargement des membres…</span></p>';
  if (EQ.mbrErr) return note('Lecture des membres impossible : ' + esc(EQ.mbrErr), 'r');
  const l = eqMbTrouver(q), max = 8;
  if (!l.length) return '<p class="mute small" style="margin:4px 0 0">Aucun membre inscrit ne correspond.' + (mode === 'ajout' ? ' Pas inscrit sur le site ? Utilise son UID plus bas.' : '') + '</p>';
  return '<div class="eq-mb-liste">' + l.slice(0, max).map(m => {
    const deja = eqMbDeja(m, mode), st = m.statut !== 'actif' ? EQ_MB_STATUT[m.statut] || m.statut : '';
    const autre = m.nom && sansAccent(m.nom) !== sansAccent(m.pseudo) ? ' · ' + eqMbSurligne(m.nom, q) : '';
    return '<button type="button" class="eq-mb" data-act="eq-mb-choisir" data-mode="' + mode + '" data-id="' + m.id + '"' + (deja ? ' disabled' : '') + '>'
      + '<span><b>' + (m.pseudo ? eqMbSurligne(m.pseudo, q) : '<span class="mute">sans compte de jeu</span>') + '</b><span class="mute small">' + autre + ' · DFMM-' + esc(m.mat) + '</span></span>'
      + (deja ? eqTag(deja, 'g') : st ? eqTag(st) : '') + '</button>';
  }).join('') + '</div>' + (l.length > max ? '<p class="mute small" style="margin:4px 0 0">' + (l.length - max) + ' autre(s) : tape quelques lettres de plus.</p>' : '');
}
function eqMbMaj() { const z = $('#eq-mb-res'); if (z) z.innerHTML = eqMbResultats(z.dataset.mode); }
function eqMbChamp(mode, lab) {
  eqChargerMembres();
  return '<label class="lab" for="eq-mb-q">' + esc(lab) + '</label><input id="eq-mb-q" type="search" autocomplete="off" value="' + esc(EQ.mbQ || '') + '" placeholder="Pseudo, alias, matricule…">'
    + '<div id="eq-mb-res" data-mode="' + mode + '" aria-live="polite">' + eqMbResultats(mode) + '</div>';
}
function eqVueAjout(dem) {
  if (!eqAdmin()) return note('Réservé à l’administration.', 'a');
  if (!EQ.ajout || EQ.ajout.dem !== dem) { EQ.ajout = { dem, uid: '', pseudo: '', cats: [], err: '', membre: null }; EQ.mbQ = ''; }
  const A = EQ.ajout, v = EQ.adm && EQ.adm.volsever, mb = A.membre;
  return '<div class="eq-tete">' + eqTag('L’administration seule', 'r') + '<h1 class="eq-h1">Ajouter un joueur</h1><p class="mute">Joueur inscrit sur le site : cherche-le par son pseudo ou son matricule et touche son nom. Pas inscrit : tape son UID, le site lit son pseudo chez volsever.' + (dem ? ' Demande pour rejoindre n° ' + esc(dem) + ' : UID de son compte.' : '') + '</p></div>'
    + (mb ? '' : '<div class="eq-carte">' + eqLbl('Inscrit sur le site') + eqMbChamp('ajout', 'Chercher un joueur') + '</div>'
      + '<div class="eq-carte">' + eqLbl('Pas inscrit sur le site')
      + '<label class="lab" for="eq-uid">UID du joueur</label><input id="eq-uid" type="text" inputmode="numeric" autocomplete="off" value="' + esc(A.uid) + '" placeholder="UID (chiffres)">'
      + '<button class="btn" type="button" data-act="eq-lire-uid">Lire le pseudo (volsever)</button></div>')
    + (A.err ? '<p class="err" role="alert">' + esc(A.err) + '</p>' : '')
    + (A.pseudo ? '<div class="eq-carte vert">' + eqLbl(mb ? 'Membre choisi' : 'Pseudo trouvé', 'g') + '<p class="eq-adv" style="font-size:24px">' + esc(A.pseudo) + '</p>'
        + (mb ? '<p class="mute small" style="margin:0">DFMM-' + esc(mb.mat) + ' · pseudo de son compte sur le site (vérifié chez volsever à l’inscription) · <span class="eq-tag r">L’administration seule</span> UID : <b>' + esc(A.uid) + '</b></p>'
          + '<button class="btn-contour sm" type="button" data-act="eq-mb-changer" style="margin-top:8px">Choisir un autre joueur</button>'
          : '<p class="mute small" style="margin:0">Lu chez volsever à l’instant.</p>') + '</div>'
      + eqLbl('Catégories') + '<div class="eq-chips">' + EQ_CATS.map(c => '<button type="button" class="eq-chip' + (A.cats.indexOf(c) >= 0 ? ' on' : '') + '" data-act="eq-ajout-cat" data-c="' + esc(c) + '" aria-pressed="' + (A.cats.indexOf(c) >= 0) + '">' + esc(c) + '</button>').join('') + '</div>'
      + '<button class="btn" type="button" data-act="eq-ajouter">Ajouter à l’équipe</button>' : '')
    + '<p class="mute small">Demandes volsever sur les dernières 24 heures : ' + esc(String(v ? v.jour : '—')) + ' sur ' + esc(String(v ? v.max_jour : 45)) + '. Choisir un membre inscrit n’utilise aucune demande volsever. Un ancien joueur qui revient : cherche-le ou tape son UID, sa fiche est reprise.</p>';
}
async function eqPrefillDemande(dem) {
  if (!EQ.ajout || EQ.ajout.dem !== dem || EQ.ajout.uid) return;
  try { const u = await eqRpc('equipe_uid_demande', { p_demande: Number(dem) }); EQ.ajout.uid = u || ''; if (!u) EQ.ajout.err = 'Aucun compte de jeu trouvé pour ce membre.'; }
  catch (e) { EQ.ajout.err = e.message; }
  if (UI.vue === 'equipe') rendreEquipe();
}
function eqCartesConnues() {
  const l = String(PARAM.cartes_matchs_libres || '').split(',').map(s => s.trim()).filter(Boolean);
  return l.length ? l : L.CARTES.slice();
}
function eqLigneManche(x, i) {
  const cartes = eqCartesConnues(), optC = v => '<option value="">Pas encore décidée</option>' + cartes.concat(v && cartes.indexOf(v) < 0 ? [v] : []).map(c => '<option' + (c === v ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
  const l = x.debut ? eqLoc(x.debut) : '';
  return '<fieldset class="eq-carte eq-man" data-i="' + i + '"><legend class="eq-lbl">Manche ' + (i + 1) + '</legend>'
    + '<label class="lab" for="eq-mc-' + i + '">Carte</label><select id="eq-mc-' + i + '" class="eq-mc">' + optC(x.carte || '') + '</select>'
    + '<label class="lab" for="eq-mo-' + i + '">Côté de DFMM</label><select id="eq-mo-' + i + '" class="eq-mo"><option value="">Pas encore connu</option><option value="defense"' + (x.cote === 'defense' ? ' selected' : '') + '>DFMM en défense</option><option value="attaque"' + (x.cote === 'attaque' ? ' selected' : '') + '>DFMM en attaque</option></select>'
    + '<div class="grid-f"><div><label class="lab" for="eq-md-' + i + '">Date (facultatif)</label><input id="eq-md-' + i + '" class="eq-md" type="date" value="' + esc(l.slice(0, 10)) + '"></div><div><label class="lab" for="eq-mh-' + i + '">Heure (facultatif)</label><input id="eq-mh-' + i + '" class="eq-mh" type="time" value="' + esc(l.slice(11, 16)) + '"></div></div>'
    + '<label class="lab" for="eq-mn-' + i + '">Note (facultatif)</label><input id="eq-mn-' + i + '" class="eq-mn" type="text" maxlength="120" value="' + esc(x.note || '') + '" placeholder="Exemple : 3e carte si 1-1"></fieldset>';
}
function eqVueSaisieMatch(id) {
  if (!eqAdmin()) return note('Réservé à l’administration.', 'a');
  const m = id ? eqMatch(id) : null; if (id && !m) return note('Match introuvable.', 'a');
  const loc = m ? eqLoc(m.debut) : '', man = m && m.manches.length ? m.manches : [{}, {}, {}];
  return '<div class="eq-tete">' + eqTag('L’administration seule', 'r') + '<h1 class="eq-h1">' + (m ? 'Modifier le match' : 'Ajouter un match ou un scrim') + '</h1><p class="mute">Visible par tout le monde dans l’onglet Équipe nationale. Heure de Madagascar.</p></div>'
    + '<div class="eq-carte"><label class="lab" for="eq-type">Type</label><select id="eq-type"><option value="match">Match</option><option value="scrim"' + (m && m.type === 'scrim' ? ' selected' : '') + '>Scrim</option></select>'
    + '<label class="lab" for="eq-adv">Adversaire</label><input id="eq-adv" type="text" maxlength="60" value="' + esc(m ? m.adversaire : '') + '" placeholder="Exemple : 7G">'
    + '<label class="lab" for="eq-fmt">Format</label><input id="eq-fmt" type="text" maxlength="40" value="' + esc(m ? m.format : '') + '" placeholder="Exemple : Best of 3">'
    + '<div class="grid-f"><div><label class="lab" for="eq-date">Date du match</label><input id="eq-date" type="date" value="' + esc(loc.slice(0, 10)) + '"></div><div><label class="lab" for="eq-heure">Heure du début</label><input id="eq-heure" type="time" value="' + esc(loc.slice(11, 16)) + '"></div></div>'
    + '<label class="lab" for="eq-notes">Notes (facultatif)</label><input id="eq-notes" type="text" maxlength="300" value="' + esc(m && m.notes ? m.notes : '') + '" placeholder="Exemple : ordre des manches non fixé">'
    + (m ? '<label class="lab" for="eq-statut">État</label><select id="eq-statut"><option value="prevu">Prévu</option><option value="annule"' + (m.statut === 'annule' ? ' selected' : '') + '>Annulé</option></select>' : '') + '</div>'
    + '<div id="eq-manches">' + man.map(eqLigneManche).join('') + '</div>'
    + '<div class="eq-2btn"><button class="btn-contour" type="button" data-act="eq-manche-plus">Ajouter une manche</button><button class="btn-contour" type="button" data-act="eq-manche-moins">Retirer la dernière</button></div>'
    + '<div id="eq-err" class="err" role="alert"></div><button class="btn" type="button" data-act="eq-enregistrer-match" data-id="' + esc(id || '') + '">Enregistrer</button>'
    + '<p class="mute small">La composition se ferme toute seule à l’heure du début. Une manche sans date ni heure se joue à la date et à l’heure du match.</p>';
}
/* ----- Rencontres jouées (migration 0069, demande de Katana du 21/12/2026) -----
   Katana enregistre chaque manche à partir de la lecture des captures par claude.ai (même consigne que la LEAGUE UV) :
   seules les lignes de Madagascar sont gardées, avec leurs chiffres bruts. Rien ne compte dans la LEAGUE UV.
   Jamais de classement ni de « meilleur » : lignes toujours par ordre alphabétique du pseudo. */
const EQ_COLS = [['score', 'Score'], ['elim', 'Élim.'], ['morts', 'Morts'], ['assist', 'Assist.'], ['med', 'Méd.'], ['ing', 'Ing.'], ['obj', 'Obj.'], ['tac', 'Tac.']];
const EQ_RES = { victoire: 'Victoire', defaite: 'Défaite', nul: 'Égalité', non_jouee: 'Non jouée' };
const eqTriPseudo = (a, b) => String(a.pseudo || '').localeCompare(String(b.pseudo || ''), 'fr', { sensitivity: 'base' });
const eqRencAdm = id => ((EQ.adm && EQ.adm.rencontres) || []).find(r => String(r.match_id) === String(id));
const eqVal = x => x === null || x === undefined || x === '' ? '<span class="mute" title="Illisible">—</span>' : esc(String(x));
function eqTableLignes(lignes) {
  return '<div class="eq-tab-z"><table class="eq-tab"><thead><tr><th scope="col">Joueur</th>' + EQ_COLS.map(c => '<th scope="col">' + c[1] + '</th>').join('') + '</tr></thead><tbody>'
    + lignes.slice().sort(eqTriPseudo).map(l => '<tr><th scope="row">' + esc(l.pseudo) + '</th>' + EQ_COLS.map(c => '<td>' + eqVal(l[c[0]]) + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';
}
function eqResInit(m) {
  if (EQ.res && String(EQ.res.match) === String(m.id)) return EQ.res;
  const r = eqRencAdm(m.id), faits = r ? r.manches.map(x => x.n) : [];
  let n = 1; while (faits.indexOf(n) >= 0 && n < 9) n++;
  const prevue = (m.manches || []).find(x => x.n === n) || {};
  EQ.res = { match: m.id, manche: n, carte: prevue.carte || '', faction: '', resultat: 'victoire', joue_le: '', lignes: null, lu: null };
  return EQ.res;
}
function eqResLireChamps() {
  const R = EQ.res; if (!R) return;
  const g = id => { const el = $('#' + id); return el ? el.value : null; };
  if (g('eq-res-n') != null) R.manche = Number(g('eq-res-n'));
  if (g('eq-res-carte') != null) R.carte = g('eq-res-carte');
  if (g('eq-res-fac') != null) R.faction = g('eq-res-fac');
  if (g('eq-res-res') != null) R.resultat = g('eq-res-res');
  if (g('eq-res-quand') != null) R.joue_le = g('eq-res-quand');
  if (R.lignes) $$('.eq-res-c').forEach(el => {
    const l = R.lignes[Number(el.dataset.i)]; if (!l) return;
    if (el.dataset.k === 'pseudo') l.pseudo = el.value.trim();
    else l[el.dataset.k] = el.value.trim() === '' ? null : el.value.trim();
  });
}
function eqVueResultats(id) {
  if (!eqAdmin()) return note('Réservé à l’administration.', 'a');
  const m = eqMatch(id); if (!m) return note('Match introuvable.', 'a');
  const r = eqRencAdm(id), R = eqResInit(m), cartes = eqCartesConnues();
  let h = '<div class="eq-tete">' + eqTag('L’administration seule', 'r') + '<h1 class="eq-h1">Résultats · ' + esc(eqTitre(m)) + '</h1>'
    + '<p class="mute">Une manche à la fois : la consigne de la LEAGUE UV, les captures lues par claude.ai, puis seulement les lignes de Madagascar. Rien ne compte dans la LEAGUE UV. Les lignes restent par ordre alphabétique : aucun classement.</p></div>';
  if (r) {
    h += '<div class="eq-carte"><div class="eq-ligne">' + eqLbl('Rencontre') + (r.resultat ? eqTag(EQ_RES[r.resultat], r.resultat === 'victoire' ? 'g' : 'r') : '')
      + eqTag(r.publies_le ? 'Publiée' : 'Pas encore publiée', r.publies_le ? 'g' : '') + '</div>'
      + '<p class="mute small" style="margin:0">' + (r.publies_le ? 'Visible par tout le monde.' : 'Visible par toi seul pour le moment. Aperçu et bouton « Publier les résultats » sur la page de la rencontre.') + '</p></div>';
    r.manches.forEach(x => {
      const l = r.lignes.filter(y => y.manche === x.n);
      h += '<div class="eq-carte"><div class="eq-ligne">' + eqLbl('Manche ' + x.n + (x.carte ? ' · ' + x.carte : '')) + eqTag(EQ_RES[x.resultat] || x.resultat, x.resultat === 'victoire' ? 'g' : '') + '</div>'
        + '<p class="mute small" style="margin:0">' + (x.joue_le ? esc(eqQuand(x.joue_le)) + ' · ' : '') + (x.faction ? 'Madagascar en ' + esc(x.faction) + ' · ' : '') + l.length + ' joueur' + (l.length > 1 ? 's' : '') + '</p>'
        + (l.length ? eqTableLignes(l) : '')
        + '<button class="btn-contour" type="button" data-act="eq-res-suppr" data-id="' + m.id + '" data-n="' + x.n + '">Supprimer cette manche</button></div>';
    });
  }
  const optN = Array.from({ length: 9 }, (_, i) => '<option' + (R.manche === i + 1 ? ' selected' : '') + '>' + (i + 1) + '</option>').join('');
  const optC = '<option value="">Carte non lue</option>' + cartes.concat(R.carte && cartes.indexOf(R.carte) < 0 ? [R.carte] : []).map(c => '<option' + (c === R.carte ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
  const opt = (o, v) => Object.keys(o).map(k => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + esc(o[k]) + '</option>').join('');
  h += '<div class="eq-carte rouge">' + eqLbl('Enregistrer une manche', 'r')
    + '<div class="grid-f"><div><label class="lab" for="eq-res-n">Manche n°</label><select id="eq-res-n">' + optN + '</select></div>'
    + '<div><label class="lab" for="eq-res-res">Résultat de Madagascar</label><select id="eq-res-res">' + opt(EQ_RES, R.resultat) + '</select></div></div>'
    + '<label class="lab" for="eq-res-carte">Carte jouée</label><select id="eq-res-carte">' + optC + '</select>'
    + '<label class="lab" for="eq-res-quand">Date et heure affichées par la capture (facultatif)</label><input id="eq-res-quand" type="datetime-local" step="1" value="' + esc(R.joue_le || '') + '">';
  if (R.resultat !== 'non_jouee') {
    h += '<label class="lab" for="eq-res-fac">Faction de Madagascar dans la capture</label><select id="eq-res-fac"><option value="">À choisir</option>' + opt({ GTI: 'GTI', HAAVK: 'HAAVK' }, R.faction) + '</select>'
      + '<p class="mute small" style="margin:0">1. Copie la consigne. 2. Dans claude.ai, colle-la avec les captures de la manche (haut et bas du tableau). 3. Colle ici sa réponse.</p>'
      + '<button class="btn-contour" type="button" data-act="eq-res-consigne">Copier la consigne</button><textarea id="eq-res-consigne" class="sr-only" hidden readonly></textarea>'
      + '<label class="lab" for="eq-res-coller">Réponse de claude.ai</label><textarea id="eq-res-coller" rows="4" placeholder="Colle ici la réponse (elle commence par une accolade {)"></textarea>'
      + '<button class="btn-contour" type="button" data-act="eq-res-lire">Lire la réponse</button>';
    if (R.lignes) {
      h += '<p class="small" style="margin:0"><b>' + R.lignes.length + ' ligne(s) de Madagascar</b> · vérifie chaque valeur avec la capture. Case vide = illisible (jamais zéro).</p>'
        + (R.lu && R.lu.effectif != null && R.lu.effectif !== R.lignes.length ? note('La capture annonce ' + R.lu.effectif + ' joueurs pour cette faction, la réponse en donne ' + R.lignes.length + ' : vérifie qu’aucune ligne ne manque.', 'a') : '')
        + '<div class="eq-tab-z"><table class="eq-tab eq-tab-saisie"><thead><tr><th scope="col">Joueur</th>' + EQ_COLS.map(c => '<th scope="col">' + c[1] + '</th>').join('') + '</tr></thead><tbody>'
        + R.lignes.map((l, i) => '<tr><td><input class="eq-res-c" data-i="' + i + '" data-k="pseudo" value="' + esc(l.pseudo || '') + '" aria-label="Pseudo, ligne ' + (i + 1) + '"></td>'
          + EQ_COLS.map(c => '<td><input class="eq-res-c" inputmode="numeric" data-i="' + i + '" data-k="' + c[0] + '" value="' + esc(l[c[0]] == null ? '' : String(l[c[0]])) + '" aria-label="' + c[1] + ', ligne ' + (i + 1) + '"></td>').join('') + '</tr>').join('')
        + '</tbody></table></div>';
    }
  }
  h += '<div id="eq-err" class="err" role="alert"></div><button class="btn" type="button" data-act="eq-res-enregistrer" data-id="' + m.id + '">Enregistrer la manche</button>'
    + '<p class="mute small" style="margin:0">Une manche déjà enregistrée est remplacée. Chaque joueur est relié à sa fiche (même pseudo) ou à son compte du site ; sinon une fiche est créée, hors de l’équipe : coche ensuite « Fait partie de l’équipe » dans les fiches.</p></div>'
    + '<a class="btn-contour" href="#equipe-fiches">Fiches des joueurs</a>';
  return h;
}
function eqVueFiches() {
  if (!eqAdmin()) return note('Réservé à l’administration.', 'a');
  const l = ((EQ.adm && EQ.adm.joueurs) || []).slice().sort(eqTriPseudo), n = l.filter(j => j.effectif && !j.ancien).length;
  return '<div class="eq-tete">' + eqTag('L’administration seule', 'r') + '<h1 class="eq-h1">Fiches des joueurs</h1>'
    + '<p class="mute">' + l.length + ' fiche' + (l.length > 1 ? 's' : '') + ' · ' + eqNbJ(n) + ' dans l’équipe. Coche « Fait partie de l’équipe » pour tes joueurs. Les autres (remplaçants de dernière minute, invités) gardent leurs chiffres dans les rencontres sans entrer dans l’effectif.</p></div>'
    + '<div class="eq-col">' + l.map(j => '<div class="eq-carte eq-fiche-adm"><div class="eq-ligne"><b>' + esc(j.pseudo) + '</b>'
      + (j.ancien ? eqTag('Ancien joueur') : '') + eqTag(j.membre_id ? 'Inscrit' : j.uid ? 'UID connu' : 'Sans compte', j.membre_id ? 'g' : '') + '</div>'
      + '<p class="mute small" style="margin:0">' + (j.nb_manches ? j.nb_manches + ' manche' + (j.nb_manches > 1 ? 's' : '') + ' jouée' + (j.nb_manches > 1 ? 's' : '') : 'Aucune manche enregistrée')
      + (j.uid ? '' : ' · relié tout seul à son compte quand il s’inscrit avec ce pseudo') + '</p>'
      + '<button type="button" class="eq-bascule' + (j.effectif ? ' on' : '') + '" data-act="eq-effectif" data-id="' + j.id + '" aria-pressed="' + !!j.effectif + '"><span aria-hidden="true">' + (j.effectif ? '✓' : '') + '</span>Fait partie de l’équipe</button></div>').join('')
    + '</div>';
}
/* ----- Partie publique des rencontres (migration 0070, session 2, décisions de Katana du 21/12/2026) -----
   Les chiffres de chaque joueur sont publics, score compris ; jamais « qui est le meilleur » : ni MVP, ni classement,
   ni tri par valeur, ni médaille, ni ratio. Lignes toujours par ordre alphabétique. Résultat : « Victoire », sans le nombre
   de manches gagnées. Affiche de chaque manche dessinée ici, sans aucun chiffre de joueur, rangée dans l'espace « affiches ». */
const EQ_NOMS = { score: 'Score', elim: 'Éliminations', morts: 'Morts', assist: 'Assistances', med: 'Contribution médicale', ing: 'Contribution ingénieur', obj: 'Objectifs', tac: 'Tactique' };
const eqInvite = id => ((EQ.pub && EQ.pub.invites) || []).find(j => String(j.id) === String(id));
const eqManchesJouees = r => ((r && r.manches) || []).filter(x => x.resultat !== 'non_jouee');
// Rencontres publiées, de la plus récente à la plus ancienne.
const eqRencontresJouees = () => ((EQ.pub && EQ.pub.matchs) || []).filter(m => m.rencontre && m.statut !== 'annule').sort((a, b) => String(b.debut).localeCompare(String(a.debut)));
// Publiée (tout le monde) ou, pour Katana seul, aperçu avant publication.
function eqRencontre(m) {
  const a = eqAdmin() ? eqRencAdm(m.id) : null;   // Katana : sa version, avec les manches gardées hors du public
  if (a) return { r: a, apercu: !a.publies_le };
  return m.rencontre ? { r: m.rencontre, apercu: false } : null;
}
// Migration 0081 : manche cochée « Publier cette manche » (vrai par défaut ; le public ne reçoit que celles-là).
const eqPubliee = x => x.publiee !== false;
// Lignes visibles du public : celles des manches publiées.
const eqLignesPub = r => { const ok = ((r && r.manches) || []).filter(eqPubliee).map(x => x.n); return ((r && r.lignes) || []).filter(l => ok.indexOf(l.manche) >= 0); };
// Total des manches (toutes, publiées ou non) : « 2 manches gagnées sur 3 ».
function eqBilanTxt(r) {
  const b = r && r.bilan; if (!b || !b.jouees) return '';
  const pl = (n, un, des) => n + ' ' + (n > 1 ? des : un);
  return pl(b.victoires, 'manche gagnée', 'manches gagnées') + ' sur ' + b.jouees + (b.nuls ? ' · ' + pl(b.nuls, 'égalité', 'égalités') : '')
    + (b.cachees ? ' · ' + pl(b.cachees, 'manche non publiée', 'manches non publiées') : '');
}
// Ont joué : une entrée par fiche (invités compris), avec les manches jouées, par ordre alphabétique.
function eqJoueursDe(r) {
  const vus = {};
  ((r && r.lignes) || []).forEach(l => { const k = l.joueur_id ? 'j' + l.joueur_id : 'p' + l.pseudo; (vus[k] = vus[k] || { joueur_id: l.joueur_id, pseudo: l.pseudo, manches: [] }).manches.push(l.manche); });
  return Object.values(vus).sort(eqTriPseudo);
}
const eqManchesTxt = l => (l.length > 1 ? 'Manches ' + l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1] : 'Manche ' + l[0]);
const eqFicheExiste = id => id && (eqJoueur(id) || eqInvite(id));
function eqTablePublique(m, n, lignes) {
  return '<div class="eq-tab-z"><table class="eq-tab eq-tab-pub"><thead><tr><th scope="col">Joueur</th>' + EQ_COLS.map(c => '<th scope="col"><abbr title="' + esc(EQ_NOMS[c[0]]) + '">' + c[1] + '</abbr></th>').join('') + '</tr></thead><tbody>'
    + lignes.slice().sort(eqTriPseudo).map(l => '<tr><th scope="row"><button type="button" class="eq-nom" data-act="eq-ligne" data-id="' + m.id + '" data-n="' + n + '" data-p="' + esc(l.pseudo) + '">' + esc(l.pseudo) + '</button></th>'
      + EQ_COLS.map(c => '<td>' + eqVal(l[c[0]]) + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';
}
function eqBlocRencontre(m) {
  const R = eqRencontre(m); if (!R) return '';
  const r = R.r, adm = eqAdmin(), res = r.resultat;
  let h = R.apercu ? '<div class="eq-carte rouge">' + eqLbl('Aperçu · pas encore publié', 'r') + '<p class="mute small" style="margin:0">Visible par toi seul. Vérifie chaque manche, puis « Publier les résultats » : les affiches sont dessinées à ce moment-là.</p></div>' : '';
  const bil = eqBilanTxt(r);
  if (res) h += '<div class="eq-verdict' + (res === 'victoire' ? ' v' : '') + '"><span class="eq-lbl">Madagascar contre ' + esc(m.adversaire) + '</span><b>' + esc(EQ_RES[res]) + '</b>' + (bil ? '<span class="mute small">' + esc(bil) + '</span>' : '') + '</div>';
  eqManchesJouees(r).forEach(x => {
    const l = r.lignes.filter(y => y.manche === x.n), pub = eqPubliee(x);
    h += '<section class="eq-carte eq-manche-r' + (pub ? '' : ' cachee') + '">'
      + (adm ? '<div class="eq-ligne"><button type="button" class="eq-bascule' + (pub ? ' on' : '') + '" data-act="eq-manche-pub" data-id="' + m.id + '" data-n="' + x.n + '" aria-pressed="' + pub + '"><span aria-hidden="true">' + (pub ? '✓' : '') + '</span>Publier cette manche</button>'
        + (pub ? '' : eqTag('Non publiée', 'r')) + '</div>' + (pub ? '' : '<p class="mute small" style="margin:0">Visible par toi seul : ni ses chiffres, ni ses joueurs, ni son affiche ne sont montrés. Elle compte quand même dans le résultat.</p>') : '')
      + (x.affiche ? '<img class="eq-affiche-img" src="' + esc(agAffiche(x.affiche)) + '" alt="Affiche de la manche ' + x.n + ' : Madagascar contre ' + esc(m.adversaire) + (x.carte ? ', ' + esc(x.carte) : '') + '" width="1200" height="630" loading="lazy">' : '')
      + '<div class="eq-ligne"><h2>Manche ' + x.n + (x.carte ? ' · ' + esc(x.carte) : '') + '</h2>' + eqTag(EQ_RES[x.resultat] || x.resultat, x.resultat === 'victoire' ? 'g' : '') + '</div>'
      + (x.joue_le ? '<p class="mute small" style="margin:0">' + esc(eqQuand(x.joue_le)) + ' (heure de Madagascar)</p>' : '')
      + (l.length ? '<p class="mute small" style="margin:0">Joueurs de Madagascar · ordre alphabétique · touche un joueur pour voir sa ligne</p>' + eqTablePublique(m, x.n, l) : '')
      + '</section>';
  });
  const eff = ((EQ.pub && EQ.pub.joueurs) || []).filter(j => !j.ancien), joues = eqJoueursDe({ lignes: eqLignesPub(r) });
  h += '<div class="eq-carte">' + eqLbl('Effectif · ' + eqNbJ(eff.length)) + '<p style="margin:0">' + (eff.length ? eff.map(j => '<a href="#equipe-joueur-' + j.id + '">' + esc(j.pseudo) + '</a>').join(', ') : '<span class="mute">Aucun joueur.</span>') + '</p>'
    + '<p class="mute small" style="margin:0">Les joueurs qui font partie de l’équipe aujourd’hui.</p></div>'
    + '<div class="eq-carte">' + eqLbl('Sélection prévue') + (m.composition_le && (m.composition || []).length ? eqGroupes(m.composition, x => x.pseudo) : '<p class="mute small" style="margin:0">Pas de composition publiée avant la rencontre.</p>') + '</div>'
    + '<div class="eq-carte">' + eqLbl('Ont joué · ' + eqNbJ(joues.length)) + joues.map(j => {
      const inv = !(j.joueur_id && eqJoueur(j.joueur_id)), lien = eqFicheExiste(j.joueur_id);
      return '<' + (lien ? 'a href="#equipe-joueur-' + j.joueur_id + '"' : 'div') + ' class="eq-li"><b>' + esc(j.pseudo) + '</b><span class="mute small">' + (inv ? 'Invité · ' : '') + eqManchesTxt(j.manches) + '</span></' + (lien ? 'a' : 'div') + '>';
    }).join('') + '<p class="mute small" style="margin:0">Invités compris (remplaçants de dernière minute, joueurs hors de l’équipe). Rien ne compte dans la LEAGUE UV.</p></div>';
  if (adm) h += '<div class="eq-carte rouge">' + eqLbl('Publication · l’administration seule', 'r')
    + (R.apercu ? '<button class="btn" type="button" data-act="eq-publier" data-id="' + m.id + '" data-oui="1">Publier les résultats</button>'
      : '<button class="btn-contour" type="button" data-act="eq-publier" data-id="' + m.id + '" data-oui="0">Retirer du public</button>')
    + '<button class="btn-contour" type="button" data-act="eq-affiches" data-id="' + m.id + '">' + (eqManchesJouees(r).some(x => x.affiche) ? 'Refaire les affiches' : 'Dessiner les affiches') + '</button></div>';
  return h;
}
function eqCarteRencontre(m) {
  const r = m.rencontre, j = eqManchesJouees(r), aff = j.find(x => x.affiche);
  return '<a class="eq-carte eq-tap eq-renc" href="#equipe-match-' + m.id + '">' + (aff ? '<img src="' + esc(agAffiche(aff.affiche)) + '" alt="" width="1200" height="630" loading="lazy">' : '')
    + '<span class="eq-ligne"><b>' + esc(eqTitre(m)) + '</b>' + (r.resultat ? eqTag(EQ_RES[r.resultat], r.resultat === 'victoire' ? 'g' : '') : '') + '</span>'
    + '<span class="mute small">' + esc(fDc(eqLoc(m.debut))) + (m.type === 'scrim' ? ' · scrim' : '') + '</span>'
    + '<span class="mute small">' + esc(j.map(x => x.carte).filter(Boolean).join(' · ')) + '</span></a>';
}
function eqRencontresDuJoueur(id) {
  const l = eqRencontresJouees().filter(m => m.rencontre.lignes.some(x => String(x.joueur_id) === String(id)));
  return '<div class="eq-carte">' + eqLbl('Rencontres jouées')
    + (l.length ? l.map(m => {
      const n = [...new Set(m.rencontre.lignes.filter(x => String(x.joueur_id) === String(id)).map(x => x.manche))];
      const c = eqManchesJouees(m.rencontre).filter(x => n.indexOf(x.n) >= 0).map(x => x.carte).filter(Boolean);
      return '<a class="eq-li" href="#equipe-match-' + m.id + '"><b>' + esc(eqTitre(m)) + '</b><span class="mute small">' + esc(fDc(eqLoc(m.debut)) + (m.rencontre.resultat ? ' · ' + EQ_RES[m.rencontre.resultat] : '') + ' · ' + (c.length ? c.join(', ') : eqManchesTxt(n))) + '</span></a>';
    }).join('') : '<p class="mute small" style="margin:0">Aucune rencontre publiée pour le moment.</p>') + '</div>';
}
// Fiche d'un joueur qui a joué sans faire partie de l'équipe : pseudo de la capture et rencontres publiées, rien d'autre.
function eqVueFicheInvite(j) {
  return '<div class="eq-fiche-t"><div class="eq-av">' + esc((j.pseudo.trim()[0] || '#').toUpperCase()) + '</div><div><h1 class="eq-h1" style="margin:0">' + esc(j.pseudo) + '</h1>'
    + '<p class="mute small" style="margin:0">A joué avec l’équipe nationale sans en faire partie</p>'
    + '<p class="mute small" style="margin:2px 0 0">Pseudo tel qu’il apparaît dans la capture · ' + (j.inscrit ? 'inscrit sur le site' : 'pas inscrit sur le site') + '</p></div></div>'
    + eqRencontresDuJoueur(j.id);
}
// Affiche d'une manche, 1200 × 630 : maki, « Madagascar contre … », carte, date, résultat. Aucun chiffre de joueur.
async function eqDessinerAffiche(m, x) {
  const W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), police = '"DM Sans", system-ui, sans-serif', rouge = '#E53935';
  try { await Promise.all([document.fonts.load('italic 800 60px "DM Sans"'), document.fonts.load('700 30px "DM Sans"')]); } catch (_) { /* police du système */ }
  c.fillStyle = '#080A0A'; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(250, 315, 40, 250, 315, 520); g.addColorStop(0, rouge + '40'); g.addColorStop(1, '#080A0A00');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = rouge; c.fillRect(0, 0, 14, H);
  const logo = new Image(); logo.src = 'icons/logo-complet.webp';
  await logo.decode();
  const lh = 420, lw = Math.round(lh * logo.naturalWidth / logo.naturalHeight); c.drawImage(logo, 250 - lw / 2, 105, lw, lh);
  const X = 500, L = 650, l = eqLoc(x.joue_le || m.debut) || '';
  let y = 110;
  c.fillStyle = rouge; c.font = '700 28px ' + police; c.fillText(('Équipe nationale · ' + (m.type === 'scrim' ? 'scrim' : 'match')).toUpperCase(), X, y);
  y += 92; c.fillStyle = '#FFFFFF'; c.font = 'italic 800 84px ' + police; c.fillText('MADAGASCAR', X, y);
  let t = 56; for (; t > 34; t -= 4) { c.font = '700 ' + t + 'px ' + police; if (c.measureText('contre ' + m.adversaire).width <= L) break; }
  y += t + 14; c.fillText(agLignes(c, 'contre ' + m.adversaire, L, 1)[0], X, y);
  c.font = '500 34px ' + police; c.fillStyle = '#AAB5AF';
  if (x.carte) { y += 58; c.fillText(agLignes(c, 'Carte : ' + x.carte, L, 1)[0], X, y); }
  if (l) { y += 48; c.fillText(fD(l.slice(0, 10)).replace(/^./, s => s.toUpperCase()), X, y); }
  const mot = (EQ_RES[x.resultat] || '').toUpperCase();
  if (mot) {
    c.font = 'italic 800 64px ' + police; const lm = c.measureText(mot).width;
    y += 40; c.fillStyle = x.resultat === 'victoire' ? rouge : '#2A2F2E'; c.fillRect(X - 6, y, lm + 52, 88);
    c.fillStyle = '#FFFFFF'; c.fillText(mot, X + 20, y + 66);
  }
  c.fillStyle = rouge; c.font = 'italic 800 30px ' + police; c.fillText('DFMM COMMUNITY', X, H - 40);
  const apres = X + c.measureText('DFMM COMMUNITY').width + 18;
  c.fillStyle = '#8C9692'; c.font = '500 22px ' + police; c.fillText('Delta Force Mobile Madagascar', apres, H - 42);
  return new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('image')), 'image/jpeg', 0.88));
}
// Envoie l'affiche, la note dans la manche, puis supprime l'ancienne. Renvoie vrai si tout a marché.
async function eqMajAffiche(m, x) {
  try {
    const img = await eqDessinerAffiche(m, x), nom = 'equipe-m' + m.id + '-' + x.n + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6) + '.jpg';
    const up = await SB.storage.from('affiches').upload(nom, img, { contentType: 'image/jpeg', cacheControl: '604800' });
    if (up.error) return false;
    const { data, error } = await SB.rpc('equipe_affiche_manche', { p_match: m.id, p_manche: x.n, p_nom: nom });
    if (error) { SB.storage.from('affiches').remove([nom]); return false; }
    if (data && data !== nom) SB.storage.from('affiches').remove([data]);
    return true;
  } catch (_) { return false; }
}
async function eqAffiches(m, toutes) {
  const R = eqRencontre(m), l = R ? eqManchesJouees(R.r).filter(x => eqPubliee(x) && (toutes || !x.affiche)) : [];
  let rates = 0; for (const x of l) if (!(await eqMajAffiche(m, x))) rates++;
  return rates;
}
ACTIONS['eq-publier'] = b => {
  const m = eqMatch(b.dataset.id); if (!m) return;
  const oui = b.dataset.oui === '1';
  modal(oui ? 'Publier les résultats' : 'Retirer du public', oui
    ? '<p>Tout le monde verra : le résultat, le total des manches gagnées et, pour chaque manche cochée « Publier cette manche », la carte, l’affiche et la ligne de chaque joueur de Madagascar (pseudo et chiffres), invités compris. Aucun classement entre les joueurs.</p><p class="mute small">Les affiches manquantes sont dessinées maintenant. La carte « Dernière victoire » apparaît sur l’accueil (durée : Paramètres > Équipe nationale).</p>'
    : '<p>La rencontre redevient visible par toi seul. Les manches, les chiffres et les affiches sont gardés.</p>',
  [{ label: 'Annuler', cls: 'ghost' }, { label: oui ? 'Publier' : 'Retirer', cls: oui ? '' : 'danger', onClick: async () => {
    const rates = oui ? await eqAffiches(m, false) : 0;
    const ok = await eqAgir(() => eqRpc('equipe_publier_resultats', { p_match: m.id, p_publier: oui }), oui ? 'Résultats publiés.' : 'Résultats retirés du public.');
    if (rates) toast(rates + ' affiche(s) impossible(s) à dessiner : bouton « Dessiner les affiches » sur la page de la rencontre.', true);
    if (ok) { VICT.t = 0; eqRecharger(); } return ok;
  } }]);
};
ACTIONS['eq-affiches'] = async b => {
  const m = eqMatch(b.dataset.id); if (!m) return;
  b.disabled = true; const rates = await eqAffiches(m, true); b.disabled = false;
  if (rates) toast(rates + ' affiche(s) impossible(s) à dessiner pour le moment. Réessaie dans quelques minutes.', true); else toast('Affiches prêtes.');
  VICT.t = 0; eqRecharger();
};
ACTIONS['eq-ligne'] = b => {
  const m = eqMatch(b.dataset.id), R = m && eqRencontre(m); if (!R) return;
  const n = Number(b.dataset.n), l = R.r.lignes.find(x => x.manche === n && x.pseudo === b.dataset.p); if (!l) return;
  const x = R.r.manches.find(y => y.n === n) || {}, lien = eqFicheExiste(l.joueur_id);
  modal(l.pseudo, '<p class="mute small" style="margin:0 0 8px">' + esc(eqTitre(m)) + ' · manche ' + n + (x.carte ? ' · ' + esc(x.carte) : '') + '</p>'
    + '<dl class="eq-detail">' + EQ_COLS.map(c => '<div><dt>' + esc(EQ_NOMS[c[0]]) + '</dt><dd>' + (l[c[0]] == null ? '<span class="mute">illisible</span>' : esc(String(l[c[0]]))) + '</dd></div>').join('') + '</dl>'
    + '<p class="mute small">Chiffres de la capture de fin de manche. Rien ne compte dans la LEAGUE UV.</p>'
    + (lien ? '<p style="margin:0"><a href="#equipe-joueur-' + l.joueur_id + '" data-act="fermer-modal-lien">Voir sa fiche →</a></p>' : ''),
  [{ label: 'Fermer' }]);
};
ACTIONS['fermer-modal-lien'] = b => { fermerModal(); location.hash = b.getAttribute('href'); };
// ---- Accueil : carte « Dernière victoire » (réglage « equipe_victoire_jours », 14 jours par défaut) ----
const VICT = { t: 0, v: null, p: null };
async function rendreVictoireAccueil() {
  const band = $('#home-victoire'); if (!band || !SB) return;
  if (Date.now() - VICT.t > 600000) {
    VICT.t = Date.now();
    VICT.p = SB.rpc('equipe_derniere_victoire').then(({ data, error }) => { if (!error) VICT.v = data || null; }).catch(() => {});
  }
  await VICT.p;
  const v = VICT.v; band.hidden = !v; if (!v) return;
  const aff = (v.manches || []).find(x => x.affiche), cartes = (v.manches || []).map(x => x.carte).filter(Boolean);
  $('#home-victoire-z').innerHTML = '<a class="hm-victoire" href="#equipe-match-' + v.id + '">'
    + (aff ? '<img src="' + esc(agAffiche(aff.affiche)) + '" alt="" width="1200" height="630" loading="lazy">' : '')
    + '<div><span class="eq-tag r">Dernière victoire</span><h2 class="hm-h2">Madagascar contre ' + esc(v.adversaire) + '</h2>'
    + '<p>' + esc(eqQuand(v.debut).replace(/ · .*$/, '')) + ' · ' + (v.type === 'scrim' ? 'scrim' : 'match') + ' de l’équipe nationale</p>'
    + (cartes.length ? '<p class="mute small">' + esc(cartes.join(' · ')) + '</p>' : '') + '<span class="btn">Voir la rencontre</span></div></a>';
}
function eqVueCommandants() {
  if (!eqAdmin()) return note('Réservé à l’administration.', 'a');
  const l = (EQ.adm && EQ.adm.commandants) || [];
  return '<div class="eq-tete">' + eqTag('L’administration seule', 'r') + '<h1 class="eq-h1">Commandants</h1><p class="mute">Tu nommes les commandants (contact dans le jeu ou en privé). Ils voient les demandes pour rejoindre et proposent des compositions. Ce sont des membres du site.</p></div>'
    + '<div class="eq-carte">' + (l.length ? l.map(c => '<div class="eq-ligne eq-li"><span><b>' + esc(c.nom_gamer) + '</b><span class="mute small"> · DFMM-' + esc(c.matricule) + (c.statut !== 'actif' ? ' · pas actif (sans accès)' : '') + '</span></span><button class="btn-contour sm" type="button" data-act="eq-retirer-cmd" data-id="' + c.membre_id + '">Retirer</button></div>').join('')
      : '<p class="mute" style="margin:0">Aucun commandant pour le moment : tu es le seul.</p>') + '</div>'
    + '<div class="eq-carte">' + eqLbl('Nommer un commandant') + (EQ.cmdChoix
      ? '<p style="margin:0"><b>' + esc(EQ.cmdChoix.pseudo || EQ.cmdChoix.nom) + '</b><span class="mute small"> · DFMM-' + esc(EQ.cmdChoix.mat) + (EQ.cmdChoix.statut !== 'actif' ? ' · pas actif (sans accès tant qu’il n’est pas actif)' : '') + '</span></p>'
        + '<div class="eq-2btn"><button class="btn" type="button" data-act="eq-nommer-cmd">Nommer commandant</button><button class="btn-contour" type="button" data-act="eq-mb-changer">Choisir un autre membre</button></div>'
      : eqMbChamp('cmd', 'Chercher un membre')) + '</div>'
    + '<p class="mute small">Le membre est prévenu par une notification.</p>';
}

// ---- Actions ----
const eqAgir = async (fn, ok) => { try { const r = await fn(); if (ok) toast(ok); return r == null ? true : r; } catch (e) { toast('Erreur : ' + ((e && e.message) || e), true); return false; } };
ACTIONS['eq-filtre'] = b => { EQ.filtre = b.dataset.f; EQ.focusQ = false; if (UI.eqSous === 'joueurs') rendreEquipe(); else location.hash = '#equipe-joueurs'; };
ACTIONS['eq-sel-filtre'] = b => { if (EQ.sel) EQ.sel.filtre = b.dataset.f; rendreEquipe(); };
ACTIONS['eq-sel-cocher'] = b => { const S = EQ.sel; if (!S) return; const id = b.dataset.id; if (S.ch[id]) delete S.ch[id]; else S.ch[id] = { role: 'retenu', squad: null }; eqGarderCom(); rendreEquipe(); };
ACTIONS['eq-sel-squad'] = b => {
  const S = EQ.sel; if (!S || !S.ch[b.dataset.id]) return; const c = S.ch[b.dataset.id], sq = b.dataset.sq;
  if (sq === 'Remp.') { if (c.role === 'remplacant') { c.role = 'retenu'; } else { c.role = 'remplacant'; c.squad = null; } }
  else if (c.role === 'retenu' && c.squad === sq) c.squad = null;
  else { if (Object.values(S.ch).filter(x => x.role === 'retenu' && x.squad === sq).length >= 4) { toast('La squad ' + sq + ' a déjà 4 joueurs.', true); return; } c.role = 'retenu'; c.squad = sq; }
  eqGarderCom(); rendreEquipe();
};
function eqGarderCom() { const c = $('#eq-com'); if (c && EQ.sel) EQ.sel.com = c.value; }
ACTIONS['eq-sel-envoyer'] = async b => {
  const S = EQ.sel; if (!S) return; eqGarderCom();
  const liste = Object.keys(S.ch).map(k => ({ joueur_id: Number(k), role: S.ch[k].role, squad: S.ch[k].squad }));
  if (!liste.length) { toast('Choisis au moins un joueur.', true); return; }
  const id = Number(b.dataset.id), finale = b.dataset.finale === '1', m = eqMatch(id);
  if (finale) {
    modal('Publier la composition finale', '<p>' + esc(eqTitre(m)) + ' · ' + esc(eqQuand(m.debut)) + '</p>' + eqGroupes(liste, x => (eqJoueur(x.joueur_id) || {}).pseudo || '')
      + note('Elle devient visible par tout le monde. Les retenus et les remplaçants inscrits sur le site reçoivent une notification.', 'a'),
      [{ label: 'Annuler', cls: 'ghost' }, { label: 'Publier', onClick: async () => { const ok = await eqAgir(() => eqRpc('equipe_publier_composition', { p_match: id, p_joueurs: liste }), 'Composition finale publiée.'); if (ok) { EQ.sel = null; location.hash = '#equipe-match-' + id; eqRecharger(); } return ok; } }]);
    return;
  }
  b.disabled = true;
  const ok = await eqAgir(() => eqRpc('equipe_enregistrer_proposition', { p_match: id, p_joueurs: liste, p_commentaire: S.com || null }), 'Proposition envoyée.');
  b.disabled = false;
  if (ok) { EQ.sel = null; location.hash = '#equipe-propositions-' + id; eqRecharger(); }
};
ACTIONS['eq-partir-prop'] = b => {
  const p = EQ.cmd && EQ.cmd.propositions.find(x => String(x.id) === b.dataset.id), m = eqMatch(b.dataset.m); if (!p || !m) return;
  eqInitSel(m, true, p.joueurs); location.hash = '#equipe-composition-' + m.id;
  toast('Composition préparée à partir de la proposition de ' + texteSysteme(p.auteur_nom) + ' : vérifie, puis publie.');
};
ACTIONS['eq-demander'] = async b => {
  b.disabled = true;
  const ok = await eqAgir(() => eqRpc('equipe_demander'), 'Demande envoyée. Tu seras prévenu de la réponse.');
  b.disabled = false; if (ok) eqRecharger();
};
ACTIONS['eq-proposer-dem'] = async b => { if (await eqAgir(() => eqRpc('equipe_proposer_demande', { p_demande: Number(b.dataset.id) }), 'Demande proposée à l’administration.')) eqRecharger(); };
ACTIONS['eq-refuser-dem'] = b => {
  const id = Number(b.dataset.id);
  modal('Refuser la demande', '<p class="mute small">Le joueur est prévenu par une notification, avec le motif s’il est rempli.</p><label class="lab" for="eq-motif">Motif (facultatif)</label><input id="eq-motif" type="text" maxlength="300">',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Refuser', cls: 'danger', onClick: async () => { const ok = await eqAgir(() => eqRpc('equipe_refuser_demande', { p_demande: id, p_motif: ($('#eq-motif') || {}).value || null }), 'Demande refusée.'); if (ok) eqRecharger(); return ok; } }]);
};
ACTIONS['eq-lire-uid'] = async b => {
  const A = EQ.ajout; if (!A) return;
  A.uid = (($('#eq-uid') || {}).value || '').replace(/\s/g, ''); A.err = ''; A.pseudo = ''; A.membre = null;
  if (!/^\d{5,25}$/.test(A.uid)) { A.err = 'UID invalide : il ne contient que des chiffres (de 5 à 25).'; rendreEquipe(); return; }
  b.disabled = true; b.textContent = 'Lecture chez volsever…';
  try {
    const { data, error } = await SB.functions.invoke('equipe-pseudos', { body: { lire_uid: A.uid } });
    if (error) throw new Error((data && data.erreur) || error.message || 'fonction indisponible');
    if (data && data.erreur) throw new Error(data.erreur);
    if (data.resultat === 'trouve') A.pseudo = data.pseudo;
    else A.err = data.resultat === 'introuvable' ? 'UID inconnu chez volsever : vérifie les chiffres.' : data.resultat === 'quota' ? 'Limite des demandes volsever atteinte : réessaie plus tard (dans une minute, ou demain si les 45 demandes du jour sont utilisées).' : 'volsever ne répond pas pour le moment : réessaie plus tard.';
  } catch (e) { A.err = 'Lecture impossible : ' + e.message; }
  try { EQ.adm = await eqRpc('equipe_admin'); } catch (e) { /* compteur seulement */ }
  rendreEquipe();
};
ACTIONS['eq-ajout-cat'] = b => { const A = EQ.ajout; if (!A) return; const c = b.dataset.c, i = A.cats.indexOf(c); if (i >= 0) A.cats.splice(i, 1); else A.cats.push(c); rendreEquipe(); };
ACTIONS['eq-ajouter'] = async b => {
  const A = EQ.ajout; if (!A || !A.pseudo) return;
  b.disabled = true;
  const id = await eqAgir(() => eqRpc('equipe_ajouter_joueur', { p_uid: A.uid, p_pseudo: A.pseudo, p_categories: A.cats, p_demande: A.dem ? Number(A.dem) : null }), A.pseudo + ' est ajouté à l’équipe.');
  b.disabled = false;
  if (id) { EQ.ajout = null; location.hash = '#equipe-joueur-' + id; eqRecharger(); }
};
ACTIONS['eq-maj-pseudos'] = async b => {
  b.disabled = true; b.textContent = 'Lecture chez volsever…';
  try {
    const { data, error } = await SB.functions.invoke('equipe-pseudos', { body: { mettre_a_jour: true } });
    if (error) throw new Error((data && data.erreur) || error.message || 'fonction indisponible');
    if (data && data.erreur) throw new Error(data.erreur);
    toast(data.relus + ' pseudo(s) relu(s), ' + data.changes + ' changé(s).' + (data.erreurs ? ' ' + data.erreurs + ' sans réponse.' : '') + (data.restants ? ' Reste ' + data.restants + ' : relance dans une minute (limite volsever).' : ''), !!data.quota && !data.relus);
  } catch (e) { toast('Mise à jour impossible : ' + e.message, true); }
  eqRecharger();
};
ACTIONS['eq-manche-plus'] = () => {
  const z = $('#eq-manches'); if (!z) return; const n = $$('.eq-man', z).length; if (n >= 9) { toast('9 manches au plus.', true); return; }
  z.insertAdjacentHTML('beforeend', eqLigneManche({}, n));
};
ACTIONS['eq-manche-moins'] = () => { const l = $$('#eq-manches .eq-man'); if (l.length) l[l.length - 1].remove(); };
ACTIONS['eq-enregistrer-match'] = async b => {
  const err = $('#eq-err'); err.textContent = '';
  const d = v('eq-date'), hh = v('eq-heure');
  if (!d || !hh) { err.textContent = 'Date et heure du match obligatoires.'; return; }
  const manches = $$('#eq-manches .eq-man').map(f => {
    const md = $('.eq-md', f).value, mh = $('.eq-mh', f).value;
    return { carte: $('.eq-mc', f).value || null, cote: $('.eq-mo', f).value || null, debut: mh ? locISO((md || d) + 'T' + mh) : null, note: $('.eq-mn', f).value.trim() || null };
  });
  const p = { id: b.dataset.id ? Number(b.dataset.id) : null, type: v('eq-type'), adversaire: v('eq-adv'), format: v('eq-fmt'), debut: locISO(d + 'T' + hh), notes: v('eq-notes') || null, manches, statut: $('#eq-statut') ? v('eq-statut') : 'prevu' };
  b.disabled = true;
  const id = await eqAgir(() => eqRpc('equipe_enregistrer_match', { p }), 'Match enregistré.');
  b.disabled = false;
  if (id) { location.hash = '#equipe-match-' + id; eqRecharger(); }
};
ACTIONS['eq-nommer-cmd'] = async b => {
  const c = EQ.cmdChoix; if (!c) { toast('Cherche d’abord le membre par son pseudo ou son matricule.', true); return; }
  b.disabled = true;
  const ok = await eqAgir(() => eqRpc('equipe_nommer_commandant', { p_matricule: Number(c.mat) }), 'Commandant nommé et prévenu.');
  b.disabled = false;
  if (ok) { EQ.cmdChoix = null; EQ.mbQ = ''; eqRecharger(); }
};
ACTIONS['eq-mb-choisir'] = b => {
  const m = (EQ.mbr || []).find(x => String(x.id) === b.dataset.id); if (!m) return;
  if (b.dataset.mode === 'cmd') { EQ.cmdChoix = m; rendreEquipe(); return; }
  const A = EQ.ajout; if (!A) return;
  if (!m.uid) { A.err = (m.pseudo || m.nom) + ' n’a pas de compte de jeu sur le site : tape son UID.'; rendreEquipe(); return; }
  A.membre = m; A.uid = m.uid; A.pseudo = m.pseudo; A.err = ''; rendreEquipe();
};
ACTIONS['eq-mb-changer'] = () => {
  EQ.cmdChoix = null; EQ.mbQ = '';
  if (EQ.ajout && EQ.ajout.membre) Object.assign(EQ.ajout, { membre: null, uid: '', pseudo: '', err: '' });
  rendreEquipe(); const q = $('#eq-mb-q'); if (q) q.focus();
};
ACTIONS['eq-retirer-cmd'] = b => {
  modal('Retirer le rôle de commandant', '<p>Le membre ne verra plus les demandes ni les propositions.</p>', [{ label: 'Annuler', cls: 'ghost' }, { label: 'Retirer', cls: 'danger', onClick: async () => { const ok = await eqAgir(() => eqRpc('equipe_retirer_commandant', { p_membre: Number(b.dataset.id) }), 'Rôle retiré.'); if (ok) eqRecharger(); return ok; } }]);
};
ACTIONS['eq-modifier-joueur'] = b => {
  const j = eqJoueur(b.dataset.id); if (!j) return;
  modal('Modifier · ' + j.pseudo, '<p class="lab">Catégories</p><div class="eq-chips">' + EQ_CATS.map(c => '<label class="coche"><input type="checkbox" name="eq-mcat" value="' + esc(c) + '"' + (j.categories.indexOf(c) >= 0 ? ' checked' : '') + '><span>' + esc(c) + '</span></label>').join('') + '</div>'
    + '<label class="coche" style="margin-top:10px"><input type="checkbox" id="eq-anc"' + (j.ancien ? ' checked' : '') + '><span>Ancien joueur (a quitté l’équipe : la fiche reste, marquée « ancien joueur »)</span></label>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Enregistrer', onClick: async () => {
      const cats = $$('input[name="eq-mcat"]:checked').map(x => x.value);
      const ok = await eqAgir(() => eqRpc('equipe_modifier_joueur', { p_id: j.id, p_categories: cats, p_ancien: $('#eq-anc').checked }), 'Fiche modifiée.'); if (ok) eqRecharger(); return ok; } }]);
};
ACTIONS['eq-supprimer-joueur'] = b => {
  const j = eqJoueur(b.dataset.id); if (!j) return;
  modal('Supprimer la fiche · ' + j.pseudo, note('Seulement si le joueur le demande (chapitre 13). La fiche et son UID sont supprimés ; son pseudo reste dans les compositions des matchs déjà joués. Pour un joueur qui quitte l’équipe, utilise plutôt « Modifier » > « Ancien joueur ».', 'r')
    + '<label class="lab" for="eq-sup-m">Motif (obligatoire)</label><input id="eq-sup-m" type="text" maxlength="300" placeholder="Exemple : demande du joueur par Messenger le …">',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Supprimer', cls: 'danger', onClick: async () => { const ok = await eqAgir(() => eqRpc('equipe_supprimer_joueur', { p_id: j.id, p_motif: v('eq-sup-m') }), 'Fiche supprimée.'); if (ok) { location.hash = '#equipe-joueurs'; eqRecharger(); } return ok; } }]);
};
ACTIONS['eq-res-consigne'] = async () => {
  try { await copierTexte(PROMPT_CLAUDE); toast('Consigne copiée : colle-la dans claude.ai avec les captures de la manche.'); }
  catch (e) { const z = $('#eq-res-consigne'); if (z) { z.value = PROMPT_CLAUDE; z.hidden = false; z.classList.remove('sr-only'); z.focus(); z.select(); } toast('Copie automatique refusée : le texte est sélectionné sous le bouton, copie-le à la main.', true); }
};
ACTIONS['eq-res-lire'] = () => {
  eqResLireChamps(); const R = EQ.res; if (!R) return;
  const t = v('eq-res-coller'); if (!t) { toast('Colle d’abord la réponse de claude.ai.', true); return; }
  if (!R.faction) { toast('Choisis d’abord la faction de Madagascar dans la capture (GTI ou HAAVK).', true); return; }
  let r = null; try { r = JSON.parse(extraireJSON(t)); } catch (e) { r = null; }
  if (!r || !Array.isArray(r.lignes)) { toast('Réponse illisible : recopie toute la réponse de claude.ai, accolades comprises.', true); return; }
  const num = x => x === null || x === undefined || x === '' || isNaN(Number(x)) ? null : Number(x);
  R.lignes = r.lignes.filter(x => String(x.faction || '').toUpperCase() === R.faction).map(x => {
    const l = { pseudo: x.pseudo == null ? '' : String(x.pseudo).trim(), parti: !!x.parti };
    EQ_COLS.forEach(c => { l[c[0]] = num(x[c[0]]); }); return l;
  });
  R.lu = { effectif: r.effectif && r.effectif[R.faction] != null ? Number(r.effectif[R.faction]) : null };
  if (r.carte) { const c = eqCartesConnues().find(x => L.normPseudo(x) === L.normPseudo(r.carte)); if (c || !R.carte) R.carte = c || String(r.carte); }
  if (!R.joue_le && r.fin && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(r.fin)) R.joue_le = String(r.fin).slice(0, 19);
  rendreEquipe();
  toast(R.lignes.length ? R.lignes.length + ' ligne(s) de Madagascar lue(s). Vérifie-les avec la capture.' : 'Aucune ligne pour la faction ' + R.faction + ' : vérifie la faction choisie.', !R.lignes.length);
};
ACTIONS['eq-res-enregistrer'] = async b => {
  eqResLireChamps(); const R = EQ.res, err = $('#eq-err'); if (!R) return;
  const dire = t => { if (err) err.textContent = t; toast(t, true); };
  const p = { carte: R.carte || null, resultat: R.resultat, faction: R.faction || null, lignes: [] };
  if (R.joue_le) { const q = R.joue_le.length === 16 ? R.joue_le + ':00' : R.joue_le; p.joue_le = q + '+03:00'; }
  if (R.resultat !== 'non_jouee') {
    if (!R.faction) return dire('Choisis la faction de Madagascar dans la capture.');
    if (!R.lignes || !R.lignes.length) return dire('Lis d’abord la réponse de claude.ai.');
    for (const l of R.lignes) {
      if (!l.pseudo) return dire('Une ligne n’a pas de pseudo : recopie-le depuis la capture.');
      for (const c of EQ_COLS) if (l[c[0]] != null && !/^\d{1,7}$/.test(String(l[c[0]]))) return dire('« ' + l.pseudo + ' » · ' + c[1] + ' : un nombre entier, ou une case vide si illisible.');
    }
    p.lignes = R.lignes.map(l => { const o = { pseudo: l.pseudo, parti: !!l.parti }; EQ_COLS.forEach(c => { o[c[0]] = l[c[0]] == null ? null : Number(l[c[0]]); }); return o; });
  }
  b.disabled = true;
  const r = await eqAgir(() => eqRpc('equipe_enregistrer_manche', { p_match: Number(b.dataset.id), p_manche: R.manche, p }));
  b.disabled = false;
  if (r && r !== true) {
    toast('Manche ' + R.manche + ' enregistrée : ' + r.lignes + ' ligne(s)' + (r.fiches_creees ? ', ' + r.fiches_creees + ' fiche(s) créée(s) hors équipe' : '') + '.');
    EQ.res = null; eqRecharger();
  }
};
ACTIONS['eq-res-suppr'] = b => {
  modal('Supprimer la manche ' + b.dataset.n, '<p>Le résultat et les chiffres de cette manche sont supprimés. Les fiches des joueurs restent.</p>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Supprimer', cls: 'danger', onClick: async () => {
      const ok = await eqAgir(() => eqRpc('equipe_supprimer_manche', { p_match: Number(b.dataset.id), p_manche: Number(b.dataset.n) }), 'Manche supprimée.');
      if (ok) { EQ.res = null; eqRecharger(); } return ok; } }]);
};
ACTIONS['eq-manche-pub'] = async b => {
  const on = b.getAttribute('aria-pressed') !== 'true'; b.disabled = true;
  const ok = await eqAgir(() => eqRpc('equipe_publier_manche', { p_match: Number(b.dataset.id), p_manche: Number(b.dataset.n), p_publiee: on }),
    on ? 'Manche ' + b.dataset.n + ' publiée.' : 'Manche ' + b.dataset.n + ' gardée hors du public.');
  b.disabled = false; if (ok) { VICT.t = 0; eqRecharger(); }
};
ACTIONS['eq-effectif'] = async b => {
  const on = b.getAttribute('aria-pressed') !== 'true'; b.disabled = true;
  const ok = await eqAgir(() => eqRpc('equipe_joueur_effectif', { p_id: Number(b.dataset.id), p_effectif: on }), on ? 'Ajouté à l’équipe.' : 'Retiré de l’équipe (fiche et chiffres gardés).');
  b.disabled = false; if (ok) eqRecharger();
};
document.addEventListener('change', e => {
  if (!EQ.res || !/^eq-res-(n|res)$/.test(e.target.id)) return;
  eqResLireChamps();
  if (e.target.id === 'eq-res-n') { const m = eqMatch(EQ.res.match), x = m && (m.manches || []).find(y => y.n === EQ.res.manche); EQ.res.carte = (x && x.carte) || ''; EQ.res.lignes = null; EQ.res.faction = ''; EQ.res.joue_le = ''; }
  rendreEquipe();
});
document.addEventListener('input', e => {
  if (e.target.id === 'eq-q') { EQ.q = e.target.value; const z = $('#eq-liste'); if (z) z.innerHTML = eqListeHtml(); const n = $('#eq-nb'); if (n) n.textContent = n.textContent.replace(/· \d+ joueurs/, '· ' + eqListeFiltree().length + ' joueurs'); }
  if (e.target.id === 'eq-com' && EQ.sel) EQ.sel.com = e.target.value;
  if (e.target.id === 'eq-mb-q') { EQ.mbQ = e.target.value; eqMbMaj(); }
});

/* ----- Agenda et événements des activités (DFMM Community, étape 3, migration 0035) -----
   Agenda commun : matchs de la LEAGUE UV, matchs libres et événements de la communauté (membres connectés, fonction
   prochains_evenements, inchangée), rendez-vous Extraction et soirées ou mini-tournois Détonation (agenda_public, visible
   par tous), matchs de l'équipe nationale (equipe_publique). Katana seul publie les événements Extraction et Détonation.
   Étape 5 (migration 0042) : Rencontres en vrai (lieu, adresse exacte montrée aux inscrits seulement, participation, places).
   Migration 0043 : affiche ou photo du lieu d'une rencontre (espace public « affiches », envoi par Katana seul). */
const AG = { pub: null, evt: null, eq: null, prom: null, err: '', lu: 0, panne: false };
const AG_ACT = { extraction: 'Opérations · Extraction', detonation: 'Détonation', rencontre: 'Rencontres' };
const AG_TAG = { extraction: 'Extraction', detonation: 'Détonation', rencontre: 'Rencontre' };
const AG_TYPES = { ext: ['extraction', 'rendez_vous'], soi: ['detonation', 'soiree'], tou: ['detonation', 'tournoi'], ren: ['rencontre', 'rencontre'] };
const AG_FILTRES = [['tout', 'Tout'], ['ligue', 'LEAGUE UV'], ['extraction', 'Extraction'], ['detonation', 'Détonation'], ['equipe', 'Équipe nat.'], ['rencontre', 'Rencontres'], ['communaute', 'Communauté']];
const agAffiche = nom => nom && SB ? SB.storage.from('affiches').getPublicUrl(nom).data.publicUrl : '';
const agEvt = id => ((AG.pub && AG.pub.evenements) || []).find(e => String(e.id) === String(id));
const agHeure = iso => { const l = isoLoc(iso); return l ? l.slice(11, 16) : '—'; };
const agJourTitre = d => fD(d).replace(/ \d{4}$/, '').replace(/^./, c => c.toUpperCase());
const agNb = (n, un, plusieurs) => n + ' ' + (n > 1 ? plusieurs : un);
async function chargerAgenda() {
  AG.lu = Date.now();
  if (!SB) { AG.err = 'Connexion à la base impossible pour le moment.'; AG.panne = true; return; }
  const vide = Promise.resolve({ data: null, error: null });
  const [a, b, c] = await Promise.all([avecDelai(SB.rpc('agenda_public'), copieLire('agenda')), SESSION ? SB.rpc('prochains_evenements') : vide, SB.rpc('equipe_publique')]);
  if (a.error || !a.data) {
    // Hors connexion : la copie déjà affichée reste ; sinon, celle gardée sur l'appareil (sans rien de personnel).
    const k = copieLire('agenda');
    if (AG.pub || k) {
      if (!AG.pub) { AG.pub = k.v.pub; AG.eq = k.v.eq; AG.evt = b.error ? null : b.data; }
      AG.err = ''; AG.panne = false; horsConnexion('agenda'); return;
    }
    AG.pub = null; AG.panne = true; AG.err = 'Lecture de l’agenda impossible' + (a.error ? ' : ' + erreurRpc(a.error) : '.'); return;
  }
  AG.pub = a.data; AG.evt = b.error ? null : b.data; AG.eq = c.error ? null : c.data; AG.err = ''; AG.panne = false;
  copieGarder('agenda', { pub: agendaSansPerso(a.data), eq: c.error || !c.data ? null : { maintenant: c.data.maintenant, matchs: c.data.matchs || [] } });
  connexionRetrouvee('agenda');
  if (AG.evt) EVT = AG.evt;
}
function agRecharger() { AG.pub = null; AG.prom = null; rendreAgenda(); }
function rendreAgenda() {
  const z = $('#ag-zone'); if (!z) return;
  if (!PRET || (!AG.pub && !AG.err)) {
    z.innerHTML = '<p class="mute attente" role="status"><span>Chargement de l’agenda…</span></p>';
    if (PRET && !AG.prom) AG.prom = chargerAgenda().then(() => { AG.prom = null; if (UI.vue === 'agenda') rendreAgenda(); });
    return;
  }
  if (AG.err) { z.innerHTML = note(esc(AG.err), 'r'); AG.err = ''; return; }
  const s = UI.agSous || '', id = (s.match(/-(\d+)$/) || [])[1] || '';
  let h, retour = '#agenda';
  if (/^e-\d+$/.test(s)) h = agVueEvt(id);
  else if (s === 'nouveau' || /^modifier-\d+$/.test(s)) { h = agVueForm(id); retour = id ? '#agenda-e-' + id : '#agenda'; }
  else { h = agVueListe(/^f-/.test(s) ? s.slice(2) : 'tout'); retour = ''; }
  z.innerHTML = (retour ? '<a class="cm-retour" href="' + retour + '">‹ Retour</a>' : '') + h;
  if (s === 'nouveau' || /^modifier-/.test(s)) agMajForm();
}
// Tous les événements à venir, de toutes les activités, triés par heure.
function agItems() {
  const items = [], tmin = Date.now() - 6 * 3600000, E = AG.evt;
  if (E) {
    (E.jours || []).forEach(j => items.push({ t: new Date(j.debut).getTime(), iso: j.debut, f: 'ligue', tag: eqTag(j.statut === 'prevu' ? 'LEAGUE UV' : (ST_JOUR[j.statut] || j.statut), j.statut === 'annule' ? 'r' : 'g'),
      titre: 'Match de la ligue', det: j.statut === 'annule' ? 'Annulé' + (j.motif ? ' · ' + j.motif : '') : 'Carte ' + (j.carte || 'à confirmer') + (j.moi ? ' · tu participes' : ''), href: '#evenements' }));
    (E.libres || []).forEach(c => items.push({ t: new Date(c.debut).getTime(), iso: c.debut, f: 'ligue', tag: eqTag('Match libre', 'g'),
      titre: 'Match libre', det: 'Carte prévue : ' + (c.carte_prevue || 'au choix') + (c.organisateur ? ' · organisé par ' + c.organisateur.nom_gamer : ''), href: '#evenements' }));
    (E.evenements || []).forEach(e => items.push({ t: new Date(e.debut).getTime(), iso: e.debut, f: 'communaute', tag: eqTag('Communauté'),
      titre: e.titre, det: e.fin ? 'Jusqu’au ' + jourTxt(e.fin) : '', href: '#evenements' }));
  }
  ((AG.eq && AG.eq.matchs) || []).filter(m => m.statut === 'prevu' && new Date(m.debut).getTime() + 4 * 3600000 > Date.now()).forEach(m => items.push({
    t: new Date(m.debut).getTime(), iso: m.debut, f: 'equipe', tag: eqTag('Équipe nationale', 'r'), titre: eqTitre(m),
    det: [m.format, m.type === 'scrim' ? 'scrim' : ''].filter(Boolean).join(' · '), href: '#equipe-match-' + m.id }));
  ((AG.pub && AG.pub.evenements) || []).forEach(e => {
    const t = new Date(e.debut).getTime(), n = Number(e.nb_inscrits || 0), nq = (e.equipes || []).length;
    const det = e.retire_le ? 'Annulé' + (e.motif_retrait ? ' · ' + e.motif_retrait : '')
      : e.type === 'tournoi' ? agNb(nq, 'équipe', 'équipes') + ' sur ' + e.places + (e.format ? ' · ' + e.format : '')
      : e.type === 'rencontre' ? [e.lieu, e.participation, e.inscriptions ? agNb(n, 'inscrit', 'inscrits') + (e.places ? ' sur ' + e.places : '') : ''].filter(Boolean).join(' · ')
      : [e.carte, e.inscriptions ? agNb(n, 'inscrit', 'inscrits') : '', e.type === 'rendez_vous' && nq ? agNb(nq, 'squad', 'squads') : ''].filter(Boolean).join(' · ');
    items.push({ t, iso: e.debut, f: e.activite, passe: t < tmin, tag: eqTag(AG_TAG[e.activite] || e.activite, e.retire_le ? 'r' : '') + (e.moi_inscrit ? eqTag('Inscrit', 'g') : ''),
      titre: e.titre, det, href: '#agenda-e-' + e.id });
  });
  return items.sort((x, y) => x.t - y.t);
}
function agLigne(x, avecJour) {
  return '<a class="eq-carte eq-tap ag-li" data-ag="' + esc(x.f) + '" href="' + x.href + '"><span class="ag-h">' + esc(agHeure(x.iso)) + '</span><span class="ag-tx">'
    + (avecJour ? '<span class="mute small">' + esc(agJourTitre((isoLoc(x.iso) || '').slice(0, 10))) + '</span>' : '') + '<span class="ag-tags">' + x.tag + '</span><b>' + esc(x.titre) + '</b>'
    + (x.det ? '<span class="mute small">' + esc(x.det) + '</span>' : '') + '</span></a>';
}
function agParJour(l) {
  let h = '', jour = '';
  l.forEach(x => { const d = (isoLoc(x.iso) || '').slice(0, 10); if (d !== jour) { jour = d; h += eqLbl(agJourTitre(d), 'ag-jour'); } h += agLigne(x); });
  return h;
}
// Présentation de l’activité sélectionnée, avant ses dates.
const AG_PRESENTATIONS = {
  extraction: ['extraction', 'Extraction RDV', 'Le but est de lancer la recherche de partie en même temps que les autres escouades de DFMM. Forme ton groupe avant le rendez-vous. Choisissez la carte et les paramètres indiqués. À l’heure pile, lancez la recherche ensemble, sans garantie de tomber dans la même partie.'],
  detonation: ['detonation', 'Détonation', 'Deux équipes s’affrontent autour d’une bombe. En attaque, pose-la et protège-la jusqu’à l’explosion. En défense, empêche la pose ou désamorce la bombe à temps. Choisis une soirée ou un mini-tournoi et vérifie combien de joueurs réunir pour ton équipe.'],
  rencontre: ['rencontres', 'Rencontres', 'Les rencontres réunissent les membres de DFMM en dehors du jeu. C’est l’occasion de mettre un visage sur les voix de ton escouade. Ouvre la fiche pour voir le lieu, les places et la participation éventuelle. Si les inscriptions sont ouvertes, sélectionne « Je viens » pour confirmer ta présence.']
};
function agVueListe(f) {
  if (!AG_FILTRES.some(x => x[0] === f)) f = 'tout';
  const tous = agItems().filter(x => f === 'tout' || x.f === f), av = tous.filter(x => !x.passe), passes = tous.filter(x => x.passe).reverse();
  let h = '<div class="eq-ligne ag-entete"><h1 class="eq-h1">Agenda</h1>'
    + (AG.pub.admin ? '<a class="btn sm" href="#agenda-nouveau">+ Nouvel événement</a>' : '') + '</div>'
    + '<p class="mute small ag-fuseau">Heure de Madagascar</p>'
    + '<div class="eq-chips ag-filtres" role="tablist" aria-label="Filtrer par activité">' + AG_FILTRES.map(x => '<a role="tab" data-ag="' + x[0] + '" class="eq-chip' + (x[0] === f ? ' on' : '') + '" aria-selected="' + (x[0] === f) + '" href="' + (x[0] === 'tout' ? '#agenda' : '#agenda-f-' + x[0]) + '">' + x[1] + '</a>').join('') + '</div>';
  if (AG_PRESENTATIONS[f]) {
    const [image, titre, texte] = AG_PRESENTATIONS[f];
    h += `<section class="act-intro" data-ag="${f}">
      <img src="icons/accueil/${image}-480.webp" srcset="icons/accueil/${image}-480.webp 480w, icons/accueil/${image}-800.webp 800w" sizes="(min-width:760px) min(40vw, 530px), 92vw" alt="" width="480" height="218" loading="lazy">
      <div class="act-texte"><h2>${titre}</h2><p>${texte}</p></div>
    </section>`;
  }
  if (f === 'tout' || f === 'ligue') {
    if (!SESSION) {
      h += note('LEAGUE UV : matchs ' + esc(calendrierTxt()) + '. Les dates exactes, les cartes et les matchs libres sont visibles une fois connecté. <a href="#compte">Se connecter</a>');
    } else if (!AG.evt) h += note('agenda' in HORS ? 'Les matchs de la LEAGUE UV s’affichent ici une fois connecté à Internet.' : 'Les matchs de la LEAGUE UV s’affichent ici une fois ton inscription approuvée.');
  }
  h += '<div class="eq-col">' + (av.length ? agParJour(av) : '<p class="mute">' + (f === 'extraction' ? 'Aucun rendez-vous Extraction annoncé pour le moment.' : f === 'detonation' ? 'Aucune soirée ni tournoi Détonation annoncé pour le moment.' : f === 'rencontre' ? 'Aucune rencontre annoncée pour le moment.' : f === 'equipe' ? 'Aucun match de l’équipe nationale prévu pour le moment.' : 'Aucun événement annoncé pour le moment.') + '</p>') + '</div>';
  if (passes.length) h += '<details class="ag-passes"><summary>Ces 7 derniers jours · ' + passes.length + '</summary><div class="eq-col">' + agParJour(passes) + '</div></details>';
  return h;
}
// ---- Page d'un événement Extraction, Détonation ou Rencontre ----
function agCase(t, x) { return '<div><p class="eq-lbl">' + esc(t) + '</p><p style="margin:2px 0 0"><b>' + x + '</b></p></div>'; }
function agVueEvt(id) {
  const e = agEvt(id); if (!e) return note('Événement introuvable : il est peut-être passé depuis plus de 7 jours, ou il a été annulé.', 'a');
  const P = AG.pub, ext = e.type === 'rendez_vous', tou = e.type === 'tournoi', ren = e.type === 'rencontre', peut = P.peut_participer && e.ouvert && !e.retire_le;
  const complet = ren && e.places && Number(e.nb_inscrits || 0) >= e.places;
  const quand = eqQuand(e.debut), rdv = e.rdv_min ? ouvertureTxt(e.debut, e.rdv_min) : '';
  let h = '<div class="eq-tete">' + eqTag(AG_ACT[e.activite]) + (e.retire_le ? ' ' + eqTag('Annulé', 'r') : '') + '<h1 class="eq-h1">' + esc(e.titre) + '</h1><p class="mute">'
    + (ext ? esc(quand.replace(/ · .*$/, '')) + ' · lancement du matchmaking à <b style="color:var(--ink)">' + esc(eqHeure(e.debut)) + ' pile</b>' : esc(quand) + (tou && e.format ? ' · ' + esc(e.format) : '')) + '</p></div><div class="eq-col">';
  if (ren && e.affiche) h += '<img class="ag-affiche" src="' + esc(agAffiche(e.affiche)) + '" alt="Affiche de « ' + esc(e.titre) + ' »" loading="lazy">';
  if (e.retire_le) h += note('Cet événement est annulé' + (e.motif_retrait ? ' : ' + esc(e.motif_retrait) : '') + '. Les inscrits ont été prévenus.', 'r');
  const cases = [];
  if (tou) cases.push(agCase('Équipes', esc((e.equipes || []).length + ' sur ' + e.places)), agCase('Format', esc(e.format || '—')), agCase('Joueurs par équipe', esc(String(e.taille_equipe))));
  if (ren) {
    cases.push(agCase('Lieu', esc(e.lieu || 'à préciser')));
    if (e.adresse) cases.push(agCase('Adresse', esc(e.adresse)));
    cases.push(agCase('Places', esc(e.places ? String(e.places) : 'sans limite')), agCase('Participation', esc(e.participation || '—')));
  }
  if (!ren && (e.carte || !tou)) cases.push(agCase(tou ? 'Cartes' : 'Carte', esc(e.carte || 'au choix')));
  if (e.parametres) cases.push(agCase('Paramètres', esc(e.parametres)));
  if (ext) cases.push(agCase('Squad', esc(agNb(e.taille_equipe, 'joueur', 'joueurs'))));
  if (rdv) cases.push(agCase('Rendez-vous', esc(rdv)));
  if (e.inscriptions && !tou) cases.push(agCase('Inscrits', esc(String(e.nb_inscrits || 0))));
  if (e.inscriptions && e.inscription_fin) cases.push(agCase('Inscriptions', 'jusqu’au ' + esc(fDT(isoLoc(e.inscription_fin)))));
  h += '<div class="eq-carte"><div class="eq-2col">' + cases.join('') + '</div></div>';
  if (e.description) h += '<div class="eq-carte"><p style="margin:0;white-space:pre-line">' + esc(e.description) + '</p></div>';
  if (ren && e.adresse_cachee) h += '<p class="mute small" style="margin:0">L’adresse exacte est montrée aux inscrits seulement.</p>';
  if (ext) h += '<div class="eq-carte">' + eqLbl('Comment ça marche') + '<p class="mute" style="margin:0">1. Forme ton squad ou rejoins-en un.<br>2. Règle la carte et les paramètres ci-dessus.<br>3. À ' + esc(eqHeure(e.debut)) + ', tout le monde lance le matchmaking en même temps.</p></div>';
  // Inscription
  if (!e.inscriptions) h += '<p class="mute small">Simple annonce : pas d’inscription sur le site.</p>';
  else if (!e.retire_le) {
    if (!SESSION) h += '<div class="eq-carte vert">' + eqLbl('S’inscrire', 'g') + '<p style="margin:0">Connecte-toi avec ton compte DFMM pour t’inscrire' + (tou ? ' avec ton équipe' : '') + '.</p><div class="eq-2btn"><a class="btn" href="#compte">Se connecter</a><a class="btn-contour" href="#inscription">Rejoindre DFMM</a></div></div>';
    else if (!P.peut_participer && !P.admin) h += note('Inscription réservée aux membres actifs non suspendus.', 'a');
    else if (!e.ouvert) h += note(e.moi_inscrit ? 'Tu es inscrit. Les inscriptions sont fermées.' : 'Les inscriptions sont fermées.');
    else if (complet && !e.moi_inscrit && peut) h += note('C’est complet (' + e.places + ' places). Une place peut se libérer si quelqu’un se désinscrit.', 'a');
  }
  if (e.inscriptions && (ext || tou)) h += agEquipes(e, peut);
  if (e.inscriptions && !tou && peut && (e.moi_inscrit || !complet)) h += e.moi_inscrit
    ? '<button class="btn-contour ag-ok" type="button" data-act="ag-participer" data-id="' + e.id + '" data-oui="0">' + (ren ? '✓ Je viens · me désinscrire' : '✓ Inscrit · se désinscrire') + '</button>'
    : '<button class="btn" type="button" data-act="ag-participer" data-id="' + e.id + '" data-oui="1">' + (ren ? 'Je viens' : 'Je participe') + '</button>' + (ext ? '<p class="mute small" style="margin:0">Pas encore de squad ? Inscris-toi : tu pourras en créer un ou en rejoindre un ensuite.</p>' : '');
  if (tou) h += agTableau(e);
  if (SESSION && e.inscriptions && (e.moi_inscrit || P.admin)) h += '<a class="btn-contour" href="#discussions-e-' + e.id + '">Groupe ' + (ext ? 'du rendez-vous' : ren ? 'de la rencontre' : 'de l’événement') + '</a>';
  if (!e.retire_le) h += '<button class="btn-contour" type="button" data-act="ag-partager" data-id="' + e.id + '">Partager l’événement</button>';
  if (P.admin) h += agGestion(e);
  return h + '</div>';
}
// ---- Vignette de partage (migration 0047, décision de Katana du 15/12/2026) ----
// Image 1200 × 630 dessinée ici quand Katana enregistre l'événement, rangée dans l'espace public « affiches ».
// GitHub crée ensuite e/<n°>.html (outils/pages-evenements.mjs) : Facebook et Messenger y lisent cette image.
// Rien de privé : activité, titre, date, heure, lieu public (jamais l'adresse exacte ni les inscrits).
const AG_COULEUR = { extraction: '#58B4FF', detonation: '#FF5848', rencontre: '#FF912E' };
const agLienPartage = id => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'e/' + id + '.html';
function agLignes(x, t, larg, max) {
  const mots = String(t).split(/\s+/), l = []; let c = '';
  for (const m of mots) { const essai = c ? c + ' ' + m : m; if (x.measureText(essai).width <= larg || !c) c = essai; else { l.push(c); c = m; } }
  if (c) l.push(c);
  if (l.length > max) { l.length = max; let d = l[max - 1]; while (d && x.measureText(d + '…').width > larg) d = d.slice(0, -1); l[max - 1] = d.trimEnd() + '…'; }
  return l;
}
async function agDessinerVignette(e) {
  const W = 1200, H = 630, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d'), coul = AG_COULEUR[e.activite] || '#E53935', police = '"DM Sans", system-ui, sans-serif';
  try { await Promise.all([document.fonts.load('italic 800 60px "DM Sans"'), document.fonts.load('700 30px "DM Sans"')]); } catch (_) { /* police du système */ }
  x.fillStyle = '#080A0A'; x.fillRect(0, 0, W, H);
  const g = x.createRadialGradient(250, 315, 40, 250, 315, 520); g.addColorStop(0, coul + '33'); g.addColorStop(1, '#080A0A00');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = coul; x.fillRect(0, 0, 14, H);
  const logo = new Image(); logo.src = 'icons/logo-complet.webp';
  await logo.decode();
  const lh = 420, lw = Math.round(lh * logo.naturalWidth / logo.naturalHeight); x.drawImage(logo, 250 - lw / 2, 105, lw, lh);
  const X = 500, L = 640, l = isoLoc(e.debut) || '';
  let y = 120;
  x.fillStyle = coul; x.font = '700 30px ' + police; x.fillText((AG_TAG[e.activite] || 'Événement').toUpperCase(), X, y);
  // Titre sur 3 lignes au plus : la police rapetisse (64 à 44 px) avant de couper le titre.
  let taille = 64;
  for (; taille > 44; taille -= 4) { x.font = 'italic 800 ' + taille + 'px ' + police; if (agLignes(x, e.titre || '', L, 99).length <= 3) break; }
  x.font = 'italic 800 ' + taille + 'px ' + police; const lignes = agLignes(x, e.titre || '', L, 3);
  x.fillStyle = '#FFFFFF'; y += 30;
  for (const t of lignes) { y += taille + 10; x.fillText(t, X, y); }
  y += 70; x.font = '700 40px ' + police; x.fillText(l ? fD(l.slice(0, 10)).replace(/ \d{4}$/, '').replace(/^./, c => c.toUpperCase()) : '', X, y);
  y += 48; x.fillStyle = '#AAB5AF'; x.font = '500 32px ' + police; x.fillText(l ? l.slice(11, 13) + ' h ' + l.slice(14, 16) + ' · heure de Madagascar' : '', X, y);
  if (e.activite === 'rencontre' && e.lieu) { y += 44; x.fillText(agLignes(x, 'Lieu : ' + e.lieu, L, 1)[0], X, y); }
  x.fillStyle = '#E53935'; x.font = 'italic 800 30px ' + police; x.fillText('DFMM COMMUNITY', X, H - 50);
  const apres = X + x.measureText('DFMM COMMUNITY').width + 18;
  x.fillStyle = '#8C9692'; x.font = '500 22px ' + police; x.fillText('Delta Force Mobile Madagascar', apres, H - 52);
  return new Promise((ok, ko) => cv.toBlob(b => b ? ok(b) : ko(new Error('image')), 'image/jpeg', 0.88));
}
// Envoie la nouvelle vignette, la note dans l'événement, puis supprime l'ancienne. Renvoie vrai si tout a marché.
async function agMajVignette(e, ancienne) {
  try {
    const img = await agDessinerVignette(e), nom = 'vignette-e' + e.id + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6) + '.jpg';
    const up = await SB.storage.from('affiches').upload(nom, img, { contentType: 'image/jpeg', cacheControl: '604800' });
    if (up.error) return false;
    const { error } = await SB.from('agenda_evenements').update({ vignette: nom }).eq('id', e.id);
    if (error) { SB.storage.from('affiches').remove([nom]); return false; }
    if (ancienne && ancienne !== nom) SB.storage.from('affiches').remove([ancienne]);
    return true;
  } catch (_) { return false; }
}
ACTIONS['ag-vignette'] = async b => {
  const e = agEvt(b.dataset.id); if (!e) return;
  b.disabled = true;
  const ok = await agMajVignette(e, e.vignette || null);
  b.disabled = false;
  if (!ok) { toast('Vignette impossible à créer pour le moment. Réessaie dans quelques minutes.', true); return; }
  toast('Vignette prête. La page de partage sera en ligne dans quelques minutes.'); agRecharger();
};
ACTIONS['ag-partager'] = async b => {
  const e = agEvt(b.dataset.id); if (!e) return;
  let url = agLienPartage(e.id), pret = false;
  try { pret = (await fetch(url, { method: 'HEAD', cache: 'no-store' })).ok; } catch (_) { /* hors ligne */ }
  if (!pret) url = location.href.replace(/[#?].*$/, '') + '#agenda-e-' + e.id;
  const texte = e.titre + ' · ' + eqQuand(e.debut) + ' (heure de Madagascar)';
  if (navigator.share) {
    try { await navigator.share({ title: e.titre, text: texte, url }); } catch (_) { return; }
  } else {
    try { await copierTexte(url); toast('Lien copié : colle-le dans Facebook ou Messenger.'); } catch (_) { modal('Lien de l’événement', '<input type="text" readonly value="' + esc(url) + '">', [{ label: 'Fermer' }]); }
  }
  if (!pret) toast('La vignette de cet événement sera prête dans quelques minutes : ce lien montre pour l’instant l’image générale de DFMM.');
};
function agEquipes(e, peut) {
  const tou = e.type === 'tournoi', l = e.equipes || [], nbJ = l.reduce((n, q) => n + q.membres.length, 0);
  let h = '<div class="eq-ligne">' + eqLbl(tou ? 'Équipes' : 'Squads') + '<span class="mute small">' + agNb(l.length, tou ? 'équipe' : 'squad', tou ? 'équipes' : 'squads') + ' · ' + agNb(nbJ, 'joueur', 'joueurs')
    + (!tou && e.sans_equipe ? ' · ' + e.sans_equipe + ' sans squad' : '') + '</span></div>';
  if (!l.length) h += '<p class="mute small" style="margin:0">' + (tou ? 'Aucune équipe inscrite pour le moment.' : 'Aucun squad pour le moment.') + '</p>';
  l.forEach(q => {
    const moi = String(e.mon_equipe) === String(q.id), n = q.membres.length, vides = Math.max(0, e.taille_equipe - n);
    h += '<div class="eq-carte' + (moi ? ' vert' : '') + '"><div class="eq-ligne"><b>' + esc(q.nom) + '</b><span class="ag-tags">' + (moi ? eqTag(tou ? 'Mon équipe' : 'Mon squad', 'g') : '') + '<span class="mute small">' + n + '/' + e.taille_equipe + '</span></span></div>'
      + '<div class="ag-noms">' + q.membres.map(m => '<span class="ag-nom">' + esc(m.nom_gamer) + (m.chef ? ' <span class="mute small">· chef</span>' : '') + '</span>').join('')
      + Array.from({ length: vides }, () => '<span class="ag-nom ag-vide">Place libre</span>').join('') + '</div>'
      + (moi && peut ? '<button class="btn-contour sm" type="button" data-act="ag-quitter" data-id="' + e.id + '">' + (tou ? 'Quitter l’équipe (désinscription)' : 'Quitter le squad') + '</button>'
        : !moi && peut && vides > 0 ? '<button class="btn-contour sm" type="button" data-act="ag-rejoindre" data-id="' + q.id + '">Rejoindre' + (e.mon_equipe ? ' (je quitte le mien)' : '') + '</button>' : '')
      + '</div>';
  });
  const plein = tou && l.length >= e.places;
  if (peut && !e.mon_equipe) h += plein ? note('Le tournoi est complet (' + e.places + ' équipes). Tu peux encore rejoindre une équipe qui a une place libre.')
    : '<div class="eq-carte">' + '<label class="lab" for="ag-nom">' + (tou ? 'Inscrire mon équipe' : 'Créer un squad') + '</label><input id="ag-nom" type="text" maxlength="40" placeholder="' + (tou ? 'Nom de l’équipe' : 'Nom du squad') + '">'
      + '<button class="btn" type="button" data-act="ag-creer" data-id="' + e.id + '">' + (tou ? 'Inscrire mon équipe' : 'Créer mon squad') + '</button><p class="mute small" style="margin:0">Tu en deviens le chef. Les autres membres la rejoignent depuis cette page (' + e.taille_equipe + ' joueurs au plus).</p></div>';
  return h;
}
// Tableau du tournoi (élimination directe) : les tours suivants se remplissent au fil des résultats.
function agTableau(e) {
  const R = e.rencontres || [], nom = id => { const q = (e.equipes || []).find(x => String(x.id) === String(id)); return q ? q.nom : ''; };
  let h = eqLbl('Tableau');
  if (!R.length) return h + '<div class="eq-carte"><p class="mute" style="margin:0">Le tableau sera tiré au sort par l’administration à la fin des inscriptions.</p>'
    + (AG.pub.admin ? '<button class="btn" type="button" data-act="ag-tirer" data-id="' + e.id + '"' + ((e.equipes || []).length < 2 ? ' disabled' : '') + '>Tirer le tableau au sort</button>' : '') + '</div>';
  const n1 = R.filter(r => r.tour === 1).length; let T = 1; while (Math.pow(2, T - 1) < n1) T++;
  const titreTour = t => t === T ? 'Finale' : t === T - 1 ? 'Demi-finales' : t === T - 2 ? 'Quarts de finale' : 'Tour ' + t;
  for (let t = 1; t <= T; t++) {
    const nb = Math.ceil(n1 / Math.pow(2, t - 1));
    h += '<div class="eq-carte">' + eqLbl(titreTour(t), t === T ? 'g' : '');
    for (let o = 1; o <= nb; o++) {
      const r = R.find(x => x.tour === t && x.ordre === o) || {}, seul = t === 1 && r.a && !r.b;
      const cote = id => id ? '<span class="' + (r.vainqueur && String(r.vainqueur) === String(id) ? 'vert ag-gagne' : r.vainqueur ? 'mute' : '') + '">' + esc(nom(id) || 'Équipe retirée') + '</span>' : '<span class="mute">' + (seul ? '—' : 'À venir') + '</span>';
      h += '<div class="ag-renc">' + cote(r.a) + '<span class="mute small">' + (seul ? 'qualifiée d’office' : r.score ? esc(r.score) : 'contre') + '</span>' + cote(r.b) + '</div>'
        + (AG.pub.admin && r.id && r.a && r.b ? '<button class="btn-contour sm" type="button" data-act="ag-resultat" data-id="' + r.id + '" data-e="' + e.id + '">' + (r.vainqueur ? 'Modifier le résultat' : 'Noter le résultat') + '</button>' : '');
    }
    h += '</div>';
  }
  const fin = R.find(x => x.tour === T && x.ordre === 1);
  if (fin && fin.vainqueur) h += '<div class="eq-carte vert">' + eqLbl('Vainqueur', 'g') + '<p class="eq-adv" style="font-size:24px">' + esc(nom(fin.vainqueur)) + '</p></div>';
  if (AG.pub.admin && !R.some(r => r.tour === 1 && r.b && r.vainqueur)) h += '<button class="btn-contour" type="button" data-act="ag-tirer" data-id="' + e.id + '">Tirer à nouveau</button>';
  return h;
}
function agGestion(e) {
  const l = e.inscrits || [], nomQ = id => { const q = (e.equipes || []).find(x => String(x.id) === String(id)); return q ? q.nom : ''; };
  return '<div class="eq-carte rouge"><div class="eq-ligne">' + eqLbl('Gestion', 'r') + eqTag('L’administration seule', 'r') + '</div>'
    + (e.retire_le ? '' : '<a class="btn" href="#agenda-modifier-' + e.id + '">Modifier l’événement</a><button class="btn-contour" type="button" data-act="ag-retirer" data-id="' + e.id + '">Annuler l’événement</button>')
    + eqLbl('Vignette de partage') + (e.vignette ? '<img class="ag-vignette" src="' + esc(agAffiche(e.vignette)) + '" alt="Vignette de « ' + esc(e.titre) + ' »" loading="lazy">' : '<p class="mute small" style="margin:0">Pas encore de vignette pour cet événement.</p>')
    + (e.retire_le ? '' : '<button class="btn-contour sm" type="button" data-act="ag-vignette" data-id="' + e.id + '">' + (e.vignette ? 'Refaire la vignette' : 'Créer la vignette') + '</button>')
    + eqLbl('Inscrits · ' + l.length) + (l.length ? l.map(m => '<div class="eq-ligne eq-li"><span><b>' + esc(m.nom_gamer) + '</b><span class="mute small"> · ' + esc(matTxt(m.matricule)) + (m.equipe_id ? ' · ' + esc(nomQ(m.equipe_id)) : '') + '</span></span>'
      + (e.retire_le ? '' : '<button class="btn-contour sm" type="button" data-act="ag-retirer-inscrit" data-id="' + e.id + '" data-m="' + m.membre_id + '" data-n="' + esc(m.nom_gamer) + '">Retirer</button>') + '</div>').join('') : '<p class="mute small" style="margin:0">Personne pour le moment.</p>')
    + '<p class="mute small" style="margin:0">Un inscrit retiré, un changement d’heure' + (e.type === 'rencontre' ? ' ou de lieu' : '') + ' ou une annulation : les membres concernés reçoivent une notification.</p></div>';
}
// ---- Formulaire de Katana : nouvel événement ou modification ----
function agVueForm(id) {
  if (!AG.pub.admin) return note('Réservé à l’administration.', 'a');
  const e = id ? agEvt(id) : null; if (id && !e) return note('Événement introuvable.', 'a');
  const k = e ? Object.keys(AG_TYPES).find(x => AG_TYPES[x][0] === e.activite && AG_TYPES[x][1] === e.type) : 'ext';
  const loc = e ? isoLoc(e.debut) : '', fin = e && e.inscription_fin ? isoLoc(e.inscription_fin) : '';
  const champ = (cls, lab, html) => '<div class="' + cls + '"><label class="lab" for="' + html.match(/id="([^"]+)"/)[1] + '">' + lab + '</label>' + html + '</div>';
  return '<div class="eq-tete">' + eqTag('L’administration seule', 'r') + '<h1 class="eq-h1">' + (e ? 'Modifier l’événement' : 'Nouvel événement') + '</h1><p class="mute">Visible par tout le monde dans l’Agenda dès l’enregistrement. Heure de Madagascar.</p></div>'
    + '<div class="eq-carte" id="ag-form">'
    + champ('', 'Activité', '<select id="ag-type"' + (e ? ' disabled' : '') + '><option value="ext"' + (k === 'ext' ? ' selected' : '') + '>Opérations · Extraction (rendez-vous)</option><option value="soi"' + (k === 'soi' ? ' selected' : '') + '>Détonation · soirée</option><option value="tou"' + (k === 'tou' ? ' selected' : '') + '>Détonation · mini-tournoi</option><option value="ren"' + (k === 'ren' ? ' selected' : '') + '>Rencontres · en vrai</option></select>')
    + champ('', 'Titre', '<input id="ag-titre" type="text" maxlength="100" value="' + esc(e ? e.titre : '') + '">')
    + '<div class="grid-f">' + champ('', 'Date', '<input id="ag-date" type="date" value="' + esc(loc.slice(0, 10)) + '">') + champ('', '<span id="ag-lab-h">Heure</span>', '<input id="ag-heure" type="time" value="' + esc(loc.slice(11, 16)) + '">') + '</div>'
    + champ('ag-p-jeu', 'Rendez-vous : combien de minutes avant ? (facultatif)', '<input id="ag-rdv" type="number" inputmode="numeric" min="0" max="240" value="' + esc(e && e.rdv_min != null ? String(e.rdv_min) : (e ? '' : '10')) + '">')
    + champ('ag-p-jeu', '<span id="ag-lab-c">Carte</span> (facultatif)', '<input id="ag-carte" type="text" maxlength="100" value="' + esc(e && e.carte ? e.carte : '') + '">')
    + champ('ag-p-jeu', 'Paramètres (facultatif)', '<input id="ag-param" type="text" maxlength="100" value="' + esc(e && e.parametres ? e.parametres : '') + '" placeholder="Exemple : difficulté, mode, règles">')
    + champ('ag-p-taille', '<span id="ag-lab-t">Joueurs par squad</span>', '<input id="ag-taille" type="number" inputmode="numeric" min="1" max="10" value="' + esc(e && e.taille_equipe ? String(e.taille_equipe) : '3') + '">')
    + champ('ag-p-ren', 'Lieu (visible par tous)', '<input id="ag-lieu" type="text" maxlength="100" value="' + esc(e && e.lieu ? e.lieu : '') + '" placeholder="Exemple : Antananarivo, Analakely">')
    + champ('ag-p-ren', 'Adresse exacte (montrée aux inscrits seulement, facultatif)', '<input id="ag-adresse" type="text" maxlength="100" value="' + esc(e && e.adresse ? e.adresse : '') + '">')
    + '<div class="ag-p-ren"><label class="lab" for="ag-affiche">Affiche ou photo du lieu (facultatif)</label>'
      + (e && e.affiche ? '<img class="ag-affiche-mini" src="' + esc(agAffiche(e.affiche)) + '" alt="Affiche actuelle"><label class="coche"><input type="checkbox" id="ag-affiche-retirer"><span>Retirer l’affiche</span></label>' : '')
      + '<input id="ag-affiche" type="file" accept="image/*"><p class="mute small" style="margin:4px 0 0">Visible par tout le monde, visiteurs compris : évite une photo qui montre l’adresse exacte. Image réduite avant l’envoi.</p></div>'
    + champ('ag-p-ren', 'Participation', '<input id="ag-part" type="text" maxlength="100" value="' + esc(e ? (e.participation || '') : 'Gratuit') + '" placeholder="Exemple : Gratuit, ou 5 000 Ar">')
    + champ('ag-p-ren', 'Nombre de places (facultatif : vide = sans limite)', '<input id="ag-places-r" type="number" inputmode="numeric" min="2" max="500" value="' + esc(e && e.type === 'rencontre' && e.places ? String(e.places) : '') + '">')
    + champ('ag-p-tou', 'Nombre d’équipes au plus', '<input id="ag-places" type="number" inputmode="numeric" min="2" max="64" value="' + esc(e && e.places ? String(e.places) : '8') + '">')
    + champ('ag-p-tou', 'Format', '<input id="ag-format" type="text" maxlength="100" value="' + esc(e && e.format ? e.format : 'Élimination directe') + '" placeholder="Exemple : élimination directe, BO1">')
    + '<label class="coche"><input type="checkbox" id="ag-insc"' + (!e || e.inscriptions ? ' checked' : '') + '><span>Inscriptions sur le site</span></label>'
    + '<div class="grid-f ag-p-insc">' + champ('', 'Fin des inscriptions : date (facultatif)', '<input id="ag-fin-d" type="date" value="' + esc(fin.slice(0, 10)) + '">') + champ('', 'Heure', '<input id="ag-fin-h" type="time" value="' + esc(fin.slice(11, 16)) + '">') + '</div>'
    + champ('', 'Description (facultatif)', '<textarea id="ag-desc" rows="4" maxlength="2000">' + esc(e && e.description ? e.description : '') + '</textarea>')
    + '</div><div id="ag-err" class="err" role="alert"></div><button class="btn" type="button" data-act="ag-enregistrer" data-id="' + esc(id || '') + '">Enregistrer</button>'
    + '<p class="mute small">Sans date de fin, les inscriptions ferment à l’heure du début. ' + (e ? 'Si tu changes la date ou l’heure, les inscrits sont prévenus.' : 'Les membres s’inscrivent depuis la page de l’événement.') + '</p>';
}
function agMajForm() {
  const t = v('ag-type'); if (!t) return;
  $$('.ag-p-tou').forEach(x => { x.hidden = t !== 'tou'; });
  $$('.ag-p-ren').forEach(x => { x.hidden = t !== 'ren'; });
  $$('.ag-p-jeu').forEach(x => { x.hidden = t === 'ren'; });
  const ta = $('.ag-p-taille'); if (ta) ta.hidden = t === 'soi' || t === 'ren';
  const fi = $('.ag-p-insc'), ins = $('#ag-insc'); if (fi && ins) fi.hidden = !ins.checked;
  $('#ag-lab-h').textContent = t === 'ext' ? 'Heure du lancement du matchmaking' : 'Heure du début';
  $('#ag-lab-t').textContent = t === 'tou' ? 'Joueurs par équipe' : 'Joueurs par squad';
  $('#ag-lab-c').textContent = t === 'tou' ? 'Cartes' : 'Carte';
  const ti = $('#ag-titre'); if (ti) ti.placeholder = t === 'ext' ? 'Rendez-vous Extraction' : t === 'soi' ? 'Soirée Détonation' : t === 'ren' ? 'Fête de fin d’année DFMM' : 'Mini-tournoi 5 contre 5';
}
document.addEventListener('change', e => { if (e.target.id === 'ag-type' || e.target.id === 'ag-insc') agMajForm(); });
// ---- Actions ----
const agAgir = async (b, fn, ok) => {
  if (b) b.disabled = true;
  const { error } = await fn();
  if (b && b.isConnected) b.disabled = false;
  if (error) { toast(erreurRpc(error), true); return false; }
  if (ok) toast(ok);
  agRecharger(); return true;
};
ACTIONS['ag-participer'] = b => agAgir(b, () => SB.rpc('agenda_participer', { p_evt: Number(b.dataset.id), p_oui: b.dataset.oui === '1' }), b.dataset.oui === '1' ? 'Tu es inscrit.' : 'Tu n’es plus inscrit.');
ACTIONS['ag-creer'] = b => {
  const nom = v('ag-nom'); if (!nom) { toast('Donne un nom.', true); return; }
  return agAgir(b, () => SB.rpc('agenda_creer_equipe', { p_evt: Number(b.dataset.id), p_nom: nom }), 'C’est fait : tu en es le chef.');
};
ACTIONS['ag-rejoindre'] = b => agAgir(b, () => SB.rpc('agenda_rejoindre_equipe', { p_equipe: Number(b.dataset.id) }), 'Tu as rejoint.');
ACTIONS['ag-quitter'] = b => agAgir(b, () => SB.rpc('agenda_quitter_equipe', { p_evt: Number(b.dataset.id) }), 'C’est fait.');
ACTIONS['ag-tirer'] = b => {
  const e = agEvt(b.dataset.id); if (!e) return;
  modal('Tirer le tableau au sort', '<p>' + esc(agNb((e.equipes || []).length, 'équipe inscrite', 'équipes inscrites')) + ' : les rencontres du premier tour sont tirées au sort. Avec un nombre impair, une équipe passe directement au tour suivant.</p>'
    + note('Tant qu’aucun résultat n’est noté, tu peux tirer à nouveau. Ensuite, les équipes ne peuvent plus quitter ni rejoindre le tournoi.', 'a'),
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Tirer au sort', onClick: () => agAgir(null, () => SB.rpc('agenda_tableau_generer', { p_evt: e.id }), 'Tableau tiré au sort.') }]);
};
ACTIONS['ag-resultat'] = b => {
  const e = agEvt(b.dataset.e), r = e && (e.rencontres || []).find(x => String(x.id) === b.dataset.id); if (!r) return;
  const nom = id => { const q = (e.equipes || []).find(x => String(x.id) === String(id)); return q ? q.nom : '—'; };
  const choix = id => '<label class="coche"><input type="radio" name="ag-v" value="' + id + '"' + (String(r.vainqueur) === String(id) ? ' checked' : '') + '><span>' + esc(nom(id)) + ' gagne</span></label>';
  const btns = [{ label: 'Annuler', cls: 'ghost' }];
  if (r.vainqueur) btns.push({ label: 'Effacer le résultat', cls: 'ghost', onClick: () => agAgir(null, () => SB.rpc('agenda_resultat', { p_rencontre: r.id, p_vainqueur: null, p_score: null }), 'Résultat effacé.') });
  btns.push({ label: 'Enregistrer', onClick: () => {
    const x = $('input[name="ag-v"]:checked'); if (!x) { toast('Choisis le vainqueur.', true); return false; }
    return agAgir(null, () => SB.rpc('agenda_resultat', { p_rencontre: r.id, p_vainqueur: Number(x.value), p_score: v('ag-score') || null }), 'Résultat noté : le vainqueur passe au tour suivant.');
  } });
  modal('Résultat · ' + nom(r.a) + ' contre ' + nom(r.b), choix(r.a) + choix(r.b) + '<label class="lab" for="ag-score">Score (facultatif)</label><input id="ag-score" type="text" maxlength="30" value="' + esc(r.score || '') + '" placeholder="Exemple : 2-1">', btns);
};
ACTIONS['ag-retirer'] = b => {
  const e = agEvt(b.dataset.id); if (!e) return;
  modal('Annuler l’événement', '<p><b>' + esc(e.titre) + '</b> · ' + esc(eqQuand(e.debut)) + '</p>' + note('L’événement reste visible comme « Annulé » pour toi seul ; il disparaît de l’agenda public. Les ' + agNb(Number(e.nb_inscrits || 0), 'inscrit est prévenu', 'inscrits sont prévenus') + ' par une notification, avec le motif.', 'a')
    + '<label class="lab" for="ag-motif">Motif (facultatif)</label><input id="ag-motif" type="text" maxlength="100" placeholder="Exemple : serveurs du jeu en panne">',
    [{ label: 'Retour', cls: 'ghost' }, { label: 'Annuler l’événement', cls: 'danger', onClick: () => agAgir(null, () => SB.from('agenda_evenements').update({ retire_le: new Date().toISOString(), motif_retrait: v('ag-motif') || null }).eq('id', e.id), 'Événement annulé, inscrits prévenus.') }]);
};
ACTIONS['ag-retirer-inscrit'] = b => {
  modal('Retirer ' + b.dataset.n, '<p>Il quitte l’événement (et son squad ou son équipe). Il est prévenu par une notification, avec le motif.</p><label class="lab" for="ag-motif-i">Motif (facultatif)</label><input id="ag-motif-i" type="text" maxlength="100">',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Retirer', cls: 'danger', onClick: () => agAgir(null, () => SB.rpc('agenda_retirer_inscrit', { p_evt: Number(b.dataset.id), p_membre: Number(b.dataset.m), p_motif: v('ag-motif-i') || null }), 'Inscrit retiré et prévenu.') }]);
};
ACTIONS['ag-enregistrer'] = async b => {
  const err = $('#ag-err'); err.textContent = '';
  const k = v('ag-type'), ty = AG_TYPES[k], id = b.dataset.id ? Number(b.dataset.id) : null;
  const d = v('ag-date'), hh = v('ag-heure'), fd = v('ag-fin-d'), fh = v('ag-fin-h'), ins = $('#ag-insc').checked;
  const nb = x => x === '' ? null : Number(x), ren = k === 'ren', taille = nb(v('ag-taille')), places = nb(v(ren ? 'ag-places-r' : 'ag-places')), rdv = ren ? null : nb(v('ag-rdv'));
  const faux = t => { err.textContent = t; };
  if (!ty) return faux('Choisis l’activité.');
  if (!v('ag-titre')) return faux('Le titre est obligatoire.');
  if (!d || !hh) return faux('Date et heure obligatoires.');
  if (rdv != null && !(rdv >= 0 && rdv <= 240)) return faux('Rendez-vous : entre 0 et 240 minutes avant.');
  if (k !== 'soi' && !ren && !(taille >= 1 && taille <= 10)) return faux('Joueurs par ' + (k === 'tou' ? 'équipe' : 'squad') + ' : entre 1 et 10.');
  if (k === 'tou' && !(places >= 2 && places <= 64)) return faux('Nombre d’équipes : entre 2 et 64.');
  if (ren && places != null && !(Number.isInteger(places) && places >= 2 && places <= 500)) return faux('Nombre de places : entre 2 et 500, ou vide pour sans limite.');
  if (ins && (fd || fh) && !(fd && fh)) return faux('Fin des inscriptions : remplis la date et l’heure, ou aucune des deux.');
  const debut = locISO(d + 'T' + hh), fin = ins && fd && fh ? locISO(fd + 'T' + fh) : null;
  if (!debut) return faux('Date ou heure invalide.');
  if (fin && new Date(fin) > new Date(debut)) return faux('La fin des inscriptions doit être avant le début.');
  if (!id && new Date(debut).getTime() < Date.now()) return faux('Cette date est déjà passée.');
  const fic = ren && $('#ag-affiche') && $('#ag-affiche').files[0], retirer = ren && $('#ag-affiche-retirer') && $('#ag-affiche-retirer').checked;
  if (fic && !/^image\//.test(fic.type)) return faux('L’affiche doit être une image.');
  const row = { titre: v('ag-titre'), debut, rdv_min: rdv, carte: ren ? null : v('ag-carte') || null, parametres: ren ? null : v('ag-param') || null, description: v('ag-desc') || null,
    lieu: ren ? v('ag-lieu') || null : null, adresse: ren ? v('ag-adresse') || null : null, participation: ren ? v('ag-part') || null : null,
    taille_equipe: k === 'soi' || ren ? null : taille, places: k === 'tou' || ren ? places : null, format: k === 'tou' ? (v('ag-format') || null) : null, inscriptions: ins, inscription_fin: fin };
  if (!id) { row.activite = ty[0]; row.type = ty[1]; } else row.modifie_le = new Date().toISOString();
  b.disabled = true;
  // Affiche (migration 0043) : envoyée avant l'enregistrement ; l'ancienne est supprimée seulement après.
  const ancienne = id && agEvt(id) ? agEvt(id).affiche || null : null; let nouvelle = null;
  if (fic) {
    try {
      const img = await reduireImage(fic, 1280, 0.82);
      if (img.size > 2097152) { b.disabled = false; return faux('Image trop lourde même réduite (2 Mo au plus).'); }
      nouvelle = 'e-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
      const up = await SB.storage.from('affiches').upload(nouvelle, img, { contentType: 'image/jpeg' });
      if (up.error) { b.disabled = false; return faux('Envoi de l’affiche impossible : ' + up.error.message); }
    } catch (x) { b.disabled = false; return faux('Image illisible : choisis une photo JPEG ou PNG.'); }
  }
  if (ren && (nouvelle || retirer)) row.affiche = nouvelle;
  const q = id ? SB.from('agenda_evenements').update(row).eq('id', id).select('id').single() : SB.from('agenda_evenements').insert(row).select('id').single();
  const { data, error } = await q;
  b.disabled = false;
  if (error) { if (nouvelle) SB.storage.from('affiches').remove([nouvelle]); return faux(erreurRpc(error)); }
  if (ancienne && 'affiche' in row && row.affiche !== ancienne) SB.storage.from('affiches').remove([ancienne]);
  // Vignette de partage (migration 0047) : refaite à chaque enregistrement ; un échec n'empêche pas l'enregistrement.
  const avant = id ? agEvt(id) : null;
  const vigOk = await agMajVignette({ ...row, id: id || data.id, activite: row.activite || (avant && avant.activite), lieu: row.lieu }, avant ? avant.vignette || null : null);
  if (!vigOk) toast((id ? 'Événement modifié' : 'Événement publié') + ', mais la vignette de partage n’a pas pu être créée : bouton « Créer la vignette » dans la gestion.', true);
  else toast(id ? 'Événement modifié.' : 'Événement publié dans l’agenda.');
  AG.pub = null; location.hash = '#agenda-e-' + (id || data.id);
};

// =====================================================================
// Discussions (DFMM Community, étape 4, migration 0037)
// Groupes pour tous, réservés et temporaires ; messages relus toutes les 8 secondes tant que la discussion est ouverte.
// =====================================================================
const DI = { liste: null, err: '', prom: null, qui: '', fil: null, cle: '', dernier: 0, minuterie: null, envoi: false, lu: 0, fils: {}, recharge: '' };
const DI_CAT = { tous: 'Pour tous', reserve: 'Réservés', clan: 'Mon clan', temporaire: 'Groupes temporaires' };
const diQui = () => (SESSION && SESSION.user && SESSION.user.id) || '';
function diHeure(iso) {
  const l = isoLoc(iso); if (!l) return '';
  const auj = isoLoc(new Date().toISOString()).slice(0, 10);
  return (l.slice(0, 10) === auj ? '' : l.slice(8, 10) + '/' + l.slice(5, 7) + ' ') + l.slice(11, 16);
}
async function chargerDiscussions() {
  DI.lu = Date.now();
  if (!SB || !SESSION) { DI.liste = null; return; }
  const [{ data, error }] = SESSION_HORS ? [{ error: { message: SANS_INTERNET } }] : await Promise.all([avecDelai(SB.rpc('discussions_liste'), persoLire('discussions')), chargerBriefing()]);
  DI.qui = diQui();
  if (error || !data) {
    const c = persoLire('discussions');
    if (c && c.v.liste) { DI.liste = c.v.liste; DI.err = ''; diCopieFils(); horsConnexion('discussions', c.t); return; }
    DI.liste = null; DI.err = 'Lecture des discussions impossible' + (error ? ' : ' + erreurRpc(error) : '.'); return;
  }
  DI.liste = data; DI.err = ''; diSauver(); connexionRetrouvee('discussions'); bulleListe();
}
// Copie des discussions sur l'appareil (session 5 de l'application) : liste et 50 derniers messages de chaque discussion ouverte.
function diSauver() {
  const c = DI.liste ? null : persoLire('discussions'), liste = DI.liste || (c && c.v.liste) || null, fils = {};
  Object.keys(DI.fils).forEach(k => {
    const f = DI.fils[k], m = f.messages || [];
    fils[k] = m.length > PERSO_MSG_MAX ? Object.assign({}, f, { messages: m.slice(-PERSO_MSG_MAX), plus_anciens: true }) : f;
  });
  persoGarder('discussions', { liste, fils });
}
function diCopieFils() {
  const c = persoLire('discussions'); if (!c) return;
  Object.keys(c.v.fils || {}).forEach(k => { if (!DI.fils[k]) DI.fils[k] = c.v.fils[k]; });
}
// Liste des joueurs (migration 0062, demande de Katana du 20/12/2026) : membres validés, réservée aux membres connectés.
// UID affiché seulement si le joueur l'a choisi dans Mon compte (« Afficher mon UID aux membres »).
const LJ = { liste: null, err: '', prom: null, filtre: '' };
function chargerListeJoueurs() {
  if (!LJ.prom) LJ.prom = Promise.all([SB.rpc('liste_joueurs'),
    ADMIN || PARAM.clans_actifs === true ? SB.rpc('logos_clans',{ p_profils:true }) : null
  ]).then(([{ data, error }, profils]) => {
    LJ.prom = null;
    if (error || !Array.isArray(data)) { if (!LJ.liste) LJ.err = 'Lecture de la liste impossible' + (error ? ' : ' + erreurRpc(error) : '.'); }
    else LJ.liste = data.map(j => ({ ...j, clan:profils?.data?.[matTxt(j.matricule)] }));
    if (UI.vue === 'discussions' && UI.diSous === 'joueurs' && !saisieDans($('#di-zone'))) rendreListeJoueurs($('#di-zone'));
  });
}
function rendreListeJoueurs(z) {
  const retour = '<a class="cm-retour" href="#discussions">‹ Discussions</a>';
  if (!PRET || !SB) { z.innerHTML = retour + '<p class="mute attente" role="status"><span>Chargement de la liste des joueurs…</span></p>'; return; }
  if (!LJ.liste && !LJ.err) {
    z.innerHTML = retour + '<p class="mute attente" role="status"><span>Chargement de la liste des joueurs…</span></p>';
    chargerListeJoueurs();
    return;
  }
  if (LJ.err) { z.innerHTML = retour + note(esc(LJ.err), 'r'); LJ.err = ''; return; }
  z.innerHTML = retour + '<div class="eq-tete">' + eqTag('Membres', 'g') + '<h1 class="eq-h1">Liste des joueurs</h1><p class="mute">Les ' + LJ.liste.length + ' membres inscrits, par matricule. Touche « Copier » pour copier le pseudo exact et l’inviter en jeu. L’UID n’apparaît que si le joueur l’a choisi dans Mon compte.</p></div>'
    + '<input type="search" id="lj-filtre" class="lj-filtre" placeholder="Pseudo, alias, matricule…" aria-label="Filtrer la liste des joueurs" autocomplete="off" value="' + esc(LJ.filtre) + '">'
    + '<div id="lj-liste" class="lj-liste"></div>';
  afficherListeJoueurs();
}
function afficherListeJoueurs() {
  const b = $('#lj-liste'); if (!b || !LJ.liste) return;
  const n = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const f = n(LJ.filtre);
  const l = LJ.liste.filter(j => !f || n(j.nom).includes(f) || n(j.alias).includes(f) || n(matTxt(j.matricule)).includes(f) || String(j.matricule) === f || (j.comptes || []).some(c => n(c.pseudo).includes(f)));
  b.innerHTML = l.length ? l.map(j => '<article class="lj-joueur"><header><b>' + esc(j.nom) + '</b><span class="puce-mat">' + matTxt(j.matricule) + '</span>' + (j.suspendu ? eqTag('Suspendu', 'r') : '') + '</header>'
    + (aliasDiff(j.alias, j.nom) ? '<p class="dim small" style="margin:0">Alias : ' + esc(j.alias) + '</p>' : '')
    + ((j.comptes || []).length ? (j.comptes || []).map(c => '<div class="lj-compte"><span>' + logoProfil(j.clan) + '<span class="lj-pseudo">' + esc(c.pseudo) + '</span>' + (c.actif ? '' : ' <span class="dim small">2e compte</span>') + (c.uid ? '<span class="dim small" style="display:block">UID ' + esc(c.uid) + '</span>' : '') + '</span>'
      + '<span class="lj-btns"><button type="button" class="btn sm ghost" data-act="copier" data-v="' + esc(c.pseudo) + '" aria-label="Copier le pseudo ' + esc(c.pseudo) + '">Copier</button>'
      + (c.uid ? '<button type="button" class="btn sm ghost" data-act="copier" data-v="' + esc(c.uid) + '" aria-label="Copier l’UID de ' + esc(c.pseudo) + '">UID</button>' : '') + '</span></div>').join('')
      : '<p class="dim small" style="margin:0">Aucun compte de jeu.</p>') + '</article>').join('')
    : '<p class="mute">Aucun joueur ne correspond.</p>';
}
document.addEventListener('input', e => { if (e.target && e.target.id === 'lj-filtre') { LJ.filtre = e.target.value; afficherListeJoueurs(); } });
document.addEventListener('change', async e => {
  if (!e.target || e.target.id !== 'cm-uid-public') return;
  const cb = e.target, val = cb.checked; cb.disabled = true;
  const { error } = await SB.rpc('regler_uid_public', { p_public: val });
  cb.disabled = false;
  if (error) { cb.checked = !val; toast(erreurRpc(error), true); return; }
  if (DOS && DOS.m) DOS.m.uid_public = val;
  LJ.liste = null;
  toast(val ? 'Ton UID est visible par les membres dans la liste des joueurs.' : 'Ton UID est caché de la liste des joueurs.');
});
function diArreter() { if (DI.minuterie) { clearInterval(DI.minuterie); DI.minuterie = null; } }
function rendreDiscussions() {
  const z = $('#di-zone'); if (!z) return;
  if (DI.qui !== diQui()) { DI.liste = null; DI.fil = null; DI.fils = {}; DI.qui = diQui(); LJ.liste = null; LJ.filtre = ''; }
  if (!SESSION) {
    diArreter();
    z.innerHTML = '<div class="eq-tete">' + eqTag('Discussions', 'g') + '<h1 class="eq-h1">Discussions</h1><p class="mute">Les groupes de messages de la communauté : pour tous, réservés, ou temporaires pour un match ou un rendez-vous.</p></div>'
      + '<div class="eq-carte"><p style="margin:0">Les discussions sont réservées aux membres connectés.</p><div class="eq-2btn"><a class="btn" href="#compte">Se connecter</a><a class="btn-contour" href="#inscription">Rejoindre DFMM</a></div></div>';
    return;
  }
  const s = UI.diSous || '';
  if (s === 'joueurs') { diArreter(); DI.cle = ''; return rendreListeJoueurs(z); }
  if (s) return rendreDiscFil(z, s);
  diArreter(); DI.cle = '';
  if (PRET && !DI.liste && !DI.err && !DI.prom) {   // copie de l'appareil affichée tout de suite, puis relue (session 5 de l'application)
    const c = persoLire('discussions');
    if (c && c.v.liste) { DI.liste = c.v.liste; DI.qui = diQui(); diCopieFils(); rafraichirEnFond(DI, 'liste', chargerDiscussions, 'discussions', rendreDiscussions, '#di-zone'); }
  }
  if (!PRET || (!DI.liste && !DI.err)) {
    z.innerHTML = '<p class="mute attente" role="status"><span>Chargement des discussions…</span></p>';
    if (PRET && !DI.prom) DI.prom = chargerDiscussions().then(() => { DI.prom = null; if (UI.vue === 'discussions' && !UI.diSous) rendreDiscussions(); });
    return;
  }
  if (DI.err) { z.innerHTML = note(esc(DI.err), 'r'); DI.err = ''; return; }
  const L0 = DI.liste;
  let h = '<div class="eq-tete">' + eqTag('Discussions', 'g') + '<h1 class="eq-h1">Discussions</h1><p class="mute">Chaque discussion est réservée aux personnes qui y ont accès. L’administration peut lire les discussions du site, sauf celles des clans, pour lesquelles les mêmes règles d’accès s’appliquent à tous. Les discussions des clans figurent dans sa sauvegarde privée. Voir le <a href="#reglement" data-act="voir-donnees">chapitre 13</a> du règlement.</p></div>';
  if (!L0.ouvertes) h += note('Discussions en lecture seule pour le moment : seule l’administration peut écrire.', 'a');
  // Salle de briefing (migration 0045) : Katana, et les membres invités à une séance ouverte.
  const brS = BR.liste ? (BR.liste.seances || []).filter(x => BR.liste.admin ? x.statut === 'ouverte' : true) : [];
  if (BR.liste && (BR.liste.admin || brS.length)) {
    const statut = brS.length ? brS.length + (brS.length > 1 ? ' séances ouvertes' : ' séance ouverte') : 'Réservé';
    h += '<a class="eq-carte di-grp di-salon di-briefing" href="#briefing">'
      + '<span class="di-embleme">' + diIcone('briefing') + '</span><span class="di-info">'
      + '<span class="eq-ligne"><b>Salle de briefing</b>' + eqTag(statut) + '</span>'
      + '<span class="mute small">Voix, carte du jeu et dessins en direct · sur invitation de l’administration</span></span></a>';
  }
  h += '<a class="eq-carte di-grp di-salon di-joueurs" href="#discussions-joueurs">'
    + '<span class="di-embleme">' + diIcone('joueurs') + '</span><span class="di-info">'
    + '<span class="eq-ligne"><b>Liste des joueurs</b>' + eqTag('Membres') + '</span>'
    + '<span class="mute small">Pseudos en jeu des membres, à copier pour les inviter</span></span></a>';
  ['tous', 'reserve', 'clan', 'temporaire'].forEach(c => {
    const g = (L0.groupes || []).filter(x => x.categorie === c);
    if (!g.length) return;
    h += '<section class="di-section"><h2 class="eq-lbl">' + diIcone(c) + DI_CAT[c] + '</h2>'
      + g.map(groupe => diCarteGroupe(groupe)).join('') + '</section>';
  });
  z.innerHTML = h;
}
const DI_ICONES = {
  joueurs: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21c.8-4 3.6-6 7-6s6.2 2 7 6 M16 3.5a4 4 0 0 1 0 7.5 M18 15c2 .7 3.4 2.6 4 6',
  briefing: 'M9 5a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z M5 10a7 7 0 0 0 14 0 M12 17v5 M8 22h8',
  tous: 'M3 4h18v13H9l-6 4z M8 10h.1m4 0h.1m4 0h.1',
  reserve: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  temporaire: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
  league: 'M6 3h12v6a6 6 0 0 1-12 0z M6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10',
  equipe: 'M12 2l9 3v6q0 6-9 11-9-5-9-11V5z M12 7l1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z',
  commandants: 'M4 9l8-5 8 5v4l-8-5-8 5z M4 17l8-5 8 5v4l-8-5-8 5z',
  agenda: 'M3 5h18v16H3z M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5',
  clan: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z M8 12h8 M12 8v8'
};
function diIcone(type) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + DI_ICONES[type] + '"/></svg>';
}
function diCarteGroupe(g, accueil = false) {
  const d = g.dernier;
  const type = g.categorie === 'temporaire' ? 'agenda' : g.categorie === 'clan' ? 'clan' : g.cle;
  const statut = g.ferme ? eqTag('Fermé', 'r')
    : accueil && g.categorie === 'reserve' ? eqTag('Réservé')
    : accueil && g.categorie === 'temporaire' ? eqTag('Temporaire', 'r') : '';
  const image = type === 'general' ? '<img src="icons/logo-entete.webp" alt="">' : diIcone(type);
  const tag = g.non_lus > 0 ? eqTag(g.non_lus + (g.non_lus > 1 ? ' nouveaux' : ' nouveau'), 'g') : '';
  return '<a class="eq-carte di-grp di-salon di-' + esc(type) + (tag ? ' di-nouveau' : '') + '" href="#discussions-' + esc(g.cle) + '">'
    + '<span class="di-embleme">' + image + '</span><span class="di-info">'
    + '<span class="eq-ligne"><b>' + esc(g.titre) + '</b>' + statut + tag + '</span>'
    + '<span class="mute small">' + esc(texteSysteme(g.sous_titre || '')) + '</span>'
    + (d ? '<span class="di-apercu"><span class="di-ext"><strong>' + esc(d.nom) + '</strong> · ' + esc(diContenu(d).texte) + '</span><span>' + esc(diHeure(d.le)) + '</span></span>' : '')
    + '</span></a>';
}
function diBouton(act, titre, chemin, attrs = '') {
  return '<button type="button" class="di-action" data-act="di-' + act + '" title="' + titre + '" aria-label="' + titre + '"' + attrs + '>'
    + icoSvg('<path d="' + chemin + '"/>', 18) + '</button>';
}
// Une réponse ne conserve que la référence. La citation reste limitée au fil chargé.
function diContenu(x) {
  const lien = x.texte.match(/^↪ #(\d+)\n(?=\S)/);
  return { ref: lien ? Number(lien[1]) : 0, texte: lien ? x.texte.slice(lien[0].length) : x.texte };
}
function diCitation(id) {
  const x = DI.fil.messages.find(m => m.id === id);
  return x ? '<b>' + esc(x.moi ? 'Toi' : x.nom) + '</b> ' + esc(diContenu(x).texte) : 'Message supprimé ou non chargé';
}
function diMsg(x) {
  const { ref, texte } = diContenu(x);
  const groupe = GROUPES_PHOTOS.find(([, , codes]) => codes.includes(x.photo_profil));
  const special = x.photo_profil === 'polyvalent' || x.photo_profil === 'commandant';
  const teinte = groupe && x.photo_profil !== 'polyvalent' ? ' style="--profil:' + groupe[1] + '"' : '';
  return '<div class="di-msg' + (x.moi ? ' moi' : '') + (special ? ' di-' + x.photo_profil : '') + '"' + teinte + ' data-mid="' + x.id + '">'
    + '<div class="di-qui">' + imageProfil(x.photo_profil, 26) + '<div class="di-auteur"><strong>' + esc(x.moi ? 'Toi' : x.nom) + '</strong>' + (x.katana ? ' ' + eqTag('L’administration') : '')
    + '<time>' + esc(diHeure(x.le)) + '</time></div><div class="di-actions">'
    + (DI.fil.ecrire ? diBouton('repondre', 'Répondre', 'M10 5 3 12l7 7v-4q7 0 11 5-1-11-11-11z') : '')
    + (DI.fil.ecrire ? diBouton('reagir', 'Réagir', 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 14q4 6 8 0M9 9h.1m5.9 0h.1', ' aria-expanded="false"') : '')
    + diBouton('copier', 'Copier', 'M9 9h12v12H9z M15 6V3H3v12h3')
    + (x.supprimer ? diBouton('supprimer', 'Supprimer', 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7', ' data-id="' + x.id + '"' + (x.moi ? '' : ' data-autre="1"')) : '') + '</div></div>'
    + (ref ? '<button type="button" class="di-citation" data-act="di-original" title="Voir le message d’origine" data-ref="' + ref + '">' + diCitation(ref) + '</button>' : '')
    + '<p>' + esc(texte) + '</p>' + diReacs(x) + '</div>';
}
// Réactions (migration 0059, demande de Katana du 20/12/2026) : une par membre et par message,
// en bas à droite du message avec leur nombre ; toucher la sienne l'enlève.
const DI_REACS = [['rire', '🤣', 'Fou rire'], ['salut', '🫡', 'Salut'], ['colere', '😡', 'En colère'], ['feu', '🔥', 'Feu'],
  ['biere', '🍻', 'Santé'], ['coeur', '♥️', 'Cœur'], ['merci', '🙏', 'Merci']];
function diReacs(x) {
  const r = (x.reactions || []).filter(y => y.n > 0);
  if (!r.length) return '';
  return '<div class="di-reacs">' + r.map(y => {
    const d = DI_REACS.find(z => z[0] === y.c); if (!d) return '';
    const titre = d[2] + ' : ' + y.n + (y.moi ? ' (dont toi)' : '');
    return '<button type="button" class="di-reac' + (y.moi ? ' moi' : '') + '" data-act="di-reac" data-c="' + d[0] + '" title="' + titre + '" aria-label="' + titre + '"'
      + (DI.fil.ecrire ? '' : ' disabled') + '><span>' + d[1] + '</span>' + y.n + '</button>';
  }).join('') + '</div>';
}
function diMajReacs(x) {
  const el = document.querySelector('#di-fil .di-msg[data-mid="' + x.id + '"]'); if (!el) return;
  const ancien = el.querySelector(':scope > .di-reacs'), h = diReacs(x);
  if (ancien) ancien.remove();
  if (h) el.insertAdjacentHTML('beforeend', h);
}
function diFermerReacs() {
  document.querySelectorAll('#di-fil .di-choix').forEach(e => e.remove());
  document.querySelectorAll('#di-fil [data-act="di-reagir"][aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
}
async function diReagir(id, code) {
  const x = DI.fil && DI.fil.messages.find(m => m.id === id);
  if (!x || DI.reagit) return;
  DI.reagit = true;
  const { data, error } = await SB.rpc('discussions_reagir', { p_id: id, p_code: code });
  DI.reagit = false;
  if (error) { toast(erreurRpc(error), true); return; }
  x.reactions = data || [];
  diMajReacs(x);
}
ACTIONS['di-reagir'] = b => {
  const ouvert = b.getAttribute('aria-expanded') === 'true';
  diFermerReacs();
  if (ouvert || !DI.fil.ecrire) return;
  const msg = b.closest('.di-msg');
  const mienne = ((DI.fil.messages.find(m => m.id === Number(msg.dataset.mid)) || {}).reactions || []).find(y => y.moi);
  b.setAttribute('aria-expanded', 'true');
  msg.querySelector('.di-qui').insertAdjacentHTML('afterend', '<div class="di-choix" role="group" aria-label="Choisir une réaction">'
    + DI_REACS.map(d => '<button type="button" data-act="di-choisir" data-c="' + d[0] + '" title="' + d[2] + '" aria-label="' + d[2] + '"'
      + (mienne && mienne.c === d[0] ? ' class="moi" aria-pressed="true"' : '') + '>' + d[1] + '</button>').join('') + '</div>');
};
ACTIONS['di-choisir'] = b => {
  const id = Number(b.closest('.di-msg').dataset.mid);
  diFermerReacs();
  diReagir(id, b.dataset.c);
};
ACTIONS['di-reac'] = b => { if (DI.fil.ecrire) diReagir(Number(b.closest('.di-msg').dataset.mid), b.dataset.c); };
ACTIONS['di-original'] = b => {
  const original = $('#di-fil [data-mid="' + b.dataset.ref + '"]');
  if (!original) { toast('Message supprimé ou non chargé.', true); return; }
  $('#di-recherche').value = ''; diFiltrer();
  original.tabIndex = -1;
  original.focus({ preventScroll: true });
  original.scrollIntoView({ block: 'center' });
};
ACTIONS['di-copier'] = async b => {
  try { await copierTexte(b.closest('.di-msg').querySelector('p').textContent); toast('Message copié.'); }
  catch (_) { toast('Copie impossible. Sélectionne le texte pour le copier.', true); }
};
function diReponse(id) {
  const bloc = $('#di-reponse');
  if (!bloc) return;
  bloc.hidden = !id;
  bloc.dataset.id = id || '';
  bloc.querySelector('.di-citation').innerHTML = id ? diCitation(Number(id)) : '';
}
ACTIONS['di-repondre'] = b => {
  if (!DI.fil.ecrire) return;
  diReponse(b.closest('.di-msg').dataset.mid);
  $('#di-texte').focus();
};
ACTIONS['di-annuler'] = () => { diReponse(); $('#di-texte').focus(); };
ACTIONS['di-emojis'] = b => {
  const liste = $('#di-emojis');
  liste.hidden = !liste.hidden;
  b.setAttribute('aria-expanded', String(!liste.hidden));
};
ACTIONS['di-inserer'] = b => {
  const t = $('#di-texte');
  if (t.value.length - (t.selectionEnd - t.selectionStart) + b.textContent.length > t.maxLength) return;
  t.setRangeText(b.textContent, t.selectionStart, t.selectionEnd, 'end');
  t.focus();
};
function diFiltrer() {
  const champ = $('#di-recherche');
  if (!champ) return;
  const q = champ.value.trim(), trouve = RECH.filtreTexte(q);
  let n = 0;
  for (const el of document.querySelectorAll('#di-fil .di-msg')) {
    el.hidden = !!q && !trouve(el.querySelector('strong').textContent + ' ' + el.querySelector('p').textContent);
    if (!el.hidden) n++;
  }
  $('#di-total').textContent = q ? n + ' résultat' + (n === 1 ? '' : 's') : '';
  if ($('#di-vide')) $('#di-vide').hidden = !!q;
}
// Discussion ouverte depuis l'espace du clan : le lien du haut y ramène.
const retourDisc = () => CL.disc && CL.disc === UI.diSous ? '<a class="cm-retour" href="#compte-clans">‹ ' + titreEspace() + '</a>' : '<a class="cm-retour" href="#discussions">‹ Discussions</a>';
function rendreDiscFil(z, cle) {
  if (DI.cle !== cle) {
    diArreter(); DI.cle = cle;
    // Discussion déjà ouverte : ses messages s'affichent tout de suite, puis sont relus en arrière-plan.
    if (!DI.fils[cle]) diCopieFils();
    DI.fil = DI.fils[cle] || null; DI.dernier = DI.fil ? diDernier(DI.fil) : 0;
    DI.recharge = DI.fil ? cle : '';
  }
  if (!DI.fil) {
    z.innerHTML = retourDisc() + '<p class="mute attente" role="status"><span>Chargement des messages…</span></p>';
    if (!DI.prom) DI.prom = avecDelai(SB.rpc('discussions_lire', { p_cle: cle }), SESSION_HORS).then(({ data, error }) => {
      DI.prom = null;
      if (DI.cle !== cle) return;
      if (error || !data) { z.innerHTML = retourDisc() + note(esc(error ? erreurRpc(error) : 'Discussion introuvable.'), 'r'); return; }
      DI.fil = data; DI.dernier = diDernier(data); diGarder(cle, data); bulleLue(cle);
      if (UI.vue === 'discussions' && UI.diSous === cle) rendreDiscFil(z, cle);
    });
    return;
  }
  const F = DI.fil, brouillon = $('#di-texte') ? $('#di-texte').value : '';
  const recherche = $('#di-recherche')?.value || '', reponse = $('#di-reponse')?.dataset.id;
  const type = F.categorie === 'temporaire' ? 'agenda' : cle;
  let h = retourDisc()
    + '<div class="di-entete di-' + esc(type) + '"><span class="di-embleme">' + (type === 'general' ? '<img src="icons/logo-entete.webp" alt="">' : diIcone(type)) + '</span><div class="eq-tete"><div class="eq-ligne"><h1 class="eq-h1" style="margin:0">' + esc(F.titre) + '</h1>'
    + (F.categorie === 'temporaire' ? eqTag(F.ferme ? 'Fermé' : 'Temporaire', 'r') : F.categorie === 'reserve' ? eqTag('Réservé', 'g') : '') + '</div>'
    + '<p class="mute" style="margin:2px 0 0">' + esc(texteSysteme(F.sous_titre || '')) + '</p></div>'
    + (bulleDispo() ? '<button type="button" class="di-bulle-btn" data-act="di-bulle" aria-label="Ouvrir en bulle" title="Ouvrir en bulle">' + icoSvg('<circle cx="12" cy="12" r="8"/><path d="M15 3h6v6M21 3l-6 6"/>', 20) + '<span>Bulle</span></button>' : '')
    + '</div><div id="di-bulle-info" hidden></div>'
    + '<div class="di-cherche">' + icoSvg('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>', 18)
    + '<input type="search" id="di-recherche" placeholder="Message chargé ou auteur…" aria-label="Rechercher un texte ou un auteur dans les messages chargés"><span id="di-total" role="status"></span></div>';
  if (F.ferme) h += note('Groupe fermé ' + (F.ferme_le ? 'le ' + esc(fDT(isoLoc(F.ferme_le))) : '') + ' : lecture seule. Ses messages sont supprimés ' + esc(String(PARAM.discussions_conservation_jours == null ? 30 : PARAM.discussions_conservation_jours)) + ' jours après la fermeture.', 'a');
  else if (F.ferme_le) h += '<p class="mute small" style="margin:0">Groupe temporaire, fermé le ' + esc(fDT(isoLoc(F.ferme_le))) + '.</p>';
  h += (F.plus_anciens ? '<button type="button" class="btn-contour" data-act="di-anciens">Voir les messages plus anciens</button>' : '')
    + '<div class="di-fil" id="di-fil">' + ((F.messages || []).length ? F.messages.map(diMsg).join('') : '<p class="mute" id="di-vide" style="margin:0">Aucun message pour le moment.</p>') + '</div>';
  if (F.ecrire) h += '<form class="di-form" id="di-form" autocomplete="off"><label for="di-texte" class="sr-only" style="position:absolute;left:-9999px">Message</label>'
    + '<div id="di-reponse" hidden><div class="di-citation"></div>' + diBouton('annuler', 'Annuler la réponse', 'M6 6l12 12M6 18 18 6') + '</div>'
    + '<div id="di-emojis" hidden>' + ['👍','❤️','😂','🔥','👏','🎯','😮','😢','🙏','✅','💪','🎮'].map(e => '<button type="button" data-act="di-inserer">' + e + '</button>').join('') + '</div>'
    + diBouton('emojis', 'Emojis', 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 14q4 6 8 0M9 9h.1m5.9 0h.1', ' aria-expanded="false" aria-controls="di-emojis"')
    + '<textarea id="di-texte" rows="1" maxlength="2000" placeholder="Écrire un message…"></textarea><button type="submit" class="btn" id="di-envoyer" aria-label="Envoyer" title="Envoyer">' + icoSvg('<path d="M3 3l19 9-19 9 3-9zM6 12h15"/>', 21) + '</button></form>';
  else if (!F.ferme) h += note('Lecture seule : seuls les membres actifs non suspendus écrivent ici' + (DI.liste && DI.liste.ouvertes === false ? ' (discussions en lecture seule pour le moment).' : '.'), 'a');
  z.innerHTML = h;
  const champ = $('#di-recherche');
  champ.value = recherche;
  champ.addEventListener('input', diFiltrer);
  diFiltrer();
  diReponse(reponse);
  const t = $('#di-texte'); if (t && brouillon) t.value = brouillon;
  const f = $('#di-fil'); if (f) f.scrollTop = f.scrollHeight;
  const fo = $('#di-form');
  if (fo) {
    fo.addEventListener('submit', e => { e.preventDefault(); diEnvoyer(); });
    t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); diEnvoyer(); } });
  }
  if (!DI.minuterie) DI.minuterie = setInterval(diRelire, 8000);
  if (DI.recharge === cle) { DI.recharge = ''; diRelireTout(cle); }
}
/* « Ouvrir en bulle » (idée de Katana du 21/12/2026, comme Messenger) : application Android seulement (module natif
   « DfmmBulle », app-android/natif/BullePlugin.java), jamais dans la bulle elle-même. La discussion s'ouvre tout de suite
   en bulle si Android le permet ; sinon la notification de la discussion arrive avec son icône de bulle à toucher. */
const bulleDispo = () => DANS_APK && !MODE_BULLE && !!(window.Capacitor && window.Capacitor.nativePromise) && (window.Capacitor.PluginHeaders || []).some(h => h && h.name === 'DfmmBulle');
// Pastille rouge de la bulle (22/12/2026) : la discussion est lue, l'application baisse le nombre ou l'enlève (module « lue »,
// absent des APK plus anciens). Les groupes réservés partagent une seule bulle ; les clans n'en ont pas.
const bulleReste = (tag, reste) => {
  if (!DANS_APK || !(window.Capacitor && window.Capacitor.nativePromise)) return;
  const h = (window.Capacitor.PluginHeaders || []).find(x => x && x.name === 'DfmmBulle');
  if (h && (h.methods || []).some(m => m.name === 'lue')) window.Capacitor.nativePromise('DfmmBulle', 'lue', { tag, reste }).catch(() => {});
};
const diNonLusReserves = () => ((DI.liste && DI.liste.groupes) || []).reduce((n, g) => n + (['tous', 'clan'].includes(g.categorie) || g.ferme ? 0 : g.non_lus || 0), 0);
function bulleLue(cle) {
  const g = ((DI.liste && DI.liste.groupes) || []).find(x => x.cle === cle);
  if (g) g.non_lus = 0;
  if (cle === 'general' || cle === 'league') bulleReste('disc_' + cle, 0);
  else if (g && g.categorie !== 'clan') bulleReste('discussions', diNonLusReserves());
}
function bulleListe() {   // liste relue : discussions peut-être lues sur un autre appareil
  for (const g of DI.liste.groupes || []) if (g.cle === 'general' || g.cle === 'league') bulleReste('disc_' + g.cle, g.non_lus || 0);
  bulleReste('discussions', diNonLusReserves());
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && DI.minuterie) diRelire(); });
// Nouveau message annoncé alors que la discussion est à l'écran : relue tout de suite (application : DfmmMessagingService ; site : sw.js).
window.addEventListener('dfmmMessage', () => { if (DI.minuterie) diRelire(); });
if ('serviceWorker' in navigator && navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.type === 'dfmm-message' && DI.minuterie) diRelire(); });
const BULLE_TEXTES = {
  icone: 'Android demande ton accord une première fois : ouvre la notification « {t} » (glisse du haut de l’écran) et touche sa petite icône de bulle, en bas à droite. Ensuite, « Bulle » l’ouvre directement.',
  refusees: 'Les bulles sont coupées pour l’application. Touche « Autoriser les bulles », choisis « Toutes les conversations peuvent s’afficher en bulle », puis reviens ici.',
  notifications: 'Les notifications de l’application sont coupées : la bulle en a besoin. Active-les dans Mon compte > Notifications, puis réessaie.',
  ancien: 'Les bulles demandent Android 11 ou plus. Sur ce téléphone, la discussion reste dans l’application.'
};
ACTIONS['di-bulle'] = async b => {
  const F = DI.fil, cle = DI.cle, info = $('#di-bulle-info');
  if (!F || !cle || !info) return;
  b.disabled = true;
  try {
    const r = await window.Capacitor.nativePromise('DfmmBulle', 'ouvrir', { cle, titre: String(F.titre || '') });
    const etat = r && r.etat;
    if (etat === 'ouverte') { info.hidden = true; return; }
    const txt = BULLE_TEXTES[etat] || 'Bulle impossible pour le moment.';
    info.innerHTML = note(esc(txt.replace('{t}', F.titre || 'Discussion')), etat === 'ancien' ? '' : 'a')
      + (etat === 'refusees' ? '<button type="button" class="btn" data-act="di-bulle-reglages">Autoriser les bulles</button>' : '');
    info.hidden = false;
  } catch (e) {
    toast('Bulle impossible pour le moment.', true);
  } finally { b.disabled = false; }
};
ACTIONS['di-bulle-reglages'] = () => { window.Capacitor.nativePromise('DfmmBulle', 'reglages', {}).catch(() => {}); const i = $('#di-bulle-info'); if (i) i.hidden = true; };
const diDernier = f => (f.messages || []).reduce((a, x) => Math.max(a, x.id), 0);
function diGarder(cle, fil) {
  delete DI.fils[cle]; DI.fils[cle] = fil;
  const k = Object.keys(DI.fils); if (k.length > 10) delete DI.fils[k[0]];   // 10 discussions gardées au plus
  diSauver();
}
// Relecture complète d'une discussion affichée depuis sa copie (messages retirés ou modifiés compris).
async function diRelireTout(cle) {
  const { data, error } = await SB.rpc('discussions_lire', { p_cle: cle });
  if (error || !data || DI.cle !== cle || UI.vue !== 'discussions' || UI.diSous !== cle) return;
  bulleLue(cle);
  const z = $('#di-zone');
  if (saisieDans(z)) { diRelire(); return; }   // message en cours d'écriture : seulement les nouveaux messages
  DI.fil = data; DI.dernier = diDernier(data); diGarder(cle, data);
  rendreDiscFil(z, cle);
}
// Retire d'une discussion affichée les messages qui n'existent plus, sans toucher au message en cours d'écriture.
function diRetirer(id) {
  if (DI.fil) DI.fil.messages = DI.fil.messages.filter(x => x.id !== id);
  const e = document.querySelector('.di-msg[data-mid="' + id + '"]'); if (e) e.remove();
  if (Number($('#di-reponse')?.dataset.id) === id) diReponse();
  document.querySelectorAll('#di-fil [data-ref="' + id + '"]').forEach(el => { el.textContent = 'Message supprimé'; });
}
async function diSynchroRetraits(cle, retraits) {
  const fil = DI.fil, premier = fil.messages.length ? fil.messages[0].id : 0, dernier = DI.dernier, vus = new Set();
  // Pages de 50 messages, jusqu'au plus ancien message affiché.
  for (let avant = null, i = 0; i < 20; i++) {
    const { data, error } = await SB.rpc('discussions_lire', avant ? { p_cle: cle, p_avant: avant } : { p_cle: cle });
    if (error || !data || DI.cle !== cle || DI.fil !== fil) return;   // nouvel essai à la prochaine relecture
    const l = data.messages || []; l.forEach(x => vus.add(x.id));
    if (!l.length || !data.plus_anciens || l[0].id <= premier) {
      fil.messages.filter(x => x.id <= dernier && !vus.has(x.id)).forEach(x => diRetirer(x.id));
      break;
    }
    avant = l[0].id;
  }
  fil.retraits = retraits;
  diFiltrer(); diGarder(cle, fil);
}
async function diRelire() {
  if (UI.vue !== 'discussions' || !UI.diSous || UI.diSous !== DI.cle || !DI.fil) { diArreter(); return; }
  if (document.visibilityState === 'hidden') return;
  const cle = DI.cle;
  const { data, error } = await SB.rpc('discussions_lire', { p_cle: cle, p_apres: DI.dernier });
  if (error || !data || DI.cle !== cle || !DI.fil) return;
  bulleLue(cle);
  const accesModifie = DI.fil.ecrire !== data.ecrire || DI.fil.ferme !== data.ferme;
  DI.fil.ecrire = data.ecrire; DI.fil.ferme = data.ferme;
  if (accesModifie && UI.vue === 'discussions' && UI.diSous === cle) rendreDiscFil($('#di-zone'), cle);
  // Réactions des messages déjà affichés (les 200 derniers) : mises à jour si elles ont changé.
  if (data.reactions && data.reactions_depuis != null && !accesModifie) {
    for (const x of DI.fil.messages) {
      if (x.id < data.reactions_depuis || x.id > DI.dernier) continue;
      const r = data.reactions[x.id] || [];
      if (JSON.stringify(r) !== JSON.stringify(x.reactions || [])) { x.reactions = r; diMajReacs(x); }
    }
  }
  // Message supprimé ailleurs (migration 0096) : le compteur de la discussion a changé.
  if (data.retraits != null && data.retraits !== DI.fil.retraits) await diSynchroRetraits(cle, data.retraits);
  if (DI.cle !== cle || !DI.fil) return;
  const nv = (data.messages || []).filter(x => x.id > DI.dernier);
  if (!nv.length) return;
  const f = $('#di-fil'); if (!f) return;
  const enBas = f.scrollHeight - f.scrollTop - f.clientHeight < 60;
  const v = $('#di-vide'); if (v) v.remove();
  nv.forEach(x => { DI.fil.messages.push(x); f.insertAdjacentHTML('beforeend', diMsg(x)); DI.dernier = Math.max(DI.dernier, x.id); });
  if ($('#di-recherche')?.value) diFiltrer();
  if (enBas) f.scrollTop = f.scrollHeight;
}
async function diEnvoyer() {
  const t = $('#di-texte'); if (!t || DI.envoi) return;
  const contenu = t.value.trim(); if (!contenu) return;
  const ref = $('#di-reponse').dataset.id;
  const txt = (ref ? '↪ #' + ref + '\n' : '') + contenu;
  if (Array.from(txt).length > t.maxLength) { toast('Raccourcis le message pour inclure la citation.', true); return; }
  DI.envoi = true; const b = $('#di-envoyer'); if (b) b.disabled = true;
  const { error } = await SB.rpc('discussions_ecrire', { p_cle: DI.cle, p_texte: txt });
  DI.envoi = false; if (b && b.isConnected) b.disabled = false;
  if (error) { toast(erreurRpc(error), true); return; }
  if (!t.isConnected) return;
  if (t.value.trim() === contenu) t.value = '';
  if ($('#di-reponse').dataset.id === ref) diReponse();
  if (!$('#di-emojis').hidden) ACTIONS['di-emojis']($('#di-form [data-act="di-emojis"]'));
  $('#di-recherche').value = ''; diFiltrer();
  t.focus();
  const f = $('#di-fil'); if (f) f.scrollTop = f.scrollHeight;
  await diRelire();
  const f2 = $('#di-fil'); if (f2) f2.scrollTop = f2.scrollHeight;
}
ACTIONS['di-anciens'] = async b => {
  if (!DI.fil || !DI.fil.messages.length) return;
  const fil = DI.fil;
  b.disabled = true;
  const { data, error } = await SB.rpc('discussions_lire', { p_cle: DI.cle, p_avant: DI.fil.messages[0].id });
  if (fil !== DI.fil || !b.isConnected) return;
  if (error || !data) { b.disabled = false; toast(error ? erreurRpc(error) : 'Lecture impossible.', true); return; }
  DI.fil.messages = (data.messages || []).concat(DI.fil.messages); DI.fil.plus_anciens = data.plus_anciens;
  const f = $('#di-fil'), h0 = f ? f.scrollHeight : 0;
  rendreDiscFil($('#di-zone'), DI.cle);
  const f2 = $('#di-fil'); if (f2) f2.scrollTop = f2.scrollHeight - h0;
};
ACTIONS['di-supprimer'] = b => {
  const id = Number(b.dataset.id), autre = b.dataset.autre === '1';
  modal('Supprimer ce message', (autre ? note('Message d’un autre membre : la suppression est notée dans le journal, avec le motif (sans le texte du message).', 'a')
      + '<label class="lbl" for="di-motif">Motif (facultatif)</label><input id="di-motif" maxlength="100">' : '<p>Le message est supprimé pour tout le monde.</p>'), [
    { label: 'Annuler', cls: 'ghost' },
    { label: 'Supprimer', cls: 'danger', onClick: async () => {
      const { error } = await SB.rpc('discussions_supprimer', { p_id: id, p_motif: autre ? (v('di-motif') || null) : null });
      const deja = error && /déjà supprimé/.test(error.message || '');   // supprimé ailleurs entre-temps
      if (error && !deja) { toast(erreurRpc(error), true); return false; }
      diRetirer(id); diFiltrer();
      toast(deja ? 'Ce message était déjà supprimé.' : 'Message supprimé.'); return true;
    } }
  ]);
};
// =====================================================================
// Salle de briefing (migration 0045, demande de Katana du 14/12/2026)
// Katana est l'hôte ; ses invités « parlent » (voix et dessin) ou « écoutent » (spectateurs).
// Carte du jeu zoomable (captures de Katana) ; dessins partagés en direct par Supabase Realtime (table briefing_flux) ;
// voix par LiveKit Cloud (fonction « briefing-voix », bibliothèque chargée seulement quand on rejoint la voix).
// Coordonnées des dessins : fractions de la largeur et de la hauteur de la carte.
// =====================================================================
const BR = { liste: null, err: '', prom: null, qui: '', id: 0, s: null, sProm: null, canal: null, minuterie: null, obs: null,
  traits: new Map(), img: null, imgFichier: '', v: { s: 1, tx: 0, ty: 0 }, vueHote: null, suivre: true, meSuivent: true, vueT: null, place: false,
  outil: 'main', couleur: '#E53935', ep: 4, icone: 'objectif', route: null, enCours: null, ptrs: new Map(), pan: null, pinch: null, raf: 0,
  membres: null, lk: null, voix: '', voixSeance: 0, voixTitre: '', parle: false, micro: false, actifs: new Set() };
const BR_COULEURS = ['#E53935', '#FFFFFF', '#FFC107', '#35D66F', '#2F80ED', '#B06CFF', '#FF7A1A', '#111111'];
const BR_ICONES = { objectif: 'Objectif', attaque: 'Attaque', defense: 'Défense', ennemi: 'Ennemi', danger: 'Danger', tireur: 'Tireur', vehicule: 'Véhicule', soin: 'Soin', apparition: 'Apparition' };
// Tracés des commandes de la carte, sur une grille de 24 unités.
function brPicto(d) {
  return '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
}
const BR_STYLO = brPicto('M3 21l1-5L17 3l4 4L8 20ZM14 6l4 4');
const BR_MAIN = brPicto('M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3');
const BR_POINT = brPicto('M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z');
const BR_GOMME = brPicto('M7 20l-5-5L14 3l7 7-10 10ZM7 10l7 7M10 20h12');
const BR_OUTILS = [['main', BR_MAIN, 'Déplacer et zoomer'], ['stylo', BR_STYLO, 'Stylo'], ['route', brPicto('M7 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM7 18h10a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h14m-3-3 3 3-3 3'), 'Itinéraire : touche les points, puis « Terminer »'],
  ['cercle', brPicto('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM11 12h2'), 'Cercle : appuie au centre puis tire'],
  ['rectangle', brPicto('M2 5h20v14H2Z'), 'Rectangle : glisse d’un coin au coin opposé'], ['icone', BR_POINT, 'Icône'], ['texte', brPicto('M4 8V4h16v4M12 4v16M8 20h8'), 'Texte'], ['gomme', BR_GOMME, 'Gomme : touche un dessin']];
const LK_SRC = 'https://cdn.jsdelivr.net/npm/livekit-client@2.26.3/dist/livekit-client.umd.js';
const LK_SRI = 'sha384-g+JnYDMRw2v8aUuqGfwPsYxX6Zm+G0OyBebeLZJV60vNdvpbiNvrywpMOVpM5j0b';
const TFH_CARTES = { cyclone: 'Cyclone', trenchlines: 'Trench Lines', cracked: 'Cracked', ascension: 'Ascension',
  trainwreck: 'Trainwreck', fault: 'Fault', threshold: 'Threshold', shafted: 'Shafted', knifeedge: 'Knife Edge',
  monument: 'Monument', aftershock: 'Aftershock', akhcanal: 'Akh Canal', coliseum: 'Coliseum', mog: 'The Mog', zenithport: 'Zenith Port' };
const brTfh = c => Object.keys(TFH_CARTES).find(cle =>
  c.nom.toLowerCase() === ('TFH - ' + TFH_CARTES[cle]).toLowerCase() || c.fichier?.startsWith('tfh-' + cle + '-'));
// Mode occupation : une phase de plus par carte, zones et icônes de l'outil officiel. Zenith Port n'en a pas.
// Son nom ne commence pas par « TFH · » : le rang des phases d'attaque / défense ne change pas.
const BR_OCCUPATION = 'Occupation';
const brAOccupation = cle => !!cle && cle !== 'zenithport';
const brOccupation = (carte, phase) => !!carte && phase?.nom === BR_OCCUPATION && brAOccupation(brTfh(carte));
// Phase fournie par le site : ni renommée ni supprimée dans le traceur (elle serait recréée).
const brIntegree = (carte, phase) => !!carte && !!brTfh(carte) && !!phase && (phase.nom.startsWith('TFH · ') || brOccupation(carte, phase));
const brCreditTFH = '<a class="br-credit" href="https://tacforcehub.com/" target="_blank" rel="noopener noreferrer">Maps by TacForce Hub</a>';
// Zones et phases reprises de TacForce Hub : crédit ajouté à celui des fonds, qui reste obligatoire.
const brCreditZones = brCreditTFH.replace('class="br-credit"', 'class="br-credit br-credit-z"').replace('Maps by', 'Zones et phases : TacForce Hub<br>Maps by');
// Icônes et véhicules de l'outil de cartes officiel (cartes/officiel/), sauf Zenith Port, reprise de TacForce Hub.
const BR_OFFICIEL = 'https://www.playdeltaforce.com/events/mapswiki/en/index.html';
const brCreditOfficiel = '<a class="br-credit br-credit-o" href="' + BR_OFFICIEL + '" target="_blank" rel="noopener noreferrer">Cartes et données : Delta Force</a>';
// Données corrigées par Katana : ne pas les attribuer à l'éditeur.
const brCreditIcones = corrige => corrige ? brCreditOfficiel.replace('</a>', ', complétées par DFMM</a>') : brCreditOfficiel;
const brCreditCarte = c => (c?.nom?.startsWith('TFH - ') || c?.fichier?.startsWith('tfh-')) ? brCreditTFH : '';
// Références locales compatibles avec le champ fichier (.jpg) de la salle.
const brFondLocal = f => Object.keys(TFH_CARTES).find(cle => f === 'tfh-' + cle + '-local.jpg');
// Fonds de cartes (10 Mo) laissés hors de l'APK pour le garder léger (session 6) : l'application les lit en ligne
// sur GitHub (le briefing demande Internet de toute façon). Le site les sert toujours lui-même.
const BR_FONDS = DANS_APK ? 'https://raw.githubusercontent.com/zoomdaddykatana-sudo/dfmm-site/main/' : '';
// Petite image de la liste « Cartes et phases » (outils/vignettes-cartes.py) : le fond entier pèse jusqu'à 1,2 Mo.
const brVignette = c => brTfh(c) ? BR_FONDS + 'cartes/tacforcehub/' + brTfh(c) + '-vignette.webp' : brUrlCarte(c.fichier);
const brUrlCarte = f => brFondLocal(f) ? BR_FONDS + 'cartes/tacforcehub/' + brFondLocal(f) + '.webp' : SB.storage.from('briefing-cartes').getPublicUrl(f).data.publicUrl;
const brHote = () => !!(BR.s && BR.s.role === 'hote');
const brPeutDessiner = () => !!(BR.s && BR.s.statut === 'ouverte' && (BR.s.role === 'hote' || (BR.s.role === 'parle' && BR.s.dessin_invites)));
const brArr = x => Math.round(x * 10000) / 10000;

async function chargerBriefing() {
  if (!SB || !SESSION) { BR.liste = null; return; }
  const { data, error } = SESSION_HORS ? SANS_REPONSE : await avecDelai(SB.rpc('briefing_liste'), RESEAU.etat !== 'ok');
  if (error || !data) { BR.liste = null; BR.err = 'Lecture de la salle de briefing impossible' + (error ? ' : ' + erreurRpc(error) : '.'); return; }
  BR.liste = data; BR.err = '';
}
function estVisiteur() { return SESSION?.user?.app_metadata?.dfmm_role === 'visiteur'; }
function rendreBriefing() {
  const z = $('#br-zone'); if (!z) return;
  if (BR.qui !== diQui()) { BR.liste = null; BR.membres = null; BR.qui = diQui(); BR.preparation = null; BR.avertissement = null; brFond = null; brQuitterSalle(); brQuitterVoix(); }
  const tete = estVisiteur() ? '<h1>Salle de briefing</h1><p>Guest access · Listen only</p><button class="btn sm ghost" data-act="deconnexion">Sign out</button>' : '<div class="eq-tete">' + eqTag('Réservé', 'g') + '<h1 class="eq-h1">Salle de briefing</h1><p class="mute">Voix, carte du jeu et dessins en direct, pour les commandants et les briefings de stratégie. Sur invitation de l’administration.</p></div>';
  if (!SESSION) { z.innerHTML = tete + '<div class="eq-carte"><p style="margin:0">La salle de briefing est réservée aux membres connectés et invités par l’administration.</p><div class="eq-2btn"><a class="btn" href="#compte">Se connecter</a></div></div>'; return; }
  if (/^[ti]\d+$/.test(UI.brSous)) return rendreTraceur(z, Number(UI.brSous.slice(1)), UI.brSous[0] === 'i');
  const catalogue = UI.brSous === 'cartes';
  if (UI.brSous && !catalogue) return rendreBrSalle(z, Number(UI.brSous) || 0);
  if (!PRET || (!BR.liste && !BR.err)) {
    z.innerHTML = '<p class="mute attente" role="status"><span>Chargement de la salle de briefing…</span></p>';
    if (PRET && !BR.prom) BR.prom = chargerBriefing().then(() => { BR.prom = null; if (UI.vue === 'briefing') rendreBriefing(); });
    return;
  }
  if (BR.err) { z.innerHTML = tete + note(esc(BR.err), 'r'); BR.err = ''; return; }
  const L0 = BR.liste;
  let h = tete;
  if (!L0.admin) {
    const s = L0.seances || [];
    h += s.length ? s.map(x => '<a class="eq-carte" href="#briefing-' + x.id + '"><span class="eq-ligne"><b>' + esc(x.titre) + '</b>' + eqTag(x.role === 'parle' ? 'Tu parles' : 'Tu écoutes', x.role === 'parle' ? 'g' : '') + '</span>'
        + '<span class="mute small">' + (x.carte ? 'Carte : ' + esc(x.carte) + ' · ' : '') + 'ouverte le ' + esc(fDT(isoLoc(x.ouvert_le))) + '</span><span class="btn" style="justify-content:center">Entrer dans la salle</span></a>').join('')
      : estVisiteur() ? '<p>No invitation yet. Refresh when the administration opens the session.</p><button class="btn" data-act="br-refresh-guest">Refresh</button>'
      : '<div class="eq-carte"><p style="margin:0">Aucune séance ouverte pour toi en ce moment. Quand l’administration t’invite, tu reçois une notification dans « Mon compte » et la séance apparaît ici.</p></div>';
    z.innerHTML = h; return;
  }
  if (!BR.preparation) {
    const qui = BR.qui;
    BR.preparation = 'en cours';
    brPreparerCartes(L0).then(message => {
      if (BR.qui !== qui) return;
      BR.avertissement = message;
      BR.preparation = 'terminée';
      if (UI.vue === 'briefing' && (!UI.brSous || UI.brSous === 'cartes')) rendreBriefing();
    });
  }
  if (BR.preparation === 'en cours') {
    z.innerHTML = tete + '<p role="status">Préparation des cartes et des phases…</p>';
    return;
  }
  h += '<nav class="br-onglets" aria-label="Salle de briefing">'
    + '<a href="#briefing"' + (!catalogue ? ' aria-current="page"' : '') + '>Séances</a>'
    + '<a href="#briefing-cartes"' + (catalogue ? ' aria-current="page"' : '') + '>Cartes et phases</a></nav>';
  if (BR.avertissement) h += note(esc(BR.avertissement), 'r');
  if (catalogue) {
    const cartes = L0.cartes || [];
    z.innerHTML = h + '<div class="br-cartes">' + cartes.map(c =>
      '<div class="br-carte-b"><a class="br-carte-l" href="#briefing-t' + c.id + '"><span class="br-apercu"><img decoding="async" loading="lazy" src="' + esc(brVignette(c)) + '" alt=""></span>'
      + '<span><b>' + esc(c.nom.replace(/^TFH - /, '')) + '</b><small>Tracer les phases</small></span>'
      + '<span aria-hidden="true">›</span></a>' + (brTfh(c) ? '<a class="btn sm ghost" href="#briefing-i' + c.id + '">Modifier les icônes</a>' : '') + '</div>').join('') + '</div>' + brCreditZones;
    return;
  }
  if (!L0.ouvert) h += note('Salle fermée aux invités (réglage « Salle de briefing ouverte aux invités » à non) : toi seul peux entrer.', 'a');
  const cartes = L0.cartes || [];
  h += eqLbl('Ouvrir une séance')
    + '<div class="eq-carte"><label class="lbl" for="br-titre">Titre</label><input id="br-titre" maxlength="80" placeholder="Ex. : Briefing contre 7G — commandants">'
    + '<label class="lbl" for="br-carte">Carte</label><select id="br-carte"><option value="">Choisir plus tard</option>' + cartes.map(c => '<option value="' + c.id + '">' + esc(c.nom) + '</option>').join('') + '</select>'
    + '<button type="button" class="btn" data-act="br-creer">Ouvrir la séance</button></div>';
  const S = L0.seances || [];
  h += eqLbl('Séances') + (S.length ? S.map(x => {
    const ouv = x.statut === 'ouverte';
    return '<div class="eq-carte"><span class="eq-ligne"><b>' + esc(x.titre) + '</b>' + eqTag(ouv ? 'Ouverte' : 'Fermée', ouv ? 'g' : 'r') + '</span>'
      + '<span class="mute small">' + (x.carte ? 'Carte : ' + esc(x.carte) + ' · ' : 'Sans carte · ') + x.parlent + ' parle' + (x.parlent > 1 ? 'nt' : '') + ' · ' + x.ecoutent + ' écoute' + (x.ecoutent > 1 ? 'nt' : '')
      + ' · ' + (ouv ? 'ouverte le ' + esc(fDT(isoLoc(x.ouvert_le))) : 'fermée le ' + esc(fDT(isoLoc(x.ferme_le)))) + '</span>'
      + '<div class="br-btns">' + (ouv ? '<a class="btn sm" href="#briefing-' + x.id + '">Entrer</a>' : '')
      + '<button type="button" class="btn sm ghost" data-act="br-invites" data-id="' + x.id + '">Invités</button>'
      + (ouv ? '<button type="button" class="btn sm ghost" data-act="br-fermer" data-id="' + x.id + '">Fermer</button>'
             : '<button type="button" class="btn sm ghost" data-act="br-rouvrir" data-id="' + x.id + '">Rouvrir</button><button type="button" class="btn sm danger" data-act="br-supprimer" data-id="' + x.id + '">Supprimer</button>')
      + '</div></div>';
  }).join('') : '<p class="mute">Aucune séance pour le moment.</p>')
    + '<p class="mute small">Fermer une séance efface ses dessins ; ses invités sont gardés si tu la rouvres. Une séance oubliée se ferme seule après <span data-param="briefing_duree_h">' + esc(String(PARAM.briefing_duree_h == null ? 12 : PARAM.briefing_duree_h)) + '</span> heures ; une séance fermée est supprimée 30 jours après.</p>';
  z.innerHTML = h + brCreditZones;
}
ACTIONS['br-creer'] = async b => {
  const t = v('br-titre'); if (!t) { toast('Donne un titre à la séance.', true); return; }
  b.disabled = true;
  const { data, error } = await SB.rpc('briefing_creer', { p_titre: t, p_carte: v('br-carte') ? Number(v('br-carte')) : null });
  b.disabled = false;
  if (error) { toast(erreurRpc(error), true); return; }
  BR.liste = null; toast('Séance ouverte. Invite maintenant tes participants.');
  brModalInvites(data);
  rendreBriefing();
};
// Les séances partagées exigent les identifiants du serveur. Ne compléter que les phases absentes.
async function brPreparerCartes(liste) {
  const qui = BR.qui;
  const erreurs = [];
  await Promise.all(Object.entries(TFH_CARTES).map(async ([cle, nom]) => {
    try {
      const fonds = liste.cartes.filter(c => brTfh(c) === cle);
      const fond = fonds[0];
      if (fonds.length > 1 || (fond && (fond.largeur !== 4096 || fond.hauteur !== 4096)))
        throw Error('fond incompatible');
      const reponse = await fetch('cartes/tacforcehub/' + cle + '.json');
      if (!reponse.ok) throw Error();
      const phases = (await reponse.json()).map(p => {
        if (p.carte !== cle || !Number.isInteger(p.ordre)) throw Error();
        return tqPhase(p);
      });
      if (!phases.length) throw Error();
      const { data, error } = fond ? await SB.rpc('briefing_calques', { p_carte: fond.id }) : { data: [] };
      if (error) throw Error();
      const absente = nom => !data.some(k => k.nom.trim().toLowerCase() === nom.toLowerCase());
      // Fichier officiel lu seulement tant que la phase « Occupation » n'est pas enregistrée.
      if (brAOccupation(cle) && absente(BR_OCCUPATION)) {
        const d = await briJson(cle);
        if (d.carte !== cle) throw Error();
        phases.push(tqPhase({ nom: BR_OCCUPATION, ordre: phases.length + 1, donnees: { z: d.mobile.occupation.zones } }));
      }
      const manque = phases.filter(p => absente(p.nom));
      if (data.length + manque.length > 30) throw Error('limite de 30 phases');
      if (BR.qui !== qui) return;
      let id = fond?.id;
      if (!fond) {
        const { data, error } = await SB.rpc('briefing_carte_ajouter', { p_nom: 'TFH - ' + nom,
          p_fichier: 'tfh-' + cle + '-local.jpg', p_largeur: 4096, p_hauteur: 4096 });
        if (error || !data) throw Error();
        id = data;
        liste.cartes.push({ id, nom: 'TFH - ' + nom, fichier: 'tfh-' + cle + '-local.jpg', largeur: 4096, hauteur: 4096 });
      }
      for (const p of manque) {
        if (BR.qui !== qui) return;
        const { error } = await SB.rpc('briefing_calque_enregistrer', { p_carte: id, p_id: null,
          p_nom: p.nom, p_ordre: p.ordre, p_donnees: p.donnees });
        if (error) throw Error();
      }
    } catch (e) {
      erreurs.push(nom + (['fond incompatible', 'limite de 30 phases'].includes(e.message) ? ' (' + e.message + ')' : ''));
    }
  }));
  return erreurs.length ? 'Préparation incomplète pour ' + erreurs.join(', ') + '. Nouvelle tentative à la prochaine ouverture.' : '';
}
async function brAction(fn, id, msg) {
  const { error } = await SB.rpc(fn, { p_seance: id });
  if (error) { toast(erreurRpc(error), true); return false; }
  BR.liste = null; rendreBriefing(); toast(msg); return true;
}
ACTIONS['br-fermer'] = b => modal('Fermer la séance', '<p>Les dessins de la séance sont effacés et les invités ne peuvent plus entrer. Tu pourras la rouvrir (les invités sont gardés).</p>', [
  { label: 'Annuler', cls: 'ghost' }, { label: 'Fermer la séance', cls: 'danger', onClick: () => brAction('briefing_fermer', Number(b.dataset.id), 'Séance fermée.') }]);
ACTIONS['br-rouvrir'] = b => brAction('briefing_rouvrir', Number(b.dataset.id), 'Séance rouverte.');
ACTIONS['br-supprimer'] = b => modal('Supprimer la séance', '<p>La séance et la liste de ses invités sont supprimées.</p>', [
  { label: 'Annuler', cls: 'ghost' }, { label: 'Supprimer', cls: 'danger', onClick: () => brAction('briefing_supprimer', Number(b.dataset.id), 'Séance supprimée.') }]);

ACTIONS['br-refresh-guest'] = () => { BR.liste = null; rendreBriefing(); };
ACTIONS['br-guest'] = async b => {
  const email = v('br-mail'), champ = $('#br-secret'), sortie = $('#br-resultat');
  if (!email || !$('#br-mail').checkValidity()) { sortie.textContent = 'Vérifie l’adresse.'; return; }
  const mode = b.dataset.mode;
  if (mode === '0' && champ.value.length < 8) { sortie.textContent = '8 caractères au minimum.'; return; }
  const password = champ.value;
  champ.value = '';
  b.disabled = true;
  try {
    const r = mode === '0'
      ? await SB.functions.invoke('briefing-visiteur', { body: { email, password } })
      : await SB.rpc('briefing_visiteur', { p_email: email, p_seance: Number(b.dataset.id), p_inviter: mode === '1' });
    if (r.error || (mode === '0' && !r.data?.ok)) throw new Error();
    sortie.textContent = ['Compte créé. Invite-le pour ouvrir l’accès.', 'Invitation active pour deux heures au maximum.', 'Accès retiré pour cette séance.'][mode];
  } catch { sortie.textContent = 'Action impossible. Vérifie le compte, la séance et la configuration.'; }
  finally { b.disabled = false; }
};
// ----- Invités (Katana) -----
async function brModalInvites(id) {
  modal('Invités de la séance', '<p class="mute attente" role="status"><span>Chargement…</span></p>', [{ label: 'Fermer', cls: 'ghost' }]);
  const [r1, r2] = await Promise.all([SB.rpc('briefing_seance', { p_seance: id }), BR.membres ? Promise.resolve({ data: BR.membres }) : SB.rpc('briefing_membres')]);
  if (r1.error || r2.error) { $('#modal-b').innerHTML = note(esc(erreurRpc(r1.error || r2.error)), 'r'); return; }
  BR.membres = r2.data || [];
  const inv = r1.data.invites || [], deja = new Set(inv.map(x => x.membre_id));
  const parlent = inv.filter(x => x.role === 'parle').length;
  const disponibles = BR.membres.filter(m => !deja.has(m.id));
  const options = disponibles.map(m => '<option value="' + m.id + '">' + esc(m.nom) + (m.matricule ? ' (DFMM-' + m.matricule + ')' : '') + '</option>').join('');
  $('#modal-b').innerHTML = '<p class="mute small" style="margin-top:0">« Parle » : voix et dessin. « Écoute » : spectateur, voit la carte et entend. ' + parlent + ' parle' + (parlent > 1 ? 'nt' : '') + ' · ' + (inv.length - parlent) + ' écoute' + (inv.length - parlent > 1 ? 'nt' : '') + '. Conseillé : 10 qui parlent au plus.</p>'
    + (inv.length ? '<div class="br-inv">' + inv.map(x => '<div class="br-inv-l"><b>' + esc(x.nom) + '</b><select data-br-role="' + x.membre_id + '" aria-label="Rôle de ' + esc(x.nom) + '"><option value="parle"' + (x.role === 'parle' ? ' selected' : '') + '>Parle</option><option value="ecoute"' + (x.role === 'ecoute' ? ' selected' : '') + '>Écoute</option></select>'
        + '<button type="button" class="btn sm ghost" data-act="br-inv-retirer" data-s="' + id + '" data-m="' + x.membre_id + '">Retirer</button></div>').join('') + '</div>' : '<p>Aucun invité pour le moment.</p>')
    + '<label class="lbl" for="br-inv-q">Inviter un membre</label><input type="search" id="br-inv-q" placeholder="Pseudo, alias, matricule…" autocomplete="off">'
    + '<select id="br-inv-m" size="6" aria-label="Membres disponibles">' + options + '</select>'
    + '<div class="br-btns"><select id="br-inv-r" aria-label="Rôle"><option value="parle">Parle</option><option value="ecoute">Écoute</option></select><button type="button" class="btn sm" data-act="br-inv-ajouter" data-s="' + id + '">Inviter</button></div>'
    + '<p class="mute small">Le membre invité est prévenu dans « Mon compte ».</p>'
    + '<details><summary>Visiteur extérieur · écoute seule</summary>'
    + '<label for="br-mail">E-mail du visiteur</label><input type="email" id="br-mail" autocomplete="off">'
    + '<label for="br-secret">Mot de passe pour un nouveau compte uniquement</label><input type="password" autocomplete="new-password" id="br-secret">'
    + '<p>Créer le compte une seule fois puis inviter pour cette séance. Aucun e-mail automatique.</p>'
    + '<div class="br-btns">' + ['Créer le compte','Inviter pour 2 h','Retirer'].map((x,i) =>
      '<button class="btn sm" data-act="br-guest" data-mode="' + i + '" data-id="' + id + '">' + x + '</button>').join('')
    + '</div><p id="br-resultat" role="status"></p></details>';
  const q = $('#br-inv-q'), sel = $('#br-inv-m');
  filtrerChoixMembre(sel, disponibles, q);
  $$('#modal-b select[data-br-role]').forEach(s => s.addEventListener('change', async () => {
    const { error } = await SB.rpc('briefing_inviter', { p_seance: id, p_membre: Number(s.dataset.brRole), p_role: s.value });
    if (error) toast(erreurRpc(error), true); else { toast('Rôle changé.'); BR.liste = null; brModalInvites(id); if (UI.vue === 'briefing' && !UI.brSous) rendreBriefing(); }
  }));
}
ACTIONS['br-invites'] = b => brModalInvites(Number(b.dataset.id));
ACTIONS['br-inv-ajouter'] = async b => {
  const s = Number(b.dataset.s), m = Number(v('br-inv-m')); if (!m) { toast('Choisis un membre dans la liste.', true); return; }
  b.disabled = true;
  const { error } = await SB.rpc('briefing_inviter', { p_seance: s, p_membre: m, p_role: v('br-inv-r') || 'parle' });
  b.disabled = false;
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Membre invité.'); BR.liste = null; brModalInvites(s);
  if (UI.vue === 'briefing' && !UI.brSous) rendreBriefing();
  if (UI.vue === 'briefing' && Number(UI.brSous) === s) brRecharger();
};
ACTIONS['br-inv-retirer'] = async b => {
  const s = Number(b.dataset.s);
  const { error } = await SB.rpc('briefing_retirer', { p_seance: s, p_membre: Number(b.dataset.m) });
  if (error) { toast(erreurRpc(error), true); return; }
  toast('Invité retiré.'); BR.liste = null; brModalInvites(s);
  if (UI.vue === 'briefing' && !UI.brSous) rendreBriefing();
  if (UI.vue === 'briefing' && Number(UI.brSous) === s) brRecharger();
};

// ----- La salle -----
function rendreBrSalle(z, id) {
  if (BR.id !== id || !$('#br-cv')) brEntrer(z, id);
  else { brMajVoix(); brMajOutils(); }
}
function brEntrer(z, id) {
  brQuitterSalle();
  BR.id = id; BR.dim = null; BR.s = null; BR.traits = new Map(); BR.vueHote = null; BR.suivre = true; BR.place = false; BR.route = null; BR.enCours = null;
  z.innerHTML = '<div class="br-salle br-direct">'
    + '<a class="cm-retour" href="#briefing" aria-label="Retour à la salle de briefing">‹ <span>Salle de briefing</span></a>'
    + '<div class="eq-ligne"><h1 class="eq-h1" style="margin:0" id="br-t">Séance</h1><span id="br-role"></span><button type="button" class="btn" id="br-plein">Plein écran</button></div>'
    + '<button type="button" class="br-sortie">← Retour</button>'
    + '<div class="br-espace"><div class="br-commandes"><div class="br-historique">'
    + '<button type="button" data-act="br-annuler" aria-label="Annuler" title="Annuler">' + brPicto('M9 4L3 10l6 6M3 10h11a7 7 0 0 1 7 7v2') + '</button>'
    + '<button type="button" data-act="br-retablir" aria-label="Rétablir" title="Rétablir" disabled>' + brPicto('M15 4l6 6-6 6M21 10H10a7 7 0 0 0-7 7v2') + '</button></div>'
    + '<div id="br-voix" class="br-voix"></div></div>'
    + '<label class="br-menu"><input type="checkbox" aria-controls="br-panneau"><span>Outils</span></label>'
    + '<div id="br-panneau"><div id="br-outils" class="br-outils"></div></div>'
    + '<div class="br-scene" id="br-scene"><canvas id="br-cv" aria-label="Carte partagée"></canvas><span id="br-source"></span><details id="br-vehicules" hidden></details><details id="br-couches" hidden></details>'
    + '<div class="br-zoom"><button type="button" data-act="br-zoom" data-k="1.4" aria-label="Zoomer">+</button><button type="button" data-act="br-zoom" data-k="0.7" aria-label="Dézoomer">−</button><button type="button" data-act="br-recadrer" aria-label="Revenir à la vue de départ">' + brPicto('M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M9 12h6M12 9v6') + '</button></div>'
    + '<div id="br-suivre" class="br-suivre"></div><div id="br-msg" class="br-msg" hidden></div></div></div>'
    + '<p class="mute small">Cartes : captures du jeu Delta Force, © son éditeur · DFMM est un projet de fans non officiel. Les dessins sont vus par tous les participants et effacés à la fermeture de la séance. La voix n’est pas enregistrée.</p></div>';
  brcMasquesDepart();
  const salle = z.querySelector('.br-direct');
  const ouvrir = salle.querySelector('#br-plein'), retour = salle.querySelector('.br-sortie');
  function pleinEcran(actif) {
    salle.classList.toggle('br-plein', actif);
    (actif ? retour : ouvrir).focus({ preventScroll: true });
  }
  ouvrir.onclick = () => pleinEcran(true);
  retour.onclick = () => pleinEcran(false);
  salle.addEventListener('keydown', e => {
    if (e.key === 'Escape' && salle.classList.contains('br-plein')) pleinEcran(false);
  });
  const cv = $('#br-cv');
  cv.addEventListener('pointerdown', brDown); cv.addEventListener('pointermove', brMove);
  cv.addEventListener('pointerup', brUp); cv.addEventListener('pointercancel', brUp);
  cv.addEventListener('wheel', brRoue, { passive: false });
  cv.addEventListener('dblclick', () => { if (BR.outil === 'route') brFinirRoute(); });
  BR.obs = new ResizeObserver(() => brTaille()); BR.obs.observe($('#br-scene'));
  brTaille();
  // S'abonner avant la lecture initiale, sans bloquer l'entrée si le direct tarde.
  const suivi = BR.suivi = { direct: false, tours: 0, recus: new Set() };
  suivi.depart = setTimeout(() => brRecharger(), 1000);
  BR.canal = SB.channel('briefing-' + id + '-' + Date.now().toString(36))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'briefing_flux', filter: 'seance_id=eq.' + id }, p => {
      if (BR.suivi === suivi) brAppliquer(p.new);
    })
    .subscribe(st => {
      if (BR.suivi !== suivi) return;
      clearTimeout(suivi.depart);
      suivi.direct = st === 'SUBSCRIBED';
      if (suivi.direct) brRecharger();
      else {
        if (!BR.s && !suivi.lecture) brRecharger();
        brMsg('Connexion au direct perdue : nouvelle tentative…');
      }
    });
  BR.minuterie = setInterval(brVerifierSeance, 45000);
  document.addEventListener('visibilitychange', brRetourSalle);
}
function brRetourSalle() {
  if (document.visibilityState === 'visible' && BR.suivi) brRecharger();
}
async function brVerifierSeance() {
  const suivi = BR.suivi;
  if (!suivi || document.hidden || suivi.lecture || suivi.verification) return;
  // Les droits restent vérifiés à chaque tour. En direct, relire les dessins et les phases tous les quatre tours.
  if (!suivi.direct || !BR.s || (BR.s.carte && !BR.imgFichier) || ++suivi.tours >= 4) return brRecharger();
  suivi.verification = true;
  try {
    const { data, error } = await SB.rpc('briefing_role', { p_seance: BR.id });
    if (BR.suivi === suivi && !suivi.lecture && (error || data !== BR.s?.role)) return brRecharger();
  } finally { suivi.verification = false; }
}
function brQuitterSalle() {
  if (estVisiteur() && BR.lk) brQuitterVoix();
  document.removeEventListener('visibilitychange', brRetourSalle);
  if (BR.suivi) clearTimeout(BR.suivi.depart);
  BR.suivi = null;
  if (BR.canal) { SB.removeChannel(BR.canal); BR.canal = null; }
  if (BR.minuterie) { clearInterval(BR.minuterie); BR.minuterie = null; }
  if (BR.obs) { BR.obs.disconnect(); BR.obs = null; }
  if (BR.vueT) { clearTimeout(BR.vueT); BR.vueT = null; }
  BR.historique = null; BR.appui = null;
  BR.img = null; BR.imgFichier = '';
  BR.id = 0; BR.ptrs.clear(); BR.pan = null; BR.pinch = null;
}
function brMsg(t) { const m = $('#br-msg'); if (!m) return; m.hidden = !t; m.textContent = t || ''; }
async function brRecharger() {
  const id = BR.id, suivi = BR.suivi;
  if (!id || !suivi) return;
  clearTimeout(suivi.depart);
  if (suivi.lecture) { suivi.relire = true; return; }
  const pendant = suivi.lecture = [];
  suivi.tours = 0;
  try {
    const { data, error } = await SB.rpc('briefing_seance', { p_seance: id });
    if (BR.suivi !== suivi) return;
    if (error || !data) {
      BR.s = null; BR.img = null; BR.imgFichier = ''; BR.traits.clear(); brcMenu(); brDessiner(); $('#br-outils').innerHTML = '';
      brMsg(error ? erreurRpc(error) : 'Séance introuvable.');
      if (BR.lk && BR.voixSeance === id) brQuitterVoix();
      brMajVoix(); return;
    }
    brMsg(suivi.direct ? '' : 'Connexion au direct perdue : nouvelle tentative…');
    if (!BR.s || BR.s.depuis !== data.depuis || BR.s.moi !== data.moi) brViderHistorique(data);
    brcNettoyer(data.carte, data.calque);
    BR.s = data;
    BR.traits = new Map((data.traits || []).map(t => [t.id, { membre_id: t.membre_id, d: t.d }]));
    BR.vueHote = data.vue || null;
    $('#br-t').textContent = data.titre;
    $('#br-role').innerHTML = eqTag(data.role === 'hote' ? 'Hôte' : data.role === 'parle' ? 'Tu parles' : 'Spectateur', data.role === 'ecoute' ? '' : 'g');
    const f = data.carte ? data.carte.fichier : '';
    if (f !== BR.imgFichier) { brcMasquesDepart(); brChargerImage(data.carte); }
    else if (BR.suivre && BR.vueHote && !brHote()) brAppliquerVue(BR.vueHote);
    brcMenu(); brMajOutils(); brMajVoix(); brDessiner();
    // Ne pas perdre les messages reçus pendant le téléchargement de la séance.
    for (const r of pendant) if (r.id > data.dernier) brIntegrer(r);
  } finally {
    suivi.lecture = null;
    if (BR.suivi === suivi && suivi.relire) { suivi.relire = false; brRecharger(); }
  }
}
// Chaque ajout reçoit un nom unique. Partager uniquement le dernier fond, jamais les données de séance.
let brFond = null;
function brLireFond(fichier) {
  if (brFond && brFond.fichier === fichier) return brFond.promesse;
  const im = new Image();
  im.crossOrigin = 'anonymous'; im.decoding = 'async';
  const promesse = new Promise((resolve, reject) => {
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Image de la carte introuvable.'));
    im.src = brUrlCarte(fichier);
  });
  brFond = { fichier, promesse };
  promesse.catch(() => { if (brFond && brFond.promesse === promesse) brFond = null; });
  return promesse;
}
async function brChargerImage(c) {
  BR.imgFichier = c ? c.fichier : ''; BR.img = null; BR.place = false; brDessiner();
  if (!c) return;
  const cv = $('#br-cv');
  let im;
  try { im = await brLireFond(c.fichier); }
  catch (e) {
    if (cv === $('#br-cv') && BR.imgFichier === c.fichier) {
      BR.imgFichier = ''; // Réessayer à la prochaine synchronisation.
      brMsg('Image de la carte introuvable.');
    }
    return;
  }
  if (cv !== $('#br-cv') || BR.imgFichier !== c.fichier) return;
  BR.img = im; brRecadrer();
  if (BR.vueHote && BR.suivre && !brHote()) brAppliquerVue(BR.vueHote);
  brDessiner();
}
function brAppliquer(r) {
  const suivi = BR.suivi;
  if (!suivi || !r || r.seance_id !== BR.id || suivi.recus.has(r.id)) return;
  // Le retour de l'envoi et son écho en direct portent le même identifiant.
  suivi.recus.add(r.id);
  if (suivi.recus.size > 256) suivi.recus.delete(suivi.recus.values().next().value);
  if (suivi.lecture) { suivi.lecture.push(r); return; }
  if (BR.s) brIntegrer(r);
}
function brIntegrer(r) {
  const d = r.donnees || {};
  if (r.type === 'vide' || r.type === 'carte') brViderHistorique();
  if (r.type === 'trait') { if (r.id > (BR.s.depuis || 0)) BR.traits.set(r.id, { membre_id: r.membre_id, d }); }
  else if (r.type === 'efface') BR.traits.delete(Number(d.id));
  else if (r.type === 'vide') { BR.traits.clear(); BR.s.depuis = r.id; }
  else if (r.type === 'carte') { BR.traits.clear(); BR.s.depuis = r.id; brRecharger(); }
  else if (r.type === 'dessin') { BR.s.dessin_invites = !!d.invites; brMajOutils(); if (BR.s.role === 'parle') toast(d.invites ? 'L’administration te permet de dessiner.' : 'L’administration a retiré le droit de dessiner.'); }
  else if (r.type === 'calque') brRecharger();
  else if (r.type === 'vue') { BR.vueHote = d; if (!brHote() && BR.suivre) brAppliquerVue(d); }
  brDessiner();
}

// ----- Vue : zoom et déplacement -----
function brTaille() {
  const sc = $('#br-scene'), cv = $('#br-cv'); if (!sc || !cv) return;
  const dpr = window.devicePixelRatio || 1, W = sc.clientWidth, H = sc.clientHeight;
  // Rotation ou nouvelle taille (15/12/2026) : garder le centre et le zoom, calculés avec l'ancienne taille de la scène.
  const avant = BR.dim; BR.dim = { W, H };
  const c = BR.place && BR.img ? (avant ? brCentreDe(avant.W, avant.H) : brCentreDe(W, H)) : null;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  if (c) brAppliquerVue(c, true); else brRecadrer();
  brDessiner();
}
function brAjuste() { const sc = $('#br-scene'), im = BR.img; if (!sc || !im) return 1; return Math.min(sc.clientWidth / im.naturalWidth, sc.clientHeight / im.naturalHeight) || 1; }
function brRecadrer() {
  const sc = $('#br-scene'), im = BR.img; if (!sc || !im) return;
  const s = brAjuste(); BR.v = { s, tx: (sc.clientWidth - im.naturalWidth * s) / 2, ty: (sc.clientHeight - im.naturalHeight * s) / 2 }; BR.place = true;
}
// Vue partagée : centre (fractions de la carte) et zoom par rapport à la carte entière, identique sur tous les écrans.
function brCentre() {
  const sc = $('#br-scene'); if (!sc || !BR.img) return null;
  const c = brCentreDe(sc.clientWidth, sc.clientHeight); return { x: brArr(c.x), y: brArr(c.y), z: brArr(c.z) };
}
function brCentreDe(W, H) {
  const im = BR.img, aj = Math.min(W / im.naturalWidth, H / im.naturalHeight) || 1;
  return { x: (W / 2 - BR.v.tx) / BR.v.s / im.naturalWidth, y: (H / 2 - BR.v.ty) / BR.v.s / im.naturalHeight, z: BR.v.s / aj };
}
function brAppliquerVue(o, sansDessin) {
  const sc = $('#br-scene'), im = BR.img; if (!sc || !im || !o) return;
  const s = brAjuste() * Math.min(16, Math.max(0.5, Number(o.z) || 1));
  BR.v = { s, tx: sc.clientWidth / 2 - Number(o.x) * im.naturalWidth * s, ty: sc.clientHeight / 2 - Number(o.y) * im.naturalHeight * s }; BR.place = true;
  if (!sansDessin) brDessiner();
}
function brZoomer(k, sx, sy) {
  if (!BR.img) return;
  const sc = $('#br-scene'); if (sx == null) { sx = sc.clientWidth / 2; sy = sc.clientHeight / 2; }
  const s0 = brAjuste(), s = Math.min(16 * s0, Math.max(0.5 * s0, BR.v.s * k)), f = s / BR.v.s;
  BR.v = { s, tx: sx - (sx - BR.v.tx) * f, ty: sy - (sy - BR.v.ty) * f };
  brVueBougee();
}
// Après un zoom ou un déplacement : l'hôte entraîne les participants qui le suivent ; un invité qui bouge ne suit plus.
function brVueBougee() {
  brDessiner();
  if (brHote()) {
    if (!BR.meSuivent) return;
    clearTimeout(BR.vueT);
    BR.vueT = setTimeout(() => {
      const c = brCentre(), v = BR.vueHote;
      if (c && BR.s && BR.meSuivent && (!v || c.x !== v.x || c.y !== v.y || c.z !== v.z)) brEnvoyer('vue', c);
    }, 350);
  } else if (BR.suivre) { BR.suivre = false; brMajSuivre(); }
}
ACTIONS['br-zoom'] = b => brZoomer(Number(b.dataset.k));
ACTIONS['br-recadrer'] = () => { brRecadrer(); brVueBougee(); };
ACTIONS['br-suivre'] = () => { BR.suivre = true; if (BR.vueHote) brAppliquerVue(BR.vueHote); brMajSuivre(); };
ACTIONS['br-me-suivent'] = () => { clearTimeout(BR.vueT); BR.meSuivent = !BR.meSuivent; brMajOutils(); if (BR.meSuivent) { const c = brCentre(); if (c) brEnvoyer('vue', c); } };
function brMajSuivre() {
  const z = $('#br-suivre'); if (!z) return;
  z.innerHTML = !brHote() && !BR.suivre && BR.vueHote ? '<button type="button" class="btn sm" data-act="br-suivre">Revenir à la vue de l’hôte</button>' : '';
}
function brRoue(e) { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); brZoomer(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top); }

// ----- Pointeur : déplacer, pincer pour zoomer, dessiner -----
function brPt(e) { const r = $('#br-cv').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function brCarteDe(p) { const im = BR.img; return [brArr((p.x - BR.v.tx) / BR.v.s / im.naturalWidth), brArr((p.y - BR.v.ty) / BR.v.s / im.naturalHeight)]; }
function brDown(e) {
  if (!BR.img) return;
  e.currentTarget.setPointerCapture(e.pointerId);
  const p = brPt(e); BR.ptrs.set(e.pointerId, p);
  if (BR.ptrs.size === 2) {
    BR.enCours = null; BR.pan = null; BR.appui = null;
    const [a, b] = [...BR.ptrs.values()];
    BR.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v: Object.assign({}, BR.v) };
    brDessiner(); return;
  }
  if (BR.ptrs.size > 2) return;
  const o = BR.outil;
  if (o === 'main' || !brPeutDessiner()) { BR.pan = { x: p.x, y: p.y, tx: BR.v.tx, ty: BR.v.ty }; return; }
  const c = brCarteDe(p);
  if (o === 'stylo') BR.enCours = { o: 'stylo', c: BR.couleur, e: BR.ep, p: [c], dernier: p };
  else if (o === 'rectangle') BR.enCours = { o, c: BR.couleur, e: BR.ep, p: [c, c] };
  else if (o === 'cercle') BR.enCours = { o: 'cercle', c: BR.couleur, e: BR.ep, p: [c], r: 0, depart: p };
  // Attendre le relâchement pour distinguer un toucher du début d’un pincement.
  else if (e.pointerType === 'touch') BR.appui = { o, p, c };
  else brPointer(o, p, c);
}
function brPointer(o, p, c) {
  if (o === 'route') { BR.route = BR.route || { o: 'route', c: BR.couleur, e: BR.ep, p: [] }; BR.route.p.push(c); brMajOutils(); brDessiner(); }
  else if (o === 'icone') brEnvoyer('trait', { o: 'icone', c: BR.couleur, e: BR.ep, i: BR.icone, p: [c] });
  else if (o === 'texte') brDemanderTexte(c);
  else if (o === 'gomme') { const id = brToucher(p); if (id) brEnvoyer('efface', { id }); else toast('Touche un dessin pour le gommer.'); }
}
function brMove(e) {
  if (!BR.ptrs.has(e.pointerId)) return;
  const p = brPt(e); BR.ptrs.set(e.pointerId, p);
  if (BR.pinch && BR.ptrs.size >= 2) {
    const [a, b] = [...BR.ptrs.values()], P = BR.pinch, s0 = brAjuste();
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const s = Math.min(16 * s0, Math.max(0.5 * s0, P.v.s * d / P.d));
    const cx = (P.m.x - P.v.tx) / P.v.s, cy = (P.m.y - P.v.ty) / P.v.s;
    BR.v = { s, tx: m.x - cx * s, ty: m.y - cy * s }; brVueBougee(); return;
  }
  if (BR.pan) {
    if (!BR.pan.bouge && Math.hypot(p.x - BR.pan.x, p.y - BR.pan.y) < 5) return;
    BR.pan.bouge = true; BR.v.tx = BR.pan.tx + p.x - BR.pan.x; BR.v.ty = BR.pan.ty + p.y - BR.pan.y; brVueBougee(); return; }
  const E = BR.enCours; if (!E) return;
  if (E.o === 'stylo') { if (Math.hypot(p.x - E.dernier.x, p.y - E.dernier.y) >= 3 && E.p.length < 3000) { E.p.push(brCarteDe(p)); E.dernier = p; } }
  else if (E.o === 'rectangle') E.p[1] = brCarteDe(p);
  else if (E.o === 'cercle') E.r = brArr(Math.hypot(p.x - E.depart.x, p.y - E.depart.y) / BR.v.s / BR.img.naturalWidth);
  brDessiner();
}
function brUp(e) {
  BR.ptrs.delete(e.pointerId);
  if (BR.pinch) { if (BR.ptrs.size < 2) BR.pinch = null; return; }
  if (BR.pan && !BR.pan.bouge && e.type === 'pointerup') {
    const menu = $('#br-couches[open],#br-vehicules[open]');
    if (menu) menu.open = false; else brcInspecter(brPt(e));
  }
  BR.pan = null;
  const appui = BR.appui; BR.appui = null;
  if (e.type === 'pointercancel') { BR.enCours = null; brDessiner(); return; }
  if (appui && brPeutDessiner()) brPointer(appui.o, appui.p, appui.c);
  const E = BR.enCours; if (!E) return;
  BR.enCours = null;
  if (E.o === 'stylo') { if (E.p.length === 1) E.p.push(E.p[0]); brEnvoyer('trait', { o: 'stylo', c: E.c, e: E.e, p: E.p }); }
  else if (E.o === 'rectangle') {
    const [a, b] = E.p, im = BR.img;
    if (Math.min(Math.abs(b[0] - a[0]) * im.naturalWidth, Math.abs(b[1] - a[1]) * im.naturalHeight) * BR.v.s < 6) return brDessiner();
    // Un seul trait fermé pour le direct, la gomme et les anciennes versions.
    brEnvoyer('trait', { o: 'stylo', forme: 'rectangle', c: E.c, e: E.e, p: [a, [b[0], a[1]], b, [a[0], b[1]], a] });
  }
  else if (E.o === 'cercle') { if (E.r * BR.img.naturalWidth * BR.v.s >= 6) brEnvoyer('trait', { o: 'cercle', c: E.c, e: E.e, p: E.p, r: E.r }); else brDessiner(); }
}
function brFinirRoute() {
  const R = BR.route; BR.route = null; brMajOutils();
  if (R && R.p.length >= 2) brEnvoyer('trait', { o: 'route', c: R.c, e: R.e, p: R.p }); else brDessiner();
}
ACTIONS['br-route-fin'] = () => brFinirRoute();
ACTIONS['br-route-annuler'] = () => { BR.route = null; brMajOutils(); brDessiner(); };
function brDemanderTexte(c) {
  modal('Texte sur la carte', '<label class="lbl" for="br-txt">Texte (60 caractères au plus)</label><input id="br-txt" maxlength="60" placeholder="Ex. : Point A, rush B">', [
    { label: 'Annuler', cls: 'ghost' },
    { label: 'Placer', onClick: async () => { const t = v('br-txt'); if (!t) return false; brEnvoyer('trait', { o: 'texte', c: BR.couleur, e: BR.ep, t, p: [c] }); return true; } }
  ]);
  setTimeout(() => { const i = $('#br-txt'); if (i) i.focus(); }, 50);
}
// Dessin touché (gomme) : le plus récent sous le doigt parmi ceux que l'on peut gommer.
function brToucher(p) {
  const im = BR.img, k = BR.v.s, tol = 12 / k, mx = (p.x - BR.v.tx) / k, my = (p.y - BR.v.ty) / k;
  const ids = [...BR.traits.keys()].sort((a, b) => b - a);
  for (const id of ids) {
    const t = BR.traits.get(id), d = t.d;
    if (!brHote() && t.membre_id !== BR.s.moi) continue;
    const P = (d.p || []).map(q => [q[0] * im.naturalWidth, q[1] * im.naturalHeight]);
    if (!P.length) continue;
    if (d.o === 'cercle') { if (Math.abs(Math.hypot(mx - P[0][0], my - P[0][1]) - d.r * im.naturalWidth) < tol + (d.e || 4) / k) return id; continue; }
    if (d.o === 'icone' || d.o === 'texte') { if (Math.hypot(mx - P[0][0], my - P[0][1]) < 18 / k) return id; continue; }
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[Math.min(i + 1, P.length - 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
      const u = L ? Math.max(0, Math.min(1, ((mx - a[0]) * dx + (my - a[1]) * dy) / L)) : 0;
      if (Math.hypot(mx - a[0] - u * dx, my - a[1] - u * dy) < tol + (d.e || 4) / k / 2) return id;
    }
  }
  return 0;
}
function brEnvoyer(type, d) {
  if (type !== 'trait' && type !== 'efface') return brTransmettre(type, d);
  return brEnChaine(async h => {
    const gomme = type === 'efface';
    const cible = gomme && BR.traits.get(d.id);
    if (gomme && !cible) return;
    // L’ajout et la gomme partagent le même dessin, même si le serveur lui redonne un autre id.
    const dessin = gomme ? h.dessins.get(d.id) || { id: d.id, d: cible.d } : { d };
    const id = await brTransmettre(type, d);
    if (!id || BR.historique !== h) return;
    if (gomme) h.dessins.delete(d.id);
    else { dessin.id = id; h.dessins.set(id, dessin); }
    h.annuler.push({ gomme, dessin });
    h.retablir.length = 0;
  });
}
async function brTransmettre(type, d) {
  const id = BR.id, suivi = BR.suivi;
  const { data, error } = await SB.rpc('briefing_envoyer', { p_seance: id, p_type: type, p_donnees: d });
  if (BR.suivi !== suivi) return;
  if (error) { toast(erreurRpc(error), true); brDessiner(); return; }
  // La première réponse reçue (envoi ou direct) suffit.
  brAppliquer({ id: data, seance_id: id, membre_id: BR.s ? BR.s.moi : null, type, donnees: type === 'efface' ? { id: d.id } : d });
  return data;
}
ACTIONS['br-outil'] = b => { if (BR.route && b.dataset.o !== 'route') brFinirRoute(); BR.outil = b.dataset.o; brMajOutils(); };
ACTIONS['br-couleur'] = b => { BR.couleur = b.dataset.c; brMajOutils(); };
ACTIONS['br-icone'] = b => { BR.icone = b.dataset.i; BR.outil = 'icone'; brMajOutils(); };
function brMajHistorique() {
  $$('[data-act="br-retablir"]').forEach(b => { b.disabled = !BR.historique?.retablir.length; });
}
function brViderHistorique(seance) {
  const h = BR.historique = { annuler: [], retablir: [], dessins: new Map(), file: Promise.resolve() };
  // En rejoignant la salle, on peut encore annuler ses propres dessins visibles.
  for (const t of (seance?.traits || []).filter(t => t.membre_id === seance.moi).sort((a, b) => a.id - b.id)) {
    const dessin = { id: t.id, d: t.d };
    h.dessins.set(t.id, dessin);
    h.annuler.push({ gomme: false, dessin });
  }
  brMajHistorique();
}
// Respecter l’ordre des appuis même quand le réseau tarde à confirmer un dessin.
function brEnChaine(action) {
  const h = BR.historique;
  if (!h) return;
  h.file = h.file.then(async () => {
    if (h !== BR.historique || !brPeutDessiner()) return;
    await action(h);
    brMajHistorique();
  }).catch(e => toast(erreurRpc(e), true));
  return h.file;
}
function brHistorique(retablir) {
  return brEnChaine(async h => {
    const source = retablir ? h.retablir : h.annuler;
    const destination = retablir ? h.annuler : h.retablir;
    while (source.length) {
      const action = source[source.length - 1], dessin = action.dessin;
      const effacer = retablir === action.gomme;
      // Un autre participant a pu gommer ce dessin entre-temps.
      if (effacer && !BR.traits.has(dessin.id)) { source.pop(); continue; }
      const id = effacer ? await brTransmettre('efface', { id: dessin.id }) : await brTransmettre('trait', dessin.d);
      if (!id || BR.historique !== h) return;
      if (effacer) h.dessins.delete(dessin.id);
      else { dessin.id = id; h.dessins.set(id, dessin); }
      destination.push(source.pop());
      return;
    }
    if (!retablir) toast('Rien à annuler.');
  });
}
ACTIONS['br-annuler'] = () => brHistorique(false);
ACTIONS['br-retablir'] = () => brHistorique(true);
ACTIONS['br-vider'] = () => modal('Tout effacer', '<p>Tous les dessins de la carte sont effacés pour tout le monde.</p>', [
  { label: 'Annuler', cls: 'ghost' }, { label: 'Tout effacer', cls: 'danger', onClick: async () => { await brEnvoyer('vide', {}); return true; } }]);
ACTIONS['br-dessin-invites'] = () => { if (BR.s) brEnvoyer('dessin', { invites: !BR.s.dessin_invites }); };
ACTIONS['br-image'] = () => brExporter();
function brMajOutils() {
  const z = $('#br-outils'); if (!z) return;
  brMajSuivre();
  if (!BR.s) { z.innerHTML = ''; return; }
  let h = '';
  if (brHote()) {
    h += '<div class="br-ligne br-hote"><label class="small" for="br-carte-s">Carte</label><select id="br-carte-s"><option value="">—</option>' + (BR.s.cartes || []).map(c => '<option value="' + c.id + '"' + (BR.s.carte && BR.s.carte.id === c.id ? ' selected' : '') + '>' + esc(c.nom) + '</option>').join('') + '</select>'
      + ((BR.s.calques || []).length ? '<label class="small" for="br-phase-s">Phase</label><select id="br-phase-s"><option value="">Aucune</option>' + BR.s.calques.map(k => '<option value="' + k.id + '"' + (BR.s.calque && BR.s.calque.id === k.id ? ' selected' : '') + '>' + esc(k.nom) + '</option>').join('') + '</select>' : '')
      + '<button type="button" class="btn sm ' + (BR.meSuivent ? '' : 'ghost') + '" data-act="br-me-suivent" aria-pressed="' + BR.meSuivent + '">' + brPicto('M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z') + (BR.meSuivent ? 'Tout le monde me suit' : 'Chacun regarde librement') + '</button>'
      + '<button type="button" class="btn sm ' + (BR.s.dessin_invites ? '' : 'ghost') + '" data-act="br-dessin-invites" aria-pressed="' + BR.s.dessin_invites + '">' + BR_STYLO + (BR.s.dessin_invites ? 'Les invités dessinent' : 'Toi seul dessines') + '</button>'
      + '<button type="button" class="btn sm ghost" data-act="br-vider">Tout effacer</button><button type="button" class="btn sm ghost" data-act="br-image">Enregistrer l’image</button>'
      + '<button type="button" class="btn sm ghost" data-act="br-invites" data-id="' + BR.id + '">Invités</button></div>';
  }
  if (brPeutDessiner()) {
    h += '<div class="br-ligne" role="toolbar" aria-label="Outils de dessin">' + BR_OUTILS.map(([k, ic, t]) => '<button type="button" class="br-o' + (BR.outil === k ? ' on' : '') + '" data-act="br-outil" data-o="' + k + '" title="' + esc(t) + '" aria-label="' + esc(t) + '" aria-pressed="' + (BR.outil === k) + '">' + ic + '</button>').join('')
      + '<span class="br-sep"></span>' + BR_COULEURS.map(c => '<button type="button" class="br-c' + (BR.couleur === c ? ' on' : '') + '" aria-pressed="' + (BR.couleur === c) + '" data-act="br-couleur" data-c="' + c + '" style="background:' + c + '" aria-label="Couleur ' + c + '"></button>').join('')
      + '<label class="br-ep small">Épaisseur <input type="range" id="br-ep" min="2" max="12" step="1" value="' + BR.ep + '"></label>'
      + '<button type="button" class="btn sm ghost" data-act="br-annuler">Annuler</button>'
      + '<button type="button" class="btn sm ghost" data-act="br-retablir">Rétablir</button></div>';
    if (BR.outil === 'icone') h += '<div class="br-ligne">' + Object.keys(BR_ICONES).map(k => '<button type="button" class="br-i' + (BR.icone === k ? ' on' : '') + '" aria-pressed="' + (BR.icone === k) + '" data-act="br-icone" data-i="' + k + '" title="' + esc(BR_ICONES[k]) + '"><canvas width="90" height="90" aria-hidden="true" data-ico="' + k + '"></canvas><span>' + esc(BR_ICONES[k]) + '</span></button>').join('') + '</div>';
    if (BR.route) h += '<div class="br-ligne"><span class="small">' + BR.route.p.length + ' point' + (BR.route.p.length > 1 ? 's' : '') + ' placé' + (BR.route.p.length > 1 ? 's' : '') + '</span><button type="button" class="btn sm" data-act="br-route-fin">Terminer l’itinéraire</button><button type="button" class="btn sm ghost" data-act="br-route-annuler">Annuler l’itinéraire</button></div>';
  } else if (BR.s.role === 'parle' && !BR.s.dessin_invites) h += '<p class="mute small" style="margin:0">L’administration a retiré le droit de dessiner pour le moment : tu peux zoomer et regarder.</p>';
  else if (BR.s.role === 'ecoute') h += '<p class="mute small" style="margin:0">Spectateur : tu vois la carte et les dessins en direct, et tu entends la voix.</p>';
  z.innerHTML = h;
  brMajHistorique();
  const ep = $('#br-ep'); if (ep) ep.addEventListener('input', () => { BR.ep = Number(ep.value) || 4; });
  const cs = $('#br-carte-s'); if (cs) cs.addEventListener('change', () => { if (cs.value) brEnvoyer('carte', { carte_id: Number(cs.value) }); });
  brMajPhase();
  $$('#br-outils canvas[data-ico]').forEach(c => { const x = c.getContext('2d'); brIcone(x, c.dataset.ico, 45, 45, 81, BR.couleur); });
}

// ----- Dessin de la carte et des traits -----
function brDessiner() { if (!BR.raf) BR.raf = requestAnimationFrame(() => { BR.raf = 0; brPeindre(); }); }
function brPeindre() {
  const cv = $('#br-cv'); if (!cv) return;
  const x = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0B100E'; x.fillRect(0, 0, cv.width, cv.height);
  if (!BR.img) {
    x.fillStyle = '#AAB5AF'; x.font = (15 * dpr) + 'px system-ui, sans-serif'; x.textAlign = 'center';
    x.fillText(!BR.s ? '' : BR.s.carte ? 'Chargement de la carte…' : (brHote() ? 'Choisis une carte dans la liste ci-dessus.' : 'En attente de la carte choisie par l’administration.'), cv.width / 2, cv.height / 2);
    return;
  }
  const im = BR.img, k = BR.v.s;
  x.setTransform(dpr * k, 0, 0, dpr * k, dpr * BR.v.tx, dpr * BR.v.ty);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(im, 0, 0);
  if (BR.s && BR.s.calque) brcPeindre(x, BR.s.calque.donnees, im.naturalWidth, im.naturalHeight, k, true, brAjuste());
  briPeindre(x, im.naturalWidth, im.naturalHeight, k);
  [...BR.traits.keys()].sort((a, b) => a - b).forEach(id => brTracer(x, BR.traits.get(id).d, im.naturalWidth, im.naturalHeight, k));
  if (BR.enCours) brTracer(x, BR.enCours, im.naturalWidth, im.naturalHeight, k);
  if (BR.route) { brTracer(x, BR.route, im.naturalWidth, im.naturalHeight, k); BR.route.p.forEach(q => { x.beginPath(); x.arc(q[0] * im.naturalWidth, q[1] * im.naturalHeight, 5 / k, 0, 7); x.fillStyle = BR.route.c; x.fill(); }); }
}
// Un dessin. k = pixels d'écran par pixel de la carte : épaisseurs, icônes et textes gardent la même taille à l'écran.
function brTracer(x, d, W, H, k) {
  const P = (d.p || []).map(q => [q[0] * W, q[1] * H]); if (!P.length) return;
  const c = /^#[0-9A-Fa-f]{6}$/.test(d.c || '') ? d.c : '#E53935', e = Math.min(12, Math.max(1, Number(d.e) || 4)) / k;
  x.save(); x.strokeStyle = c; x.fillStyle = c; x.lineWidth = e; x.lineCap = 'round'; x.lineJoin = 'round';
  const coin = d.o === 'rectangle' ? P[1] : d.o === 'stylo' && d.forme === 'rectangle' && P[2];
  if (d.o === 'cercle' || coin) {
    x.beginPath();
    if (coin) x.rect(P[0][0], P[0][1], coin[0] - P[0][0], coin[1] - P[0][1]);
    else x.arc(P[0][0], P[0][1], (Number(d.r) || 0) * W, 0, Math.PI * 2);
    x.globalAlpha = 0.16; x.fill(); x.globalAlpha = 1;
    x.setLineDash([Math.max(6 / k, e * 2.5), Math.max(5 / k, e * 1.8)]); x.stroke();
  } else if (d.o === 'stylo' || d.o === 'route') {
    x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 3;
    if (d.o === 'route') x.setLineDash([e * 2.5, e * 1.6]);
    x.beginPath(); x.moveTo(P[0][0], P[0][1]); P.slice(1).forEach(q => x.lineTo(q[0], q[1])); x.stroke();
    if (d.o === 'route' && P.length >= 2) {
      x.setLineDash([]); const a = P[P.length - 2], b = P[P.length - 1], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), t = Math.max(12 / k, e * 3.2);
      x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(b[0] - t * Math.cos(ang - 0.45), b[1] - t * Math.sin(ang - 0.45)); x.lineTo(b[0] - t * Math.cos(ang + 0.45), b[1] - t * Math.sin(ang + 0.45)); x.closePath(); x.fill();
    }
  } else if (d.o === 'icone') {
    brIcone(x, d.i, P[0][0], P[0][1], 28 / k, c);
  } else if (d.o === 'texte') {
    const t = String(d.t || '').slice(0, 60), f = (13 + Math.min(12, Number(d.e) || 4) * 0.9) / k;
    x.font = '700 ' + f + 'px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 3.5 / k; x.strokeStyle = c === '#111111' ? '#FFFFFF' : 'rgba(0,0,0,.85)'; x.strokeText(t, P[0][0], P[0][1]); x.fillText(t, P[0][0], P[0][1]);
  }
  x.restore();
}
// Icônes originales DFMM (formes simples), avec contour contrasté.
// Même insigne dans les deux palettes, sur la carte et dans l’image exportée.
const BR_INSIGNE = new Path2D();
BR_INSIGNE.arc(0, 0, 13, 0, 2 * Math.PI);
const BR_SYMBOLES = {
  objectif: 'M-7 9V-9H-5V-8H9L5-3 9 2H-5V9Z',
  attaque: 'M-8-4L0-10 8-4V1L0-5-8 1ZM-8 4L0-2 8 4V9L0 3-8 9Z',
  defense: 'M0-10L9-7 8 2Q7 6 0 10Q-7 6-8 2L-9-7ZM0-7V7Q5 4 5 1L6-5Z',
  ennemi: 'M0-11L11 0 0 11-11 0ZM0-7L-7 0 0 7 7 0ZM0-3L3 0 0 3-3 0Z',
  danger: 'M0-10L11 9H-11ZM-1.5-3L-1 3H1L1.5-3ZM-1.2 4.5V7H1.2V4.5Z',
  tireur: 'M9 0A9 9 0 1 1-9 0A9 9 0 1 1 9 0ZM7 0A7 7 0 1 0-7 0A7 7 0 1 0 7 0ZM-1-7H1V-4H-1ZM-1 7H1V4H-1ZM-7-1H-4V1H-7ZM4-1H7V1H4ZM-1-1H1V1H-1Z',
  vehicule: 'M-10-5H-1L3-2 10 0V4H8A3.5 3.5 0 0 0 1 4H-2A3.5 3.5 0 0 0-9 4H-10ZM-5-3V-1H0L-2-3ZM-3 4A2.5 2.5 0 1 1-8 4A2.5 2.5 0 1 1-3 4ZM7 4A2.5 2.5 0 1 1 2 4A2.5 2.5 0 1 1 7 4Z',
  bateau: 'M-11 1H11L6 7H-7ZM-6-1L-3-7H3L6-1ZM-8 9Q-4 7 0 9T8 9V11Q4 13 0 11T-8 11Z',
  station: 'M-8-9H4V9H-8ZM-6-7V-2H2V-7ZM4-5H8L10-2V6H6V1H4Z',
  tourelle: 'M-10 5H10V9H-10ZM-7 5A7 7 0 0 1 7 5ZM-1.6-11H1.6V-1H-1.6Z',
  artillerie: 'M-10 4H10V9H-10ZM-6 4L-1-10H3L0 4Z',
  antiaerien: 'M-9 5H9V9H-9ZM-6 5V-10H-2V5ZM2 5V-10H6V5Z',
  ravitaillement: 'M-10-8H10V-4H-10ZM-9-2H-2V2H2V-2H9V8H-9Z',
  soin: 'M-3-9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z',
  apparition: 'M-10 0A10 10 0 0 1 10 0Q5-3 0 0Q-5-3-10 0ZM-9 1L-6 1-1 7V1H1V7L6 1H9L2 9V11H-2V9Z'
};
const BR_FORMES = new Map(Object.entries(BR_SYMBOLES).map(([nom, d]) => [nom, new Path2D(d)]));
function brIcone(x, i, cx, cy, t, c) {
  x.save(); x.translate(cx, cy); x.scale(t / 30, t / 30);
  x.lineJoin = 'round';
  const forme = BR_FORMES.get(i) || BR_FORMES.get('apparition');
  const encre = c.toUpperCase() === '#111111' ? '#cdd4da' : c;
  x.strokeStyle = '#070b10';
  if (['attaque', 'defense', 'ravitaillement', 'station'].includes(i)) {
    x.scale(1.24, 1.24);
    x.lineWidth = 3;
    x.stroke(forme);
  } else {
    x.lineWidth = 3;
    x.stroke(BR_INSIGNE);
    x.fillStyle = '#101820';
    x.fill(BR_INSIGNE);
    x.strokeStyle = encre;
    x.lineWidth = 1.5;
    x.stroke(BR_INSIGNE);
  }
  x.fillStyle = encre;
  x.fill(forme, 'evenodd');
  x.restore();
}
// Image de la carte annotée, enregistrée sur l'appareil de l'hôte (rien n'est gardé sur le site).
async function brExporter() {
  const im = BR.img; if (!im) { toast('Aucune carte affichée.', true); return; }
  const phase = BR.s?.calque;
  try {
    const icones = new Set(briVisibles().map(m => m.image));
    await Promise.all([...icones].map(f => briImage(f).decode()));
  } catch { toast('Impossible de charger les icônes de la carte.', true); return; }
  if (BR.img !== im || BR.s?.calque !== phase) return;
  const cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
  const x = cv.getContext('2d'), k = Math.max(0.35, Math.min(2, im.naturalWidth / 1400));
  x.drawImage(im, 0, 0);
  if (BR.s && BR.s.calque) brcPeindre(x, BR.s.calque.donnees, im.naturalWidth, im.naturalHeight, 1 / k, true, brAjuste());
  briPeindre(x, im.naturalWidth, im.naturalHeight, 1 / k);
  [...BR.traits.keys()].sort((a, b) => a - b).forEach(id => brTracer(x, BR.traits.get(id).d, im.naturalWidth, im.naturalHeight, 1 / k));
  if (brCreditCarte(BR.s?.carte) || BR.s?.calque?.donnees.src === 'tfh') {
    const credit = (briOfficiel() ? 'Cartes et données : Delta Force (playdeltaforce.com)' + (BRI.corrige ? ', complétées par DFMM' : '') + ' · ' : '') + (BR.s?.calque?.donnees.src === 'tfh' ? 'Zones et phases : TacForce Hub · ' : '') + 'Maps by TacForce Hub · https://tacforcehub.com/';
    x.font = 'bold ' + Math.round(18 * k) + 'px system-ui';
    x.fillStyle = '#151918'; x.fillRect(0, cv.height - 34 * k, x.measureText(credit).width + 20 * k, 34 * k);
    x.fillStyle = '#fff'; x.fillText(credit, 10 * k, cv.height - 10 * k);
  }
  cv.toBlob(b => {
    if (!b) { toast('Image impossible à créer.', true); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(b);
    a.download = 'briefing-' + String((BR.s && BR.s.titre) || 'carte').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '.jpg';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/jpeg', 0.9);
}

// ----- Calques des phases (migration 0046) : zones et repères tracés par Katana, affichés sous les dessins -----
// donnees = { z: [{ t: 'verte'|'rouge'|'grise'|'objectif', n, p: [[x, y], …] }], m: [{ t, c, n, x, y }] } (fractions de la carte).
const BRC_ZONES = { verte: ['Zone verte', '#35D66F', 'rgba(53,214,111,.16)'], rouge: ['Zone rouge', '#E53935', 'rgba(229,57,53,.16)'],
  grise: ['Zone grise (les deux camps)', '#C9CED6', 'rgba(201,206,214,.10)'], objectif: ['Zone d’objectif', '#FFFFFF', 'rgba(255,255,255,.20)'] };
// Phases TacForce Hub (src « tfh ») et occupation (« officiel ») : couleurs, épaisseurs et ordre de dessin de leur page Warfare, sans ombre.
// Les types restent dans leur ordre : neutre, attaque, défense, objectif. [trait, fond, épaisseur, ordre]
const TFH_ZONES = { grise: ['rgba(237,234,224,.55)', null, .4, 0], verte: ['#5FC27E', 'rgba(95,194,126,.1)', .4, 1],
  rouge: ['#E0503C', 'rgba(224,80,60,.1)', .4, 2], objectif: ['rgba(237,234,224,.6)', 'rgba(237,234,224,.16)', .2, 3] };
const BRC_VEHICULES = { auto_assaut: 'Assault Vehicle', bateau: 'Assault Boat' };
const BRC_REPERES = Object.assign({ lettre: 'Lettre (A, D1…)' }, BR_ICONES, { ravitaillement: 'Ravitaillement',
  station: 'Ravitaillement des véhicules', tourelle: 'Mitrailleuse fixe', antiaerien: 'Canon antiaérien', artillerie: 'Artillerie côtière' });
// Anciens repères automatiques des 13 premières phases (16/12/2026), encore dans la base.
const BRC_ANCIENS = new Set(['objectif', 'attaque', 'defense', 'auto_assaut', 'bateau', 'station', 'ravitaillement', 'artillerie', 'antiaerien', 'tourelle']);
// Nettoyer aussi les phases déjà enregistrées, sans réécrire la base à l’ouverture.
function brcRetirerImport(carte, phase) {
  if (!carte || !brTfh(carte) || phase?.donnees.src !== 'tfh' || !phase.nom.startsWith('TFH · ')) return;
  const d = phase.donnees;
  const objectifs = phase.nom.slice('TFH · '.length).split(' / ');
  d.m = (d.m || []).filter(m => {
    if (m.t === 'lettre') return !objectifs.includes(m.n);
    return m.t !== 'tfh' || !BRC_ANCIENS.has(m.i) || !!m.n;
  });
  delete d.v;
}
function brcNettoyer(carte, phase) {
  brcRetirerImport(carte, phase);
  // La base ne garde que la source « tfh » : celle de l'occupation est remise à la lecture, pour le style des zones.
  if (brOccupation(carte, phase)) phase.donnees.src = 'officiel';
}
// Affichage personnel, indépendant de la phase choisie par l’hôte.
const BRC_COUCHES = { zones: 'Zones', contours: 'Frontières', objectif: 'Objectifs', attaque: 'Attaque', defense: 'Défense',
  vehicule: 'Véhicules', ravitaillement: 'Ravitaillements', autres: 'Autres repères' };
const brcMasques = new Set();
// Sur téléphone, la carte s'ouvre avec l'essentiel : le reste se coche dans « Couches ».
function brcMasquesDepart() {
  brcMasques.clear();
  if (Math.min(screen.width, screen.height) < 600) for (const f of ['ravitaillement', 'munitions', 'deplacements']) brcMasques.add('bri-' + f);
}
function brcType(m) {
  if (m.t !== 'tfh') return m.t;
  const i = m.i;
  if (Object.hasOwn(BRC_VEHICULES, i)) return 'vehicule';
  return ({ __proto__: null, vehicle: 'vehicule', supply: 'ravitaillement', resupply: 'ravitaillement',
    objective: 'objectif', attack: 'attaque', defense: 'defense' })[i] || i;
}
function brcCouche(m) {
  const t = brcType(m);
  if (t === 'lettre') return 'objectif';
  if (t === 'station') return 'ravitaillement';
  return Object.hasOwn(BRC_COUCHES, t) ? t : 'autres';
}
function brcVisible(m) {
  return !brcMasques.has(Array.isArray(m.p) ? (m.t === 'objectif' ? 'objectif' : 'zones') : brcCouche(m));
}
// ----- Icônes et véhicules de l'outil de cartes officiel (docs/CARTES-OFFICIELLES-PLAN.md) -----
// Un fichier par carte, cartes/officiel/<clé>.json. Mobile seulement (décision de Katana, 22/12/2026) : la partie « pc » n'est jamais lue.
// icones et vehicules : attaque / défense, par phase. occupation : { icones, vehicules }, ou null.
const BRI_VIDE = { source: '', nbPhases: 0, icones: [], vehicules: [], occupation: null, lu: null, corrige: false };
const BRI = { ...BRI_VIDE, cle: '', etat: '' };
const BRI_FAMILLES = { objectifs: 'Objectifs et bases', vehicules: 'Véhicules', armes: 'Armes fixes', ravitaillement: 'Ravitaillement', munitions: 'Munitions', deplacements: 'Déplacements' };
// Ordre de dessin : l'essentiel au-dessus.
const BRI_ORDRE = ['munitions', 'ravitaillement', 'deplacements', 'armes', 'vehicules', 'objectifs'];
let briNoms = null;
async function briJson(f) { const r = await fetch('cartes/officiel/' + f + '.json'); if (!r.ok) throw Error(); return r.json(); }
// Types posables par Katana : les icônes de carte de l'outil officiel, puis ses images de véhicules (« v_… »).
function briType(noms, t) {
  if (Object.hasOwn(noms.types, t)) return noms.types[t];
  const v = t.startsWith('v_') && Object.hasOwn(noms.vehicules, t.slice(2)) && noms.vehicules[t.slice(2)];
  return v && v.image ? { nom: v.nom, image: v.image, famille: 'vehicules', photo: true } : null;
}
// Corrections de Katana (migration 0101, table briefing_icones), posées par-dessus le fichier officiel.
// a : icônes ajoutées (p : phases, 0 = occupation) ; r : icônes officielles retirées (o : occupation).
const briCle = i => i.t + '|' + i.x + '|' + i.y + '|' + !!i.o;
const briTri = l => l.sort((a, b) => BRI_ORDRE.indexOf(a.famille) - BRI_ORDRE.indexOf(b.famille));
function briCorriger(lu, corr, noms) {
  const retirees = new Set((corr?.r || []).map(briCle));
  const ajouts = (corr?.a || []).flatMap(({ t, x, y, r, n, p }, rang) => {
    const T = briType(noms, t);
    return T ? [{ bri: true, type: t, x, y, r: r || 0, cond: n || '', p, rang, ...T }] : [];
  });
  const liste = (icones, o) => briTri(icones.filter(i => !retirees.has(briCle({ t: i.type, x: i.x, y: i.y, o })))
    .concat(ajouts.map(i => ({ ...i, phases: i.p.filter(n => o ? n === 0 : n > 0 && n <= lu.nbPhases) })).filter(i => i.phases.length)));
  return { icones: liste(lu.icones, false), occupation: lu.occupation && { ...lu.occupation, icones: liste(lu.occupation.icones, true) },
    corrige: !!(ajouts.length || retirees.size) };
}
// À chaque lecture de la séance : les corrections arrivent avec la carte.
function briAppliquer() {
  if (BRI.lu) Object.assign(BRI, briCorriger(BRI.lu, BR.s?.carte?.icones, briNoms));
}
function briLire(d, noms, cle) {
  const lireMode = (M, parPhase) => {
    if (!Array.isArray(M?.icones) || !Array.isArray(M.vehicules)) throw Error();
    const icones = M.icones.map(({ type, x, y, r = 0, cond = '', phases }) => {
      if (!Object.hasOwn(noms.types, type) || ![x, y, r].every(Number.isFinite) || (parPhase && !Array.isArray(phases))) throw Error();
      return { bri: true, type, x, y, r, cond, phases, ...noms.types[type] };
    }).sort((a, b) => BRI_ORDRE.indexOf(a.famille) - BRI_ORDRE.indexOf(b.famille));
    const vehicules = M.vehicules.map(v => {
      if (!Object.hasOwn(noms.vehicules, v.type)) throw Error();
      return { ...v, ...noms.vehicules[v.type] };
    });
    return { icones, vehicules };
  };
  if (d.carte !== cle || !Number.isInteger(d.phases)) throw Error();
  return { source: d.source, nbPhases: d.phases, ...lireMode(d.mobile?.attaque, true), occupation: d.mobile.occupation ? lireMode(d.mobile.occupation) : null };
}
async function briCharger() {
  const carte = BR.s?.carte, cle = (carte && brTfh(carte)) || '';
  if (cle === BRI.cle) return;
  Object.assign(BRI, BRI_VIDE, { cle, etat: cle ? 'Chargement…' : '' });
  if (!cle) return;
  for (const [f, im] of briImages) if (im.rate) briImages.delete(f); // Nouvel essai des images manquées.
  let lu = null;
  try {
    const [d, noms] = await Promise.all([briJson(cle), briNoms || briJson('noms')]);
    lu = briLire(d, noms, cle); briNoms = noms;
  } catch { /* signalé dans le menu */ }
  if (BRI.cle !== cle) return; // Carte changée entre-temps.
  if (lu) { Object.assign(BRI, lu, { lu, etat: '' }); briAppliquer(); }
  else Object.assign(BRI, { cle: '', etat: 'Icônes indisponibles.' }); // Nouvel essai à la prochaine synchronisation.
  brcMenuPeindre(); brDessiner();
}
const briOfficiel = () => !!BR.s?.carte && BRI.source === 'officiel';
// Rang de la phase affichée parmi les phases TFH de la carte (1, 2…). 0 : aucune, ou phase personnelle de Katana.
function briPhase() {
  const id = BR.s?.calque?.id, tfh = (BR.s?.calques || []).filter(k => k.nom.startsWith('TFH · '));
  return tfh.length === BRI.nbPhases ? tfh.findIndex(k => k.id === id) + 1 : 0;
}
// Sans phase : seulement les icônes présentes dans toutes les phases.
function briVisibles() {
  if (!BR.s?.carte) return [];
  const visible = m => !brcMasques.has('bri-' + m.famille);
  if (brOccupation(BR.s.carte, BR.s.calque)) return (BRI.occupation?.icones || []).filter(visible);
  const n = briPhase();
  return BRI.icones.filter(m => visible(m) && (n ? m.phases.includes(n) : m.phases.length === BRI.nbPhases));
}
const briImages = new Map();
function briImage(f) {
  if (!briImages.has(f)) {
    const im = new Image();
    im.onload = () => { brDessiner(); tqDessiner(); };
    im.onerror = () => { im.rate = true; };
    im.src = 'cartes/officiel/' + f;
    briImages.set(f, im);
  }
  return briImages.get(f);
}
const briTaille = (m, W, k) => Math.max(18, Math.min(30, W * k / 40)) / k * (m.photo ? 1.6 : 1);
function briPeindre(x, W, H, k, liste = briVisibles()) {
  for (const m of liste) {
    const taille = briTaille(m, W, k);
    const im = briImage(m.image);
    if (!im.naturalWidth) continue;
    const s = taille / Math.max(im.naturalWidth, im.naturalHeight), l = im.naturalWidth * s, h = im.naturalHeight * s;
    x.save(); x.translate(m.x * W, m.y * H); x.rotate(m.r * Math.PI / 180); x.drawImage(im, -l / 2, -h / 2, l, h); x.restore();
  }
}
// Véhicules à déployer de la phase affichée, par camp.
function briVehicules() {
  const z = $('#br-vehicules'), n = briPhase();
  const liste = brOccupation(BR.s?.carte, BR.s?.calque) ? BRI.occupation?.vehicules || [] : n ? BRI.vehicules.filter(v => v.phase === n) : [];
  z.hidden = !liste.length;
  if (z.hidden) { z.open = false; z.replaceChildren(); return; }
  z.innerHTML = '<summary>Véhicules à déployer</summary><div>' + [['attaque', 'Attaquants'], ['defense', 'Défenseurs'],
    // Occupation : certains véhicules vont au camp qui tient un objectif.
    ...[...new Set(liste.map(v => v.objectif).filter(Boolean))].sort().map(o => [o, 'Objectif ' + o + ' tenu'])].map(([camp, nom]) => {
    const L = liste.filter(v => (v.camp || v.objectif) === camp);
    return '<h3 class="' + esc(camp) + '">' + esc(nom) + '</h3>' + (L.length ? '<ul>' + L.map(v => '<li>' + (v.image ? '<img src="cartes/officiel/' + esc(v.image) + '" alt="">' : '<span></span>')
      + '<div>' + esc(v.nom) + '<small>' + [v.nombre && 'Nombre : ' + v.nombre, v.delai && 'Délai : ' + v.delai + ' s'].filter(Boolean).join(' · ') + '</small></div></li>').join('') + '</ul>'
      : '<p class="small">Aucun véhicule.</p>');
  }).join('') + '</div>';
}
function brcMenu() { briAppliquer(); briCharger(); brcMenuPeindre(); }
function brcMenuPeindre() {
  const menu = $('#br-couches'), phase = BR.s?.calque, integree = !!(BR.s?.carte && brTfh(BR.s.carte));
  if (!menu) return;
  briVehicules();
  // Un seul panneau ouvert à la fois.
  const autre = $('#br-vehicules');
  menu.ontoggle = () => { if (menu.open) autre.open = false; };
  autre.ontoggle = () => { if (autre.open) menu.open = false; };
  $('#br-source').innerHTML = (briOfficiel() ? brCreditIcones(BRI.corrige) : '') + (phase?.donnees.src === 'tfh' ? brCreditZones : brCreditCarte(BR.s?.carte));
  menu.hidden = !phase && !integree;
  if (menu.hidden) { menu.open = false; menu.replaceChildren(); return; }
  const d = phase?.donnees || {}, cle = phase ? String(phase.id) : 'carte';
  if (menu.dataset.phase !== cle) menu.open = false;
  menu.dataset.phase = cle;
  const ligne = (t, nom) => '<label><input type="checkbox" value="' + t + '"' + (brcMasques.has(t) ? '' : ' checked') + '>' + nom + '</label>';
  // Les anciens repères n'ont leur case que si la phase en contient.
  const utiles = new Set(['zones', 'contours', 'objectif', ...(d.m || []).map(brcCouche), ...(d.v || []).flatMap(v => [v.s, 'vehicule'])]);
  const lignes = Object.entries(BRC_COUCHES).filter(([t]) => phase && utiles.has(t)).map(([t, nom]) => {
    const parc = t === 'attaque' || t === 'defense' ? (d.v || []).filter(v => v.s === t) : [];
    const liste = parc.map(v => esc(v.n) + (v.cd == null ? '' : ' · ' + v.cd + ' s')).join('<br>');
    return ligne(t, t === 'objectif' && integree ? 'Zones d’objectif' : nom)
      + (liste ? '<div class="small" data-parc="' + t + '"' + (brcMasques.has(t) || brcMasques.has('vehicule') ? ' hidden' : '') + '>' + liste + '</div>' : '');
  });
  const icones = integree ? '<h3>Icônes</h3>' + Object.entries(BRI_FAMILLES).map(([f, nom]) => ligne('bri-' + f, nom)).join('')
    + '<small role="status">' + BRI.etat + '</small>' + (brHote() ? '<a class="btn sm ghost" href="#briefing-i' + BR.s.carte.id + '">Modifier les icônes</a>' : '') : '';
  menu.innerHTML = '<summary>Couches' + (phase ? ' · ' + esc(phase.nom) : '') + '</summary><div><small>Sur mon écran · Touche une icône en mode déplacement pour lire son nom.</small>' + icones
    + (icones && lignes.length ? '<h3>Zones</h3>' : '') + lignes.join('') + '<button class="btn sm ghost" type="button" data-act="br-couches"></button></div>';
  const bouton = () => { menu.querySelector('button').textContent = menu.querySelector('input:not(:checked)') ? 'Tout afficher' : 'Tout masquer'; };
  bouton();
  menu.onchange = e => {
    const t = e.target.value;
    if (e.target.checked) brcMasques.delete(t); else brcMasques.add(t);
    menu.querySelectorAll('[data-parc]').forEach(el => { el.hidden = brcMasques.has(el.dataset.parc) || brcMasques.has('vehicule'); });
    bouton();
    brDessiner();
  };
}
ACTIONS['br-couches'] = () => {
  const cases = $$('#br-couches input'), afficher = cases.some(c => !c.checked);
  cases.forEach(c => { if (afficher) brcMasques.delete(c.value); else brcMasques.add(c.value); });
  brcMenu(); brDessiner();
  $('#br-couches button').focus();
};
function brcInspecter(p) {
  const d = BR.s?.calque?.donnees || {}, icones = briVisibles();
  if (!BR.img) return;
  const c = brCarteDe(p);
  let cible, distance = 20;
  for (const m of [...(d.m || []).filter(brcVisible), ...icones]) {
    const r = Math.hypot((m.x - c[0]) * BR.img.naturalWidth, (m.y - c[1]) * BR.img.naturalHeight) * BR.v.s;
    if (r <= distance) { cible = m; distance = r; }
  }
  if (cible) {
    if (cible.bri) { toast([cible.nom, cible.cond].filter(Boolean).join(' · ')); return; }
    const t = brcType(cible);
    const nom = t === 'lettre' ? 'Objectif' : (Object.hasOwn(BRC_REPERES, t) ? BRC_REPERES[t] : t);
    const libelle = Object.hasOwn(BRC_VEHICULES, cible.i) ? BRC_VEHICULES[cible.i] : cible.n;
    const parc = t === 'vehicule' && libelle ? (d.v || []).filter(v => v.n === libelle && !brcMasques.has(v.s)) : [];
    const infos = parc.map(v => BRC_COUCHES[v.s] + (v.cd == null ? '' : ' ' + v.cd + ' s'));
    toast([nom, libelle, ...infos].filter(Boolean).join(' · '));
    return;
  }
  const zones = (d.z || []).filter(z => brcVisible(z) && brcDedans(c, z.p));
  if (zones.length) toast(zones.map(z => [BRC_ZONES[z.t][0], z.n].filter(Boolean).join(' ')).join(' · '));
}

// Les contours fermés ne changent pas au zoom. Un nouveau tableau de points crée un nouveau tracé.
const brcContours = new WeakMap();
function brcContour(points, W, H) {
  const ancien = brcContours.get(points);
  if (ancien && ancien.W === W && ancien.H === H) return ancien.trace;
  const trace = new Path2D();
  trace.moveTo(points[0][0] * W, points[0][1] * H);
  for (let i = 1; i < points.length; i++) trace.lineTo(points[i][0] * W, points[i][1] * H);
  trace.closePath();
  brcContours.set(points, { W, H, trace });
  return trace;
}
// ajuste = zoom de la carte entière : chez TacForce Hub, l'épaisseur vaut 0,4 pixel à ce zoom et grossit avec lui.
function brcPeindre(x, d, W, H, k, salle, ajuste) {
  if (!d) return;
  const tfh = d.src === 'tfh' || d.src === 'officiel', rang = z => tfh ? (TFH_ZONES[z.t] || TFH_ZONES.grise)[3] : Number(z.t === 'objectif');
  const Z = (d.z || []).slice().sort((a, b) => rang(a) - rang(b));
  Z.forEach(z => {
    if (!z.p || z.p.length < 3) return;
    const remplir = !salle || brcVisible(z);
    const contour = !salle || (z.t === 'objectif' ? remplir : !brcMasques.has('contours'));
    if (!remplir && !contour) return;
    const trace = brcContour(z.p, W, H);
    if (tfh) {
      const [trait, fond, epaisseur] = TFH_ZONES[z.t] || TFH_ZONES.grise;
      x.save();
      if (remplir && fond) { x.fillStyle = fond; x.fill(trace); }
      if (contour) {
        x.strokeStyle = trait; x.lineWidth = epaisseur / ajuste; x.lineJoin = 'round';
        if (z.t === 'grise') x.setLineDash([6 / ajuste, 5 / ajuste]);
        x.stroke(trace);
      }
      x.restore();
      return;
    }
    const st = BRC_ZONES[z.t] || BRC_ZONES.grise;
    if (remplir) { x.save(); x.fillStyle = st[2]; x.fill(trace); x.restore(); }
    if (!contour) return;
    x.save();
    x.strokeStyle = st[1]; x.lineWidth = (z.t === 'objectif' ? 2.5 : 2) / k; x.lineJoin = 'round';
    if (z.t === 'grise') x.setLineDash([7 / k, 5 / k]);
    x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 2; x.stroke(trace); x.restore();
  });
  // En vue d’ensemble, laisser de la place aux repères proches. Garder les objectifs au premier plan.
  const taille = Math.max(13, Math.min(24, W * k / 45));
  const reperes = (d.m || []).filter(m => !salle || brcVisible(m));
  for (const m of reperes) if (m.t !== 'lettre') brcRepere(x, m, m.x * W, m.y * H, k, taille);
  for (const m of reperes) if (m.t === 'lettre') brcRepere(x, m, m.x * W, m.y * H, k, taille);
}
function brcRepere(x, m, cx, cy, k, taille) {
  const type = brcType(m);
  if (type !== 'lettre') {
    x.save(); x.translate(cx, cy); x.rotate((m.r || 0) * Math.PI / 180);
    const symbole = type === 'vehicule' && m.i === 'bateau' ? 'bateau' : type;
    brIcone(x, BR_FORMES.has(symbole) ? symbole : 'objectif', 0, 0, (m.t === 'tfh' ? taille : 24) / k, m.c); x.restore();
    if (!m.n) return;
    cy += 25 / k;
  }
  const t = String(m.n || '').slice(0, 12), f = 13 / k;
  x.save(); x.font = '800 ' + f + 'px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const w = Math.max(22 / k, x.measureText(t).width + 10 / k), h = 22 / k;
  x.fillStyle = 'rgba(11,16,14,.88)'; x.fillRect(cx - w / 2, cy - h / 2, w, h);
  x.strokeStyle = m.c; x.lineWidth = 2 / k; x.strokeRect(cx - w / 2, cy - h / 2, w, h);
  x.fillStyle = m.c; x.fillText(t, cx, cy + 0.5 / k); x.restore();
}
const brcDedans = (pt, P) => { let a = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1]; if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi)) a = !a; } return a; };

// Phase affichée dans la séance (hôte) : un message « calque » du flux, reçu par tous.
function brMajPhase() {
  const s = $('#br-phase-s'); if (!s) return;
  s.addEventListener('change', () => brEnvoyer('calque', { calque_id: s.value ? Number(s.value) : null }));
}

// ----- Traceur des phases (Katana) : adresse #briefing-t<n° de carte> -----
const TQ = { carte: null, calques: [], id: null, nom: '', ordre: 1, z: [], m: [], hist: [], modif: false, outil: 'main', zt: 'verte', zn: '', enCours: null,
  libelle: '', mt: 'lettre', mc: '#FFFFFF', mn: 'A', ref: null, refOp: 0.5, img: null, v: { s: 1, tx: 0, ty: 0 }, place: false, ptrs: new Map(), pan: null, pinch: null, obs: null, raf: 0, err: '' };
const TQ_OUTILS = [['main', BR_MAIN, 'Déplacer et zoomer'], ['zone', brPicto('M4 7l10-4 7 8-4 10-14-3ZM3 6h2v2H3ZM16 20h2v2h-2Z'), 'Zone : touche chaque coin de la frontière, puis « Fermer la zone »'], ['repere', BR_POINT, 'Repère : touche l’endroit'],
  ['gomme', BR_GOMME, 'Gomme : touche un repère ou une zone'], ['ajuster', brPicto('M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M8 8h8v8H8Z'), 'Ajuster la capture : la faire glisser et la mettre à l’échelle']];
async function rendreTraceur(z, carteId, icones) {
  brQuitterSalle();
  if (!BR.liste || !BR.liste.admin) {
    z.innerHTML = '<p class="mute attente" role="status"><span>Chargement…</span></p>';
    if (!BR.liste && !BR.prom) BR.prom = chargerBriefing().then(() => { BR.prom = null; if (UI.vue === 'briefing' && UI.brSous === (icones ? 'i' : 't') + carteId) rendreBriefing(); });
    else if (BR.liste && !BR.liste.admin) z.innerHTML = note('Le traçage des phases est réservé à l’administration.', 'r');
    return;
  }
  const c = (BR.liste.cartes || []).find(x => x.id === carteId);
  if (!c || (icones && !brTfh(c))) { z.innerHTML = '<a class="cm-retour" href="#briefing-cartes">‹ Cartes et phases</a>' + note('Carte introuvable.', 'r'); return; }
  if (TQ.carte && TQ.carte.id === carteId && !!TQ.ic === !!icones && $('#tq-cv')) return;
  Object.assign(TQ, { carte: c, libelle: '', extra: {}, calques: [], id: null, nom: 'Phase A', ordre: 1, z: [], m: [], hist: [], modif: false, outil: 'main', enCours: null, ref: null, img: null, place: false, ic: icones ? icVide() : null });
  TQ.ptrs.clear(); TQ.pan = TQ.pinch = TQ.tap = null;
  z.innerHTML = '<div class="br-salle"><a class="cm-retour" href="#briefing-cartes">‹ Cartes et phases</a>'
    + (icones ? '<h1 class="eq-h1" style="margin:0">Icônes — ' + esc(c.nom.replace(/^TFH - /, '')) + '</h1>'
      + '<p class="mute small" style="margin:0">Touche une icône pour la déplacer, la tourner ou la retirer. Pour en ajouter une, choisis-la sous la carte. « Enregistrer » la montre à tous dans la salle.</p>'
    : '<h1 class="eq-h1" style="margin:0">Tracer les phases — ' + esc(c.nom) + '</h1>'
    + '<p class="mute small" style="margin:0">Choisis une phase, trace ses zones, puis enregistre-la pour la partager en briefing.' + (brTfh(c) ? ' Pour les icônes : <a href="#briefing-i' + c.id + '">Modifier les icônes</a>.' : '') + '</p>')
    + '<div id="tq-barre" class="br-outils"></div>'
    + '<div class="br-scene" id="tq-scene"><canvas id="tq-cv" aria-label="Carte à tracer"></canvas><span id="tq-source">' + brCreditCarte(c) + '</span>'
    + '<div class="br-zoom"><button type="button" data-act="tq-zoom" data-k="1.4" aria-label="Zoomer">+</button><button type="button" data-act="tq-zoom" data-k="0.7" aria-label="Dézoomer">−</button><button type="button" data-act="tq-recadrer" aria-label="Revenir à la vue de départ">⟲</button></div>'
    + '<div id="tq-msg" class="br-msg" hidden></div></div>'
    + (icones ? '<div id="ic-panneau" class="br-outils"></div>' : '')
    + '<p class="mute small">' + (icones ? '' : 'La capture posée en transparence reste sur ton appareil : elle n’est pas envoyée. ') + 'Cartes : captures du jeu Delta Force, © son éditeur · DFMM est un projet de fans non officiel.</p></div>';
  const cv = $('#tq-cv');
  cv.addEventListener('pointerdown', tqDown); cv.addEventListener('pointermove', tqMove);
  cv.addEventListener('pointerup', tqUp); cv.addEventListener('pointercancel', tqUp);
  cv.addEventListener('wheel', tqRoue, { passive: false });
  cv.addEventListener('dblclick', () => { if (TQ.outil === 'zone') tqFermerZone(); });
  if (TQ.obs) TQ.obs.disconnect();
  TQ.obs = new ResizeObserver(() => tqTaille()); TQ.obs.observe($('#tq-scene'));
  brLireFond(c.fichier).then(im => {
    if (cv !== $('#tq-cv')) return;
    TQ.img = im; tqTaille();
  }, () => { if (cv === $('#tq-cv')) tqMsg('Image de la carte introuvable.'); });
  tqBarre(); tqTaille();
  const [{ data, error }, erreurIc] = await Promise.all([SB.rpc('briefing_calques', { p_carte: carteId }), icones ? icCharger(TQ.ic, c) : '']);
  if (cv !== $('#tq-cv')) return;
  if (error || erreurIc) { tqMsg(error ? erreurRpc(error) : erreurIc); return; }
  TQ.calques = (data || []).filter(k => !icones || brIntegree(c, k));
  // L’ancienne Phase A de Cyclone ne contient que les zones.
  const initiale = (brTfh(c) && TQ.calques.find(k => k.nom === 'TFH · A')) || TQ.calques[0];
  if (initiale) tqOuvrir(initiale.id); else { TQ.ordre = 1; tqBarre(); }
}
function tqMsg(t) { const m = $('#tq-msg'); if (!m) return; m.hidden = !t; m.textContent = t || ''; }
function tqOuvrir(id) {
  const k = TQ.calques.find(x => x.id === id);
  brcNettoyer(TQ.carte, k);
  TQ.extra = k ? { v: k.donnees.v, src: k.donnees.src } : {};
  if (k) Object.assign(TQ, { id: k.id, nom: k.nom, ordre: k.ordre, z: JSON.parse(JSON.stringify(k.donnees.z || [])), m: JSON.parse(JSON.stringify(k.donnees.m || [])) });
  else {
    const n = TQ.calques.length, L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.min(25, n)];
    Object.assign(TQ, { id: null, nom: 'Phase ' + L, ordre: Math.min(50, n + 1), z: [], m: [] });
  }
  if (TQ.outil === 'repere' && brIntegree(TQ.carte, k)) TQ.outil = 'main';
  TQ.hist = []; TQ.modif = false; TQ.enCours = null; tqBarre(); tqDessiner();
}
// Avant de quitter une phase modifiée : demander.
function tqSiEnregistre(suite) {
  if (!TQ.modif) { suite(); return; }
  modal('Changements non enregistrés', '<p>La phase « ' + esc(TQ.nom) + ' » a des changements non enregistrés.</p>', [
    { label: 'Rester', cls: 'ghost' },
    { label: 'Abandonner les changements', cls: 'danger', onClick: () => { TQ.modif = false; suite(); return true; } }]);
}
// Même validation pour le traceur et les lots Warfare.
function tqPhase({ nom, ordre, donnees }) {
  const coord = x => Number.isFinite(x) && x >= -.1 && x <= 1.1;
  const texte = (s, n) => typeof s === 'string' && s.length <= n;
  const { z = [], m = [], v = [], src } = donnees;
  if (!texte(nom, 30) || !nom.trim() || (ordre != null && (!Number.isInteger(ordre) || ordre < 1 || ordre > 50))
      || ![z, m, v].every(Array.isArray) || z.length > 80 || m.length > 300 || v.length > 40
      || !(z.length + m.length + v.length) || (src != null && src !== 'tfh')) throw Error();
  let points = 0;
  for (const a of z) {
    if (typeof a.t !== 'string' || !Object.hasOwn(BRC_ZONES, a.t) || !texte(a.n ?? '', 4) || !Array.isArray(a.p) || a.p.length < 3 || a.p.length > 600
        || !a.p.every(p => Array.isArray(p) && p.length === 2 && p.every(coord))) throw Error();
    points += a.p.length;
  }
  if (points > 12000) throw Error();
  for (const a of m) {
    if (typeof a.t !== 'string' || !coord(a.x) || !coord(a.y) || !texte(a.c, 7) || !/^#[a-f0-9]{6}$/i.test(a.c)
        || !texte(a.n ?? '', 12) || (a.t === 'lettre' && !a.n?.trim())) throw Error();
    if (a.t === 'tfh') {
      if (!texte(a.i, 24) || !/^[a-z0-9_]+$/.test(a.i) || ('r' in a && (!Number.isFinite(a.r) || Math.abs(a.r) > 1000))) throw Error();
    } else if (a.t !== 'lettre' && !Object.hasOwn(BR_ICONES, a.t)) throw Error();
  }
  for (const a of v) {
    if (!['attaque', 'defense'].includes(a.s) || !texte(a.n, 40) || !a.n.trim()
        || (a.cd != null && (!Number.isFinite(a.cd) || a.cd < 0 || a.cd > 3600))) throw Error();
  }
  // Le fichier ne doit pas pouvoir ajouter de champs au dessin ou aux données enregistrées.
  const zones = z.map(({ t, n, p }) => ({ t, n, p }));
  const reperes = m.map(({ t, n, x, y, c, i, r }) => ({ t, n, x, y, c, ...(t === 'tfh' ? { i, r } : {}) }));
  const parc = v.map(({ s, n, cd }) => ({ s, n, cd }));
  return { nom: nom.trim(), ordre, donnees: { z: zones, m: reperes, v: parc, src: src ?? undefined } };
}

function tqBarre() {
  if (TQ.ic) { icBarre(); return; }
  const z = $('#tq-barre'); if (!z) return;
  $('#tq-source').innerHTML = (TQ.extra.src === 'officiel' ? brCreditOfficiel : '') + (TQ.extra.src === 'tfh' ? brCreditZones : brCreditCarte(TQ.carte));
  const integree = brIntegree(TQ.carte, TQ.calques.find(k => k.id === TQ.id));
  const opts = TQ.calques.map(k => '<option value="' + k.id + '"' + (k.id === TQ.id ? ' selected' : '') + '>' + esc(k.nom) + '</option>').join('')
    + '<option value=""' + (TQ.id === null ? ' selected' : '') + '>+ Nouvelle phase</option>';
  let h = '<div class="br-ligne"><label class="small" for="tq-phase">Phase</label><select id="tq-phase">' + opts + '</select>'
    + '<label class="small" for="tq-nom">Nom</label><input id="tq-nom"' + (integree ? ' readonly' : '') + ' maxlength="30" style="width:110px" value="' + esc(TQ.nom) + '">'
    + '<label class="small" for="tq-ordre">Ordre</label><input id="tq-ordre" type="number" min="1" max="50" style="width:64px" value="' + TQ.ordre + '">'
    + '<button type="button" class="btn sm" data-act="tq-enregistrer">' + (TQ.modif || TQ.id === null ? 'Enregistrer' : 'Enregistré ✓') + '</button>'
    + (TQ.id !== null ? '<button type="button" class="btn sm ghost" data-act="tq-dupliquer" title="Nouvelle phase qui part des tracés de celle-ci">Dupliquer</button>' : '')
    + (TQ.id !== null && !integree ? '<button type="button" class="btn sm danger" data-act="tq-supprimer">Supprimer</button>' : '')
    + '</div>';
  h += '<div class="br-ligne"><label class="btn sm ghost" style="cursor:pointer">📷 ' + (TQ.ref ? 'Changer la capture' : 'Poser la capture de la phase') + '<input type="file" id="tq-ref" accept="image/*" hidden></label>'
    + (TQ.ref ? '<label class="br-ep small">Transparence <input type="range" id="tq-op" min="0" max="100" step="5" value="' + Math.round(TQ.refOp * 100) + '"></label>'
      + '<button type="button" class="btn sm ghost" data-act="tq-ref-taille" data-k="1.01" title="Agrandir la capture">⊕</button><button type="button" class="btn sm ghost" data-act="tq-ref-taille" data-k="0.99" title="Réduire la capture">⊖</button>'
      + '<button type="button" class="btn sm ghost" data-act="tq-ref-retirer">Retirer la capture</button>' : '') + '</div>';
  h += '<div class="br-ligne" role="toolbar" aria-label="Outils de traçage">' + TQ_OUTILS.map(([k, ic, t]) => ((k === 'ajuster' && !TQ.ref) || (k === 'repere' && integree)) ? '' : '<button type="button" class="br-o' + (TQ.outil === k ? ' on' : '') + '" data-act="tq-outil" data-o="' + k + '" title="' + esc(t) + '" aria-label="' + esc(t) + '" aria-pressed="' + (TQ.outil === k) + '">' + ic + '</button>').join('')
    + '<button type="button" class="btn sm ghost" data-act="tq-annuler"' + (TQ.hist.length ? '' : ' disabled') + '>Annuler</button>'
    + '<span class="small mute">' + TQ.z.length + ' zone' + (TQ.z.length > 1 ? 's' : '') + ' · ' + TQ.m.length + ' repère' + (TQ.m.length > 1 ? 's' : '') + '</span></div>';
  if (TQ.outil === 'zone') {
    h += '<div class="br-ligne">' + Object.keys(BRC_ZONES).map(k => '<button type="button" class="btn sm ' + (TQ.zt === k ? '' : 'ghost') + '" data-act="tq-zt" data-t="' + k + '" aria-pressed="' + (TQ.zt === k) + '"><span class="tq-pastille" style="background:' + BRC_ZONES[k][1] + '"></span>' + esc(BRC_ZONES[k][0]) + '</button>').join('') + '</div>';
    h += '<div class="br-ligne">' + (TQ.enCours ? '<span class="small">' + TQ.enCours.length + ' point' + (TQ.enCours.length > 1 ? 's' : '') + '</span><button type="button" class="btn sm" data-act="tq-zone-fermer"' + (TQ.enCours.length >= 3 ? '' : ' disabled') + '>Fermer la zone</button><button type="button" class="btn sm ghost" data-act="tq-zone-point">Retirer le dernier point</button><button type="button" class="btn sm ghost" data-act="tq-zone-annuler">Annuler la zone</button>'
      : '<span class="small mute">Touche le premier coin de la frontière, puis les suivants dans l’ordre. Touche le premier point (ou « Fermer la zone ») pour finir.</span>') + '</div>';
  }
  if (TQ.outil === 'repere') {
    h += '<div class="br-ligne">' + Object.keys(BRC_REPERES).map(k => '<button type="button" class="br-i' + (TQ.mt === k ? ' on' : '') + '" aria-pressed="' + (TQ.mt === k) + '" data-act="tq-mt" data-t="' + k + '" title="' + esc(BRC_REPERES[k]) + '">' + (k === 'lettre' ? '<b style="font-size:14px">A</b>' : '<canvas width="90" height="90" aria-hidden="true" data-ico="' + k + '"></canvas>') + '<span>' + esc(BRC_REPERES[k]) + '</span></button>').join('') + '</div>'
      + '<div class="br-ligne">' + BR_COULEURS.map(c => '<button type="button" class="br-c' + (TQ.mc === c ? ' on' : '') + '" aria-pressed="' + (TQ.mc === c) + '" data-act="tq-mc" data-c="' + c + '" style="background:' + c + '" aria-label="Couleur ' + c + '"></button>').join('')
      + (TQ.mt === 'lettre' ? '<label class="small" for="tq-mn">Texte</label><input id="tq-mn" maxlength="12" style="width:90px" value="' + esc(TQ.mn) + '">'
        : '<label class="small" for="tq-libelle">Nom facultatif</label><input id="tq-libelle" maxlength="12" style="width:120px" value="' + esc(TQ.libelle) + '">') + '</div>';
  }
  z.innerHTML = h;
  const ph = $('#tq-phase'); if (ph) ph.addEventListener('change', () => { const val = ph.value ? Number(ph.value) : null; ph.value = TQ.id === null ? '' : String(TQ.id); tqSiEnregistre(() => tqOuvrir(val)); });
  const nm = $('#tq-nom'); if (nm) nm.addEventListener('input', () => { TQ.nom = nm.value; tqModifie(false); });
  const od = $('#tq-ordre'); if (od) od.addEventListener('input', () => { TQ.ordre = Math.min(50, Math.max(1, Number(od.value) || 1)); tqModifie(false); });
  const op = $('#tq-op'); if (op) op.addEventListener('input', () => { TQ.refOp = Number(op.value) / 100; tqDessiner(); });
  const lib = $('#tq-libelle'); if (lib) lib.addEventListener('input', () => { TQ.libelle = lib.value.trim(); });
  const mn = $('#tq-mn'); if (mn) mn.addEventListener('input', () => { TQ.mn = mn.value.trim(); });
  const rf = $('#tq-ref'); if (rf) rf.addEventListener('change', () => { if (rf.files && rf.files[0]) tqPoserRef(rf.files[0]); });
  $$('#tq-barre canvas[data-ico]').forEach(c => brIcone(c.getContext('2d'), c.dataset.ico, 45, 45, 81, TQ.mc));
}
// Le bouton « Enregistrer » montre s'il reste des changements (sans redessiner toute la barre pendant la saisie).
function tqModifie(snap) {
  if (snap !== false) tqDessiner();
  TQ.modif = true;
  const b = $('[data-act="tq-enregistrer"]'); if (b) b.textContent = 'Enregistrer';
}
function tqHist() { TQ.hist.push(JSON.stringify({ z: TQ.z, m: TQ.m })); if (TQ.hist.length > 80) TQ.hist.shift(); }
ACTIONS['tq-outil'] = b => { if (TQ.enCours && b.dataset.o !== 'zone') TQ.enCours = null; TQ.outil = b.dataset.o; tqBarre(); tqDessiner(); };
ACTIONS['tq-zt'] = b => { TQ.zt = b.dataset.t; tqBarre(); };
ACTIONS['tq-mt'] = b => { TQ.mt = b.dataset.t; TQ.libelle = ''; tqBarre(); };
ACTIONS['tq-mc'] = b => { TQ.mc = b.dataset.c; tqBarre(); };
ACTIONS['tq-annuler'] = () => { const h = TQ.hist.pop(); if (!h) return; const o = JSON.parse(h); TQ.z = o.z; TQ.m = o.m; TQ.modif = true; tqBarre(); tqDessiner(); };
ACTIONS['tq-zone-fermer'] = () => tqFermerZone();
ACTIONS['tq-zone-point'] = () => { if (TQ.enCours) { TQ.enCours.pop(); if (!TQ.enCours.length) TQ.enCours = null; tqBarre(); tqDessiner(); } };
ACTIONS['tq-zone-annuler'] = () => { TQ.enCours = null; tqBarre(); tqDessiner(); };
function tqFermerZone() {
  if (!TQ.enCours || TQ.enCours.length < 3) { toast('Une zone a au moins 3 coins.', true); return; }
  tqHist(); TQ.z.push({ t: TQ.zt, n: '', p: TQ.enCours }); TQ.enCours = null; TQ.modif = true; tqBarre(); tqDessiner();
}
ACTIONS['tq-enregistrer'] = async b => {
  if (!TQ.carte) return;
  if (TQ.enCours) { toast('Ferme ou annule d’abord la zone en cours.', true); return; }
  const nom = String(TQ.nom || '').trim(); if (!nom) { toast('Donne un nom à la phase.', true); return; }
  b.disabled = true;
  const { data, error } = await SB.rpc('briefing_calque_enregistrer', { p_carte: TQ.carte.id, p_id: TQ.id, p_nom: nom, p_ordre: TQ.ordre, p_donnees: { ...TQ.extra, src: TQ.extra.src === 'tfh' ? 'tfh' : undefined, z: TQ.z, m: TQ.m } });
  b.disabled = false;
  if (error) { toast(erreurRpc(error), true); return; }
  const r = await SB.rpc('briefing_calques', { p_carte: TQ.carte.id });
  if (!r.error) TQ.calques = r.data || [];
  TQ.id = data; TQ.nom = nom; TQ.modif = false; tqBarre();
  toast('Phase « ' + nom + ' » enregistrée.');
};
ACTIONS['tq-dupliquer'] = () => tqSiEnregistre(() => {
  const n = TQ.calques.length, L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.min(25, n)];
  TQ.id = null; TQ.nom = 'Phase ' + L; TQ.ordre = Math.min(50, n + 1); TQ.hist = []; TQ.modif = true;
  if (TQ.extra.src === 'officiel') TQ.extra = {}; // Copie : tracés de Katana, comme après enregistrement.
  tqBarre(); tqDessiner(); toast('Copie prête : modifie-la, puis « Enregistrer ».');
});
ACTIONS['tq-supprimer'] = () => {
  if (TQ.id === null) return;
  modal('Supprimer la phase', '<p>La phase « ' + esc(TQ.nom) + ' » et ses tracés sont supprimés. Une séance qui l’affiche n’affiche plus de phase.</p>', [
    { label: 'Annuler', cls: 'ghost' },
    { label: 'Supprimer', cls: 'danger', onClick: async () => {
      const { error } = await SB.rpc('briefing_calque_supprimer', { p_id: TQ.id });
      if (error) { toast(erreurRpc(error), true); return false; }
      TQ.calques = TQ.calques.filter(k => k.id !== TQ.id); TQ.modif = false;
      tqOuvrir(TQ.calques.length ? TQ.calques[0].id : null); toast('Phase supprimée.'); return true;
    } }]);
};
// Capture de référence : lue sur l'appareil, jamais envoyée ; posée à la largeur de la carte, puis ajustable.
function tqPoserRef(f) {
  const u = URL.createObjectURL(f), im = new Image();
  im.onload = () => {
    if (!TQ.img) { toast('Attends que la carte soit chargée.', true); return; }
    const s = TQ.img.naturalWidth / im.naturalWidth;
    TQ.ref = { img: im, x: 0, y: (TQ.img.naturalHeight - im.naturalHeight * s) / 2, s };
    TQ.outil = 'ajuster'; tqBarre(); tqDessiner();
    toast('Capture posée. Fais-la glisser pour l’aligner sur la carte (⊕ ⊖ pour la taille), puis choisis l’outil Zone.');
  };
  im.onerror = () => toast('Image illisible.', true);
  im.src = u;
}
ACTIONS['tq-ref-retirer'] = () => { TQ.ref = null; if (TQ.outil === 'ajuster') TQ.outil = 'main'; tqBarre(); tqDessiner(); };
ACTIONS['tq-ref-taille'] = b => {
  const R = TQ.ref; if (!R || !TQ.img) return;
  const k = Number(b.dataset.k), cx = TQ.img.naturalWidth / 2, cy = TQ.img.naturalHeight / 2;
  R.x = cx - (cx - R.x) * k; R.y = cy - (cy - R.y) * k; R.s *= k; tqDessiner();
};
// Vue : mêmes règles que la salle (zoom jusqu'à 16 fois).
function tqTaille() {
  const sc = $('#tq-scene'), cv = $('#tq-cv'); if (!sc || !cv) return;
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(sc.clientWidth * dpr); cv.height = Math.round(sc.clientHeight * dpr); cv.style.width = sc.clientWidth + 'px'; cv.style.height = sc.clientHeight + 'px';
  if (!TQ.place) tqRecadrer();
  tqDessiner();
}
function tqAjuste() { const sc = $('#tq-scene'), im = TQ.img; if (!sc || !im) return 1; return Math.min(sc.clientWidth / im.naturalWidth, sc.clientHeight / im.naturalHeight) || 1; }
function tqRecadrer() {
  const sc = $('#tq-scene'), im = TQ.img; if (!sc || !im) return;
  const s = tqAjuste(); TQ.v = { s, tx: (sc.clientWidth - im.naturalWidth * s) / 2, ty: (sc.clientHeight - im.naturalHeight * s) / 2 }; TQ.place = true;
}
function tqZoomer(k, sx, sy) {
  if (!TQ.img) return;
  const sc = $('#tq-scene'); if (sx == null) { sx = sc.clientWidth / 2; sy = sc.clientHeight / 2; }
  const s0 = tqAjuste(), s = Math.min(16 * s0, Math.max(0.5 * s0, TQ.v.s * k)), f = s / TQ.v.s;
  TQ.v = { s, tx: sx - (sx - TQ.v.tx) * f, ty: sy - (sy - TQ.v.ty) * f }; tqDessiner();
}
ACTIONS['tq-zoom'] = b => tqZoomer(Number(b.dataset.k));
ACTIONS['tq-recadrer'] = () => { tqRecadrer(); tqDessiner(); };
function tqRoue(e) {
  e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(), k = Math.exp(-e.deltaY * 0.0015);
  if (TQ.outil === 'ajuster' && TQ.ref) { const R = TQ.ref, p = tqCarteDe({ x: e.clientX - r.left, y: e.clientY - r.top }, true); R.x = p[0] - (p[0] - R.x) * k; R.y = p[1] - (p[1] - R.y) * k; R.s *= k; tqDessiner(); return; }
  tqZoomer(k, e.clientX - r.left, e.clientY - r.top);
}
function tqPt(e) { const r = $('#tq-cv').getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
// Point de l'écran -> carte (fractions ; en pixels de la carte si px).
function tqCarteDe(p, px) { const im = TQ.img, X = (p.x - TQ.v.tx) / TQ.v.s, Y = (p.y - TQ.v.ty) / TQ.v.s; return px ? [X, Y] : [brArr(X / im.naturalWidth), brArr(Y / im.naturalHeight)]; }
function tqDown(e) {
  if (!TQ.img) return;
  e.currentTarget.setPointerCapture(e.pointerId);
  const p = tqPt(e); TQ.ptrs.set(e.pointerId, p);
  if (TQ.ptrs.size === 2) {
    TQ.pan = null; if (TQ.ic) TQ.ic.glisse = null; const [a, b] = [...TQ.ptrs.values()];
    TQ.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, v: Object.assign({}, TQ.v), r: TQ.ref ? Object.assign({}, TQ.ref) : null };
    return;
  }
  if (TQ.ptrs.size > 2) return;
  const o = TQ.outil, im = TQ.img;
  if (TQ.ic) { icAppui(p); return; }
  if (o === 'main') { TQ.pan = { x: p.x, y: p.y, tx: TQ.v.tx, ty: TQ.v.ty }; return; }
  if (o === 'ajuster') { if (TQ.ref) TQ.pan = { x: p.x, y: p.y, rx: TQ.ref.x, ry: TQ.ref.y, ref: true }; return; }
  TQ.tap = { x: p.x, y: p.y };
  if (o === 'zone') {
    // Toucher le premier point ferme la zone.
    if (TQ.enCours && TQ.enCours.length >= 3) {
      const q = TQ.enCours[0], sx = q[0] * im.naturalWidth * TQ.v.s + TQ.v.tx, sy = q[1] * im.naturalHeight * TQ.v.s + TQ.v.ty;
      if (Math.hypot(sx - p.x, sy - p.y) < 16) { TQ.tap = null; tqFermerZone(); return; }
    }
  }
}
function tqMove(e) {
  if (!TQ.ptrs.has(e.pointerId)) return;
  const p = tqPt(e); TQ.ptrs.set(e.pointerId, p);
  if (TQ.pinch && TQ.ptrs.size >= 2) {
    const [a, b] = [...TQ.ptrs.values()], P = TQ.pinch, d = Math.hypot(a.x - b.x, a.y - b.y) || 1, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (TQ.outil === 'ajuster' && P.r && TQ.ref) {
      const k = d / P.d, cx = (P.m.x - TQ.v.tx) / TQ.v.s, cy = (P.m.y - TQ.v.ty) / TQ.v.s;
      TQ.ref.s = P.r.s * k; TQ.ref.x = cx - (cx - P.r.x) * k + (m.x - P.m.x) / TQ.v.s; TQ.ref.y = cy - (cy - P.r.y) * k + (m.y - P.m.y) / TQ.v.s;
    } else {
      const s0 = tqAjuste(), s = Math.min(16 * s0, Math.max(0.5 * s0, P.v.s * d / P.d)), cx = (P.m.x - P.v.tx) / P.v.s, cy = (P.m.y - P.v.ty) / P.v.s;
      TQ.v = { s, tx: m.x - cx * s, ty: m.y - cy * s };
    }
    TQ.tap = null; tqDessiner(); return;
  }
  if (TQ.pan) {
    if (TQ.pan.ref) { TQ.ref.x = TQ.pan.rx + (p.x - TQ.pan.x) / TQ.v.s; TQ.ref.y = TQ.pan.ry + (p.y - TQ.pan.y) / TQ.v.s; }
    else { TQ.v.tx = TQ.pan.tx + p.x - TQ.pan.x; TQ.v.ty = TQ.pan.ty + p.y - TQ.pan.y; }
    tqDessiner(); return;
  }
  if (TQ.ic?.glisse) { icGlisser(p); return; }
  // Un doigt qui glisse avec un outil de traçage : déplace la carte (pas de point posé).
  if (TQ.tap && Math.hypot(p.x - TQ.tap.x, p.y - TQ.tap.y) > 8) { TQ.pan = { x: p.x, y: p.y, tx: TQ.v.tx, ty: TQ.v.ty }; TQ.tap = null; }
}
function tqUp(e) {
  TQ.ptrs.delete(e.pointerId);
  if (TQ.pinch) { if (TQ.ptrs.size < 2) TQ.pinch = null; TQ.tap = null; return; }
  TQ.pan = null;
  if (TQ.ic?.glisse) { const bouge = TQ.ic.glisse.bouge; TQ.ic.glisse = null; if (bouge) { TQ.tap = null; icBarre(); return; } }
  const t = TQ.tap; TQ.tap = null; if (!t || !TQ.img) return;
  if (e.type === 'pointercancel') return;
  if (TQ.ic) { icToucher(t); return; }
  const c = tqCarteDe(t), o = TQ.outil;
  if (o === 'zone') { TQ.enCours = TQ.enCours || []; if (TQ.enCours.length < 600) TQ.enCours.push(c); tqBarre(); tqDessiner(); }
  else if (o === 'repere') {
    if (TQ.mt === 'lettre' && !TQ.mn) { toast('Écris le texte de la lettre (ex. : D1).', true); return; }
    tqHist(); TQ.m.push({ ...(TQ.mt === 'ravitaillement' ? { t: 'tfh', i: TQ.mt } : { t: TQ.mt }), c: TQ.mc, n: TQ.mt === 'lettre' ? TQ.mn.slice(0, 12) : TQ.libelle, x: c[0], y: c[1] });
    if (TQ.mt === 'lettre') TQ.mn = tqLettreSuivante(TQ.mn);
    tqModifie(); tqBarre();
  } else if (o === 'gomme') tqGommer(t);
}
// A -> B, D1 -> D2 : la lettre suivante est prête après chaque pose.
function tqLettreSuivante(n) {
  const m = /^(.*?)(\d+)$/.exec(n); if (m) return m[1] + (Number(m[2]) + 1);
  if (/^[A-Y]$/.test(n)) return String.fromCharCode(n.charCodeAt(0) + 1);
  return n;
}
function tqProche(p) {
  const im = TQ.img, W = im.naturalWidth, H = im.naturalHeight, ecran = q => [q[0] * W * TQ.v.s + TQ.v.tx, q[1] * H * TQ.v.s + TQ.v.ty];
  let best = -1, bd = 18;
  TQ.m.forEach((m, i) => { const s = ecran([m.x, m.y]), d = Math.hypot(s[0] - p.x, s[1] - p.y); if (d < bd) { bd = d; best = i; } });
  return best;
}
function tqGommer(p) {
  const best = tqProche(p);
  if (best >= 0) { tqHist(); TQ.m.splice(best, 1); tqModifie(); tqBarre(); return; }
  const c = tqCarteDe(p);
  // Zone touchée : d'abord les objectifs (dessinés au-dessus), puis la plus récente.
  const ordre = TQ.z.map((z, i) => i).sort((a, b) => ((TQ.z[b].t === 'objectif') - (TQ.z[a].t === 'objectif')) || (b - a));
  const i = ordre.find(k => brcDedans(c, TQ.z[k].p));
  if (i == null) { toast('Touche un repère ou l’intérieur d’une zone pour l’effacer.'); return; }
  tqHist(); TQ.z.splice(i, 1); tqModifie(); tqBarre();
}
function tqDessiner() { if (!TQ.raf) TQ.raf = requestAnimationFrame(() => { TQ.raf = 0; tqPeindre(); }); }
function tqPeindre() {
  const cv = $('#tq-cv'); if (!cv) return;
  const x = cv.getContext('2d'), dpr = window.devicePixelRatio || 1;
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0B100E'; x.fillRect(0, 0, cv.width, cv.height);
  if (!TQ.img) { x.fillStyle = '#AAB5AF'; x.font = (15 * dpr) + 'px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('Chargement de la carte…', cv.width / 2, cv.height / 2); return; }
  const im = TQ.img, k = TQ.v.s, W = im.naturalWidth, H = im.naturalHeight;
  x.setTransform(dpr * k, 0, 0, dpr * k, dpr * TQ.v.tx, dpr * TQ.v.ty);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(im, 0, 0);
  if (TQ.ref) { x.save(); x.globalAlpha = TQ.refOp; x.drawImage(TQ.ref.img, TQ.ref.x, TQ.ref.y, TQ.ref.img.naturalWidth * TQ.ref.s, TQ.ref.img.naturalHeight * TQ.ref.s); x.restore(); }
  brcPeindre(x, { z: TQ.z, m: TQ.m, src: TQ.extra.src }, W, H, k, false, Math.min(cv.clientWidth / W, cv.clientHeight / H) || 1);
  if (TQ.ic) icPeindre(x, W, H, k);
  const E = TQ.enCours;
  if (E && E.length) {
    const st = BRC_ZONES[TQ.zt];
    x.save(); x.strokeStyle = st[1]; x.lineWidth = 2 / k; x.setLineDash([6 / k, 4 / k]);
    x.beginPath(); x.moveTo(E[0][0] * W, E[0][1] * H); E.slice(1).forEach(q => x.lineTo(q[0] * W, q[1] * H)); x.stroke(); x.setLineDash([]);
    E.forEach((q, i) => { x.beginPath(); x.arc(q[0] * W, q[1] * H, (i === 0 ? 7 : 4) / k, 0, 7); x.fillStyle = i === 0 ? '#FFFFFF' : st[1]; x.fill(); x.lineWidth = 1.5 / k; x.strokeStyle = '#000'; x.stroke(); });
    x.restore();
  }
}

// ----- Icônes d'une carte (Katana) : adresse #briefing-i<n° de carte> -----
// Demande du 22/12/2026 : l'outil officiel n'est pas à jour. Même scène que le traceur (TQ), avec TQ.ic en plus.
// corr = différences avec le fichier officiel ({ a, r }, voir briCorriger). sel : rang dans corr.a, ou icône officielle.
const icVide = () => ({ lu: null, corr: { a: [], r: [] }, version: 0, sel: null, arme: '', famille: 'armes', hist: [], refaire: [], modif: false, glisse: null });
const icBrouillon = () => 'dfmm-icones-' + TQ.carte.id;
const icR5 = v => Math.round(Math.min(1, Math.max(0, v)) * 1e5) / 1e5;
async function icCharger(ic, carte) {
  const cle = brTfh(carte);
  try {
    const [d, noms, r] = await Promise.all([briJson(cle), briNoms || briJson('noms'), SB.rpc('briefing_icones', { p_carte: carte.id })]);
    if (r.error) return erreurRpc(r.error);
    briNoms = noms;
    Object.assign(ic, { version: r.data.version, corr: { a: r.data.donnees.a, r: r.data.donnees.r } });
    // Travail coupé avant « Enregistrer » : repris seulement si la carte n'a pas changé depuis.
    let b = null; try { b = JSON.parse(localStorage.getItem('dfmm-icones-' + carte.id)); } catch { /* rien à reprendre */ }
    if (b?.version === ic.version && Array.isArray(b.corr?.a) && Array.isArray(b.corr?.r)) { ic.corr = b.corr; ic.modif = true; toast('Ton travail non enregistré est repris.'); }
    ic.lu = briLire(d, noms, cle);
    return '';
  } catch { return 'Icônes indisponibles. Vérifie ta connexion, puis rouvre la page.'; }
}
// Phases de la carte : { n, nom }, n = 0 pour l'occupation.
const icPhases = () => {
  const l = TQ.calques.filter(k => k.nom.startsWith('TFH · ')).map((k, i) => ({ id: k.id, n: i + 1, nom: k.nom.slice('TFH · '.length) }));
  const o = TQ.ic.lu.occupation && TQ.calques.find(k => brOccupation(TQ.carte, k));
  return o ? l.concat({ id: o.id, n: 0, nom: BR_OCCUPATION }) : l;
};
const icPhase = () => icPhases().find(p => p.id === TQ.id)?.n ?? 1;
function icListe() {
  const ic = TQ.ic; if (!ic.lu || !TQ.calques.length) return [];
  const n = icPhase(), c = briCorriger(ic.lu, ic.corr, briNoms);
  return n ? c.icones.filter(i => i.phases.includes(n)) : c.occupation?.icones || [];
}
const icEstSel = m => typeof TQ.ic.sel === 'number' ? m.rang === TQ.ic.sel : !!TQ.ic.sel && m.rang == null && m.type === TQ.ic.sel.type && m.x === TQ.ic.sel.x && m.y === TQ.ic.sel.y;
const icSel = () => icListe().find(icEstSel);
// Avant chaque changement : garder l'état pour « Annuler ».
function icHist() { const ic = TQ.ic; ic.hist.push(JSON.stringify(ic.corr)); if (ic.hist.length > 80) ic.hist.shift(); ic.refaire = []; }
function icChange() {
  const ic = TQ.ic; ic.modif = true;
  try { localStorage.setItem(icBrouillon(), JSON.stringify({ version: ic.version, corr: ic.corr })); } catch { /* sans copie locale */ }
  tqDessiner();
}
// L'icône choisie devient modifiable : une icône officielle est retirée puis remise dans les ajouts de Katana.
function icPrendre() {
  const ic = TQ.ic;
  if (typeof ic.sel === 'number') return ic.corr.a[ic.sel];
  const m = icSel(), o = !icPhase(); if (!m) return null;
  // Même icône écrite deux fois par la source (angle ou condition selon la phase) : l'autre est gardée aussi.
  const freres = (o ? ic.lu.occupation : ic.lu).icones.filter(i => i.type === m.type && i.x === m.x && i.y === m.y);
  ic.corr.r.push({ t: m.type, x: m.x, y: m.y, o });
  for (const i of freres) {
    ic.corr.a.push({ t: i.type, x: i.x, y: i.y, r: ((i.r % 360) + 360) % 360, n: i.cond.slice(0, 80), p: o ? [0] : [...i.phases] });
    if (o || i.phases.includes(icPhase())) ic.sel = ic.corr.a.length - 1;
  }
  return ic.corr.a[ic.sel];
}
const icEcran = m => [m.x * TQ.img.naturalWidth * TQ.v.s + TQ.v.tx, m.y * TQ.img.naturalHeight * TQ.v.s + TQ.v.ty];
const icDistance = (m, p) => { const e = icEcran(m); return Math.hypot(e[0] - p.x, e[1] - p.y); };
function icAppui(p) {
  const m = TQ.ic.arme ? null : icSel();
  TQ.tap = p;
  if (m && icDistance(m, p) < 24) TQ.ic.glisse = { p, x: m.x, y: m.y, bouge: false };
}
function icGlisser(p) {
  const ic = TQ.ic, g = ic.glisse;
  if (!g.bouge) {
    if (Math.hypot(p.x - g.p.x, p.y - g.p.y) < 5) return;
    icHist(); if (!icPrendre()) { ic.glisse = null; return; }
    g.bouge = true;
  }
  const a = ic.corr.a[ic.sel];
  a.x = icR5(g.x + (p.x - g.p.x) / TQ.v.s / TQ.img.naturalWidth); a.y = icR5(g.y + (p.y - g.p.y) / TQ.v.s / TQ.img.naturalHeight);
  icChange();
}
function icToucher(p) {
  const ic = TQ.ic; if (!ic.lu || !TQ.calques.length) return;
  if (ic.arme) {
    const c = tqCarteDe(p, true), x = c[0] / TQ.img.naturalWidth, y = c[1] / TQ.img.naturalHeight;
    if (x < 0 || x > 1 || y < 0 || y > 1) { toast('Touche l’intérieur de la carte.', true); return; }
    if (ic.corr.a.length >= 300) { toast('300 icônes ajoutées au plus par carte.', true); return; }
    icHist(); ic.corr.a.push({ t: ic.arme, x: icR5(x), y: icR5(y), r: 0, n: '', p: [icPhase()] });
    ic.sel = ic.corr.a.length - 1; ic.arme = ''; icChange(); icBarre(); return;
  }
  // La plus proche ; à égalité, celle du dessus.
  let m = null, d = 24;
  for (const i of icListe()) { const e = icDistance(i, p); if (e <= d) { d = e; m = i; } }
  ic.sel = !m ? null : m.rang ?? { type: m.type, x: m.x, y: m.y };
  icBarre(); tqDessiner();
}
function icPeindre(x, W, H, k) {
  const liste = icListe(); briPeindre(x, W, H, k, liste);
  const m = liste.find(icEstSel); if (!m) return;
  x.save(); x.beginPath(); x.arc(m.x * W, m.y * H, briTaille(m, W, k) * .75, 0, 7);
  x.lineWidth = 5 / k; x.strokeStyle = '#000'; x.stroke(); x.lineWidth = 2.5 / k; x.strokeStyle = '#FFC107'; x.stroke(); x.restore();
}
function icBarre() {
  const z = $('#tq-barre'), ic = TQ.ic, q = $('#ic-panneau'); if (!z || !q) return;
  $('#tq-source').innerHTML = (ic.lu?.source === 'officiel' ? brCreditIcones(ic.corr.a.length + ic.corr.r.length > 0) : '') + brCreditCarte(TQ.carte);
  if (!ic.lu || !TQ.calques.length) { z.innerHTML = ''; q.innerHTML = '<p class="mute" style="margin:0" role="status">Chargement des icônes…</p>'; return; }
  const P = icPhases(), m = icSel(), bouton = (act, nom, plus = '') => '<button type="button" class="btn sm ghost" data-act="' + act + '"' + plus + '>' + nom + '</button>';
  z.innerHTML = '<div class="br-ligne"><label class="small" for="ic-phase">Phase</label><select id="ic-phase">' + P.map(k => '<option value="' + k.id + '"' + (k.id === TQ.id ? ' selected' : '') + '>' + esc(k.nom) + '</option>').join('') + '</select>'
    + bouton('ic-annuler', 'Annuler', ic.hist.length ? '' : ' disabled') + bouton('ic-refaire', 'Rétablir', ic.refaire.length ? '' : ' disabled')
    + '<button type="button" class="btn sm" data-act="ic-enregistrer"' + (ic.modif ? '' : ' disabled') + '>' + (ic.modif ? 'Enregistrer' : 'Enregistré ✓') + '</button></div>';
  $('#ic-phase').onchange = e => { ic.sel = null; tqOuvrir(Number(e.target.value)); };
  if (ic.arme) {
    q.innerHTML = '<h2>' + esc(briType(briNoms, ic.arme).nom) + '</h2><p style="margin:0" role="status">Touche la carte à l’endroit voulu. Deux doigts pour zoomer.</p><div class="br-ligne">' + bouton('ic-fermer', 'Choisir une autre icône') + '</div>';
    return;
  }
  if (m) {
    const phases = m.rang == null ? (icPhase() ? m.phases : [0]) : m.p, r = Math.round(((m.r % 360) + 360) % 360);
    q.innerHTML = '<div class="br-ligne"><h2>' + esc(m.nom) + '</h2><span class="small mute">' + (m.rang == null ? 'Icône officielle' : 'Placée par DFMM') + '</span></div>'
      + '<div class="br-ligne ic-fleches"><span class="small">Ajuster</span>' + [['←', -1, 0, 'à gauche'], ['↑', 0, -1, 'en haut'], ['↓', 0, 1, 'en bas'], ['→', 1, 0, 'à droite']].map(([f, dx, dy, t]) => bouton('ic-bouger', f, ' data-x="' + dx + '" data-y="' + dy + '" aria-label="Déplacer ' + t + '"')).join('') + '</div>'
      + '<label class="br-ligne small" for="ic-angle">Orientation <input type="range" id="ic-angle" min="0" max="360" step="1" value="' + r + '" style="flex:1"><output id="ic-angle-v">' + r + '°</output></label>'
      + '<div class="br-ligne ic-phases" role="group" aria-label="Phases où l’icône est visible"><span class="small">Visible en</span>'
      // Une icône officielle de l'occupation et une d'attaque / défense sont deux icônes séparées dans la source.
      + P.map(k => '<label><input type="checkbox" value="' + k.n + '"' + (phases.includes(k.n) ? ' checked' : '') + '>' + esc(k.nom) + '</label>').join('') + '</div>'
      + '<label class="small" for="ic-note">Note facultative, lue en touchant l’icône</label><input type="text" id="ic-note" maxlength="80" value="' + esc(m.cond) + '">'
      + '<div class="br-ligne">' + bouton('ic-encore', 'En poser une autre') + '<button type="button" class="btn sm danger" data-act="ic-retirer">Retirer</button>' + bouton('ic-fermer', 'Terminé') + '</div>';
    // Un seul « Annuler » par réglage, même si le curseur passe par cent valeurs.
    let garde = false;
    const modifier = fn => { if (!garde) { icHist(); garde = true; } const a = icPrendre(); if (a) { fn(a); icChange(); } };
    const angle = $('#ic-angle'); angle.oninput = () => { $('#ic-angle-v').textContent = angle.value + '°'; modifier(a => { a.r = Number(angle.value) % 360; }); };
    angle.onchange = icBarre;
    const mot = $('#ic-note'); mot.oninput = () => modifier(a => { a.n = mot.value.trim(); }); mot.onchange = icBarre;
    q.querySelector('.ic-phases').onchange = e => {
      const p = [...q.querySelectorAll('.ic-phases input:checked')].map(c => Number(c.value));
      if (!p.length) { e.target.checked = true; toast('Garde au moins une phase, ou touche « Retirer ».', true); return; }
      modifier(a => { a.p = p; });
      if (!p.includes(icPhase())) { ic.sel = null; toast('Icône gardée dans les autres phases cochées.'); }
      icBarre();
    };
    return;
  }
  const types = Object.keys(briNoms.types).concat(Object.keys(briNoms.vehicules).map(t => 'v_' + t)).filter(t => briType(briNoms, t)?.famille === ic.famille);
  const retirees = ic.corr.r.map((i, rang) => ({ ...i, rang })).filter(i => !!i.o === !icPhase());
  q.innerHTML = '<h2>Ajouter une icône</h2><select id="ic-famille" aria-label="Famille d’icônes">' + Object.entries(BRI_FAMILLES).map(([f, nom]) => '<option value="' + f + '"' + (f === ic.famille ? ' selected' : '') + '>' + nom + '</option>').join('') + '</select>'
    + '<div class="ic-choix">' + types.map(t => { const T = briType(briNoms, t); return '<button type="button" data-act="ic-poser" data-t="' + t + '"><img src="cartes/officiel/' + esc(T.image) + '" alt="">' + esc(T.nom) + '</button>'; }).join('') + '</div>'
    + (retirees.length ? '<details><summary class="small">Icônes officielles retirées ou modifiées (' + retirees.length + ')</summary>' + retirees.map(i => '<div class="br-ligne"><span class="small">' + esc(briType(briNoms, i.t)?.nom || i.t) + '</span>' + bouton('ic-remettre', 'Remettre', ' data-i="' + i.rang + '"') + '</div>').join('') + '</details>' : '')
    + (ic.corr.a.length + ic.corr.r.length ? '<div class="br-ligne">' + bouton('ic-officielles', 'Revenir aux icônes officielles') + '</div>' : '');
  $('#ic-famille').onchange = e => { ic.famille = e.target.value; icBarre(); };
}
ACTIONS['ic-poser'] = b => { TQ.ic.arme = b.dataset.t; icBarre(); $('#tq-scene').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
ACTIONS['ic-encore'] = () => { const m = icSel(); if (m) { TQ.ic.sel = null; TQ.ic.arme = m.type; icBarre(); tqDessiner(); } };
ACTIONS['ic-fermer'] = () => { TQ.ic.arme = ''; TQ.ic.sel = null; icBarre(); tqDessiner(); };
// Une flèche déplace d'un pixel à l'écran : zoomer rend le réglage plus fin.
ACTIONS['ic-bouger'] = b => {
  if (!TQ.img) return;
  icHist(); const a = icPrendre(); if (!a) return;
  a.x = icR5(a.x + Number(b.dataset.x) / TQ.v.s / TQ.img.naturalWidth); a.y = icR5(a.y + Number(b.dataset.y) / TQ.v.s / TQ.img.naturalHeight);
  const { x, y } = b.dataset; icChange(); icBarre(); $('[data-act="ic-bouger"][data-x="' + x + '"][data-y="' + y + '"]')?.focus({ preventScroll: true });
};
ACTIONS['ic-retirer'] = () => { const ic = TQ.ic; icHist(); if (icPrendre()) ic.corr.a.splice(ic.sel, 1); ic.sel = null; icChange(); icBarre(); };
ACTIONS['ic-remettre'] = b => { icHist(); TQ.ic.corr.r.splice(Number(b.dataset.i), 1); icChange(); icBarre(); };
ACTIONS['ic-officielles'] = () => modal('Revenir aux icônes officielles', '<p>Toutes tes icônes et corrections de cette carte sont retirées. « Annuler » les remet tant que tu restes sur la page.</p>', [
  { label: 'Garder', cls: 'ghost' }, { label: 'Tout retirer', cls: 'danger', onClick: () => { icHist(); TQ.ic.corr = { a: [], r: [] }; TQ.ic.sel = null; icChange(); icBarre(); return true; } }]);
function icReprendre(de, vers) {
  const ic = TQ.ic; if (!ic[de].length) return;
  ic[vers].push(JSON.stringify(ic.corr)); ic.corr = JSON.parse(ic[de].pop()); ic.sel = null; icChange(); icBarre();
}
ACTIONS['ic-annuler'] = () => icReprendre('hist', 'refaire');
ACTIONS['ic-refaire'] = () => icReprendre('refaire', 'hist');
ACTIONS['ic-enregistrer'] = async b => {
  const ic = TQ.ic, carte = TQ.carte, envoi = JSON.stringify(ic.corr);
  b.disabled = true;
  const { data, error } = await SB.rpc('briefing_icones_enregistrer', { p_carte: carte.id, p_version: ic.version, p_donnees: JSON.parse(envoi) });
  if (error) { b.disabled = false; toast(erreurRpc(error), true); return; }
  ic.version = data;
  // Changement fait pendant l'envoi : il reste à enregistrer.
  ic.modif = JSON.stringify(ic.corr) !== envoi;
  if (!ic.modif) try { localStorage.removeItem('dfmm-icones-' + carte.id); } catch { /* sans copie locale */ }
  if (TQ.ic === ic) { if (ic.modif) icChange(); icBarre(); }
  toast('Icônes enregistrées. Elles s’affichent dans la salle.');
};

// ----- Voix (LiveKit) -----
function brChargerLK() {
  if (window.LivekitClient) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = LK_SRC; s.integrity = LK_SRI; s.crossOrigin = 'anonymous';
    s.onload = () => res(); s.onerror = () => { s.remove(); rej(new Error('chargement')); };
    document.head.appendChild(s);
  });
}
function brAudio() { let a = $('#br-audio'); if (!a) { a = document.createElement('div'); a.id = 'br-audio'; a.hidden = true; document.body.appendChild(a); } return a; }
const BR_MODES = [
  { nom: 'Économique', debit: 12 },
  { nom: 'Standard', debit: 16 },
  { nom: 'Haute qualité', debit: 32 }
];
const brCleMode = () => 'dfmm-briefing-audio-' + diQui();
const brModesSession = new Map();
function brMode() {
  const cle = brCleMode(), debit = brModesSession.get(cle) || Number(lireLS(cle));
  return BR_MODES.find(m => m.debit === debit) || BR_MODES[0];
}
const brProfil = mode => ({ audioPreset: { maxBitrate: mode.debit * 1000 } });
// Statistiques locales du seul appel en cours. Aucun relevé envoyé ou enregistré.
const brQualites = { excellent: 'Excellente', good: 'Bonne', poor: 'Faible', lost: 'Perdue' };
const brVolume = n => n < 1000000 ? Math.round(n / 1000) + ' ko' : (n / 1000000).toFixed(2).replace('.', ',') + ' Mo';
function brCompteur(room, pistes) {
  const c = { room, pistes, debut: Date.now(), envoi: 0, reception: 0, suivis: new WeakMap(), mesures: false };
  BR.compteur = c;
  c.horloge = setInterval(() => {
    const ouvert = brAfficherStats(c);
    if (ouvert || Date.now() - (c.dernier || 0) >= 15000) brMesurer(c);
  }, 1000);
}
function brArreterCompteur(room) {
  const c = BR.compteur;
  if (!c || c.room !== room) return;
  clearInterval(c.horloge);
  BR.compteur = null;
  if ($('#br-stats') && !$('#modal').hidden) fermerModal();
}
async function brRelever(c, piste, envoi) {
  let suivi = c.suivis.get(piste);
  if (!suivi) { suivi = { flux: new Map() }; c.suivis.set(piste, suivi); }
  if (suivi.occupe) return;
  suivi.occupe = true;
  try {
    const rapport = await piste.getRTCStatsReport();
    if (BR.compteur !== c) return;
    if (!rapport) { c.partiel = true; return; }
    rapport.forEach(r => {
      if (r.type !== (envoi ? 'outbound-rtp' : 'inbound-rtp') || (r.kind && r.kind !== 'audio')) return;
      const octets = envoi ? r.bytesSent : r.bytesReceived;
      if (!Number.isFinite(octets)) { c.partiel = true; return; }
      const paquets = (envoi ? r.packetsSent : r.packetsReceived) || 0;
      const entetes = envoi ? r.headerBytesSent : r.headerBytesReceived;
      // Approximation IPv4 + UDP + authentification SRTP, plus l'en-tête RTP si absent.
      const total = octets + (entetes ?? 12 * paquets) + 38 * paquets;
      const cle = r.id + '/' + r.ssrc;
      const avant = suivi.flux.get(cle) || 0;
      c[envoi ? 'envoi' : 'reception'] += total >= avant ? total - avant : total;
      suivi.flux.set(cle, total);
      c.mesures = true;
    });
  } catch (e) { c.partiel = true; }
  finally { suivi.occupe = false; }
}
async function brMesurer(c) {
  c.dernier = Date.now();
  const micro = c.room.localParticipant.getTrackPublication(window.LivekitClient.Track.Source.Microphone)?.track;
  const lectures = Array.from(c.pistes.keys(), piste => brRelever(c, piste, false));
  if (micro) lectures.push(brRelever(c, micro, true));
  await Promise.all(lectures);
  brAfficherStats(c);
}
function brAfficherStats(c) {
  if (BR.compteur !== c || !$('#br-stats') || $('#modal').hidden) return false;
  const s = Math.max(0, Math.floor((Date.now() - c.debut) / 1000));
  $('#br-duree').textContent = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':');
  $('#br-liaison').textContent = brQualites[c.room.localParticipant.connectionQuality] || 'En attente';
  $('#br-total').textContent = c.mesures ? brVolume(c.envoi + c.reception) : '—';
  $('#br-volumes').textContent = c.mesures
    ? 'Envoyé ' + brVolume(c.envoi) + ' · Reçu ' + brVolume(c.reception) + (c.partiel ? ' · Partiel' : '')
    : c.partiel ? 'Mesure indisponible' : 'En attente de données audio';
  return true;
}
function brBlocStats() {
  return '<section id="br-stats"><div><span>Durée de l’appel</span><b id="br-duree"></b></div>'
    + '<div><span>Connexion</span><b id="br-liaison"></b></div>'
    + '<div><span>Audio estimé</span><b id="br-total"></b></div><p id="br-volumes"></p>'
    + '<p>Hors carte et synchronisation.</p></section>';
}
ACTIONS['br-mode'] = () => {
  const cle = brCleMode(), actuel = brMode(), id = BR.id;
  const c = BR.voixSeance === id ? BR.compteur : null;
  if (c && !BR.parle) {
    modal('Appel en écoute', brBlocStats(), [{ label: 'Fermer' }]);
    brAfficherStats(c); brMesurer(c);
    return;
  }
  modal(c ? 'Appel vocal' : 'Qualité du micro',
    (c ? brBlocStats() + '<h4 class="br-mode-actif">Micro · ' + actuel.nom + '</h4>' : '')
    + '<div class="choix br-modes" role="radiogroup" aria-label="Qualité du micro">' + BR_MODES.map(m =>
      '<label><input type="radio" name="br-mode" value="' + m.debit + '"' + (m === actuel ? ' checked' : '') + '>'
      + m.nom + '<span class="small mute">' + m.debit + ' kb/s</span></label>').join('') + '</div>'
    + '<p class="small mute">Ce plafond concerne ta voix. Le son reçu et la carte restent inchangés.</p>',
    [{ label: 'Annuler', cls: 'ghost' }, { label: 'Appliquer', onClick: async bouton => {
      const mode = BR_MODES.find(m => m.debit === Number(radio('br-mode')));
      if (!mode || mode === actuel || cle !== brCleMode() || id !== BR.id) return true;
      const room = BR.voixSeance === id ? BR.lk : null;
      if (BR.reglage || BR.microEnCours || BR.voix === 'connexion') {
        toast('Attends la fin du réglage du micro.', true); return false;
      }
      if (room) {
        const local = room.localParticipant;
        const piste = local.getTrackPublication(window.LivekitClient.Track.Source.Microphone)?.track;
        if (piste) {
          BR.reglage = true;
          if (c) brRelever(c, piste, true);
          try {
            // Le briefing ne publie que le micro. Garder la capture active et la connexion à la salle.
            if (piste.isMuted) await local.unpublishTrack(piste, true);
            else await local.republishAllTracks(brProfil(mode), false);
          } catch (e) {
            // Une publication interrompue peut laisser une capture sans destinataire.
            if (!local.isMicrophoneEnabled) piste.stop();
            if (BR.lk === room) {
              BR.micro = local.isMicrophoneEnabled; brMajVoix();
              toast('Changement impossible. Réessaie ou rejoins de nouveau la voix.', true);
            }
            return false;
          } finally { BR.reglage = false; }
        }
      }
      if (cle !== brCleMode()) return false;
      brModesSession.set(cle, mode.debit);
      ecrireLS(cle, String(mode.debit));
      brMajVoix();
      if (lireLS(cle) !== String(mode.debit)) toast('Choix conservé uniquement pour cette session.');
      return bouton.isConnected;
    } }]);
  if (c) { brAfficherStats(c); brMesurer(c); }
  $('#modal-b input:checked').focus({ preventScroll: true });
};
ACTIONS['br-voix'] = async () => {
  if (BR.lk || BR.voix === 'connexion' || !BR.s) return;
  if (BR.voixSeance && BR.voixSeance !== BR.id) brQuitterVoix();
  BR.voix = 'connexion'; brMajVoix();
  const echec = m => { BR.voix = ''; brMajVoix(); toast(m, true); };
  try { await brChargerLK(); } catch (x) { return echec('Chargement de la voix impossible : vérifie ta connexion.'); }
  const id = BR.id;
  const { data, error } = await SB.functions.invoke('briefing-voix', { body: { seance: id } });
  if (error || !data || !data.jeton) return echec(await erreurFonction(data, error, 'La voix est indisponible pour le moment.'));
  const LK = window.LivekitClient;
  const room = new LK.Room({
    adaptiveStream: false, dynacast: false,
    audioCaptureDefaults: { channelCount: { ideal: 1 }, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    // Plafond Opus pour la parole en bit/s. Conserver la redondance sur les réseaux instables.
    publishDefaults: { ...brProfil(brMode()), forceStereo: false, dtx: true, red: true, stopMicTrackOnMute: true }
  });
  // Une seule sortie par piste, même si plusieurs voix se chevauchent.
  const pistes = new Map();
  function retirer(t) {
    const el = pistes.get(t);
    if (!el) return;
    if (!fermee && BR.compteur?.room === room) brRelever(BR.compteur, t, false);
    pistes.delete(t);
    t.detach(el);
    el.remove();
  }
  let raf = 0, fermee = false;
  function presence() {
    if (raf || fermee) return;
    raf = requestAnimationFrame(() => { raf = 0; if (BR.lk === room) brMajVoix(); });
  }
  room.on(LK.RoomEvent.TrackSubscribed, t => {
    if (fermee || t.kind !== 'audio' || pistes.has(t)) return;
    const el = t.attach();
    pistes.set(t, el);
    brAudio().appendChild(el);
  })
    .on(LK.RoomEvent.TrackUnsubscribed, retirer)
    .on(LK.RoomEvent.ActiveSpeakersChanged, sp => {
      if (BR.lk !== room) return;
      const actifs = new Set(sp.map(p => p.identity));
      // L'ordre varie avec le volume. Conserver les boutons et le focus.
      if (actifs.size === BR.actifs.size && sp.every(p => BR.actifs.has(p.identity))) return;
      BR.actifs = actifs;
      if (BR.voixSeance === BR.id) {
        document.querySelectorAll('#br-voix .br-p').forEach(el => el.classList.toggle('parle', actifs.has(el.dataset.voix)));
      }
    })
    .on(LK.RoomEvent.ParticipantConnected, presence)
    .on(LK.RoomEvent.ParticipantDisconnected, presence)
    .on(LK.RoomEvent.AudioPlaybackStatusChanged, presence)
    .on(LK.RoomEvent.Disconnected, () => {
      fermee = true;
      brArreterCompteur(room);
      cancelAnimationFrame(raf);
      for (const t of pistes.keys()) retirer(t);
      if (BR.lk === room) { BR.lk = null; BR.voix = ''; BR.micro = false; BR.actifs = new Set(); brMajVoix(); }
    });
  try { await room.connect(data.url, data.jeton); } catch (x) { return echec('Connexion à la voix impossible. Réessaie dans un instant.'); }
  BR.lk = room; BR.voix = 'ok'; BR.voixSeance = id; BR.voixTitre = (BR.s && BR.s.titre) || ''; BR.parle = !!data.parle;
  brCompteur(room, pistes);
  try { await room.startAudio(); } catch (x) { /* le bouton « Activer le son » s'affiche */ }
  if (BR.lk === room && data.role === 'hote') await brMicro(true);
  brMajVoix();
};
async function brMicro(on) {
  const room = BR.lk;
  if (!room || !BR.parle || BR.microEnCours) return;
  if (BR.reglage) { toast('Changement de qualité en cours.'); return; }
  BR.microEnCours = true;
  try {
    await room.localParticipant.setMicrophoneEnabled(on, undefined, brProfil(brMode()));
    if (BR.lk !== room) return;
    BR.micro = on;
  } catch (x) {
    if (BR.lk !== room) return;
    BR.micro = room.localParticipant.isMicrophoneEnabled;
    toast('Micro refusé : autorise le micro pour ce site dans ton navigateur.', true);
  } finally { BR.microEnCours = false; }
  brMajVoix();
}
function brQuitterVoix() {
  const r = BR.lk; BR.lk = null; BR.voix = ''; BR.micro = false; BR.voixSeance = 0; BR.actifs = new Set();
  if (r) { brArreterCompteur(r); r.disconnect(); }
  const a = $('#br-audio'); if (a) a.innerHTML = '';
  brMajVoix();
}
ACTIONS['br-micro'] = () => brMicro(!BR.micro);
ACTIONS['br-son'] = async () => { if (BR.lk) { try { await BR.lk.startAudio(); } catch (x) { /* rien */ } brMajVoix(); } };
ACTIONS['br-voix-quitter'] = () => { brQuitterVoix(); toast('Tu as quitté la voix.'); };
function brMajVoix() {
  brMajPastille();
  const z = $('#br-voix'); if (!z) return;
  if (!BR.s) { z.innerHTML = ''; return; }
  const ici = BR.lk && BR.voixSeance === BR.id;
  let h = '<div class="br-ligne">';
  if (!ici) h += '<button type="button" class="btn sm" data-act="br-voix"' + (BR.voix === 'connexion' ? ' disabled' : '') + '>' + (BR.voix === 'connexion' ? 'Connexion à la voix…' : BR.s.role === 'ecoute' ? '🎧 Écouter la voix' : '🎧 Rejoindre la voix') + '</button>';
  else {
    if (BR.parle) h += '<button type="button" class="btn sm ' + (BR.micro ? '' : 'danger') + '" data-act="br-micro" aria-label="' + (BR.micro ? 'Couper le micro' : 'Ouvrir le micro') + '" aria-pressed="' + BR.micro + '">' + '<svg class="br-mic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M9 22h6"/>' + (BR.micro ? '' : '<path d="M2 2l20 20" stroke="#a12121" stroke-width="5"/><path d="M2 2l20 20"/>') + '</svg><span>' + (BR.micro ? '🎙 Micro ouvert' : '🔇 Micro coupé') + '</span>'  + '</button>';
    if (!BR.lk.canPlaybackAudio) h += '<button type="button" class="btn sm" data-act="br-son">🔊 Activer le son</button>';
    h += '<button type="button" class="btn sm ghost" data-act="br-voix-quitter">Quitter la voix</button>';
  }
  if ((ici || BR.s.role !== 'ecoute') && BR.voix !== 'connexion') {
    const titre = ici && !BR.parle ? 'Statistiques de l’appel' : (ici ? 'Appel et micro · ' : 'Qualité du micro · ') + brMode().nom;
    h += '<button type="button" class="btn sm ghost" data-act="br-mode" aria-label="' + titre + '" title="' + titre + '" aria-haspopup="dialog">'
      + brPicto('M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0') + '</button>';
  }
  h += '</div>';
  const enLigne = new Set();
  if (ici) { enLigne.add(BR.lk.localParticipant.identity); BR.lk.remoteParticipants.forEach(p => enLigne.add(p.identity)); }
  const gens = [{ id: 'hote', nom: 'L’administration', role: 'hote' }].concat((BR.s.invites || []).map(x => ({ id: 'm' + x.membre_id, nom: x.nom, role: x.role })));
  h += '<div class="br-gens">' + gens.map(g => '<span data-voix="' + esc(g.id) + '" class="br-p' + (enLigne.has(g.id) ? ' la' : '') + (ici && BR.actifs.has(g.id) ? ' parle' : '') + '" title="' + (g.role === 'hote' ? 'Hôte' : g.role === 'parle' ? 'Parle' : 'Écoute') + (enLigne.has(g.id) ? ' · dans la voix' : '') + '">'
    + (g.role === 'ecoute' ? '🎧 ' : g.role === 'hote' ? '★ ' : '') + esc(g.nom) + '</span>').join('') + '</div>';
  if (!ici) h += '<p class="mute small" style="margin:0">Les noms en vert sont dans la voix une fois que tu l’as rejointe. Garde cette page ouverte : sur téléphone, la voix peut se couper si l’écran se verrouille.</p>';
  z.innerHTML = h;
}
// Petite pastille quand la voix tourne et que l'on regarde une autre page du site.
function brMajPastille() {
  let p = $('#br-pastille');
  const montrer = !!BR.lk && !(UI.vue === 'briefing' && Number(UI.brSous) === BR.voixSeance);
  if (!montrer) { if (p) p.hidden = true; return; }
  if (!p) { p = document.createElement('div'); p.id = 'br-pastille'; p.className = 'br-pastille'; document.body.appendChild(p); }
  p.hidden = false;
  p.innerHTML = '<a href="#briefing-' + BR.voixSeance + '">🎙 Briefing en cours' + (BR.voixTitre ? ' · ' + esc(BR.voixTitre) : '') + '</a>'
    + (BR.parle ? '<button type="button" data-act="br-micro">' + (BR.micro ? 'Couper le micro' : 'Ouvrir le micro') + '</button>' : '')
    + '<button type="button" data-act="br-voix-quitter">Quitter</button>';
}

demarrer();
})();
