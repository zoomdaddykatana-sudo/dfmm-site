-- =====================================================================
-- DFMM · Discussions · migration 0037
-- Étape 4 de « DFMM Community » (demande de Katana du 12/12/2026 ; maquette « Maquette plateforme DFMM »,
-- écrans Discussions et Commandants ; page « Structure ») :
--   - pour tous : Général DFMM, LEAGUE UV (membres actifs) ;
--   - réservés : Équipe nationale (joueurs de l'équipe reliés à leur compte, commandants, Katana),
--     Commandants (commandants et Katana) ;
--   - temporaires : un groupe par match ou scrim de l'équipe nationale (retenus et remplaçants, commandants, Katana)
--     et un par événement de l'agenda avec inscription (inscrits et Katana) ; fermés X heures après le début ;
--   - chapitre 13 (validé par Katana le 12/12/2026) : groupe temporaire d'un match fermé après le match, ses messages
--     supprimés 30 jours après ; messages des autres groupes gardés jusqu'à ce que leur auteur les supprime ;
--     Katana peut lire toutes les discussions ; à l'effacement des données, messages gardés tels quels ;
--   - écrire : membres actifs non suspendus ; un membre supprime ses messages ; Katana peut supprimer un message
--     (motif noté dans le journal, sans le texte) ;
--   - ménage chaque nuit à 03 h 23 (heure de Madagascar) par une tâche pg_cron « dfmm-discussions-menage ».
-- Contenu : 4 réglages, 3 tables, des fonctions, 1 tâche. Aucune donnée existante n'est modifiée.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('discussions_ouvertes', 'true', 'booleen', 'Discussions ouvertes : les membres peuvent écrire (non : lecture seule, sauf Katana)', 'Discussions', 1),
  ('discussions_fermeture_h', '6', 'entier', 'Groupe temporaire (match, événement) fermé X heures après le début', 'Discussions', 2),
  ('discussions_conservation_jours', '30', 'entier', 'Messages d''un groupe temporaire supprimés X jours après sa fermeture', 'Discussions', 3),
  ('discussions_max_minute', '10', 'entier', 'Messages par minute au plus pour un membre', 'Discussions', 4);

-- Un groupe = une clé : general, league, equipe, commandants, m-<match de l'équipe>, e-<événement de l'agenda>.
-- La ligne est créée au premier message ; celle d'un groupe temporaire disparaît avec son match ou son événement.
create table public.discussions_groupes (
  id                  bigint generated always as identity primary key,
  cle                 text not null unique check (cle ~ '^(general|league|equipe|commandants|m-[0-9]+|e-[0-9]+)$'),
  equipe_match_id     bigint references public.equipe_matchs (id) on delete cascade,
  agenda_evenement_id bigint references public.agenda_evenements (id) on delete cascade,
  cree_le             timestamptz not null default clock_timestamp()
);

create table public.discussions_messages (
  id        bigint generated always as identity primary key,
  groupe_id bigint not null references public.discussions_groupes (id) on delete cascade,
  membre_id bigint references public.membres (id) on delete set null,
  texte     text not null check (trim(texte) <> ''),
  cree_le   timestamptz not null default clock_timestamp()
);
create index discussions_messages_groupe on public.discussions_messages (groupe_id, id);
create index discussions_messages_membre on public.discussions_messages (membre_id, cree_le);

-- Dernier message lu par membre et par groupe (pour « nouveaux messages »).
create table public.discussions_lus (
  membre_id  bigint not null references public.membres (id) on delete cascade,
  groupe_id  bigint not null references public.discussions_groupes (id) on delete cascade,
  dernier_id bigint not null default 0,
  primary key (membre_id, groupe_id)
);

alter table public.discussions_groupes enable row level security;
alter table public.discussions_messages enable row level security;
alter table public.discussions_lus enable row level security;
revoke all on public.discussions_groupes, public.discussions_messages, public.discussions_lus from anon, authenticated;
-- Lecture directe : Katana seul (sauvegarde de la semaine) ; les membres passent par les fonctions ci-dessous.
grant select on public.discussions_groupes, public.discussions_messages, public.discussions_lus to authenticated;
create policy "admin lit" on public.discussions_groupes for select to authenticated using ((select public.est_admin()));
create policy "admin lit" on public.discussions_messages for select to authenticated using ((select public.est_admin()));
create policy "admin lit" on public.discussions_lus for select to authenticated using ((select public.est_admin()));
grant all on public.discussions_groupes, public.discussions_messages, public.discussions_lus to service_role;

-- =====================================================================
-- Outils internes
-- =====================================================================
-- Groupes qu'un membre (ou Katana) peut lire, avec leur heure de fermeture (null : jamais fermé).
create function public.disc_groupes(p_membre bigint, p_adm boolean)
returns table (cle text, titre text, categorie text, sous_titre text, ferme_le timestamptz, ordre int, debut timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_h int := public.equipe_param_int('discussions_fermeture_h', 6);
  v_j int := public.equipe_param_int('discussions_conservation_jours', 30);
  v_actif boolean := p_membre is not null and exists (select 1 from public.membres m where m.id = p_membre and m.statut = 'actif');
  v_cmd boolean;
  v_joueur boolean;
begin
  if not p_adm and not v_actif then return; end if;
  v_cmd := p_adm or exists (select 1 from public.equipe_commandants c where c.membre_id = p_membre);
  v_joueur := exists (select 1 from public.equipe_joueurs j where not j.ancien and public.equipe_membre_du_uid(j.uid) = p_membre);
  return query values ('general', 'Général DFMM', 'tous', 'Toute la communauté', null::timestamptz, 1, null::timestamptz),
                      ('league', 'LEAGUE UV', 'tous', 'Joueurs de la LEAGUE UV', null::timestamptz, 2, null::timestamptz);
  if v_cmd or v_joueur then
    return query select 'equipe', 'Équipe nationale', 'reserve', 'Joueurs de l''équipe, commandants et Katana', null::timestamptz, 3, null::timestamptz;
  end if;
  if v_cmd then
    return query select 'commandants', 'Commandants', 'reserve', 'Stratégie · commandants et Katana', null::timestamptz, 4, null::timestamptz;
  end if;
  return query
    select 'm-' || e.id,
           case when e.type = 'scrim' then 'Scrim' else 'DFMM' end || ' contre ' || e.adversaire
             || ' (' || to_char(e.debut at time zone 'Indian/Antananarivo', 'DD/MM') || ')',
           'temporaire', 'Retenus, remplaçants et commandants · fermé après le match',
           case when e.statut = 'annule' then least(e.modifie_le, e.debut + make_interval(hours => v_h))
                else e.debut + make_interval(hours => v_h) end,
           10, e.debut
      from public.equipe_matchs e
     where e.debut + make_interval(hours => v_h) + make_interval(days => v_j) > clock_timestamp()
       and (v_cmd or exists (select 1 from public.equipe_compositions c join public.equipe_joueurs j on j.id = c.joueur_id
                              where c.match_id = e.id and public.equipe_membre_du_uid(j.uid) = p_membre));
  return query
    select 'e-' || a.id, a.titre || ' (' || to_char(a.debut at time zone 'Indian/Antananarivo', 'DD/MM') || ')',
           'temporaire', 'Inscrits et Katana · fermé après l''événement',
           least(coalesce(a.retire_le, 'infinity'::timestamptz), a.debut + make_interval(hours => v_h)),
           20, a.debut
      from public.agenda_evenements a
     where a.inscriptions and a.debut + make_interval(hours => v_h) + make_interval(days => v_j) > clock_timestamp()
       and (p_adm or exists (select 1 from public.agenda_inscrits i where i.evenement_id = a.id and i.membre_id = p_membre));
end $$;

-- Le membre connecté (actif ou non ; null si aucun).
create function public.disc_moi() returns public.membres
language sql stable security definer set search_path = ''
as $$ select * from public.membres where user_id = (select auth.uid()) $$;

-- Peut-il écrire dans un groupe qu'il peut lire ?
create function public.disc_peut_ecrire(p_m public.membres, p_adm boolean, p_ferme timestamptz) returns boolean
language sql stable security definer set search_path = ''
as $$
  select (p_ferme is null or clock_timestamp() < p_ferme)
     and (p_adm or (p_m.id is not null and p_m.statut = 'actif' and not public.est_suspendu(p_m.id, clock_timestamp())
                    and coalesce((public.lire_param('discussions_ouvertes'))::boolean, true)))
$$;

-- =====================================================================
-- Membres connectés
-- =====================================================================
-- Liste des groupes : nouveaux messages et dernier message de chacun.
create function public.discussions_liste() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false);
begin
  m := public.disc_moi();
  if not v_adm and (m.id is null or m.statut <> 'actif') then raise exception 'Discussions réservées aux membres actifs.'; end if;
  return jsonb_build_object(
    'admin', v_adm,
    'ouvertes', coalesce((public.lire_param('discussions_ouvertes'))::boolean, true),
    'groupes', coalesce((select jsonb_agg(jsonb_build_object(
        'cle', g.cle, 'titre', g.titre, 'categorie', g.categorie, 'sous_titre', g.sous_titre, 'debut', g.debut,
        'ferme_le', g.ferme_le, 'ferme', g.ferme_le is not null and clock_timestamp() >= g.ferme_le,
        'ecrire', public.disc_peut_ecrire(m, v_adm, g.ferme_le),
        'non_lus', (select count(*) from public.discussions_messages x where x.groupe_id = dg.id
                      and x.id > coalesce((select l.dernier_id from public.discussions_lus l where l.groupe_id = dg.id and l.membre_id = m.id), 0)
                      and x.membre_id is distinct from m.id),
        'dernier', (select jsonb_build_object('nom', a.nom_gamer, 'texte', left(x.texte, 90), 'le', x.cree_le)
                      from public.discussions_messages x left join public.membres a on a.id = x.membre_id
                     where x.groupe_id = dg.id order by x.id desc limit 1))
      order by g.ordre, g.debut, g.cle)
      from public.disc_groupes(m.id, v_adm) g left join public.discussions_groupes dg on dg.cle = g.cle), '[]'));
end $$;

-- Messages d'un groupe : les 50 derniers (ou avant p_avant), ou ceux après p_apres (relecture toutes les quelques
-- secondes). Note le dernier message lu.
create function public.discussions_lire(p_cle text, p_apres bigint default null, p_avant bigint default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false); g record; v_gid bigint; v_msgs jsonb; v_max bigint; v_plus boolean := false;
begin
  m := public.disc_moi();
  select * into g from public.disc_groupes(m.id, v_adm) x where x.cle = p_cle;
  if not found then raise exception 'Discussion introuvable ou réservée.'; end if;
  select id into v_gid from public.discussions_groupes where cle = p_cle;
  with l as (
    select x.id, x.texte, x.cree_le, x.membre_id, a.nom_gamer, a.matricule,
           exists (select 1 from public.admins ad where ad.user_id = a.user_id) as katana
      from public.discussions_messages x left join public.membres a on a.id = x.membre_id
     where x.groupe_id = v_gid
       and (p_apres is null or x.id > p_apres) and (p_avant is null or x.id < p_avant)
     order by case when p_apres is null then -x.id else x.id end
     limit case when p_apres is null then 51 else 200 end)
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'texte', l.texte, 'le', l.cree_le, 'nom', coalesce(l.nom_gamer, 'Membre'),
           'matricule', l.matricule, 'katana', l.katana, 'moi', m.id is not null and l.membre_id = m.id,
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

