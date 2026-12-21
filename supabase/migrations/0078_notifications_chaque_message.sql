-- 0078 : une notification à chaque nouveau message des discussions (demande de Katana du 21/12/2026).
-- Avant : au plus une alerte toutes les 15 minutes par discussion et par appareil (0057), ce qui
-- cachait les réponses rapides. Maintenant : chaque nouveau message non lu d'un autre membre envoie
-- une alerte (au prochain passage de la tâche « dfmm-rappels », chaque minute). Un même message n'est
-- jamais annoncé deux fois (clé du message dans rappels_envoyes). Le joueur choisit toujours ses
-- discussions dans « Réglage notifications ». Les autres sujets ne changent pas (3 minutes).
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
  from derniers d where case when d.sujet in ('discussions','disc_general','disc_league')
    then not exists (select 1 from public.rappels_envoyes r where r.cle like d.prefixe||d.ref||':%')
    else not exists (select 1 from public.rappels_envoyes r where r.cle like d.prefixe||'%'
      and r.envoye_le >= least(d.instant, now() - interval '3 minutes')) end
$$;
revoke all on function public.rappels_dus() from public, anon, authenticated, service_role;
