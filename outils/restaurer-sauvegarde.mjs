#!/usr/bin/env node
// Recharger une sauvegarde du site (fichier DFMM_Community_sauvegarde_….json). Marche à suivre complète : outils/restaurer-sauvegarde.md
//   node outils/restaurer-sauvegarde.mjs <fichier> --verifier                      -> lit le fichier, ne touche à aucune base
//   node outils/restaurer-sauvegarde.mjs <fichier> --essai                         -> essai complet sur la base imitée, effacée ensuite
//   SUPABASE_ACCESS_TOKEN=… node outils/restaurer-sauvegarde.mjs <fichier> --projet <référence> [--remplacer]
// Sécurité : tout est d'abord rangé à part (schéma « restauration »), puis chargé en une seule opération. Au moindre écart,
// rien n'est changé. Un projet qui contient déjà des membres est refusé sans --remplacer. Seuls des nombres sont affichés.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MORCEAU = 400000;   // caractères de données par envoi

export function lireSauvegarde(texte) {
  let s;
  try { s = JSON.parse(texte); } catch { throw new Error('Fichier illisible : ce n’est pas une sauvegarde complète.'); }
  if (!s || s.format !== 'DFMM-LEAGUE-UV' || !s.tables || typeof s.tables !== 'object') throw new Error('Ce fichier n’est pas une sauvegarde du site.');
  for (const [t, l] of Object.entries(s.tables)) {
    if (!/^[a-z_]+$/.test(t) || !Array.isArray(l)) throw new Error('Table illisible : ' + t);
    if (s.lignes && s.lignes[t] !== l.length) throw new Error('Table ' + t + ' : ' + l.length + ' lignes au lieu de ' + s.lignes[t] + '. Le fichier est abîmé.');
  }
  for (const t of ['membres', 'membres_prives', 'parametres', 'admins']) if (!(s.tables[t] || []).length) throw new Error('Table « ' + t + ' » vide ou absente : sauvegarde inutilisable.');
  return s;
}

// Texte SQL entre deux marques absentes du contenu : aucune apostrophe à protéger.
export function citer(texte) {
  let n = 0; while (texte.includes('$dfmm' + n + '$')) n++;
  return '$dfmm' + n + '$' + texte + '$dfmm' + n + '$';
}

// Lignes rangées par envois d'environ 400 000 caractères.
export function preparer(tables, taille = MORCEAU) {
  const envois = []; let valeurs = [], poids = 0;
  const fermer = () => { if (valeurs.length) envois.push('insert into restauration.morceaux (tab, donnees) values ' + valeurs.join(',') + ';'); valeurs = []; poids = 0; };
  for (const [t, lignes] of Object.entries(tables)) {
    let lot = [], p = 0;
    const poser = () => { valeurs.push('(\'' + t + '\',' + citer('[' + lot.join(',') + ']') + '::jsonb)'); poids += p; lot = []; p = 0; if (poids >= taille) fermer(); };
    for (const l of lignes) { const j = JSON.stringify(l); lot.push(j); p += j.length; if (p >= taille) poser(); }
    if (lot.length || !lignes.length) poser();
  }
  fermer();
  return envois;
}

export const SQL_DEBUT = `drop schema if exists restauration cascade;
create schema restauration;
revoke all on schema restauration from public;
create table restauration.morceaux (n bigint generated always as identity primary key, tab text not null, donnees jsonb not null);`;
export const SQL_FIN = 'rollback; drop schema if exists restauration cascade;';

