-- =====================================================================
-- DFMM · Clans, corrections de l'audit final, session 3 · migration 0088
-- Plan : docs/CLAN-CORRECTIONS.md (points 13, 15, 16, 17).
--   - 13 : le clan annule une invitation en attente ; ses responsables sont prévenus quand elle est acceptée ;
--   - 15 : limites par 24 h des propositions de défi, des confirmations de création et des invitations répétées ;
--   - 16 : modifier_clan, creation_clan, gerer_clan et repondre_clan en une seule fonction chacune ; actions de
--     l'ancien écran (retiré par la PR 347) supprimées ;
--   - 17 : deux index utiles aux écrans de l'effectif, des sorties et des performances.
-- Test : supabase/tests/0088_clans_corrections3_test.sql
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('clan_defis_par_jour', '10', 'entier', 'Défis · propositions et contre-propositions par joueur en 24 h', 'Clans', 13),
  ('clan_confirmations_par_jour', '40', 'entier', 'Création · confirmations demandées par joueur en 24 h', 'Clans', 14),
  ('clan_invitations_par_jour', '3', 'entier', 'Invitations d’un même joueur par clan en 24 h', 'Clans', 15);

-- Compteur technique : rien d'autre que qui, quoi et quand, effacé après 24 h (expirer_clans et clan_compter).
create table public.clan_envois (
  id bigint generated always as identity primary key,
  joueur bigint not null references public.membres(id),
  type text not null check (type in ('defi','confirmation')),
  nombre int not null check (nombre>=0),
  cree_le timestamptz not null default clock_timestamp()
);
create index clan_envois_joueur on public.clan_envois(joueur);
alter table public.clan_envois enable row level security;
revoke all on public.clan_envois from public,anon,authenticated;
grant all on public.clan_envois to service_role;
grant select on public.clan_envois to authenticated;
create policy sauvegarde on public.clan_envois for select to authenticated using ((select public.est_admin()));

create index clan_parcours_clan on public.clan_parcours(clan_id);
create index clan_demandes_en_cours on public.clan_demandes_direction(clan_id) where decision is null;

create function public.clan_compter(p_type text,p_joueur bigint,p_nombre int,p_max int,p_quoi text) returns void
language plpgsql set search_path='' as $$
begin
  delete from public.clan_envois where cree_le<=now()-interval '24 hours';
  if (select coalesce(sum(nombre),0) from public.clan_envois where joueur=p_joueur and type=p_type)+p_nombre>p_max then
    raise exception 'Limite atteinte · % % en 24 h. Réessaie plus tard.',p_max,p_quoi; end if;
  insert into public.clan_envois(joueur,type,nombre) values(p_joueur,p_type,p_nombre);
end $$;

-- Responsables à prévenir pour le recrutement : chef présent et vice-chefs, sinon l'administration.
create function public.clan_recruteurs(p_clan bigint) returns setof bigint
language sql stable set search_path='' as $$
  select m.id from public.clan_joueurs j join public.clans c on c.id=j.clan_id join public.membres m on m.id=j.membre_id
    where c.id=p_clan and (j.role='vice_chef' or (j.role='chef' and not c.chef_absent))
      and m.statut='actif' and not m.donnees_effacees and not public.est_suspendu(m.id,now())
  union
  select m.id from public.admins a join public.membres m using(user_id)
    where public.clan_relai(p_clan)='admin' and m.statut='actif' and not m.donnees_effacees and not public.est_suspendu(m.id,now())
      and exists(select from public.parametres where cle='clans_actifs' and valeur='true')
$$;


-- ---------- Point 16 : fonctions regroupées ----------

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
  update public.clans set nom=trim(p_fiche->>'nom'),tag=trim(p_fiche->>'tag'),logo=chemin,
    devise=trim(p_fiche->>'devise'),description=trim(p_fiche->>'description'),province=trim(p_fiche->>'province'),
    conditions_recrutement=case when p_fiche ? 'conditions_recrutement'
      then trim(p_fiche->>'conditions_recrutement') else ancien.conditions_recrutement end,
    fondation=v_fondation,reglement=trim(p_fiche->>'reglement'),liens=v_liens,modes=v_modes,
    recrutement_ouvert=coalesce((p_fiche->>'recrutement_ouvert')::boolean,ancien.recrutement_ouvert),modifie_le=now()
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

