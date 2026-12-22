-- Refonte des clans, étape 2 (docs/REFONTE-CLAN.md, parties C3, E et H).
-- Couleur du clan : huit valeurs, choisie par ceux qui modifient déjà la fiche (gestion_clan).
-- fiche_clan : noms de gamer du chef et des vice-chefs, pour les inscrits validés. Ni matricule, ni identifiant, ni autre affilié.
-- mes_clans : son propre rôle et le logo de son propre clan.
-- clans_publics et annuaire_clans ne changent pas : la couleur n'y figure pas.
begin;

create function public.couleur_clan(p text) returns boolean
language sql immutable set search_path='' as $$
  select p in ('acier','glace','cyan','ocean','indigo','violet','turquoise','sauge')
$$;
revoke all on function public.couleur_clan(text) from public,anon,authenticated;
grant execute on function public.couleur_clan(text) to service_role;

alter table public.clans add column couleur text not null default 'acier'
  constraint clans_couleur_check check (public.couleur_clan(couleur));

-- Identique à 0089, avec « responsables ». La couleur suit la ligne du clan.
CREATE OR REPLACE FUNCTION public.fiche_clan(p_clan bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (to_jsonb(c)-'chef_absent'-'essai'-'classement_interne') || jsonb_build_object('gestion',public.gestion_clan(c.id),
    'affilie',exists(select from public.clan_joueurs j where j.clan_id=c.id and j.membre_id=moi and j.role is not null),
    'effectif',(select count(*) from public.clan_joueurs where clan_id=c.id and role is not null),
    'responsables',coalesce((select jsonb_agg(jsonb_build_object('nom',p.nom_gamer,'role',j.role)
      order by j.role<>'chef',lower(p.nom_gamer),p.id) from public.clan_joueurs j join public.membres p on p.id=j.membre_id
      where j.clan_id=c.id and j.role in ('chef','vice_chef') and p.statut='actif' and not p.donnees_effacees),'[]'),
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

-- Identique à 0087, avec « role » et « logo ».
CREATE OR REPLACE FUNCTION public.mes_clans()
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
    'role', moi.role, 'logo', case when moi.role is not null then c.logo end,
    'periode',case when public.inscrit_clans() is not null or (m.statut='actif' and public.lire_param('clans_actifs')='true') then
      (select id from public.clan_parcours where joueur=m.id and clan_id=c.id and fin is null) end,
    'suspendu',public.est_suspendu(m.id,now()),
    'depart',moi.etat='membre' or (moi.etat='chef' and public.clan_successeur(c.id,m.id)),
    'restriction',case when public.inscrit_clans() is not null and moi.etat is distinct from 'chef'
      and moi.etat is distinct from 'membre' then public.clan_restriction(c.id,m.id,'candidature') end,
    'pouvoir', public.inscrit_clans() is not null and public.pouvoir_clan(c.id),
    'gestion', public.gestion_clan(c.id)) order by lower(c.nom)), '[]'::jsonb)
  from public.membres m cross join public.clans c
  left join effectif moi on moi.membre_id = m.id and moi.clan_id = c.id
  left join effectif dir on dir.clan_id = c.id and dir.etat = 'chef'
  left join public.membres chef on chef.id = dir.membre_id and chef.statut = 'actif' and not chef.donnees_effacees
  where c.statut='reconnu' and m.user_id = auth.uid() and not m.donnees_effacees
    and (m.statut = 'actif' or moi.etat is not null or public.est_admin())
    and (public.inscrit_clans() is not null or public.gestion_clan(c.id) or chef.id is not null or moi.etat is not null or public.est_admin())
$function$;