-- Écrire un message.
create function public.discussions_ecrire(p_cle text, p_texte text) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false); g record; v_gid bigint; v_id bigint;
        v_txt text := trim(coalesce(p_texte, ''));
begin
  m := public.disc_moi();
  if m.id is null then raise exception 'Aucune fiche membre liée à ce compte.'; end if;
  select * into g from public.disc_groupes(m.id, v_adm) x where x.cle = p_cle;
  if not found then raise exception 'Discussion introuvable ou réservée.'; end if;
  if g.ferme_le is not null and clock_timestamp() >= g.ferme_le then raise exception 'Ce groupe est fermé : il n''accepte plus de message.'; end if;
  if not public.disc_peut_ecrire(m, v_adm, g.ferme_le) then
    raise exception 'Vous ne pouvez pas écrire ici pour le moment (membre actif non suspendu seulement).';
  end if;
  if v_txt = '' then raise exception 'Message vide.'; end if;
  perform public.verifier_longueur(v_txt, 'long', 'message');
  if not v_adm and (select count(*) from public.discussions_messages where membre_id = m.id and cree_le > clock_timestamp() - interval '1 minute')
       >= public.equipe_param_int('discussions_max_minute', 10) then
    raise exception 'Trop de messages en une minute : attendez un peu.';
  end if;
  insert into public.discussions_groupes (cle, equipe_match_id, agenda_evenement_id)
    values (p_cle, case when p_cle like 'm-%' then substr(p_cle, 3)::bigint end, case when p_cle like 'e-%' then substr(p_cle, 3)::bigint end)
    on conflict (cle) do nothing;
  select id into v_gid from public.discussions_groupes where cle = p_cle;
  insert into public.discussions_messages (groupe_id, membre_id, texte) values (v_gid, m.id, v_txt) returning id into v_id;
  insert into public.discussions_lus (membre_id, groupe_id, dernier_id) values (m.id, v_gid, v_id)
    on conflict (membre_id, groupe_id) do update set dernier_id = greatest(public.discussions_lus.dernier_id, excluded.dernier_id);
  return v_id;
