-- =====================================================================
-- LEAGUE UV — DFMM · Bouton « Vérifier le pseudo » sur la fiche d'un membre · migration 0091
-- Demande de Katana du 22/12/2026 : l'administrateur relit chez volsever le pseudo d'un joueur précis, et la relecture
-- quotidienne (migration 0063) en tient compte : un compte vérifié à la main n'est plus relu dans la rotation en cours,
-- il attend la rotation suivante. Sa place est donnée au joueur suivant : le nombre de comptes relus par jour ne change pas.
-- Cas du compte déjà passé dans la rotation en cours : son prochain passage est sauté seulement s'il tombe d'ici demain
-- (exemple de Katana : vérifié aujourd'hui, prévu demain = pas relu demain) ; sinon il est relu normalement.
-- À exécuter UNE fois dans Supabase. Ne supprime rien.
-- =====================================================================
begin;

-- Numéro de la rotation en cours : augmente à chaque retour au début de la liste.
alter table prive.pseudos_auto add column tour integer not null default 1;

-- Comptes vérifiés à la main : « tour » = rotation dans laquelle la relecture automatique les saute.
create table prive.pseudos_manuels (
  compte_id  bigint primary key references public.comptes_jeu(id) on delete cascade,
  tour       integer not null,
  verifie_le timestamptz not null default clock_timestamp()
);
revoke all on prive.pseudos_manuels from public, anon, authenticated;

-- Ordre des prochaines relectures : rotation en cours après le curseur, puis rotation suivante depuis le début.
-- Un compte à sauter passe à la rotation d'après (la liste n'est donc jamais bloquée, même si tous sont vérifiés à la main).
create function public.pseudos_auto_ordre()
returns table (compte bigint, uid text, tour integer, saute boolean, rang bigint)
language sql stable security definer set search_path = ''
as $$
  select x.id, x.uid, x.passage + x.saut, x.saut = 1,
         row_number() over (order by x.passage + x.saut, x.matricule, x.id)
    from (select c.id, c.uid, m.matricule, n.passage, case when pm.tour >= n.passage then 1 else 0 end as saut
            from prive.pseudos_auto r
           cross join public.comptes_jeu c
            join public.membres m on m.id = c.membre_id
           cross join lateral (select r.tour + case when (m.matricule, c.id) <= (r.curseur_matricule, r.curseur_compte) then 1 else 0 end as passage) n
            left join prive.pseudos_manuels pm on pm.compte_id = c.id
           where r.id and c.statut = 'actif' and m.statut = 'actif' and m.matricule is not null) x
$$;

create or replace function public.pseudos_auto_liste() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare r prive.pseudos_auto%rowtype; v_reste int; v_quota int; v_appels int;
begin
  r := public.pseudos_auto_ligne();
  v_reste := public.equipe_param_int('pseudos_auto_par_jour', 10) - r.faits;
  select count(*) into v_appels from public.volsever_appels
   where resultat <> 'quota' and cree_le >= clock_timestamp() - interval '24 hours';
  v_quota := public.equipe_param_int('volsever_max_jour', 45) - public.equipe_param_int('pseudos_auto_reserve', 20) - v_appels;
  v_reste := greatest(0, least(v_reste, v_quota));
  return jsonb_build_object('reste', v_reste, 'liste', coalesce((
    select jsonb_agg(jsonb_build_object('compte', o.compte, 'uid', o.uid) order by o.rang)
      from public.pseudos_auto_ordre() o where o.rang <= v_reste), '[]'));
end $$;