-- Identique à la version en place, avec la couleur (inchangée si l'écran ne l'envoie pas).
CREATE OR REPLACE FUNCTION public.modifier_clan(p_clan bigint, p_fiche jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  ancien public.clans%rowtype; nouveau public.clans%rowtype;
  auteur bigint := public.inscrit_clans(); admin_id bigint; champ text; changements text;
  chemin text := p_fiche->>'logo'; v_liens jsonb := coalesce(p_fiche->'liens','[]');
  v_modes jsonb := p_fiche->'modes'; v_fondation text;
begin
  select * into ancien from public.clans where id=p_clan for update;
  if not found or not public.gestion_clan(p_clan) then raise exception 'Modification réservée au chef et aux vice-chefs.'; end if;
  v_fondation := coalesce(nullif(trim(p_fiche->>'fondation'),''),to_char(ancien.cree_le at time zone 'Indian/Antananarivo','DD/MM/YYYY'));
  if jsonb_typeof(p_fiche->'nom') is distinct from 'string'
    or jsonb_typeof(p_fiche->'tag') is distinct from 'string'
    or coalesce(p_fiche->>'nom','') !~ '[^[:space:]]' or nullif(trim(p_fiche->>'tag'),'') is null
    or coalesce(v_fondation,'') !~ '[^[:space:]]' or length(v_fondation)>60 or (p_fiche->>'tag') ~ '[[:space:]]'
    then raise exception 'Vérifie le nom, le tag sans espaces et la fondation.'; end if;
  if chemin is null or split_part(chemin,'/',1)<>p_clan::text or chemin !~ '^[0-9]+/[a-z0-9-]{1,80}\.webp$'
    or not exists(select from storage.objects where bucket_id='clans' and name=chemin)
    then raise exception 'Choisis un logo pour ce clan.'; end if;
  if length(p_fiche->>'nom')>60 or length(p_fiche->>'tag')>24 then
    raise exception 'Nom limité à 60 caractères et tag à 24.';
  end if;
  if jsonb_typeof(v_liens) <> 'array' or exists(select from jsonb_array_elements_text(v_liens) l
    where l is null or l !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]\\]*)?$'
      or l ~* '(messenger|[/.]m\.me(/|$)|facebook\.com/(messages|groups/[^/]+/chats)|[/.]msng\.link/)')
    then raise exception 'Indique un lien HTTPS par ligne, sans Messenger.'; end if;
  if v_modes is null or jsonb_typeof(v_modes)<>'object' or not v_modes ?& array['guerre','extraction','detonation']
    or exists(select from jsonb_each_text(v_modes) where key not in ('guerre','extraction','detonation')
      or value is null or value not in ('1','2','3','non_pratique'))
    or exists(select from jsonb_each_text(v_modes) where value<>'non_pratique' group by value having count(*)>1)
    then raise exception 'Choisis une priorité différente pour chaque mode pratiqué.'; end if;
  if p_fiche ? 'couleur' and not coalesce(public.couleur_clan(p_fiche->>'couleur'),false)
    then raise exception 'Choisis une couleur de la liste.'; end if;
  update public.clans set nom=trim(p_fiche->>'nom'),tag=trim(p_fiche->>'tag'),logo=chemin,
    devise=trim(p_fiche->>'devise'),description=trim(p_fiche->>'description'),province=trim(p_fiche->>'province'),
    conditions_recrutement=case when p_fiche ? 'conditions_recrutement'
      then trim(p_fiche->>'conditions_recrutement') else ancien.conditions_recrutement end,
    fondation=v_fondation,reglement=trim(p_fiche->>'reglement'),liens=v_liens,modes=v_modes,
    recrutement_ouvert=coalesce((p_fiche->>'recrutement_ouvert')::boolean,ancien.recrutement_ouvert),modifie_le=now(),
    couleur=case when p_fiche ? 'couleur' then p_fiche->>'couleur' else ancien.couleur end
    where id=p_clan returning * into nouveau;
  foreach champ in array array['nom','tag','logo'] loop
    if to_jsonb(ancien)->>champ is distinct from to_jsonb(nouveau)->>champ then
      insert into public.clan_historique(clan_id,membre_id,champ,avant,apres)
        values(p_clan,auteur,champ,to_jsonb(ancien)->>champ,to_jsonb(nouveau)->>champ);
      changements := concat_ws(', ',changements,champ);
    end if;
  end loop;
  if changements is not null then
    select m.id into admin_id from public.admins a join public.membres m using(user_id);
    if admin_id is not null then perform public.notifier(admin_id,'Clan '||nouveau.nom||' ['||nouveau.tag||'] · modification du clan ('||changements||').'); end if;
  end if;
exception when unique_violation then raise exception 'Nom ou tag déjà pris.';
end $function$;
commit;
