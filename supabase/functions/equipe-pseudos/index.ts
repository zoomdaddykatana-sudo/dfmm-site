// DFMM · Fonction « equipe-pseudos » (migration 0034, équipe nationale)
// Lit chez volsever le pseudo d'un joueur de l'équipe nationale à partir de son UID (clé dans le secret
// VOLSEVER_API_KEY, déjà rangé pour « pseudo-volsever », jamais dans le code). Limites d'appels communes avec
// « pseudo-volsever » (réglages volsever_max_jour et volsever_max_minute, table volsever_appels).
// Trois usages :
//   1. Katana (connecté, administrateur) : { lire_uid: "…" } lit le pseudo d'un UID avant d'ajouter le joueur ;
//   2. Katana : { mettre_a_jour: true } relit les pseudos des joueurs actuels (les moins récemment relus d'abord),
//      jusqu'à la limite des appels (15 par minute : relancer une minute après pour la suite) ;
//   3. la base (pg_cron + pg_net, fonction equipe_pseudos_reveil), avec le mot de passe de prive.equipe_config dans
//      l'en-tête x-equipe-cle : relit les pseudos des retenus et remplaçants des matchs qui commencent bientôt ;
//   4. la base (pg_cron, fonction pseudos_auto_reveil, migration 0063), même mot de passe, corps { quotidien: true } :
//      relit chaque jour les pseudos de 10 membres par ordre de matricule (comptes de jeu actifs), puis retour au début.
// Sécurité : « Verify JWT » DÉSACTIVÉ (la base n'envoie pas de jeton) ; les usages 1 et 2 vérifient eux-mêmes que
// l'appelant est l'administrateur ; l'usage 3 n'est accepté qu'avec le mot de passe. L'UID n'est jamais écrit dans
// le journal de la fonction.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';

// DEBUT-AIDES (JavaScript simple, testé automatiquement par tests/volsever.test.js)
const ADRESSE_VOLSEVER = 'https://gate.volsever.com/proxy/api/game/delta-force?id=';
function interpreterVolsever(statutHttp, corps) {
  if (corps && corps.status === true && corps.data && typeof corps.data.username === 'string' && corps.data.username !== '') {
    return { resultat: 'trouve', pseudo: corps.data.username };
  }
  if (statutHttp === 404 || (corps && corps.code === 404)) return { resultat: 'introuvable', pseudo: null };
  return { resultat: 'erreur', pseudo: null };
}
function limiteAtteinte(nbJour, nbMinute, maxJour, maxMinute) {
  return !(Number.isFinite(maxJour) && Number.isFinite(maxMinute)) || nbJour >= maxJour || nbMinute >= maxMinute;
}
function uidValide(uid) {
  return /^\d{5,25}$/.test(String(uid ?? '').replace(/\s/g, ''));
}
function egal(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || !a) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
// FIN-AIDES

const entetes = {
  // Seul le site peut appeler cette fonction depuis un navigateur (audit de décembre 2026, n° 17) ; la tâche planifiée n'est pas concernée.
  'Access-Control-Allow-Origin': 'https://zoomdaddykatana-sudo.github.io',
  'Vary': 'Origin',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json; charset=utf-8',
};
const reponse = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: entetes });

// Appel à volsever (ou pas, si la limite est atteinte ou la clé absente), noté dans « volsever_appels ».
// deno-lint-ignore no-explicit-any
async function appelerVolsever(sb: any, uid: string, joueurId: number | null, compteId: number | null = null) {
  const { data: ps } = await sb.from('parametres').select('cle, valeur').in('cle', ['volsever_max_jour', 'volsever_max_minute', 'volsever_delai_s']);
  const P: Record<string, number> = {};
  (ps ?? []).forEach((p: { cle: string; valeur: unknown }) => { P[p.cle] = Number(p.valeur); });
  const depuis = (ms: number) => new Date(Date.now() - ms).toISOString();
  const compter = async (ms: number) => (await sb.from('volsever_appels').select('id', { count: 'exact', head: true })
    .neq('resultat', 'quota').gte('cree_le', depuis(ms))).count ?? 0;
  const [nbJour, nbMinute] = await Promise.all([compter(86400000), compter(60000)]);
  let r: { resultat: string; pseudo: string | null; http: number | null };
  const cle = Deno.env.get('VOLSEVER_API_KEY') ?? '';
  if (limiteAtteinte(nbJour, nbMinute, P.volsever_max_jour, P.volsever_max_minute)) r = { resultat: 'quota', pseudo: null, http: null };
  else if (!cle) r = { resultat: 'erreur', pseudo: null, http: null };
  else {
    const ctrl = new AbortController();
    const minuteur = setTimeout(() => ctrl.abort(), (Number.isFinite(P.volsever_delai_s) ? P.volsever_delai_s : 15) * 1000);
    try {
      const rep = await fetch(ADRESSE_VOLSEVER + encodeURIComponent(uid), { headers: { 'X-API-KEY': cle, Accept: 'application/json' }, signal: ctrl.signal });
      const corps = await rep.json().catch(() => null);
      r = { ...interpreterVolsever(rep.status, corps), http: rep.status };
    } catch (e) {
      r = { resultat: e instanceof DOMException && e.name === 'AbortError' ? 'delai' : 'erreur', pseudo: null, http: null };
    } finally { clearTimeout(minuteur); }
  }
  await sb.from('volsever_appels').insert({ equipe_joueur_id: joueurId, compte_id: compteId, resultat: r.resultat, pseudo_trouve: r.pseudo, http: r.http });
  return r;
}

