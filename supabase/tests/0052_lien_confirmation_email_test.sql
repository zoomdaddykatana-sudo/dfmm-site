-- =====================================================================
-- DFMM · Test de la migration 0052 (bouton « Confirmer mon adresse » dans l'e-mail)
-- À exécuter APRÈS la migration 0052. Faux comptes seulement (@test.invalid), faux matricules 99521 et 99522.
-- Aucun e-mail n'est envoyé. Tout est annulé à la fin (message rouge voulu « FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table liens (nom text primary key, lien text, code text);
grant all on liens to anon, authenticated, service_role;
create function pg_temp.lien(p text) returns text language sql as $$ select lien from liens where nom = p $$;
create function pg_temp.code(p text) returns text language sql as $$ select code from liens where nom = p $$;
create function pg_temp.comme(p_sub text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || p_sub || '"}', true), set_config('request.jwt.claim.sub', p_sub, true)
$$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000005211', 'faux.52a@test.invalid'),
                                          ('00000000-0000-4000-8000-000000005221', 'faux.52b@test.invalid');
insert into public.membres (user_id, matricule, nom_gamer, statut) values
  ('00000000-0000-4000-8000-000000005211', 99521, 'Faux 52A', 'en_attente'),
  ('00000000-0000-4000-8000-000000005221', 99522, 'Faux 52B', 'en_attente');
insert into public.membres_prives (membre_id, email)
  select id, case matricule when 99521 then 'faux.52a@test.invalid' else 'faux.52b@test.invalid' end from public.membres where matricule in (99521, 99522);
update public.parametres set valeur = 'true'::jsonb where cle = 'code_email_actif';

-- ---------- 1. Préparation : code et lien ----------
set local role service_role;
do $$
declare r jsonb;
begin
  r := public.preparer_code_email('00000000-0000-4000-8000-000000005211');
  insert into liens values ('A1', r ->> 'lien', r ->> 'code');
  insert into resultats (test, ok, detail) values ('Préparation : code à 6 chiffres et lien de 64 caractères',
    r ->> 'resultat' = 'ok' and r ->> 'code' ~ '^\d{6}$' and r ->> 'lien' ~ '^[0-9a-f]{64}$', r ->> 'resultat');
  insert into resultats (test, ok, detail)
    select 'Préparation : seule l''empreinte du lien est gardée', c.empreinte_lien <> r ->> 'lien' and length(c.empreinte_lien) = 64, 'empreinte'
      from prive.codes_email c join public.membres m on m.id = c.membre_id where m.matricule = 99521;
  r := public.preparer_code_email('00000000-0000-4000-8000-000000005221');
  insert into liens values ('B1', r ->> 'lien', r ->> 'code');
  insert into resultats (test, ok, detail) values ('Préparation : deux joueurs, deux liens différents', pg_temp.lien('A1') <> pg_temp.lien('B1'), 'liens');
  r := public.preparer_code_email('00000000-0000-4000-8000-000000005211');
  insert into liens values ('A2', r ->> 'lien', r ->> 'code');
end $$;
reset role;

-- ---------- 2. Visiteur (non connecté) : lien faux, ancien, expiré, bon ----------
set local role anon;
insert into resultats (test, ok, detail) values ('Visiteur : texte quelconque refusé', public.confirmer_email_lien('abc') = 'inconnu', 'abc');
insert into resultats (test, ok, detail) values ('Visiteur : lien inventé refusé', public.confirmer_email_lien(repeat('a', 64)) = 'inconnu', 'faux');
insert into resultats (test, ok, detail) values ('Visiteur : ancien lien (remplacé par un renvoi) refusé', public.confirmer_email_lien(pg_temp.lien('A1')) = 'inconnu', 'A1');
reset role;
update prive.codes_email set expire_le = clock_timestamp() - interval '1 minute'
 where membre_id = (select id from public.membres where matricule = 99522);
set local role anon;
insert into resultats (test, ok, detail) values ('Visiteur : lien expiré refusé', public.confirmer_email_lien(pg_temp.lien('B1')) = 'expire', 'B1');
insert into resultats (test, ok, detail) values ('Visiteur : bon lien accepté (majuscules et espaces tolérés)', public.confirmer_email_lien(' ' || upper(pg_temp.lien('A2')) || ' ') = 'ok', 'A2');
insert into resultats (test, ok, detail) values ('Visiteur : le même lien ne marche qu''une fois', public.confirmer_email_lien(pg_temp.lien('A2')) = 'inconnu', 'A2');
reset role;
insert into resultats (test, ok, detail)
  select 'Lien : adresse confirmée et code supprimé',
    (select email_confirme_le is not null from public.membres_prives where email = 'faux.52a@test.invalid')
    and not exists (select 1 from prive.codes_email c join public.membres m on m.id = c.membre_id where m.matricule = 99521), 'A';
insert into resultats (test, ok, detail)
  select 'Lien expiré : l''autre joueur reste non confirmé', email_confirme_le is null, coalesce(email_confirme_le::text, 'vide')
    from public.membres_prives where email = 'faux.52b@test.invalid';

-- ---------- 3. Le code à 6 chiffres reste possible ----------
update prive.codes_email set expire_le = clock_timestamp() + interval '1 hour'
 where membre_id = (select id from public.membres where matricule = 99522);
select pg_temp.comme('00000000-0000-4000-8000-000000005221');
set local role authenticated;
insert into resultats (test, ok, detail) values ('Code en secours : toujours accepté dans « Mon compte »', public.confirmer_code_email(pg_temp.code('B1')) = 'ok', 'B1');
reset role;
set local role anon;
insert into resultats (test, ok, detail) values ('Après le code : le lien ne marche plus', public.confirmer_email_lien(pg_temp.lien('B1')) = 'inconnu', 'B1');
do $$
begin
  begin perform 1 from prive.codes_email;
    insert into resultats (test, ok, detail) values ('Visiteur : ne lit pas les codes', false, 'lu');
  exception when others then insert into resultats (test, ok, detail) values ('Visiteur : ne lit pas les codes', true, sqlerrm); end;
end $$;
reset role;

-- ---------- Résultat (tout est annulé) ----------
do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;
