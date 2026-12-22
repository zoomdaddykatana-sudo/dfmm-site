-- =====================================================================
-- DFMM · Clans, corrections de l'audit final, session 2 · migration 0087
-- Plan : docs/CLAN-CORRECTIONS.md (points 4, 6, 10, 14 ; réponses D1 à D5 de Katana du 22/12/2026).
--   - D1 : un défi confirmé s'annule par un seul camp avant le match, l'autre est prévenu ; résultats différents :
--     les deux camps s'expliquent dans une discussion temporaire, puis l'un d'eux peut faire appel à l'administration,
--     qui lit alors cette discussion et tranche ; un défi dont un camp n'existe plus se ferme ;
--   - D2 : un affilié suspendu peut quitter son clan, sans pouvoir en rejoindre un autre ;
--   - D3 : à l'effacement d'un compte, rien de plus n'est effacé (aucun changement) ;
--   - D4 : bloc des résultats officiels caché tant qu'il est vide (site seulement) ;
--   - D5 : un bannissement décidé par l'administration n'est levé que par elle.
-- Contenu : 1 réglage, 8 colonnes, 1 déclencheur, 5 fonctions nouvelles, 13 fonctions remplacées.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('clan_appel_h', '24', 'entier', 'Défi sans résultat confirmé · appel possible après le match en heures', 'Clans', 12);

-- fin : raison d'une fermeture sans résultat. litige_le ouvre la discussion, appel_le la montre à l'administration,
-- clos_le la ferme. annule_a : le camp A a annulé.
alter table public.clan_defis
  add column fin text check (fin in ('annule','disparu','sans_resultat')),
  add column annule_a boolean,
  add column litige_le timestamptz,
  add column appel_le timestamptz,
  add column clos_le timestamptz,
  add column par_admin boolean not null default false,
  add constraint clan_defis_fin check (fin is null or (termine and resultat is null)),
  add constraint clan_defis_appel check (appel_le is null or litige_le is not null);

-- Bannissement décidé par l'administration (demande contre un vice-chef, ou intérim sans responsable).
alter table public.clan_bannissements add column par_admin boolean not null default false;
update public.clan_bannissements set par_admin=true where dossier is not null;

-- ---------- Discussion temporaire d'un litige : clé d-<défi> ----------
alter table public.discussions_groupes drop constraint discussions_groupes_cle_check;
alter table public.discussions_groupes add constraint discussions_groupes_cle_check
  check (cle ~ '^(interclans|general|league|equipe|commandants|m-[0-9]+|e-[0-9]+|d-[0-9]+|c-[0-9]+-(dirigeants|general|competitions))$');
alter table public.discussions_groupes add column clan_defi_id bigint references public.clan_defis (id) on delete cascade;
create index discussions_groupes_clan_defi_id_fk on public.discussions_groupes (clan_defi_id);
alter table public.discussions_groupes add constraint discussions_groupes_defi
  check ((cle like 'd-%') = (clan_defi_id is not null));

create or replace function public.disc_groupe_clan()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.clan_id := case when new.cle like 'c-%' then split_part(new.cle, '-', 2)::bigint end;
  new.clan_defi_id := case when new.cle like 'd-%' then substr(new.cle, 3)::bigint end;
  return new;
end $function$;

