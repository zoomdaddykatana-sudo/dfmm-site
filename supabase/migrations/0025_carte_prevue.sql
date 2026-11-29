-- =====================================================================
-- LEAGUE UV — DFMM · Carte prévue des matchs libres · migration 0025
-- Décision de Katana du 29/11/2026 : à la déclaration d'un match libre, l'organisateur choisit
-- obligatoirement une « carte prévue » dans une liste (cartes du salon personnalisé, mode Guerre,
-- réglage « cartes_matchs_libres », modifiable dans Administration > Paramètres > Matchs). Il peut la
-- changer lui-même jusqu'à l'heure de début, sans nouvelle notification ; Katana aussi, tant que le
-- match libre n'est ni annulé, ni refusé, ni validé. Le jour du match, la carte jouée peut être
-- différente (cartes disponibles pour les joueurs présents) : la carte du match reste celle de la
-- capture. Carte prévue affichée dans les listes et dans les rappels sur les téléphones.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- Ne supprime rien : ajoute un réglage, une colonne et une fonction ; remplace 4 fonctions
-- (déclaration, listes des matchs libres, prochains événements, rappels dus) par leur version avec la
-- carte prévue. Les matchs libres déjà déclarés gardent une carte prévue vide.
-- =====================================================================
begin;

-- ---------- Réglage (Administration > Paramètres > Matchs) ----------
insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('cartes_matchs_libres', '"Accident de train, Ascension, Colisée, Craqué, Cyclone, Faille, Le Mog, Ligne de tranchées, Monument, Port Zénith, Réplique, Seuil"', 'texte',
   'Cartes au choix pour la carte prévue d''un match libre (séparées par des virgules)', 'Matchs', 7);

-- ---------- Carte prévue d'un match libre ----------
alter table public.creneaux add column carte_prevue text
  check (carte_prevue is null or char_length(carte_prevue) between 1 and 60);