-- Identique à la migration 0063, avec le numéro de rotation avancé en même temps que le curseur.
create or replace function public.pseudos_auto_noter(p_compte bigint, p_resultat text, p_trouve text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare c public.comptes_jeu%rowtype; m public.membres%rowtype; v_mod boolean := false; v_ps text := trim(coalesce(p_trouve, '')); v_tour int;
begin
  if p_resultat not in ('trouve', 'introuvable', 'erreur', 'delai', 'quota') then raise exception 'Résultat inconnu.'; end if;
  select * into c from public.comptes_jeu where id = p_compte for update;
  if not found then raise exception 'Compte introuvable.'; end if;
  select * into m from public.membres where id = c.membre_id;
  if m.matricule is null then raise exception 'Ce compte n''appartient à aucun membre.'; end if;
  if p_resultat not in ('trouve', 'introuvable') or (p_resultat = 'trouve' and v_ps = '') then
    return jsonb_build_object('compte', c.id, 'resultat', p_resultat, 'change', false);
  end if;
  perform public.pseudos_auto_ligne();
  select o.tour into v_tour from public.pseudos_auto_ordre() o where o.compte = c.id;
  update prive.pseudos_auto set curseur_matricule = m.matricule, curseur_compte = c.id, faits = faits + 1,
         tour = coalesce(v_tour, tour) where id;
  if p_resultat = 'trouve' and c.statut <> 'remplace' then
    v_mod := public.changer_pseudo(c.id, v_ps);
    if v_mod then
      insert into public.journal (type, objet, decision, motif, auteur)
      values ('Pseudo', 'DFMM-' || m.matricule, 'Pseudo mis à jour par volsever : ' || c.pseudo || ' → ' || v_ps,
              'Vérification automatique quotidienne', null);
      perform public.notifier(m.id, 'Votre pseudo est mis à jour d''après votre profil de jeu : ' || v_ps || '.');
    end if;
  elsif p_resultat = 'introuvable' then
    insert into public.journal (type, objet, decision, motif, auteur)
    values ('Pseudo', 'DFMM-' || m.matricule, 'UID introuvable chez volsever, pseudo inchangé : ' || c.pseudo,
            'Vérification automatique quotidienne', null);
  end if;
  return jsonb_build_object('compte', c.id, 'matricule', m.matricule, 'resultat', p_resultat, 'change', v_mod);
end $$;

-- Résultat du bouton « Vérifier le pseudo » (fonction « pseudo-volsever », administrateur seulement).
-- Sans réponse de volsever, rien ne change : le compte garde sa place dans la relecture quotidienne.
create function public.noter_pseudo_manuel(p_admin uuid, p_compte bigint, p_resultat text, p_trouve text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare c public.comptes_jeu%rowtype; m public.membres%rowtype; r prive.pseudos_auto%rowtype; o record;
        v_mod boolean := false; v_ps text := trim(coalesce(p_trouve, '')); v_par_jour int; v_attend boolean := false;
begin
  if not exists (select 1 from public.admins where user_id = p_admin) then raise exception 'Accès réservé à l''administrateur.'; end if;
  if p_resultat not in ('trouve', 'introuvable', 'erreur', 'delai', 'quota') then raise exception 'Résultat inconnu.'; end if;
  select * into c from public.comptes_jeu where id = p_compte for update;
  if not found then raise exception 'Compte introuvable.'; end if;
  if c.statut = 'remplace' then raise exception 'Ce compte est remplacé.'; end if;
  select * into m from public.membres where id = c.membre_id;
  if m.matricule is null then raise exception 'Ce compte n''appartient à aucun membre.'; end if;
  if m.statut <> 'actif' then raise exception 'Ce membre est retiré ou exclu.'; end if;
  if p_resultat = 'trouve' and v_ps = '' then p_resultat := 'erreur'; end if;

  if p_resultat in ('trouve', 'introuvable') then
    if p_resultat = 'trouve' then v_mod := public.changer_pseudo(c.id, v_ps); end if;
    insert into public.journal (type, objet, decision, motif, auteur)
    values ('Pseudo', 'DFMM-' || m.matricule,
            case when p_resultat = 'introuvable' then 'UID introuvable chez volsever, pseudo inchangé : ' || c.pseudo
                 when v_mod then 'Pseudo mis à jour par volsever : ' || c.pseudo || ' → ' || v_ps
                 else 'Pseudo vérifié par volsever, inchangé : ' || v_ps end,
            'Vérification à la main par l''administration', p_admin);
    if v_mod then
      perform public.notifier(m.id, 'Votre pseudo est mis à jour d''après votre profil de jeu : ' || v_ps || '.');
    end if;

    r := public.pseudos_auto_ligne();
    v_par_jour := public.equipe_param_int('pseudos_auto_par_jour', 10);
    select * into o from public.pseudos_auto_ordre() x where x.compte = c.id;
    if found then
      v_attend := o.saute;
      -- Encore à passer dans cette rotation, ou prévu d'ici demain : ce passage est sauté.
      if not o.saute and (o.tour = r.tour or o.rang <= greatest(0, v_par_jour - r.faits) + v_par_jour) then
        insert into prive.pseudos_manuels (compte_id, tour) values (c.id, o.tour)
        on conflict (compte_id) do update set tour = excluded.tour, verifie_le = clock_timestamp();
        v_attend := true;
      end if;
    end if;
  end if;
  return jsonb_build_object('compte', c.id, 'matricule', m.matricule, 'resultat', p_resultat, 'avant', c.pseudo,
                            'apres', case when v_mod then v_ps else c.pseudo end, 'change', v_mod, 'attend_rotation', v_attend);
end $$;

revoke all on function public.pseudos_auto_ordre(), public.noter_pseudo_manuel(uuid, bigint, text, text) from public, anon, authenticated;
grant execute on function public.noter_pseudo_manuel(uuid, bigint, text, text) to service_role;

commit;
