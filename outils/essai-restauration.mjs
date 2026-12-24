#!/usr/bin/env node
// Essai de l'outil de restauration sur la base imitée, avec des lignes inventées dans TOUTES les tables :
//   node outils/essai-restauration.mjs
// Une base « source » est remplie, exportée comme le fait le site, rechargée dans une base neuve, puis comparée valeur par valeur.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { baseLocale, lireSauvegarde, restaurer } from './restaurer-sauvegarde.mjs';

const ici = path.dirname(fileURLToPath(import.meta.url));
const verifier = (ok, texte) => { if (!ok) throw new Error(texte); console.log('OK  ' + texte); };
const un = async (b, sql) => { const r = await b(sql); return r.length ? r[0].cle : ''; };
const refuse = async (f, motif) => { try { await f(); } catch (e) { return motif.test(e.message); } return false; };

if (spawnSync('bash', [path.join(ici, 'base-locale.sh')], { stdio: 'inherit' }).status !== 0) process.exit(1);
const pg = baseLocale('postgres'), neuve = baseLocale('dfmm');
// Comptes de connexion comme dans le vrai projet (la base imitée n'en garde que quatre colonnes).
await neuve(`alter table auth.users add instance_id uuid, add aud varchar, add role varchar, add encrypted_password varchar, add email_confirmed_at timestamptz,
  add confirmation_token varchar, add recovery_token varchar, add email_change varchar, add email_change_token_new varchar, add raw_user_meta_data jsonb, add created_at timestamptz, add updated_at timestamptz;
create table auth.identities (provider_id text not null, user_id uuid not null references auth.users(id) on delete cascade, identity_data jsonb not null, provider text not null,
  last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz, email text generated always as (lower(identity_data ->> 'email')) stored, id uuid primary key default gen_random_uuid());
-- Les valeurs inventées ne respectent pas les contrôles de saisie : retirés dans ces deux bases d'essai seulement.
do $$ declare r record; begin for r in select conrelid::regclass t, conname from pg_constraint where contype = 'c' and connamespace = 'public'::regnamespace loop execute format('alter table %s drop constraint %I', r.t, r.conname); end loop;
  for r in select i.indexrelid::regclass t from pg_index i join pg_class c on c.oid = i.indrelid where i.indisunique and i.indpred is not null and c.relnamespace = 'public'::regnamespace loop execute format('drop index %s', r.t); end loop; end $$;`);
await pg('drop database if exists dfmm_source;'); await pg('create database dfmm_source template dfmm;');
const source = baseLocale('dfmm_source');

// Trois lignes par table ; même numéro, même identifiant et même texte partout, donc tous les liens existent.
await source(`begin; set local session_replication_role = replica;
do $remplir$ declare t record; cols text; vals text; begin
  for t in select oid, oid::regclass nom from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' loop
    execute format('delete from %s', t.nom);
    select string_agg(quote_ident(attname), ','), string_agg(case
        when atttypid in ('int2'::regtype, 'int4'::regtype, 'int8'::regtype, 'numeric'::regtype, 'float4'::regtype, 'float8'::regtype) then 'i'
        when atttypid = 'uuid'::regtype then '(''00000000-0000-4000-8000-'' || lpad(i::text, 12, ''0''))::uuid'
        when atttypid = 'bool'::regtype then '(i % 2 = 1)'
        when atttypid = 'timestamptz'::regtype then 'timestamptz ''2026-12-20 10:11:12.123456+03'' + i * interval ''1 day'''
        when atttypid = 'timestamp'::regtype then 'timestamp ''2026-12-20 10:11:12.5'' + i * interval ''1 day'''
        when atttypid = 'date'::regtype then 'date ''2026-12-20'' + i'
        when atttypid = 'time'::regtype then 'time ''10:00'' + i * interval ''1 minute'''
        when atttypid = 'jsonb'::regtype then case when attnotnull then 'case when i = 3 then ''null''::jsonb else jsonb_build_object(''é'', i, ''l'', ''a''''b$1$"\\n'') end' else 'jsonb_build_array(i, null, ''¬么'')' end
        when typcategory = 'A' then format('array[i::text]::%s', format_type(atttypid, atttypmod))
        else format('left(i::text || ''é¬么''''"$$'', %s)::%s', case when atttypmod > 4 then atttypmod - 4 else 50 end, format_type(atttypid, atttypmod)) end, ',') into cols, vals
      from pg_attribute a join pg_type y on y.oid = a.atttypid where attrelid = t.oid and attnum > 0 and not attisdropped and attgenerated = '';
    execute format('insert into %s (%s) overriding system value select %s from generate_series(1, 3) i', t.nom, cols, vals);
  end loop; end $remplir$;
update public.membres_prives set email = 'essai' || membre_id || '@test.invalid';
delete from auth.users; insert into auth.users (id, email) select user_id, 'essai' || id || '@test.invalid' from public.membres;
commit;`);

