-- =====================================================================
-- DFMM · Rencontres en vrai · migration 0042
-- Étape 5 de « DFMM Community » (demande de Katana du 13/12/2026 « on passe à l'étape 5 des rencontres » ;
-- maquette « Maquette plateforme DFMM », écran Rencontres ; page « Structure » : « Fêtes et rencontres en présentiel.
-- Date, lieu, inscription, nombre de places »).
--   - nouvelle activité « rencontre » dans l'agenda (même table agenda_evenements que Extraction et Détonation) ;
--   - Katana seul publie, modifie et annule (inchangé : écriture directe réservée à l'administrateur) ;
--   - lieu (visible par tous), adresse exacte (Katana et les inscrits seulement), participation (prix ou « Gratuit »),
--     nombre de places facultatif (2 à 500 personnes) ;
--   - « Je viens » : membres actifs non suspendus (même règle que « Je participe »), refusé quand c'est complet ;
--   - lieu ou adresse changés par Katana : les inscrits sont prévenus (comme pour un changement d'heure) ;
--   - le reste est déjà en place : annulation et retrait prévenus, groupe de discussion temporaire, inscriptions
--     supprimées après agenda_conservation_jours, effacement des données d'un membre.
-- Aucune donnée existante n'est modifiée ni supprimée. Aucune nouvelle table.
-- =====================================================================
begin;

-- ---------- Nouvelles colonnes et contraintes ----------
alter table public.agenda_evenements
  add column lieu          text,   -- ville, quartier, nom de l'endroit : visible par tous
  add column adresse       text,   -- adresse exacte : Katana et les inscrits seulement (voir agenda_public)
  add column participation text;   -- prix ou « Gratuit »

alter table public.agenda_evenements
  drop constraint agenda_evenements_activite_check,
  drop constraint agenda_evenements_type_check,
  drop constraint agenda_evenements_check,
  drop constraint agenda_evenements_check1,
  drop constraint agenda_evenements_places_check;
alter table public.agenda_evenements
  add constraint agenda_evenements_activite_check check (activite in ('extraction', 'detonation', 'rencontre')),
  add constraint agenda_evenements_type_check check (type in ('rendez_vous', 'soiree', 'tournoi', 'rencontre')),
  add constraint agenda_evenements_check check ((activite = 'extraction' and type = 'rendez_vous')
    or (activite = 'detonation' and type in ('soiree', 'tournoi')) or (activite = 'rencontre' and type = 'rencontre')),
  add constraint agenda_evenements_check1 check (type in ('soiree', 'rencontre') or taille_equipe is not null),
  -- Tournoi : 2 à 64 équipes (inchangé) ; rencontre : 2 à 500 personnes.
  add constraint agenda_evenements_places_check check (places between 2 and 500 and (type <> 'tournoi' or places <= 64)),
  add constraint agenda_evenements_rencontre_check check (type <> 'rencontre' or taille_equipe is null);

-- Longueurs des textes : les 3 nouveaux champs comptés comme les autres textes courts.
create or replace function public.agenda_longueurs() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'agenda_evenements' then
    perform public.verifier_longueur(new.titre, 'court', 'titre');
    perform public.verifier_longueur(new.carte, 'court', 'carte');
    perform public.verifier_longueur(new.parametres, 'court', 'paramètres');
    perform public.verifier_longueur(new.format, 'court', 'format');
    perform public.verifier_longueur(new.description, 'long', 'description');
    perform public.verifier_longueur(new.motif_retrait, 'court', 'motif');
    perform public.verifier_longueur(new.lieu, 'court', 'lieu');
    perform public.verifier_longueur(new.adresse, 'court', 'adresse');
    perform public.verifier_longueur(new.participation, 'court', 'participation');
  elsif tg_table_name = 'agenda_equipes' then
    perform public.verifier_longueur(new.nom, 'court', 'nom de l''équipe');
  elsif tg_table_name = 'agenda_rencontres' then
    perform public.verifier_longueur(new.score, 'court', 'score');
  end if;
  return new;
end $$;

-- ---------- « Je viens » : refusé quand toutes les places sont prises (verrou de la migration 0040 gardé) ----------
create or replace function public.agenda_participer(p_evt bigint, p_oui boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; e public.agenda_evenements%rowtype;
begin
  m := public.mon_membre_actif();
  perform public.agenda_verrou(p_evt);
  e := public.agenda_evt_ouvert(p_evt);
  if p_oui then
    if e.type = 'tournoi' then raise exception 'Tournoi : inscrivez une équipe ou rejoignez-en une.'; end if;
    if exists (select 1 from public.agenda_inscrits where evenement_id = e.id and membre_id = m.id) then return; end if;
    if e.places is not null and (select count(*) from public.agenda_inscrits where evenement_id = e.id) >= e.places then
      raise exception 'C''est complet (% places).', e.places;
    end if;
    insert into public.agenda_inscrits (evenement_id, membre_id) values (e.id, m.id) on conflict do nothing;
  else
    perform public.agenda_depart(e.id, m.id);
    delete from public.agenda_inscrits where evenement_id = e.id and membre_id = m.id;
  end if;
end $$;

-- ---------- Lecture publique : lieu, participation, adresse (inscrits et Katana) ----------
create or replace function public.agenda_public() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_m public.membres%rowtype; v_adm boolean := coalesce((select public.est_admin()), false); v_peut boolean := false;
begin
  select * into v_m from public.membres where user_id = (select auth.uid());
  if found and v_m.statut = 'actif' and not public.est_suspendu(v_m.id, clock_timestamp()) then v_peut := true; end if;
  return jsonb_build_object(
    'maintenant', clock_timestamp(), 'admin', v_adm, 'peut_participer', v_peut,
    'evenements', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'activite', e.activite, 'type', e.type, 'titre', e.titre, 'debut', e.debut, 'rdv_min', e.rdv_min,
        'carte', e.carte, 'parametres', e.parametres, 'format', e.format, 'description', e.description,
        'lieu', e.lieu, 'participation', e.participation,
        -- Adresse exacte d'une rencontre : Katana et les inscrits seulement ; les autres savent seulement qu'elle existe.
        'adresse', case when v_adm or (v_m.id is not null and exists (select 1 from public.agenda_inscrits i where i.evenement_id = e.id and i.membre_id = v_m.id))
                        then e.adresse end,
        'adresse_cachee', e.adresse is not null and not (v_adm or (v_m.id is not null and exists (select 1 from public.agenda_inscrits i where i.evenement_id = e.id and i.membre_id = v_m.id))),
        'taille_equipe', e.taille_equipe, 'places', e.places, 'inscription_fin', e.inscription_fin,
        'inscriptions', e.inscriptions, 'ouvert', public.agenda_ouvert(e), 'retire_le', e.retire_le, 'motif_retrait', e.motif_retrait,
        'nb_inscrits', (select count(*) from public.agenda_inscrits i where i.evenement_id = e.id),
        'moi_inscrit', v_m.id is not null and exists (select 1 from public.agenda_inscrits i where i.evenement_id = e.id and i.membre_id = v_m.id),
        'mon_equipe', (select i.equipe_id from public.agenda_inscrits i where i.evenement_id = e.id and i.membre_id = v_m.id),
        'equipes', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'nom', q.nom, 'chef_moi', v_m.id is not null and q.chef_id = v_m.id,
            'membres', coalesce((select jsonb_agg(jsonb_build_object('nom_gamer', m.nom_gamer, 'matricule', m.matricule, 'chef', m.id = q.chef_id)
                                   order by i.cree_le, m.id)
                                 from public.agenda_inscrits i join public.membres m on m.id = i.membre_id where i.equipe_id = q.id), '[]'))
            order by q.cree_le, q.id) from public.agenda_equipes q where q.evenement_id = e.id), '[]'),
        'sans_equipe', (select count(*) from public.agenda_inscrits i where i.evenement_id = e.id and i.equipe_id is null),
        'rencontres', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'tour', r.tour, 'ordre', r.ordre,
            'a', r.equipe_a, 'b', r.equipe_b, 'vainqueur', r.vainqueur, 'score', r.score) order by r.tour, r.ordre)
            from public.agenda_rencontres r where r.evenement_id = e.id), '[]'),
        'inscrits', case when v_adm then coalesce((select jsonb_agg(jsonb_build_object('membre_id', m.id, 'nom_gamer', m.nom_gamer,
            'matricule', m.matricule, 'equipe_id', i.equipe_id) order by i.cree_le, m.id)
            from public.agenda_inscrits i join public.membres m on m.id = i.membre_id where i.evenement_id = e.id), '[]') end
      ) order by e.debut, e.id)
      from public.agenda_evenements e
      where e.debut > clock_timestamp() - interval '7 days'
        and (e.retire_le is null or (v_adm and e.retire_le > clock_timestamp() - interval '7 days'))), '[]'));
end $$;

-- ---------- Lieu ou adresse changés par Katana : les inscrits sont prévenus ----------
create function public.agenda_lieu_notifier() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.notifier(i.membre_id, 'Le lieu de « ' || new.titre || ' » ('
      || to_char(new.debut at time zone 'Indian/Antananarivo', 'DD/MM à HH24"h"MI')
      || ') a changé : voyez la page de l''événement dans l''Agenda.')
    from public.agenda_inscrits i where i.evenement_id = new.id;
  return new;
end $$;
create trigger agenda_lieu after update of lieu, adresse on public.agenda_evenements
  for each row when ((new.lieu is distinct from old.lieu or new.adresse is distinct from old.adresse) and new.retire_le is null)
  execute function public.agenda_lieu_notifier();
revoke all on function public.agenda_lieu_notifier() from public, anon, authenticated;

commit;
