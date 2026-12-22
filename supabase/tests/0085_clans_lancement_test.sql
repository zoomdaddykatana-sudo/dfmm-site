begin;
do $$ begin
  assert (select valeur from public.parametres where cle='clans_actifs') = 'true'::jsonb, 'Les clans doivent être ouverts';
end $$;
insert into auth.users(id,email)
  select md5('lancement-'||i)::uuid,'lancement-'||i||'@test.invalid' from generate_series(1,3) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
  select md5('lancement-'||i)::uuid,99850+i,'Essai J '||i,'actif' from generate_series(1,3) i;
insert into public.clans(id,nom) overriding system value values (99851,'Essai J'),(99852,'Essai J bis');
insert into public.clan_joueurs(clan_id,membre_id,etat)
  select case when matricule=99853 then 99852 else 99851 end,id,
    case when matricule=99852 then 'membre' else 'chef' end
    from public.membres where matricule between 99851 and 99853;
do $$
declare
  j bigint := (select id from public.membres where matricule=99852);
  autre bigint := (select id from public.membres where matricule=99851);
  periode_j bigint;
begin
  assert not has_function_privilege('authenticated','public.clan_effacement()','execute');
  assert not has_function_privilege('anon','public.clan_grade_notifier()','execute');
  perform set_config('request.jwt.claim.sub',md5('lancement-1')::uuid::text,true);
  perform public.direction_clan(99851,'capitaine',j);
  perform public.direction_clan(99851,'capitaine',j);
  assert (select count(*)=1 from public.notifications where membre_id=j and texte like '%capitaine%');
  assert not exists(select from public.notifications where membre_id=autre and texte like '%capitaine%');

  insert into public.clan_parcours(clan_id,joueur,depuis,fin,roles,sortie)
    select 99852,id,now()-interval '5 days',now()-interval '3 days',array['affilie'],'depart'
      from public.membres where id in (autre,j);
  insert into public.clan_motifs(periode,auteur,motif,commentaire)
    select id,joueur,'Raison personnelle','Commentaire fictif' from public.clan_parcours
      where joueur in (autre,j) and fin is not null;
  select id into periode_j from public.clan_parcours where joueur=j and fin is null;
  update public.membres set donnees_effacees=true where id=j;
  assert not exists(select from public.clan_joueurs where membre_id=j);
  assert exists(select from public.clan_parcours p join public.clan_anciens a
    on a.joueur=p.joueur and a.clan_id=p.clan_id and a.fin=p.fin where p.id=periode_j and a.role='capitaine');
  assert exists(select from public.clan_motifs where auteur=j and motif='Raison personnelle' and commentaire is null);
  assert exists(select from public.clan_motifs where auteur=autre and commentaire='Commentaire fictif');
  assert exists(select from public.clans where id=99851 and statut='reconnu');
  update public.membres set donnees_effacees=true where matricule=99853;
  assert exists(select from public.clans where id=99852 and statut='archive');
end $$;
set local role anon;
do $$ begin
  assert public.nombre_clans_reconnus() = 1;
  assert not has_function_privilege('anon','public.annuaire_clans()','execute');
end $$;
reset role;
update public.parametres set valeur='false' where cle='clans_actifs';
do $$ begin
  assert public.nombre_clans_reconnus() is null;
end $$;
rollback;
do $$ begin
  assert not exists(select from public.membres where matricule between 99851 and 99853);
  assert not exists(select from public.clans where id in (99851,99852));
  raise notice 'FIN DU TEST 0085 · Tout est bon';
end $$;
