-- 0057 : notifications des deux discussions générales (« Général DFMM » et « LEAGUE UV »).
-- Demande de Katana du 19/12/2026. Deux cases de plus dans « Réglage notifications », décochées
-- par défaut (les choix déjà faits ne changent pas). Une alerte au plus toutes les 15 minutes par
-- groupe et par appareil ; le push ne contient que le nom du groupe, jamais le texte d'un membre.

create or replace function public.sujets_telephone(p_endpoint text, p_sujets text[] default null)
returns text[] language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if p_sujets is not null then
    if cardinality(p_sujets) > 7 or not (p_sujets <@ array['compte','resultats','annonces','agenda','discussions','disc_general','disc_league'])
      then raise exception 'Choix de notifications invalide.'; end if;
    update public.abonnements_push set sujets = p_sujets, choix_le = clock_timestamp()
      where user_id = u and endpoint = p_endpoint and sujets is distinct from p_sujets;
  end if;
  return (select sujets from public.abonnements_push where user_id = u and endpoint = p_endpoint);
end $$;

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
      where 'discussions'=any(a.sujets) and g.categorie<>'tous' and (g.ferme_le is null or g.ferme_le>now())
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
  from derniers d where not exists (
    select 1 from public.rappels_envoyes r where r.cle like d.prefixe||'%'
      and r.envoye_le >= least(d.instant, now() -
        case when d.sujet in ('discussions','disc_general','disc_league') then interval '15 minutes' else interval '3 minutes' end)
  )
$$;
revoke all on function public.rappels_dus() from public, anon, authenticated, service_role;
