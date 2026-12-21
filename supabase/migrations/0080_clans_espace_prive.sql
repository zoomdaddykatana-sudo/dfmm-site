-- =====================================================================
-- DFMM · Clans, session G · migration 0080 : espace privé du clan
-- Plan : docs/CLAN-PLAN.md#session-g ; carnet : H1, H3, H11, H13, H14, H16, H17, H19, questions 159 et 162, R6.
--   - trois discussions par clan reconnu, dans le système de discussions existant (clé c-<clan>-<nom>) :
--     « Dirigeants » (chef, vice-chefs, fondateurs encore affiliés), « Général » et « Compétitions et rencontres »
--     (tous les affiliés, recrues comprises) ; aucune autre discussion de clan ;
--   - lues seulement par les affiliés du moment (question 159 : jamais en dehors du clan, l'administration comprise) ;
--     accès perdu dès le départ ; un nouvel affilié lit tout l'historique ;
--   - messages gardés jusqu'à leur suppression par l'auteur (pas de ménage) ; chaque message garde le nom de gamer
--     de son auteur au moment de la publication ; à l'effacement d'un compte, ce nom est retiré (« Membre ») ;
--   - aucune alerte sur le téléphone pour ces messages (question 162 du carnet : pas de notification de discussion) ;
--   - « Disponible pour jouer maintenant » : visible des affiliés du clan pendant clan_dispo_minutes, fin automatique ;
--   - tant que clans_actifs est à non, seules les fiches de l'administration voient ces discussions.
-- Contenu : 2 colonnes, 1 table, 4 déclencheurs, 2 fonctions nouvelles, 4 fonctions remplacées (mêmes paramètres).
-- Aucune donnée existante n'est modifiée.
-- =====================================================================
begin;

-- ---------- Discussions : groupes de clan ----------
alter table public.discussions_groupes drop constraint discussions_groupes_cle_check;
alter table public.discussions_groupes add constraint discussions_groupes_cle_check
  check (cle ~ '^(general|league|equipe|commandants|m-[0-9]+|e-[0-9]+|c-[0-9]+-(dirigeants|general|competitions))$');
alter table public.discussions_groupes add column clan_id bigint references public.clans (id) on delete cascade;
create index discussions_groupes_clan_id_fk on public.discussions_groupes (clan_id);
alter table public.discussions_groupes add constraint discussions_groupes_clan
  check ((cle like 'c-%') = (clan_id is not null));

-- Nom de gamer de l'auteur au moment de la publication (discussions de clan seulement, H17).
alter table public.discussions_messages add column nom_publie text;

create function public.disc_groupe_clan() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.clan_id := case when new.cle like 'c-%' then split_part(new.cle, '-', 2)::bigint end;
  return new;
end $$;
create trigger disc_groupe_clan before insert or update of cle on public.discussions_groupes
  for each row execute function public.disc_groupe_clan();

create function public.disc_nom_publie() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.membre_id is null then
    new.nom_publie := null;
  elsif tg_op = 'INSERT' then
    new.nom_publie := case when exists (select 1 from public.discussions_groupes g where g.id = new.groupe_id and g.clan_id is not null)
      then (select m.nom_gamer from public.membres m where m.id = new.membre_id and not m.donnees_effacees) end;
  end if;
  return new;
end $$;
create trigger disc_nom_publie before insert or update of membre_id on public.discussions_messages
  for each row execute function public.disc_nom_publie();

-- Effacement des données d'un compte : ses messages de clan restent, sans nom (R6).
create function public.disc_effacement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.discussions_messages set nom_publie = null where membre_id = new.id and nom_publie is not null;
  delete from public.clan_dispos where membre_id = new.id;
  return null;
end $$;

-- ---------- Disponible pour jouer maintenant ----------
create table public.clan_dispos (
  membre_id bigint primary key references public.membres (id) on delete cascade,
  clan_id   bigint not null references public.clans (id) on delete cascade,
  jusqu_a   timestamptz not null
);
create index clan_dispos_clan on public.clan_dispos (clan_id, jusqu_a);
alter table public.clan_dispos enable row level security;
revoke all on public.clan_dispos from anon, authenticated;
grant select on public.clan_dispos to authenticated;
create policy sauvegarde on public.clan_dispos for select to authenticated using ((select public.est_admin()));
grant all on public.clan_dispos to service_role;

create trigger disc_effacement after update of donnees_effacees on public.membres
  for each row when (new.donnees_effacees is true and old.donnees_effacees is distinct from true)
  execute function public.disc_effacement();

-- ---------- Groupes lisibles : ceux de 0069, plus les trois du clan de l'affilié ----------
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
  -- Clan (0080) : affiliés du moment seulement, l'administration comprise ; interrupteur clans_actifs.
  return query
    select 'c-' || c.id || '-' || d.k, d.t, 'clan', coalesce(nullif(c.tag, '') || ' · ', '') || c.nom || ' · ' || d.s,
           null::timestamptz, 30 + d.o, null::timestamptz
      from public.clan_joueurs j join public.clans c on c.id = j.clan_id
      join public.membres mm on mm.id = j.membre_id
      cross join (values ('dirigeants', 'Dirigeants', 'chef, vice-chefs et fondateurs', 1),
                         ('general', 'Général', 'tous les affiliés', 2),
                         ('competitions', 'Compétitions et rencontres', 'tournois, scrims et rencontres', 3)) d(k, t, s, o)
     where v_actif and j.membre_id = p_membre and j.role is not null and c.statut = 'reconnu' and not mm.donnees_effacees
       and (d.k <> 'dirigeants' or j.role in ('chef', 'vice_chef') or j.fondateur)
       and (coalesce((select p.valeur from public.parametres p where p.cle = 'clans_actifs'), 'false') = 'true'
            or exists (select 1 from public.admins ad where ad.user_id = mm.user_id));
end $$;

-- Nom affiché d'un message : nom au moment de la publication dans un clan (« Membre » après effacement), sinon le nom actuel.
create function public.disc_nom(p_clan boolean, p_publie text, p_nom text) returns text
language sql immutable set search_path = ''
as $$ select case when p_clan then coalesce(p_publie, 'Membre') else coalesce(p_nom, 'Membre') end $$;

-- ---------- Liste et lecture : nom du message selon la règle des clans (mêmes paramètres qu'avant) ----------
create or replace function public.discussions_liste() returns jsonb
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
        'dernier', (select jsonb_build_object('nom', public.disc_nom(g.categorie = 'clan', x.nom_publie, a.nom_gamer), 'texte', left(x.texte, 90), 'le', x.cree_le)
                      from public.discussions_messages x left join public.membres a on a.id = x.membre_id
                     where x.groupe_id = dg.id order by x.id desc limit 1))
      order by g.ordre, g.debut, g.cle)
      from public.disc_groupes(m.id, v_adm) g left join public.discussions_groupes dg on dg.cle = g.cle), '[]'));
