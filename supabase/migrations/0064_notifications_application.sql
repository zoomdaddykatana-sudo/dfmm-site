-- Migration 0064 — Notifications dans l'application Android (projet APPDROID, session 8, 20/12/2026).
-- L'application ne peut pas utiliser le Web Push du site : elle reçoit les notifications par Firebase Cloud Messaging (FCM).
-- Son « adresse » est un jeton FCM, rangé dans la même table que les téléphones du site (type « fcm ») :
-- mêmes choix de notifications, même limite de 5 appareils par personne, mêmes rappels.
-- Aucune clé secrète ici : le compte de service Firebase est un secret Supabase (FCM_COMPTE_SERVICE), placé par Katana.

alter table public.abonnements_push
  add column type text not null default 'web' check (type in ('web', 'fcm')),
  alter column p256dh drop not null,
  alter column auth drop not null,
  add constraint abonnements_push_cles check (type = 'fcm' or (p256dh is not null and auth is not null));

-- Inscrire ce téléphone.
--   Site : p = {endpoint, p256dh, auth} (donnés par le navigateur), comme avant.
--   Application : p = {type: 'fcm', endpoint: <jeton FCM>}.
create or replace function public.abonner_rappels(p jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_u uuid := (select auth.uid()); v_e text := trim(coalesce(p->>'endpoint', '')); v_k text := trim(coalesce(p->>'p256dh', ''));
        v_a text := trim(coalesce(p->>'auth', '')); v_fcm boolean := coalesce(p->>'type', 'web') = 'fcm';
begin
  if v_u is null or not public.rappels_autorise(v_u) then raise exception 'Les rappels sont réservés aux membres actifs.'; end if;
  if v_fcm then
    if v_e !~ '^[A-Za-z0-9_:-]+$' or length(v_e) not between 100 and 500 then raise exception 'Jeton de notification invalide.'; end if;
    insert into public.abonnements_push (user_id, endpoint, type) values (v_u, v_e, 'fcm')
    on conflict (endpoint) do update set user_id = excluded.user_id, type = 'fcm', p256dh = null, auth = null,
       vu_le = clock_timestamp(), echecs = 0, derniere_erreur = null;
  else
    if not public.push_adresse_valide(v_e) then raise exception 'Adresse de notification invalide (navigateur non reconnu).'; end if;
    if v_k !~ '^[A-Za-z0-9_=-]{80,100}$' or v_a !~ '^[A-Za-z0-9_=-]{16,30}$' then raise exception 'Clé de notification invalide.'; end if;
    insert into public.abonnements_push (user_id, endpoint, p256dh, auth) values (v_u, v_e, v_k, v_a)
    on conflict (endpoint) do update set user_id = excluded.user_id, type = 'web', p256dh = excluded.p256dh, auth = excluded.auth,
       vu_le = clock_timestamp(), echecs = 0, derniere_erreur = null;
  end if;
  delete from public.abonnements_push where user_id = v_u and id not in
    (select id from public.abonnements_push where user_id = v_u order by vu_le desc, id desc limit 5);
end $$;

-- Jeton FCM renouvelé par Firebase : l'appareil garde ses choix (sujets) et sa place.
create function public.renouveler_jeton_rappels(p_ancien text, p_nouveau text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_u uuid := (select auth.uid());
begin
  if v_u is null or not public.rappels_autorise(v_u) then raise exception 'Les rappels sont réservés aux membres actifs.'; end if;
  if coalesce(p_nouveau, '') !~ '^[A-Za-z0-9_:-]+$' or length(p_nouveau) not between 100 and 500 then raise exception 'Jeton de notification invalide.'; end if;
  if p_ancien = p_nouveau then return; end if;
  -- Le nouveau jeton remplace l'ancien sur la même ligne (choix gardés) ; s'il existait déjà, l'ancienne ligne est retirée.
  if exists (select 1 from public.abonnements_push where endpoint = p_nouveau) then
    delete from public.abonnements_push where endpoint = p_ancien and user_id = v_u and type = 'fcm';
    perform public.abonner_rappels(jsonb_build_object('type', 'fcm', 'endpoint', p_nouveau));
    return;
  end if;
  update public.abonnements_push set endpoint = p_nouveau, vu_le = clock_timestamp(), echecs = 0, derniere_erreur = null
   where endpoint = p_ancien and user_id = v_u and type = 'fcm';
  if not found then perform public.abonner_rappels(jsonb_build_object('type', 'fcm', 'endpoint', p_nouveau)); end if;
end $$;
revoke all on function public.renouveler_jeton_rappels(text, text) from public, anon;
grant execute on function public.renouveler_jeton_rappels(text, text) to authenticated;

-- Prend les rappels à envoyer et la liste des téléphones (le type est ajouté : la fonction « rappels » envoie
-- le Web Push aux navigateurs et FCM à l'application). Reste identique à la version de la migration 0020.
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
  select coalesce(jsonb_agg(to_jsonb(m)), '[]'::jsonb) into v_msgs from m where m.cle in (select cle from ins);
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