-- Groupes lisibles : ceux d'avant, plus les litiges (deux camps, et l'administration après un appel seulement).
create or replace function public.disc_groupes(p_membre bigint, p_adm boolean)
 RETURNS TABLE(cle text, titre text, categorie text, sous_titre text, ferme_le timestamp with time zone, ordre integer, debut timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  return query
    select 'd-' || d.id, 'Litige · ' || a.nom || ' contre ' || coalesce(b.nom, 'Équipe libre')
             || ' (' || to_char(d.rencontre at time zone 'Indian/Antananarivo', 'DD/MM') || ')',
           'temporaire', case when d.appel_le is null then 'Les deux camps · l''administration la lira si un camp fait appel'
             else 'Les deux camps et l''administration · fermé après la décision' end,
           d.clos_le, 15, d.rencontre
      from public.clan_defis d join public.clans a on a.id = d.clan_a left join public.clans b on b.id = d.clan_b
     where d.litige_le is not null
       and (d.clos_le is null or d.clos_le + make_interval(days => v_j) > clock_timestamp())
       and ((p_adm and d.appel_le is not null)
         or (v_actif and (public.lire_param('clans_actifs') = 'true' or p_adm)
           and (d.joueur = p_membre or exists (select 1 from public.clan_joueurs j
             where j.membre_id = p_membre and j.clan_id in (d.clan_a, d.clan_b) and j.role in ('chef', 'vice_chef')))));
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
  return query select 'interclans','Chefs et vice-chefs','clan','Tous les clans reconnus',
    null::timestamptz,34,null::timestamptz
    where v_actif and exists(select from public.clan_joueurs j join public.clans c on c.id=j.clan_id
      join public.membres m on m.id=j.membre_id
      where j.membre_id=p_membre and j.role in ('chef','vice_chef') and c.statut='reconnu'
        and not m.donnees_effacees and m.matricule is not null and not public.est_suspendu(m.id,now())
        and (public.lire_param('clans_actifs')='true' or exists(select from public.admins ad where ad.user_id=m.user_id)));
end $function$;

create or replace function public.discussions_menage()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_h int := public.equipe_param_int('discussions_fermeture_h', 6);
  v_j int := public.equipe_param_int('discussions_conservation_jours', 30);
  v_g bigint[]; n int := 0;
begin
  select array_agg(g.id) into v_g
    from public.discussions_groupes g
    left join public.equipe_matchs e on e.id = g.equipe_match_id
    left join public.agenda_evenements a on a.id = g.agenda_evenement_id
    left join public.clan_defis d on d.id = g.clan_defi_id
   where (g.equipe_match_id is not null
          and case when e.statut = 'annule' then least(e.modifie_le, e.debut + make_interval(hours => v_h))
                   else e.debut + make_interval(hours => v_h) end + make_interval(days => v_j) < clock_timestamp())
      or (g.agenda_evenement_id is not null
          and least(coalesce(a.retire_le, 'infinity'::timestamptz), a.debut + make_interval(hours => v_h)) + make_interval(days => v_j) < clock_timestamp())
      or (g.clan_defi_id is not null and d.clos_le + make_interval(days => v_j) < clock_timestamp());
  if v_g is null then return 0; end if;
  delete from public.discussions_messages where groupe_id = any (v_g);
  get diagnostics n = row_count;
  delete from public.discussions_lus where groupe_id = any (v_g);
  if n > 0 then
    insert into public.journal (type, objet, decision)
    values ('Discussions', 'Ménage', n || ' message(s) de groupes temporaires supprimé(s), ' || v_j || ' jours après la fermeture');
  end if;
  return n;
end $function$;

-- ---------- Défis ----------
-- Un appel est possible dès qu'un résultat a été contesté, ou clan_appel_h heures après le match sans résultat confirmé.
create function public.clan_defi_appel(d public.clan_defis) returns boolean
language sql stable set search_path='' as $$
  select not d.termine and d.appel_le is null and d.accord_a is not null and d.accord_b is not null
    and (d.litige_le is not null
      or d.rencontre+make_interval(hours=>public.equipe_param_int('clan_appel_h',24))<=now())
$$;

create or replace function public.defi_clan(p_action text, p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  moi bigint; gestion bigint; chef boolean; cible bigint := (p->>'clan')::bigint;
  d public.clan_defis; cote_a boolean; signe boolean; dest bigint; ouvert boolean;
  nouveau boolean := p_action in ('defier','relever'); suite text; camp text; match text; appel boolean;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  moi := public.inscrit_clans();
  if moi is null then raise exception 'Accès réservé aux inscrits actifs.'; end if;
  select j.clan_id,public.pouvoir_clan(j.clan_id) into gestion,chef from public.clan_joueurs j
    join public.clans c on c.id=j.clan_id where j.membre_id=moi and j.role in ('chef','vice_chef') and c.statut='reconnu';
  if p_action in ('ouverture','historique') then
    if gestion is null or gestion is distinct from cible then raise exception 'Gestion réservée au clan.'; end if;
    update public.clans set defis_ouverts=case when p_action='ouverture' then (p->>'actif')::boolean else defis_ouverts end,
      amicaux_publics=case when p_action='historique' then (p->>'actif')::boolean else amicaux_publics end where id=cible;
    return;
  end if;
  if nouveau then
    select defis_ouverts into ouvert from public.clans where id=cible and statut='reconnu';
    if not found then raise exception 'Clan indisponible.'; end if;
    if gestion=cible then raise exception 'Tu ne peux pas défier ton propre clan.'; end if;
    if exists(select from public.clan_defis x where (x.accord_a is null or x.accord_b is null)
      and case when p_action='relever' then x.joueur=moi and x.clan_a=cible
        else (x.clan_a,x.clan_b) in ((gestion,cible),(cible,gestion)) end) then
      raise exception 'Une proposition est déjà en cours avec ce clan. Modifie-la ou retire-la.';
    end if;
    cote_a := p_action='defier';
    if cote_a then
      if gestion is null or gestion=cible then raise exception 'Défi privé impossible.'; end if;
      d.clan_a:=gestion; d.clan_b:=cible;
    else
      if not ouvert then raise exception 'Ce clan ne reçoit plus de défis.'; end if;
      d.clan_a:=cible; d.joueur:=moi; d.equipe:=trim(p->>'equipe');
    end if;
  else
    select * into d from public.clan_defis where id=(p->>'id')::bigint for update;
    if not found or not coalesce(moi=d.joueur or gestion in (d.clan_a,d.clan_b),false)
      then raise exception 'Défi inaccessible.'; end if;
    if d.termine or d.revision is distinct from (p->>'revision')::int then raise exception 'Rouvre les défis pour voir la dernière réponse.'; end if;
    cote_a:=coalesce(gestion=d.clan_a,false) and d.joueur is distinct from moi;
    signe:=d.accord_a is not null and d.accord_b is not null;
    if p_action in ('refuser','modifier') and not signe then
      if p_action='refuser' then
        delete from public.clan_defis where id=d.id;
      end if;
    elsif not coalesce(chef or moi=d.joueur,false) then raise exception 'Confirmation réservée aux deux responsables.';
    elsif p_action='confirmer' and not signe then
      if d.rencontre<=now() then raise exception 'La date de ce match est passée. Propose une nouvelle date avec une contre-proposition.'; end if;
      if moi in (d.accord_a,d.accord_b) or (case when cote_a then d.accord_a else d.accord_b end) is not null
        then raise exception 'Accord déjà donné.'; end if;
      if cote_a then d.accord_a:=moi; else d.accord_b:=moi; end if;
    elsif p_action='annuler' and signe then
      if d.rencontre<=now() then raise exception 'Le match a commencé. Déclare le résultat.'; end if;
      d.termine:=true; d.fin:='annule'; d.annule_a:=cote_a; d.clos_le:=clock_timestamp();
    elsif p_action='appel' and signe then
      if d.appel_le is not null then raise exception 'L’administration est déjà prévenue.'; end if;
      if not public.clan_defi_appel(d) then raise exception 'Essayez d’abord de vous mettre d’accord sur le résultat.'; end if;
      d.appel_le:=clock_timestamp(); d.litige_le:=coalesce(d.litige_le,d.appel_le);
    elsif p_action='declarer' and signe and d.rencontre>now() then
      raise exception 'Le résultat se déclare après le début du match.';
    elsif p_action='declarer' and signe and d.resultat is null and p->>'resultat' in ('1','0','-1') then
      d.resultat:=(p->>'resultat')::int * case when cote_a then 1 else -1 end;
      d.auteur:=moi; d.declare_a:=cote_a;
    elsif p_action in ('valider','contester') and d.declare_a<>cote_a and d.auteur<>moi then
      if p_action='valider' then d.termine:=true; d.clos_le:=clock_timestamp();
      else d.resultat:=null; d.declare_a:=null; d.auteur:=null; d.litige_le:=coalesce(d.litige_le,clock_timestamp()); end if;
    else raise exception 'Action impossible à cette étape.'; end if;
  end if;
  if nouveau or p_action='modifier' then
    if coalesce(p->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$' then
      raise exception 'Indique la date et l’heure du match.';
    end if;
    d.mode:=p->>'mode'; d.taille:=(p->>'taille')::int; d.carte:=trim(p->>'carte');
    d.rencontre:=(p->>'date')::timestamp at time zone 'Indian/Antananarivo';
    if d.rencontre<=now() then raise exception 'Choisis une date à venir.'; end if;
    d.enjeu:=trim(p->>'enjeu'); d.message:=trim(p->>'message');
    d.accord_a:=null; d.accord_b:=null;
  end if;
  if nouveau then
    insert into public.clan_defis(clan_a,clan_b,joueur,equipe,mode,taille,carte,rencontre,enjeu,message)
      values(d.clan_a,d.clan_b,d.joueur,d.equipe,d.mode,d.taille,d.carte,d.rencontre,d.enjeu,d.message);
  elsif p_action<>'refuser' then
    update public.clan_defis set mode=d.mode,taille=d.taille,carte=d.carte,rencontre=d.rencontre,
      enjeu=d.enjeu,message=d.message,accord_a=d.accord_a,accord_b=d.accord_b,revision=d.revision+1,
      resultat=d.resultat,auteur=d.auteur,declare_a=d.declare_a,termine=d.termine,
      fin=d.fin,annule_a=d.annule_a,litige_le=d.litige_le,appel_le=d.appel_le,clos_le=d.clos_le where id=d.id;
  end if;
  match:=(select nom from public.clans where id=d.clan_a)||' contre '||coalesce((select nom from public.clans where id=d.clan_b),'Équipe libre');
  camp:=case when cote_a then (select nom from public.clans where id=d.clan_a)
    else coalesce((select nom from public.clans where id=d.clan_b),'Équipe libre') end;
  appel:=d.appel_le is not null and not nouveau;
  suite:=case when p_action='annuler' then 'Défi annulé par '||camp||' · '||match||' · Mon compte → Clans.'
    when p_action='contester' then 'Résultat contesté · '||match||'. Expliquez-vous dans la discussion du litige · Mon compte → Clans.'
    when p_action='appel' then 'Appel à l’administration · '||match||' · Mon compte → Clans.' end;
  if p_action='appel' then
    perform public.clan_avertir_admin('Défi à trancher · '||match||' · Mon compte → Clans.',moi);
  elsif appel and p_action='valider' then
    perform public.clan_avertir_admin('Défi réglé par les deux camps · '||match||' · Mon compte → Clans.',moi);
  end if;
  for dest in
    select membre_id from public.clan_joueurs where role in ('chef','vice_chef')
      and clan_id in (d.clan_a,d.clan_b) and membre_id<>moi
    union select d.joueur where d.joueur<>moi
  loop
    -- L'administration, si elle dirige aussi un camp, a déjà reçu l'alerte de l'appel.
    continue when p_action='appel' and exists(select from public.admins a join public.membres m using(user_id) where m.id=dest);
    perform public.notifier(dest,case when suite is not null then suite when nouveau then 'Nouveau défi amical.' when p_action='refuser' then 'Défi amical retiré ou refusé.'
      else 'Réponse à un défi amical.' end || ' Mon compte → Clans → Défis et amicaux.');
  end loop;
end $function$;

create or replace function public.mes_defis()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',d.id,'revision',d.revision,'a',a.nom,'b',coalesce(b.nom,'Équipe libre'),
    'equipe',d.equipe,'mode',d.mode,'taille',d.taille,'carte',d.carte,'enjeu',d.enjeu,'message',d.message,
    'date',to_char(d.rencontre at time zone 'Indian/Antananarivo','YYYY-MM-DD"T"HH24:MI'),
    'accord_a',d.accord_a is not null,'accord_b',d.accord_b is not null,
    'camp_a',j.clan_id=d.clan_a and d.joueur is distinct from moi,
    'signer',coalesce(d.joueur=moi or public.pouvoir_clan(j.clan_id),false),
    'resultat',d.resultat,'declare_a',d.declare_a,'termine',d.termine,
    'fin',d.fin,'annule_a',d.annule_a,'par_admin',d.par_admin,'appel',d.appel_le is not null,'appel_possible',public.clan_defi_appel(d),
    'litige',d.litige_le is not null and (d.clos_le is null
      or d.clos_le+make_interval(days=>public.equipe_param_int('discussions_conservation_jours',30))>now())
  ) order by d.termine,d.rencontre desc),'[]')
  from public.inscrit_clans() moi join public.clan_defis d on moi is not null
  join public.clans a on a.id=d.clan_a left join public.clans b on b.id=d.clan_b
  left join public.clan_joueurs j on j.membre_id=moi and j.clan_id in (d.clan_a,d.clan_b)
    and j.role in ('chef','vice_chef')
  where d.joueur=moi or j.membre_id is not null
