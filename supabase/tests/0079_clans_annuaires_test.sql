-- Tout est fictif et annulé, y compris l'ouverture simulée.
begin;
-- Rejouer la situation antérieure au lancement dans cette transaction seulement.
update public.parametres set valeur='false' where cle='clans_actifs';
insert into auth.users(id,email) select md5('annuaire-'||i)::uuid,'annuaire-'||i||'@test.invalid' from generate_series(1,4) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select md5('annuaire-'||i)::uuid,99800+i,'Essai '||i,'actif' from generate_series(1,3) i;
insert into public.clans(id,nom,logo,statut) overriding system value values
 (99801,'Essai F','99801/test.webp','reconnu'),(99802,'Archive F','99802/test.webp','archive');
insert into public.clan_joueurs(clan_id,membre_id,etat)
 select 99801,id,case matricule when 99801 then 'chef' else 'membre' end from public.membres where matricule in (99801,99802);
insert into public.saisons(id,nom,debut,fin) overriding system value values(99801,'Essai F','2090-01-01','2090-02-01');
insert into public.publications(saison_id,type,coupure,contenu) values(99801,'final',now(),
 '{"categories":[{"lignes":[{"mat":"DFMM-99801"},{"mat":"DFMM-99803"}]}]}');
select set_config('request.jwt.claim.sub',md5('annuaire-3')::uuid::text,true);
do $$ begin
  assert public.logos_clans()='{}'::jsonb and public.annuaire_clans()='[]'::jsonb;
  assert not has_function_privilege('anon','public.annuaire_clans()','execute');
  assert not has_function_privilege('anon','public.annuaire_joueurs_clan()','execute');
  assert not has_function_privilege('anon','public.fiche_clan(bigint)','execute');
  assert not has_function_privilege('anon','public.recherche_clan(boolean)','execute');
end $$;
update public.parametres set valeur='true' where cle='clans_actifs';
select set_config('request.jwt.claim.sub','',true);
set local role anon;
do $$ begin
  assert public.logos_clans()='{"DFMM-99801":"99801/test.webp"}'::jsonb;
  assert public.logos_clans(true)='{}'::jsonb;
end $$;
set local role authenticated;
do $$ begin
  perform set_config('request.jwt.claim.sub',md5('annuaire-4')::uuid::text,true);
  assert public.annuaire_clans()='[]'::jsonb and public.fiche_clan(99801) is null;
  perform set_config('request.jwt.claim.sub',md5('annuaire-3')::uuid::text,true);
  assert public.logos_clans(true)->'DFMM-99802'->>'nom'='Essai F';
  assert public.annuaire_clans() @> '[{"id":99801}]' and not public.annuaire_clans() @> '[{"id":99802}]';
  perform public.repondre_clan('preference',p_accord=>true);
  begin
    perform public.recherche_clan(true);
    assert false;
  exception when raise_exception then assert sqlerrm like 'Tu dois%'; end;
  perform public.repondre_clan('preference',p_accord=>false);
  perform public.recherche_clan(true);
  assert public.annuaire_joueurs_clan()='[{"nom":"Essai 3","matricule":99803}]'::jsonb;
  begin
    perform public.repondre_clan('preference',p_accord=>true);
    assert false;
  exception when check_violation then null; end;
  perform set_config('request.jwt.claim.sub',md5('annuaire-4')::uuid::text,true);
  assert public.annuaire_joueurs_clan()='[]'::jsonb;
end $$;
reset role;
insert into public.clan_joueurs(clan_id,membre_id,etat) select 99801,id,'membre' from public.membres where matricule=99803;
do $$ begin
  perform set_config('request.jwt.claim.sub',md5('annuaire-3')::uuid::text,true);
  assert public.recherche_clan()='{"libre":false,"cherche":false}'::jsonb;
  assert public.annuaire_joueurs_clan()='[]'::jsonb;
  assert public.logos_clans()->>'DFMM-99803'='99801/test.webp';
  raise exception 'FIN DU TEST 0079 · Tout est bon';
end $$;
rollback;