CREATE OR REPLACE FUNCTION public.creation_clan(p_action text, p_id bigint DEFAULT NULL::bigint, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  moi bigint:=public.inscrit_clans(); d public.clan_dossiers%rowtype; f jsonb:=p_data->'fiche';
  v_min int; v_max int; jours int; total int; cible bigint; ancien bigint; destinataire bigint;
  liste jsonb:=p_data->'joueurs'; item jsonb; v_motif text:=trim(p_data->>'motif');
  avant boolean; requis int; demandes int:=0;
begin
  if moi is null then raise exception 'Compte indisponible.'; end if;
  -- Une seule transition à la fois, y compris entre deux dossiers ayant un joueur en commun.
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  update public.clan_dossiers set etat='expire' where etat='collecte' and echeance<=now();
  select (valeur::text)::int into v_min from public.parametres where cle='clan_creation_min';
  select (valeur::text)::int into v_max from public.parametres where cle='clan_creation_max_declares';
  select (valeur::text)::int into jours from public.parametres where cle='clan_creation_jours';
  if v_min is null or v_min<1 or v_max is null or v_max<v_min or jours is null or jours<1
    then raise exception 'Réglages de création invalides.'; end if;
  if p_action='preparer' then
    if not public.clan_libre(moi) then raise exception 'Tu es déjà engagé.'; end if;
    select * into d from public.clan_dossiers where demandeur=moi and etat='brouillon';
    if not found then insert into public.clan_dossiers(demandeur) values(moi) returning * into d; end if;
    return d.id;
  end if;
  select * into d from public.clan_dossiers where id=p_id for update;
  if not found or d.etat in ('expire','refuse','annule') then raise exception 'Dossier fermé ou introuvable.'; end if;
  avant:=public.clan_dossier_a_decider(d.id);
  if p_action='deposer' and d.demandeur=moi and d.etat='brouillon' then
    if not public.clan_libre(moi) then raise exception 'Tu es déjà engagé.'; end if;
    if coalesce(f->>'nom','') !~ '[^[:space:]]' or coalesce(f->>'tag','') !~ '^[^[:space:]]+$'
      or split_part(f->>'logo','/',1) is distinct from d.id::text
      or not coalesce(public.depot_logo_clan(f->>'logo'),false)
      then raise exception 'Vérifie le nom, le tag et le logo.'; end if;
    perform from storage.objects where bucket_id='clans' and name=f->>'logo' for update;
    if not found then raise exception 'Logo manquant.'; end if;
    if exists(select from public.clans where lower(nom)=lower(trim(f->>'nom'))
      or public.cle_tag_clan(tag)=public.cle_tag_clan(f->>'tag')) then raise exception 'Nom ou tag déjà pris.'; end if;
    if jsonb_typeof(f->'liens') is distinct from 'array' or exists(select from jsonb_array_elements_text(f->'liens') l
      where l is null or l !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]\\]*)?$'
        or l ~* '(messenger|[/.]m\.me(/|$)|facebook\.com/(messages|groups/[^/]+/chats)|[/.]msng\.link/)')
      then raise exception 'Vérifie les liens HTTPS, sans Messenger.'; end if;
    if jsonb_typeof(f->'modes') is distinct from 'object' or not (f->'modes') ?& array['guerre','extraction','detonation']
      or exists(select from jsonb_each_text(f->'modes') where key not in ('guerre','extraction','detonation')
        or value is null or value not in ('1','2','3','non_pratique'))
      or exists(select from jsonb_each_text(f->'modes') where value<>'non_pratique' group by value having count(*)>1)
      then raise exception 'Vérifie les priorités des modes.'; end if;
    if jsonb_typeof(liste) is distinct from 'array' or jsonb_array_length(liste)>v_max
      or jsonb_array_length(liste)<(case when p_data->>'existant'='true' then least(7,v_min) else v_min end)
      then raise exception 'Vérifie le nombre de joueurs.'; end if;
    update public.clan_dossiers set etat='collecte', minimum=v_min, echeance=now()+make_interval(days=>jours),
      existant=coalesce((p_data->>'existant')::boolean,false),nom=trim(f->>'nom'),tag=f->>'tag',logo=f->>'logo',
      fondation=nullif(trim(f->>'fondation'),''),devise=f->>'devise',description=f->>'description',
      province=f->>'province',reglement=f->>'reglement',
      conditions_recrutement=trim(f->>'conditions_recrutement'),liens=f->'liens',modes=f->'modes',
      recrutement_ouvert=coalesce((f->>'recrutement_ouvert')::boolean,true)
      where id=d.id returning * into d;
  elsif p_action='remplacer' and d.demandeur=moi and d.etat in ('collecte','examen') then
    ancien:=(p_data->>'ancien')::bigint;
    delete from public.clan_dossier_joueurs where dossier=d.id and joueur=ancien and reponse<>'oui';
    if not found or jsonb_typeof(liste) is distinct from 'array' or jsonb_array_length(liste) is distinct from 1 then raise exception 'Remplacement impossible.'; end if;
  elsif p_action in ('oui','non') and d.etat in ('collecte','examen','valide') then
    if p_action='oui' and not public.clan_libre(moi) then raise exception 'Quitte ton clan ou termine ta demande en cours avant de confirmer.'; end if;
    update public.clan_dossier_joueurs set reponse=p_action where dossier=d.id and joueur=moi and reponse='attente';
    if not found then raise exception 'Aucune confirmation attendue.'; end if;
    if d.etat='valide' and p_action='oui' then
      perform from public.clans where id=d.id and statut='reconnu' for update;
      if not found then raise exception 'Clan indisponible.'; end if;
      perform public.clan_integrer(d,moi);
    end if;
  elsif p_action='retirer' and d.etat='valide' then
    raise exception 'Ce clan est déjà reconnu. Actualise la page.';
  elsif p_action='retirer' and d.etat in ('collecte','examen') then
    if d.demandeur=moi then raise exception 'Annule plutôt ta demande de création.'; end if;
    -- « non » et pas « attente » : seul le demandeur peut remettre ce joueur ou le remplacer.
    update public.clan_dossier_joueurs set reponse='non' where dossier=d.id and joueur=moi and reponse='oui';
    if not found then raise exception 'Aucune confirmation à retirer.'; end if;
    perform public.notifier(d.demandeur,'Un joueur s’est retiré de la création · '||d.nom||' · Mon compte → Clans.');
  elsif p_action='annuler' and d.demandeur=moi and d.etat in ('collecte','examen') then
    update public.clan_dossiers set etat='annule' where id=d.id;
    for destinataire in select joueur from public.clan_dossier_joueurs where dossier=d.id and joueur<>moi and reponse<>'non' loop
      perform public.notifier(destinataire,'Création annulée · '||d.nom||' · Mon compte → Clans.');
    end loop;
    return d.id;
  elsif p_action in ('valider','exception','refuser') and public.est_admin() and
      (d.etat='examen' or (d.existant and d.etat='collecte')) then
    select count(*) into total from public.clan_dossier_joueurs where dossier=d.id and reponse='oui';
    if d.etat='collecte' and total<>7 then raise exception 'Dossier incomplet.'; end if;
    if p_action='refuser' then
      if coalesce(v_motif,'') !~ '[^[:space:]]' or length(v_motif)>500 then raise exception 'Motif obligatoire, 500 caractères au maximum.'; end if;
      update public.clan_dossiers set etat='refuse',motif=v_motif where id=d.id;
    else
      if (p_action='exception')<>(d.etat='collecte') then raise exception 'Vérifie le nombre de confirmations.'; end if;
      if not exists(select from public.membres where id=d.demandeur and statut='actif' and matricule is not null
        and not donnees_effacees and not public.est_suspendu(id,now())) then raise exception 'Le futur chef est indisponible.'; end if;
      update public.clan_dossier_joueurs j set reponse='attente' where dossier=d.id and reponse='oui'
        and not exists(select from public.membres where id=j.joueur and statut='actif' and matricule is not null
          and not donnees_effacees and not public.est_suspendu(id,now()));
      select count(*) into total from public.clan_dossier_joueurs where dossier=d.id and reponse='oui';
      requis:=case when p_action='exception' then 7 else d.minimum end;
      if total<requis then
        -- Pas d'erreur ici : elle annulerait aussi le retour en collecte. NULL dit à l'écran que rien n'est créé.
        update public.clan_dossiers set etat='collecte',echeance=now()+make_interval(days=>jours),retour='indisponible' where id=d.id;
        if d.demandeur<>moi then
          perform public.notifier(d.demandeur,'Dossier à compléter · '||d.nom||' · Mon compte → Clans.');
        end if;
        return null;
      end if;
      insert into public.clans(id,nom,tag,logo,fondation,devise,description,province,reglement,liens,modes,recrutement_ouvert,conditions_recrutement)
        overriding system value values(d.id,d.nom,d.tag,d.logo,coalesce(d.fondation,to_char(now() at time zone 'Indian/Antananarivo','DD/MM/YYYY')),
          d.devise,d.description,d.province,d.reglement,d.liens,d.modes,d.recrutement_ouvert,d.conditions_recrutement);
      perform public.clan_integrer(d);
      update public.clan_dossiers set etat='valide' where id=d.id;
    end if;
    for destinataire in select joueur from public.clan_dossier_joueurs where dossier=d.id
        and (joueur=d.demandeur or (fondateur and reponse='oui')) loop
      perform public.notifier(destinataire,d.nom||case when p_action='refuser' then ' · Reconnaissance refusée. Motif : '||v_motif
        else ' · Clan reconnu par DFMM.' end);
    end loop;
    return d.id;
  else raise exception 'Action non autorisée.'; end if;

  if p_action in ('deposer','remplacer') then
    for item in select * from jsonb_array_elements(liste) loop
      cible:=(item->>'id')::bigint;
      perform from public.membres where id=cible and matricule is not null and statut='actif' and not donnees_effacees for share;
      if not found or cible=ancien then raise exception 'Choisis un autre inscrit actif.'; end if;
      insert into public.clan_dossier_joueurs values(d.id,cible,coalesce((item->>'fondateur')::boolean,false),
        case when cible=moi then 'oui' else 'attente' end);
      if cible<>moi then
        demandes:=demandes+1;
        perform public.notifier(cible,'Fondation à confirmer · '||d.nom||' · Mon compte → Clans.');
      end if;
    end loop;
    -- Jamais moins que la taille d'un dossier : le premier envoi doit toujours passer.
    perform public.clan_compter('confirmation',moi,demandes,greatest(v_max,public.equipe_param_int('clan_confirmations_par_jour',40)),'confirmations demandées');
    if not exists(select from public.clan_dossier_joueurs where dossier=d.id and joueur=moi)
      then raise exception 'Le futur chef doit figurer dans la liste.'; end if;
  end if;
  select count(*) into total from public.clan_dossier_joueurs where dossier=d.id and reponse='oui';
  if d.etat='collecte' and total>=d.minimum then
    update public.clan_dossiers set etat='examen',retour=null where id=d.id;
  elsif d.etat='examen' and total<d.minimum then
    update public.clan_dossiers set etat='collecte',echeance=now()+make_interval(days=>jours),retour='retrait' where id=d.id;
  end if;
  -- Une seule alerte : un clan existant déjà signalé à 7 ne l'est pas de nouveau à 8.
  if not avant and public.clan_dossier_a_decider(d.id) then
    perform public.clan_avertir_admin('Création de clan à examiner · '||d.nom||' · Mon compte → Clans.');
  end if;
  return d.id;