$function$;

-- Défis en appel, pour l'administration seule.
create function public.defis_en_appel() returns jsonb
language sql stable security definer set search_path='' as $$
  select case when public.est_admin() then coalesce(jsonb_agg(jsonb_build_object(
    'id',d.id,'revision',d.revision,'a',a.nom,'b',coalesce(b.nom,'Équipe libre'),'equipe',d.equipe,
    'mode',d.mode,'taille',d.taille,'carte',d.carte,'enjeu',d.enjeu,
    'date',to_char(d.rencontre at time zone 'Indian/Antananarivo','YYYY-MM-DD"T"HH24:MI'),
    'resultat',d.resultat,'declare_a',d.declare_a) order by d.appel_le),'[]') end
  from public.clan_defis d join public.clans a on a.id=d.clan_a left join public.clans b on b.id=d.clan_b
  where d.appel_le is not null and not d.termine
$$;

-- Décision de l'administration : 1 (camp A gagne), 0, -1, ou « sans_resultat ».
create function public.trancher_defi(p_id bigint, p_revision int, p_resultat text) returns void
language plpgsql security definer set search_path='' as $$
declare d public.clan_defis; moi bigint; dest bigint; match text;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  if not coalesce(public.est_admin(),false) then raise exception 'Réservé à Katana.'; end if;
  select * into d from public.clan_defis where id=p_id for update;
  if not found or d.appel_le is null or d.termine then raise exception 'Ce défi n’attend plus de décision.'; end if;
  if d.revision is distinct from p_revision then raise exception 'Rouvre les défis pour voir la dernière réponse.'; end if;
  if p_resultat is null or p_resultat not in ('1','0','-1','sans_resultat') then raise exception 'Choisis une décision.'; end if;
  update public.clan_defis set termine=true,clos_le=clock_timestamp(),par_admin=true,revision=revision+1,declare_a=null,auteur=null,
    resultat=case when p_resultat<>'sans_resultat' then p_resultat::int end,
    fin=case when p_resultat='sans_resultat' then 'sans_resultat' end where id=d.id;
  select id into moi from public.membres where user_id=auth.uid();
  match:=(select nom from public.clans where id=d.clan_a)||' contre '||coalesce((select nom from public.clans where id=d.clan_b),'Équipe libre');
  for dest in
    select membre_id from public.clan_joueurs where role in ('chef','vice_chef')
      and clan_id in (d.clan_a,d.clan_b) and membre_id is distinct from moi
    union select d.joueur where d.joueur is distinct from moi and d.joueur is not null
  loop
    perform public.notifier(dest,'Décision de l’administration sur un défi · '||match||' · Mon compte → Clans.');
  end loop;
