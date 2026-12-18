/* DFMM Community · Envoi du code de confirmation par e-mail à l'inscription (migration 0044).
   Nom officiel dans les e-mails : DFMM Community (décision de Katana du 13/12/2026).
   Script Google Apps Script autonome (script.google.com > Nouveau projet), installé par Katana depuis SON Gmail
   (choix de Katana du 13/12/2026) : les joueurs reçoivent le code depuis cette adresse.
   Guide pas à pas : outils/envoi-code-email.md.

   Fonctionnement : les fonctions Supabase « inscription » et « code-email » appellent ce script (application Web)
   avec le mot de passe partagé, l'adresse du joueur, son nom de gamer, le code et le lien du bouton (migration 0052). Le script écrit lui-même le message :
   il ne peut envoyer QUE ce message de code, jamais un autre texte. Aucune adresse ni aucun code n'est gardé ici.
   Depuis la migration 0056 (18/12/2026), la fonction « mdp-oublie » l'appelle aussi avec type « mdp » : le script écrit
   alors le message « Mot de passe oublié » (bouton « Choisir un nouveau mot de passe »), et rien d'autre.

   Fonctions à lancer à la main (bouton « Exécuter ») :
     1. creerMotDePasse : crée le mot de passe partagé et l'affiche dans le « Journal d'exécution »
        (à copier dans Supabase > Edge Functions > Secrets, nom GMAIL_SCRIPT_SECRET ; jamais ailleurs).
     2. essai : envoie un faux code à votre propre adresse (et fait accepter l'autorisation d'envoyer des e-mails).
     3. essaiMdp : envoie un faux message « Mot de passe oublié » à votre propre adresse. */

var EXPEDITEUR = 'DFMM Community';
var SITE = 'https://zoomdaddykatana-sudo.github.io/dfmm-site/';

// Bouton vert en dégradé « Confirmer mon adresse » (migration 0052, demande de Katana du 17/12/2026) : un clic confirme l'adresse,
// sans se connecter. Le code à 6 chiffres reste écrit en dessous, en secours (à taper dans « Mon compte »).
function sujet() {
  return 'DFMM Community — confirme ton adresse e-mail';
}

function adresseLien(lien) {
  return lien ? SITE + '?confirmer-email=' + lien : '';
}

function message(nom, code, heures, lien) {
  var url = adresseLien(lien);
  return 'Bonjour ' + nom + ',\n\n'
    + (url ? 'Pour confirmer ton adresse e-mail sur DFMM Community, ouvre ce lien :\n' + url + '\n\n'
           + 'Si le lien ne marche pas, tape ce code dans le site, page « Mon compte » : ' + code + '\n'
           : 'Voici ton code pour confirmer ton adresse e-mail sur DFMM Community : ' + code + '\n\n'
           + 'Tape-le dans le site, page « Mon compte » : ' + SITE + '#compte\n')
    + 'Valable ' + heures + ' heures.\n\n'
    + 'Ton inscription reste vérifiée par Katana : n\'oublie pas d\'envoyer aussi ton code Messenger (UV-…) à la page DFMM.\n\n'
    + 'Si tu ne t\'es pas inscrit sur DFMM Community, ne fais rien : ce message peut être ignoré.\n\n'
    + 'Katana — DFMM Community';
}

function echapper(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function messageHtml(nom, code, heures, lien) {
  var url = adresseLien(lien);
  if (!url) return null;
  return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">'
    + '<p>Bonjour ' + echapper(nom) + ',</p>'
    + '<p>Pour finir ton inscription sur <b>DFMM Community</b>, confirme ton adresse e-mail :</p>'
    + '<p style="margin:24px 0"><a href="' + echapper(url) + '" style="background-color:#16a34a;background-image:linear-gradient(135deg,#4ade80 0%,#16a34a 55%,#166534 100%);'
    + 'color:#fff;text-decoration:none;font-weight:bold;font-size:16px;letter-spacing:.3px;padding:15px 30px;border-radius:999px;'
    + 'display:inline-block;border:1px solid #15803d;box-shadow:0 6px 16px rgba(22,163,74,.35)">✓ Confirmer mon adresse</a></p>'
    + '<p style="color:#555;font-size:13px">Le bouton est valable ' + heures + ' heures. S\'il ne marche pas, tape ce code dans le site, '
    + 'page « Mon compte » : <b style="letter-spacing:2px">' + code + '</b></p>'
    + '<p>Ton inscription reste vérifiée par Katana : n\'oublie pas d\'envoyer aussi ton code Messenger (UV-…) à la page DFMM.</p>'
    + '<p style="color:#555;font-size:13px">Si tu ne t\'es pas inscrit sur DFMM Community, ne fais rien : ce message peut être ignoré.</p>'
    + '<p>Katana — DFMM Community</p></div>';
}

// Mot de passe oublié (migration 0056, demande de Katana du 18/12/2026) : bouton rouge vers le site,
// qui ouvre « Choisir un nouveau mot de passe ». Lien à usage unique, valable 1 heure.
function sujetMdp() {
  return 'DFMM Community — choisis un nouveau mot de passe';
}
function adresseMdp(jeton) {
  return SITE + '?mdp=' + jeton;
}
function messageMdp(jeton) {
  return 'Bonjour,\n\n'
    + 'Quelqu\'un (toi, sans doute) a demandé un nouveau mot de passe pour ton compte DFMM Community.\n\n'
    + 'Pour en choisir un nouveau, ouvre ce lien :\n' + adresseMdp(jeton) + '\n\n'
    + 'Le lien sert une seule fois et reste valable 1 heure.\n\n'
    + 'Si tu n\'as rien demandé, ne fais rien : ton mot de passe actuel reste le même.\n\n'
    + 'Katana — DFMM Community';
}
function messageMdpHtml(jeton) {
  return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">'
    + '<p>Bonjour,</p>'
    + '<p>Quelqu\'un (toi, sans doute) a demandé un nouveau mot de passe pour ton compte <b>DFMM Community</b>.</p>'
    + '<p style="margin:24px 0"><a href="' + echapper(adresseMdp(jeton)) + '" style="background-color:#E53935;'
    + 'color:#fff;text-decoration:none;font-weight:bold;font-size:16px;letter-spacing:.3px;padding:15px 30px;border-radius:999px;'
    + 'display:inline-block;border:1px solid #c62828">Choisir un nouveau mot de passe</a></p>'
    + '<p style="color:#555;font-size:13px">Le bouton sert une seule fois et reste valable 1 heure.</p>'
    + '<p style="color:#555;font-size:13px">Si tu n\'as rien demandé, ne fais rien : ton mot de passe actuel reste le même.</p>'
    + '<p>Katana — DFMM Community</p></div>';
}

function reponse(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet)).setMimeType(ContentService.MimeType.JSON);
}

