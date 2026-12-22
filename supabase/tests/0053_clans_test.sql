-- Comptes fictifs, tout est annulé à la fin.
begin;
-- Rejouer la situation antérieure au lancement dans cette transaction seulement.
update public.parametres set valeur='false' where cle='clans_actifs';
insert into auth.users(id,email) select ('00000000-0000-4000-8000-00000000530'||i)::uuid,'clan'||i||'@test.invalid' from generate_series(1,3) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select ('00000000-0000-4000-8000-00000000530'||i)::uuid,99530+i,'Test clan '||i,'actif' from generate_series(1,3) i;
insert into public.admins(user_id) values ('00000000-0000-4000-8000-000000005301');
select set_config('test.joueur',id::text,true) from public.membres where matricule=99533;
set local role authenticated;
do $$
declare c bigint; j bigint := current_setting('test.joueur')::bigint;
  admin_id text := '00000000-0000-4000-8000-000000005301';
  chef text := '00000000-0000-4000-8000-000000005302';
  joueur text := '00000000-0000-4000-8000-000000005303';
begin
  perform set_config('request.jwt.claim.sub',admin_id,true);
  perform public.gerer_clan('creer',p_nom=>'Faux clan 53',p_matricule=>99532);
  select id into strict c from public.clans where nom='Faux clan 53';
  perform set_config('request.jwt.claim.sub',joueur,true);
  assert not exists(select from public.clan_joueurs);
  begin perform public.gerer_clan('nommer',c,p_matricule=>99533); assert false; exception when raise_exception then null; end;
  begin perform public.gerer_clan('demander',-1); assert false; exception when raise_exception then null; end;
  perform public.gerer_clan('demander',c);
  assert public.mes_clans() @> '[{"etat":"demande","joueurs":null}]';
  begin perform public.gerer_clan('accepter',c,j); assert false; exception when raise_exception then null; end;
  perform set_config('request.jwt.claim.sub',chef,true);
  assert public.mes_clans() @> '[{"etat":"chef","joueurs":[{"etat":"demande"}]}]';
  perform public.gerer_clan('accepter',c,j);
  begin perform public.gerer_clan('bannir',c,j,E' \t'); assert false; exception when raise_exception then null; end;
  perform set_config('request.jwt.claim.sub',joueur,true);
  begin perform public.gerer_clan('quitter',c,p_motif=>'  '); assert false; exception when raise_exception then null; end;
  perform public.gerer_clan('quitter',c,p_motif=>'Départ test');
  perform public.gerer_clan('demander',c);
  perform set_config('request.jwt.claim.sub',chef,true);
  assert not exists(select from public.notifications where texte like '%Départ test');
  perform public.gerer_clan('accepter',c,j);
  perform public.gerer_clan('bannir',c,j,'Ban test');
  perform set_config('request.jwt.claim.sub',joueur,true);
  assert exists(select from public.notifications where texte like 'Fin de ton affiliation%');
  assert not exists(select from public.notifications where texte like '%Ban test');
  begin perform public.gerer_clan('demander',c); assert false; exception when raise_exception then null; end;
  perform set_config('request.jwt.claim.sub',chef,true);
  perform public.gerer_clan('debannir',c,j);
  perform set_config('request.jwt.claim.sub',joueur,true);
  perform public.gerer_clan('demander',c);
  perform public.gerer_clan('annuler',c);
end $$;
rollback;
