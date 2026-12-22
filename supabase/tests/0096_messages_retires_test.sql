-- Test de la migration 0096 (message supprimé retiré des écrans ouverts).
-- Faux membres seulement (matricules fictifs 9996001 et 9996002). Tout est annulé à la fin.
begin;
do $$
declare
  u uuid := gen_random_uuid(); v uuid := gen_random_uuid(); id1 bigint; id2 bigint; r jsonb; n0 bigint; n1 bigint; autre bigint;
begin
  insert into auth.users(id) values(u),(v);
  insert into public.membres(user_id,nom_gamer,statut,matricule) values(u,'Faux 96 a','actif',9996001),(v,'Faux 96 b','actif',9996002);
  perform set_config('request.jwt.claim.sub',v::text,true);
  id1 := public.discussions_ecrire('general','premier');
  id2 := public.discussions_ecrire('general','second');
  perform public.discussions_ecrire('league','ailleurs');

  -- L'autre membre a la discussion ouverte.
  perform set_config('request.jwt.claim.sub',u::text,true);
  r := public.discussions_lire('general'); n0 := (r->>'retraits')::bigint;
  assert n0 is not null, 'compteur absent';
  autre := (public.discussions_lire('league')->>'retraits')::bigint;
  assert (public.discussions_lire('general', id2)->>'retraits')::bigint = n0, 'compteur différent sans suppression';

  -- L'auteur supprime : le compteur monte dans cette discussion seulement, le message n'est plus lu.
  perform set_config('request.jwt.claim.sub',v::text,true);
  perform public.discussions_supprimer(id1);
  perform set_config('request.jwt.claim.sub',u::text,true);
  r := public.discussions_lire('general', id2); n1 := (r->>'retraits')::bigint;
  assert n1 = n0 + 1, 'suppression non comptée';
  assert (public.discussions_lire('league')->>'retraits')::bigint = autre, 'autre discussion touchée';
  r := public.discussions_lire('general');
  assert not exists(select 1 from jsonb_array_elements(r->'messages') x where (x->>'id')::bigint = id1), 'message encore lu';
  assert (public.discussions_copie('general')->>'retraits')::bigint = n1, 'copie sans compteur';

  assert has_function_privilege('authenticated','public.discussions_lire(text,bigint,bigint)','execute'), 'lecture fermée aux membres';
  assert not has_function_privilege('authenticated','public.disc_retrait()','execute'), 'déclencheur ouvert aux membres';
  -- Suppression d'un groupe entier (ménage) : aucune erreur.
  delete from public.discussions_groupes where cle = 'league';
  raise exception 'FIN DU TEST : migration 0096. Tout est bon. Rien n''a été gardé (message rouge voulu).';
end $$;
rollback;
