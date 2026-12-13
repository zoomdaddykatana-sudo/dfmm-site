-- =====================================================================
-- DFMM · Test de la migration 0044 (code de confirmation par e-mail à l'inscription)
-- À exécuter APRÈS la migration 0044. Faux comptes seulement (@test.invalid), faux matricules 99441 et 99442 posés à la main.
-- Aucun e-mail n'est envoyé (l'envoi est fait par les fonctions Supabase, pas par la base).
-- Tout est annulé à la fin : le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;
create temp table codes (nom text primary key, code text);
grant all on codes to anon, authenticated, service_role;
create function pg_temp.comme(p_sub text) returns void language sql as $$
  select set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || p_sub || '"}', true), set_config('request.jwt.claim.sub', p_sub, true)
$$;
create function pg_temp.code(p text) returns text language sql as $$ select code from codes where nom = p $$;
grant execute on all functions in schema pg_temp to anon, authenticated, service_role;

insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000004411', 'faux.44a@test.invalid'),
                                          ('00000000-0000-4000-8000-000000004421', 'faux.44b@test.invalid');
insert into public.membres (user_id, matricule, nom_gamer, statut) values
  ('00000000-0000-4000-8000-000000004411', 99441, 'Faux 44A', 'en_attente'),
  ('00000000-0000-4000-8000-000000004421', 99442, 'Faux 44B', 'actif');
insert into public.membres_prives (membre_id, email)
  select id, case matricule when 99441 then 'faux.44a@test.invalid' else 'faux.44b@test.invalid' end from public.membres where matricule in (99441, 99442);

-- ---------- 1. Réglages ----------
insert into resultats (test, ok, detail)
  select 'Réglages : 4 réglages, envoi éteint au départ',
    count(*) = 4 and bool_or(cle = 'code_email_actif' and valeur = 'false'::jsonb), count(*)::text
    from public.parametres where cle like 'code\_email\_%';

-- ---------- 2. Envoi éteint : aucun code ----------
set local role service_role;
insert into resultats (test, ok, detail)
  select 'Envoi éteint : aucun code préparé', r ->> 'resultat' = 'inactif', r::text
    from (select public.preparer_code_email('00000000-0000-4000-8000-000000004411') r) x;
reset role;
update public.parametres set valeur = 'true'::jsonb where cle = 'code_email_actif';

-- ---------- 3. Préparation par les fonctions (service_role) ----------
set local role service_role;
do $$
declare r jsonb;
begin
  r := public.preparer_code_email('00000000-0000-4000-8000-000000004411');
  insert into codes values ('A1', r ->> 'code');
  insert into resultats (test, ok, detail) values ('Préparation : code à 6 chiffres, adresse et nom renvoyés',
    r ->> 'resultat' = 'ok' and r ->> 'code' ~ '^\d{6}$' and r ->> 'email' = 'faux.44a@test.invalid' and r ->> 'nom_gamer' = 'Faux 44A',
    r ->> 'resultat');
  insert into resultats (test, ok, detail)
    select 'Préparation : seule l''empreinte est gardée, pas le code', c.empreinte <> r ->> 'code' and length(c.empreinte) = 64, 'empreinte'
      from prive.codes_email c join public.membres m on m.id = c.membre_id where m.matricule = 99441;
  r := public.preparer_code_email('00000000-0000-4000-8000-000000004421');
  insert into resultats (test, ok, detail) values ('Préparation : membre déjà actif refusé', r ->> 'resultat' = 'statut', r::text);
  r := public.preparer_code_email('00000000-0000-4000-8000-000000009999');
  insert into resultats (test, ok, detail) values ('Préparation : compte sans dossier refusé', r ->> 'resultat' = 'sans_dossier', r::text);
end $$;
reset role;

