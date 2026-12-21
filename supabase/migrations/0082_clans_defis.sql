-- Amicaux. A est toujours un clan, B un clan ou l'inscrit qui relève.
begin;
alter table public.clans add column defis_ouverts boolean not null default false,
  add column amicaux_publics boolean not null default false;
create table public.clan_defis (
  id bigint generated always as identity primary key,
  clan_a bigint not null references public.clans,
  clan_b bigint references public.clans,
  joueur bigint references public.membres,
  equipe text,
  check (clan_a <> clan_b),
  check ((clan_b is not null and joueur is null and equipe is null)
    or (clan_b is null and joueur is not null and equipe is not null and length(equipe) between 1 and 300)),
  mode text not null check (mode in ('Guerre','Détonation')),
  taille int not null check (taille between 1 and case mode when 'Guerre' then 20 else 5 end),
  rencontre timestamptz not null check (isfinite(rencontre)),
  carte text not null check (length(carte) between 1 and 80),
  enjeu text check (length(enjeu)<=300),
  message text check (length(message)<=500),
  revision int not null default 1,
  accord_a bigint, accord_b bigint,
  check (accord_a <> accord_b),
  resultat int check (resultat between -1 and 1), -- vu de A
  auteur bigint, declare_a boolean,
  termine boolean not null default false
);
create index clan_defis_a on public.clan_defis(clan_a);
create index clan_defis_b on public.clan_defis(clan_b);
create index clan_defis_joueur on public.clan_defis(joueur);
alter table public.clan_defis enable row level security;
revoke all on public.clan_defis from public,anon,authenticated;
grant select on public.clan_defis to authenticated;
create policy sauvegarde on public.clan_defis for select to authenticated using ((select public.est_admin()));
grant all on public.clan_defis to service_role;

-- Ne publier que le bilan collectif du côté de la fiche consultée.
create or replace function public.fiche_clan(p_clan bigint) returns jsonb
language sql stable security definer set search_path='' as $$
  select (to_jsonb(c)-'chef_absent'-'essai') || jsonb_build_object('gestion',public.gestion_clan(c.id),
    'gestion_defis',exists(select from public.clan_joueurs j where j.clan_id=c.id and j.membre_id=moi and j.role in ('chef','vice_chef')),
    'defier',exists(select from public.clan_joueurs j join public.clans a on a.id=j.clan_id
      where j.membre_id=moi and j.role in ('chef','vice_chef') and a.id<>c.id and a.statut='reconnu'),
    'amicaux',case when c.amicaux_publics or exists(select from public.clan_joueurs j
        where j.clan_id=c.id and j.membre_id=moi and j.role is not null) then
      coalesce((select jsonb_agg(jsonb_build_object('date',(d.rencontre at time zone 'Indian/Antananarivo')::date,
        'adversaire',coalesce(x.nom,'Équipe libre'),'resultat',case when c.id=d.clan_a then d.resultat else -d.resultat end)
        order by d.rencontre desc) from public.clan_defis d
        left join public.clans x on x.id=case when c.id=d.clan_a then d.clan_b else d.clan_a end
        where d.termine and c.id in (d.clan_a,d.clan_b)), '[]') end,
    'blocage',case
      when public.clan_restriction(c.id,moi,'candidature') is not null then public.clan_restriction(c.id,moi,'candidature')
      when not public.clan_libre(moi) then 'Tu as déjà un clan ou une création en cours.'
      when exists(select from public.clan_joueurs where clan_id=c.id and membre_id=moi and etat='banni')
        then 'Tu ne peux pas rejoindre ce clan.'
      when exists(select from public.clan_candidatures where clan_id=c.id and joueur=moi and type='candidature'
        and statut='attente' and (expire_le is null or expire_le>now())) then 'Candidature déjà envoyée.' end)
  from public.clans c cross join public.inscrit_clans() moi
  where c.id=p_clan and c.statut='reconnu' and moi is not null
$$;

create function public.mes_defis() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',d.id,'revision',d.revision,'a',a.nom,'b',coalesce(b.nom,'Équipe libre'),
    'equipe',d.equipe,'mode',d.mode,'taille',d.taille,'carte',d.carte,'enjeu',d.enjeu,'message',d.message,
    'date',to_char(d.rencontre at time zone 'Indian/Antananarivo','YYYY-MM-DD"T"HH24:MI'),
    'accord_a',d.accord_a is not null,'accord_b',d.accord_b is not null,
    'camp_a',j.clan_id=d.clan_a and d.joueur is distinct from moi,
    'signer',coalesce(j.role='chef' or d.joueur=moi,false),
    'resultat',d.resultat,'declare_a',d.declare_a,'termine',d.termine
  ) order by d.termine,d.rencontre desc),'[]')
  from public.inscrit_clans() moi join public.clan_defis d on moi is not null
  join public.clans a on a.id=d.clan_a left join public.clans b on b.id=d.clan_b
  left join public.clan_joueurs j on j.membre_id=moi and j.clan_id in (d.clan_a,d.clan_b)
    and j.role in ('chef','vice_chef')
  where d.joueur=moi or j.membre_id is not null
