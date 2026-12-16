-- Une invitation par visiteur externe. Aucun profil de joueur ni matricule.
begin;
create table public.briefing_visiteurs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  seance_id bigint not null references public.briefing_seances(id) on delete cascade,
  expiration timestamptz not null
);
alter table public.briefing_visiteurs enable row level security;
revoke all on public.briefing_visiteurs from public, anon, authenticated;
grant select on public.briefing_visiteurs to authenticated;
create policy "sauvegarde admin" on public.briefing_visiteurs for select to authenticated
  using ((select public.est_admin()));

create function public.briefing_visiteur(p_seance bigint, p_email text, p_inviter boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare u uuid;
begin
  perform public.briefing_verifier_admin();
  select id into u from auth.users where lower(email)=lower(trim(p_email))
    and raw_app_meta_data->>'dfmm_role'='visiteur' and deleted_at is null;
  if u is null or exists(select from public.membres where user_id=u)
    or exists(select from public.admins where user_id=u) then
    raise exception 'Compte visiteur introuvable.';
  end if;
  if p_inviter is not true then
    delete from public.briefing_visiteurs where user_id=u and seance_id=p_seance;
    return;
  end if;
  perform 1 from public.briefing_seances where id=p_seance and statut='ouverte' for update;
  if not found then raise exception 'Ouvre la séance avant d’inviter un visiteur.'; end if;
  insert into public.briefing_visiteurs values(u,p_seance,clock_timestamp()+interval '2 hours')
    on conflict(user_id) do update set seance_id=excluded.seance_id, expiration=excluded.expiration;
end $$;
revoke all on function public.briefing_visiteur(bigint,text,boolean) from public,anon;
grant execute on function public.briefing_visiteur(bigint,text,boolean) to authenticated;

create function public.briefing_fin_visite() returns trigger language plpgsql security definer set search_path='' as $$
begin
  delete from public.briefing_visiteurs where seance_id=new.id;
  return new;
end $$;
revoke all on function public.briefing_fin_visite() from public,anon,authenticated;
create trigger fin_visite after update of statut on public.briefing_seances
  for each row when (new.statut='fermee') execute function public.briefing_fin_visite();
create or replace function public.briefing_role_de(p_user uuid, p_seance bigint) returns text
language plpgsql stable security definer set search_path = ''
as $$
declare v_statut text; v_m public.membres%rowtype; v_r text;
begin
  if p_user is null then return null; end if;
  select s.statut into v_statut from public.briefing_seances s where s.id = p_seance;
  if not found then return null; end if;
  if exists (select 1 from public.admins a where a.user_id = p_user) then return 'hote'; end if;
  if v_statut <> 'ouverte' or not coalesce((public.lire_param('briefing_ouvert'))::boolean, true) then return null; end if;
  if exists (select 1 from auth.users u where u.id=p_user and u.raw_app_meta_data->>'dfmm_role'='visiteur') then
    if exists (select 1 from public.briefing_visiteurs v where v.user_id=p_user
      and v.seance_id=p_seance and v.expiration>clock_timestamp()) then return 'ecoute'; end if;
    return null;
  end if;
  select * into v_m from public.membres m where m.user_id = p_user;
  if not found or v_m.statut <> 'actif' or public.est_suspendu(v_m.id, clock_timestamp()) then return null; end if;
  select i.role into v_r from public.briefing_invites i where i.seance_id = p_seance and i.membre_id = v_m.id;
  return v_r;
end $$;
create or replace function public.briefing_liste() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_adm boolean := coalesce((select public.est_admin()), false); v_m public.membres%rowtype;
begin
  if v_adm then
    return jsonb_build_object('admin', true, 'ouvert', coalesce((public.lire_param('briefing_ouvert'))::boolean, true),
      'cartes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom, 'fichier', c.fichier, 'largeur', c.largeur, 'hauteur', c.hauteur,
          'utilisee', exists (select 1 from public.briefing_seances s where s.carte_id = c.id)) order by c.nom) from public.briefing_cartes c), '[]'),
      'seances', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'titre', s.titre, 'statut', s.statut, 'ouvert_le', s.ouvert_le, 'ferme_le', s.ferme_le,
          'carte', (select c.nom from public.briefing_cartes c where c.id = s.carte_id),
          'parlent', (select count(*) from public.briefing_invites i where i.seance_id = s.id and i.role = 'parle'),
          'ecoutent', (select count(*) from public.briefing_invites i where i.seance_id = s.id and i.role = 'ecoute'))
          order by s.statut desc, s.ouvert_le desc)
        from public.briefing_seances s where s.statut = 'ouverte' or s.ferme_le > clock_timestamp() - interval '30 days'), '[]'));
  end if;
  if exists (select 1 from auth.users u where u.id=auth.uid() and u.raw_app_meta_data->>'dfmm_role'='visiteur') then
    return jsonb_build_object('admin',false,'seances',coalesce((
      select jsonb_agg(jsonb_build_object('id',s.id,'titre',s.titre,'role','ecoute','ouvert_le',s.ouvert_le))
      from public.briefing_visiteurs v join public.briefing_seances s on s.id=v.seance_id
      where v.user_id=auth.uid() and public.briefing_role(s.id)='ecoute'),'[]'::jsonb));
  end if;
  select * into v_m from public.membres m where m.user_id = (select auth.uid());
  if not found then return jsonb_build_object('admin', false, 'seances', '[]'::jsonb); end if;
  return jsonb_build_object('admin', false,
    'seances', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'titre', s.titre, 'role', i.role, 'ouvert_le', s.ouvert_le,
        'carte', (select c.nom from public.briefing_cartes c where c.id = s.carte_id)) order by s.ouvert_le desc)
      from public.briefing_seances s join public.briefing_invites i on i.seance_id = s.id and i.membre_id = v_m.id
      where public.briefing_role(s.id) is not null), '[]'));
end $$;
create or replace function public.briefing_voix_acces(p_user uuid, p_seance bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_role text := public.briefing_role_de(p_user, p_seance); v_m public.membres%rowtype;
begin
  if v_role is null then return null; end if;
  if v_role='ecoute' and exists (select 1 from public.briefing_visiteurs where user_id=p_user and seance_id=p_seance) then
    return jsonb_build_object('role','ecoute','salle','dfmm-briefing-'||p_seance,
      'identite','v'||p_user,'nom','Visiteur');
  end if;
  select * into v_m from public.membres m where m.user_id = p_user;
  return jsonb_build_object('role', v_role, 'salle', 'dfmm-briefing-' || p_seance,
    'identite', case when v_role = 'hote' then 'hote' else 'm' || v_m.id end,
    'nom', case when v_role = 'hote' then 'Katana' else v_m.nom_gamer end);
end $$;
commit;