// Chargement en une seule opération ; le dernier « select » rend le bilan (des nombres seulement).
export function sqlCharger(nombres, remplacer) {
  return `begin;
set local statement_timeout = 0;
set local session_replication_role = replica;   -- ni déclencheur ni notification pendant le chargement
create table restauration.bilan (cle text, valeur text);
do $charger$
declare
  attendu jsonb := '${JSON.stringify(nombres)}'::jsonb;
  t text; cols text; vals text; k bigint; n bigint; total bigint := 0; r record; q text;
begin
  -- 1. Contrôles avant de toucher à quoi que ce soit
  select count(*) into k from public.membres;
  if k > 0 and not ${remplacer ? 'true' : 'false'} then
    raise exception 'Cette base contient déjà % membres : rien n''a été changé. Ajouter --remplacer pour tout remplacer par la sauvegarde.', k;
  end if;
  for t in select jsonb_object_keys(attendu) loop
    if to_regclass('public.' || quote_ident(t)) is null then raise exception 'Table % absente de la base : exécuter d''abord toutes les migrations.', t; end if;
  end loop;
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not attendu ? c.relname order by 1 loop
    insert into restauration.bilan values ('Table absente de la sauvegarde, vidée', t);
    execute format('delete from public.%I where true', t);
  end loop;

  -- 2. Tables vidées puis remplies ; une colonne plus récente que la sauvegarde garde sa valeur par défaut
  for t, n in select key, value::bigint from jsonb_each_text(attendu) loop
    execute format('delete from public.%I where true', t);
    if n > 0 then
      select string_agg(quote_ident(a.attname), ','),
             string_agg(case when a.attnotnull and a.atttypid = 'jsonb'::regtype then format('coalesce(x.%1$I, ''null''::jsonb)', a.attname) else format('x.%I', a.attname) end, ',')
        into cols, vals
        from pg_attribute a
       where a.attrelid = ('public.' || quote_ident(t))::regclass and a.attnum > 0 and not a.attisdropped and a.attgenerated = ''
         and exists (select 1 from restauration.morceaux m where m.tab = t and m.donnees -> 0 ? a.attname);
      execute format('insert into public.%I (%s) overriding system value select %s from restauration.morceaux m, jsonb_populate_recordset(null::public.%I, m.donnees) x where m.tab = $1', t, cols, vals, t) using t;
      for q in select e.key from (select jsonb_object_keys(m.donnees -> 0) as key from restauration.morceaux m where m.tab = t limit 500) e
                where not exists (select 1 from pg_attribute a where a.attrelid = ('public.' || quote_ident(t))::regclass and a.attname = e.key and not a.attisdropped) group by e.key loop
        insert into restauration.bilan values ('Colonne disparue depuis la sauvegarde, ignorée', t || '.' || q);
      end loop;
    end if;
    execute format('select count(*) from public.%I', t) into k;
    if k <> n then raise exception 'Table % : % lignes chargées au lieu de %. Rien n''a été changé.', t, k, n; end if;
    total := total + k;
  end loop;
  insert into restauration.bilan values ('Tables rechargées', (select count(*) from jsonb_object_keys(attendu))::text), ('Lignes rechargées', total::text);

  -- 3. Comptes de connexion : ceux qui manquent sont recréés avec le même identifiant et la même adresse, sans mot de passe
  --    (chaque joueur en choisit un avec « Mot de passe oublié ? »). Un compte encore présent n'est jamais touché.
  create temp table comptes on commit drop as
    select m.user_id as id, lower(btrim(p.email)) as email, coalesce(m.date_approbation, now()) as le
      from public.membres m join public.membres_prives p on p.membre_id = m.id
     where m.user_id is not null and coalesce(p.email, '') <> ''
       and not exists (select 1 from auth.users u where u.id = m.user_id or lower(u.email) = lower(btrim(p.email)));
  select string_agg(quote_ident(v.c), ','), string_agg(v.e, ',') into cols, vals
    from (values ('id', 'id'), ('email', 'email'), ('instance_id', '''00000000-0000-0000-0000-000000000000''::uuid'), ('aud', '''authenticated'''), ('role', '''authenticated'''),
                 ('encrypted_password', ''''''), ('email_confirmed_at', 'now()'), ('created_at', 'le'), ('updated_at', 'now()'),
                 ('raw_app_meta_data', '''{"provider":"email","providers":["email"]}''::jsonb'), ('raw_user_meta_data', '''{"email_verified":true}''::jsonb'),
                 ('confirmation_token', ''''''), ('recovery_token', ''''''), ('email_change', ''''''), ('email_change_token_new', '''''')) v(c, e)
   where exists (select 1 from pg_attribute a where a.attrelid = 'auth.users'::regclass and a.attname = v.c and not a.attisdropped);
  execute format('insert into auth.users (%s) select %s from comptes', cols, vals);
  get diagnostics k = row_count;
  if to_regclass('auth.identities') is not null then
    insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
      select id::text, id, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true, 'phone_verified', false), 'email', le, now() from comptes;
  end if;
  insert into restauration.bilan values ('Comptes de connexion recréés (mot de passe à choisir)', k::text);
  select count(*) into k from public.membres m where m.user_id is not null and not exists (select 1 from auth.users u where u.id = m.user_id);
  insert into restauration.bilan values ('Membres sans compte de connexion (à voir un par un)', k::text);
  select count(*) into k from public.admins a where not exists (select 1 from auth.users u where u.id = a.user_id);
  insert into restauration.bilan values ('Administrateurs sans compte de connexion', k::text);

  -- 4. Lignes qui citent un parent absent : même effet qu'une suppression normale. Répété, car une ligne retirée peut en citer d'autres.
  for i in 1..10 loop
    total := 0;
    for r in select c.conrelid::regclass as enfant, c.confrelid::regclass as parent, c.confdeltype as effet, e.nspname as schema_enfant,
                    string_agg(format('x.%I = y.%I', a.attname, b.attname), ' and ' order by z.o) as lien,
                    string_agg(format('x.%I is not null', a.attname), ' and ') as rempli,
                    string_agg(format('%I = null', a.attname), ', ') as vider
               from pg_constraint c join pg_class o on o.oid = c.conrelid join pg_namespace e on e.oid = o.relnamespace
               cross join unnest(c.conkey, c.confkey) with ordinality z(ca, cb, o)
               join pg_attribute a on a.attrelid = c.conrelid and a.attnum = z.ca join pg_attribute b on b.attrelid = c.confrelid and b.attnum = z.cb
              where c.contype = 'f' and e.nspname in ('public', 'prive') and c.confdeltype in ('c', 'n')
              group by c.oid, c.conrelid, c.confrelid, c.confdeltype, e.nspname loop
      if r.effet = 'c' then execute format('delete from %s x where %s and not exists (select 1 from %s y where %s)', r.enfant, r.rempli, r.parent, r.lien);
      else execute format('update %s x set %s where %s and not exists (select 1 from %s y where %s)', r.enfant, r.vider, r.rempli, r.parent, r.lien); end if;
      get diagnostics k = row_count; total := total + k;
      if k > 0 then insert into restauration.bilan values ('Lignes sans parent, corrigées', case when r.schema_enfant = 'public' then r.enfant::text || ' : ' else 'table interne : ' end || k); end if;
    end loop;
    exit when total = 0;
  end loop;
  for r in select c.conrelid::regclass as enfant, c.confrelid::regclass as parent, e.nspname as schema_enfant,
                  string_agg(format('x.%I = y.%I', a.attname, b.attname), ' and ' order by z.o) as lien, string_agg(format('x.%I is not null', a.attname), ' and ') as rempli
             from pg_constraint c join pg_class o on o.oid = c.conrelid join pg_namespace e on e.oid = o.relnamespace
             cross join unnest(c.conkey, c.confkey) with ordinality z(ca, cb, o)
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = z.ca join pg_attribute b on b.attrelid = c.confrelid and b.attnum = z.cb
            where c.contype = 'f' and e.nspname in ('public', 'prive') group by c.oid, c.conrelid, c.confrelid, e.nspname loop
    execute format('select count(*) from %s x where %s and not exists (select 1 from %s y where %s)', r.enfant, r.rempli, r.parent, r.lien) into k;
    if k > 0 then raise exception '% : % lignes citent une ligne absente. Rien n''a été changé.', case when r.schema_enfant = 'public' then r.enfant::text else 'Table interne' end, k; end if;
  end loop;

  -- 5. Compteurs automatiques (numéros des prochaines lignes) recalés
  n := 0;
  for r in select c.oid::regclass as tab, a.attname as col, pg_get_serial_sequence(c.oid::regclass::text, a.attname) as seq
             from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
            where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and pg_get_serial_sequence(c.oid::regclass::text, a.attname) is not null loop
    execute format('select coalesce(max(%I), 0) from %s', r.col, r.tab) into k;
    execute format('select greatest($1, last_value) from %s', r.seq) into total using k;
    if k > 0 then perform setval(r.seq, total); n := n + 1; end if;
  end loop;
  insert into restauration.bilan values ('Compteurs recalés', n::text);
end $charger$;
commit;
select cle, valeur from restauration.bilan;`;
}