end $$;

-- Un camp n'existe plus (clan archivé ou compte effacé) : ses défis en cours se ferment et l'autre camp est prévenu.
create function public.clan_defis_fermer(p_clan bigint, p_joueur bigint) returns void
language plpgsql set search_path='' as $$
declare d public.clan_defis; dest bigint; nom text;
begin
  nom:=coalesce((select c.nom from public.clans c where c.id=p_clan),'Équipe libre');
  for d in update public.clan_defis set termine=true,fin='disparu',resultat=null,declare_a=null,auteur=null,
      clos_le=clock_timestamp(),revision=revision+1
      where not termine and (p_clan in (clan_a,clan_b) or joueur=p_joueur) returning * loop
    for dest in
      select membre_id from public.clan_joueurs where role in ('chef','vice_chef')
        and clan_id in (d.clan_a,d.clan_b) and clan_id is distinct from p_clan
      union select d.joueur where d.joueur is not null and d.joueur is distinct from p_joueur
    loop
      perform public.notifier(dest,'Défi fermé · '||nom||' n’existe plus sur le site · Mon compte → Clans.');
    end loop;
  end loop;
end $$;

create function public.clan_archive_defis() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform public.clan_defis_fermer(new.id,null);
  return null;
end $$;
create trigger clan_archive_defis after update of statut on public.clans
  for each row when (new.statut='archive' and old.statut is distinct from 'archive')
  execute function public.clan_archive_defis();

