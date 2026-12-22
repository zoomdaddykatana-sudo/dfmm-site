-- Contrôle 3 des clans (sessions F à I), par Claude Code. Détail : docs/CLAN-PLAN.md.
-- Fonctions remplacées avec les mêmes paramètres : leurs droits sont conservés.
begin;

-- Affiliations antérieures à 0071 : l'arrivée reste inconnue (depuis vide), mais l'affiliation était
-- constatée à l'exécution de 0071 (21/12/2026, 13 h 05 UTC). Leurs matchs comptent à partir de là.
alter table public.clan_parcours add column constate_le timestamptz;
update public.clan_parcours set constate_le='2026-12-21T13:06:00Z' where depuis is null;

create or replace function public.performances_clan(p_clan bigint, p_partage boolean default null)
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
        and coalesce(p.depuis,p.constate_le)<=m.fin and (p.fin is null or m.fin<p.fin))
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
    'constate',case when gestion then (select (min(constate_le) at time zone 'Indian/Antananarivo')::date
      from public.clan_parcours where clan_id=p_clan and depuis is null) end,
    'partage',case when gestion then partage end,
    'meilleurs',case when direction then coalesce(jsonb_agg(nom order by nom) filter(where rang=1),'[]') end,
    'tableau',case when gestion then coalesce(jsonb_agg(to_jsonb(x)-'id'-'eligible' order by rang,nom,id),'[]') end,
    'classement',case when partage and not gestion then coalesce(jsonb_agg(jsonb_build_object('rang',rang,'nom',nom)
       order by rang,nom,id) filter(where rang is not null),'[]') end))
    into bilan from classes x;
  return bilan;
end $$;

-- Chef absent ou suspendu : ses vice-chefs confirment à sa place (règle de la session B).
create or replace function public.mes_defis() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',d.id,'revision',d.revision,'a',a.nom,'b',coalesce(b.nom,'Équipe libre'),
    'equipe',d.equipe,'mode',d.mode,'taille',d.taille,'carte',d.carte,'enjeu',d.enjeu,'message',d.message,
    'date',to_char(d.rencontre at time zone 'Indian/Antananarivo','YYYY-MM-DD"T"HH24:MI'),
    'accord_a',d.accord_a is not null,'accord_b',d.accord_b is not null,
    'camp_a',j.clan_id=d.clan_a and d.joueur is distinct from moi,
    'signer',coalesce(d.joueur=moi or public.pouvoir_clan(j.clan_id),false),
    'resultat',d.resultat,'declare_a',d.declare_a,'termine',d.termine
  ) order by d.termine,d.rencontre desc),'[]')
  from public.inscrit_clans() moi join public.clan_defis d on moi is not null
  join public.clans a on a.id=d.clan_a left join public.clans b on b.id=d.clan_b
  left join public.clan_joueurs j on j.membre_id=moi and j.clan_id in (d.clan_a,d.clan_b)
    and j.role in ('chef','vice_chef')
  where d.joueur=moi or j.membre_id is not null
$$;

-- Une seule proposition en cours par adversaire, date à venir, résultat après le début du match.
create or replace function public.defi_clan(p_action text, p jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
  moi bigint; gestion bigint; chef boolean; cible bigint := (p->>'clan')::bigint;
  d public.clan_defis; cote_a boolean; signe boolean; dest bigint; ouvert boolean;
  nouveau boolean := p_action in ('defier','relever');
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
      if moi in (d.accord_a,d.accord_b) or (case when cote_a then d.accord_a else d.accord_b end) is not null
        then raise exception 'Accord déjà donné.'; end if;
      if cote_a then d.accord_a:=moi; else d.accord_b:=moi; end if;
    elsif p_action='declarer' and signe and d.rencontre>now() then
      raise exception 'Le résultat se déclare après le début du match.';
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

-- Un affilié suspendu n'est plus annoncé disponible.
create or replace function public.espace_clan(p_clan bigint) returns jsonb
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
     where d.clan_id = c.id and d.jusqu_a > clock_timestamp() and p.statut = 'actif' and not p.donnees_effacees
       and not public.est_suspendu(p.id, now())), '[]'));
end $$;

-- Effacement d'un compte : la description libre de son équipe peut contenir des noms.
create or replace function public.disc_effacement() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.discussions_messages set nom_publie = null where membre_id = new.id and nom_publie is not null;
  update public.clan_defis set equipe = 'Équipe libre' where joueur = new.id;
  delete from public.clan_dispos where membre_id = new.id;
  return null;
end $$;
commit;
