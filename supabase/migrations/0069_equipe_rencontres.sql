-- =====================================================================
-- DFMM Community — Migration 0069 : Équipe nationale, rencontres jouées (demande de Katana du 21/12/2026)
-- - Fiche sans UID permise (joueurs non inscrits : les captures ne montrent pas l'UID) ; reliée toute seule
--   au compte de jeu qui arrive avec exactement le même pseudo (inscription, nouveau compte, changement de pseudo).
-- - Case « Fait partie de l'équipe » (colonne effectif) : remplaçants de dernière minute et invités gardent une fiche
--   et leurs chiffres, sans entrer dans l'effectif, la sélection, ni le groupe de discussion de l'équipe.
-- - Résultat de chaque manche (equipe_resultats) et chiffres bruts de chaque joueur de Madagascar (equipe_participations),
--   lus dans les captures comme pour la LEAGUE UV. Publics seulement après « Publier les résultats » (Katana).
--   Rien ne compte dans la LEAGUE UV (tables séparées). Aucun classement, aucune distinction : jamais calculés ici.
-- =====================================================================

-- ---------- 1. Fiches ----------
alter table public.equipe_joueurs alter column uid drop not null;
alter table public.equipe_joueurs add column effectif boolean not null default true;
comment on column public.equipe_joueurs.effectif is 'Fait partie de l''équipe (false : a joué une rencontre sans faire partie de l''équipe)';

-- ---------- 2. Résultats des manches et chiffres des joueurs ----------
alter table public.equipe_matchs add column resultats_publies_le timestamptz;

create table public.equipe_resultats (
  match_id      bigint not null references public.equipe_matchs (id) on delete cascade,
  manche        smallint not null check (manche between 1 and 9),
  carte         text check (carte is null or length(trim(carte)) between 1 and 60),
  joue_le       timestamptz,                               -- date et heure affichées par la capture
  faction       text check (faction in ('GTI', 'HAAVK')), -- faction de Madagascar dans la capture (pas publiée)
  resultat      text not null check (resultat in ('victoire', 'defaite', 'nul', 'non_jouee')),
  enregistre_le timestamptz not null default clock_timestamp(),
  primary key (match_id, manche)
);

create table public.equipe_participations (
  id        bigint generated always as identity primary key,
  match_id  bigint not null references public.equipe_matchs (id) on delete cascade,
  manche    smallint not null check (manche between 1 and 9),
  joueur_id bigint references public.equipe_joueurs (id) on delete set null,  -- fiche supprimée : le pseudo reste
  pseudo    text not null check (length(pseudo) between 1 and 100),         -- tel qu'écrit dans la capture
  score int check (score >= 0), elim int check (elim >= 0), morts int check (morts >= 0), assist int check (assist >= 0),
  med int check (med >= 0), ing int check (ing >= 0), obj int check (obj >= 0), tac int check (tac >= 0),  -- vide = illisible
  parti     boolean not null default false,
  foreign key (match_id, manche) references public.equipe_resultats (match_id, manche) on delete cascade
);
create unique index equipe_participations_joueur on public.equipe_participations (match_id, manche, joueur_id) where joueur_id is not null;
create index equipe_participations_joueur_id_fk on public.equipe_participations (joueur_id);
create index equipe_participations_manche on public.equipe_participations (match_id, manche);

do $$
declare t text;
begin
  foreach t in array array['equipe_resultats', 'equipe_participations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "admin lit" on public.%I for select to authenticated using ((select public.est_admin()))', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

-- ---------- 3. « Dans l'équipe » = fiche actuelle (pas ancienne) ET cochée « Fait partie de l'équipe » ----------
create or replace function public.equipe_controle_liste(p_joueurs jsonb) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare x jsonb; v_out jsonb := '[]'; v_vus bigint[] := '{}'; v_id bigint; v_role text; v_sq text; v_n int;
begin
  if p_joueurs is null or jsonb_typeof(p_joueurs) <> 'array' or jsonb_array_length(p_joueurs) = 0 then
    raise exception 'Choisis au moins un joueur.';
  end if;
  for x in select * from jsonb_array_elements(p_joueurs) loop
    v_id := (x ->> 'joueur_id')::bigint; v_role := x ->> 'role'; v_sq := nullif(x ->> 'squad', '');
    if v_id is null or not exists (select 1 from public.equipe_joueurs j where j.id = v_id and not j.ancien and j.effectif) then
      raise exception 'Joueur inconnu, ancien joueur ou hors de l''équipe.';
    end if;
    if v_id = any (v_vus) then raise exception 'Un joueur est choisi deux fois.'; end if;
    v_vus := v_vus || v_id;
    if coalesce(v_role, '') not in ('retenu', 'remplacant') then raise exception 'Rôle inconnu (retenu ou remplaçant).'; end if;
    if v_sq is not null and v_sq not in ('Ar', 'Bvi', 'Co', 'Dv', 'Eb') then raise exception 'Squad inconnue.'; end if;
    if v_role = 'remplacant' then v_sq := null; end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object('joueur_id', v_id, 'role', v_role, 'squad', v_sq));
  end loop;
  select max(c) into v_n from (select count(*) c from jsonb_array_elements(v_out) e where e ->> 'squad' is not null group by e ->> 'squad') q;
  if coalesce(v_n, 0) > 4 then raise exception 'Une squad a plus de 4 joueurs.'; end if;
  return v_out;
end $$;

create or replace function public.equipe_mes_chiffres() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare m public.membres%rowtype; d public.equipe_demandes%rowtype; v_dans boolean;
begin
  select * into m from public.membres where user_id = (select auth.uid());
  if not found then return jsonb_build_object('etat', 'non_membre'); end if;
  if m.statut <> 'actif' then return jsonb_build_object('etat', 'non_actif'); end if;
  select exists (select 1 from public.equipe_joueurs j join public.comptes_jeu c on c.uid = j.uid
                  where c.membre_id = m.id and not j.ancien and j.effectif) into v_dans;
  select * into d from public.equipe_demandes where membre_id = m.id order by cree_le desc limit 1;
  return jsonb_build_object('etat', case when v_dans then 'dans_equipe'
                                         when public.est_suspendu(m.id, clock_timestamp()) then 'suspendu' else 'membre' end,
    'chiffres', public.equipe_chiffres(m.id),
    'demande', case when d.id is null then null else jsonb_build_object('statut', d.statut, 'cree_le', d.cree_le,
               'decidee_le', d.decidee_le, 'motif', d.motif) end);
end $$;

create or replace function public.equipe_demander() returns bigint
language plpgsql security definer set search_path = ''
as $$
declare m public.membres%rowtype; c jsonb; v_id bigint; k bigint;
begin
  m := public.mon_membre_actif();
  perform public.equipe_menage();
  if exists (select 1 from public.equipe_joueurs j join public.comptes_jeu cj on cj.uid = j.uid
              where cj.membre_id = m.id and not j.ancien and j.effectif) then
    raise exception 'Tu fais déjà partie de l''équipe nationale.';
  end if;
  if exists (select 1 from public.equipe_demandes where membre_id = m.id and statut in ('en_attente', 'proposee')) then
    raise exception 'Ta demande est déjà envoyée : attends la réponse.';
  end if;
  c := public.equipe_chiffres(m.id);
  if not (c ->> 'ok_matchs')::boolean or not (c ->> 'ok_stat')::boolean then
    raise exception 'Les 2 conditions ne sont pas encore remplies.';
  end if;
  insert into public.equipe_demandes (membre_id, matchs_valides, meilleure_stat, meilleur_rang, nb_joueurs)
    values (m.id, (c ->> 'matchs')::int, c #>> '{meilleure,stat}', (c #>> '{meilleure,rang}')::int, (c #>> '{meilleure,n}')::int)
    returning id into v_id;
  for k in select cm.membre_id from public.equipe_commandants cm join public.membres x on x.id = cm.membre_id
            where x.statut = 'actif' and cm.membre_id <> m.id loop
    perform public.notifier(k, 'Équipe nationale : nouvelle demande pour rejoindre (' || m.nom_gamer || '). Voir Équipe nationale > Demandes pour rejoindre.');
  end loop;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Demande n° ' || v_id, 'Demande pour rejoindre envoyée par ' || m.nom_gamer);
  return v_id;
end $$;

create or replace function public.disc_groupes(p_membre bigint, p_adm boolean)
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
  v_joueur := exists (select 1 from public.equipe_joueurs j where not j.ancien and j.effectif and public.equipe_membre_du_uid(j.uid) = p_membre);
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

create or replace function public.equipe_a_relire(p_match bigint default null) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'uid', j.uid) order by j.pseudo_lu_le nulls first, j.id), '[]')
    from public.equipe_joueurs j
   where not j.ancien and j.effectif and j.uid is not null and (p_match is null or exists (select 1 from public.equipe_compositions c where c.match_id = p_match and c.joueur_id = j.id))
