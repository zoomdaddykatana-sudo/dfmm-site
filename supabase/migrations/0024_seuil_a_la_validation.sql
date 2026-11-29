-- =====================================================================
-- LEAGUE UV — DFMM · Seuil de membres confirmés gardé à la validation · migration 0024
-- Décision de Katana du 29/11/2026 : le seuil de membres confirmés (réglage « seuil_membres_pct »)
-- monte petit à petit (0 % au début, puis 30 %, puis 50 %...). Un match validé garde le seuil
-- en vigueur le jour de sa validation : relever le réglage ne touche pas les matchs déjà validés.
-- Un match repassé en brouillon perd son seuil ; il prend celui du moment à sa nouvelle validation.
-- À exécuter UNE fois dans Supabase. Ne supprime rien : ajoute une colonne aux matchs,
-- la remplit pour les matchs déjà validés avec le réglage actuel, et met à jour decider_match.
-- =====================================================================
begin;

alter table public.matchs add column seuil_membres_pct int
  check (seuil_membres_pct is null or seuil_membres_pct between 0 and 100);
comment on column public.matchs.seuil_membres_pct is
  'Seuil de membres confirmés (%) en vigueur à la validation du match ; vide tant que le match n''est pas validé.';

-- Matchs déjà validés : seuil actuel du réglage (celui avec lequel Katana les a validés).
update public.matchs
   set seuil_membres_pct = (public.lire_param('seuil_membres_pct') #>> '{}')::int
 where statut = 'valide' and seuil_membres_pct is null;

-- decider_match : identique à la migration 0013, sauf le seuil noté à la validation et effacé au retour en brouillon.
create or replace function public.decider_match(p_match bigint, p_decision text, p_motif text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.matchs%rowtype; v_motif text := nullif(trim(coalesce(p_motif, '')), ''); n int; v_lib text; v_delai int; v_seuil int;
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
      if exists (select 1 from public.creneaux where id = m.creneau_id and statut <> 'annonce') then raise exception 'Le créneau de ce match libre est annulé.'; end if;
      v_delai := (public.lire_param('delai_capture_min') #>> '{}')::int;
      insert into public.registre (match_id, type, membre_id, detail)
        select m.id, 'capture_refusee', envoyeur_id, 'Hors délai : envoyée plus de ' || v_delai || ' min après l''heure de fin'
          from public.captures where match_id = m.id and statut = 'recue' and exception is null and envoyee_le > m.fin + make_interval(mins => v_delai);
      update public.captures set statut = 'refusee', motif = 'Hors délai'
       where match_id = m.id and statut = 'recue' and exception is null and envoyee_le > m.fin + make_interval(mins => v_delai);
    end if;
    select count(*) into n from public.captures where match_id = m.id and statut in ('recue', 'retenue');
    if n = 0 then
      if m.type = 'libre' then raise exception 'Aucune capture valable reçue à temps : refusez le match (motif : hors délai).'; end if;
      raise exception 'Ajoutez au moins une capture avant de valider.';
    end if;
    select count(*) into n from public.match_lignes where match_id = m.id;
    if n = 0 then raise exception 'Aucun joueur saisi.'; end if;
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

commit;
