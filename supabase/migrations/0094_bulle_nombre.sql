-- 0094 : nombre de messages non lus dans les notifications de discussion (demande de Katana du 22/12/2026).
-- L'application Android l'affiche dans une pastille rouge sur la bulle. Même calcul que la liste des discussions
-- (« 3 nouveaux ») ; un nombre seulement, jamais le contenu ni l'auteur. Sans changement pour les autres sujets.
begin;

create function public.disc_non_lus(p_user uuid, p_sujet text) returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::int from (
    select 1
      from public.membres m
      cross join lateral public.disc_groupes(m.id, false) g
      join public.discussions_groupes b on b.cle = g.cle
      join public.discussions_messages d on d.groupe_id = b.id
      left join public.discussions_lus l on l.groupe_id = b.id and l.membre_id = m.id
     where m.user_id = p_user
       and case when p_sujet = 'discussions' then g.categorie not in ('tous', 'clan') and (g.ferme_le is null or g.ferme_le > now())
                else g.cle in ('general', 'league') and p_sujet = 'disc_' || g.cle end
       and d.membre_id is distinct from m.id and d.id > coalesce(l.dernier_id, 0)
     limit 100) x
$$;
revoke all on function public.disc_non_lus(uuid, text) from public, anon, authenticated, service_role;

create or replace function public.rappels_prendre() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_msgs jsonb; v_abos jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('dfmm_rappels'));
  if public.lire_param('rappels_actifs') is distinct from 'true'::jsonb then
    return jsonb_build_object('messages', '[]'::jsonb, 'abonnements', '[]'::jsonb);
  end if;
  perform public.calendrier_preparer();
  with m as (select * from public.rappels_dus()),
       ins as (insert into public.rappels_envoyes (cle) select m.cle from m on conflict do nothing returning cle)
  select coalesce(jsonb_agg(to_jsonb(m) || case when m.tag in ('discussions', 'disc_general', 'disc_league')
           then jsonb_build_object('nombre', public.disc_non_lus(m.user_id, m.tag)) else '{}'::jsonb end), '[]'::jsonb)
    into v_msgs from m where m.cle in (select cle from ins);
  update public.rappels_essais e set envoye_le = clock_timestamp()
   where exists (select 1 from jsonb_array_elements(v_msgs) x where x->>'cible' = 'essai' and (x->>'user_id')::uuid = e.user_id);
  if jsonb_array_length(v_msgs) = 0 then return jsonb_build_object('messages', v_msgs, 'abonnements', '[]'::jsonb); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'user_id', a.user_id, 'type', a.type, 'endpoint', a.endpoint, 'p256dh', a.p256dh, 'auth', a.auth,
           'code', x.adm or (m.id is not null and not public.est_suspendu(m.id, clock_timestamp())))), '[]'::jsonb)
    into v_abos
    from public.abonnements_push a
    cross join lateral (select exists (select 1 from public.admins ad where ad.user_id = a.user_id) adm) x
    left join public.membres m on m.user_id = a.user_id and m.statut = 'actif' and m.matricule is not null
   where x.adm or m.id is not null;
  return jsonb_build_object('messages', v_msgs, 'abonnements', v_abos);
end $$;

commit;
