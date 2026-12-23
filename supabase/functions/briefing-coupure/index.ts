// LEAGUE UV — DFMM · Fonction « briefing-coupure » (appelée par la base seulement, « Verify JWT » désactivé)
// Salle de briefing, droits de la voix (migration 0104, docs/REFONTE-BRIEFING.md, session 5).
// La base réveille cette fonction quand quelqu'un perd un droit pendant l'appel, puis chaque minute tant qu'un salon est en service.
// La fonction compare les présents de chaque salon LiveKit aux droits de la base, et retire :
//   - ceux qui n'ont plus accès à la séance ;
//   - ceux dont le laissez-passer permet le micro alors qu'ils n'y ont plus droit (le site les reconnecte en écoute).
// Une séance fermée voit son salon fermé. Le mot de passe de la base (en-tête « x-briefing-cle ») est vérifié à chaque appel.
// La réponse ne contient que des nombres : ni nom, ni numéro, ni secret.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';

const reponse = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: { 'Content-Type': 'application/json; charset=utf-8' } });

// DEBUT-AIDES (essayées par tests/briefing.test.js)
// Comparaison en temps constant.
function egal(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || !a) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
// Présents (LiveKit garde un moment ceux qui viennent de partir, état « DISCONNECTED » ou 3).
function presents(liste) {
  return (liste || []).filter(p => p.state !== 'DISCONNECTED' && p.state !== 3);
}
// À retirer : absent des droits, ou micro permis par LiveKit et plus par la base. Un droit en trop dans la base ne retire personne.
function aRetirer(liste, permis) {
  return presents(liste).filter(p => {
    const id = String(p.identity || '');
    if (!Object.hasOwn(permis, id)) return true;
    const micro = p.permission ? !!(p.permission.can_publish ?? p.permission.canPublish) : false;
    return micro && permis[id] !== true;
  }).map(p => String(p.identity || ''));
}
// FIN-AIDES

const b64url = (o: Uint8Array) => btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const texteB64url = (s: string) => b64url(new TextEncoder().encode(s));

// Jeton de service d'une minute, limité au salon demandé.
async function jetonServeur(cle: string, secret: string, droits: Record<string, unknown>): Promise<string> {
  const t = Math.floor(Date.now() / 1000);
  const aSigner = texteB64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' })) + '.' + texteB64url(JSON.stringify({ iss: cle, nbf: t - 10, exp: t + 60, video: droits }));
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return aSigner + '.' + b64url(new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(aSigner))));
}

type Salon = { salle: string; demandes: number; ouverte: boolean; permis: Record<string, boolean> };

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reponse({ erreur: 'Méthode non autorisée.' }, 405);
  const url = Deno.env.get('SUPABASE_URL') ?? '', cleServeur = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!url || !cleServeur) return reponse({ erreur: 'Configuration Supabase incomplète.' }, 500);
  try {
    const sb = createClient(url, cleServeur, { auth: { persistSession: false } });
    const { data: conf } = await sb.rpc('briefing_voix_config');
    if (!conf || !egal(req.headers.get('x-briefing-cle') ?? '', conf.secret)) return reponse({ erreur: 'refusé' }, 401);

    const lkUrl = Deno.env.get('LIVEKIT_URL') ?? '', lkCle = Deno.env.get('LIVEKIT_API_KEY') ?? '', lkSecret = Deno.env.get('LIVEKIT_API_SECRET') ?? '';
    if (!/^wss:\/\/[a-z0-9-]+\.livekit\.cloud$/.test(lkUrl) || !lkCle || lkSecret.length < 16) return reponse({ erreur: 'LiveKit non configuré.' }, 503);

    // Rend null si le salon ou le participant n'existe plus ; tout autre refus est une erreur.
    async function lk(methode: string, salle: string, corps: Record<string, unknown>) {
      const jeton = await jetonServeur(lkCle, lkSecret, methode === 'DeleteRoom' ? { roomCreate: true } : { roomAdmin: true, room: salle });
      const r = await fetch(lkUrl.replace(/^wss:/, 'https:') + '/twirp/livekit.RoomService/' + methode, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jeton }, body: JSON.stringify({ room: salle, ...corps }), signal: AbortSignal.timeout(8000),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) return d;
      if (d && d.code === 'not_found') return null;
      throw new Error(methode + ' : ' + r.status + ' ' + String((d && d.code) || ''));
    }
    async function controle(): Promise<Salon[]> {
      const { data, error } = await sb.rpc('briefing_voix_controle');
      if (error) throw new Error('lecture des droits : ' + error.message);
      return (data ?? []) as Salon[];
    }

    const bilan = { salons: 0, presents: 0, retires: 0, fermes: 0, echecs: 0 };
    const salons = await controle();
    await Promise.all(salons.map(async (s) => {
      bilan.salons++;
      try {
        let n = 0;
        if (!s.ouverte) {
          if (await lk('DeleteRoom', s.salle, {})) bilan.fermes++;
        } else {
          let liste = (await lk('ListParticipants', s.salle, {}))?.participants;
          const partants = aRetirer(liste, s.permis);
          if (partants.length) {
            await Promise.all(partants.map((identity) => lk('RemoveParticipant', s.salle, { identity })));
            bilan.retires += partants.length;
            // Coupure vérifiée seulement si, avec les droits du moment, plus personne n'est de trop.
            const [apres, droits] = await Promise.all([lk('ListParticipants', s.salle, {}), controle()]);
            liste = apres?.participants;
            const d = droits.find((x) => x.salle === s.salle);
            if (!d || !d.ouverte || aRetirer(liste, d.permis).length) throw new Error('coupure à confirmer');
          }
          n = presents(liste).length;
        }
        bilan.presents += n;
        const { error } = await sb.rpc('briefing_voix_bilan', { p_salle: s.salle, p_demandes: s.demandes, p_presents: n });
        if (error) throw new Error('bilan : ' + error.message);
      } catch (e) {
        bilan.echecs++;   // la coupure reste « à confirmer » ; nouvel essai dans la minute
        console.error('briefing-coupure :', e instanceof Error ? e.message : String(e));
      }
    }));
    return reponse({ ok: !bilan.echecs, ...bilan });
  } catch (e) {
    console.error('briefing-coupure :', e instanceof Error ? e.message : String(e));
    return reponse({ erreur: 'Contrôle impossible.' }, 500);
  }
});
