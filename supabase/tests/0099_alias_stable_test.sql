-- Test de la migration 0099 (alias stable, ressemblances, demande et décision). Faux membres seulement ; tout est annulé à la fin.
begin;
do $$
declare
  a uuid := gen_random_uuid(); u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); m bigint; m2 bigint; d bigint; r text; ok boolean;
begin
  -- Ressemblances refusées.
  for r in select x from unnest(array['zorvanek','ZORVANEK','Zorvanék','Z o r v a n e k','xX-Zorvanek-','Z0rvan3k','Zorvanek99','007Zorvanek',
    'Zorrvaneek','Zorvanex','Zorvane','Zorvaneks','Zorvanek Gaming','𝓩𝓸𝓻𝓿𝓪𝓷𝓮𝓴','Zоrvаnеk']) x loop
    assert public.alias_ressemble('Zorvanek', r) or r = 'xX-Zorvanek-', 'aurait dû ressembler : ' || r;
    assert public.alias_ressemble('Zorvanek', r) = public.alias_ressemble(r, 'Zorvanek'), 'symétrie : ' || r;
  end loop;
  assert public.alias_ressemble('Zorvanek', 'xX-Zorvanek-'), 'mot entier';
  -- Alias différents acceptés.
  for r in select x from unnest(array['Zorro','Vanek','Mizorane','Kael','Black Zor','么']) x loop
    assert not public.alias_ressemble('Zorvanek', r), 'n''aurait pas dû ressembler : ' || r;
  end loop;
  assert not public.alias_ressemble('Tojo','Toto'), 'alias courts : même forme seulement';
  assert not public.alias_ressemble('Gisa Black','King Black'), 'mot commun autorisé';
  assert public.alias_ecart('abc','abd') = 1 and public.alias_ecart('abc','abc') = 0 and public.alias_ecart('abcd','bcd') = 1 and public.alias_ecart('a','abcd') = 99;

  insert into auth.users(id) values(a),(u),(v);
  insert into public.admins(user_id) values(a);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Zorvanek','actif',9999001) returning id into m;
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(v,'Quimbaro','actif',9999002) returning id into m2;
  insert into public.comptes_jeu(membre_id,uid,pseudo,statut) values(m,'99990011','PseudoZX','actif'),(m2,'99990021','PseudoQY','actif');
  assert not public.alias_disponible('Zorvanek1') and public.alias_disponible('Tilmokar') and not public.alias_disponible('¬') and not public.alias_disponible(null);
  assert not public.alias_disponible('pseudo zx'), 'pseudo d''un autre';
  update public.membres set statut='refuse' where id=m;
  assert public.alias_disponible('Zorvanek'), 'inscription refusée ne bloque pas';
  update public.membres set statut='actif' where id=m;

  -- Demandes de m2 (depuis la migration 0100, le ticket d'alias doit être déjà utilisé).
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='membres' and column_name='alias_ticket_le') then
    execute 'update public.membres set alias_ticket_le = now() where id = $1' using m2;
  end if;
  perform set_config('request.jwt.claim.sub',v::text,true);
  foreach r in array array['Quimbaro','zorvanek','!','  '] loop
    ok := false; begin perform public.demander_alias(r); exception when others then ok := true; end;
    assert ok, 'demande refusée attendue : ' || r;
  end loop;
  assert public.demander_alias('  Quimbaro   Deux ') = 'en_attente', 'son propre alias ne bloque pas';
  ok := false; begin perform public.demander_alias('Autrenom'); exception when others then ok := true; end;
  assert ok, 'une seule demande à la fois';
  select id into d from public.demandes where membre_id=m2 and type='alias';
  assert (select details->>'alias'='Quimbaro Deux' and details->>'ancien'='Quimbaro' from public.demandes where id=d);
  assert (select alias from public.membres where id=m2)='Quimbaro', 'rien ne change avant la décision';
  ok := false; begin perform public.decider_demande(d,'accepter'); exception when others then ok := true; end;
  assert ok, 'joueur non admin';

  perform set_config('request.jwt.claim.sub',a::text,true);
  -- Pris entre-temps : l'acceptation est bloquée.
  update public.membres set alias='Quimbaro deux' where id=m;
  ok := false; begin perform public.decider_demande(d,'accepter'); exception when others then ok := sqlerrm like '%plus disponible%'; end;
  assert ok, 'alias pris entre-temps';
  update public.membres set alias='Zorvanek' where id=m;
  assert public.decider_demande(d,'accepter')='acceptee';
  assert (select alias='Quimbaro Deux' and nom_gamer='PseudoQY' from public.membres where id=m2);
  assert (select array_agg(alias)=array['Quimbaro'] from public.alias_anciens where membre_id=m2);
  assert exists(select 1 from public.notifications where membre_id=m2 and texte like '%changement d''alias%acceptée%');

  -- Changement de pseudo : l'alias ne bouge pas, rien dans les anciens.
  update public.comptes_jeu set pseudo='AutreQY' where membre_id=m2;
  assert (select count(*) from public.alias_anciens where membre_id=m2)=1;

  -- Droits.
  assert not has_table_privilege('anon','public.alias_anciens','select') and not has_table_privilege('authenticated','public.alias_anciens','insert');
  assert has_function_privilege('anon','public.alias_disponible(text)','execute') and not has_function_privilege('anon','public.alias_pris(text,bigint)','execute')
     and not has_function_privilege('anon','public.demander_alias(text)','execute') and not has_function_privilege('anon','public.decider_demande(bigint,text,text,text)','execute');
  perform set_config('request.jwt.claim.sub',v::text,true); set local role authenticated;
  assert (select count(*) from public.alias_anciens)=0, 'anciens alias pour l''administration seule';
  reset role;

  -- Effacement des données : anciens alias et alias demandés retirés.
  update public.membres set donnees_effacees=true where id=m2;
  assert not exists(select 1 from public.alias_anciens where membre_id=m2) and (select not details ? 'alias' from public.demandes where id=d);
  raise exception 'FIN DU TEST 0099 : Tout est bon, tout est annulé.';
end $$;
rollback;
