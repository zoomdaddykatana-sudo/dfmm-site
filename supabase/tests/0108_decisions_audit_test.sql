-- Test de la migration 0108. Base locale exclusivement, faux membres, tout est annulé.
begin;
do $$
declare u uuid := gen_random_uuid(); a uuid := gen_random_uuid(); v uuid := gen_random_uuid(); m bigint; k bigint; m2 bigint;
        auj date := (clock_timestamp() at time zone 'Indian/Antananarivo')::date; g bigint; gg bigint; d bigint; x bigint; y bigint; dem bigint; ok boolean; n int; f date;
begin
  insert into auth.users(id) values(u),(a),(v);
  insert into public.membres(user_id,nom_gamer,alias,statut,matricule) values(u,'Zorvanek','Tilmokar','actif',9999101) returning id into m;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(a,'Quimbaro','actif',9999102) returning id into k;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(v,'Bravelune','actif',9999103) returning id into m2;
  insert into public.admins(user_id) values(a);

  -- 1. Calendrier.
  delete from public.jours_match where debut > clock_timestamp();
  delete from public.saisons where id > 0;
  update public.parametres set valeur = '4' where cle = 'calendrier_dates_affichees';
  perform public.calendrier_preparer();
  assert (select count(*) from public.jours_match where debut > clock_timestamp()) = 4, 'sans saison : 4 dates';
  f := auj + 8;
  insert into public.saisons(nom,debut,fin,statut,active) values('Essai A', auj - 30, f, 'en_cours', true);
  perform public.calendrier_preparer();
  assert (select count(*) between 1 and 3 and max(jour) <= f from public.jours_match where debut > clock_timestamp()), 'rien après la fin';
  -- Saison suivante connue : ses dates reviennent, jamais celles de la pause.
  insert into public.saisons(nom,debut,fin,statut) values('Essai B', auj + 40, auj + 90, 'preparation');
  perform public.calendrier_preparer();
  assert (select count(*) = 4 from public.jours_match where debut > clock_timestamp()), 'dates de la saison suivante';
  assert not exists(select 1 from public.jours_match where jour > f and jour < auj + 40), 'pause sans date';
  -- Fin repoussée : les dates reviennent.
  delete from public.saisons where nom = 'Essai B';
  update public.saisons set fin = auj + 60 where nom = 'Essai A';
  perform public.calendrier_preparer();
  assert (select count(*) >= 4 and max(jour) <= auj + 60 from public.jours_match where debut > clock_timestamp()), 'fin repoussée';
  -- Date hors saison avec une salle : gardée.
  select id into x from public.jours_match where debut > clock_timestamp() order by jour limit 1;
  insert into public.salles(jour_id,code,mot_de_passe) values(x,'1234','abcd');
  update public.saisons set fin = auj - 1 where nom = 'Essai A';
  perform public.calendrier_preparer();
  assert (select array_agg(id) = array[x] from public.jours_match where debut > clock_timestamp()), 'saison finie : seule la date avec salle reste';

  -- 2. Litige entre clans.
  insert into public.clans(id,nom,tag,statut) overriding system value values(99701,'Essai LA','LA','reconnu'),(99702,'Essai LB','LB','reconnu');
  insert into public.clan_joueurs(clan_id,membre_id,etat,role) values(99701,m,'chef','chef'),(99702,m2,'chef','chef');
  update public.parametres set valeur='true' where cle='clans_actifs';
  insert into public.clan_defis(clan_a,clan_b,mode,taille,rencontre,carte,accord_a,accord_b,litige_le,appel_le)
    values(99701,99702,'Guerre',4,now()-interval '1 day','Carte',m,m2,now(),now()) returning id into d;
  select id into g from public.discussions_groupes where cle = 'd-'||d;
  if g is null then insert into public.discussions_groupes(cle,clan_defi_id) values('d-'||d,d) returning id into g; end if;
  insert into public.discussions_messages(groupe_id,membre_id,texte) values(g,m,'Preuve') returning id into x;
  perform set_config('request.jwt.claim.sub',u::text,true);
  assert (public.discussions_lire('d-'||d)->'messages'->0->>'supprimer')::boolean is false, 'pas de bouton';
  ok := false; begin perform public.discussions_supprimer(x); exception when others then ok := sqlerrm like '%litige%'; end;
  assert ok and exists(select 1 from public.discussions_messages where id=x), 'suppression refusée';
  perform set_config('request.jwt.claim.sub',a::text,true);
  assert (public.discussions_lire('d-'||d)->'messages'->0->>'supprimer')::boolean, 'administration : bouton';
  perform public.discussions_supprimer(x);
  -- Discussion ordinaire : inchangée.
  select id into gg from public.discussions_groupes where cle = 'general';
  if gg is null then insert into public.discussions_groupes(cle) values('general') returning id into gg; end if;
  insert into public.discussions_messages(groupe_id,membre_id,texte) values(gg,m,'Bonjour') returning id into y;
  perform set_config('request.jwt.claim.sub',u::text,true);
  assert exists(select 1 from jsonb_array_elements(public.discussions_lire('general')->'messages') z where (z->>'id')::bigint=y and (z->>'supprimer')::boolean);
  perform public.discussions_supprimer(y);
  assert not exists(select 1 from public.discussions_messages where id=y), 'message ordinaire supprimé';

  -- 4. Liste des images.
  ok := false; begin perform public.stockage_fichiers(); exception when others then ok := sqlerrm like 'Réservé%'; end;
  assert ok and not has_function_privilege('anon','public.stockage_fichiers()','execute'), 'membre refusé';
  perform set_config('request.jwt.claim.sub',a::text,true);
  assert jsonb_typeof(public.stockage_fichiers()) = 'array';

  -- 3. Effacement.
  insert into public.notifications(membre_id,texte) values(m,'Essai'),(m2,'Essai');
  insert into public.demandes(membre_id,type,details) values(m,'effacement','{}') returning id into dem;
  perform public.effacer_donnees_membre(dem);
  assert (select alias = 'Zorvanek' and nom_gamer = 'Zorvanek' and donnees_effacees from public.membres where id=m), 'alias effacé';
  assert not exists(select 1 from public.alias_anciens where membre_id=m), 'aucun ancien alias';
  assert not exists(select 1 from public.notifications where membre_id=m) and exists(select 1 from public.notifications where membre_id=m2), 'notifications';
  raise exception 'FIN DU TEST 0108 : Tout est bon, tout est annulé.';
end $$;
rollback;
