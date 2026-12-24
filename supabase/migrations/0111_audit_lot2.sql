-- DFMM · Audit du site, lot 2 : contrôles et limites · migration 0111
-- Accord de Katana du 24/12/2026 : points de sécurité (détail hors du dépôt) et 20 invitations de clan par responsable en 24 h.
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre, minimum) values
  ('clan_invitations_total_jour', '20', 'entier', 'Invitations envoyées par responsable en 24 h, tous joueurs confondus', 'Clans', 16, 1),
  ('briefing_invites_max_pct', '80', 'entier', 'Part de la place des dessins ouverte aux invités, en % (le reste est gardé pour l''hôte)', 'Salle de briefing', 8, 10),
  ('briefing_invite_ko_minute', '300', 'entier', 'Dessins d''un invité en une minute, en Ko', 'Salle de briefing', 9, 50),
  ('alias_essais_max_heure_ip', '30', 'entier', 'Alias vérifiés par connexion internet et par heure (au-delà, vérifié seulement à l''envoi)', 'Limites', 6, 5);

-- ---------- Salle de briefing : un seul contrôle pour les dessins envoyés et ceux des plans ----------
-- Rend le dessin avec ses seuls champs connus, ou refuse.
create function public.briefing_trait_propre(e jsonb) returns jsonb
language plpgsql immutable set search_path = ''
as $$
begin
  if jsonb_typeof(e) is distinct from 'object' or length(e::text) > 40000
     or coalesce(e ->> 'o', '') not in ('stylo', 'route', 'cercle', 'icone', 'texte')
     or coalesce(e ->> 'c', '') !~ '^#[0-9A-Fa-f]{6}$'
     or char_length(coalesce(e ->> 't', '')) > 60
     or coalesce(e ->> 'i', 'a') !~ '^[a-z_]{1,24}$'
     or coalesce(e ->> 'forme', 'rectangle') <> 'rectangle'
     or jsonb_typeof(e -> 'p') is distinct from 'array' then
    raise exception 'Dessin refusé : forme inconnue.';
  end if;
  if exists (select 1 from unnest(array['e', 'r']) k where e ? k and not case
       when jsonb_typeof(e -> k) <> 'number' then false else (e ->> k)::numeric between 0 and 100 end) then
    raise exception 'Dessin refusé : forme inconnue.';
  end if;
  if jsonb_array_length(e -> 'p') not between 1 and 3000
     or exists (select 1 from jsonb_array_elements(e -> 'p') q where not case
          when jsonb_typeof(q) <> 'array' then false
          when jsonb_array_length(q) <> 2 or jsonb_typeof(q -> 0) <> 'number' or jsonb_typeof(q -> 1) <> 'number' then false
          else abs((q ->> 0)::numeric) <= 100 and abs((q ->> 1)::numeric) <= 100 end) then
    raise exception 'Dessin refusé : points mal formés.';
  end if;
  return jsonb_strip_nulls(jsonb_build_object('o', e -> 'o', 'forme', e -> 'forme', 'c', e -> 'c', 'e', e -> 'e', 'r', e -> 'r', 'i', e -> 'i', 't', e -> 't', 'p', e -> 'p'));
end $$;
revoke all on function public.briefing_trait_propre(jsonb) from public, anon, authenticated;

create or replace function public.briefing_traits_propres(p jsonb) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare e jsonb; v_l jsonb[] := '{}';
begin
  if jsonb_typeof(p) is distinct from 'array' then raise exception 'Plan refusé, dessins mal formés.'; end if;
  for e in select value from jsonb_array_elements(p) loop v_l := v_l || public.briefing_trait_propre(e); end loop;
  return to_jsonb(v_l);
end $$;