const code = (await import('node:fs')).readFileSync(path.join(ici, '..', 'js', 'app.js'), 'utf8');
const TABLES = [...code.match(/const TABLES_SAUVEGARDE = \[([^\]]*)\]/)[1].matchAll(/'([a-z_]+)'/g)].map(m => m[1]);
const exporter = async b => {
  const tables = {};
  for (const t of TABLES) tables[t] = JSON.parse(await un(b, `select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text), '[]') from public.${t} x;`));
  return { format: 'DFMM-LEAGUE-UV', version: 3, exporte_le: '2026-12-24T00:00:00Z', lignes: Object.fromEntries(TABLES.map(t => [t, tables[t].length])), tables };
};
const empreinte = (b, t) => un(b, `select md5(coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text), '[]')::text) from public.${t} x;`);

try {
  const s = lireSauvegarde(JSON.stringify(await exporter(source)));
  verifier(TABLES.every(t => s.tables[t].length === 3), TABLES.length + ' tables exportées, 3 lignes chacune');

  // Base neuve : tout revient, comptes de connexion compris
  const bilan = Object.fromEntries((await restaurer(s, neuve)).map(b => [b.cle, b.valeur]));
  verifier(bilan['Lignes rechargées'] === String(TABLES.length * 3), 'toutes les lignes rechargées');
  const ecarts = []; for (const t of TABLES) if (await empreinte(source, t) !== await empreinte(neuve, t)) ecarts.push(t);
  verifier(!ecarts.length, 'contenu identique dans chaque table' + (ecarts.length ? ' : ' + ecarts.join(', ') : ''));
  verifier(await un(neuve, "select count(*) from auth.users u join public.membres m on m.user_id = u.id where u.email = 'essai' || m.id || '@test.invalid' and u.encrypted_password = '' and u.confirmation_token = '' and u.aud = 'authenticated';") === '3', 'trois comptes de connexion recréés, sans mot de passe');
  verifier(await un(neuve, 'select count(*) from auth.identities;') === '3', 'trois identités recréées');
  verifier(await un(neuve, "select nextval(pg_get_serial_sequence('public.matchs', 'id'));") === '4', 'le prochain match aura le numéro suivant');
  verifier(await un(neuve, "select count(*) from pg_namespace where nspname = 'restauration';") === '0', 'aucune copie laissée derrière');

  // Base déjà remplie : refus, puis remplacement ; un compte présent n'est pas touché
  await neuve("update public.membres set nom_gamer = 'changé' where id = 1; update auth.users set encrypted_password = 'garde' where email = 'essai1@test.invalid';");
  verifier(await refuse(() => restaurer(s, neuve), /contient déjà 3 membres/) && await un(neuve, "select count(*) from public.membres where nom_gamer = 'changé';") === '1', 'base remplie : refusée sans --remplacer, rien changé');
  // Écart au milieu du chargement : tout revient en arrière
  const abime = structuredClone(s); abime.tables.matchs[2].id = abime.tables.matchs[1].id;
  verifier(await refuse(() => restaurer(abime, neuve, { remplacer: true }), /duplicate|unique/i) && await un(neuve, "select count(*) from public.membres where nom_gamer = 'changé';") === '1', 'sauvegarde abîmée : tout est annulé');
  await restaurer(s, neuve, { remplacer: true });
  verifier(await empreinte(source, 'membres') === await empreinte(neuve, 'membres') && await un(neuve, "select count(*) from auth.users where encrypted_password = 'garde';") === '1', 'remplacement réussi, comptes présents gardés');

  // Ancienne sauvegarde : colonne et table plus récentes que le fichier ; visiteur dont le compte n'existe plus
  const vieux = structuredClone(s); delete vieux.lignes; delete vieux.tables.briefing_plans; delete vieux.tables.briefing_plan_phases;
  vieux.tables.membres.forEach(m => { delete m.hors_concours; });
  vieux.tables.briefing_visiteurs[0].user_id = '00000000-0000-4000-8000-000000000099';
  await restaurer(lireSauvegarde(JSON.stringify(vieux)), neuve, { remplacer: true });
  verifier(await un(neuve, 'select count(*) from public.membres where not hors_concours;') === '3' && await un(neuve, 'select count(*) from public.briefing_visiteurs;') === '2', 'ancienne sauvegarde acceptée, visiteur sans compte retiré');
  console.log('Tout est bon.');
} catch (e) { console.error('ÉCHEC : ' + e.message); process.exitCode = 1; }
finally { await pg('drop database if exists dfmm_source;'); await pg('drop database if exists dfmm;'); }
