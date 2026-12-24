-- Migration 0108 (24/12/2026) : décisions de Katana après l'audit du site.
-- 1. Aucune date de match annoncée après la fin de la saison, jusqu'à la suivante.
-- 2. Dans la discussion d'un litige entre clans, un joueur ne peut plus supprimer ses messages.
-- 3. Effacement des données : l'alias actuel et les notifications du joueur partent aussi.
-- 4. Liste des images pour leur copie mensuelle (administration seulement).

CREATE OR REPLACE FUNCTION public.calendrier_preparer()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_j1 int := (public.lire_param('calendrier_jour_1') #>> '{}')::int; v_j2 int := (public.lire_param('calendrier_jour_2') #>> '{}')::int;
        v_n int := greatest(1, coalesce((public.lire_param('calendrier_dates_affichees') #>> '{}')::int, 4));
        v_d date := (clock_timestamp() at time zone 'Indian/Antananarivo')::date; v_futures int := 0; i int := 0; v_auj date := (clock_timestamp() at time zone 'Indian/Antananarivo')::date;
        v_change boolean := false; v_nb int;
        v_saisons boolean := exists (select 1 from public.saisons); v_fin date := (select max(fin) from public.saisons);
begin
  perform pg_advisory_xact_lock(hashtext('dfmm_calendrier'));
  -- Dates manquantes, à partir d'aujourd'hui, jusqu'à « calendrier_dates_affichees » dates à venir,
  -- seulement pendant une saison (aucune saison enregistrée : pas de limite).
  while v_futures < v_n and i < 800 and (not v_saisons or v_d <= v_fin) loop
    if extract(dow from v_d)::int in (v_j1, v_j2)
       and (not v_saisons or exists (select 1 from public.saisons s where v_d between s.debut and s.fin)) and public.debut_jour(v_d) > clock_timestamp() then
      insert into public.jours_match (jour, debut) values (v_d, public.debut_jour(v_d)) on conflict (jour) do nothing;
      get diagnostics v_nb = row_count; v_change := v_change or v_nb > 0;
      v_futures := v_futures + 1;
    end if;
    v_d := v_d + 1; i := i + 1;
  end loop;
  -- Dates à venir hors saison, ou sur un jour retiré, jusqu'à la dernière date préparée : supprimées si aucune salle ni aucun match
  -- n'y est rattaché (leur « Je participe » part avec elles).
  delete from public.jours_match j
   where j.debut > clock_timestamp()
     and ((j.jour between v_auj and v_d - 1 and extract(dow from j.jour)::int not in (v_j1, v_j2))
          or (v_saisons and not exists (select 1 from public.saisons s where j.jour between s.debut and s.fin)))
     and not exists (select 1 from public.salles s where s.jour_id = j.id)
     and not exists (select 1 from public.matchs m where m.jour_id = j.id);
  get diagnostics v_nb = row_count; v_change := v_change or v_nb > 0;
  -- Heure changée dans les réglages : les dates prévues à venir prennent la nouvelle heure.
  if not v_change then
    v_change := exists (select 1 from public.jours_match j where j.debut > clock_timestamp() and j.jour between v_auj and v_d - 1
                                                              and j.statut = 'prevu' and j.debut is distinct from public.debut_jour(j.jour));
  end if;
  if v_change then perform public.calendrier_recalculer(); end if;
end $function$;

CREATE OR REPLACE FUNCTION public.discussions_supprimer(p_id bigint, p_motif text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false); x public.discussions_messages%rowtype; v_cle text;
begin
  m := public.disc_moi();
  select * into x from public.discussions_messages where id = p_id;
  if not found then raise exception 'Message introuvable (déjà supprimé ?).'; end if;
  -- Litige entre clans : les messages servent de preuve, seule l'administration peut en retirer un.
  if not v_adm and exists (select 1 from public.discussions_groupes where id = x.groupe_id and clan_defi_id is not null) then
    raise exception 'Les messages d''un litige ne peuvent pas être supprimés.';
  end if;
  if m.id is not null and x.membre_id = m.id then
    delete from public.discussions_messages where id = p_id;
    return;
  end if;
  if not v_adm then raise exception 'Seul l''auteur du message (ou Katana) peut le supprimer.'; end if;
  perform public.verifier_longueur(p_motif, 'court', 'motif');
  select cle into v_cle from public.discussions_groupes where id = x.groupe_id;
  delete from public.discussions_messages where id = p_id;
  insert into public.journal (type, objet, decision, motif) values ('Discussions', v_cle, 'Message supprimé par Katana', nullif(trim(coalesce(p_motif, '')), ''));
end $function$;

CREATE OR REPLACE FUNCTION public.discussions_lire(p_cle text, p_apres bigint DEFAULT NULL::bigint, p_avant bigint DEFAULT NULL::bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
           'supprimer', v_adm or (m.id is not null and l.membre_id = m.id and p_cle not like 'd-%'),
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
end $function$;

CREATE OR REPLACE FUNCTION public.effacer_donnees_membre(p_demande bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.demandes%rowtype; m public.membres%rowtype; v_captures text[];
begin
  select * into d from public.demandes where id = p_demande for update;
  if not found or d.type <> 'effacement' then raise exception 'Demande d''effacement introuvable.'; end if;
  if d.statut not in ('en_attente', 'precisions') then raise exception 'Cette demande a déjà été traitée.'; end if;
  select * into m from public.membres where id = d.membre_id for update;
  if m.user_id is not null and exists (select 1 from public.admins where user_id = m.user_id) then
    raise exception 'Ce membre est relié au compte administrateur : ses données ne peuvent pas être effacées (l''accès à l''administration serait fermé).';
  end if;
  select array_remove(array_agg(distinct x), null) into v_captures from (
    select capture_profil as x from public.membres_prives where membre_id = m.id
    union all
    select details->>'capture' from public.demandes where membre_id = m.id and type = 'compte2') t;
  update public.membres_prives set nom_reel = null, date_naissance = null, genre = null, residence = null, province = null,
    zone = null, pays = null, comprend_mg = null, parle_mg = null, email = null, facebook = null, capture_profil = null,
    modifie_le = clock_timestamp()
  where membre_id = m.id;
  update public.demandes set details = details - 'capture' where membre_id = m.id and type = 'compte2';
  -- L'alias redevient le pseudo (déjà public) et les notifications reçues sont supprimées (Katana, 24/12/2026).
  update public.membres set donnees_effacees = true, alias = nom_gamer where id = m.id;
  delete from public.notifications where membre_id = m.id;
  update public.demandes set statut = 'acceptee', decide_le = clock_timestamp(), motif_decision = 'Données personnelles effacées' where id = d.id;
  insert into public.journal (type, objet, decision)
  values ('Données', coalesce('DFMM-' || m.matricule, m.id::text), 'Données personnelles effacées sur demande ; accès fermé');
  return jsonb_build_object('user_id', m.user_id, 'captures', coalesce(to_jsonb(v_captures), '[]'::jsonb));
end $function$;

create or replace function public.stockage_fichiers() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public.est_admin(), false) then raise exception 'Réservé à l''administrateur.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('dossier', bucket_id, 'nom', name, 'octets', coalesce((metadata ->> 'size')::bigint, 0))
                                    order by bucket_id, name), '[]'::jsonb)
            from storage.objects where bucket_id in ('captures', 'profils', 'affiches', 'clans', 'briefing-cartes'));
end $$;
revoke all on function public.stockage_fichiers() from public, anon;
grant execute on function public.stockage_fichiers() to authenticated;
