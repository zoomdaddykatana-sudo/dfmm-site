-- Test de la migration 0100 (ticket d'alias). Faux membres seulement ; tout est annulé à la fin.
begin;
do $$
declare u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); m bigint; ok boolean; r text;
begin
  insert into auth.users(id) values(u),(v);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Zorvanek','actif',9999101);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(v,'Quimbaro','en_attente',9999102) returning id into m;
  perform set_config('request.jwt.claim.sub',v::text,true);
  ok := false; begin perform public.utiliser_ticket_alias('Tilmokar'); exception when others then ok := sqlerrm like '%membres actifs%'; end;
  assert ok, 'avant la validation : refusé';
  update public.membres set statut='actif' where id=m;
  ok := false; begin perform public.demander_alias('Tilmokar'); exception when others then ok := sqlerrm like '%encore votre ticket%'; end;
  assert ok, 'ticket avant la demande';
  -- Essai refusé : le ticket reste.
  foreach r in array array['Quimbaro','Z0rvanek','!',''] loop
    ok := false; begin perform public.utiliser_ticket_alias(r); exception when others then ok := true; end;
    assert ok, 'refus attendu : ' || r;
  end loop;
  assert (select alias_ticket_le is null and alias='Quimbaro' from public.membres where id=m);
  assert public.utiliser_ticket_alias('  Tilmokar ') = 'Tilmokar';
  assert (select alias_ticket_le is not null and alias='Tilmokar' from public.membres where id=m);
  assert (select array_agg(alias)=array['Quimbaro'] from public.alias_anciens where membre_id=m);
  assert (select count(*)=1 from public.journal where type='Alias' and objet='DFMM-9999102');
  -- Une seule fois, puis demande.
  ok := false; begin perform public.utiliser_ticket_alias('Bravelune'); exception when others then ok := sqlerrm like '%déjà utilisé%'; end;
  assert ok, 'un seul ticket';
  ok := false; begin perform public.demander_alias('Zorvanek'); exception when others then ok := sqlerrm like '%pas disponible%'; end;
  assert ok, 'demande contrôlée';
  assert public.demander_alias('Bravelune') = 'en_attente';
  assert (select alias='Tilmokar' from public.membres where id=m);
  -- Le joueur ne peut pas se rendre un ticket ; visiteur sans accès.
  set local role authenticated;
  update public.membres set alias_ticket_le=null, alias='Triche' where id=m;
  reset role;
  assert (select alias_ticket_le is not null and alias='Tilmokar' from public.membres where id=m), 'écriture directe';
  assert not has_function_privilege('anon','public.utiliser_ticket_alias(text)','execute') and not has_function_privilege('authenticated','public.alias_controle(text,bigint)','execute');
  raise exception 'FIN DU TEST 0100 : Tout est bon, tout est annulé.';
end $$;
rollback;
