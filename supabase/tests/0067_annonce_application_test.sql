-- =====================================================================
-- DFMM · Test de la migration 0067 (annonce de l'application Android sur le site)
-- À exécuter APRÈS la migration 0067. Tout est annulé à la fin (message rouge voulu « FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);
grant all on resultats to anon, authenticated, service_role;
grant all on sequence resultats_n_seq to anon, authenticated, service_role;

insert into resultats (test, ok, detail)
select 'Deux réglages ajoutés (section Site)', count(*) = 2, count(*)::text from public.parametres where cle in ('apk_annonce', 'apk_lien') and section = 'Site';
insert into resultats (test, ok, detail)
select 'Annonce éteinte par défaut', valeur = 'false'::jsonb, valeur::text from public.parametres where cle = 'apk_annonce';
insert into resultats (test, ok, detail)
select 'Lien fixe de la dernière version signée', (valeur #>> '{}') like 'https://github.com/%/releases/latest/download/DFMM-Community.apk', valeur::text from public.parametres where cle = 'apk_lien';

-- Lecture publique, comme les autres réglages.
set local role anon;
insert into resultats (test, ok, detail)
select 'Lisible par un visiteur', count(*) = 2, count(*)::text from public.parametres where cle in ('apk_annonce', 'apk_lien');
reset role;

-- Adresse : https seulement.
do $$ begin update public.parametres set valeur = '"http://exemple.invalid/a.apk"'::jsonb where cle = 'apk_lien';
  insert into resultats (test, ok, detail) values ('Adresse http refusée', false, 'acceptée');
exception when check_violation then insert into resultats (test, ok, detail) values ('Adresse http refusée', true, sqlerrm); end $$;
do $$ begin update public.parametres set valeur = '"javascript:alert(1)"'::jsonb where cle = 'apk_lien';
  insert into resultats (test, ok, detail) values ('Adresse javascript: refusée', false, 'acceptée');
exception when check_violation then insert into resultats (test, ok, detail) values ('Adresse javascript: refusée', true, sqlerrm); end $$;
update public.parametres set valeur = '"https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/download/apk-essai/DFMM-Community-essai.apk"'::jsonb where cle = 'apk_lien';
insert into resultats (test, ok, detail)
select 'Adresse https acceptée (APK d''essai)', (valeur #>> '{}') like '%apk-essai%', valeur::text from public.parametres where cle = 'apk_lien';
update public.parametres set valeur = 'true'::jsonb where cle = 'apk_annonce';
insert into resultats (test, ok, detail)
select 'Annonce allumée', valeur = 'true'::jsonb, valeur::text from public.parametres where cle = 'apk_annonce';
-- Les autres réglages texte ne sont pas concernés par la contrainte.
update public.parametres set valeur = '"texte libre"'::jsonb where cle = 'cartes_indisponibles_motif';
insert into resultats (test, ok, detail) select 'Autres réglages texte libres', true, 'ok';

do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;
