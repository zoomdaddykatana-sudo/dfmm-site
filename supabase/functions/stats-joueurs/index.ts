// DFMM · Fonction « stats-joueurs » (migration 0107, Administration > Résultats > Joueurs malagasy)
// Lit chez deltaforceapi.com l'aperçu Guerre (toutes les saisons) d'UN joueur de public.suivi_joueurs : { joueur: id }.
// Le site appelle la fonction joueur par joueur. Réservé à l'administrateur (« Verify JWT » ACTIVÉ, et vérifié ici aussi).
// Au premier appel, la fonction ouvre elle-même un compte chez le service et range la clé dans prive.suivi_cle :
// la clé n'est jamais affichée, ni rendue au navigateur, ni écrite dans le journal. L'UID non plus.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';

// DEBUT-AIDES (JavaScript simple, testé automatiquement par tests/stats-joueurs.test.js)
const ADRESSE_STATS = 'https://api.deltaforceapi.com/deltaforceapi.gateway.';
// Statut HTTP du service → résultat gardé en base (null = réponse utilisable).
function resultatHttp(statut) {
  if (statut === 200) return null;
  if (statut === 404) return 'introuvable';
  if (statut === 429) return 'limite';
  if (statut === 401 || statut === 403) return 'cle';
  return 'erreur';
}
// Code à 6 chiffres demandé par le service pour créer la clé (TOTP, RFC 6238 : SHA-1, 30 secondes).
async function codeTotp(secret, secondes) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of String(secret).toUpperCase().replace(/[^A-Z2-7]/g, '')) bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const octets = new Uint8Array(Math.floor(bits.length / 8)).map((_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  const compteur = new DataView(new ArrayBuffer(8));
  compteur.setUint32(4, Math.floor(secondes / 30));
  const cle = await crypto.subtle.importKey('raw', octets, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', cle, compteur.buffer));
  const d = h[19] & 15;
  const n = ((h[d] & 127) << 24) | (h[d + 1] << 16) | (h[d + 2] << 8) | h[d + 3];
  return String(n % 1000000).padStart(6, '0');
}
// FIN-AIDES

const entetes = {
  'Access-Control-Allow-Origin': 'https://zoomdaddykatana-sudo.github.io',
  'Vary': 'Origin',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json; charset=utf-8',
};
const reponse = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: entetes });

async function appeler(chemin: string, corps: unknown, plus: Record<string, string>, delaiS = 20) {
  try {
    const r = await fetch(ADRESSE_STATS + chemin, {
      method: 'POST', body: JSON.stringify(corps), signal: AbortSignal.timeout(delaiS * 1000),
      headers: { 'Content-Type': 'application/json', 'Connect-Protocol-Version': '1', ...plus },
    });
    return { statut: r.status, corps: await r.json().catch(() => null) };
  } catch (_e) { return { statut: 0, corps: null }; }
}