$$;

create function public.defi_clan(p_action text, p jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  moi bigint; gestion bigint; chef boolean; cible bigint := (p->>'clan')::bigint;
  d public.clan_defis; cote_a boolean; signe boolean; dest bigint; ouvert boolean;
  nouveau boolean := p_action in ('defier','relever');
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  moi := public.inscrit_clans();
  if moi is null then raise exception 'Accès réservé aux inscrits actifs.'; end if;
  select j.clan_id,j.role='chef' into gestion,chef from public.clan_joueurs j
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
      if moi in (d.accord_a,d.accord_b) or (case when cote_a then d.accord_a else d.accord_b end) is not null
        then raise exception 'Accord déjà donné.'; end if;
      if cote_a then d.accord_a:=moi; else d.accord_b:=moi; end if;
    elsif p_action='declarer' and signe and d.resultat is null and p->>'resultat' in ('1','0','-1') then
      d.resultat:=(p->>'resultat')::int * case when cote_a then 1 else -1 end;
      d.auteur:=moi; d.declare_a:=cote_a;
    elsif p_action in ('valider','contester') and d.declare_a<>cote_a and d.auteur<>moi then
      if p_action='valider' then d.termine:=true;
      else d.resultat:=null; d.declare_a:=null; d.auteur:=null; end if;
    else raise exception 'Action impossible à cette étape.'; end if;
  end if;
  if nouveau or p_action='modifier' then
    if coalesce(p->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$' then
      raise exception 'Indique la date et l’heure du match.';
    end if;
    d.mode:=p->>'mode'; d.taille:=(p->>'taille')::int; d.carte:=trim(p->>'carte');
    d.rencontre:=(p->>'date')::timestamp at time zone 'Indian/Antananarivo';
    d.enjeu:=trim(p->>'enjeu'); d.message:=trim(p->>'message');
    d.accord_a:=null; d.accord_b:=null;
  end if;
  if nouveau then
    insert into public.clan_defis(clan_a,clan_b,joueur,equipe,mode,taille,carte,rencontre,enjeu,message)
      values(d.clan_a,d.clan_b,d.joueur,d.equipe,d.mode,d.taille,d.carte,d.rencontre,d.enjeu,d.message);
  elsif p_action<>'refuser' then
    update public.clan_defis set mode=d.mode,taille=d.taille,carte=d.carte,rencontre=d.rencontre,
      enjeu=d.enjeu,message=d.message,accord_a=d.accord_a,accord_b=d.accord_b,revision=d.revision+1,
      resultat=d.resultat,auteur=d.auteur,declare_a=d.declare_a,termine=d.termine where id=d.id;
  end if;
  for dest in
    select membre_id from public.clan_joueurs where role in ('chef','vice_chef')
      and clan_id in (d.clan_a,d.clan_b) and membre_id<>moi
    union select d.joueur where d.joueur<>moi
  loop
    perform public.notifier(dest,case when nouveau then 'Nouveau défi amical.' when p_action='refuser' then 'Défi amical retiré ou refusé.'
      else 'Réponse à un défi amical.' end || ' Mon compte → Clans → Défis et amicaux.');
  end loop;
end $$;
revoke all on function public.mes_defis(),public.defi_clan(text,jsonb) from public,anon;
grant execute on function public.mes_defis(),public.defi_clan(text,jsonb) to authenticated;

-- Même confidentialité et absence de rappel que pour les trois discussions internes.
alter table public.discussions_groupes drop constraint discussions_groupes_cle_check;
alter table public.discussions_groupes add constraint discussions_groupes_cle_check
  check (cle ~ '^(interclans|general|league|equipe|commandants|m-[0-9]+|e-[0-9]+|c-[0-9]+-(dirigeants|general|competitions))$');
create or replace function public.disc_nom_publie() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.membre_id is null then
    new.nom_publie := null;
  elsif tg_op = 'INSERT' then
    new.nom_publie := case when exists (select 1 from public.discussions_groupes g where g.id = new.groupe_id and (g.clan_id is not null or g.cle='interclans'))
      then (select m.nom_gamer from public.membres m where m.id = new.membre_id and not m.donnees_effacees) end;
  end if;
  return new;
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
end $$;
create or replace function public.discussions_lire(p_cle text, p_apres bigint default null, p_avant bigint default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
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
commit;
