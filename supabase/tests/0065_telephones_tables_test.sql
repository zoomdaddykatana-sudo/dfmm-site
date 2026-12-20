-- Test de la migration 0065 (tables de l'outil « Mon téléphone »).
-- Faux comptes seulement (adresses @test.invalid). Tout est annulé à la fin.
begin;
insert into auth.users(id,email) values
  ('00000000-0000-4000-8000-000000006501','tel1@test.invalid'),
  ('00000000-0000-4000-8000-000000006502','tel2@test.invalid');
insert into public.admins(user_id) values ('00000000-0000-4000-8000-000000006501');

-- 1 à 6 : données de la base V1 et des exigences officielles.
do $$
begin
  assert (select count(*) from public.tel_puces) = 309, '1 : 309 puces';
  assert (select count(*) from public.tel_reglages) = 12, '2 : 12 réglages conseillés';
  assert (select count(*) from public.tel_sources) = 47, '3 : 47 sources';
  assert (select count(*) from public.tel_exigences where statut = 'retenu') = 11, '4 : 11 exigences retenues';
  assert not exists (select from public.tel_puces t, unnest(t.sources) s where s not in (select id from public.tel_sources)), '5 : toute source citée existe';
  assert (select valeur from public.tel_exigences where type = 'soc_reference' and niveau = 'minimum' and statut = 'retenu') = 'QC-SD450'
     and exists (select from public.tel_puces where id = 'QC-SD450' and note_soc = 15)
     and exists (select from public.tel_puces where id = 'QC-SD865'), '6 : puces de référence présentes';
end $$;

-- 7 à 9 : un visiteur lit tout, n'écrit rien.
set local role anon;
do $$
begin
  assert (select count(*) from public.tel_puces) = 309, '7 : lecture publique des puces';
  begin
    update public.tel_puces set note_soc = 99 where id = 'QC-SD450';
    raise exception 'écriture d''un visiteur acceptée';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.tel_exigences(version_jeu,type,niveau,valeur) values ('x','abi','technique','x');
    raise exception 'ajout d''un visiteur accepté';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- 10 à 12 : un membre connecté (non administrateur) lit, ses écritures ne touchent rien.
set local role authenticated;
do $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000006502',true);
  assert (select count(*) from public.tel_reglages) = 12, '10 : lecture par un membre';
  update public.tel_puces set note_soc = 99 where id = 'QC-SD450';
  get diagnostics n = row_count;
  assert n = 0, '11 : modification d''un membre sans effet';
  begin
    insert into public.tel_reglages(id,categorie,profil,qualite,frequence) values ('X1','Jouable','economie','a','b');
    raise exception 'ajout d''un membre accepté';
  exception when insufficient_privilege then null; end;
  assert (select note_soc from public.tel_puces where id = 'QC-SD450') = 15, '12 : note inchangée';
end $$;

-- 13 à 19 : Katana modifie, ajoute, supprime ; la base range les codes et refuse l'incohérent.
do $$
declare i bigint; v timestamptz;
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000006501',true);
  select maj_le into v from public.tel_puces where id = 'MT-G85';
  update public.tel_puces set codes = codes || array[' mt6768 ', 'MT6769Z'], remarques = 'essai' where id = 'MT-G85';
  assert (select codes from public.tel_puces where id = 'MT-G85') = array['MT6768','MT6769V/CZ','MT6769Z'], '13 : codes en majuscules, sans doublon';
  assert (select maj_le from public.tel_puces where id = 'MT-G85') > v, '14 : date de mise à jour tenue par la base';
  -- Un code peut désigner plusieurs puces (ambiguïté gardée) : MT6768 = Helio P65 et Helio G85.
  assert (select count(*) from public.tel_puces where 'MT6768' = any(codes)) = 2, '15 : code partagé';
  update public.tel_puces set note_soc = 31, nature_note = 'correction', sources = array['S02'] where id = 'MT-G85';
  begin
    update public.tel_puces set note_soc = 101 where id = 'MT-G85';
    raise exception 'note au-delà de 100 acceptée';
  exception when check_violation then null; end;
  -- Deux valeurs retenues pour le même élément : refusé ; l'ancienne passe en « historique » d'abord.
  begin
    insert into public.tel_exigences(version_jeu,type,niveau,valeur,unite,statut) values ('Essai 65','ram_physical','minimum','4','GB','retenu');
    raise exception 'deux exigences retenues acceptées';
  exception when unique_violation then null; end;
  update public.tel_exigences set statut = 'historique' where type = 'ram_physical' and niveau = 'minimum' and statut = 'retenu';
  insert into public.tel_exigences(version_jeu,type,niveau,valeur,unite,statut) values ('Essai 65','ram_physical','minimum','4','GB','retenu') returning id into i;
  assert (select valeur from public.tel_exigences where type = 'ram_physical' and niveau = 'minimum' and statut = 'retenu') = '4', '17 : nouvelle valeur retenue';
  delete from public.tel_exigences where id = i;
  assert not exists (select from public.tel_exigences where id = i), '18 : suppression par Katana';
  begin
    update public.tel_reglages set categorie = 'Inconnue' where id = 'P01';
    raise exception 'catégorie inconnue acceptée';
  exception when check_violation then null; end;
  update public.tel_reglages set verifie = true where id = 'P01';
  assert (select verifie from public.tel_reglages where id = 'P01'), '19 : réglage confirmé';
end $$;
reset role;

-- 20 : droits du serveur (sauvegarde).
do $$
begin
  assert has_table_privilege('service_role','public.tel_puces','select')
     and has_table_privilege('service_role','public.tel_exigences','insert'), '20 : service_role';
end $$;
select 'OK : 20 essais' as telephones_tables;
rollback;
