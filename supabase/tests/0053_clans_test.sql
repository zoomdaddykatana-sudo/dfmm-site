-- Comptes fictifs, tout est annulé à la fin.
begin;
-- Depuis 0088 : l'ancien écran n'existe plus, ses actions sont refusées ; le même parcours passe par les fonctions actuelles.
-- Interrupteur éteint d'abord, puis allumé, dans cette transaction seulement.
update public.parametres set valeur='false' where cle='clans_actifs';
insert into auth.users(id,email) select ('00000000-0000-4000-8000-00000000530'||i)::uuid,'clan'||i||'@test.invalid' from generate_series(1,3) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select ('00000000-0000-4000-8000-00000000530'||i)::uuid,99530+i,'Test clan '||i,'actif' from generate_series(1,3) i;
insert into public.admins(user_id) values ('00000000-0000-4000-8000-000000005301');
select set_config('test.joueur',id::text,true) from public.membres where matricule=99533;
create function pg_temp.dem(c bigint,j bigint default null) returns bigint language sql security definer as $$
  select id from public.clan_candidatures where clan_id=c and type='candidature' and statut='attente'
    and joueur=coalesce(j,(select id from public.membres where user_id=auth.uid())) $$;
create function pg_temp.periode(j bigint) returns bigint language sql security definer as $$
  select id from public.clan_parcours where joueur=j and fin is null $$;
create function pg_temp.lancer() returns void language sql security definer as $$
  update public.parametres set valeur='true' where cle='clans_actifs' $$;
set local role authenticated;
do $$
declare c bigint; j bigint := current_setting('test.joueur')::bigint; a text; b bigint;
  admin_id text := '00000000-0000-4000-8000-000000005301';
  chef text := '00000000-0000-4000-8000-000000005302';
  joueur text := '00000000-0000-4000-8000-000000005303';
begin
  perform set_config('request.jwt.claim.sub',admin_id,true);
  perform public.gerer_clan('creer',p_nom=>'Faux clan 53',p_matricule=>99532);
  select id into strict c from public.clans where nom='Faux clan 53';
  foreach a in array array['demander','annuler','accepter','refuser','quitter','bannir','debannir',null] loop
    begin perform public.gerer_clan(a,c,j,'Motif'); assert false; exception when raise_exception then
      assert sqlerrm='Actualise la page pour cette action.'; end;
  end loop;
  perform set_config('request.jwt.claim.sub',joueur,true);
  assert not exists(select from public.clan_joueurs);
  begin perform public.gerer_clan('nommer',c,p_matricule=>99533); assert false; exception when raise_exception then null; end;
  begin perform public.repondre_clan('postuler',c); assert false; exception when raise_exception then null; end;
  perform pg_temp.lancer();
  begin perform public.repondre_clan('postuler',-1); assert false; exception when raise_exception then null; end;
  perform public.repondre_clan('postuler',c);
  assert public.mes_clans() @> '[{"etat":"demande"}]' and not (public.mes_clans()->0) ? 'joueurs';
  begin perform public.repondre_clan('accepter',c,pg_temp.dem(c)); assert false; exception when raise_exception then null; end;
  perform set_config('request.jwt.claim.sub',chef,true);
  perform public.repondre_clan('accepter',c,pg_temp.dem(c,j));
  begin perform public.sortie_clan(c,pg_temp.periode(j),'bannissement',E' \t',null,0); assert false; exception when raise_exception then null; end;
  perform public.sortie_clan(c,pg_temp.periode(j),'bannissement','Ban test',null,0);
  b:=(public.effectif_clan(c)#>>'{bans,0,id}')::bigint;
  perform set_config('request.jwt.claim.sub',joueur,true);
  assert exists(select from public.notifications where texte like 'Fin de ton affiliation%');
  assert not exists(select from public.notifications where texte like '%Ban test');
  begin perform public.repondre_clan('postuler',c); assert false; exception when raise_exception then null; end;
  perform set_config('request.jwt.claim.sub',chef,true);
  perform public.sortie_clan(c,b,'lever');
  perform set_config('request.jwt.claim.sub',joueur,true);
  perform public.repondre_clan('postuler',c);
  perform public.repondre_clan('retirer',c,pg_temp.dem(c));
  perform public.repondre_clan('postuler',c);
  perform set_config('request.jwt.claim.sub',chef,true);
  perform public.repondre_clan('accepter',c,pg_temp.dem(c,j));
  perform set_config('request.jwt.claim.sub',joueur,true);
  begin perform public.sortie_clan(c,pg_temp.periode(j),'depart','  '); assert false; exception when raise_exception then null; end;
  perform public.sortie_clan(c,pg_temp.periode(j),'depart','Arrêt du jeu');
  perform set_config('request.jwt.claim.sub',chef,true);
  assert not exists(select from public.notifications where texte like '%Arrêt du jeu');
  raise exception 'FIN DU TEST · Tout est bon';
end $$;