-- Liste des cartes au choix (dans l'ordre du réglage, sans les vides).
create function public.liste_cartes_libres() returns text[]
language sql stable security definer set search_path = ''
as $$ select coalesce(array_agg(trim(x) order by n) filter (where trim(x) <> ''), '{}')
      from unnest(string_to_array(public.lire_param('cartes_matchs_libres') #>> '{}', ',')) with ordinality as t(x, n) $$;

-- ---------- Déclaration : carte prévue obligatoire, choisie dans la liste ----------
-- p : {debut (date et heure avec fuseau), carte (carte prévue), resp_haavk (matricule), resp_gti (matricule)}
create or replace function public.declarer_match_libre(p jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare m public.membres%rowtype; s public.saisons%rowtype; v_debut timestamptz; v_h bigint; v_g bigint; v_delai int;
        v_bloques text[] := '{}'; v_champs text[] := '{}'; v_id bigint; v_match bigint; v_jour date;
        v_carte text := nullif(trim(coalesce(p->>'carte', '')), '');
begin
  m := public.mon_membre_actif();
  if coalesce(public.lire_param('matchs_libres_ouverts'), 'false'::jsonb) <> 'true'::jsonb then
    raise exception 'Les matchs libres ne sont pas encore ouverts.';
  end if;
  select * into s from public.saisons where active;
  if not found then raise exception 'Aucune saison en cours.'; end if;
  v_debut := nullif(p->>'debut', '')::timestamptz;
  if v_debut is null then raise exception 'Indiquez la date et l''heure de début.'; end if;
  v_delai := (public.lire_param('delai_declaration_h') #>> '{}')::int;
  if v_debut < clock_timestamp() + make_interval(hours => v_delai) then
    raise exception 'Un match libre se déclare au moins % h avant l''heure de début.', v_delai;
  end if;
  v_jour := (v_debut at time zone 'Indian/Antananarivo')::date;
  if v_jour < s.debut or v_jour > s.fin then raise exception 'Cette date est en dehors de la saison en cours.'; end if;
  if v_carte is null then raise exception 'Choisissez la carte prévue.'; end if;
  if not (v_carte = any(public.liste_cartes_libres())) then raise exception 'Carte prévue inconnue : choisissez-la dans la liste.'; end if;
  select id into v_h from public.membres where matricule = nullif(p->>'resp_haavk', '')::int;
  if v_h is null then raise exception 'Responsable HAAVK : matricule introuvable.'; end if;
  select id into v_g from public.membres where matricule = nullif(p->>'resp_gti', '')::int;
  if v_g is null then raise exception 'Responsable GTI : matricule introuvable.'; end if;
  if not public.autorise_libre(m.id, s.id, v_debut) then v_bloques := v_bloques || ('organisateur DFMM-' || m.matricule); v_champs := v_champs || 'organisateur'::text; end if;
  if not public.autorise_libre(v_h, s.id, v_debut) then v_bloques := v_bloques || ('responsable HAAVK DFMM-' || (p->>'resp_haavk')); v_champs := v_champs || 'resp_haavk'::text; end if;
  if not public.autorise_libre(v_g, s.id, v_debut) then v_bloques := v_bloques || ('responsable GTI DFMM-' || (p->>'resp_gti')); v_champs := v_champs || 'resp_gti'::text; end if;
  if cardinality(v_champs) > 0 then
    insert into public.creneaux (saison_id, organisateur_id, resp_haavk_id, resp_gti_id, debut, carte_prevue, statut, retenu_motif)
    values (s.id, m.id, v_h, v_g, v_debut, v_carte, 'retenu', 'Matricule non autorisé : ' || array_to_string(v_bloques, ', ')) returning id into v_id;
    insert into public.journal (type, objet, decision) values ('Match libre', 'L-' || v_id, 'Demande retenue (matricule non autorisé) : à traiter');
    return jsonb_build_object('id', v_id, 'statut', 'retenu', 'champs', to_jsonb(v_champs));
  end if;
  insert into public.creneaux (saison_id, organisateur_id, resp_haavk_id, resp_gti_id, debut, carte_prevue)
  values (s.id, m.id, v_h, v_g, v_debut, v_carte) returning id into v_id;
  v_match := public.creer_match_libre(v_id);
  insert into public.journal (type, objet, decision) values ('Match libre', 'L-' || v_id, 'Match libre enregistré (M-' || v_match || ') par DFMM-' || m.matricule);
  return jsonb_build_object('id', v_id, 'statut', 'annonce', 'match', v_match);
end $$;

-- ---------- Changer la carte prévue ----------
-- L'organisateur jusqu'à l'heure de début ; Katana tant que le match libre est annoncé ou retenu (et non
-- validé). Aucune notification ; le changement est noté au journal.
create function public.modifier_carte_prevue(p_creneau bigint, p_carte text) returns void
language plpgsql security definer set search_path = ''
as $$
declare c public.creneaux%rowtype; v_admin boolean := (select public.est_admin()); v_carte text := nullif(trim(coalesce(p_carte, '')), '');
begin
  select * into c from public.creneaux where id = p_creneau for update;
  if not found then raise exception 'Match libre introuvable.'; end if;
  if c.statut not in ('annonce', 'retenu') then raise exception 'Ce match libre est annulé ou refusé : la carte prévue ne se change plus.'; end if;
  if not v_admin then
    if c.organisateur_id <> (public.mon_membre_actif()).id then raise exception 'Seul l''organisateur peut changer la carte prévue.'; end if;
    if clock_timestamp() >= c.debut then raise exception 'L''heure de début est passée : la carte prévue ne se change plus.'; end if;
  end if;
  if exists (select 1 from public.matchs where creneau_id = c.id and statut = 'valide') then
    raise exception 'Ce match est déjà validé : la carte prévue ne se change plus.';
  end if;
  if v_carte is null then raise exception 'Choisissez la carte prévue.'; end if;
  if not (v_carte = any(public.liste_cartes_libres())) then raise exception 'Carte prévue inconnue : choisissez-la dans la liste.'; end if;
  if v_carte is not distinct from c.carte_prevue then return; end if;
  update public.creneaux set carte_prevue = v_carte where id = c.id;
  insert into public.journal (type, objet, decision) values ('Match libre', 'L-' || c.id,
    'Carte prévue changée par ' || case when v_admin then 'Katana' else 'l''organisateur' end || ' : '
    || coalesce(c.carte_prevue, '—') || ' → ' || v_carte);
end $$;

-- ---------- Listes : carte prévue ajoutée ----------
create or replace function public.liste_matchs_libres() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_m bigint := public.mon_membre_lecteur();
begin
  if v_m is null then raise exception 'Réservé aux membres.'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'debut', c.debut, 'fin_envoi', public.fin_envoi_captures(c.debut),
      'statut', c.statut, 'carte_prevue', c.carte_prevue,
      'organisateur', jsonb_build_object('matricule', o.matricule, 'nom_gamer', o.nom_gamer),
      'haavk', jsonb_build_object('matricule', h.matricule, 'nom_gamer', h.nom_gamer),
      'gti', jsonb_build_object('matricule', g.matricule, 'nom_gamer', g.nom_gamer),
      'moi_organisateur', c.organisateur_id = v_m, 'moi_haavk', c.resp_haavk_id = v_m, 'moi_gti', c.resp_gti_id = v_m,
      'match_id', mt.id, 'match_statut', mt.statut,
      'peut_envoyer', mt.id is not null and public.envoyeur_autorise(mt.id, v_m),
      'mes_captures', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'partie', x.partie, 'envoyee_le', x.envoyee_le, 'statut', x.statut) order by x.id)
                                  from public.captures x where x.match_id = mt.id and x.envoyeur_id = v_m and x.statut <> 'annulee'), '[]'::jsonb)
    ) order by c.debut desc)
    from public.creneaux c
    join public.membres o on o.id = c.organisateur_id join public.membres h on h.id = c.resp_haavk_id join public.membres g on g.id = c.resp_gti_id
    left join public.matchs mt on mt.creneau_id = c.id
    where c.debut > clock_timestamp() - interval '7 days'
      and (c.statut = 'annonce' or (c.statut = 'annule' and c.debut > clock_timestamp()) or c.organisateur_id = v_m
           or (c.statut = 'annule' and v_m in (c.resp_haavk_id, c.resp_gti_id)))
  ), '[]'::jsonb);
