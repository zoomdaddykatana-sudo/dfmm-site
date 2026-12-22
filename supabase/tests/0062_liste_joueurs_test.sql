-- Test de la migration 0062 (liste des joueurs pour les membres).
-- Faux membres seulement (matricules fictifs 9962001 à 9962004). Tout est annulé à la fin.
begin;
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); w uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  m bigint; m2 bigint; m3 bigint; m4 bigint; l jsonb; e jsonb;
begin
  insert into auth.users(id) values(u),(v),(w),(x);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Faux 62 a','actif',9962001) returning id into m;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(v,'Faux 62 b','actif',9962002) returning id into m2;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(w,'Faux 62 c','retire',9962003) returning id into m3;
  insert into public.membres(user_id,nom_gamer,statut) values(x,'Faux 62 d','en_attente') returning id into m4;
  insert into public.comptes_jeu(membre_id,uid,pseudo,statut) values
    (m,'99620011','FauxA2','en_pause'),(m,'99620012','FauxA1','actif'),(m,'99620013','FauxAvieux','remplace'),
    (m2,'99620021','FauxB','actif'),(m3,'99620031','FauxC','actif');

  -- Par défaut : UID caché.
  assert not (select uid_public from public.membres where id=m);

  -- Un membre validé lit la liste : seulement les actifs validés, comptes remplacés écartés, actif en premier.
  perform set_config('request.jwt.claim.sub',v::text,true);
  l := public.liste_joueurs();
  e := (select y from jsonb_array_elements(l) y where (y->>'matricule')::int=9962001);
  assert e->>'nom'='FauxA1' and e->>'alias'='Faux 62 a', l::text;
  assert jsonb_array_length(e->'comptes')=2, e::text;
  assert e->'comptes'->0->>'pseudo'='FauxA1' and (e->'comptes'->0->>'actif')::boolean;
  assert e->'comptes'->0->'uid'='null'::jsonb, e::text;
  assert not (e->>'suspendu')::boolean;
  assert not exists(select from jsonb_array_elements(l) y where (y->>'matricule')::int=9962003);
  assert not exists(select from jsonb_array_elements(l) y where y->>'nom'='Faux 62 d');

  -- Le joueur a coche « Afficher mon UID » : ses UID apparaissent, pas ceux des autres.
  perform set_config('request.jwt.claim.sub',u::text,true);
  assert public.regler_uid_public(true);
  perform set_config('request.jwt.claim.sub',v::text,true);
  l := public.liste_joueurs();
  e := (select y from jsonb_array_elements(l) y where (y->>'matricule')::int=9962001);
  assert e->'comptes'->0->>'uid'='99620012' and e->'comptes'->1->>'uid'='99620011', e::text;
  assert (select y->'comptes'->0->'uid' from jsonb_array_elements(l) y where (y->>'matricule')::int=9962002)='null'::jsonb;
  -- Décoché : de nouveau caché.
  perform set_config('request.jwt.claim.sub',u::text,true);
  assert not public.regler_uid_public(false);
  assert not (select uid_public from public.membres where id=m);

  -- Données effacées : absent de la liste.
  update public.membres set donnees_effacees=true where id=m2;
  l := public.liste_joueurs();
  assert not exists(select from jsonb_array_elements(l) y where (y->>'matricule')::int=9962002);
  update public.membres set donnees_effacees=false where id=m2;

  -- Membre retiré, inscription en attente, visiteur sans compte : refusés.
  foreach u in array array[w,x,gen_random_uuid()] loop
    perform set_config('request.jwt.claim.sub',u::text,true);
    begin
      perform public.liste_joueurs();
      raise exception 'lecture acceptée';
    exception when others then if sqlerrm <> 'Liste réservée aux membres inscrits.' then raise; end if; end;
    begin
      perform public.regler_uid_public(true);
      raise exception 'réglage accepté';
    exception when others then if sqlerrm <> 'Réglage réservé aux membres inscrits.' then raise; end if; end;
  end loop;
  assert not (select uid_public from public.membres where id=m3);

  assert has_function_privilege('authenticated','public.liste_joueurs()','execute');
  assert not has_function_privilege('anon','public.liste_joueurs()','execute');
  assert not has_function_privilege('anon','public.regler_uid_public(boolean)','execute');
end $$;
select 'OK' as liste_joueurs;
rollback;
