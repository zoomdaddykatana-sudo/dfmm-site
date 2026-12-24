// DFMM Community · Fonction « mdp-oublie » (visiteur non connecté, « Verify JWT » désactivé)
// Mot de passe oublié en libre-service (migration 0056, demande de Katana du 18/12/2026) :
// le joueur tape son adresse sur la page de connexion ; s'il a un compte, il reçoit un lien par e-mail
// depuis le Gmail de Katana (script outils/envoi-code-email.gs, type « mdp »). Limites réglables (mdp_oubli_*).
// La réponse est la même qu'un compte existe ou non (personne ne peut savoir quelles adresses sont inscrites).
// L'adresse n'est jamais gardée : seule son empreinte (SHA-256) part dans la base, pour compter les demandes.
// Secrets déjà placés par Katana : GMAIL_SCRIPT_URL, GMAIL_SCRIPT_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';

const entetes = {
  // Seul le site peut appeler cette fonction depuis un navigateur (audit de décembre 2026, n° 17).
  'Access-Control-Allow-Origin': 'https://zoomdaddykatana-sudo.github.io',
  'Vary': 'Origin',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json; charset=utf-8',
};
const reponse = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: entetes });

// Adresse IP du joueur (même lecture que la fonction « inscription »).
function adresseClient(lire) {
  const brut = [lire('cf-connecting-ip'), lire('x-real-ip'), String(lire('x-forwarded-for') || '').split(',')[0]]
    .map(v => String(v || '').trim()).find(v => v !== '') || '';
  const ip = brut.toLowerCase().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '');
  const v4 = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const n = v4.slice(1).map(Number);
    if (n.some(x => x > 255)) return '';
    if (n[0] === 10 || n[0] === 127 || n[0] === 0 || (n[0] === 172 && n[1] >= 16 && n[1] <= 31) || (n[0] === 192 && n[1] === 168)
        || (n[0] === 169 && n[1] === 254) || (n[0] === 100 && n[1] >= 64 && n[1] <= 127)) return '';
    return n.join('.');
  }
  if (/^[0-9a-f:]+$/.test(ip) && ip.includes(':') && ip.length <= 39) {
    if (ip === '::1' || ip === '::' || /^f[cd]/.test(ip) || /^fe[89ab]/.test(ip)) return '';
    return ip;
  }
  return '';
}

async function empreinte(texte: string) {
  const o = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texte));
  return Array.from(new Uint8Array(o)).map(b => b.toString(16).padStart(2, '0')).join('');
}