/* ----- Où exécuter : base imitée (psql) ou projet Supabase (API de gestion) ----- */
export function baseLocale(base) {
  const args = ['-X', '-q', '-t', '-A', '-F', '\t', '-h', '/tmp', '-p', '54329', '-d', base, '-v', 'ON_ERROR_STOP=1'];
  const moi = process.getuid(), env = { ...process.env, PGOPTIONS: '-c client_min_messages=warning' };
  const [prog, a] = moi === 0 ? ['su', ['postgres', '-s', '/bin/bash', '-c', 'PGOPTIONS="-c client_min_messages=warning" psql ' + args.map(x => "'" + x + "'").join(' ')]] : ['sudo', ['-u', 'postgres', 'psql', ...args]];
  return async sql => {
    const r = spawnSync(prog, a, { input: sql, encoding: 'utf8', maxBuffer: 1 << 28, env });
    if (r.status !== 0) throw new Error(((r.stderr || '').match(/ERROR:\s*(.*)/) || [])[1] || 'base imitée injoignable');
    return r.stdout.split('\n').filter(Boolean).map(l => { const [cle, valeur] = l.split('\t'); return { cle, valeur }; });
  };
}
export function projetSupabase(ref, jeton, appel = fetch) {
  return async sql => {
    const r = await appel('https://api.supabase.com/v1/projects/' + ref + '/database/query', {
      method: 'POST', headers: { Authorization: 'Bearer ' + jeton, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: sql })
    });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* réponse vide ou non lisible */ }
    // Seule la première ligne du message : la suite (DETAIL) peut citer des données personnelles.
    if (!r.ok) throw new Error('Supabase (' + r.status + ') : ' + String((j && j.message) || 'demande refusée').split('\n')[0].slice(0, 300));
    return Array.isArray(j) ? j : [];
  };
}