end $$;

create or replace function public.prochains_evenements() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_m bigint := public.mon_membre_lecteur(); v_admin boolean := (select public.est_admin());
        v_code boolean; v_actif bigint; v_plage interval := public.plage_fin(); v_n int; v_res jsonb;
begin
  if v_m is null and not v_admin then raise exception 'Réservé aux membres.'; end if;
  perform public.calendrier_preparer();
  v_code := public.voit_code_salle();
  select m.id into v_actif from public.membres m where m.id = v_m and m.statut = 'actif' and not public.est_suspendu(m.id, clock_timestamp());
  v_n := greatest(1, coalesce((public.lire_param('calendrier_dates_affichees') #>> '{}')::int, 4)) + 2;
  select jsonb_build_object(
    'maintenant', clock_timestamp(),
    'voit_code', v_code,
    'peut_participer', v_actif is not null,
    'admin', v_admin,
    'rotation', to_jsonb(public.liste_cartes()),
    'cartes_libres', to_jsonb(public.liste_cartes_libres()),
    'heure', public.lire_param('calendrier_heure'),
    'salle_ouverture_min', public.lire_param('salle_ouverture_min'),
    'jours', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', j.id, 'jour', j.jour, 'debut', j.debut, 'fin_plage', j.debut + v_plage,
        'carte', case when j.statut = 'annule' then null else j.carte end, 'statut', j.statut, 'motif', j.motif,
        'reporte_de', (select case when p.statut = 'reporte' then p.jour end from public.jours_match p
                       where p.jour < j.jour and p.statut <> 'annule' order by p.jour desc limit 1),
        'participants', (select count(*) from public.participations x where x.jour_id = j.id),
        'moi', v_m is not null and exists (select 1 from public.participations x where x.jour_id = j.id and x.membre_id = v_m),
        'noms', case when v_admin then coalesce((select jsonb_agg(jsonb_build_object('matricule', mb.matricule, 'nom_gamer', mb.nom_gamer) order by x.cree_le)
                                                 from public.participations x join public.membres mb on mb.id = x.membre_id where x.jour_id = j.id), '[]'::jsonb) end,
        'code', case when v_code and j.statut = 'prevu' and clock_timestamp() < j.debut + v_plage then s.code end,
        'mot_de_passe', case when v_code and j.statut = 'prevu' and clock_timestamp() < j.debut + v_plage then s.mot_de_passe end,
        'salle_saisie', s.id is not null and j.statut = 'prevu' and clock_timestamp() < j.debut + v_plage
      ) order by j.jour)
      from (select * from public.jours_match where debut + v_plage > clock_timestamp() order by jour limit v_n) j
      left join public.salles s on s.jour_id = j.id), '[]'::jsonb),
    'libres', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'debut', c.debut, 'fin_plage', c.debut + v_plage, 'carte_prevue', c.carte_prevue,
        'organisateur', jsonb_build_object('matricule', o.matricule, 'nom_gamer', o.nom_gamer),
        'haavk', jsonb_build_object('matricule', h.matricule, 'nom_gamer', h.nom_gamer),
        'gti', jsonb_build_object('matricule', g.matricule, 'nom_gamer', g.nom_gamer),
        'moi_organisateur', v_m is not null and c.organisateur_id = v_m,
        'code', case when v_code or (v_actif is not null and c.organisateur_id = v_actif) then s.code end,
        'mot_de_passe', case when v_code or (v_actif is not null and c.organisateur_id = v_actif) then s.mot_de_passe end,
        'salle_saisie', s.id is not null
      ) order by c.debut)
      from public.creneaux c
      join public.membres o on o.id = c.organisateur_id join public.membres h on h.id = c.resp_haavk_id join public.membres g on g.id = c.resp_gti_id
      left join public.salles s on s.creneau_id = c.id
      where c.statut = 'annonce' and c.debut + v_plage > clock_timestamp()), '[]'::jsonb),
    'evenements', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'titre', e.titre, 'description', e.description, 'debut', e.debut, 'fin', e.fin) order by e.debut)
      from public.evenements e
      where e.retire_le is null and coalesce(e.fin, e.debut + interval '1 day') > clock_timestamp()), '[]'::jsonb)
  ) into v_res;
  return v_res;