$$;

-- ---------- 4. Lectures ----------
-- Résultat d'une rencontre, tiré des manches jouées (plus de victoires = victoire). Aucun score n'est calculé.
create function public.equipe_resultat_match(p_match bigint) returns text
language sql stable security definer set search_path = ''
as $$
  select case when count(*) filter (where resultat in ('victoire', 'defaite', 'nul')) = 0 then null
              when count(*) filter (where resultat = 'victoire') > count(*) filter (where resultat = 'defaite') then 'victoire'
              when count(*) filter (where resultat = 'victoire') < count(*) filter (where resultat = 'defaite') then 'defaite'
              else 'nul' end
    from public.equipe_resultats where match_id = p_match
$$;

-- Manches et lignes d'une rencontre (ordre alphabétique des pseudos, jamais d'ordre de mérite).
create function public.equipe_rencontre_json(p_match bigint, p_admin boolean) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'resultat', public.equipe_resultat_match(p_match),
    'manches', coalesce((select jsonb_agg(jsonb_build_object('n', r.manche, 'carte', r.carte, 'joue_le', r.joue_le, 'resultat', r.resultat)
                           || case when p_admin then jsonb_build_object('faction', r.faction) else '{}'::jsonb end order by r.manche)
                         from public.equipe_resultats r where r.match_id = p_match), '[]'),
    'lignes', coalesce((select jsonb_agg(jsonb_build_object('manche', p.manche, 'joueur_id', p.joueur_id, 'pseudo', p.pseudo,
                           'score', p.score, 'elim', p.elim, 'morts', p.morts, 'assist', p.assist, 'med', p.med, 'ing', p.ing,
                           'obj', p.obj, 'tac', p.tac, 'parti', p.parti) order by p.manche, lower(p.pseudo))
                         from public.equipe_participations p where p.match_id = p_match), '[]'))