const MESSAGES: Record<string, [string, number]> = {
  inactif: ['Le lien par e-mail n’est pas en service pour le moment. Écris à l’administration sur Messenger : elle t’enverra un lien.', 400],
  limite_ip: ['Trop de demandes depuis cette connexion internet aujourd’hui. Réessaie demain, ou écris à l’administration sur Messenger.', 429],
  limite_site: ['Trop de demandes aujourd’hui sur le site. Réessaie demain, ou écris à l’administration sur Messenger.', 429],
  echec: ['L’e-mail n’a pas pu partir. Réessaie plus tard, ou écris à l’administration sur Messenger.', 502],
};

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: entetes });
  if (req.method !== 'POST') return reponse({ erreur: 'Méthode non autorisée.' }, 405);
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const cleServeur = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !cleServeur) return reponse({ erreur: 'Configuration Supabase incomplète.' }, 500);
  try {
    const { email } = await req.json().catch(() => ({}));
    const adr = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(adr) || adr.length > 200) return reponse({ erreur: 'Adresse e-mail invalide.' }, 400);

    const sb = createClient(url, cleServeur, { auth: { persistSession: false } });
    const ip = adresseClient((nom: string) => req.headers.get(nom));
    const empAdr = await empreinte('mdp:' + adr);
    const { data: place, error: el } = await sb.rpc('reserver_mdp_oubli', {
      p_empreinte: empAdr, p_empreinte_ip: ip ? await empreinte('ip:' + ip) : null,
    });
    // Envoi raté (migration 0058) : la demande ne compte pas, le joueur peut réessayer.
    const rendre = async () => {
      const { error: er } = await sb.rpc('liberer_mdp_oubli', { p_empreinte: empAdr });
      if (er) console.error('mdp-oublie : place non rendue', er.message);
    };
    if (el) { console.error('mdp-oublie : réservation', el.message); return reponse({ erreur: MESSAGES.echec[0] }, 500); }
    // Limite de l'adresse atteinte (20/12/2026) : le joueur est prévenu d'ouvrir le dernier e-mail reçu.
    // La limite compte toute adresse tapée, inscrite ou non : cette réponse ne dit pas si un compte existe.
    if (place === 'limite') return reponse({ ok: true, limite: true });
    if (place !== 'ok') { const [m, s] = MESSAGES[String(place)] || MESSAGES.echec; return reponse({ erreur: m }, s); }

    const adresse = Deno.env.get('GMAIL_SCRIPT_URL') ?? '', secret = Deno.env.get('GMAIL_SCRIPT_SECRET') ?? '';
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(adresse) || !secret) {
      console.error('mdp-oublie : secrets GMAIL_SCRIPT_URL ou GMAIL_SCRIPT_SECRET absents ou invalides');
      await rendre();
      return reponse({ erreur: MESSAGES.echec[0] }, 502);
    }

    // La suite se fait après la réponse, la même pour toutes les adresses (migration 0111).
    const envoyer = async () => {
      // Lien à usage unique (aucun e-mail n'est envoyé par Supabase). Adresse inconnue : rien ne part.
      const { data, error } = await sb.auth.admin.generateLink({ type: 'recovery', email: adr });
      const jeton = data?.properties?.hashed_token ?? '';
      if (error || !/^[0-9a-f]{40,128}$/.test(jeton)) return;
      // Limite d'e-mails du site : comptée ici, et l'administration est prévenue quand elle est atteinte.
      const { data: permis, error: ec } = await sb.rpc('compter_envoi_mdp', { p_empreinte: empAdr });
      if (ec) console.error('mdp-oublie : limite du site', ec.message);
      if (permis !== true) return;
      const ctrl = new AbortController();
      const minuteur = setTimeout(() => ctrl.abort(), 20000);
      let envoye = false;
      try {
        const rep = await fetch(adresse, {
          method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctrl.signal, redirect: 'follow',
          body: JSON.stringify({ secret, type: 'mdp', a: adr, lien: jeton }),
        });
        const j = await rep.json().catch(() => null);
        envoye = !!(j && j.ok === true);
        if (!envoye) console.error('mdp-oublie : refus du script', j && j.erreur ? j.erreur : 'HTTP ' + rep.status);
      } catch (e) {
        console.error('mdp-oublie : envoi', e instanceof Error ? e.message : String(e));
      } finally { clearTimeout(minuteur); }
      if (!envoye) {   // le joueur a déjà sa réponse : la demande est rendue et l'administration prévenue
        await rendre();
        const { error: ea } = await sb.rpc('noter_alerte', { p_type: 'mdp_envoi' });
        if (ea) console.error('mdp-oublie : alerte', ea.message);
        return;
      }
      // Trace dans le journal (sans l'adresse e-mail).
      await sb.from('journal').insert({ type: 'Compte', decision: 'Mot de passe oublié : lien envoyé par e-mail', objet: data?.user?.id ?? null, auteur: data?.user?.id ?? null });
    };
    EdgeRuntime.waitUntil(envoyer().catch(e => console.error('mdp-oublie : suite', e instanceof Error ? e.message : String(e))));
    return reponse({ ok: true });
  } catch (e) {
    console.error('mdp-oublie :', e instanceof Error ? e.message : String(e));
    return reponse({ erreur: MESSAGES.echec[0] }, 500);
  }
});
