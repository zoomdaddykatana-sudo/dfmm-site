-- Test de la migration 0080 (espace privé du clan) : faux membres 99901 à 99908, tout est annulé à la fin.
-- 1 chef, 2 vice-chef, 3 affilié fondateur, 4 affilié, 5 nouvel affilié (plus tard), 6 sans clan,
-- 7 administration affiliée à l'autre clan, 8 affilié de l'autre clan.
begin;
insert into auth.users(id,email) select md5('espace-'||i)::uuid,'espace-'||i||'@test.invalid' from generate_series(1,8) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select md5('espace-'||i)::uuid,99900+i,'Essai G'||i,'actif' from generate_series(1,8) i;
insert into public.admins(user_id) values (md5('espace-7')::uuid);
insert into public.clans(id,nom,tag,statut) overriding system value values (99901,'Essai G','EG','reconnu'),(99902,'Autre G','AG','reconnu');
insert into public.clan_fondateurs select 99901,id from public.membres where matricule=99903;
insert into public.clan_joueurs(clan_id,membre_id,etat,role)
select case when matricule in (99907,99908) then 99902 else 99901 end, id,
       case matricule when 99901 then 'chef' else 'membre' end,
       case matricule when 99901 then 'chef' when 99902 then 'vice_chef' else 'affilie' end
  from public.membres where matricule in (99901,99902,99903,99904,99907,99908);
update public.parametres set valeur='false' where cle='clans_actifs';

create function pg_temp.qui(n int) returns void language sql as $$
  select set_config('request.jwt.claim.sub', md5('espace-'||n)::uuid::text, true) $$;
create function pg_temp.cles() returns text[] language sql as $$
  select coalesce(array_agg(g->>'cle' order by g->>'cle'),'{}') from jsonb_array_elements(public.discussions_liste()->'groupes') g
   where g->>'categorie'='clan' $$;

-- Droits
do $$ begin
  assert not has_function_privilege('anon','public.espace_clan(bigint)','execute');
  assert not has_function_privilege('anon','public.clan_disponible(boolean)','execute');
  assert has_function_privilege('authenticated','public.espace_clan(bigint)','execute');
  assert not has_function_privilege('authenticated','public.disc_nom_publie()','execute');
  assert not has_table_privilege('anon','public.clan_dispos','select');
  assert (select prosrc from pg_proc where proname='rappels_dus') like '%g.categorie not in (''tous'',''clan'')%';
end $$;

-- Interrupteur éteint : rien pour un affilié, l'administration voit seulement son propre clan.
do $$ begin
  perform pg_temp.qui(4);
  assert pg_temp.cles() = '{}';
  begin perform public.espace_clan(99901); assert false; exception when raise_exception then null; end;
  perform pg_temp.qui(7);
  assert pg_temp.cles() = '{c-99902-competitions,c-99902-general}', pg_temp.cles()::text;
  begin perform public.discussions_lire('c-99901-general'); assert false; exception when raise_exception then null; end;
end $$;

update public.parametres set valeur='true' where cle='clans_actifs';
do $$ declare v jsonb; n bigint; begin
  perform pg_temp.qui(4);
  assert pg_temp.cles() = '{c-99901-competitions,c-99901-general}', pg_temp.cles()::text;
  begin perform public.discussions_lire('c-99901-dirigeants'); assert false; exception when raise_exception then null; end;
  perform pg_temp.qui(3);   -- fondateur affilié : direction
  assert pg_temp.cles() = '{c-99901-competitions,c-99901-dirigeants,c-99901-general}', pg_temp.cles()::text;
  perform pg_temp.qui(2);
  assert 'c-99901-dirigeants' = any (pg_temp.cles());
  perform pg_temp.qui(1);
  assert 'c-99901-dirigeants' = any (pg_temp.cles());
  perform public.discussions_ecrire('c-99901-dirigeants', 'Réunion ce soir');
  -- Affilié : écrit dans Général, le groupe est relié au clan, le nom est gardé.
  perform pg_temp.qui(4);
  n := public.discussions_ecrire('c-99901-general', 'Salut le clan');
  assert (select g.clan_id from public.discussions_groupes g where g.cle='c-99901-general') = 99901;
  assert (select nom_publie from public.discussions_messages where id=n) = 'Essai G4';
  v := public.espace_clan(99901);
  assert v->>'role' = 'affilie' and jsonb_array_length(v->'groupes') = 2 and (v->'minutes')::int = 30;
  -- Personne d'autre : ni un joueur sans clan, ni l'autre clan, ni l'administration.
  perform pg_temp.qui(6);
  begin perform public.discussions_lire('c-99901-general'); assert false; exception when raise_exception then null; end;
  begin perform public.discussions_ecrire('c-99901-general', 'Intrus'); assert false; exception when raise_exception then null; end;
  begin perform public.espace_clan(99901); assert false; exception when raise_exception then null; end;
  begin perform public.clan_disponible(true); assert false; exception when raise_exception then null; end;
  perform pg_temp.qui(8);
  begin perform public.discussions_lire('c-99901-general'); assert false; exception when raise_exception then null; end;
  perform pg_temp.qui(7);
  begin perform public.discussions_lire('c-99901-general'); assert false; exception when raise_exception then null; end;
  begin perform public.espace_clan(99901); assert false; exception when raise_exception then null; end;
  assert not exists (select 1 from jsonb_array_elements(public.discussions_liste()->'groupes') g where g->>'cle' like 'c-99901-%');