// Clé rangée, ou compte et clé créés au premier appel. Rend null si le service refuse.
// deno-lint-ignore no-explicit-any
async function cleService(sb: any): Promise<string | null> {
  const { data, error } = await sb.rpc('suivi_cle_lire');
  if (error) throw new Error('clé illisible');
  if (data?.cle) return data.cle;
  let utilisateur = data?.utilisateur, secret = data?.secret;
  if (!secret) {
    utilisateur = 'stats_' + crypto.randomUUID().slice(0, 12);
    const c = await appeler('AuthService/CreateUser', { username: utilisateur }, {});
    secret = c.corps?.rawTotpSecret;
    if (c.statut !== 200 || !secret) return null;
    await sb.rpc('suivi_cle_noter', { p_utilisateur: utilisateur, p_secret: secret, p_cle: null });
  }
  const k = await appeler('AuthService/CreateApiKey', { name: 'site' }, {
    'Deltaforceapi-Gateway-Username': utilisateur, 'Deltaforceapi-Gateway-Totp-Code': await codeTotp(secret, Date.now() / 1000),
  });
  if (k.statut !== 200 || !k.corps?.rawApiKey) return null;
  await sb.rpc('suivi_cle_noter', { p_utilisateur: utilisateur, p_secret: secret, p_cle: k.corps.rawApiKey });
  return k.corps.rawApiKey;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: entetes });
  if (req.method !== 'POST') return reponse({ erreur: 'Méthode non autorisée.' }, 405);
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const clePublique = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const cleServeur = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !clePublique || !cleServeur) return reponse({ erreur: 'Configuration Supabase incomplète.' }, 500);
  const sb = createClient(url, cleServeur, { auth: { persistSession: false } });
  try {
    const appelant = createClient(url, clePublique, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: qui } = await appelant.auth.getUser();
    if (!qui?.user) return reponse({ erreur: 'Connecte-toi d’abord.' }, 401);
    const { data: adm } = await sb.from('admins').select('user_id').eq('user_id', qui.user.id).maybeSingle();
    if (!adm) return reponse({ erreur: 'Accès réservé à l’administrateur.' }, 403);
    const id = Number((await req.json().catch(() => ({})))?.joueur);
    const { data: j } = Number.isInteger(id) ? await sb.from('suivi_joueurs').select('id, uid, externe_id').eq('id', id).maybeSingle() : { data: null };
    if (!j) return reponse({ erreur: 'Ce joueur n’est plus dans la liste.' }, 404);

    // deno-lint-ignore no-explicit-any
    const finir = async (resultat: string, joueur: any = null, guerre: any = null) => {
      const { error } = await sb.rpc('suivi_noter', { p_id: j.id, p_resultat: resultat, p_externe: joueur?.id ?? null, p_pseudo: joueur?.name ?? null,
        p_niveau: joueur?.levelWarfare ?? null, p_guerre: guerre });
      if (error) return reponse({ erreur: 'Chiffres lus, mais non enregistrés. Réessaie.' }, 500);
      return reponse({ resultat });
    };
    const cle = await cleService(sb);
    if (!cle) return await finir('cle');
    const K = { 'Deltaforceapi-Gateway-Key': cle };

    // 1. Le joueur : version mondiale, puis Garena s'il y est inconnu.
    let p = j.externe_id ? await appeler('ApiService/GetPlayer', { id: j.externe_id }, K)
      : await appeler('ApiService/GetPlayer', { deltaForceId: { deltaForceId: j.uid, region: 'REGION_GLOBAL' } }, K, 45);
    if (p.statut === 404 && !j.externe_id) p = await appeler('ApiService/GetPlayer', { deltaForceId: { deltaForceId: j.uid, region: 'REGION_GARENA' } }, K, 45);
    let joueur = p.corps?.player;
    if (p.statut !== 200 || !joueur?.id) return await finir(resultatHttp(p.statut) ?? 'erreur');

    // 2. Mise à jour depuis le jeu (sans les matchs, très longs). Ratée : les derniers chiffres du service restent utilisables.
    const m = await appeler('ApiService/RefreshPlayer', { id: joueur.id, scopes: ['PLAYER_REFRESH_SCOPE_PROFILE', 'PLAYER_REFRESH_SCOPE_STATS'] }, K, 60);
    if (m.statut === 200 && m.corps?.player) joueur = m.corps.player;
    const frais = m.statut === 200 && !(m.corps?.unreachable ?? []).includes('PLAYER_REFRESH_SCOPE_STATS');

    // 3. Aperçu Guerre, toutes les saisons.
    const g = await appeler('ApiService/GetPlayerWarfareStats', { playerId: joueur.id }, K);
    if (g.statut === 404) return await finir('sans_stats', joueur);
    if (g.statut !== 200 || !g.corps?.stats) return await finir(resultatHttp(g.statut) ?? 'erreur', joueur);
    return await finir(frais ? 'ok' : 'ancien', joueur, g.corps.stats);
  } catch (_e) {
    return reponse({ erreur: 'Erreur inattendue. Réessaie plus tard.' }, 500);
  }
});
