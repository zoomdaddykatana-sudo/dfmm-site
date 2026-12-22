-- Test de la migration 0098 (pseudo affiché partout, alias gardé à part). Faux membres seulement ; tout est annulé à la fin.
begin;
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); m bigint; m2 bigint; c1 bigint; c2 bigint; g bigint; j jsonb;
begin
  insert into auth.users(id) values(u),(v);
  -- Inscription : le nom saisi devient l'alias, le nom affiché est le pseudo du jeu.
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Alias 98 a','actif',9998001) returning id into m;
  assert (select alias = 'Alias 98 a' and nom_gamer = 'Alias 98 a' from public.membres where id=m);
  insert into public.comptes_jeu(membre_id,uid,pseudo,statut) values(m,'99980011','Pseudo98A','en_pause') returning id into c1;
  assert (select alias = 'Alias 98 a' and nom_gamer = 'Pseudo98A' from public.membres where id=m), 'compte unique en pause';
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(v,'Alias 98 b','actif',9998002) returning id into m2;
  insert into public.comptes_jeu(membre_id,uid,pseudo,statut) values(m2,'99980021','Pseudo98B','actif');

  -- Compte actif prioritaire, puis changement de compte actif.
  update public.comptes_jeu set statut='actif' where id=c1;
  insert into public.comptes_jeu(membre_id,uid,pseudo,statut) values(m,'99980012','Second98A','en_pause') returning id into c2;
  assert (select nom_gamer from public.membres where id=m) = 'Pseudo98A';
  update public.comptes_jeu set statut='en_pause' where id=c1;
  update public.comptes_jeu set statut='actif' where id=c2;
  assert (select nom_gamer from public.membres where id=m) = 'Second98A';

  -- Messages : celui d'une discussion de clan garde un nom copié, qui suit le nouveau pseudo ; un nom vidé reste vide.
  insert into public.clans(id,nom,tag,statut) overriding system value values (99981,'Essai 98','E98','reconnu');
  insert into public.discussions_groupes(cle) values('c-99981-general') returning id into g;
  insert into public.discussions_messages(groupe_id,membre_id,texte) values(g,m,'Un'),(g,m2,'Deux');
  assert (select nom_publie from public.discussions_messages where groupe_id=g and membre_id=m) = 'Second98A';
  assert public.changer_pseudo(c2,'Nouveau98A');
  assert (select nom_gamer = 'Nouveau98A' and alias = 'Alias 98 a' from public.membres where id=m);
  assert (select nom_publie from public.discussions_messages where groupe_id=g and membre_id=m) = 'Nouveau98A';
  assert (select nom_publie from public.discussions_messages where groupe_id=g and membre_id=m2) = 'Pseudo98B';
  update public.membres set donnees_effacees=true where id=m2;
  update public.comptes_jeu set pseudo='Autre98B' where membre_id=m2;
  assert (select nom_publie is null from public.discussions_messages where groupe_id=g and membre_id=m2), 'compte effacé';
  update public.membres set donnees_effacees=false where id=m2;

  -- Liste des joueurs et recherche de fondateurs : pseudo en nom, alias à part et trouvable.
  perform set_config('request.jwt.claim.sub',v::text,true);
  j := (select y from jsonb_array_elements(public.liste_joueurs()) y where (y->>'matricule')::int=9998001);
  assert j->>'nom'='Nouveau98A' and j->>'alias'='Alias 98 a', j::text;
  assert public.chercher_creation_clan('alias 98 a')->0->>'nom'='Nouveau98A';
  assert public.chercher_creation_clan('nouveau98')->0->>'alias'='Alias 98 a';

  assert not has_function_privilege('authenticated','public.nom_suivre_pseudo()','execute');
  raise exception 'FIN DU TEST : 0098. Tout est bon';
end $$;
rollback;
