-- =====================================================================
-- DFMM Community · Test de la migration 0092 (deux dons séparés). À exécuter APRÈS la migration.
-- Fausse saison, fausses références (99…), faux numéro. Tout est annulé à la fin (« FIN DU TEST », voulu).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;

update public.saisons set active = false where active;
insert into public.saisons (nom, debut, fin, active) values ('Test 0092', current_date - 5, current_date + 30, true);
update public.parametres set valeur = 'true' where cle = 'cagnotte_ouverte';
update public.parametres set valeur = '"000000"' where cle = 'cagnotte_numero_mvola';
update public.parametres set valeur = '50' where cle in ('cagnotte_max_heure', 'cagnotte_max_heure_ip');
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000009201', 'adm-0092@test.invalid');
insert into public.admins (user_id) values ('00000000-0000-4000-8000-000000009201');

create function pg_temp.essai(p jsonb) returns text language plpgsql as $$
begin return public.declarer_don(p)::text; exception when others then return 'REFUS ' || sqlerrm; end $$;

do $$
declare l jsonb; c jsonb; x text; pub jsonb; s bigint := (select id from public.saisons where active); n int; h text;
begin
  h := to_char(now() at time zone 'Indian/Antananarivo' - interval '1 hour', 'YYYY-MM-DD"T"HH24:MI');
  perform set_config('role', 'anon', true);
  l := public.declarer_don('{"montant":"40000","reference":"99091001","nom":"Ligue Test"}');
  c := public.declarer_don('{"montant":"70000","reference":"99091002","nom":"Soutien Test","pour":"communaute"}');
  x := pg_temp.essai('{"montant":"600","reference":"99091003","nom":"X","pour":"autre"}');
  perform set_config('role', 'postgres', true);
  insert into resultats (test, ok, detail) values
    ('Sans choix (ancienne page) : LEAGUE UV, compté pour les lots', l->>'pour' = 'ligue' and not (l->>'hors_lots')::boolean, l::text),
    ('Communauté : toujours hors lots', c->>'pour' = 'communaute' and (c->>'hors_lots')::boolean, c::text),
    ('Choix inconnu refusé', x like 'REFUS Choisissez le don%', x);

  perform set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000009201","role":"authenticated"}', true);
  perform set_config('role', 'authenticated', true);
  perform public.confirmer_don((select id from public.contributions where reference = '99091001'), 40000, h);
  perform public.confirmer_don((select id from public.contributions where reference = '99091002'), 71234, h);
  perform public.ajouter_don(jsonb_build_object('montant', '81234', 'reference', '99091004', 'paiement', h, 'pour', 'communaute'));
  n := public.synchroniser_lots_cagnotte(s);
  perform set_config('role', 'anon', true);
  pub := public.cagnotte_publique();
  perform set_config('role', 'postgres', true);
  insert into resultats (test, ok, detail) values
    ('Lots : seul l''argent de la LEAGUE UV compte (1 lot)', n = 1, n::text),
    ('Public : total LEAGUE UV sans la communauté, rien en « hors lots »', (pub->>'total')::int = 40000 and (pub->>'hors_lots')::int = 0 and jsonb_array_length(pub->'contributeurs') = 1, pub::text),
    ('Public : soutiens avec nom ou Anonyme', exists (select 1 from jsonb_array_elements(pub->'soutiens') e where e->>'nom' = 'Soutien Test') and exists (select 1 from jsonb_array_elements(pub->'soutiens') e where e->'nom' = 'null'::jsonb), (pub->'soutiens')::text),
    ('Public : aucun montant de la communauté, ni référence', pub::text !~ '(71234|81234|152468|99091)' and not exists (select 1 from jsonb_array_elements(pub->'soutiens') e where e ? 'montant'), 'contrôle');

  begin
    update public.contributions set hors_lots = false where reference = '99091002';
    insert into resultats (test, ok, detail) values ('Contrainte : jamais compté pour les lots', false, 'accepté');
  exception when check_violation then insert into resultats (test, ok, detail) values ('Contrainte : jamais compté pour les lots', true, 'refusé');
  end;

  -- Saison terminée depuis longtemps (clôture passée), puis aucune saison active
  update public.saisons set debut = current_date - 90, fin = current_date - 30 where id = s;
  perform set_config('role', 'anon', true);
  c := public.declarer_don('{"montant":"500","reference":"99091005","anonyme":"true","pour":"communaute"}');
  perform set_config('role', 'postgres', true);
  insert into resultats (test, ok, detail) values ('Communauté après la clôture : acceptée', c->>'pour' = 'communaute', c::text);
  update public.saisons set active = false where id = s;
  perform set_config('role', 'anon', true);
  x := pg_temp.essai('{"montant":"500","reference":"99091006","anonyme":"true","pour":"communaute"}');
  insert into resultats (test, ok, detail) values ('Entre deux saisons : communauté acceptée', x like '%communaute%', x);
  x := pg_temp.essai('{"montant":"500","reference":"99091007","anonyme":"true"}');
  insert into resultats (test, ok, detail) values ('Entre deux saisons : LEAGUE UV refusée', x like 'REFUS Aucune saison%', x);
  pub := public.cagnotte_publique();
  insert into resultats (test, ok, detail) values ('Entre deux saisons : soutiens toujours lisibles', pub->'saison' = 'null'::jsonb and jsonb_array_length(pub->'soutiens') >= 2, pub::text);
  perform set_config('role', 'postgres', true);
end $$;

do $$ declare t text; begin
  select string_agg(case when ok then 'OK    ' else 'ÉCHEC ' end || test || case when ok then '' else ' → ' || coalesce(detail, 'null') end, E'\n' order by n) into t from resultats;
  raise exception E'FIN DU TEST 0092 : % sur %. %\n%', (select count(*) from resultats where ok), (select count(*) from resultats),
    case when (select bool_and(coalesce(ok, false)) from resultats) then 'Tout est bon.' else 'ÉCHEC.' end, t;
end $$;
rollback;