end $$;

-- Le nom affiché change : le message suit (règle du 22/12/2026, migration 0098). Un nouvel affilié lit tout l'historique.
update public.membres set nom_gamer='Nouveau G4' where matricule=99904;
insert into public.clan_joueurs(clan_id,membre_id,etat) select 99901,id,'membre' from public.membres where matricule=99905;
do $$ declare v jsonb; begin
  perform pg_temp.qui(5);
  v := public.discussions_lire('c-99901-general');
  assert jsonb_array_length(v->'messages') = 1 and v->'messages'->0->>'nom' = 'Nouveau G4', v::text;
  assert (select (g->>'non_lus')::int from jsonb_array_elements(public.discussions_liste()->'groupes') g where g->>'cle'='c-99901-competitions') = 0;
end $$;

-- Disponible pour jouer maintenant.
do $$ declare v jsonb; begin
  perform pg_temp.qui(3);
  v := public.clan_disponible(true);
  assert jsonb_array_length(v->'dispos') = 1 and (v->>'moi')::timestamptz > clock_timestamp() + interval '29 minutes';
  perform pg_temp.qui(4);
  v := public.espace_clan(99901);
  assert v->'dispos'->0->>'nom' = 'Essai G3' and not (v->'dispos'->0->>'moi')::boolean;
  perform pg_temp.qui(8);
  assert jsonb_array_length(public.espace_clan(99902)->'dispos') = 0;
  perform pg_temp.qui(3);
  assert jsonb_array_length(public.clan_disponible(false)->'dispos') = 0;
  perform public.clan_disponible(true);
end $$;
update public.clan_dispos set jusqu_a = clock_timestamp() - interval '1 second' where clan_id = 99901;   -- fin automatique
do $$ begin
  perform pg_temp.qui(2);
  assert jsonb_array_length(public.espace_clan(99901)->'dispos') = 0 and public.espace_clan(99901)->'moi' = 'null'::jsonb;
end $$;

-- Départ : plus rien à lire ; sa disponibilité disparaît pour le clan.
do $$ begin perform pg_temp.qui(4); perform public.clan_disponible(true); end $$;
delete from public.clan_joueurs where clan_id=99901 and membre_id=(select id from public.membres where matricule=99904);
do $$ begin
  perform pg_temp.qui(4);
  assert pg_temp.cles() = '{}';
  begin perform public.discussions_lire('c-99901-general'); assert false; exception when raise_exception then null; end;
  begin perform public.espace_clan(99901); assert false; exception when raise_exception then null; end;
  perform pg_temp.qui(2);
  assert jsonb_array_length(public.espace_clan(99901)->'dispos') = 0;
  -- Le message reste, avec le nom actuel de son auteur.
  assert public.discussions_lire('c-99901-general')->'messages'->0->>'nom' = 'Nouveau G4';
end $$;

-- Ménage de la nuit : les discussions de clan ne sont pas touchées.
do $$ begin
  perform public.discussions_menage();
  assert (select count(*) from public.discussions_messages x join public.discussions_groupes g on g.id=x.groupe_id where g.clan_id=99901) = 2;
end $$;

-- Effacement des données de l'ancien affilié : son message reste, sans nom ni matricule.
update public.membres set donnees_effacees=true where matricule=99904;
do $$ declare v jsonb; begin
  perform pg_temp.qui(2);
  v := public.discussions_lire('c-99901-general')->'messages'->0;
  assert v->>'nom' = 'Membre' and v->'matricule' = 'null'::jsonb, v::text;
  assert (select count(*) from public.discussions_messages x join public.membres m on m.id=x.membre_id
           where m.matricule=99904 and x.nom_publie is not null) = 0;
  -- Discussions générales inchangées : le nom actuel, comme avant.
  perform pg_temp.qui(5);
  perform public.discussions_ecrire('general', 'Bonjour à tous');
  assert (select nom_publie from public.discussions_messages order by id desc limit 1) is null;
  assert (public.discussions_lire('general')->'messages'->-1->>'nom') = 'Essai G5';
  -- Clé de clan inconnue refusée par la base.
  begin insert into public.discussions_groupes(cle) values ('c-99901-annonces'); assert false; exception when check_violation then null; end;
  raise exception 'FIN DU TEST 0080 · Tout est bon';
end $$;
rollback;
