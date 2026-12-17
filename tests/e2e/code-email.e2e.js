// Essai de bout en bout du code de confirmation par e-mail à l'inscription (migration 0044, demande de Katana du 13/12/2026) :
// bloc « Confirme ton adresse e-mail » de « Mon compte » (inscription en attente), bon et mauvais code, renvoi du code,
// et ligne « Code par e-mail » de Administration > Inscriptions.
// Fausse base en mémoire (tests/e2e/faux-supabase.js) : aucune donnée réelle, aucun e-mail envoyé.
// Lancer : node tests/e2e/code-email.e2e.js [dossier des captures]   (Playwright et Chromium requis)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const SITE = path.join(__dirname, '..', '..'), ICI = fs.mkdtempSync(path.join(os.tmpdir(), 'dfmm-code-email-')), WWW = path.join(ICI, 'www');
const CAPTURES = process.argv[2] ? path.resolve(process.argv[2]) : ICI;
fs.mkdirSync(CAPTURES, { recursive: true });
fs.cpSync(SITE, WWW, { recursive: true, filter: s => !s.includes('/.git') && !s.includes('/tests') && !s.includes('/docs') });
const PARAMS = {}; const dm = path.join(SITE, 'supabase/migrations');
for (const f of fs.readdirSync(dm).sort()) {
  const sql = fs.readFileSync(path.join(dm, f), 'utf8');
  for (const m of sql.matchAll(/^\s*\('([a-z0-9_]+)',\s*'((?:[^']|'')*)',\s*'(entier|decimal|heure|jour|booleen|texte)',\s*'((?:[^']|'')*)',\s*'([^']*)',\s*(\d+)\)/gm)) PARAMS[m[1]] = { cle: m[1], valeur: JSON.parse(m[2]), type: m[3], libelle: m[4].replace(/''/g, "'"), section: m[5], ordre: +m[6] };
  for (const m of sql.matchAll(/delete from public\.parametres where cle = '([a-z0-9_]+)'/g)) delete PARAMS[m[1]];
}
PARAMS.inscriptions_ouvertes.valeur = true; PARAMS.version_test.valeur = false;
const base = { parametres: Object.values(PARAMS), membres: [], periodes: [], comptes_jeu: [], comptes_periodes: [], pseudos_historique: [],
  saisons: [{ id: 1, nom: 'Aurora', debut: '2026-11-10', fin: '2027-01-21', active: true, statut: 'en_cours' }], sanctions: [], dossiers: [], convocations: [], messages_litige: [], lots: [], actualites: [], messages: [],
  publications: [], matchs: [], matchs_exceptions: [], match_lignes: [], captures: [], registre: [], journal: [], demandes: [], notifications: [], volsever_appels: [], parametres_historique: [], membres_prives: [],
  jours_match: [], salles: [], participations: [], evenements: [], contributions: [], cagnotte_compteur: [{ id: 1, dernier: 0 }], creneaux: [], disponibilites: [] };
// Le joueur connecté (« admin-faux » dans la fausse base, joué ici comme simple membre) : inscription en attente.
base.membres.push({ id: 1, user_id: 'admin-faux', matricule: null, nom_gamer: 'Faux Candidat', statut: 'en_attente', cree_le: '2026-12-13T05:00:00Z' },
                  { id: 2, matricule: null, nom_gamer: 'Faux Confirmé', statut: 'en_attente', cree_le: '2026-12-13T05:10:00Z' },
                  { id: 3, matricule: null, nom_gamer: 'Faux Pas Confirmé', statut: 'en_attente', cree_le: '2026-12-13T05:20:00Z' });
base.comptes_jeu.push({ id: 11, membre_id: 1, uid: '9944001', pseudo: 'Candidat', statut: 'en_pause' }, { id: 12, membre_id: 2, uid: '9944002', pseudo: 'Confirme', statut: 'en_pause' },
                      { id: 13, membre_id: 3, uid: '9944003', pseudo: 'PasConfirme', statut: 'en_pause' });
const verifs = { volsever: { resultat: 'trouve', pseudo_declare: 'X', pseudo_officiel: 'X', le: '2026-12-13T05:00:00Z' }, email: { resultat: 'ok', le: '2026-12-13T05:00:00Z' } };
base.membres_prives.push({ membre_id: 1, email: 'c1@test.invalid', code_messenger: 'UV-ABC234', verifications: verifs },
  { membre_id: 2, nom_reel: 'Faux', email: 'c2@test.invalid', facebook: 'facebook.com/faux2', residence: 'Madagascar', province: 'Antananarivo', zone: 'Périphérie', comprend_mg: true, code_messenger: 'UV-DEF567', verifications: verifs, email_confirme_le: '2026-12-13T06:00:00Z' },
  { membre_id: 3, nom_reel: 'Faux', email: 'c3@test.invalid', facebook: 'facebook.com/faux3', residence: 'Madagascar', province: 'Antananarivo', zone: 'Périphérie', comprend_mg: true, code_messenger: 'UV-GHJ892', verifications: verifs });
const baseEteinte = JSON.parse(JSON.stringify(base));
base.parametres.find(x => x.cle === 'code_email_actif').valeur = true;
fs.writeFileSync(path.join(WWW, 'base.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(base) + ';');
fs.writeFileSync(path.join(WWW, 'base-eteinte.js'), 'window.FAUSSE_BASE = ' + JSON.stringify(baseEteinte) + ';');
fs.copyFileSync(path.join(__dirname, 'faux-supabase.js'), path.join(WWW, 'faux-supabase.js'));
let html = fs.readFileSync(path.join(WWW, 'index.html'), 'utf8');
html = html.replace(/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^>]*><\/script>/, '<script src="BASE"></script><script src="faux-supabase.js"></script>');
fs.writeFileSync(path.join(WWW, 'index.html'), html.replace('BASE', 'base.js'));
fs.writeFileSync(path.join(WWW, 'eteint.html'), html.replace('BASE', 'base-eteinte.js'));

const PORT = 8771, URL0 = 'http://localhost:' + PORT + '/';
const srv = http.createServer((q, r) => { let f = path.join(WWW, decodeURIComponent(q.url.split('?')[0].split('#')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream' }); r.end(d); }); });
const TELEPHONE = { viewport: { width: 380, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const ORDINATEUR = { viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 };

srv.listen(PORT, async () => {
  const b = await chromium.launch();
  const erreurs = []; let echecs = 0, n = 0;
  const etape = async (nom, fn) => { n++; try { await fn(); console.log('OK  ' + nom); } catch (e) { echecs++; console.log('ÉCHEC ' + nom + ' : ' + e.message.split('\n')[0]); } };
  async function fenetre(opts, membre) {
    const c = await b.newContext(opts);
    await c.addInitScript(est => {
      if (est) localStorage.setItem('faux-membre', '1');
      // Faux code « 482913 » : état gardé dans la page ; « renvoi » = nouveau code, essais remis à 5.
      const S = { conf: null, envoye: true, essais: 5, envois: 2 };
      window.FAUX_ETAT = S;
      window.FAUX_RPC = {
        etat_code_email: () => ({ actif: true, confirme_le: S.conf, code_envoye: !S.conf, expire: false, essais_restants: S.essais, envois_restants: S.envois }),
        confirmer_email_lien: p => (p.p_lien === 'a'.repeat(64) ? 'ok' : p.p_lien === 'e'.repeat(64) ? 'expire' : 'inconnu'),
        confirmer_code_email: p => { if (S.conf) return 'deja'; if (p.p_code === '482913') { S.conf = '2026-12-13T07:00:00Z'; return 'ok'; } S.essais--; return 'faux'; }
      };
      window.FAUX_INVOKE = (n) => {
        if (n !== 'code-email') return { data: null, error: null };
        if (S.envois < 1) return { data: { erreur: 'Tu as déjà reçu le nombre de codes permis en 24 heures. Réessaie plus tard.' }, error: { message: 'Edge Function returned a non-2xx status code' } };
        S.envois--; S.essais = 5; return { data: { ok: true }, error: null };
      };
    }, membre);
    await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '.top{position:static!important}'; document.head.appendChild(st); }));
    const p = await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-13T07:00:00Z'));
    p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error') erreurs.push('console : ' + m.text()); });
    return { c, p };
  }
  const cap = async (p, nom) => p.screenshot({ path: path.join(CAPTURES, nom + '.png'), fullPage: true });
  const textesVisibles = p => p.evaluate(() => {
    const vis = e => !e.hidden;   // le site pose ou retire « hidden » selon le réglage (chapitres repliés ou non)
    const si = [...document.querySelectorAll('[data-si="code_email_actif"]')], sinon = [...document.querySelectorAll('[data-sinon="code_email_actif"]')];
    return { si: si.length, siVus: si.filter(vis).length, sinon: sinon.length, sinonVus: sinon.filter(vis).length };
  });
  const texte = async (p, sel) => ((await p.textContent(sel)) || '').replace(/\s+/g, ' ');
  try {
    // ---------- Envoi éteint : rien ne change ----------
    let { c, p } = await fenetre(TELEPHONE, true);
    await p.goto(URL0 + 'eteint.html#compte'); await p.waitForTimeout(1500);
    await etape('Envoi éteint : pas de bloc e-mail, le code Messenger reste affiché', async () => {
      await p.evaluate(() => { window.FAUX_RPC.etat_code_email = () => ({ actif: false, confirme_le: null, code_envoye: false }); });
      await p.goto(URL0 + 'eteint.html#accueil'); await p.goto(URL0 + 'eteint.html#compte'); await p.waitForTimeout(1200);
      const t = await texte(p, '#mon-dossier');
      if (t.indexOf('UV-ABC234') < 0) throw new Error('code Messenger absent : ' + t.slice(0, 300));
      if (t.indexOf('Confirme ton adresse e-mail') >= 0) throw new Error('bloc e-mail affiché alors que l’envoi est éteint');
    });
    await etape('Envoi éteint : règlement et Processus inchangés (« aucun e-mail envoyé aux joueurs »)', async () => {
      await p.goto(URL0 + 'eteint.html#reglement'); await p.waitForTimeout(900);
      const v = await textesVisibles(p);
      if (v.si !== 5 || v.siVus !== 0 || v.sinon !== 1 || v.sinonVus !== 1) throw new Error(JSON.stringify(v));
      if ((await texte(p, '#r-donnees')).indexOf('aucun e-mail envoyé aux joueurs') < 0) throw new Error('ancien texte absent');
    });
    await etape('Case d’acceptation : « gérer DFMM Community et ses activités », case LEAGUE UV gardée', async () => {
      await c.addInitScript(() => localStorage.setItem('faux-visiteur', '1'));
      const p2 = await c.newPage(); await p2.goto(URL0 + 'eteint.html#inscription'); await p2.waitForTimeout(1200);
      const t = ((await p2.textContent('#ins-zone')) || '').replace(/\s+/g, ' ');
      if (t.indexOf('gérer DFMM Community et ses activités') < 0 || t.indexOf('règlement de la LEAGUE UV') < 0) throw new Error(t.slice(-600));
      await p2.close();
    });
    await c.close();

    // ---------- Envoi allumé : Mon compte ----------
    ({ c, p } = await fenetre(TELEPHONE, true));
    await p.goto(URL0 + '#compte'); await p.waitForTimeout(1500);
    await etape('Téléphone : « Confirme ton adresse e-mail » sous le code Messenger, champ, essais et envois restants', async () => {
      const t = await texte(p, '#cm-code-email');
      if (!/Confirme ton adresse e-mail/.test(t) || !/Confirmer mon adresse/.test(t) || !/code à 6 chiffres/.test(t) || !/Essais restants : 5/.test(t) || !/sur 24 heures : 2/.test(t)) throw new Error(t);
      if (!(await p.isVisible('#cm-code-email-v'))) throw new Error('champ du code absent');
      const ordre = await p.evaluate(() => { const m = [...document.querySelectorAll('#mon-dossier h3')].find(h => /code Messenger/.test(h.textContent)); return m && (m.compareDocumentPosition(document.getElementById('cm-code-email')) & Node.DOCUMENT_POSITION_FOLLOWING); });
      if (!ordre) throw new Error('le bloc e-mail n’est pas sous le code Messenger');
      await cap(p, 'code-email-1-mon-compte');
    });
    await etape('Envoi allumé : textes validés affichés dans le règlement et Processus, ancienne phrase cachée', async () => {
      await p.goto(URL0 + '#reglement'); await p.waitForTimeout(900);
      const v = await textesVisibles(p);
      if (v.siVus !== 5 || v.sinonVus !== 0) throw new Error('règlement : ' + JSON.stringify(v));
      const t = await texte(p, '#r-donnees');
      if (t.indexOf('Un seul e-mail peut vous être envoyé') < 0 || t.indexOf('Code de confirmation par e-mail') < 0) throw new Error(t.slice(0, 300));
      await p.goto(URL0 + '#processus'); await p.waitForTimeout(900);
      if ((await texte(p, 'main')).indexOf('adresse e-mail confirmée par le code reçu') < 0) throw new Error('Processus sans le nouveau contrôle');
      await p.goto(URL0 + '#compte'); await p.waitForTimeout(1200);
    });
    await etape('Code de 5 chiffres : refusé sur place, rien n’est envoyé à la base', async () => {
      await p.fill('#cm-code-email-v', '12345'); await p.click('[data-act="moi-code-email"]'); await p.waitForTimeout(300);
      if (!/6 chiffres/.test(await texte(p, '#cm-code-email-err'))) throw new Error(await texte(p, '#cm-code-email-err'));
      const nb = await p.evaluate(() => (window.APPELS || []).filter(a => a[0] === 'confirmer_code_email').length);
      if (nb) throw new Error(nb + ' appel(s)');
    });
    await etape('Mauvais code : « Code incorrect », un essai de moins', async () => {
      await p.fill('#cm-code-email-v', '111 111'); await p.click('[data-act="moi-code-email"]'); await p.waitForTimeout(500);
      const t = await texte(p, '#cm-code-email');
      if (!/Code incorrect/.test(t) || !/Essais restants : 4/.test(t)) throw new Error(t);
      const a = await p.evaluate(() => (window.APPELS || []).filter(x => x[0] === 'confirmer_code_email').pop());
      if (!a || a[1].p_code !== '111111') throw new Error('espaces non retirés : ' + JSON.stringify(a));
      await cap(p, 'code-email-2-mauvais-code');
    });
    await etape('Renvoyer le code : appel de la fonction « code-email », message, essais remis à 5', async () => {
      await p.click('[data-act="moi-code-email-renvoi"]'); await p.waitForTimeout(600);
      if (!/E-mail envoyé/.test(await texte(p, '#toast'))) throw new Error(await texte(p, '#toast'));
      const t = await texte(p, '#cm-code-email');
      if (!/Essais restants : 5/.test(t) || !/sur 24 heures : 1/.test(t)) throw new Error(t);
    });
    await etape('Bon code : « Adresse e-mail confirmée », le bloc devient une simple ligne', async () => {
      await p.fill('#cm-code-email-v', '482913'); await p.click('[data-act="moi-code-email"]'); await p.waitForTimeout(600);
      if (!/Adresse e-mail confirmée/.test(await texte(p, '#toast'))) throw new Error(await texte(p, '#toast'));
      const t = await texte(p, '#cm-code-email');
      if (!/Ton adresse e-mail est confirmée/.test(t) || await p.$('#cm-code-email-v')) throw new Error(t);
      await cap(p, 'code-email-3-confirme');
    });
    await c.close();

    ({ c, p } = await fenetre(TELEPHONE, true));
    await p.goto(URL0 + '#compte'); await p.waitForTimeout(1500);
    await etape('Plus d’envoi permis : message de la fonction affiché, bouton de renvoi retiré', async () => {
      // La base a compté un envoi fait ailleurs (autre appareil) : la fonction refuse, plus aucun envoi ensuite.
      await p.evaluate(() => { window.FAUX_INVOKE = () => { window.FAUX_ETAT.envois = 0; return { data: { erreur: 'Tu as déjà reçu le nombre de codes permis en 24 heures. Réessaie plus tard.' }, error: { message: 'Edge Function returned a non-2xx status code' } }; }; });
      await p.click('[data-act="moi-code-email-renvoi"]'); await p.waitForTimeout(600);
      const t = await texte(p, '#cm-code-email');
      if (!/nombre de codes permis/.test(t) || !/Plus d’envoi possible/.test(t) || await p.$('[data-act="moi-code-email-renvoi"]')) throw new Error(t);
      await cap(p, 'code-email-4-limite');
    });
    await c.close();

    // ---------- Bouton « Confirmer mon adresse » de l'e-mail (migration 0052) : sans être connecté ----------
    ({ c, p } = await fenetre(TELEPHONE, false));
    await etape('Lien de l’e-mail sans connexion : « Adresse confirmée », lien retiré de l’adresse', async () => {
      await p.goto(URL0 + '?confirmer-email=' + 'a'.repeat(64) + '#accueil'); await p.waitForTimeout(1500);
      const t = await texte(p, '#modal');
      if (!/Adresse confirmée/.test(t) || await p.isHidden('#modal')) throw new Error(t);
      if (/confirmer-email/.test(p.url())) throw new Error('lien resté dans l’adresse : ' + p.url());
      const a = await p.evaluate(() => (window.APPELS || []).filter(x => x[0] === 'confirmer_email_lien').length);
      if (a !== 1) throw new Error(a + ' appel(s)');
      await cap(p, 'code-email-6-lien-ok');
    });
    await etape('Lien expiré ou déjà utilisé : message clair', async () => {
      await p.goto(URL0 + '?confirmer-email=' + 'e'.repeat(64) + '#accueil'); await p.waitForTimeout(1500);
      if (!/Lien expiré/.test(await texte(p, '#modal'))) throw new Error(await texte(p, '#modal'));
      await p.goto(URL0 + '?confirmer-email=' + 'b'.repeat(64) + '#accueil'); await p.waitForTimeout(1500);
      if (!/déjà utilisé/.test(await texte(p, '#modal'))) throw new Error(await texte(p, '#modal'));
    });
    await c.close();

    // ---------- Katana : Administration > Inscriptions ----------
    ({ c, p } = await fenetre(ORDINATEUR, false));
    await p.goto(URL0 + '#admin-inscriptions'); await p.waitForTimeout(1500);
    await etape('Katana : « Adresse confirmée » ou « pas encore confirmée » sur chaque candidature', async () => {
      const carte = nom => p.locator('#ins-liste .card-l', { hasText: nom }).textContent();
      const t2 = (await carte('Faux Confirmé')).replace(/\s+/g, ' '), t3 = (await carte('Faux Pas Confirmé')).replace(/\s+/g, ' ');
      if (!/Code par e-mail\s*Adresse confirmée/.test(t2)) throw new Error(t2.slice(0, 400));
      if (!/Adresse pas encore confirmée/.test(t3)) throw new Error(t3.slice(0, 400));
      await cap(p, 'code-email-5-katana');
    });
    await c.close();

    await etape('Aucune erreur JavaScript', async () => { if (erreurs.length) throw new Error(erreurs.slice(0, 3).join(' | ')); });
  } catch (e) { echecs++; console.log('ÉCHEC général : ' + e.message); }
  await b.close(); srv.close();
  console.log(n + ' étape(s), ' + echecs + ' échec(s). Captures d’écran : ' + CAPTURES);
  process.exit(echecs ? 1 : 0);
});
