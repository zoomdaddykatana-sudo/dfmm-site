-- =====================================================================
-- DFMM · Salle de briefing · séances programmées, invitations par lot · migration 0106
-- Refonte du briefing, session 8 (docs/REFONTE-BRIEFING.md, travaux 12 et 13, partie F3).
--   - une séance peut être « prévue » : un titre, une carte, une heure de Madagascar et des invités, sans salle. Rien ne
--     s'ouvre seul : l'hôte touche « Ouvrir maintenant », et la durée compte à partir de là ;
--   - un membre invité y voit seulement le titre, l'heure, la carte et son rôle. Le droit de salle reste nul
--     (briefing_role_de exige une séance ouverte), donc ni dessin, ni voix, ni direct ;
--   - annulée, elle est supprimée avec ses invités ; jamais ouverte, 30 jours après l'heure prévue (chapitre 13) ;
--   - invitations : la séance est verrouillée pendant le comptage, deux fenêtres ne dépassent plus le maximum.
-- « prevues » est à part de « seances » dans briefing_liste : une ancienne version du site ne les montre pas, sans se tromper.
-- Signatures inchangées pour les fonctions existantes. Aucune donnée supprimée.
-- =====================================================================
begin;

alter table public.briefing_seances add column prevu_le timestamptz;
alter table public.briefing_seances alter column ouvert_le drop not null;
alter table public.briefing_seances drop constraint briefing_seances_statut_check;
alter table public.briefing_seances add constraint briefing_seances_statut_check check (statut in ('prevue', 'ouverte', 'fermee'));
-- Une heure prévue tant que la séance n'a pas été ouverte, une heure d'ouverture ensuite, jamais les deux.
alter table public.briefing_seances add constraint briefing_seances_heure_check
  check (case when statut = 'prevue' then prevu_le is not null and ouvert_le is null else prevu_le is null and ouvert_le is not null end);

-- Heure de Madagascar (UTC+3) → instant. Convertie ici : l'heure de l'appareil ne compte pas.
create function public.briefing_instant(p_quand timestamp) returns timestamptz
language plpgsql stable set search_path = ''
as $$
declare v timestamptz := p_quand at time zone 'Indian/Antananarivo';
begin
  if v is null then raise exception 'Choisis une date et une heure.'; end if;
  if v <= clock_timestamp() then raise exception 'Cette heure est déjà passée. Choisis une heure à venir.'; end if;
  if v > clock_timestamp() + interval '1 year' then raise exception 'Choisis une date dans l''année qui vient.'; end if;
  return v;
end $$;

create function public.briefing_programmer(p_titre text, p_carte bigint, p_quand timestamp) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_id bigint;
begin
  perform public.briefing_verifier_admin();
  if p_carte is not null and not exists (select 1 from public.briefing_cartes c where c.id = p_carte) then raise exception 'Carte introuvable.'; end if;
  insert into public.briefing_seances (titre, carte_id, statut, prevu_le, ouvert_le)
  values (trim(coalesce(p_titre, '')), p_carte, 'prevue', public.briefing_instant(p_quand), null) returning id into v_id;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', 'Séance ' || v_id, 'Séance prévue');
  return v_id;
end $$;

create function public.briefing_reprogrammer(p_seance bigint, p_quand timestamp) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  update public.briefing_seances set prevu_le = public.briefing_instant(p_quand) where id = p_seance and statut = 'prevue';
  if not found then raise exception 'Cette séance n''est plus prévue.'; end if;
end $$;

