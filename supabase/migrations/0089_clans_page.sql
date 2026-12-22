-- Refonte des clans, étape 1 (docs/REFONTE-CLAN.md, parties C1, C2 et F).
-- Un visiteur reçoit quatre champs par clan : identifiant, nom, logo, recrutement. Rien d'autre.
-- L'ordre des cartes est calculé ici, le même pour tous : fiches complètes, puis incomplètes.
-- Dans chaque groupe, la première carte passe en dernier chaque jour à minuit (Madagascar).
begin;

create function public.ordre_clans(p_jour date default (now() at time zone 'Indian/Antananarivo')::date)
returns table(id bigint, place bigint)
language sql stable set search_path='' as $$
  with groupes as (
    select c.id, coalesce(btrim(c.nom)<>'' and btrim(c.tag)<>'' and btrim(c.logo)<>'' and btrim(c.fondation)<>'',false) complete
    from public.clans c where c.statut='reconnu'
  ), rangs as (
    select g.id, g.complete, row_number() over (partition by g.complete order by g.id)-1 rang,
      count(*) over (partition by g.complete) taille
    from groupes g
  )
  select r.id, row_number() over (order by r.complete desc,
    (r.rang-(p_jour-date '1970-01-01')%r.taille+r.taille)%r.taille)
  from rangs r
$$;

create function public.clans_publics() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'nom',c.nom,'logo',c.logo,
    'recrutement_ouvert',c.recrutement_ouvert) order by o.place),'[]')
  from public.ordre_clans() o join public.clans c on c.id=o.id
  where exists(select from public.parametres where cle='clans_actifs' and valeur='true')
$$;

-- Mêmes champs qu'avant pour les inscrits, seul l'ordre change.
create or replace function public.annuaire_clans() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'nom',c.nom,'tag',c.tag,'province',c.province,
    'modes',c.modes,'recrutement_ouvert',c.recrutement_ouvert,'logo',c.logo) order by o.place),'[]')
  from public.ordre_clans() o join public.clans c on c.id=o.id
  where (select public.inscrit_clans()) is not null
$$;

-- « affilie » : le joueur connecté fait-il partie de ce clan ? Rien sur les autres. Reste identique à 0087.
create or replace function public.fiche_clan(p_clan bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (to_jsonb(c)-'chef_absent'-'essai'-'classement_interne') || jsonb_build_object('gestion',public.gestion_clan(c.id),
    'affilie',exists(select from public.clan_joueurs j where j.clan_id=c.id and j.membre_id=moi and j.role is not null),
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

revoke all on function public.ordre_clans(date),public.clans_publics() from public,anon,authenticated;
grant execute on function public.clans_publics() to anon,authenticated;
commit;
