-- =====================================================================
-- DFMM · Migration 0041 : lot 6 de l'audit de décembre 2026 (points 14, 18 et 19)
-- - Point 14 : decider_match refait lui-même le contrôle « sans exception » de l'écart entre les factions
--   (jamais plus de « ecart_factions_max » joueur(s) d'écart). L'heure de fin était déjà exigée.
--   Le reste de decider_match est identique à la migration 0031.
-- - Point 18 : ancienne fonction reserver_essai_inscription() sans paramètre retirée (plus appelée depuis la
--   migration 0018) ; RLS activée sur les 2 tables du schéma prive (aucun effet : elles ne sont lues que par
--   des fonctions dont postgres est propriétaire ; fait taire l'alerte du conseiller Supabase).
-- - Point 19 : 38 index sur les clés étrangères sans index ; clé primaire « id » sur equipe_compositions.
--   Les règles « permissives » en double et les 3 index jamais utilisés sont gardés (sans effet avec
--   40 membres ; les fusionner changerait les droits).
-- Ne supprime aucune donnée.
-- =====================================================================
begin;

-- ---------- Point 14 : écart des factions revérifié à la validation ----------
create or replace function public.decider_match(p_match bigint, p_decision text, p_motif text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.matchs%rowtype; v_motif text := nullif(trim(coalesce(p_motif, '')), ''); n int; v_lib text; v_delai int; v_seuil int;
        v_exc_delai boolean := false; v_h int; v_g int; v_ecart_max int;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  select * into m from public.matchs where id = p_match for update;
  if not found then raise exception 'Match introuvable.'; end if;
  if p_decision not in ('valider', 'attente', 'refuser', 'annuler', 'brouillon') then raise exception 'Décision inconnue.'; end if;
  if p_decision <> 'valider' and v_motif is null then raise exception 'Le motif est obligatoire.'; end if;

  if p_decision = 'valider' then
    if m.statut not in ('brouillon', 'attente') then raise exception 'Seul un brouillon ou un match en attente se valide.'; end if;
    if m.fin is null then raise exception 'Heure de fin du match manquante.'; end if;
    if m.type = 'libre' then
      if exists (select 1 from public.creneaux where id = m.creneau_id and statut <> 'annonce')
         and not exists (select 1 from public.matchs_exceptions where match_id = m.id and critere = 'creneau') then
        raise exception 'Le créneau de ce match libre est annulé.';
      end if;
      v_exc_delai := exists (select 1 from public.matchs_exceptions where match_id = m.id and critere = 'delai');
      v_delai := (public.lire_param('delai_capture_min') #>> '{}')::int;
      insert into public.registre (match_id, type, membre_id, detail)
        select m.id, 'capture_refusee', envoyeur_id, 'Hors délai : envoyée plus de ' || v_delai || ' min après l''heure de fin'
          from public.captures where match_id = m.id and statut = 'recue' and exception is null and not v_exc_delai and envoyee_le > m.fin + make_interval(mins => v_delai);
      update public.captures set statut = 'refusee', motif = 'Hors délai'
       where match_id = m.id and statut = 'recue' and exception is null and not v_exc_delai and envoyee_le > m.fin + make_interval(mins => v_delai);
    end if;
    select count(*) into n from public.captures where match_id = m.id and statut in ('recue', 'retenue');
    if n = 0 then
      if m.type = 'libre' then raise exception 'Aucune capture valable reçue à temps : refusez le match (motif : hors délai).'; end if;
      raise exception 'Ajoutez au moins une capture avant de valider.';
    end if;
    select count(*) into n from public.match_lignes where match_id = m.id;
    if n = 0 then raise exception 'Aucun joueur saisi.'; end if;
    -- Écart entre les factions : jamais plus de « ecart_factions_max » joueur(s), sans exception (lot 6 de l'audit).
    select count(*) filter (where faction = 'HAAVK'), count(*) filter (where faction = 'GTI') into v_h, v_g
      from public.match_lignes where match_id = m.id;
    v_ecart_max := coalesce((public.lire_param('ecart_factions_max') #>> '{}')::int, 1);
    if abs(v_h - v_g) > v_ecart_max then
      raise exception 'Écart d''effectif de % (HAAVK %, GTI %) : maximum %, sans exception possible. Corrigez les factions ou refusez le match.',
        abs(v_h - v_g), v_h, v_g, v_ecart_max;
    end if;
    v_seuil := (public.lire_param('seuil_membres_pct') #>> '{}')::int;
    update public.matchs set statut = 'valide', valide_le = clock_timestamp(), seuil_membres_pct = v_seuil, motif = null, modifie_le = now(),
           attente_decide_le = case when m.statut = 'attente' then clock_timestamp() else attente_decide_le end
    where id = m.id;
    insert into public.registre (match_id, type, detail)
      select m.id, 'capture_acceptee', 'Capture retenue' from public.captures where match_id = m.id and statut = 'recue';
    update public.captures set statut = 'retenue' where match_id = m.id and statut = 'recue';
    v_lib := 'Match validé (' || n || ' joueurs, seuil de membres confirmés ' || v_seuil || ' %)';
  elsif p_decision = 'attente' then
    if m.statut <> 'brouillon' then raise exception 'Seul un brouillon passe en attente.'; end if;
    update public.matchs set statut = 'attente', motif = v_motif, modifie_le = now() where id = m.id;
    insert into public.registre (match_id, type, detail) values (m.id, 'match_en_attente', v_motif);
    v_lib := 'Match mis en attente';
  elsif p_decision = 'refuser' then
    if m.statut not in ('brouillon', 'attente') then raise exception 'Seul un brouillon ou un match en attente se refuse.'; end if;
    update public.matchs set statut = 'refuse', motif = v_motif, modifie_le = now(),
           attente_decide_le = case when m.statut = 'attente' then clock_timestamp() else attente_decide_le end
    where id = m.id;
    insert into public.registre (match_id, type, detail)
      select m.id, 'capture_refusee', v_motif from public.captures where match_id = m.id and statut in ('recue', 'retenue');
    update public.captures set statut = 'refusee', motif = v_motif where match_id = m.id and statut in ('recue', 'retenue');
    v_lib := 'Match refusé (gardé, non compté)';
  elsif p_decision = 'annuler' then
    if m.statut = 'annule' then raise exception 'Ce match est déjà annulé.'; end if;
    update public.matchs set statut = 'annule', motif = v_motif, modifie_le = now() where id = m.id;
    v_lib := 'Match annulé pour tous';
  else
    if m.statut not in ('valide', 'refuse', 'annule', 'attente') then raise exception 'Ce match est déjà un brouillon.'; end if;
    update public.matchs set statut = 'brouillon', valide_le = null, seuil_membres_pct = null, motif = v_motif, modifie_le = now() where id = m.id;
    update public.captures set statut = 'recue', motif = null where match_id = m.id and statut in ('retenue', 'refusee');
    v_lib := 'Match repassé en brouillon (' || m.statut || ' avant)';
  end if;
  insert into public.registre (match_id, type, detail) values (m.id, 'decision', v_lib || coalesce(' — ' || v_motif, ''));
  insert into public.journal (type, objet, decision, motif) values ('Match', 'M-' || m.id, v_lib, v_motif);
end $$;

-- ---------- Point 18 : droits en trop ----------
drop function if exists public.reserver_essai_inscription();
alter table prive.equipe_config enable row level security;
alter table prive.rappels_config enable row level security;

-- ---------- Point 19 : index des clés étrangères ----------
create index if not exists agenda_equipes_chef_id_fk on public.agenda_equipes (chef_id);
create index if not exists agenda_rencontres_equipe_a_fk on public.agenda_rencontres (equipe_a);
create index if not exists agenda_rencontres_equipe_b_fk on public.agenda_rencontres (equipe_b);
create index if not exists agenda_rencontres_vainqueur_fk on public.agenda_rencontres (vainqueur);
create index if not exists captures_envoyeur_id_fk on public.captures (envoyeur_id);
create index if not exists captures_match_id_fk on public.captures (match_id);
create index if not exists comptes_jeu_membre_id_fk on public.comptes_jeu (membre_id);
create index if not exists comptes_periodes_compte_id_fk on public.comptes_periodes (compte_id);
create index if not exists contributions_membre_id_fk on public.contributions (membre_id);
create index if not exists convocations_membre_id_fk on public.convocations (membre_id);
create index if not exists creneaux_organisateur_id_fk on public.creneaux (organisateur_id);
create index if not exists creneaux_resp_gti_id_fk on public.creneaux (resp_gti_id);
create index if not exists creneaux_resp_haavk_id_fk on public.creneaux (resp_haavk_id);
create index if not exists creneaux_saison_id_fk on public.creneaux (saison_id);
create index if not exists discussions_groupes_agenda_evenement_id_fk on public.discussions_groupes (agenda_evenement_id);
create index if not exists discussions_groupes_equipe_match_id_fk on public.discussions_groupes (equipe_match_id);
create index if not exists discussions_lus_groupe_id_fk on public.discussions_lus (groupe_id);
create index if not exists dossiers_capture_retenue_id_fk on public.dossiers (capture_retenue_id);
create index if not exists equipe_compositions_joueur_id_fk on public.equipe_compositions (joueur_id);
create index if not exists equipe_demandes_joueur_id_fk on public.equipe_demandes (joueur_id);
create index if not exists equipe_pseudos_historique_joueur_id_fk on public.equipe_pseudos_historique (joueur_id);
create index if not exists lots_beneficiaire_id_fk on public.lots (beneficiaire_id);
create index if not exists lots_publication_id_fk on public.lots (publication_id);
create index if not exists match_lignes_compte_id_fk on public.match_lignes (compte_id);
create index if not exists messages_litige_membre_id_fk on public.messages_litige (membre_id);
create index if not exists messages_publication_id_fk on public.messages (publication_id);
create index if not exists notifications_membre_id_fk on public.notifications (membre_id);
create index if not exists parametres_historique_cle_fk on public.parametres_historique (cle);
create index if not exists participations_membre_id_fk on public.participations (membre_id);
create index if not exists periodes_membre_id_fk on public.periodes (membre_id);
create index if not exists pseudos_historique_compte_id_fk on public.pseudos_historique (compte_id);
create index if not exists registre_membre_id_fk on public.registre (membre_id);
create index if not exists salles_saisi_par_fk on public.salles (saisi_par);
create index if not exists sanctions_compte_actif_id_fk on public.sanctions (compte_actif_id);
create index if not exists sanctions_dossier_id_fk on public.sanctions (dossier_id);
create index if not exists sanctions_match_id_fk on public.sanctions (match_id);
create index if not exists volsever_appels_compte_id_fk on public.volsever_appels (compte_id);
create index if not exists volsever_appels_equipe_joueur_id_fk on public.volsever_appels (equipe_joueur_id);

-- Clé primaire sur equipe_compositions (seule table sans clé primaire).
alter table public.equipe_compositions add column id bigint generated always as identity primary key;

commit;