$$;

create or replace function public.equipe_publique() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'maintenant', clock_timestamp(),
    'moi', jsonb_build_object('connecte', (select auth.uid()) is not null, 'admin', public.est_admin(),
                              'commandant', public.est_commandant(),
                              'joueur_id', (select j.id from public.equipe_joueurs j
                                             join public.comptes_jeu c on c.uid = j.uid
                                             join public.membres m on m.id = c.membre_id
                                            where m.user_id = (select auth.uid()) limit 1)),
    'joueurs', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'pseudo', j.pseudo, 'categories', to_jsonb(j.categories),
                          'ancien', j.ancien, 'entree_le', j.entree_le, 'inscrit', public.equipe_membre_du_uid(j.uid) is not null)
                          order by lower(j.pseudo)) from public.equipe_joueurs j where j.effectif), '[]'),
    -- Ont joué une rencontre publiée sans faire partie de l'équipe (remplaçants de dernière minute, invités).
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'pseudo', j.pseudo, 'inscrit', public.equipe_membre_du_uid(j.uid) is not null)
                          order by lower(j.pseudo)) from public.equipe_joueurs j
                          where not j.effectif and exists (select 1 from public.equipe_participations p join public.equipe_matchs e on e.id = p.match_id
                                                             where p.joueur_id = j.id and e.resultats_publies_le is not null)), '[]'),
    'matchs', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'type', e.type, 'adversaire', e.adversaire, 'format', e.format,
                          'debut', e.debut, 'manches', e.manches, 'notes', e.notes, 'statut', e.statut, 'composition_le', e.composition_le,
                          'composition', (select coalesce(jsonb_agg(jsonb_build_object('joueur_id', c.joueur_id, 'pseudo', coalesce(j.pseudo, c.pseudo),
                                            'role', c.role, 'squad', c.squad) order by c.role desc, c.squad nulls last, lower(coalesce(j.pseudo, c.pseudo))), '[]')
                                          from public.equipe_compositions c left join public.equipe_joueurs j on j.id = c.joueur_id
                                         where c.match_id = e.id),
                          'rencontre', case when e.resultats_publies_le is not null then public.equipe_rencontre_json(e.id, false) end)
                          order by e.debut) from public.equipe_matchs e), '[]'))