create function public.briefing_ouvrir(p_seance bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  update public.briefing_seances set statut = 'ouverte', ouvert_le = clock_timestamp(), prevu_le = null where id = p_seance and statut = 'prevue';
  if not found then raise exception 'Cette séance n''est plus prévue.'; end if;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', 'Séance ' || p_seance, 'Séance ouverte');
end $$;

create function public.briefing_annuler(p_seance bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  delete from public.briefing_seances where id = p_seance and statut = 'prevue';
  if not found then raise exception 'Cette séance n''est plus prévue.'; end if;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', 'Séance ' || p_seance, 'Séance prévue annulée');
end $$;

-- ---------- Liste : « prevues » en plus, la plus proche d'abord ----------
create or replace function public.briefing_liste() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_adm boolean := coalesce((select public.est_admin()), false); v_m public.membres%rowtype; v_prevues jsonb := '[]';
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
        from public.briefing_seances s where s.statut = 'ouverte' or (s.statut = 'fermee' and s.ferme_le > clock_timestamp() - interval '30 days')), '[]'),
      'prevues', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'titre', s.titre, 'prevu_le', s.prevu_le,
          'carte', (select c.nom from public.briefing_cartes c where c.id = s.carte_id),
          'parlent', (select count(*) from public.briefing_invites i where i.seance_id = s.id and i.role = 'parle'),
          'ecoutent', (select count(*) from public.briefing_invites i where i.seance_id = s.id and i.role = 'ecoute'))
          order by s.prevu_le, s.id)
        from public.briefing_seances s where s.statut = 'prevue'), '[]'));
  end if;
  if exists (select 1 from auth.users u where u.id=auth.uid() and u.raw_app_meta_data->>'dfmm_role'='visiteur') then
    return jsonb_build_object('admin',false,'seances',coalesce((
      select jsonb_agg(jsonb_build_object('id',s.id,'titre',s.titre,'role','ecoute','ouvert_le',s.ouvert_le))
      from public.briefing_visiteurs v join public.briefing_seances s on s.id=v.seance_id
      where v.user_id=auth.uid() and public.briefing_role(s.id)='ecoute'),'[]'::jsonb));
  end if;
  select * into v_m from public.membres m where m.user_id = (select auth.uid());
  if not found then return jsonb_build_object('admin', false, 'seances', '[]'::jsonb); end if;
  -- Mêmes conditions que l'entrée dans une salle : réglage ouvert, membre actif, non suspendu, invité.
  if coalesce((public.lire_param('briefing_ouvert'))::boolean, true) and v_m.statut = 'actif' and not public.est_suspendu(v_m.id, clock_timestamp()) then
    select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'titre', s.titre, 'role', i.role, 'prevu_le', s.prevu_le,
        'carte', (select c.nom from public.briefing_cartes c where c.id = s.carte_id)) order by s.prevu_le, s.id), '[]') into v_prevues
      from public.briefing_seances s join public.briefing_invites i on i.seance_id = s.id and i.membre_id = v_m.id where s.statut = 'prevue';
  end if;
  return jsonb_build_object('admin', false, 'prevues', v_prevues,
    'seances', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'titre', s.titre, 'role', i.role, 'ouvert_le', s.ouvert_le,
        'carte', (select c.nom from public.briefing_cartes c where c.id = s.carte_id)) order by s.ouvert_le desc)
      from public.briefing_seances s join public.briefing_invites i on i.seance_id = s.id and i.membre_id = v_m.id
      where public.briefing_role(s.id) is not null), '[]'));
end $$;

-- ---------- Invitation : une seule à la fois par séance ----------
create or replace function public.briefing_inviter(p_seance bigint, p_membre bigint, p_role text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_nouveau boolean; v_titre text;
begin
  perform public.briefing_verifier_admin();
  if p_role is null or p_role not in ('parle', 'ecoute') then raise exception 'Rôle inconnu.'; end if;
  select s.titre into v_titre from public.briefing_seances s where s.id = p_seance for update;
  if not found then raise exception 'Séance introuvable.'; end if;
  if not exists (select 1 from public.membres m where m.id = p_membre and m.statut = 'actif') then raise exception 'Seuls les membres actifs peuvent être invités.'; end if;
  v_nouveau := not exists (select 1 from public.briefing_invites i where i.seance_id = p_seance and i.membre_id = p_membre);
  if v_nouveau and (select count(*) from public.briefing_invites i where i.seance_id = p_seance) >= public.equipe_param_int('briefing_invites_max', 20) then
    raise exception 'Nombre maximal d''invités atteint pour cette séance (réglage « Invités au plus par séance »).';
  end if;
  insert into public.briefing_invites (seance_id, membre_id, role) values (p_seance, p_membre, p_role)
    on conflict (seance_id, membre_id) do update set role = excluded.role;
  -- Le membre est prévenu dans « Mon compte » (cloche), une fois, à sa première invitation à la séance.
  -- L'heure d'une séance prévue n'y est pas : elle peut changer, la page montre toujours la bonne.
  if v_nouveau then
    perform public.notifier(p_membre, 'Katana t''invite à la séance de briefing « ' || v_titre
      || ' » (' || case when p_role = 'parle' then 'tu peux parler et dessiner' else 'tu écoutes et tu regardes' end
      || ') : Discussions > Salle de briefing.');
  end if;
end $$;

-- ---------- Ménage chaque nuit : aussi les séances prévues jamais ouvertes ----------
create or replace function public.briefing_menage() returns void
language plpgsql security definer set search_path = ''
as $$
declare v_h int := public.equipe_param_int('briefing_duree_h', 12);
begin
  delete from public.briefing_flux f using public.briefing_seances s
   where f.seance_id = s.id and s.statut = 'ouverte' and s.ouvert_le < clock_timestamp() - make_interval(hours => v_h);
  update public.briefing_seances set statut = 'fermee', ferme_le = clock_timestamp()
   where statut = 'ouverte' and ouvert_le < clock_timestamp() - make_interval(hours => v_h);
  delete from public.briefing_seances where (statut = 'fermee' and ferme_le < clock_timestamp() - interval '30 days')
     or (statut = 'prevue' and prevu_le < clock_timestamp() - interval '30 days');
end $$;

revoke all on function public.briefing_instant(timestamp) from public, anon, authenticated;
revoke all on function public.briefing_programmer(text, bigint, timestamp), public.briefing_reprogrammer(bigint, timestamp),
  public.briefing_ouvrir(bigint), public.briefing_annuler(bigint) from public, anon;
grant execute on function public.briefing_programmer(text, bigint, timestamp), public.briefing_reprogrammer(bigint, timestamp),
  public.briefing_ouvrir(bigint), public.briefing_annuler(bigint) to authenticated;

commit;