end $$;

-- Supprimer un message : l'auteur (le sien), ou Katana (n'importe lequel, motif noté dans le journal sans le texte).
create function public.discussions_supprimer(p_id bigint, p_motif text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false); x public.discussions_messages%rowtype; v_cle text;
begin
  m := public.disc_moi();
  select * into x from public.discussions_messages where id = p_id;
  if not found then raise exception 'Message introuvable (déjà supprimé ?).'; end if;
  if m.id is not null and x.membre_id = m.id then
    delete from public.discussions_messages where id = p_id;
    return;
  end if;
  if not v_adm then raise exception 'Seul l''auteur du message (ou Katana) peut le supprimer.'; end if;
  perform public.verifier_longueur(p_motif, 'court', 'motif');
  select cle into v_cle from public.discussions_groupes where id = x.groupe_id;
  delete from public.discussions_messages where id = p_id;
  insert into public.journal (type, objet, decision, motif) values ('Discussions', v_cle, 'Message supprimé par Katana', nullif(trim(coalesce(p_motif, '')), ''));
end $$;

-- Ménage de chaque nuit : messages des groupes temporaires supprimés X jours après la fermeture.
create function public.discussions_menage() returns int
language plpgsql security definer set search_path = ''
as $$
declare
  v_h int := public.equipe_param_int('discussions_fermeture_h', 6);
  v_j int := public.equipe_param_int('discussions_conservation_jours', 30);
  v_g bigint[]; n int := 0;