// Comparaison sans arrêt au premier caractère différent.
function memeTexte(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function doPost(e) {
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!secret || !memeTexte(d.secret, secret)) return reponse({ erreur: 'acces' });
    var a = String(d.a || '').trim();
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(a) || a.length > 200) return reponse({ erreur: 'adresse' });
    if (d.type === 'mdp') {
      var jeton = String(d.lien || '');
      if (!/^[0-9a-f]{40,128}$/.test(jeton)) return reponse({ erreur: 'lien' });
      if (MailApp.getRemainingDailyQuota() < 1) return reponse({ erreur: 'quota' });
      MailApp.sendEmail({ to: a, subject: sujetMdp(), body: messageMdp(jeton), htmlBody: messageMdpHtml(jeton), name: EXPEDITEUR });
      return reponse({ ok: true });
    }
    var nom = String(d.nom || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 100) || 'joueur';
    var code = String(d.code || '');
    var heures = Math.max(1, Math.min(720, parseInt(d.heures, 10) || 24));
    var lien = String(d.lien || '');
    if (lien && !/^[0-9a-f]{64}$/.test(lien)) return reponse({ erreur: 'lien' });
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(a) || a.length > 200) return reponse({ erreur: 'adresse' });
    if (!/^\d{6}$/.test(code)) return reponse({ erreur: 'code' });
    if (MailApp.getRemainingDailyQuota() < 1) return reponse({ erreur: 'quota' });
    var envoi = { to: a, subject: sujet(), body: message(nom, code, heures, lien), name: EXPEDITEUR };
    var html = messageHtml(nom, code, heures, lien);
    if (html) envoi.htmlBody = html;
    MailApp.sendEmail(envoi);
    return reponse({ ok: true });
  } catch (err) {
    return reponse({ erreur: 'envoi' });
  }
}

function doGet() {
  return reponse({ ok: true, service: 'code e-mail DFMM Community' });
}

// 1. Mot de passe partagé (à lancer une seule fois ; le relancer en crée un nouveau, à recopier dans Supabase).
function creerMotDePasse() {
  var s = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty('SECRET', s);
  Logger.log('Mot de passe à copier dans Supabase (secret GMAIL_SCRIPT_SECRET) : ' + s);
}

// 2. Essai : un faux code arrive dans votre propre boîte.
function essai() {
  var moi = Session.getEffectiveUser().getEmail();
  var faux = '0'.repeat(64); // faux lien : le bouton s'affiche, mais le site répondra « lien inconnu »
  MailApp.sendEmail({ to: moi, subject: sujet() + ' (essai)', body: message('Katana', '123456', 24, faux),
                      htmlBody: messageHtml('Katana', '123456', 24, faux), name: EXPEDITEUR });
  Logger.log('Essai envoyé. E-mails encore permis aujourd\'hui : ' + MailApp.getRemainingDailyQuota());
}

// 3. Essai du message « Mot de passe oublié » : arrive dans votre propre boîte (faux lien : le site répondra « lien plus valable »).
function essaiMdp() {
  var moi = Session.getEffectiveUser().getEmail();
  var faux = '0'.repeat(56);
  MailApp.sendEmail({ to: moi, subject: sujetMdp() + ' (essai)', body: messageMdp(faux), htmlBody: messageMdpHtml(faux), name: EXPEDITEUR });
  Logger.log('Essai envoyé. E-mails encore permis aujourd\'hui : ' + MailApp.getRemainingDailyQuota());
}