-- ---------- 4. Le joueur : pas d'accès aux codes ni à la préparation ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004411');
set local role authenticated;
do $$
declare e jsonb; n int;
begin
  begin perform 1 from prive.codes_email;
    insert into resultats (test, ok, detail) values ('Joueur : ne lit pas les codes', false, 'lu');
  exception when others then insert into resultats (test, ok, detail) values ('Joueur : ne lit pas les codes', true, sqlerrm); end;
  begin perform public.preparer_code_email('00000000-0000-4000-8000-000000004411');
    insert into resultats (test, ok, detail) values ('Joueur : ne prépare pas de code lui-même', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Joueur : ne prépare pas de code lui-même', true, sqlerrm); end;
  update public.membres_prives set email_confirme_le = clock_timestamp() where email = 'faux.44a@test.invalid';
  get diagnostics n = row_count;
  insert into resultats (test, ok, detail) values ('Joueur : ne se confirme pas lui-même', n = 0, n || ' ligne(s)');
  e := public.etat_code_email();
  insert into resultats (test, ok, detail) values ('État : envoi allumé, code envoyé, 5 essais, 2 envois restants',
    (e ->> 'actif')::boolean and (e ->> 'code_envoye')::boolean and e ->> 'confirme_le' is null
    and (e ->> 'essais_restants')::int = 5 and (e ->> 'envois_restants')::int = 2, e::text);

  -- ---------- 5. Mauvais code, code expiré ----------
  insert into resultats (test, ok, detail) values ('Confirmation : mauvais code refusé',
    public.confirmer_code_email(case when pg_temp.code('A1') = '000000' then '111111' else '000000' end) = 'faux', 'faux');
  insert into resultats (test, ok, detail) values ('Confirmation : texte qui n''est pas un code refusé', public.confirmer_code_email('abc') = 'faux', 'abc');
  e := public.etat_code_email();
  insert into resultats (test, ok, detail) values ('Confirmation : chaque erreur compte (3 essais restants)', (e ->> 'essais_restants')::int = 3, e ->> 'essais_restants');
end $$;
reset role;
update prive.codes_email set expire_le = clock_timestamp() - interval '1 minute'
 where membre_id = (select id from public.membres where matricule = 99441);
select pg_temp.comme('00000000-0000-4000-8000-000000004411');
set local role authenticated;
insert into resultats (test, ok, detail) values ('Confirmation : code expiré refusé, même juste', public.confirmer_code_email(pg_temp.code('A1')) = 'expire', 'expire');
reset role;
update prive.codes_email set expire_le = clock_timestamp() + interval '1 hour', essais = 5
 where membre_id = (select id from public.membres where matricule = 99441);
select pg_temp.comme('00000000-0000-4000-8000-000000004411');
set local role authenticated;
insert into resultats (test, ok, detail) values ('Confirmation : trop d''essais = bloqué, même juste', public.confirmer_code_email(pg_temp.code('A1')) = 'trop_essais', 'trop');
reset role;

-- ---------- 6. Nouveaux envois : essais remis à zéro, limite de 3 en 24 h ----------
set local role service_role;
do $$
declare r jsonb;
begin
  r := public.preparer_code_email('00000000-0000-4000-8000-000000004411');
  insert into codes values ('A2', r ->> 'code');
  insert into resultats (test, ok, detail)
    select 'Renvoi : nouveau code, essais remis à zéro', r ->> 'resultat' = 'ok' and c.essais = 0, c.essais::text
      from prive.codes_email c join public.membres m on m.id = c.membre_id where m.matricule = 99441;
  r := public.preparer_code_email('00000000-0000-4000-8000-000000004411');
  insert into codes values ('A3', r ->> 'code');
  r := public.preparer_code_email('00000000-0000-4000-8000-000000004411');
  insert into resultats (test, ok, detail) values ('Renvoi : 4e envoi en 24 h refusé', r ->> 'resultat' = 'limite' and r ? 'prochain', r::text);
end $$;
reset role;

-- ---------- 7. Bon code ----------
select pg_temp.comme('00000000-0000-4000-8000-000000004411');
set local role authenticated;
do $$
declare e jsonb;
begin
  if pg_temp.code('A2') <> pg_temp.code('A3') then
    insert into resultats (test, ok, detail) values ('Confirmation : un ancien code ne marche plus', public.confirmer_code_email(pg_temp.code('A2')) = 'faux', 'A2');
  end if;
  insert into resultats (test, ok, detail) values ('Confirmation : bon code accepté (espaces enlevés)',
    public.confirmer_code_email(substr(pg_temp.code('A3'), 1, 3) || ' ' || substr(pg_temp.code('A3'), 4)) = 'ok', 'ok');
  insert into resultats (test, ok, detail) values ('Confirmation : une 2e fois = déjà confirmé', public.confirmer_code_email(pg_temp.code('A3')) = 'deja', 'deja');
  e := public.etat_code_email();
  insert into resultats (test, ok, detail) values ('État : date de confirmation visible par le joueur', e ->> 'confirme_le' is not null and not (e ->> 'code_envoye')::boolean, e::text);
  insert into resultats (test, ok, detail)
    select 'Joueur : voit sa date de confirmation dans son dossier', email_confirme_le is not null, coalesce(email_confirme_le::text, 'vide')
      from public.membres_prives where email = 'faux.44a@test.invalid';
end $$;
reset role;
insert into resultats (test, ok, detail)
  select 'Code supprimé après la confirmation', count(*) = 0, count(*)::text
    from prive.codes_email c join public.membres m on m.id = c.membre_id where m.matricule = 99441;
set local role service_role;
insert into resultats (test, ok, detail)
  select 'Préparation : adresse déjà confirmée = pas de nouveau code', r ->> 'resultat' = 'deja_confirme', r::text
    from (select public.preparer_code_email('00000000-0000-4000-8000-000000004411') r) x;
reset role;

-- ---------- 8. Adresse changée par Katana : confirmation remise à vide ----------
update public.membres_prives set email = 'faux.44a.autre@test.invalid' where email = 'faux.44a@test.invalid';
insert into resultats (test, ok, detail)
  select 'Adresse changée : confirmation remise à vide', email_confirme_le is null, coalesce(email_confirme_le::text, 'vide')
    from public.membres_prives where email = 'faux.44a.autre@test.invalid';

-- ---------- 9. Visiteur ----------
set local role anon;
do $$
begin
  begin perform public.confirmer_code_email('123456');
    insert into resultats (test, ok, detail) values ('Visiteur : pas de confirmation', false, 'accepté');
  exception when others then insert into resultats (test, ok, detail) values ('Visiteur : pas de confirmation', true, sqlerrm); end;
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