end $$;

create or replace function public.discussions_lire(p_cle text, p_apres bigint default null, p_avant bigint default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false); g record; v_gid bigint; v_msgs jsonb; v_max bigint; v_plus boolean := false;
        v_reac jsonb; v_depuis bigint; v_clan boolean := p_cle like 'c-%';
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
    'reactions', v_reac, 'reactions_depuis', v_depuis);
end $$;

-- ---------- Espace du clan : ses discussions et les affiliés disponibles maintenant ----------
create function public.espace_clan(p_clan bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare m public.membres; j public.clan_joueurs; c public.clans;
begin
  m := public.disc_moi();
  select * into c from public.clans where id = p_clan and statut = 'reconnu';
  select * into j from public.clan_joueurs where clan_id = p_clan and membre_id = m.id and role is not null;
  if m.id is null or m.statut <> 'actif' or m.donnees_effacees or c.id is null or j.membre_id is null
     or not (coalesce(public.lire_param('clans_actifs'), 'false') = 'true' or coalesce(public.est_admin(), false)) then
    raise exception 'Espace réservé aux affiliés du clan.';
  end if;
  return jsonb_build_object('clan', c.id, 'nom', c.nom, 'tag', c.tag, 'role', j.role,
    'minutes', public.equipe_param_int('clan_dispo_minutes', 30),
    'agir', public.inscrit_clans() is not null,
    'moi', (select d.jusqu_a from public.clan_dispos d where d.membre_id = m.id and d.clan_id = c.id and d.jusqu_a > clock_timestamp()),
    'groupes', coalesce((select jsonb_agg(jsonb_build_object('cle', g.cle, 'titre', g.titre,
        'non_lus', (select count(*) from public.discussions_groupes dg join public.discussions_messages x on x.groupe_id = dg.id
                     where dg.cle = g.cle and x.membre_id is distinct from m.id
                       and x.id > coalesce((select l.dernier_id from public.discussions_lus l where l.groupe_id = dg.id and l.membre_id = m.id), 0)))
        order by g.ordre)
      from public.disc_groupes(m.id, false) g where g.cle like 'c-' || c.id || '-%'), '[]'),
    'dispos', coalesce((select jsonb_agg(jsonb_build_object('nom', p.nom_gamer, 'matricule', p.matricule,
        'jusqu_a', d.jusqu_a, 'moi', p.id = m.id) order by d.jusqu_a desc)
      from public.clan_dispos d join public.clan_joueurs a on a.membre_id = d.membre_id and a.clan_id = d.clan_id and a.role is not null
      join public.membres p on p.id = d.membre_id
     where d.clan_id = c.id and d.jusqu_a > clock_timestamp() and p.statut = 'actif' and not p.donnees_effacees), '[]'));
end $$;

-- Se dire disponible (p_actif vrai) pendant clan_dispo_minutes, ou arrêter. Agit sur le clan actuel du joueur.
create function public.clan_disponible(p_actif boolean) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_m bigint := public.inscrit_clans(); v_c bigint;
begin
  if v_m is null then raise exception 'Action impossible pour le moment (inscrit actif, non suspendu).'; end if;
  select j.clan_id into v_c from public.clan_joueurs j join public.clans c on c.id = j.clan_id
   where j.membre_id = v_m and j.role is not null and c.statut = 'reconnu';
  if v_c is null then raise exception 'Tu n''es affilié à aucun clan.'; end if;
  delete from public.clan_dispos where jusqu_a <= clock_timestamp();
  if coalesce(p_actif, false) then
    insert into public.clan_dispos (membre_id, clan_id, jusqu_a)
      values (v_m, v_c, clock_timestamp() + make_interval(mins => greatest(public.equipe_param_int('clan_dispo_minutes', 30), 1)))
      on conflict (membre_id) do update set clan_id = excluded.clan_id, jusqu_a = excluded.jusqu_a;
  else
    delete from public.clan_dispos where membre_id = v_m;
  end if;
  return public.espace_clan(v_c);
end $$;


-- ---------- Alertes du téléphone : celles de 0078, sans les discussions de clan (question 162) ----------
create or replace function public.rappels_dus()
returns table (cle text, cible text, user_id uuid, titre text, texte text, expire timestamptz, tag text)
language sql stable security definer set search_path = '' as $$
with appareils as materialized (
  select a.id, a.user_id, m.id membre, a.sujets, greatest(a.choix_le, now()-interval '2 hours') depuis
  from public.abonnements_push a join public.membres m on m.user_id = a.user_id
  where m.statut = 'actif' and m.matricule is not null and cardinality(a.sujets)>0
), flux as (
  select a.id, a.user_id, f.* from appareils a cross join lateral (
    select 'compte' sujet, n.cree_le instant, n.id ref, 'Une nouvelle notification vous attend dans Mon compte.' corps
      from public.notifications n where 'compte'=any(a.sujets) and n.membre_id=a.membre and not n.lu and n.cree_le>a.depuis
    union all
    select 'annonces', n.publie_le, n.id, 'Une annonce de l’administration est disponible.'
      from public.actualites n where 'annonces'=any(a.sujets) and n.retire_le is null and n.publie_le>a.depuis
    union all
    select 'classements', p.publie_le, p.id, 'Le nouveau classement de la LEAGUE UV est disponible.'
      from public.publications p where 'resultats'=any(a.sujets) and p.publie_le>a.depuis
    union all
    select 'resultats', greatest(m.valide_le,l.identifie_le), m.id, 'Un de vos matchs a été validé.'
      from public.match_lignes l join public.matchs m on m.id=l.match_id
      where 'resultats'=any(a.sujets) and l.membre_id=a.membre and m.statut='valide'
        and greatest(m.valide_le,l.identifie_le)>a.depuis
    union all
    select 'agenda', e.cree_le, e.id, 'Un nouvel événement est proposé dans l’agenda.'
      from public.agenda_evenements e where 'agenda'=any(a.sujets) and e.retire_le is null and e.debut>now() and e.cree_le>a.depuis
    union all
    select 'rdv', e.debut - make_interval(mins=>coalesce(e.rdv_min,0)+30), e.id, 'Votre rendez-vous commence dans moins de 30 minutes.'
      from public.agenda_evenements e join public.agenda_inscrits i on i.evenement_id=e.id
      where 'agenda'=any(a.sujets) and i.membre_id=a.membre and e.retire_le is null
        and e.debut - make_interval(mins=>coalesce(e.rdv_min,0))>now()
        and e.debut - make_interval(mins=>coalesce(e.rdv_min,0)+30)>greatest(a.depuis,i.cree_le)
    union all
    select 'discussions', d.cree_le, d.id, 'De nouveaux messages vous attendent dans vos discussions privées.'
      from public.disc_groupes(a.membre,false) g join public.discussions_groupes b on b.cle=g.cle
      join public.discussions_messages d on d.groupe_id=b.id
      left join public.discussions_lus l on l.groupe_id=b.id and l.membre_id=a.membre
      where 'discussions'=any(a.sujets) and g.categorie not in ('tous','clan') and (g.ferme_le is null or g.ferme_le>now())
        and d.membre_id is distinct from a.membre and d.cree_le>a.depuis and d.id>coalesce(l.dernier_id,0)
    union all
    select 'disc_'||g.cle, d.cree_le, d.id, 'De nouveaux messages vous attendent dans la discussion '||g.titre||'.'
      from public.disc_groupes(a.membre,false) g join public.discussions_groupes b on b.cle=g.cle
      join public.discussions_messages d on d.groupe_id=b.id
      left join public.discussions_lus l on l.groupe_id=b.id and l.membre_id=a.membre
      where g.cle in ('general','league') and ('disc_'||g.cle)=any(a.sujets)
        and d.membre_id is distinct from a.membre and d.cree_le>a.depuis and d.id>coalesce(l.dernier_id,0)
  ) f where f.instant<=now()
), derniers as (
  select distinct on (id,sujet) *, 'tel:'||id||':'||sujet||':' prefixe
  from flux order by id,sujet,instant desc,ref desc
)
select * from public.rappels_matchs_dus()
union all
select d.prefixe||d.ref||':'||extract(epoch from d.instant), 'tel:'||d.id, d.user_id,
       'DFMM Community', d.corps, least(d.instant+case when d.sujet='rdv' then interval '30 minutes' else interval '2 hours' end,now()+interval '30 minutes'), d.sujet
  from derniers d where case when d.sujet in ('discussions','disc_general','disc_league')
    then not exists (select 1 from public.rappels_envoyes r where r.cle like d.prefixe||d.ref||':%')
    else not exists (select 1 from public.rappels_envoyes r where r.cle like d.prefixe||'%'
      and r.envoye_le >= least(d.instant, now() - interval '3 minutes')) end
$$;
revoke all on function public.rappels_dus() from public, anon, authenticated, service_role;
-- ---------- Droits ----------
revoke all on function public.disc_groupe_clan(), public.disc_nom_publie(), public.disc_effacement(),
  public.disc_nom(boolean, text, text) from public, anon, authenticated;
revoke all on function public.espace_clan(bigint), public.clan_disponible(boolean) from public, anon;
grant execute on function public.espace_clan(bigint), public.clan_disponible(boolean) to authenticated;

commit;
