-- Test de la migration 0114 : à garder à jour, il signale aussi toute nouvelle clé étrangère sans index. Tout est annulé à la fin.
begin;
do $$ declare v text; m bigint; c bigint;
begin
  select string_agg(k.conrelid::regclass::text || ' (' || k.conname || ')', ', ') into v from pg_constraint k
   where k.contype = 'f' and k.connamespace = 'public'::regnamespace
     and not exists (select 1 from pg_index i where i.indrelid = k.conrelid
       and (i.indkey::int2[])[0:cardinality(k.conkey) - 1] @> k.conkey and (i.indkey::int2[])[0:cardinality(k.conkey) - 1] <@ k.conkey);
  assert v is null, 'clés étrangères sans index : ' || v;
  select string_agg(r.oid::regclass::text, ', ') into v from pg_class r
   where r.relkind = 'r' and r.relnamespace = 'public'::regnamespace and not exists (select 1 from pg_constraint p where p.conrelid = r.oid and p.contype = 'p');
  assert v is null, 'tables sans clé primaire : ' || v;
  insert into public.membres (nom_gamer, statut) values ('Essai0114', 'actif') returning id into m;
  select id into c from public.clans limit 1;
  if c is not null then
    insert into public.clan_anciens (joueur, clan_id, role) values (m, c, 'recrue'), (m, c, 'recrue');
    assert (select count(distinct id) from public.clan_anciens where joueur = m) = 2, 'numéros';
  end if;
  assert not has_sequence_privilege('authenticated', 'public.clan_anciens_id_seq', 'usage') and not has_table_privilege('anon', 'public.clan_anciens', 'select')
    and not has_sequence_privilege('anon', 'public.clan_historique_id_seq', 'usage'), 'droits';
  raise exception 'FIN DU TEST 0114 : Tout est bon, tout est annulé.';
end $$;
rollback;
