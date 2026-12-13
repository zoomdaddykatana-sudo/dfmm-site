/* DFMM Community · Envoi du code de confirmation par e-mail à l'inscription (migration 0044).
   Nom officiel dans les e-mails : DFMM Community (décision de Katana du 13/12/2026).
   Script Google Apps Script autonome (script.google.com > Nouveau projet), installé par Katana depuis SON Gmail
   (choix de Katana du 13/12/2026) : les joueurs reçoivent le code depuis cette adresse.
   Guide pas à pas : outils/envoi-code-email.md.

   Fonctionnement : les fonctions Supabase « inscription » et « code-email » appellent ce script (application Web)
   avec le mot de passe partagé, l'adresse du joueur, son nom de gamer et le code. Le script écrit lui-même le message :
   il ne peut envoyer QUE ce message de code, jamais un autre texte. Aucune adresse ni aucun code n'est gardé ici.

   Fonctions à lancer à la main (bouton « Exécuter ») :
     1. creerMotDePasse : crée le mot de passe partagé et l'affiche dans le « Journal d'exécution »
        (à copier dans Supabase > Edge Functions > Secrets, nom GMAIL_SCRIPT_SECRET ; jamais ailleurs).
     2. essai : envoie un faux code à votre propre adresse (et fait accepter l'autorisation d'envoyer des e-mails). */

var EXPEDITEUR = 'DFMM Community';
var SITE = 'https://zoomdaddykatana-sudo.github.io/dfmm-site/#compte';

function sujet() {
  return 'DFMM Community — ton code de confirmation';
}

function message(nom, code, heures) {
  return 'Bonjour ' + nom + ',\n\n'
    + 'Voici ton code pour confirmer ton adresse e-mail sur DFMM Community : ' + code + '\n\n'
    + 'Tape-le dans le site, page « Mon compte » : ' + SITE + '\n'
    + 'Il est valable ' + heures + ' heures.\n\n'
    + 'Ton inscription reste vérifiée par Katana : n\'oublie pas d\'envoyer aussi ton code Messenger (UV-…) à la page DFMM.\n\n'
    + 'Si tu ne t\'es pas inscrit sur DFMM Community, ne fais rien : ce message peut être ignoré.\n\n'
    + 'Katana — DFMM Community';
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
    var nom = String(d.nom || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 100) || 'joueur';
    var code = String(d.code || '');
    var heures = Math.max(1, Math.min(720, parseInt(d.heures, 10) || 24));
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(a) || a.length > 200) return reponse({ erreur: 'adresse' });
    if (!/^\d{6}$/.test(code)) return reponse({ erreur: 'code' });
    if (MailApp.getRemainingDailyQuota() < 1) return reponse({ erreur: 'quota' });
    MailApp.sendEmail({ to: a, subject: sujet(), body: message(nom, code, heures), name: EXPEDITEUR });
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
  MailApp.sendEmail({ to: moi, subject: sujet() + ' (essai)', body: message('Katana', '123456', 24), name: EXPEDITEUR });
  Logger.log('Essai envoyé. E-mails encore permis aujourd\'hui : ' + MailApp.getRemainingDailyQuota());
}
