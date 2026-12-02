-- =====================================================================
-- LEAGUE UV — DFMM · Exceptions sur les contrôles d'un match · migration 0031
-- Décision de Katana du 02/12/2026 : dans l'éditeur d'un match, chaque ligne des vérifications a un bouton
-- « Exception » (sauf l'heure de fin et l'écart entre les factions, « sans exception » confirmé par Katana) ; un motif est obligatoire ; la ligne ne bloque plus la validation ; « Annuler l'exception » revient
-- en arrière. Seul l'administrateur voit les exceptions et leurs motifs (rien n'est public).
-- Cause : l'historique du jeu montre l'heure de DÉBUT du match, pas celle de fin ; une capture envoyée
-- normalement paraissait donc en retard.
-- Contenu :
--   1. table matchs_exceptions (un motif par match et par critère), lisible par l'administrateur seul ;
--   2. poser_exception_match / retirer_exception_match (administrateur, brouillon ou match en attente seulement,
--      chaque geste noté dans le journal) ;
--   3. decider_match : identique à la migration 0024, sauf qu'une exception « delai » empêche le refus
--      automatique des captures en retard d'un match libre, et une exception « creneau » accepte un créneau annulé.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- Ne supprime rien : ajoute 1 table et 2 fonctions, remplace decider_match.
-- =====================================================================
begin;

create table public.matchs_exceptions (
  id       bigint generated always as identity primary key,
  match_id bigint not null references public.matchs (id) on delete cascade,
  critere  text not null check (critere ~ '^[a-z_]{1,40}$' and critere not in ('fin', 'ecart')),
  motif    text not null check (length(trim(motif)) between 1 and 1000),
  cree_le  timestamptz not null default now(),
  cree_par uuid default auth.uid(),
  unique (match_id, critere)
);
alter table public.matchs_exceptions enable row level security;
revoke all on public.matchs_exceptions from anon, authenticated;
grant select on public.matchs_exceptions to authenticated;
create policy "admin lit" on public.matchs_exceptions for select to authenticated using ((select public.est_admin()));
grant select, insert, update, delete on public.matchs_exceptions to service_role;

-- Pose (ou remplace) l'exception d'un critère. L'heure de fin (elle sert à tous les calculs) et l'écart entre les factions
-- (« jamais plus d'un joueur d'écart, sans exception ») ne peuvent pas en recevoir.
create function public.poser_exception_match(p_match bigint, p_critere text, p_motif text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_st text; v_motif text := nullif(trim(coalesce(p_motif, '')), ''); v_c text := trim(coalesce(p_critere, ''));
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  select statut into v_st from public.matchs where id = p_match for update;
  if v_st is null then raise exception 'Match introuvable.'; end if;
  if v_st not in ('brouillon', 'attente') then raise exception 'Exception possible seulement sur un brouillon ou un match en attente.'; end if;
  if v_c !~ '^[a-z_]{1,40}$' then raise exception 'Critère inconnu.'; end if;
  if v_c = 'fin' then raise exception 'L''heure de fin ne peut pas recevoir d''exception : corrigez-la.'; end if;
  if v_c = 'ecart' then raise exception 'L''écart entre les factions ne peut pas recevoir d''exception (jamais plus d''un joueur d''écart).'; end if;
  if v_motif is null then raise exception 'Le motif est obligatoire.'; end if;
  if length(v_motif) > 1000 then raise exception 'Motif trop long (1000 caractères au plus).'; end if;
  insert into public.matchs_exceptions (match_id, critere, motif) values (p_match, v_c, v_motif)
    on conflict (match_id, critere) do update set motif = excluded.motif, cree_le = now(), cree_par = auth.uid();
  insert into public.journal (type, objet, decision, motif) values ('Match', 'M-' || p_match, 'Exception accordée : ' || v_c, v_motif);
end $$;

-- Retire l'exception d'un critère.
create function public.retirer_exception_match(p_match bigint, p_critere text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_st text; v_motif text;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  select statut into v_st from public.matchs where id = p_match for update;
  if v_st is null then raise exception 'Match introuvable.'; end if;
  if v_st not in ('brouillon', 'attente') then raise exception 'Exception modifiable seulement sur un brouillon ou un match en attente.'; end if;
  delete from public.matchs_exceptions where match_id = p_match and critere = p_critere returning motif into v_motif;
  if not found then raise exception 'Aucune exception sur ce critère.'; end if;
  insert into public.journal (type, objet, decision, motif) values ('Match', 'M-' || p_match, 'Exception annulée : ' || p_critere, v_motif);
end $$;

revoke all on function public.poser_exception_match(bigint, text, text), public.retirer_exception_match(bigint, text) from public, anon;
grant execute on function public.poser_exception_match(bigint, text, text), public.retirer_exception_match(bigint, text) to authenticated;

-- decider_match : identique à la migration 0024, sauf les exceptions « delai » et « creneau ».
create or replace function public.decider_match(p_match bigint, p_decision text, p_motif text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.matchs%rowtype; v_motif text := nullif(trim(coalesce(p_motif, '')), ''); n int; v_lib text; v_delai int; v_seuil int;
        v_exc_delai boolean := false;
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