$$;

create or replace function public.equipe_admin() returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  return jsonb_build_object(
    'joueurs', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'uid', j.uid, 'pseudo', j.pseudo, 'pseudo_lu_le', j.pseudo_lu_le,
                 'membre_id', public.equipe_membre_du_uid(j.uid), 'effectif', j.effectif, 'ancien', j.ancien,
                 'nb_manches', (select count(*) from public.equipe_participations p where p.joueur_id = j.id))) from public.equipe_joueurs j), '[]'),
    'commandants', coalesce((select jsonb_agg(jsonb_build_object('membre_id', m.id, 'matricule', m.matricule, 'nom_gamer', m.nom_gamer,
                 'statut', m.statut, 'nomme_le', c.nomme_le) order by lower(m.nom_gamer))
                 from public.equipe_commandants c join public.membres m on m.id = c.membre_id), '[]'),
    'rencontres', coalesce((select jsonb_agg(jsonb_build_object('match_id', e.id, 'publies_le', e.resultats_publies_le)
                 || public.equipe_rencontre_json(e.id, true))
                 from public.equipe_matchs e where exists (select 1 from public.equipe_resultats r where r.match_id = e.id)), '[]'),
    'volsever', jsonb_build_object('max_jour', public.equipe_param_int('volsever_max_jour', 45),
                 'jour', (select count(*) from public.volsever_appels where resultat <> 'quota' and cree_le >= clock_timestamp() - interval '24 hours')));
end $$;

-- ---------- 5. Ajouter un joueur par UID : reprend la fiche sans UID du même pseudo, ou une fiche hors équipe ----------
create or replace function public.equipe_ajouter_joueur(p_uid text, p_pseudo text, p_categories text[], p_demande bigint default null) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_uid text := regexp_replace(coalesce(p_uid, ''), '\s', '', 'g'); v_ps text := trim(coalesce(p_pseudo, ''));
        v_id bigint; v_anc text; d public.equipe_demandes%rowtype; j public.equipe_joueurs%rowtype;
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  if v_uid !~ '^[0-9]{5,25}$' then raise exception 'UID invalide : il ne contient que des chiffres (de 5 à 25).'; end if;
  if v_ps = '' then raise exception 'Lis d''abord le pseudo chez volsever.'; end if;
  if not (coalesce(p_categories, '{}') <@ array['Medic', 'Driver', 'Destructeur', 'Assaut Kill', 'Commandant', 'Infiltration', 'Polyvalent']) then
    raise exception 'Catégorie inconnue.';
  end if;
  select * into j from public.equipe_joueurs where uid = v_uid;
  if j.id is null then
    select * into j from public.equipe_joueurs where uid is null and pseudo = v_ps order by id limit 1;
  end if;
  if j.id is null then
    insert into public.equipe_joueurs (uid, pseudo, categories, pseudo_lu_le) values (v_uid, v_ps, coalesce(p_categories, '{}'), clock_timestamp())
      returning id into v_id;
    insert into public.equipe_pseudos_historique (joueur_id, ancien, nouveau) values (v_id, null, v_ps);
  else
    v_id := j.id; v_anc := j.pseudo;
    if not j.ancien and j.effectif and j.uid is not null then raise exception 'Ce joueur est déjà dans l''équipe.'; end if;
    update public.equipe_joueurs set uid = v_uid, ancien = false, ancien_le = null, effectif = true, pseudo = v_ps,
      categories = coalesce(p_categories, '{}'), pseudo_lu_le = clock_timestamp(),
      entree_le = case when j.ancien or not j.effectif then (clock_timestamp() at time zone 'Indian/Antananarivo')::date else entree_le end
     where id = v_id;
    if v_anc is distinct from v_ps then insert into public.equipe_pseudos_historique (joueur_id, ancien, nouveau) values (v_id, v_anc, v_ps); end if;
  end if;
  if p_demande is not null then
    update public.equipe_demandes set statut = 'acceptee', decidee_le = clock_timestamp(), joueur_id = v_id
     where id = p_demande and statut in ('en_attente', 'proposee') returning * into d;
    if d.id is not null then
      perform public.notifier(d.membre_id, 'Équipe nationale : ta demande est acceptée. Bienvenue dans l''équipe nationale DFMM !');
    end if;
  end if;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Joueur n° ' || v_id, 'Joueur ajouté à l''équipe : ' || v_ps);
  return v_id;