export async function restaurer(sauvegarde, executer, { remplacer = false, dire = () => {} } = {}) {
  const nombres = Object.fromEntries(Object.entries(sauvegarde.tables).map(([t, l]) => [t, l.length]));
  const envois = preparer(sauvegarde.tables);
  try {
    await executer(SQL_DEBUT);
    for (let i = 0; i < envois.length; i++) { dire('Envoi ' + (i + 1) + ' sur ' + envois.length); await executer(envois[i]); }
    dire('Chargement et contrôle…');
    return await executer(sqlCharger(nombres, remplacer));
  } finally { await executer(SQL_FIN).catch(() => dire('Attention : effacer le schéma « restauration » à la main (il contient une copie des données).')); }
}

async function principal() {
  const args = process.argv.slice(2), fichier = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--projet');
  const i = args.indexOf('--projet'), ref = i >= 0 ? args[i + 1] : null;
  if (!fichier || (!args.includes('--verifier') && !args.includes('--essai') && !ref)) throw new Error('Usage : node outils/restaurer-sauvegarde.mjs <fichier.json> --verifier | --essai | --projet <référence> [--remplacer]');
  const s = lireSauvegarde(fs.readFileSync(fichier, 'utf8'));
  const n = Object.values(s.tables).reduce((a, l) => a + l.length, 0);
  console.log('Sauvegarde du ' + String(s.exporte_le || '?').slice(0, 10) + ' : ' + Object.keys(s.tables).length + ' tables, ' + n + ' lignes, ' + s.tables.membres.length + ' membres.');
  if (!s.lignes) console.log('Ancienne sauvegarde (avant le 24/12/2026) : le nombre de lignes n’y est pas noté, il ne peut pas être vérifié.');
  if (args.includes('--verifier')) return;
  let executer;
  if (ref) {
    if (!/^[a-z]{20}$/.test(ref)) throw new Error('Référence de projet incorrecte (20 lettres minuscules).');
    if (!process.env.SUPABASE_ACCESS_TOKEN) throw new Error('SUPABASE_ACCESS_TOKEN manque.');
    executer = projetSupabase(ref, process.env.SUPABASE_ACCESS_TOKEN);
  } else {
    const b = spawnSync('bash', [path.join(RACINE, 'outils', 'base-locale.sh')], { stdio: 'inherit' });
    if (b.status !== 0) throw new Error('La base imitée n’a pas démarré.');
    executer = baseLocale('dfmm');
  }
  try {
    const bilan = await restaurer(s, executer, { remplacer: args.includes('--remplacer'), dire: t => console.log(t) });
    for (const b of bilan) console.log('- ' + b.cle + ' : ' + b.valeur);
    console.log(ref ? 'Restauration terminée. Suivre la suite de la marche à suivre (outils/restaurer-sauvegarde.md).' : 'Essai réussi. Le vrai site n’a pas été touché.');
  } finally {
    // Les vraies données ne restent pas dans la base imitée.
    if (!ref) await baseLocale('postgres')('drop database if exists dfmm;').catch(() => console.log('Attention : la base imitée « dfmm » contient encore les données.'));
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) principal().catch(e => { console.error('Échec : ' + e.message); process.exit(1); });
