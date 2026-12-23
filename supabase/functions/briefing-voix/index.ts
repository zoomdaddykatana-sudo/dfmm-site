// LEAGUE UV — DFMM · Fonction « briefing-voix » (joueur connecté, « Verify JWT » activé)
// Salle de briefing (migration 0045, demande de Katana du 14/12/2026) : donne au participant d'une séance
// son laissez-passer pour le salon vocal LiveKit Cloud, avec le droit qui va avec son rôle :
//   - hôte (Katana) et invités « parle » : micro permis (micro seulement : ni caméra ni partage d'écran) ;
//   - invités « écoute » (spectateurs) : écoute seulement, le serveur LiveKit refuse leur micro,
//     sauf si l'hôte leur a accordé la parole (migration 0104) : micro permis, jamais le dessin.
// Le rôle est décidé par la base (briefing_voix_acces) : séance ouverte, membre actif non suspendu, invité.
// Rien n'est enregistré. Laissez-passer valable 60 secondes au plus, le temps d'entrer (LiveKit garde ensuite la connexion) ;
// une perte de droit pendant l'appel est appliquée par la fonction « briefing-coupure ».
// Secrets placés par Katana : LIVEKIT_URL (wss://….livekit.cloud), LIVEKIT_API_KEY, LIVEKIT_API_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';

const entetes = {
  // Seul le site peut appeler cette fonction depuis un navigateur (audit de décembre 2026, n° 17).
  'Access-Control-Allow-Origin': 'https://zoomdaddykatana-sudo.github.io',
  'Vary': 'Origin',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json; charset=utf-8',
};
const reponse = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: entetes });

const b64url = (o: Uint8Array) => btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const texteB64url = (s: string) => b64url(new TextEncoder().encode(s));

// Laissez-passer LiveKit : jeton JWT signé HS256 avec le secret de l'API (format documenté par LiveKit).
async function laissezPasser(cle: string, secret: string, p: { identite: string; nom: string; salle: string; parle: boolean; duree: number }, maintenant = Math.floor(Date.now() / 1000)): Promise<string> {
  const entete = { alg: 'HS256', typ: 'JWT' };
  const corps = {
    iss: cle, sub: p.identite, name: p.nom, nbf: maintenant - 10, exp: maintenant + p.duree,
    video: {
      room: p.salle, roomJoin: true, canSubscribe: true, canPublishData: false,
      canPublish: p.parle, canPublishSources: p.parle ? ['microphone'] : [],
    },
  };
  const aSigner = texteB64url(JSON.stringify(entete)) + '.' + texteB64url(JSON.stringify(corps));
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(aSigner)));
  return aSigner + '.' + b64url(sig);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: entetes });
  if (req.method !== 'POST') return reponse({ erreur: 'Méthode non autorisée.' }, 405);
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const cleServeur = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !cleServeur) return reponse({ erreur: 'Configuration Supabase incomplète.' }, 500);
  const lkUrl = Deno.env.get('LIVEKIT_URL') ?? '', lkCle = Deno.env.get('LIVEKIT_API_KEY') ?? '', lkSecret = Deno.env.get('LIVEKIT_API_SECRET') ?? '';
  if (!/^wss:\/\/[a-z0-9-]+\.livekit\.cloud$/.test(lkUrl) || !lkCle || lkSecret.length < 16) {
    return reponse({ erreur: 'La voix n’est pas encore configurée (secrets LiveKit à placer par Katana).', non_configuree: true }, 503);
  }
  try {
    const corps = await req.json().catch(() => ({}));
    const seance = Number(corps && corps.seance);
    if (!Number.isInteger(seance) || seance <= 0) return reponse({ erreur: 'Séance inconnue.' }, 400);
    const sb = createClient(url, cleServeur, { auth: { persistSession: false } });
    const jeton = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: u, error: eu } = await sb.auth.getUser(jeton);
    if (eu || !u?.user) return reponse({ erreur: 'Connecte-toi d’abord.' }, 401);
    const { data: a, error: ea } = await sb.rpc('briefing_voix_acces', { p_user: u.user.id, p_seance: seance });
    if (ea) { console.error('briefing-voix : accès', ea.message); return reponse({ erreur: 'Lecture de la séance impossible.' }, 500); }
    if (!a) return reponse({ erreur: 'Séance fermée ou réservée aux invités.' }, 403);
    // Sans la migration 0104 (mise en ligne en cours), le rôle décide seul, comme avant.
    const parle = a.parle === undefined ? a.role === 'hote' || a.role === 'parle' : a.parle === true, duree = Math.min(60, Math.max(1, Math.floor(Number(a.duree) || 60)));
    const lp = await laissezPasser(lkCle, lkSecret, { identite: String(a.identite), nom: String(a.nom), salle: String(a.salle), parle, duree });
    return reponse({ url: lkUrl, jeton: lp, role: a.role, parle });
  } catch (e) {
    console.error('briefing-voix :', e instanceof Error ? e.message : String(e));
    return reponse({ erreur: 'La voix est indisponible pour le moment.' }, 500);
  }
});
