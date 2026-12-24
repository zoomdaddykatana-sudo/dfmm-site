-- Test de la migration 0110. Fausses lignes, tout est annulé.
begin;
do $$
declare v_t timestamptz := clock_timestamp(); a bigint; b bigint; s bigint;
begin
  insert into public.inscription_essais(cree_le, empreinte_ip) values (v_t - interval '25 hours', 'essai-vieux') returning id into a;
  insert into public.inscription_essais(cree_le, empreinte_ip) values (v_t - interval '23 hours', 'essai-recent') returning id into b;
  insert into prive.mdp_oublis(empreinte, empreinte_ip, cree_le) values ('essai-vieux', 'essai-vieux', v_t - interval '25 hours'), ('essai-recent', 'essai-recent', v_t - interval '23 hours');
  select id into s from public.saisons order by id limit 1;
  if s is null then insert into public.saisons(nom, debut, fin, statut) values ('Essai 0110', current_date - 30, current_date + 30, 'preparation') returning id into s; end if;
  insert into public.contributions(numero, saison_id, montant_declare, nom_affiche, declare_le, empreinte_ip) values
    (999901, s, 500, 'Essai', v_t - interval '25 hours', 'essai-vieux'), (999902, s, 500, 'Essai', v_t - interval '23 hours', 'essai-recent');
  assert public.empreintes_menage() >= 3, 'nombre';
  assert (select empreinte_ip is null from public.inscription_essais where id = a), 'ancienne inscription : ligne gardée sans empreinte';
  assert (select empreinte_ip = 'essai-recent' from public.inscription_essais where id = b), 'inscription récente gardée';
  assert not exists (select 1 from prive.mdp_oublis where empreinte = 'essai-vieux'), 'ancienne demande effacée';
  assert exists (select 1 from prive.mdp_oublis where empreinte = 'essai-recent'), 'demande récente gardée';
  assert (select empreinte_ip is null from public.contributions where numero = 999901), 'ancien don : ligne gardée sans empreinte';
  assert (select empreinte_ip = 'essai-recent' from public.contributions where numero = 999902), 'don récent gardé';
  assert not has_function_privilege('anon', 'public.empreintes_menage()', 'execute')
     and not has_function_privilege('authenticated', 'public.empreintes_menage()', 'execute'), 'droits';
  raise exception 'FIN DU TEST 0110 : Tout est bon, tout est annulé.';
end $$;
rollback;