begin
  select array_agg(g.id) into v_g
    from public.discussions_groupes g
    left join public.equipe_matchs e on e.id = g.equipe_match_id
    left join public.agenda_evenements a on a.id = g.agenda_evenement_id
   where (g.equipe_match_id is not null
          and case when e.statut = 'annule' then least(e.modifie_le, e.debut + make_interval(hours => v_h))
                   else e.debut + make_interval(hours => v_h) end + make_interval(days => v_j) < clock_timestamp())
      or (g.agenda_evenement_id is not null
          and least(coalesce(a.retire_le, 'infinity'::timestamptz), a.debut + make_interval(hours => v_h)) + make_interval(days => v_j) < clock_timestamp());
  if v_g is null then return 0; end if;
  delete from public.discussions_messages where groupe_id = any (v_g);
  get diagnostics n = row_count;
  delete from public.discussions_lus where groupe_id = any (v_g);
  if n > 0 then
    insert into public.journal (type, objet, decision)
    values ('Discussions', 'Ménage', n || ' message(s) de groupes temporaires supprimé(s), ' || v_j || ' jours après la fermeture');
  end if;
  return n;
end $$;

-- ---------- Droits sur les fonctions ----------
revoke all on function public.disc_groupes(bigint, boolean), public.disc_moi(), public.disc_peut_ecrire(public.membres, boolean, timestamptz),
  public.discussions_menage() from public, anon, authenticated;
revoke all on function public.discussions_liste(), public.discussions_lire(text, bigint, bigint), public.discussions_ecrire(text, text),
  public.discussions_supprimer(bigint, text) from public, anon;
grant execute on function public.discussions_liste(), public.discussions_lire(text, bigint, bigint), public.discussions_ecrire(text, text),
  public.discussions_supprimer(bigint, text) to authenticated;

-- Tâche chaque nuit à 00 h 23 UTC = 03 h 23 à Madagascar (pg_cron, absent de la base locale de test).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dfmm-discussions-menage', '23 0 * * *', 'select public.discussions_menage()');
  end if;
end $$;

commit;
