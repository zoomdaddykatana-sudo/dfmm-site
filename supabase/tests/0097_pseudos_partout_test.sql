-- Test de la migration 0097 (un pseudo mis à jour l'est partout).
-- Faux membres seulement (matricules fictifs 9997001 et 9997002, faux UID 99970xx). Tout est annulé à la fin.
begin;
do $$
declare a bigint; b bigint; ca bigint; cb bigint; ja bigint; jb bigint; jn bigint; e bigint; s bigint; r jsonb; n int;
begin
  insert into public.membres(nom_gamer,statut,matricule) values('Faux 97 a','actif',9997001) returning id into a;
  insert into public.membres(nom_gamer,statut) values('Faux 97 b','en_attente') returning id into b;
  insert into public.comptes_jeu(membre_id,uid,pseudo,statut) values(a,'9997001','Faux97 A','actif') returning id into ca;
  insert into public.equipe_joueurs(uid,pseudo) values('9997001','Faux97 vieux') returning id into ja;
  assert (select pseudo from public.equipe_joueurs where id=ja)='Faux97 A', 'fiche créée : pseudo du compte non repris';

  -- Rotation quotidienne : la fiche de l'équipe suit.
  perform public.pseudos_auto_noter(ca,'trouve','Faux97 A2');
  assert (select pseudo from public.equipe_joueurs where id=ja)='Faux97 A2', 'rotation : fiche en retard';
  assert exists(select 1 from public.equipe_pseudos_historique where joueur_id=ja and ancien='Faux97 A' and nouveau='Faux97 A2'), 'historique de la fiche absent';

  -- Relecture de l'équipe : le compte suit, une seule notification, une seule ligne d'historique.
  select count(*) into n from public.notifications where membre_id=a;
  r := public.equipe_noter_pseudo(ja,'trouve','Faux97 A3');
  assert (r->>'change')::boolean, 'changement non rendu';
  assert (select pseudo from public.comptes_jeu where id=ca)='Faux97 A3', 'compte en retard';
  assert (select count(*) from public.notifications where membre_id=a)=n+1, 'notification';
  assert (select count(*) from public.equipe_pseudos_historique where joueur_id=ja and nouveau='Faux97 A3')=1, 'historique en double';
  assert (select count(*) from public.pseudos_historique where compte_id=ca and fin is null)=1, 'historique du compte';
  assert not (public.equipe_noter_pseudo(ja,'trouve','Faux97 A3')->>'change')::boolean, 'changement inventé';
  perform public.equipe_noter_pseudo(ja,'erreur',null);
  assert (select pseudo from public.comptes_jeu where id=ca)='Faux97 A3', 'erreur volsever : pseudo touché';

  -- Inscription pas encore approuvée : la fiche ne bouge pas ; elle suit à l'approbation.
  insert into public.equipe_joueurs(uid,pseudo) values('9997002','Faux97 B officiel') returning id into jb;
  insert into public.comptes_jeu(membre_id,uid,pseudo,statut) values(b,'9997002','Faux97 imposteur','actif') returning id into cb;
  assert (select pseudo from public.equipe_joueurs where id=jb)='Faux97 B officiel', 'inscription en attente : fiche modifiée';
  assert not public.pseudo_lu_volsever('9997002','Faux97 X'), 'compte en attente modifié';
  update public.membres set matricule=9997002, statut='actif' where id=b;
  assert (select pseudo from public.equipe_joueurs where id=jb)='Faux97 imposteur', 'approbation : fiche non suivie';

  -- Rencontre jouée : pseudo actuel affiché, pseudo de la capture gardé ; ligne sans fiche inchangée.
  insert into public.equipe_matchs(type,adversaire,format,debut,manches) values('scrim','Faux97','Best of 1',clock_timestamp()-interval '3 hours','[]') returning id into e;
  insert into public.equipe_resultats(match_id,manche,resultat) values(e,1,'victoire');
  insert into public.equipe_participations(match_id,manche,joueur_id,pseudo) values(e,1,ja,'Faux97 A'),(e,1,null,'Faux97 parti');
  r := public.equipe_rencontre_json(e,false)->'lignes';
  assert exists(select 1 from jsonb_array_elements(r) x where x->>'pseudo'='Faux97 A3'), 'rencontre : ancien pseudo';
  assert exists(select 1 from jsonb_array_elements(r) x where x->>'pseudo'='Faux97 parti'), 'rencontre : ligne sans fiche perdue';
  assert exists(select 1 from public.equipe_participations where match_id=e and pseudo='Faux97 A'), 'capture modifiée';

  -- Classements publiés : seulement les joueurs cités, compte actif en premier, contenu figé inchangé.
  insert into public.comptes_jeu(membre_id,uid,pseudo,statut) values(a,'9997011','Faux97 second','en_pause');
  insert into public.saisons(nom,debut,fin) values('Faux97 saison','2020-01-01','2020-02-01') returning id into s;
  insert into public.publications(saison_id,type,coupure,contenu) values(s,'provisoire','2020-01-15',
    '{"categories":[{"lignes":[{"mat":"DFMM-9997001","nom":"Faux 97 a","pseudos":["Faux97 A"]}]}]}');
  r := public.pseudos_publies();
  assert r->'DFMM-9997001'='["Faux97 A3","Faux97 second"]'::jsonb, 'classement : '||coalesce(r->>'DFMM-9997001','rien');
  assert not r ? 'DFMM-9997002', 'joueur non cité rendu public';

  assert has_function_privilege('anon','public.pseudos_publies()','execute'), 'lecture fermée aux visiteurs';
  assert not has_function_privilege('authenticated','public.pseudo_lu_volsever(text,text)','execute'), 'écriture ouverte aux membres';
  assert not has_function_privilege('anon','public.equipe_suivre_pseudo(text)','execute'), 'écriture ouverte aux visiteurs';
  assert not has_function_privilege('authenticated','public.equipe_rencontre_json(bigint,boolean)','execute'), 'rencontre ouverte';
  raise exception 'FIN DU TEST : migration 0097. Tout est bon. Rien n''a été gardé (message rouge voulu).';
end $$;
rollback;
