-- 0095 : notification des discussions dès l'envoi du message (demande de Katana du 22/12/2026).
-- Avant : la base regardait une fois par minute. Maintenant, un nouveau message appelle tout de suite la fonction
-- « rappels » (pg_net, envoyé après l'enregistrement). La tâche de chaque minute reste en secours ; rappels_prendre
-- (verrou et rappels_envoyes) garantit qu'un message n'est jamais annoncé deux fois.
-- Le groupe du message est aussi donné à l'application, pour ne pas sonner si cette discussion est à l'écran.
begin;

create function public.disc_reveil() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare c prive.rappels_config%rowtype; v_cle text; v_sujet text;
begin
  select cle into v_cle from public.discussions_groupes where id = new.groupe_id;
  if v_cle like 'c-%' or v_cle = 'interclans' then return null; end if;   -- clans : pas de notification
  v_sujet := case when v_cle in ('general', 'league') then 'disc_' || v_cle else 'discussions' end;
  if public.lire_param('rappels_actifs') is distinct from 'true'::jsonb then return null; end if;
  if not exists (select 1 from public.abonnements_push a join public.membres m on m.user_id = a.user_id
                  where v_sujet = any(a.sujets) and m.statut = 'actif' and m.id is distinct from new.membre_id) then return null; end if;
  select * into c from prive.rappels_config;
  if not found or c.vapid_public is null then return null; end if;
  perform net.http_post(url := c.url_fonction, body := '{}'::jsonb,
                        headers := jsonb_build_object('Content-Type', 'application/json', 'x-rappels-cle', c.secret),
                        timeout_milliseconds := 30000);
  return null;
exception when others then
  return null;   -- jamais bloquer l'envoi du message : la tâche de chaque minute l'annoncera
end $$;
revoke all on function public.disc_reveil() from public, anon, authenticated, service_role;
create trigger disc_reveil after insert on public.discussions_messages
  for each row execute function public.disc_reveil();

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
           then jsonb_build_object('nombre', public.disc_non_lus(m.user_id, m.tag),
             -- Clé : tel:<téléphone>:<sujet>:<message>:<instant>.
             'groupe', (select b.cle from public.discussions_messages d join public.discussions_groupes b on b.id = d.groupe_id
                         where d.id = split_part(m.cle, ':', 4)::bigint)) else '{}'::jsonb end), '[]'::jsonb)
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
