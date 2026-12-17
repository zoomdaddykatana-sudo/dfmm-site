// LEAGUE UV — DFMM · Fonction « code-email » (joueur connecté, « Verify JWT » activé)
// Renvoie un nouveau code de confirmation par e-mail (migration 0044, demande de Katana du 13/12/2026) :
// bouton « Renvoyer le code » de la page « Mon compte », pour une inscription en attente.
// Le code est préparé par la base (preparer_code_email : limites d'envoi, seule l'empreinte est gardée),
// puis envoyé par le script Google de Katana (outils/envoi-code-email.gs), qui écrit lui-même le message.
// Secrets placés par Katana : GMAIL_SCRIPT_URL (adresse de l'application Web du script), GMAIL_SCRIPT_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';

const entetes = {
  // Seul le site peut appeler cette fonction depuis un navigateur (audit de décembre 2026, n° 17).
  'Access-Control-Allow-Origin': 'https://zoomdaddykatana-sudo.github.io',
  'Vary': 'Origin',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json; charset=utf-8',
};
const reponse = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: entetes });

// ----- Envoi du code (même envoi que la fonction « inscription ») -----
// Renvoie « envoye », « echec » ou le refus de la base (inactif, sans_dossier, statut, deja_confirme, limite).
async function envoyerCodeEmail(sb: ReturnType<typeof createClient>, userId: string): Promise<{ resultat: string; prochain?: string }> {
  const { data: r, error } = await sb.rpc('preparer_code_email', { p_user: userId });
  if (error) { console.error('code e-mail : préparation', error.message); return { resultat: 'echec' }; }
  if (!r || r.resultat !== 'ok') return { resultat: String(r?.resultat || 'echec'), prochain: r?.prochain };
  const adresse = Deno.env.get('GMAIL_SCRIPT_URL') ?? '', secret = Deno.env.get('GMAIL_SCRIPT_SECRET') ?? '';
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(adresse) || !secret) {
    console.error('code e-mail : secrets GMAIL_SCRIPT_URL ou GMAIL_SCRIPT_SECRET absents ou invalides');
    return { resultat: 'echec' };
  }
  const ctrl = new AbortController();
  const minuteur = setTimeout(() => ctrl.abort(), 20000);
  try {
    const rep = await fetch(adresse, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctrl.signal, redirect: 'follow',
      body: JSON.stringify({ secret, a: r.email, nom: r.nom_gamer, code: r.code, lien: r.lien, heures: r.validite_h }),
    });
    const j = await rep.json().catch(() => null);
    if (j && j.ok === true) return { resultat: 'envoye' };
    console.error('code e-mail : refus du script', j && j.erreur ? j.erreur : 'HTTP ' + rep.status);
  } catch (e) {
    console.error('code e-mail : envoi', e instanceof Error ? e.message : String(e));
  } finally { clearTimeout(minuteur); }
  return { resultat: 'echec' };
}

const MESSAGES: Record<string, [string, number]> = {
  inactif: ['L’envoi du code par e-mail n’est pas en service pour le moment.', 400],
  sans_dossier: ['Aucune inscription trouvée pour ce compte.', 400],
  statut: ['Ton inscription a déjà été traitée par Katana : plus besoin de code.', 400],
  limite: ['Tu as déjà reçu le nombre de codes permis en 24 heures. Réessaie plus tard.', 429],
  echec: ['L’e-mail n’a pas pu partir. Réessaie dans quelques minutes.', 502],
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: entetes });
  if (req.method !== 'POST') return reponse({ erreur: 'Méthode non autorisée.' }, 405);
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const cleServeur = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !cleServeur) return reponse({ erreur: 'Configuration Supabase incomplète.' }, 500);
  try {
    const sb = createClient(url, cleServeur, { auth: { persistSession: false } });
    const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: u, error: eu } = await sb.auth.getUser(jeton);
    if (eu || !u?.user) return reponse({ erreur: 'Connecte-toi d’abord.' }, 401);
    const r = await envoyerCodeEmail(sb, u.user.id);
    if (r.resultat === 'envoye') return reponse({ ok: true });
    if (r.resultat === 'deja_confirme') return reponse({ ok: true, deja: true });
    const [m, s] = MESSAGES[r.resultat] || MESSAGES.echec;
    return reponse(Object.assign({ erreur: m }, r.prochain ? { prochain: r.prochain } : {}), s);
  } catch (e) {
    console.error('code-email :', e instanceof Error ? e.message : String(e));
    return reponse({ erreur: MESSAGES.echec[0] }, 500);
  }
});