// Relit une liste de joueurs [{ id, uid }] ; s'arrête à la première limite atteinte.
// deno-lint-ignore no-explicit-any
async function relire(sb: any, liste: { id: number; uid: string }[]) {
  let relus = 0, changes = 0, erreurs = 0, quota = false;
  for (const j of liste) {
    const r = await appelerVolsever(sb, j.uid, j.id);
    if (r.resultat === 'quota') { quota = true; break; }
    if (r.resultat !== 'trouve') { erreurs++; if (erreurs >= 3 && relus === 0) break; continue; }   // volsever en panne : on n'use pas les appels

    relus++;
    const { data } = await sb.rpc('equipe_noter_pseudo', { p_joueur: j.id, p_resultat: r.resultat, p_pseudo: r.pseudo });
    if (data && data.change) changes++;
  }
  return { relus, changes, erreurs, quota, restants: Math.max(0, liste.length - relus - erreurs) };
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
    // 3. Appel de la base : retenus et remplaçants des matchs qui commencent bientôt
    const cleBase = req.headers.get('x-equipe-cle');
    if (cleBase !== null) {
      const { data: conf } = await sb.rpc('equipe_fonction_config');
      if (!conf || !egal(cleBase, conf.secret)) return reponse({ erreur: 'refusé' }, 401);
      const corpsBase = await req.json().catch(() => ({}));
      // 4. Relecture quotidienne par ordre de matricule ; arrêt à la première limite ou au premier silence de volsever
      if (corpsBase && corpsBase.quotidien) {
        const { data: lot } = await sb.rpc('pseudos_auto_liste');
        const b = { le: new Date().toISOString(), prevus: 0, relus: 0, changes: 0, introuvables: 0, arret: '' };
        const liste = ((lot && lot.liste) ?? []) as { compte: number; uid: string }[];
        b.prevus = liste.length;
        for (const c of liste) {
          const r = await appelerVolsever(sb, c.uid, null, c.compte);
          if (r.resultat !== 'trouve' && r.resultat !== 'introuvable') { b.arret = r.resultat; break; }
          const { data: n } = await sb.rpc('pseudos_auto_noter', { p_compte: c.compte, p_resultat: r.resultat, p_trouve: r.pseudo });
          if (r.resultat === 'introuvable') b.introuvables++; else b.relus++;
          if (n && n.change) b.changes++;
        }
        await sb.rpc('pseudos_auto_bilan', { p_bilan: b });
        return reponse(b);
      }
      const { data: matchs } = await sb.rpc('equipe_matchs_a_relire');
      const bilans = [];
      for (const m of (matchs ?? []) as number[]) {
        const { data: liste } = await sb.rpc('equipe_a_relire', { p_match: m });
        const b = await relire(sb, liste ?? []);
        bilans.push({ match: m, ...b });
        // Limite atteinte : le match sera repris au réveil suivant (10 minutes plus tard).
        if (!b.quota) await sb.rpc('equipe_match_relu', { p_match: m, p_bilan: b });
        else break;
      }
      return reponse({ bilans });
    }

    // 1 et 2. Katana connecté
    const appelant = createClient(url, clePublique, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: qui } = await appelant.auth.getUser();
    if (!qui?.user) return reponse({ erreur: 'Connectez-vous d’abord.' }, 401);
    const { data: adm } = await sb.from('admins').select('user_id').eq('user_id', qui.user.id).maybeSingle();
    if (!adm) return reponse({ erreur: 'Accès réservé à l’administrateur.' }, 403);
    const corps = await req.json().catch(() => ({}));

    if (corps.lire_uid != null) {
      const uid = String(corps.lire_uid).replace(/\s/g, '');
      if (!uidValide(uid)) return reponse({ erreur: 'UID invalide : il ne contient que des chiffres (de 5 à 25).' }, 400);
      const r = await appelerVolsever(sb, uid, null);
      // Règle du 22/12/2026 (migration 0097) : joueur inscrit = le compte du site prend tout de suite ce pseudo.
      if (r.resultat === 'trouve') await sb.rpc('pseudo_lu_volsever', { p_uid: uid, p_pseudo: r.pseudo });
      return reponse({ resultat: r.resultat, pseudo: r.pseudo });
    }
    if (corps.mettre_a_jour) {
      const { data: liste } = await sb.rpc('equipe_a_relire', { p_match: null });
      return reponse(await relire(sb, liste ?? []));
    }
    return reponse({ erreur: 'Demande inconnue.' }, 400);
  } catch (_e) {
    return reponse({ erreur: 'Erreur inattendue. Réessayez plus tard.' }, 500);
  }
});