-- Même fonction que 0102, avec le contrôle ci-dessus, un poids par minute et une part gardée pour l'hôte.
CREATE OR REPLACE FUNCTION public.briefing_envoyer(p_seance bigint, p_type text, p_donnees jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_role text := public.briefing_role(p_seance);
  v_moi bigint; v_s public.briefing_seances%rowtype; v_id bigint; v_c bigint;
  v_d jsonb := coalesce(p_donnees, '{}'::jsonb); v_op jsonb;
  v_ici_calque bigint;                         -- phase affichée
  v_carte bigint; v_calque bigint;             -- contexte de l'envoi
  v_cle text; v_de bigint; v_vu bigint; v_acteur bigint; v_auteur bigint; v_hote boolean; v_cible bigint; v_poids bigint;
  v_t public.briefing_flux%rowtype;            -- dessin visé, ou envoi déjà reçu
begin
  if v_role is null then raise exception 'Séance fermée ou réservée aux invités.'; end if;
  if v_role = 'ecoute' then raise exception 'Les spectateurs regardent seulement : pas de dessin.'; end if;
  perform 1 from public.briefing_seances where id = p_seance for update;
  select * into v_s from public.briefing_seances where id = p_seance;
  if v_s.statut <> 'ouverte' then raise exception 'Séance fermée.'; end if;
  if jsonb_typeof(v_d) <> 'object' then raise exception 'Envoi refusé : contenu trop long.'; end if;
  v_op := coalesce(v_d -> 'op', '{}'::jsonb); v_d := v_d - 'op';
  if jsonb_typeof(v_op) <> 'object' or length(v_op::text) > 400 or length(v_d::text) > 40000 then raise exception 'Envoi refusé : contenu trop long.'; end if;
  select m.id into v_moi from public.membres m where m.user_id = (select auth.uid());
  if p_type = 'trait' and not v_op ? 'de' then v_d := public.briefing_trait_propre(v_d); end if;
  if p_type in ('vide', 'vue', 'carte', 'dessin', 'calque') and v_role <> 'hote' then raise exception 'Réservé à l''hôte de la séance.'; end if;
  v_hote := v_role = 'hote'; v_auteur := v_moi; v_acteur := case when v_hote then 0 else v_moi end;
  v_cle := case when p_type in ('trait', 'efface', 'vide') then v_op ->> 'cle' end;
  if v_cle !~ '^[0-9A-Za-z-]{8,64}$' then raise exception 'Envoi refusé : clé inconnue.'; end if;
  v_de := case when p_type = 'trait' then public.briefing_nombre(v_op ->> 'de') end;
  v_vu := public.briefing_nombre(v_op ->> 'vu');

  -- Carte et phase où le geste a été fait ; à défaut, celles affichées.
  select k.id into v_ici_calque from public.briefing_calques k where k.id = v_s.calque_id and k.carte_id = v_s.carte_id;
  if v_op ? 'carte' then
    v_carte := public.briefing_nombre(v_op ->> 'carte'); v_calque := public.briefing_nombre(v_op ->> 'calque');
  else
    v_carte := v_s.carte_id; v_calque := v_ici_calque;
  end if;
  if p_type = 'vide' then v_d := jsonb_build_object('portee', case when v_d ->> 'portee' = 'phase' then 'phase' else 'carte' end); end if;

  -- Envoi déjà reçu (réponse perdue) : rendre le même résultat, sans rien récrire.
  if v_cle is not null then
    select * into v_t from public.briefing_flux f where f.seance_id = p_seance and f.acteur = v_acteur and f.cle = v_cle;
    if found then
      if (v_t.type = p_type and case
           when p_type = 'efface' then v_t.cible is not distinct from public.briefing_nombre(v_d ->> 'id')
           when v_de is not null then v_t.cible = v_de or exists (select 1 from public.briefing_flux o where o.id = v_de and o.seance_id = p_seance and o.cible = v_t.cible)
           else v_t.cible is null and v_t.donnees = v_d and v_t.carte_id is not distinct from v_carte and v_t.calque_id is not distinct from v_calque end)
      then return v_t.id; end if;
      raise exception 'Envoi refusé : clé déjà utilisée.';
    end if;
  end if;

  if v_role = 'parle' then
    if not v_s.dessin_invites then raise exception 'L''hôte a retiré le droit de dessiner pour le moment.'; end if;
    if (select count(*) from public.briefing_flux f where f.acteur = v_acteur and f.cree_le > clock_timestamp() - interval '1 minute')
         >= public.equipe_param_int('briefing_max_minute', 240) then
      -- Code à part : le site garde l'envoi et le propose de nouveau, au lieu de l'abandonner.
      raise exception 'Trop d''envois en une minute, attends un instant.' using errcode = '53400';
    end if;
    if p_type = 'trait' and (select coalesce(sum(octet_length(f.donnees::text)), 0) from public.briefing_flux f
         where f.acteur = v_acteur and f.type = 'trait' and f.cree_le > clock_timestamp() - interval '1 minute')
         >= public.equipe_param_int('briefing_invite_ko_minute', 300) * 1024::bigint then
      raise exception 'Trop de dessins en une minute, attends un instant.' using errcode = '53400';
    end if;
  end if;

  if p_type = 'trait' and v_de is not null then
    -- Remettre un dessin gommé : tout vient de l'original, rien de la page.
    select * into v_t from public.briefing_flux f where f.id = v_de and f.seance_id = p_seance and f.type = 'trait' and f.carte_id is not null;
    if not found then raise exception 'Dessin introuvable.'; end if;
    if not v_hote and v_t.membre_id is distinct from v_moi then raise exception 'Tu ne peux remettre que tes propres dessins.'; end if;
    v_carte := v_t.carte_id; v_calque := v_t.calque_id; v_cible := coalesce(v_t.cible, v_t.id);
    if public.briefing_dernier_vide(p_seance, v_carte, v_calque) > v_de then raise exception 'Cette phase a été effacée entre-temps, dessin abandonné.'; end if;
    if exists (select 1 from public.briefing_traits(p_seance, v_carte, v_calque) f where f.id = v_cible or f.cible = v_cible) then
      raise exception 'Ce dessin est déjà sur la carte.';
    end if;
    v_d := v_t.donnees; v_auteur := v_t.membre_id; v_hote := v_t.hote;
  elsif p_type in ('trait', 'vide') then
    if v_carte is null then raise exception 'Choisis d''abord une carte.'; end if;
    if not exists (select 1 from public.briefing_cartes c where c.id = v_carte) then raise exception 'Carte introuvable.'; end if;
    if v_calque is not null and not exists (select 1 from public.briefing_calques k where k.id = v_calque and k.carte_id = v_carte) then
      raise exception 'Phase introuvable pour cette carte.';
    end if;
    if p_type = 'trait' then
      -- Un invité ne dessine que là où l'hôte est déjà passé.
      if not v_hote and (v_carte, coalesce(v_calque, 0)) is distinct from (v_s.carte_id, coalesce(v_ici_calque, 0))
         and not exists (select 1 from public.briefing_flux f where f.seance_id = p_seance and f.type in ('carte', 'calque')
                           and f.carte_id = v_carte and f.calque_id is not distinct from v_calque) then
        raise exception 'Cette phase n''a pas encore été montrée.';
      end if;
      if v_vu is not null and public.briefing_dernier_vide(p_seance, v_carte, v_calque) > v_vu then
        raise exception 'Cette phase a été effacée entre-temps, dessin abandonné.';
      end if;
    end if;
  elsif p_type = 'efface' then
    select * into v_t from public.briefing_flux f where f.id = public.briefing_nombre(v_d ->> 'id') and f.seance_id = p_seance and f.type = 'trait';
    if not found or not exists (select 1 from public.briefing_traits(p_seance, v_t.carte_id, v_t.calque_id) f where f.id = v_t.id) then
      raise exception 'Dessin introuvable.';
    end if;
    if v_op ? 'carte' and (v_t.carte_id is distinct from v_carte or v_t.calque_id is distinct from v_calque) then raise exception 'Dessin introuvable dans cette phase.'; end if;
    if not v_hote and v_t.membre_id is distinct from v_moi then raise exception 'Tu ne peux gommer que tes propres dessins.'; end if;
    v_carte := v_t.carte_id; v_calque := v_t.calque_id; v_cible := v_t.id;
    v_d := jsonb_build_object('id', v_t.id);
  elsif p_type = 'vue' then
    -- Vue partie avant un changement de carte : ignorée.
    if v_carte is distinct from v_s.carte_id then return null; end if;
    if coalesce(v_d ->> 'x', '') !~ '^-?[0-9.]{1,12}$' or coalesce(v_d ->> 'y', '') !~ '^-?[0-9.]{1,12}$' or coalesce(v_d ->> 'z', '') !~ '^[0-9.]{1,12}$' then
      raise exception 'Vue refusée.';
    end if;
    v_calque := v_ici_calque;
    v_d := jsonb_build_object('x', (v_d ->> 'x')::numeric, 'y', (v_d ->> 'y')::numeric, 'z', (v_d ->> 'z')::numeric);
    -- Une seule vue gardée par séance (la dernière) : la table ne grossit pas pendant un long briefing.
    delete from public.briefing_flux f where f.seance_id = p_seance and f.type = 'vue';
  elsif p_type = 'carte' then
    select c.id into v_c from public.briefing_cartes c where c.id = public.briefing_nombre(v_d ->> 'carte_id');
    if not found then raise exception 'Carte introuvable.'; end if;
    v_carte := v_s.carte_id; v_calque := v_ici_calque;
    update public.briefing_seances set carte_id = v_c, calque_id = null where id = p_seance;
    v_d := jsonb_build_object('carte_id', v_c);
  elsif p_type = 'dessin' then
    if jsonb_typeof(v_d -> 'invites') is distinct from 'boolean' then raise exception 'Réglage refusé.'; end if;
    v_carte := null; v_calque := null;
    update public.briefing_seances set dessin_invites = (v_d ->> 'invites')::boolean where id = p_seance;
    v_d := jsonb_build_object('invites', (v_d ->> 'invites')::boolean);
  elsif p_type = 'calque' then
    if jsonb_typeof(v_d -> 'calque_id') = 'null' or not (v_d ? 'calque_id') then
      v_c := null;
    else
      select k.id into v_c from public.briefing_calques k where k.id = public.briefing_nombre(v_d ->> 'calque_id') and k.carte_id = v_s.carte_id;
      if not found then raise exception 'Phase introuvable pour cette carte.'; end if;
    end if;
    v_carte := v_s.carte_id; v_calque := v_ici_calque;
    update public.briefing_seances set calque_id = v_c where id = p_seance;
    v_d := jsonb_build_object('calque_id', v_c);
  else
    raise exception 'Envoi refusé : type inconnu.';
  end if;

  -- Place des dessins : gommer, effacer, changer de phase et fermer restent toujours possibles.
  v_poids := case when p_type = 'vue' then 0 else octet_length(v_d::text) end;
  if p_type = 'trait' and v_s.direct_octets + v_poids > public.equipe_param_int('briefing_direct_max_ko', 5120) * 1024::bigint then
    raise exception 'Plus de place pour les dessins de cette séance. L''administration peut la fermer puis la rouvrir.';
  end if;
  -- Une part de la place reste toujours à l'hôte.
  if p_type = 'trait' and v_role <> 'hote' and v_s.direct_octets + v_poids
       > public.equipe_param_int('briefing_direct_max_ko', 5120) * 1024::bigint * least(100, public.equipe_param_int('briefing_invites_max_pct', 80)) / 100 then
    raise exception 'Plus de place pour les dessins des invités dans cette séance.';
  end if;
  update public.briefing_seances set direct_octets = direct_octets + v_poids where id = p_seance and v_poids > 0;
  insert into public.briefing_flux (seance_id, membre_id, type, donnees, carte_id, calque_id, hote, acteur, cle, cible)
    values (p_seance, v_auteur, p_type, v_d, v_carte, v_calque, v_hote, v_acteur, v_cle, v_cible) returning id into v_id;
  return v_id;
end $function$;

-- ---------- Clans : total des invitations par responsable ----------
alter table public.clan_envois drop constraint clan_envois_type_check;
alter table public.clan_envois add constraint clan_envois_type_check check (type in ('defi', 'confirmation', 'invitation'));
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
    -- Total par responsable, tous joueurs confondus (audit du site, problème 7).
    if invitation then perform public.clan_compter('invitation',moi,1,
      public.equipe_param_int('clan_invitations_total_jour',20),'invitations de joueurs'); end if;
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

-- ---------- Mot de passe oublié : la limite du site compte les vrais envois ----------
alter table public.alertes drop constraint alertes_type_check;
alter table public.alertes add constraint alertes_type_check
  check (type in ('inscriptions_limite', 'volsever_quota', 'cagnotte_limite', 'mdp_limite', 'mdp_envoi'));
CREATE OR REPLACE FUNCTION public.noter_alerte(p_type text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if p_type not in ('inscriptions_limite', 'volsever_quota', 'cagnotte_limite', 'mdp_limite', 'mdp_envoi') then
    raise exception 'Type d''alerte inconnu.';
  end if;
  perform pg_advisory_xact_lock(hashtext('dfmm_alertes'));
  update public.alertes set nombre = nombre + 1, dernier_le = clock_timestamp()
   where type = p_type and vue_le is null;
  if not found then
    insert into public.alertes (type, cree_le, dernier_le) values (p_type, clock_timestamp(), clock_timestamp());
  end if;
  delete from public.alertes where vue_le is not null and vue_le < clock_timestamp() - interval '30 days';
end $function$;

alter table prive.mdp_oublis add column envoi boolean not null default false;
update prive.mdp_oublis set envoi = true where not envoi;
CREATE OR REPLACE FUNCTION public.reserver_mdp_oubli(p_empreinte text, p_empreinte_ip text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if coalesce(public.lire_param('mdp_oubli_actif') #>> '{}', 'false') <> 'true' then return 'inactif'; end if;
  if coalesce(p_empreinte, '') !~ '^[0-9a-f]{64}$' then raise exception 'empreinte invalide'; end if;
  perform pg_advisory_xact_lock(hashtext('mdp_oubli'));
  delete from prive.mdp_oublis where cree_le < clock_timestamp() - interval '2 days';
  if (select count(*) from prive.mdp_oublis where empreinte = p_empreinte and cree_le > clock_timestamp() - interval '24 hours')
     >= public.equipe_param_int('mdp_oubli_par_jour', 1) then return 'limite'; end if;
  if p_empreinte_ip is not null and (select count(*) from prive.mdp_oublis where empreinte_ip = p_empreinte_ip and cree_le > clock_timestamp() - interval '24 hours')
     >= public.equipe_param_int('mdp_oubli_par_ip', 3) then return 'limite_ip'; end if;
  if (select count(*) from prive.mdp_oublis where envoi and cree_le > clock_timestamp() - interval '24 hours')
     >= public.equipe_param_int('mdp_oubli_total_jour', 20) then return 'limite_site'; end if;
  insert into prive.mdp_oublis (empreinte, empreinte_ip) values (p_empreinte, p_empreinte_ip);
  return 'ok';
end $function$;

-- Juste avant l'envoi de l'e-mail : vrai = place prise ; faux = limite du site atteinte, l'administration est prévenue.
create function public.compter_envoi_mdp(p_empreinte text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare v_max int := public.equipe_param_int('mdp_oubli_total_jour', 20); v_n int;
begin
  if coalesce(p_empreinte, '') !~ '^[0-9a-f]{64}$' then raise exception 'empreinte invalide'; end if;
  perform pg_advisory_xact_lock(hashtext('mdp_oubli'));
  select count(*) into v_n from prive.mdp_oublis where envoi and cree_le > clock_timestamp() - interval '24 hours';
  if v_n >= v_max then perform public.noter_alerte('mdp_limite'); return false; end if;
  update prive.mdp_oublis set envoi = true where id = (
    select id from prive.mdp_oublis where empreinte = p_empreinte and not envoi order by cree_le desc, id desc limit 1);
  if not found then return false; end if;
  if v_n + 1 >= v_max then perform public.noter_alerte('mdp_limite'); end if;
  return true;
end $$;
revoke all on function public.compter_envoi_mdp(text) from public, anon, authenticated;
grant execute on function public.compter_envoi_mdp(text) to service_role;

-- ---------- Alias : vérification limitée par connexion ----------
create table prive.alias_essais (
  id bigint generated always as identity primary key,
  empreinte_ip text not null,
  cree_le timestamptz not null default clock_timestamp()
);
create index alias_essais_ip on prive.alias_essais (empreinte_ip, cree_le);
alter table prive.alias_essais enable row level security;
revoke all on prive.alias_essais from public, anon, authenticated;

-- Nul = limite de l'heure atteinte : le site continue et l'inscription revérifie à l'envoi.
create or replace function public.alias_disponible(p_alias text) returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare v_h json; v_ip text; v_emp text;
begin
  if coalesce(current_setting('role', true), '') <> 'service_role' then
    begin v_h := nullif(current_setting('request.headers', true), '')::json; exception when others then v_h := null; end;
    v_ip := nullif(trim(coalesce(v_h->>'cf-connecting-ip', v_h->>'x-real-ip', split_part(coalesce(v_h->>'x-forwarded-for', ''), ',', 1))), '');
    if v_ip is not null then
      v_emp := encode(sha256(convert_to('alias:' || lower(v_ip), 'UTF8')), 'hex');
      if (select count(*) from prive.alias_essais a where a.empreinte_ip = v_emp and a.cree_le > clock_timestamp() - interval '1 hour')
         >= public.equipe_param_int('alias_essais_max_heure_ip', 30) then return null; end if;
      insert into prive.alias_essais (empreinte_ip) values (v_emp);
    end if;
  end if;
  return length(coalesce(p_alias, '')) <= 100 and length(regexp_replace(coalesce(p_alias, ''), '[^[:alnum:]]', '', 'g')) >= 2
     and not public.alias_pris(p_alias);
end $$;

CREATE OR REPLACE FUNCTION public.empreintes_menage()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_avant timestamptz := clock_timestamp() - interval '24 hours'; n int; t int := 0;
begin
  update public.inscription_essais set empreinte_ip = null where empreinte_ip is not null and cree_le < v_avant;
  get diagnostics n = row_count; t := t + n;
  update public.contributions set empreinte_ip = null where empreinte_ip is not null and declare_le < v_avant;
  get diagnostics n = row_count; t := t + n;
  delete from prive.mdp_oublis where cree_le < v_avant;
  get diagnostics n = row_count; t := t + n;
  delete from prive.alias_essais where cree_le < v_avant;
  get diagnostics n = row_count; t := t + n;
  return t;
end $function$;

commit;
