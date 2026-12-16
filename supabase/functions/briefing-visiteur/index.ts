import { createClient } from 'npm:@supabase/supabase-js@2.117.3';

const entetes = {
  // Seul le site peut appeler cette fonction depuis un navigateur (audit de décembre 2026, n° 17).
  'Access-Control-Allow-Origin': 'https://zoomdaddykatana-sudo.github.io',
  'Vary': 'Origin',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json; charset=utf-8',
};
const reponse = (corps: unknown, statut = 200) => new Response(JSON.stringify(corps), { status: statut, headers: entetes });

// Création uniquement. Aucun changement de mot de passe ni de rôle d'un compte existant.
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: entetes });
  if (req.method !== 'POST') return reponse({}, 405);
  try {
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } });
    const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return reponse({}, 401);
    const { data: { user }, error } = await sb.auth.getUser(token);
    if (error || !user) return reponse({}, 401);
    const { data: admin, error: refus } = await sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
    if (refus || !admin) return reponse({}, 403);
    const { email, password } = await req.json();
    if (typeof email !== 'string' || typeof password !== 'string' || password.length < 8 || password.length > 72)
      return reponse({}, 400);
    const { error: e } = await sb.auth.admin.createUser({
      email: email.trim(), password, email_confirm: true, app_metadata: { dfmm_role: 'visiteur' }
    });
    return e ? reponse({ erreur: 'Création refusée. Vérifier le compte et le mot de passe.' }, 400) : reponse({ ok: true });
  } catch { return reponse({}, 500); }
});