create or replace function public.clan_effacement()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c bigint; r record; dest bigint;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  select clan_id into c from public.clan_joueurs where membre_id=new.id and role='chef';
  delete from public.clan_joueurs where membre_id=new.id and role is not null;
  if c is not null then perform public.clan_sans_chef(c); end if;
  for r in update public.clan_dossiers set etat='annule' where demandeur=new.id and etat in ('collecte','examen') returning id,nom loop
    for dest in select joueur from public.clan_dossier_joueurs where dossier=r.id and joueur<>new.id and reponse<>'non' loop
      perform public.notifier(dest,'Création annulée · '||r.nom||' · Mon compte → Clans.');
    end loop;
  end loop;
  perform public.clan_defis_fermer(null,new.id);
  update public.clan_motifs set commentaire=null where auteur=new.id and commentaire is not null;
  return null;
end $function$;

-- Historique des amicaux : jamais un défi annulé, fermé ou sans résultat.
create or replace function public.fiche_clan(p_clan bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (to_jsonb(c)-'chef_absent'-'essai'-'classement_interne') || jsonb_build_object('gestion',public.gestion_clan(c.id),
    'effectif',(select count(*) from public.clan_joueurs where clan_id=c.id and role is not null),
    'officiels',coalesce((select jsonb_agg(jsonb_build_object('jour',o.jour,'adversaire',a.nom,
      'resultat',case when c.id=o.clan_a then o.resultat else -o.resultat end,'finale',o.finale)
      order by o.jour desc,o.id desc) from public.clan_officiels o
      join public.clans a on a.id=case when c.id=o.clan_a then o.clan_b else o.clan_a end
      where c.id in (o.clan_a,o.clan_b)),'[]'),
    'gestion_defis',exists(select from public.clan_joueurs j where j.clan_id=c.id and j.membre_id=moi and j.role in ('chef','vice_chef')),
    'defier',exists(select from public.clan_joueurs j join public.clans a on a.id=j.clan_id
      where j.membre_id=moi and j.role in ('chef','vice_chef') and a.id<>c.id and a.statut='reconnu'),
    'amicaux',case when c.amicaux_publics or exists(select from public.clan_joueurs j
        where j.clan_id=c.id and j.membre_id=moi and j.role is not null) then
      coalesce((select jsonb_agg(jsonb_build_object('date',(d.rencontre at time zone 'Indian/Antananarivo')::date,
        'adversaire',coalesce(x.nom,'Équipe libre'),'resultat',case when c.id=d.clan_a then d.resultat else -d.resultat end)
        order by d.rencontre desc) from public.clan_defis d
        left join public.clans x on x.id=case when c.id=d.clan_a then d.clan_b else d.clan_a end
        where d.termine and d.fin is null and c.id in (d.clan_a,d.clan_b)), '[]') end,
    'blocage',case
      when public.clan_restriction(c.id,moi,'candidature') is not null then public.clan_restriction(c.id,moi,'candidature')
      when not public.clan_libre(moi) then 'Tu as déjà un clan ou une création en cours.'
      when exists(select from public.clan_joueurs where clan_id=c.id and membre_id=moi and etat='banni')
        then 'Tu ne peux pas rejoindre ce clan.'
      when exists(select from public.clan_candidatures where clan_id=c.id and joueur=moi and type='candidature'
        and statut='attente' and (expire_le is null or expire_le>now())) then 'Candidature déjà envoyée.' end)
  from public.clans c cross join public.inscrit_clans() moi
  where c.id=p_clan and c.statut='reconnu' and moi is not null
$function$;

create or replace function public.clans_a_traiter()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'dossiers',(select count(*) from public.clan_dossiers d where public.clan_dossier_a_decider(d.id)),
    'directions',(select count(*) from public.clan_demandes_direction d join public.clans c on c.id=d.clan_id
      where d.decision is null and c.statut='reconnu'),
    'defis',(select count(*) from public.clan_defis where appel_le is not null and not termine),
    'clans',(select string_agg(distinct c.nom,', ') from public.clan_demandes_direction d join public.clans c on c.id=d.clan_id
      where d.decision is null and c.statut='reconnu'))
  where public.est_admin()
