-- Seul le code de l'icône est conservé. NULL = aucune photo.
alter table public.membres add column photo_profil text check (photo_profil in (
  'd-wolf', 'vyron', 'nox', 'tempest', 'shepherd', 'martelo', 'uluru', 'sineva', 'gizmo', 'rover', 'n-two', 'luna', 'stinger', 'hackclaw', 'toxik', 'raptor', 'vlinder', 'morse', 'assaut', 'ingenieur', 'soutien', 'sniper', 'reconnaissance', 'polyvalent', 'conducteur', 'infiltration', 'destructeur-de-vehicules', 'commandant', 'mecano'
));

create function public.choisir_photo_profil(p_photo text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.membres set photo_profil = p_photo
    where user_id = auth.uid() and not donnees_effacees;
  if not found then raise exception 'Compte indisponible.'; end if;
end $$;
revoke all on function public.choisir_photo_profil(text) from public, anon;
grant execute on function public.choisir_photo_profil(text) to authenticated;

create function public.effacer_photo_profil() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.photo_profil := null;
  return new;
end $$;
revoke all on function public.effacer_photo_profil() from public, anon, authenticated;
create trigger photo_effacement before update of donnees_effacees, photo_profil on public.membres
  for each row when (new.donnees_effacees) execute function public.effacer_photo_profil();

-- Même accès aux messages qu'en 0037, avec l'icône actuelle de l'auteur.
create or replace function public.discussions_lire(p_cle text, p_apres bigint default null, p_avant bigint default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false); g record; v_gid bigint; v_msgs jsonb; v_max bigint; v_plus boolean := false;
begin
  m := public.disc_moi();
  select * into g from public.disc_groupes(m.id, v_adm) x where x.cle = p_cle;
  if not found then raise exception 'Discussion introuvable ou réservée.'; end if;
  select id into v_gid from public.discussions_groupes where cle = p_cle;
  with l as (
    select x.id, x.texte, x.cree_le, x.membre_id, a.nom_gamer, a.matricule, a.photo_profil,
           exists (select 1 from public.admins ad where ad.user_id = a.user_id) as katana
      from public.discussions_messages x left join public.membres a on a.id = x.membre_id
     where x.groupe_id = v_gid
       and (p_apres is null or x.id > p_apres) and (p_avant is null or x.id < p_avant)
     order by case when p_apres is null then -x.id else x.id end
     limit case when p_apres is null then 51 else 200 end)
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'texte', l.texte, 'le', l.cree_le, 'nom', coalesce(l.nom_gamer, 'Membre'),
           'photo_profil', l.photo_profil, 'matricule', l.matricule, 'katana', l.katana, 'moi', m.id is not null and l.membre_id = m.id,
           'supprimer', v_adm or (m.id is not null and l.membre_id = m.id)) order by l.id), '[]'),
         max(l.id), count(*) > 50 and p_apres is null
    into v_msgs, v_max, v_plus from l;
  if v_plus then v_msgs := v_msgs - 0; end if;   -- 51e message : sert seulement à savoir s'il y en a d'autres
  if v_gid is not null and m.id is not null and v_max is not null then
    insert into public.discussions_lus (membre_id, groupe_id, dernier_id) values (m.id, v_gid, v_max)
      on conflict (membre_id, groupe_id) do update set dernier_id = greatest(public.discussions_lus.dernier_id, excluded.dernier_id);
  end if;
  return jsonb_build_object('cle', g.cle, 'titre', g.titre, 'categorie', g.categorie, 'sous_titre', g.sous_titre,
    'ferme_le', g.ferme_le, 'ferme', g.ferme_le is not null and clock_timestamp() >= g.ferme_le,
    'ecrire', public.disc_peut_ecrire(m, v_adm, g.ferme_le), 'admin', v_adm,
    'messages', v_msgs, 'plus_anciens', v_plus, 'maintenant', clock_timestamp());
end $$;