end $$;

-- ---------- Rappels sur les téléphones : « carte prévue : … » à la place de « carte au choix de l'organisateur » ----------
create or replace function public.rappels_dus()
returns table (cle text, cible text, user_id uuid, titre text, texte text, expire timestamptz, tag text)
language sql stable security definer set search_path = ''
as $$
with p as (
  select clock_timestamp() t, public.rappel_min('rappel_avant_katana_min', 35) ak, public.rappel_min('rappel_avant_libre_min', 30) al,
         public.rappel_min('salle_ouverture_min', 15) ouv, public.plage_fin() plage
),
j as (
  select j.*, public.rappel_matin(j.jour) matin from public.jours_match j, p
   where j.debut > p.t - p.plage - interval '1 hour' and j.debut < p.t + interval '2 days'
),
c as (
  select c.*, public.rappel_matin((c.debut at time zone 'Indian/Antananarivo')::date) matin, o.nom_gamer org
    from public.creneaux c join public.membres o on o.id = c.organisateur_id, p
   where c.debut > p.t - p.plage - interval '1 hour' and c.debut < p.t + interval '2 days'
),
tout as (
  -- Match du calendrier : le matin
  select 'j' || j.id || ':matin' cle, 'tous' cible, null::uuid user_id, 'LEAGUE UV — match aujourd''hui' titre,
         'Début à ' || public.rappel_h(j.debut) || ' · carte ' || coalesce(j.carte, '—') || ' · salle ouverte à '
           || public.rappel_h(j.debut - p.ouv) || '.' texte, j.debut expire, 'j' || j.id tag
    from j, p where j.statut = 'prevu' and p.t >= j.matin and p.t < j.debut - p.ak
  union all
  -- Match du calendrier : avant le début
  select 'j' || j.id || ':avant', 'tous', null, 'LEAGUE UV — match à ' || public.rappel_h(j.debut),
         'Carte ' || coalesce(j.carte, '—') || ' · salle ouverte à ' || public.rappel_h(j.debut - p.ouv)
           || '. Le code de la salle sera sur le site, dans « Prochains événements ».', j.debut + interval '15 minutes', 'j' || j.id
    from j, p where j.statut = 'prevu' and p.t >= j.debut - p.ak and p.t < j.debut
  union all
  -- Match du calendrier reporté ou annulé : le jour du match (dès le matin, ou dès la décision)
  select 'j' || j.id || ':' || j.statut, 'tous', null,
         case when j.statut = 'reporte' then 'LEAGUE UV — match reporté' else 'LEAGUE UV — match annulé' end,
         case when j.statut = 'reporte'
              then 'Le match d''aujourd''hui (' || public.rappel_h(j.debut) || ') est reporté' || coalesce(' (' || j.motif || ')', '')
                   || ' : la carte ' || coalesce(j.carte, '—') || ' passe au match suivant.'
              else 'Pas de match LEAGUE UV aujourd''hui : le match de ' || public.rappel_h(j.debut) || ' est annulé'
                   || coalesce(' (' || j.motif || ')', '') || '.' end,
         j.debut + p.plage, 'j' || j.id
    from j, p where j.statut in ('reporte', 'annule') and p.t >= greatest(j.matin, coalesce(j.modifie_le, j.cree_le)) and p.t < j.debut + p.plage
  union all
  -- Match du calendrier : code de la salle enregistré (1 minute après la saisie, pas avant le matin du match)
  select 'j' || j.id || ':code:' || floor(extract(epoch from s.modifie_le))::bigint, 'code', null,
         case when exists (select 1 from public.rappels_envoyes r where r.cle like 'j' || j.id || ':code:%')
              then 'LEAGUE UV — code de la salle modifié' else 'LEAGUE UV — code de la salle disponible' end,
         'Match de ' || public.rappel_h(j.debut) || ' · carte ' || coalesce(j.carte, '—')
           || '. Ouvrez « Prochains événements » sur le site pour voir le code et le mot de passe.', j.debut + p.plage, 'j' || j.id
    from j join public.salles s on s.jour_id = j.id, p
   where j.statut = 'prevu' and p.t >= greatest(s.modifie_le + interval '1 minute', j.matin) and p.t < j.debut + p.plage
  union all
  -- Match libre : le matin (ou dès l'annonce si elle est faite après)
  select 'c' || c.id || ':matin', 'tous', null, 'LEAGUE UV — match libre aujourd''hui',
         'Début à ' || public.rappel_h(c.debut) || ' · organisé par ' || c.org || ' · carte prévue : ' || coalesce(c.carte_prevue, 'au choix de l''organisateur') || '.', c.debut, 'c' || c.id
    from c, p where c.statut = 'annonce' and p.t >= greatest(c.matin, coalesce(c.decide_le, c.cree_le)) and p.t < c.debut - p.al
  union all
  -- Match libre : avant le début
  select 'c' || c.id || ':avant', 'tous', null, 'LEAGUE UV — match libre à ' || public.rappel_h(c.debut),
         'Organisé par ' || c.org || ' · carte prévue : ' || coalesce(c.carte_prevue, 'au choix de l''organisateur') || '. Le code de la salle sera sur le site, dans « Prochains événements ».', c.debut + interval '15 minutes', 'c' || c.id
    from c, p where c.statut = 'annonce' and p.t >= c.debut - p.al and p.t < c.debut
  union all
  -- Match libre annulé après un rappel
  select 'c' || c.id || ':annule', 'tous', null, 'LEAGUE UV — match libre annulé',
         'Le match libre de ' || public.rappel_h(c.debut) || ' (organisé par ' || c.org || ') est annulé.', c.debut + p.plage, 'c' || c.id
    from c, p where c.statut = 'annule' and p.t < c.debut + p.plage
     and exists (select 1 from public.rappels_envoyes r where r.cle in ('c' || c.id || ':matin', 'c' || c.id || ':avant'))
  union all
  -- Match libre : code de la salle enregistré
  select 'c' || c.id || ':code:' || floor(extract(epoch from s.modifie_le))::bigint, 'code', null,
         case when exists (select 1 from public.rappels_envoyes r where r.cle like 'c' || c.id || ':code:%')
              then 'LEAGUE UV — code de la salle modifié' else 'LEAGUE UV — code de la salle disponible' end,
         'Match libre de ' || public.rappel_h(c.debut) || ' (organisé par ' || c.org
           || '). Ouvrez « Prochains événements » sur le site pour voir le code et le mot de passe.', c.debut + p.plage, 'c' || c.id
    from c join public.salles s on s.creneau_id = c.id, p
   where c.statut = 'annonce' and p.t >= greatest(s.modifie_le + interval '1 minute', c.matin) and p.t < c.debut + p.plage
  union all
  -- Essai demandé par un membre ou Katana
  select 'essai:' || e.user_id || ':' || floor(extract(epoch from e.demande_le))::bigint, 'essai', e.user_id, 'LEAGUE UV — essai',
         'Les rappels fonctionnent sur ce téléphone.', e.demande_le + interval '1 hour', 'essai'
    from public.rappels_essais e, p where (e.envoye_le is null or e.envoye_le < e.demande_le) and e.demande_le > p.t - interval '1 hour'
)
select * from tout where not exists (select 1 from public.rappels_envoyes r where r.cle = tout.cle)
$$;

revoke all on function public.liste_cartes_libres(), public.modifier_carte_prevue(bigint, text) from public, anon;
grant execute on function public.liste_cartes_libres(), public.modifier_carte_prevue(bigint, text) to authenticated;
grant execute on function public.liste_cartes_libres() to service_role;

commit;
