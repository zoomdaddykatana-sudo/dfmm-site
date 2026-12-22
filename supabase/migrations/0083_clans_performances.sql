begin;
alter table public.clans add classement_interne boolean not null default false;

-- Les équipes de l'agenda ne sont pas des clans. Seuls les résultats
-- interclans homologués par DFMM pourront alimenter cette liste.
create table public.clan_officiels (
  id bigint generated always as identity primary key,
  clan_a bigint not null references public.clans,
  clan_b bigint not null references public.clans,
  jour date not null,
  resultat smallint not null check (resultat in (-1,0,1)),
  finale boolean not null default false,
  check (clan_a <> clan_b and (not finale or resultat <> 0))
);
alter table public.clan_officiels enable row level security;
revoke all on public.clan_officiels from anon, authenticated, public;
grant select on public.clan_officiels to authenticated;
create policy sauvegarde on public.clan_officiels for select to authenticated using ((select public.est_admin()));
grant all on public.clan_officiels to service_role;

create function public.performances_clan(p_clan bigint, p_partage boolean default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  moi bigint := public.inscrit_clans();
  gestion boolean;
  direction boolean;
  partage boolean;
  saison public.saisons;
  bilan jsonb;
begin
  select j.role in ('chef','vice_chef'), f.membre_id is not null, c.classement_interne
    into gestion, direction, partage
    from public.clan_joueurs j join public.clans c on c.id=j.clan_id
    left join public.clan_fondateurs f using (clan_id,membre_id)
    where c.id=p_clan and c.statut='reconnu' and j.membre_id=moi and j.role is not null;
  if not found then return null; end if;
  direction := gestion or direction;
  if p_partage is not null then
    if not gestion then raise exception 'Réservé au chef et aux vice-chefs.'; end if;
    update public.clans set classement_interne=p_partage where id=p_clan;
    partage := p_partage;
  end if;
  if not direction and not partage then return null; end if;
  select * into saison from public.saisons where active;
  -- Même instant que ligneCompte dans regles.js. EXISTS évite de doubler
  -- une ligne en cas de chevauchement dans un ancien parcours.
  with lignes as (
    select l.*
    from public.matchs m join public.match_lignes l on l.match_id=m.id
    join public.comptes_jeu c on c.id=l.compte_id and c.membre_id=l.membre_id
    where m.saison_id=saison.id and m.statut='valide'
      and (m.fin at time zone 'Indian/Antananarivo')::date between saison.debut and saison.fin
      and exists(select from public.clan_parcours p where p.clan_id=p_clan and p.joueur=l.membre_id
        and p.depuis<=m.fin and (p.fin is null or m.fin<p.fin))
      and exists(select from public.periodes p where p.membre_id=l.membre_id and p.debut<=m.fin and (p.fin is null or m.fin<p.fin))
      and exists(select from public.comptes_periodes p where p.compte_id=l.compte_id and p.debut<=m.fin and (p.fin is null or m.fin<p.fin))
      and not exists(select from public.sanctions s where s.membre_id=l.membre_id and
        ((s.type='retrait_statistiques' and s.match_id=m.id and s.statut='active')
        or (s.type='suspension' and s.statut<>'levee' and s.debut<=m.fin and (s.fin is null or m.fin<s.fin))))
      and (not exists(select from public.match_lignes x where x.match_id=m.id and x.membre_id=l.membre_id and x.id<>l.id)
        or exists(select from public.matchs_exceptions e where e.match_id=m.id and e.critere='passage'))
  ), totaux as (
    select membre_id, count(*) n, sum(score) score, sum(elim) elim, sum(morts) morts,
      sum(assist) assist, sum(med) med, sum(ing) ing, sum(obj) obj, sum(tac) tac
    from lignes group by membre_id
  ), joueurs as (
    select m.id, m.nom_gamer nom, j.role is null ancien, t.n, t.score, t.elim, t.morts,
      t.assist, t.med, t.ing, t.obj, t.tac,
      t.elim>0 and not m.hors_concours and m.statut='actif' and not public.est_suspendu(m.id,now()) eligible
    from public.membres m left join totaux t on t.membre_id=m.id
    left join public.clan_joueurs j on j.membre_id=m.id and j.clan_id=p_clan
    where (t.n>0 or j.role is not null) and not m.donnees_effacees
  ), classes as (
    select *, case when eligible then rank() over
      (partition by eligible order by elim desc,n desc,coalesce(score,0) desc) end rang
    from joueurs
  )
  select jsonb_strip_nulls(jsonb_build_object('saison',saison.nom,
    'partage',case when gestion then partage end,
    'meilleurs',case when direction then coalesce(jsonb_agg(nom order by nom) filter(where rang=1),'[]') end,
    'tableau',case when gestion then coalesce(jsonb_agg(to_jsonb(x)-'id'-'eligible' order by rang,nom,id),'[]') end,
    'classement',case when partage and not gestion then coalesce(jsonb_agg(jsonb_build_object('rang',rang,'nom',nom)
       order by rang,nom,id) filter(where rang is not null),'[]') end))
    into bilan from classes x;
  return bilan;
end $$;
revoke all on function public.performances_clan(bigint,boolean) from public,anon;
grant execute on function public.performances_clan(bigint,boolean) to authenticated;

create or replace function public.fiche_clan(p_clan bigint) returns jsonb
language sql stable security definer set search_path='' as $$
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
commit;