exception when unique_violation then raise exception 'Nom, tag ou joueur déjà engagé ou en double.';
end $function$;

CREATE OR REPLACE FUNCTION public.gerer_clan(p_action text, p_clan bigint DEFAULT NULL::bigint, p_joueur bigint DEFAULT NULL::bigint, p_motif text DEFAULT NULL::text, p_nom text DEFAULT NULL::text, p_matricule integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  moi public.membres%rowtype; cible public.membres%rowtype; c public.clans%rowtype; chef bigint;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  -- p_joueur et p_motif ne servent plus : gardés pour qu'une page restée ouverte reçoive ce message.
  if p_action is null or p_action not in ('creer','nommer') then raise exception 'Actualise la page pour cette action.'; end if;
  if p_action='nommer' and not exists(select from public.clans where id=p_clan and statut='reconnu')
    then raise exception 'Clan indisponible.'; end if;
  if exists(select from public.membres where matricule=p_matricule and public.est_suspendu(id,now()))
    then raise exception 'Joueur indisponible.'; end if;
  select * into moi from public.membres where user_id=auth.uid() and statut='actif' and not donnees_effacees for share;
  if not found then raise exception 'Compte indisponible pour cette action.'; end if;
  if public.est_suspendu(moi.id,now()) then raise exception 'Compte suspendu.'; end if;
  if not coalesce(public.est_admin(),false) then raise exception 'Réservé à Katana.'; end if;
  if p_action='creer' then
    insert into public.clans(nom) values(trim(regexp_replace(p_nom,'[[:space:]]+',' ','g'))) returning * into c;
  else
    select * into c from public.clans where id=p_clan for update;
  end if;
  select membre_id into chef from public.clan_joueurs where clan_id=c.id and etat='chef';
  select * into cible from public.membres where matricule=p_matricule and statut='actif' and not donnees_effacees for share;
  if not found then raise exception 'Aucun membre actif avec ce matricule.'; end if;
  if chef=cible.id then raise exception 'Ce joueur dirige déjà le clan.'; end if;
  update public.clan_joueurs set etat='membre' where clan_id=c.id and etat='chef';
  insert into public.clan_joueurs values(c.id,cible.id,'chef')
    on conflict (clan_id,membre_id) do update set etat='chef' where clan_joueurs.etat<>'banni';
  if not found then raise exception 'Ce joueur est banni du clan.'; end if;
  update public.clan_demandes_direction set decision='caduc'
    where clan_id=c.id and sujet='succession' and decision is null;
  if chef is not null then perform public.notifier(chef,'Tu restes membre de '||c.nom||' avec un nouveau chef.'); end if;
  perform public.notifier(cible.id,'Tu diriges désormais le clan '||c.nom||'.');
exception when unique_violation then raise exception 'Nom déjà pris, joueur déjà engagé ou banni de ce clan.';
end $function$;

drop function public.modifier_clan_71(bigint,jsonb);
drop function public.creation_clan_74(text,bigint,jsonb);
drop function public.gerer_clan_73(text,bigint,bigint,text,text,integer);

-- Le paramètre « ancien » de l'ancien écran disparaît.
drop function public.clan_sortir(bigint,bigint,text,text,text,integer,boolean,bigint);

CREATE OR REPLACE FUNCTION public.clan_sortir(c bigint, periode_id bigint, action text, motif_saisi text, commentaire text, jours integer, dossier_id bigint DEFAULT NULL::bigint)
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
    and (action='depart' or not public.est_suspendu(id,now())) and statut='actif';
  if moi is null or (case when action='depart'
    then not (actif or coalesce(public.est_admin(),false)) else public.inscrit_clans() is null end) then raise exception 'Action indisponible.'; end if;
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
    if motif not in ('Manque de disponibilité','Manque d’activité du clan','Mauvaise ambiance',
      'Problème avec la direction','Conflit avec un membre','Objectifs différents','Souhait de rejoindre un autre clan',
      'Création de son propre clan','Arrêt du jeu','Raison personnelle','Je préfère ne pas préciser')
      then raise exception 'Choisis un motif dans la liste.'; end if;
    if j.role='chef' and not public.clan_successeur(c,moi) then raise exception 'Propose d’abord un successeur disponible.'; end if;
  elsif dossier_id is not null then
    if not coalesce(public.est_admin(),false) or j.role<>'vice_chef' then raise exception 'Décision indisponible.'; end if;
  elsif j.etat<>'membre' or j.membre_id=moi or not public.pouvoir_clan(c)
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

CREATE OR REPLACE FUNCTION public.sortie_clan(p_clan bigint, p_id bigint, p_action text, p_motif text DEFAULT NULL::text, p_commentaire text DEFAULT NULL::text, p_jours integer DEFAULT NULL::integer)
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
    perform public.clan_sortir(p_clan,p_id,p_action,p_motif,p_commentaire,p_jours);
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.direction_clan(p_clan bigint, p_action text, p_joueur bigint DEFAULT NULL::bigint, p_texte text DEFAULT NULL::text, p_demande bigint DEFAULT NULL::bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  moi bigint; admin boolean:=coalesce(public.est_admin(),false);
  c public.clans%rowtype; d public.clan_demandes_direction%rowtype;
  cible public.clan_joueurs%rowtype; texte text:=nullif(btrim(p_texte),''); katana bigint;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  moi:=public.inscrit_clans();
  select * into c from public.clans where id=p_clan and statut='reconnu' for update;
  if not found or moi is null then raise exception 'Accès refusé.'; end if;
  if p_action in ('absence','retour') and admin then
    update public.clans set chef_absent=(p_action='absence') where id=c.id;
    return;
  end if;
  if p_action in ('essai','fin_essai') and public.pouvoir_clan(c.id) then
    if p_action='essai' and texte is null then raise exception 'Indique la durée de l’essai.'; end if;
    update public.clans set essai=case when p_action='essai' then texte end where id=c.id;
    if p_action='fin_essai' then
      update public.clan_joueurs set role='affilie' where clan_id=c.id and role='recrue';
    end if;
    return;
  end if;
  if p_demande is not null then
    select * into d from public.clan_demandes_direction where id=p_demande and clan_id=c.id and decision is null;
    if not found then raise exception 'Demande indisponible.'; end if;
    if d.sujet='bannissement' and d.cible=moi and d.reponse is null
      and p_action in ('depart','contester','defense') then
      if p_action='defense' and texte is null then raise exception 'Écris ta défense.'; end if;
      update public.clan_demandes_direction set reponse=p_action,argument=texte where id=d.id;
      perform public.clan_avertir_admin(c.nom||' · Le vice-chef a répondu à la demande de bannissement. Ta décision est attendue · Mon compte → Clans.',moi);
      return;
    end if;
    if not admin or p_action is null or p_action not in ('valider','refuser') then raise exception 'Réservé à Katana.'; end if;
    update public.clan_demandes_direction set decision=p_action where id=d.id;
    if p_action='valider' then
      if d.sujet='succession' then
        if not public.clan_eligible(c.id,d.cible) then raise exception 'Successeur indisponible.'; end if;
        perform public.gerer_clan('nommer',c.id,p_matricule=>(select matricule from public.membres where id=d.cible));
      else
        if texte is null or texte not in ('0','1','3','7','14','30','90') then raise exception 'Choisis une durée.'; end if;
        -- Les preuves restent dans le dossier de B, jamais dans le journal de la direction.
        perform public.clan_sortir(c.id,(select id from public.clan_parcours where clan_id=c.id and joueur=d.cible and fin is null),
          'bannissement','Décision de l’administration DFMM',null,texte::int,d.id);
      end if;
    end if;
    if d.sujet='succession' and p_action='refuser' and d.auteur<>moi then
      perform public.notifier(d.auteur,c.nom||' · Succession proposée refusée par l’administration · Mon compte → Clans.');
    end if;
    if d.sujet='bannissement' then
      perform public.notifier(d.cible,c.nom||case when p_action='valider' then ' · Bannissement confirmé.' else ' · Bannissement refusé.' end);
      perform public.notifier(d.auteur,c.nom||case when p_action='valider' then ' · Demande de bannissement acceptée.' else ' · Demande de bannissement refusée.' end);
    end if;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  moi:=public.inscrit_clans();
  select * into cible from public.clan_joueurs where clan_id=c.id and membre_id=p_joueur and role is not null;
  if not found then raise exception 'Affilié introuvable.'; end if;
  if p_action='fondateur' and admin then
    insert into public.clan_fondateurs values(c.id,p_joueur) on conflict do nothing;
    update public.clan_joueurs set fondateur=true where clan_id=c.id and membre_id=p_joueur;
    return;
  end if;
  if not public.pouvoir_clan(c.id) or cible.role='chef' then raise exception 'Action non autorisée.'; end if;
  if p_action in ('vice_chef','capitaine','affilie','recrue') and p_joueur<>moi then
    if exists(select from public.clan_demandes_direction lit where lit.clan_id=c.id and lit.cible=p_joueur
      and sujet='bannissement' and decision is null) then raise exception 'Attends la décision de Katana.'; end if;
    if p_action='vice_chef' and (select count(*) from public.clan_joueurs where clan_id=c.id and role='vice_chef')>=2
      then raise exception 'Deux vice-chefs au maximum.'; end if;
    if p_action='recrue' and c.essai is null then raise exception 'Active d’abord les recrues.'; end if;
    update public.clan_joueurs set role=p_action where clan_id=c.id and membre_id=p_joueur;
  elsif p_action='succession' or (p_action='bannissement' and cible.role='vice_chef' and p_joueur<>moi) then
    if p_action='bannissement' and (texte is null or texte !~ '[^[:space:]]') then raise exception 'Indique un motif.'; end if;
    if p_action='succession' then
      if not public.clan_eligible(c.id,p_joueur) then raise exception 'Successeur indisponible.'; end if;
      update public.clan_demandes_direction q set decision='caduc' where clan_id=c.id and sujet='succession'
        and decision is null and not public.clan_eligible(c.id,q.cible);
    end if;
    insert into public.clan_demandes_direction(clan_id,auteur,cible,sujet,motif)
      values(c.id,moi,p_joueur,p_action,texte);
    if p_action='succession' then
      perform public.clan_avertir_admin(c.nom||' · Succession proposée, à examiner · Mon compte → Clans.',moi);
    end if;
    if p_action='bannissement' then
      select m.id into katana from public.admins a join public.membres m using(user_id);
      perform public.notifier(katana,c.nom||' · Demande de bannissement à examiner dans Mon compte → Clans.');
      perform public.notifier(p_joueur,c.nom||' · Demande de bannissement à ton sujet. Réponds dans Mon compte → Clans.');
    end if;
  else raise exception 'Action non autorisée.'; end if;
exception when unique_violation then raise exception 'Une demande est déjà en cours.';
end $function$;

-- mes_clans ne renvoie plus la liste des joueurs : seul l'ancien écran la lisait.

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

CREATE OR REPLACE FUNCTION public.expirer_clans()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record;
begin
  delete from public.clan_envois where cree_le<=now()-interval '24 hours';
  for r in update public.clan_candidatures set statut='expiree',decide_le=expire_le
    where statut='attente' and expire_le<=clock_timestamp() returning * loop
    if r.type='invitation' then
      perform public.notifier(r.joueur,'Invitation expirée · '||(select nom from public.clans where id=r.clan_id));
    end if;
  end loop;
end $function$;

-- ---------- Points 13 et 15 ----------

CREATE OR REPLACE FUNCTION public.repondre_clan(p_action text, p_clan bigint DEFAULT NULL::bigint, p_id bigint DEFAULT NULL::bigint, p_joueur bigint DEFAULT NULL::bigint, p_message text DEFAULT NULL::text, p_accord boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  moi bigint; gamer text; c public.clans%rowtype; d public.clan_candidatures%rowtype;
  gestion boolean; cible bigint; destinataire bigint; jours integer; plafond integer;
  invitation boolean:=p_action='inviter'; instant timestamptz; libelle text;
begin
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  select id,nom_gamer into moi,gamer from public.membres where user_id=auth.uid() and statut='actif'
    and matricule is not null and not donnees_effacees and not public.est_suspendu(id,now()) for share;
  if moi is null or public.inscrit_clans() is null then raise exception 'Compte indisponible.'; end if;
  if p_action='preference' and p_accord is not null then
    insert into public.clan_preferences values(moi,p_accord) on conflict(joueur) do update set refus=excluded.refus;
    return;
  end if;
  select * into c from public.clans where id=p_clan and statut='reconnu' for update;
  if not found then raise exception 'Clan indisponible.'; end if;
  gestion:=public.gestion_clan(c.id);
  perform public.expirer_clans();
  instant:=clock_timestamp();
  if p_action in ('postuler','inviter') then
    if invitation then
      if not gestion or p_joueur=moi then raise exception 'Invitation réservée aux responsables du clan.'; end if;
      if length(p_message)>200 then raise exception 'Message limité à 200 caractères.'; end if;
      cible:=p_joueur;
      if exists(select from public.clan_preferences where joueur=cible and refus) then
        raise exception 'Ce joueur ne reçoit pas d’invitations.';
      end if;
      plafond:=public.equipe_param_int('clan_invitations_par_jour',3);
      if (select count(*) from public.clan_candidatures where joueur=cible and clan_id=c.id and type='invitation'
        and cree_le>instant-interval '24 hours')>=plafond then
        raise exception 'Ce joueur a déjà reçu % invitation(s) de ton clan en 24 h. Réessaie plus tard.',plafond; end if;
    else
      if not c.recrutement_ouvert then raise exception 'Recrutement fermé.'; end if;
      cible:=moi;
      select valeur::text::integer into plafond from public.parametres where cle='clan_candidatures_par_jour';
      if plafond is null or (select count(*) from public.clan_candidatures where joueur=moi and type='candidature'
        and cree_le>instant-interval '24 hours')>=plafond then raise exception 'Limite de candidatures sur 24 h atteinte.'; end if;
    end if;
    if not exists(select from public.membres where id=cible and statut='actif' and matricule is not null
        and not donnees_effacees and not public.est_suspendu(id,now()))
      or not public.clan_libre(cible) or exists(select from public.clan_joueurs where clan_id=c.id and membre_id=cible)
      then raise exception 'Joueur indisponible, déjà engagé ou banni du clan.'; end if;
    select valeur::text::integer into jours from public.parametres
      where cle=case when invitation then 'clan_invitation_jours' else 'clan_candidature_jours' end;
    if jours is null or jours<1 then raise exception 'Délai de réponse invalide.'; end if;
    insert into public.clan_candidatures(clan_id,joueur,type,message,accord,cree_le,expire_le)
      values(c.id,cible,case when invitation then 'invitation' else 'candidature' end,
        case when invitation then nullif(trim(p_message),'') end,not invitation and coalesce(p_accord,false),
        instant,instant+make_interval(days=>jours)) returning * into d;
    libelle:=case when invitation then 'Invitation à rejoindre · '||c.nom
      else gamer||' demande à rejoindre '||c.nom||'. Ouvre Mon compte → Clans.' end;
    for destinataire in
      select cible where invitation union select r from public.clan_recruteurs(c.id) r where not invitation
    loop
      perform public.notifier(destinataire,libelle);
      update public.clan_candidatures set alertes=array_append(alertes,currval('public.notifications_id_seq')) where id=d.id;
    end loop;
    return;
  end if;

  select * into d from public.clan_candidatures where clan_id=c.id and statut='attente' and id=p_id for update;
  if not found or d.expire_le<=clock_timestamp() then raise exception 'Demande terminée ou indisponible.'; end if;
  if (p_action='retirer' and d.type='candidature' and d.joueur=moi)
    or (p_action='annuler' and d.type='invitation' and gestion and d.joueur<>moi) then
    update public.clan_candidatures set statut='retiree',decide_le=instant where id=d.id;
    -- Pas de nouvelle alerte : celle de l'invitation dit elle-même qu'elle ne vaut plus.
    if p_action='annuler' then
      update public.notifications set texte=texte||' · Invitation annulée par le clan' where id=any(d.alertes);
    end if;
    return;
  end if;
  if p_action is null or p_action not in ('accepter','refuser') or
    (case when d.type='invitation' then moi<>d.joueur else not gestion or moi=d.joueur end)
    then raise exception 'Décision non autorisée.'; end if;
  update public.clan_candidatures set statut=case when p_action='accepter' then 'acceptee' else 'refusee' end,
    decide_le=instant where id=d.id;
  if p_action='accepter' then
    perform from public.membres where id=d.joueur and statut='actif' and matricule is not null
      and not donnees_effacees and not public.est_suspendu(id,now()) for share;
    if not found or not public.clan_libre(d.joueur)
      or exists(select from public.clan_joueurs where clan_id=c.id and membre_id=d.joueur)
      then raise exception 'Ce joueur ne peut plus rejoindre ce clan.'; end if;
    insert into public.clan_joueurs(clan_id,membre_id,etat,role)
      values(c.id,d.joueur,'membre',case when c.essai is null then 'affilie' else 'recrue' end);
  end if;
  if d.type='candidature' then
    perform public.notifier(d.joueur,case when p_action='accepter' then 'Tu es membre de ' else 'Demande refusée par ' end||c.nom||'.');
  elsif p_action='accepter' then
    for destinataire in select r from public.clan_recruteurs(c.id) r where r<>moi loop
      perform public.notifier(destinataire,gamer||' a accepté l’invitation de '||c.nom||' · Mon compte → Clans.');
    end loop;
  end if;
exception when unique_violation then raise exception 'Demande déjà en cours ou joueur déjà affilié.';
end $function$;

drop function public.clan_traiter(text,bigint,bigint,bigint,text,boolean,boolean);

CREATE OR REPLACE FUNCTION public.defi_clan(p_action text, p jsonb)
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
  if nouveau or p_action='modifier' then
    perform public.clan_compter('defi',moi,1,public.equipe_param_int('clan_defis_par_jour',10),'propositions de défi');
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

revoke all on function public.clan_compter(text,bigint,int,int,text),public.clan_recruteurs(bigint),
  public.clan_sortir(bigint,bigint,text,text,text,integer,bigint) from public,anon,authenticated;
commit;
