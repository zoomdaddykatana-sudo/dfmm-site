-- 0096 : message supprimé, retiré aussi des écrans déjà ouverts (constat de Katana du 22/12/2026).
-- Avant : une discussion ouverte (site, application, bulle) ne demandait que les nouveaux messages ; un message
-- supprimé ailleurs y restait affiché. Maintenant, chaque discussion compte ses suppressions (« retraits ») et le
-- donne à chaque lecture : si le nombre a changé, js/app.js relit la discussion et retire ce qui n'existe plus.
-- Ajoute une colonne et un déclencheur ; ne supprime rien.
begin;

alter table public.discussions_groupes add column retraits bigint not null default 0;

create function public.disc_retrait() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.discussions_groupes g set retraits = g.retraits + 1
   where g.id in (select distinct groupe_id from anciens);
  return null;
end $$;
revoke all on function public.disc_retrait() from public, anon, authenticated, service_role;
create trigger disc_retrait after delete on public.discussions_messages
  referencing old table as anciens for each statement execute function public.disc_retrait();

create or replace function public.discussions_lire(p_cle text, p_apres bigint default null, p_avant bigint default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false); g record; v_gid bigint; v_msgs jsonb; v_max bigint; v_plus boolean := false;
        v_reac jsonb; v_depuis bigint; v_clan boolean := p_cle like 'c-%' or p_cle='interclans';
begin
  m := public.disc_moi();
  select * into g from public.disc_groupes(m.id, v_adm) x where x.cle = p_cle;
  if not found then raise exception 'Discussion introuvable ou réservée.'; end if;
  select id into v_gid from public.discussions_groupes where cle = p_cle;
  with l as (
    select x.id, x.texte, x.cree_le, x.membre_id, x.nom_publie, a.nom_gamer, a.matricule, a.photo_profil,
           exists (select 1 from public.admins ad where ad.user_id = a.user_id) as katana
      from public.discussions_messages x left join public.membres a on a.id = x.membre_id
     where x.groupe_id = v_gid
       and (p_apres is null or x.id > p_apres) and (p_avant is null or x.id < p_avant)
     order by case when p_apres is null then -x.id else x.id end
     limit case when p_apres is null then 51 else 200 end)
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'texte', l.texte, 'le', l.cree_le,
           'nom', public.disc_nom(v_clan, l.nom_publie, l.nom_gamer),
           'photo_profil', case when v_clan and l.nom_publie is null then null else l.photo_profil end,
           'matricule', case when v_clan and l.nom_publie is null then null else l.matricule end,
           'katana', l.katana and not (v_clan and l.nom_publie is null), 'moi', m.id is not null and l.membre_id = m.id,
           'supprimer', v_adm or (m.id is not null and l.membre_id = m.id),
           'reactions', public.disc_reactions(l.id, m.id)) order by l.id), '[]'),
         max(l.id), count(*) > 50 and p_apres is null
    into v_msgs, v_max, v_plus from l;
  if v_plus then v_msgs := v_msgs - 0; end if;   -- 51e message : sert seulement à savoir s'il y en a d'autres
  if p_apres is not null and v_gid is not null then
    select min(id) into v_depuis
      from (select id from public.discussions_messages where groupe_id = v_gid and id <= p_apres order by id desc limit 200) d;
    select coalesce(jsonb_object_agg(r.message_id::text, public.disc_reactions(r.message_id, m.id)), '{}')
      into v_reac
      from (select distinct r.message_id from public.discussions_reactions r
              join public.discussions_messages x on x.id = r.message_id
             where x.groupe_id = v_gid and x.id >= v_depuis and x.id <= p_apres) r;
  end if;
  if v_gid is not null and m.id is not null and v_max is not null then
    insert into public.discussions_lus (membre_id, groupe_id, dernier_id) values (m.id, v_gid, v_max)
      on conflict (membre_id, groupe_id) do update set dernier_id = greatest(public.discussions_lus.dernier_id, excluded.dernier_id);
  end if;
  return jsonb_build_object('cle', g.cle, 'titre', g.titre, 'categorie', g.categorie, 'sous_titre', g.sous_titre,
    'ferme_le', g.ferme_le, 'ferme', g.ferme_le is not null and clock_timestamp() >= g.ferme_le,
    'ecrire', public.disc_peut_ecrire(m, v_adm, g.ferme_le), 'admin', v_adm,
    'messages', v_msgs, 'plus_anciens', v_plus, 'maintenant', clock_timestamp(),
    'reactions', v_reac, 'reactions_depuis', v_depuis,
    'retraits', coalesce((select retraits from public.discussions_groupes where id = v_gid), 0));
end $$;

commit;