$function$;

-- ---------- D2 : départ pendant une suspension ; D5 : bannissement de l'administration ----------
create or replace function public.clan_sortir(c bigint, periode_id bigint, action text, motif_saisi text, commentaire text, jours integer, ancien boolean, dossier_id bigint DEFAULT NULL::bigint)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  moi bigint; j public.clan_joueurs%rowtype; nom_clan text; instant timestamptz;
  motif text:=regexp_replace(motif_saisi,'^[[:space:]]+|[[:space:]]+$','','g');
  actif boolean:=exists(select from public.parametres where cle='clans_actifs' and valeur='true');
begin
  select id into moi from public.membres where user_id=auth.uid() and not donnees_effacees
    and (action='depart' or not public.est_suspendu(id,now())) and (statut='actif' or (ancien and action='depart'));
  if moi is null or (not ancien and case when action='depart'
    then not (actif or coalesce(public.est_admin(),false)) else public.inscrit_clans() is null end) or (ancien and actif) then raise exception 'Action indisponible.'; end if;
  select nom into nom_clan from public.clans where id=c and statut='reconnu' for update;
  if not found then raise exception 'Clan indisponible.'; end if;
  select x.* into j from public.clan_joueurs x join public.clan_parcours p on p.joueur=x.membre_id and p.clan_id=x.clan_id
    where p.id=periode_id and p.fin is null and x.clan_id=c for update of x;
  if not found then raise exception 'Affiliation terminée. Actualise la page.'; end if;
  if action is null or action not in ('depart','exclusion','bannissement')
    or coalesce(motif,'')='' or length(motif)>500 or length(commentaire)>500 then raise exception 'Motif ou commentaire invalide.'; end if;
  if commentaire is not null and (action<>'depart' or motif<>'Raison personnelle') then raise exception 'Commentaire non autorisé.'; end if;
  if action='depart' then
    if moi<>j.membre_id then raise exception 'Départ non autorisé.'; end if;
    if not ancien and motif not in ('Manque de disponibilité','Manque d’activité du clan','Mauvaise ambiance',
      'Problème avec la direction','Conflit avec un membre','Objectifs différents','Souhait de rejoindre un autre clan',
      'Création de son propre clan','Arrêt du jeu','Raison personnelle','Je préfère ne pas préciser')
      then raise exception 'Choisis un motif dans la liste.'; end if;
    if not ancien and j.role='chef' and not public.clan_successeur(c,moi) then raise exception 'Propose d’abord un successeur disponible.'; end if;
  elsif dossier_id is not null then
    if not coalesce(public.est_admin(),false) or j.role<>'vice_chef' then raise exception 'Décision indisponible.'; end if;
  elsif j.etat<>'membre' or j.membre_id=moi or not (case when ancien then exists(
      select from public.clan_joueurs where clan_id=c and membre_id=moi and role='chef') else public.pouvoir_clan(c) end)
    then raise exception 'Action non autorisée.';
  elsif j.role='vice_chef' and (action='bannissement' or exists(select from public.clan_demandes_direction
      where clan_id=c and cible=j.membre_id and sujet='bannissement' and decision is null))
    then raise exception 'Décision réservée à Katana.'; end if;
  if action='bannissement' then
    if jours is null or jours not in (0,1,3,7,14,30,90) then raise exception 'Choisis une durée valide.'; end if;
    instant:=clock_timestamp();
    insert into public.clan_bannissements(clan_id,joueur,periode,dossier,debut,echeance,responsable,par_admin)
      values(c,j.membre_id,periode_id,dossier_id,instant,instant+make_interval(hours=>nullif(jours,0)*24),moi,
        dossier_id is not null or (coalesce(public.est_admin(),false) and public.clan_relai(c)='admin'));
  end if;
  -- Seules les interdictions sans échéance gardent la ligne de compatibilité 0053.
  if action='bannissement' and jours=0 then
    update public.clan_joueurs set etat='banni' where clan_id=c and membre_id=j.membre_id;
  else
    delete from public.clan_joueurs where clan_id=c and membre_id=j.membre_id;
  end if;
  update public.clan_parcours set sortie=action where id=periode_id;
  insert into public.clan_motifs values(periode_id,moi,motif,commentaire);
  if j.role='chef' then perform public.clan_sans_chef(c,moi); end if;
  if action<>'depart' and dossier_id is null then
    perform public.notifier(j.membre_id,'Fin de ton affiliation · '||nom_clan||' · Mon compte → Clans.');
  end if;