end $$;

-- ---------- 6. Katana : case « Fait partie de l'équipe » et lien avec un compte du site ----------
create function public.equipe_joueur_effectif(p_id bigint, p_effectif boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  update public.equipe_joueurs set effectif = coalesce(p_effectif, false) where id = p_id;
  if not found then raise exception 'Joueur introuvable.'; end if;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Joueur n° ' || p_id,
    case when coalesce(p_effectif, false) then 'Fiche cochée « Fait partie de l''équipe »' else 'Fiche retirée de l''effectif (hors équipe)' end);
end $$;

-- Relier une fiche sans UID au compte de jeu d'un membre (pseudo différent, par exemple). L'UID reste visible par Katana seul.
create function public.equipe_lier_compte(p_joueur bigint, p_compte bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare c public.comptes_jeu%rowtype; j public.equipe_joueurs%rowtype;
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  select * into j from public.equipe_joueurs where id = p_joueur;
  if not found then raise exception 'Joueur introuvable.'; end if;
  if j.uid is not null then raise exception 'Cette fiche est déjà reliée à un compte de jeu.'; end if;
  select * into c from public.comptes_jeu where id = p_compte;
  if not found then raise exception 'Compte de jeu introuvable.'; end if;
  if exists (select 1 from public.equipe_joueurs where uid = c.uid) then raise exception 'Ce compte de jeu a déjà sa fiche dans l''équipe.'; end if;
  update public.equipe_joueurs set uid = c.uid where id = p_joueur;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Joueur n° ' || p_joueur, 'Fiche reliée à un compte du site');
end $$;

-- Inscription (ou nouveau pseudo) : la fiche sans UID qui porte exactement ce pseudo est reliée toute seule. Katana est prévenu.
create function public.equipe_relier_au_compte() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_id bigint; v_katana bigint;
begin
  if new.statut = 'remplace' or exists (select 1 from public.equipe_joueurs where uid = new.uid) then return new; end if;
  update public.equipe_joueurs set uid = new.uid
   where id = (select id from public.equipe_joueurs where uid is null and pseudo = new.pseudo order by id limit 1)
  returning id into v_id;
  if v_id is not null then
    insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Joueur n° ' || v_id, 'Fiche reliée toute seule au compte du même pseudo');
    select m.id into v_katana from public.membres m join public.admins a on a.user_id = m.user_id order by m.id limit 1;
    if v_katana is not null then
      perform public.notifier(v_katana, 'Équipe nationale : la fiche « ' || new.pseudo || ' » est reliée au compte qui vient d''arriver avec ce pseudo. Vérifie dans Équipe nationale > Gestion.');
    end if;
  end if;
  return new;
end $$;
create trigger equipe_relier_au_compte after insert or update of pseudo, uid, statut on public.comptes_jeu
  for each row execute function public.equipe_relier_au_compte();

-- ---------- 7. Katana : enregistrer une manche (lecture des captures collée puis vérifiée) ----------
-- p : {"carte":…, "joue_le":…, "faction":"GTI"|"HAAVK", "resultat":"victoire"|"defaite"|"nul"|"non_jouee",
--      "lignes":[{"pseudo":…, "joueur_id":… (facultatif), "score":…, "elim":…, "morts":…, "assist":…, "med":…, "ing":…, "obj":…, "tac":…, "parti":…}]}
-- Chaque ligne est reliée à une fiche : choisie, ou du même pseudo (actuel ou ancien), ou celle du compte du site du même pseudo ;
-- sinon une fiche est créée, hors équipe (Katana coche ensuite « Fait partie de l'équipe »).
create function public.equipe_enregistrer_manche(p_match bigint, p_manche integer, p jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare e public.equipe_matchs%rowtype; x jsonb; v_res text := p ->> 'resultat'; v_fac text := nullif(p ->> 'faction', '');
        v_ps text; v_jid bigint; v_uid text; v_vus bigint[] := '{}'; v_n int := 0; v_crees int := 0; v_comptes int := 0;
        k text; v_val jsonb; v_nums jsonb;
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  select * into e from public.equipe_matchs where id = p_match for update;
  if not found then raise exception 'Match introuvable.'; end if;
  if p_manche is null or p_manche not between 1 and 9 then raise exception 'Numéro de manche invalide (1 à 9).'; end if;
  if coalesce(v_res, '') not in ('victoire', 'defaite', 'nul', 'non_jouee') then raise exception 'Résultat inconnu.'; end if;
  if v_fac is not null and v_fac not in ('GTI', 'HAAVK') then raise exception 'Faction inconnue (GTI ou HAAVK).'; end if;
  if jsonb_typeof(coalesce(p -> 'lignes', '[]')) <> 'array' or jsonb_array_length(coalesce(p -> 'lignes', '[]')) > 40 then
    raise exception 'Lignes invalides (40 au plus).';
  end if;
  if v_res = 'non_jouee' and jsonb_array_length(coalesce(p -> 'lignes', '[]')) > 0 then raise exception 'Une manche non jouée n''a pas de lignes.'; end if;
  if v_res <> 'non_jouee' and jsonb_array_length(coalesce(p -> 'lignes', '[]')) = 0 then raise exception 'Colle d''abord les lignes de Madagascar.'; end if;

  delete from public.equipe_participations where match_id = p_match and manche = p_manche;
  insert into public.equipe_resultats (match_id, manche, carte, joue_le, faction, resultat)
    values (p_match, p_manche, nullif(trim(coalesce(p ->> 'carte', '')), ''), nullif(p ->> 'joue_le', '')::timestamptz, v_fac, v_res)
    on conflict (match_id, manche) do update set carte = excluded.carte, joue_le = excluded.joue_le, faction = excluded.faction,
      resultat = excluded.resultat, enregistre_le = clock_timestamp();

  for x in select * from jsonb_array_elements(coalesce(p -> 'lignes', '[]')) loop
    v_ps := trim(coalesce(x ->> 'pseudo', ''));
    if v_ps = '' or length(v_ps) > 100 then raise exception 'Une ligne n''a pas de pseudo : recopie-le depuis la capture.'; end if;
    v_nums := '{}';
    foreach k in array array['score', 'elim', 'morts', 'assist', 'med', 'ing', 'obj', 'tac'] loop
      v_val := x -> k;
      if v_val is null or v_val = 'null'::jsonb or v_val = '""'::jsonb then v_nums := v_nums || jsonb_build_object(k, null);
      elsif (v_val #>> '{}') ~ '^[0-9]{1,7}$' then v_nums := v_nums || jsonb_build_object(k, (v_val #>> '{}')::int);
      else raise exception 'Valeur invalide pour « % » (%) : un nombre entier, ou vide si illisible.', v_ps, k;
      end if;
    end loop;
    v_jid := nullif(x ->> 'joueur_id', '')::bigint;
    if v_jid is not null and not exists (select 1 from public.equipe_joueurs where id = v_jid) then raise exception 'Fiche inconnue pour « % ».', v_ps; end if;
    if v_jid is null then select id into v_jid from public.equipe_joueurs where pseudo = v_ps order by id limit 1; end if;
    if v_jid is null then
      select h.joueur_id into v_jid from public.equipe_pseudos_historique h where h.nouveau = v_ps or h.ancien = v_ps order by h.le desc limit 1;
    end if;
    if v_jid is null then
      select c.uid into v_uid from public.comptes_jeu c where c.pseudo = v_ps and c.statut <> 'remplace' order by (c.statut = 'actif') desc, c.id limit 1;
      if v_uid is not null then
        select id into v_jid from public.equipe_joueurs where uid = v_uid;
        if v_jid is null then v_comptes := v_comptes + 1; end if;
      end if;
      if v_jid is null then
        insert into public.equipe_joueurs (uid, pseudo, effectif) values (v_uid, v_ps, false) returning id into v_jid;
        insert into public.equipe_pseudos_historique (joueur_id, ancien, nouveau) values (v_jid, null, v_ps);
        v_crees := v_crees + 1;
      end if;
      v_uid := null;
    end if;
    if v_jid = any (v_vus) then raise exception '« % » apparaît deux fois dans la manche.', v_ps; end if;
    v_vus := v_vus || v_jid;
    insert into public.equipe_participations (match_id, manche, joueur_id, pseudo, score, elim, morts, assist, med, ing, obj, tac, parti)
      values (p_match, p_manche, v_jid, v_ps, (v_nums ->> 'score')::int, (v_nums ->> 'elim')::int, (v_nums ->> 'morts')::int,
              (v_nums ->> 'assist')::int, (v_nums ->> 'med')::int, (v_nums ->> 'ing')::int, (v_nums ->> 'obj')::int, (v_nums ->> 'tac')::int,
              coalesce((x ->> 'parti')::boolean, false));
    v_n := v_n + 1;
  end loop;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Match n° ' || p_match,
    'Manche ' || p_manche || ' enregistrée (' || v_n || ' lignes, ' || v_crees || ' fiche(s) créée(s))');
  return jsonb_build_object('lignes', v_n, 'fiches_creees', v_crees, 'reliees_compte', v_comptes);
end $$;

create function public.equipe_supprimer_manche(p_match bigint, p_manche integer) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  delete from public.equipe_resultats where match_id = p_match and manche = p_manche;
  if not found then raise exception 'Manche introuvable.'; end if;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Match n° ' || p_match, 'Résultat de la manche ' || p_manche || ' supprimé');
end $$;

-- Publier (ou retirer) les résultats et les chiffres d'une rencontre.
create function public.equipe_publier_resultats(p_match bigint, p_publier boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  if coalesce(p_publier, false) and not exists (select 1 from public.equipe_resultats where match_id = p_match) then
    raise exception 'Enregistre d''abord au moins une manche.';
  end if;
  update public.equipe_matchs set resultats_publies_le = case when coalesce(p_publier, false) then coalesce(resultats_publies_le, clock_timestamp()) end
   where id = p_match;
  if not found then raise exception 'Match introuvable.'; end if;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Match n° ' || p_match,
    case when coalesce(p_publier, false) then 'Résultats publiés' else 'Résultats retirés du public' end);
end $$;

-- ---------- 8. Droits ----------
revoke all on function public.equipe_resultat_match(bigint), public.equipe_rencontre_json(bigint, boolean), public.equipe_relier_au_compte()
  from public, anon, authenticated;
revoke all on function public.equipe_joueur_effectif(bigint, boolean), public.equipe_lier_compte(bigint, bigint),
  public.equipe_enregistrer_manche(bigint, integer, jsonb), public.equipe_supprimer_manche(bigint, integer),
  public.equipe_publier_resultats(bigint, boolean) from public, anon;
grant execute on function public.equipe_joueur_effectif(bigint, boolean), public.equipe_lier_compte(bigint, bigint),
  public.equipe_enregistrer_manche(bigint, integer, jsonb), public.equipe_supprimer_manche(bigint, integer),
  public.equipe_publier_resultats(bigint, boolean) to authenticated;