end $function$;

create or replace function public.sortie_clan(p_clan bigint, p_id bigint, p_action text, p_motif text DEFAULT NULL::text, p_commentaire text DEFAULT NULL::text, p_jours integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi bigint; cible bigint; admin boolean:=coalesce(public.est_admin(),false);
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  moi:=public.inscrit_clans();
  if moi is null and p_action is distinct from 'depart' then raise exception 'Compte indisponible.'; end if;
  if p_action='lever' then
    if exists(select from public.clan_bannissements where id=p_id and clan_id=p_clan and par_admin) then
      if not admin then raise exception 'Bannissement décidé par l’administration : elle seule peut le lever.'; end if;
    elsif not public.gestion_clan(p_clan) then raise exception 'Gestion réservée au clan.'; end if;
    update public.clan_bannissements set leve_le=clock_timestamp(),leve_par=moi
      where id=p_id and clan_id=p_clan and leve_le is null and (echeance is null or echeance>clock_timestamp())
      returning joueur into cible;
    if not found then raise exception 'Bannissement terminé ou inconnu.'; end if;
    delete from public.clan_joueurs where clan_id=p_clan and membre_id=cible and etat='banni';
  else
    perform public.clan_sortir(p_clan,p_id,p_action,p_motif,p_commentaire,p_jours,false);
  end if;
end $function$;

create or replace function public.gerer_clan(p_action text, p_clan bigint DEFAULT NULL::bigint, p_joueur bigint DEFAULT NULL::bigint, p_motif text DEFAULT NULL::text, p_nom text DEFAULT NULL::text, p_matricule integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi bigint; periode bigint;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  if p_action in ('demander','annuler','accepter','refuser') then
    perform public.clan_traiter(case p_action when 'demander' then 'postuler' when 'annuler' then 'retirer' else p_action end,
      p_clan,null,p_joueur,null,false,true);
  elsif p_action in ('creer','nommer') then
    if p_action='nommer' and not exists(select from public.clans where id=p_clan and statut='reconnu')
      then raise exception 'Clan indisponible.'; end if;
    if exists(select from public.membres where matricule=p_matricule and public.est_suspendu(id,now()))
      then raise exception 'Joueur indisponible.'; end if;
    perform public.gerer_clan_73(p_action,p_clan,p_joueur,p_motif,p_nom,p_matricule);
  elsif p_action in ('quitter','bannir','debannir') and not exists(
    select from public.parametres where cle='clans_actifs' and valeur='true') then
    select id into moi from public.membres where user_id=auth.uid() and not donnees_effacees;
    if p_action='debannir' then
      if not exists(select from public.clan_joueurs x join public.membres m on m.id=x.membre_id
        where clan_id=p_clan and membre_id=moi and role='chef' and m.statut='actif' and not public.est_suspendu(moi,now()))
        then raise exception 'Seul le chef peut décider.'; end if;
      if exists(select from public.clan_bannissements where clan_id=p_clan and joueur=p_joueur and leve_le is null
        and par_admin and (echeance is null or echeance>clock_timestamp())) then
        raise exception 'Bannissement décidé par l’administration : elle seule peut le lever.'; end if;
      update public.clan_bannissements set leve_le=clock_timestamp(),leve_par=moi where clan_id=p_clan
        and joueur=p_joueur and leve_le is null and (echeance is null or echeance>clock_timestamp());
      if not found then raise exception 'Interdiction terminée.'; end if;
      delete from public.clan_joueurs where clan_id=p_clan and membre_id=p_joueur and etat='banni';
    else
      select id into periode from public.clan_parcours where clan_id=p_clan and fin is null
        and joueur=case when p_action='quitter' then moi else p_joueur end;
      perform public.clan_sortir(p_clan,periode,case when p_action='quitter' then 'depart' else 'bannissement' end,
        p_motif,null,0,true);
    end if;
  else raise exception 'Actualise la page pour cette action.'; end if;
end $function$;

create or replace function public.mes_clans()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with effectif as (
    select clan_id,membre_id,etat,role from public.clan_joueurs
    union all
    select clan_id,joueur,'banni',null from public.clan_bannissements
      where leve_le is null and echeance>now()
    union all
    select clan_id,joueur,'demande',null from public.clan_candidatures
      where type='candidature' and statut='attente' and (expire_le is null or expire_le>now())
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id, 'nom', c.nom, 'chef', chef.nom_gamer, 'etat', moi.etat,
    'periode',case when public.inscrit_clans() is not null or (m.statut='actif' and public.lire_param('clans_actifs')='true') then
      (select id from public.clan_parcours where joueur=m.id and clan_id=c.id and fin is null) end,
    'suspendu',public.est_suspendu(m.id,now()),
    'depart',moi.etat='membre' or (moi.etat='chef' and public.clan_successeur(c.id,m.id)),
    'restriction',case when public.inscrit_clans() is not null and moi.etat is distinct from 'chef'
      and moi.etat is distinct from 'membre' then public.clan_restriction(c.id,m.id,'candidature') end,
    'pouvoir', public.inscrit_clans() is not null and public.pouvoir_clan(c.id),
    'gestion', public.gestion_clan(c.id),
    'joueurs', case when (public.gestion_clan(c.id) or (moi.etat='chef' and not exists(
      select from public.parametres where cle='clans_actifs' and valeur='true'))) and m.statut = 'actif' then (
      select jsonb_agg(jsonb_build_object('id', j.membre_id, 'nom', p.nom_gamer,
        'matricule', p.matricule, 'etat', j.etat, 'role',j.role) order by p.nom_gamer)
      from effectif j join public.membres p on p.id = j.membre_id
      where j.clan_id = c.id and j.etat <> 'chef' and not p.donnees_effacees
    ) end) order by lower(c.nom)), '[]'::jsonb)
  from public.membres m cross join public.clans c
  left join effectif moi on moi.membre_id = m.id and moi.clan_id = c.id
  left join effectif dir on dir.clan_id = c.id and dir.etat = 'chef'
  left join public.membres chef on chef.id = dir.membre_id and chef.statut = 'actif' and not chef.donnees_effacees
  where c.statut='reconnu' and m.user_id = auth.uid() and not m.donnees_effacees
    and (m.statut = 'actif' or moi.etat is not null or public.est_admin())
    and (public.inscrit_clans() is not null or public.gestion_clan(c.id) or chef.id is not null or moi.etat is not null or public.est_admin())
$function$;

create or replace function public.effectif_clan(p_clan bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('moi',m.id,'pouvoir',public.pouvoir_clan(c.id),'absence',c.chef_absent,
    'relai',public.clan_relai(c.id),'essai',c.essai,
    'joueurs',coalesce((select jsonb_agg(jsonb_build_object('id',j.membre_id,'nom',p.nom_gamer,
      'matricule',p.matricule,'role',j.role,'fondateur',j.fondateur,
      'periode',(select id from public.clan_parcours where joueur=j.membre_id and fin is null),
      'eligible',case when public.pouvoir_clan(c.id) then public.clan_eligible(c.id,j.membre_id) end) order by p.nom_gamer)
      from public.clan_joueurs j join public.membres p on p.id=j.membre_id
      where j.clan_id=c.id and j.role is not null and not p.donnees_effacees),'[]'),
    'bans',case when public.gestion_clan(c.id) or public.est_admin() then (select jsonb_agg(jsonb_build_object(
      'id',b.id,'nom',p.nom_gamer,'echeance',b.echeance,'debut',b.debut,'par_admin',b.par_admin,
      'levable',case when b.par_admin then coalesce(public.est_admin(),false) else public.gestion_clan(c.id) end) order by b.id desc)
      from public.clan_bannissements b join public.membres p on p.id=b.joueur
      where b.clan_id=c.id and b.leve_le is null and (b.echeance is null or b.echeance>now())
        and (b.par_admin or public.gestion_clan(c.id))) end,
    'sorties',case when public.clan_direction_privee(c.id) then (select jsonb_agg(jsonb_build_object(
      'nom',a.nom_gamer,'fin',p.fin,'type',p.sortie,'motif',t.motif,'commentaire',t.commentaire,
      'leve_le',b.leve_le,'echeance',b.echeance) order by p.fin desc)
      from public.clan_parcours p join public.membres a on a.id=p.joueur
      left join public.clan_motifs t on t.periode=p.id left join public.clan_bannissements b on b.periode=p.id
      where p.clan_id=c.id and p.fin is not null) end,
    'demandes',coalesce((select jsonb_agg(case when public.est_admin() or d.cible=m.id then to_jsonb(d) else to_jsonb(d)-'argument'-'reponse' end || jsonb_build_object('demandeur',a.nom_gamer,'eligible',public.clan_eligible(c.id,d.cible)) order by d.id)
      from public.clan_demandes_direction d join public.membres a on a.id=d.auteur
      where d.clan_id=c.id and d.decision is null and (public.est_admin() or (d.auteur=m.id and public.pouvoir_clan(c.id))
        or (d.sujet='bannissement' and d.cible=m.id))),'[]'))
  from public.clans c join public.membres m on m.id=public.inscrit_clans()
  where c.id=p_clan and c.statut='reconnu' and (public.est_admin() or exists(
    select from public.clan_joueurs where clan_id=c.id and membre_id=m.id and role is not null))
$function$;

revoke all on function public.clan_defi_appel(public.clan_defis),public.clan_defis_fermer(bigint,bigint),
  public.clan_archive_defis(),public.defis_en_appel(),public.trancher_defi(bigint,int,text) from public,anon,authenticated;
grant execute on function public.defis_en_appel(),public.trancher_defi(bigint,int,text) to authenticated;
commit;
