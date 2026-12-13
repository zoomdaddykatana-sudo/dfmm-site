-- =====================================================================
-- DFMM · Migration 0040 : limites dans la base (audit de décembre 2026, lot 4, points 5, 6, 7, 10 et 11)
-- - Point 5 : verrou avant de compter (messages des discussions, squads et équipes de l'agenda) :
--   des envois simultanés ne dépassent plus les limites.
-- - Point 6 : limites par 24 h, réglables dans Paramètres : messages à Katana, messages des discussions,
--   matchs libres déclarés. Katana n'est pas limité.
-- - Point 7 : rappels : seules les adresses des services de notification des navigateurs sont acceptées
--   (Google, Mozilla, Apple, Microsoft).
-- - Point 10 : minimum par réglage (colonne « minimum ») : au moins 1 pour les durées de conservation,
--   la périodicité des classements et les longueurs maximum des textes.
-- - Point 11 : une seule demande en cours par type et par membre (2e compte, compte actif, retrait,
--   effacement), même en cas de double clic : verrou + index unique partiel.
-- Ne supprime aucune donnée (sauf un abonnement aux rappels vers une adresse non reconnue : aucun le 13/12/2026).
-- =====================================================================
begin;

-- =====================================================================
-- Réglages
-- =====================================================================
alter table public.parametres add column minimum numeric;
comment on column public.parametres.minimum is 'Valeur la plus petite acceptée (vide = 0).';

insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('messages_katana_max_jour', '20',  'entier', 'Messages à Katana envoyés par un membre en 24 h, au plus',               'Limites',     9),
  ('matchs_libres_max_jour',   '3',   'entier', 'Matchs libres déclarés par un même organisateur en 24 h, au plus',       'Limites',     10),
  ('discussions_max_jour',     '200', 'entier', 'Messages des discussions envoyés par un membre en 24 h, au plus',        'Discussions', 5);

update public.parametres set minimum = 1
 where cle in ('agenda_conservation_jours', 'discussions_conservation_jours', 'periodicite_jours',
               'longueur_max_court', 'longueur_max_long');

-- Contrôle des réglages : même contrôle qu'avant, plus le minimum.
create or replace function public.parametres_avant_maj() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.cle is distinct from old.cle or new.type is distinct from old.type then
    raise exception 'Seule la valeur d''un paramètre peut être modifiée.';
  end if;
  if new.type = 'entier' and not (jsonb_typeof(new.valeur) = 'number'
       and (new.valeur #>> '{}')::numeric = trunc((new.valeur #>> '{}')::numeric)
       and (new.valeur #>> '{}')::numeric >= 0) then
    raise exception 'Valeur invalide pour % : nombre entier positif attendu.', new.cle;
  elsif new.type = 'decimal' and not (jsonb_typeof(new.valeur) = 'number' and (new.valeur #>> '{}')::numeric >= 0) then
    raise exception 'Valeur invalide pour % : nombre positif attendu.', new.cle;
  elsif new.type = 'heure' and not (jsonb_typeof(new.valeur) = 'string' and (new.valeur #>> '{}') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$') then
    raise exception 'Valeur invalide pour % : heure HH:MM attendue.', new.cle;
  elsif new.type = 'jour' and not (jsonb_typeof(new.valeur) = 'number' and (new.valeur #>> '{}') in ('0','1','2','3','4','5','6')) then
    raise exception 'Valeur invalide pour % : jour de 0 (dimanche) à 6 (samedi) attendu.', new.cle;
  elsif new.type = 'booleen' and jsonb_typeof(new.valeur) <> 'boolean' then
    raise exception 'Valeur invalide pour % : oui ou non attendu.', new.cle;
  elsif new.type = 'texte' and jsonb_typeof(new.valeur) <> 'string' then
    raise exception 'Valeur invalide pour % : texte attendu.', new.cle;
  end if;
  if new.minimum is not null and new.type in ('entier', 'decimal') and (new.valeur #>> '{}')::numeric < new.minimum then
    raise exception 'Valeur invalide pour % : % au moins.', new.cle, new.minimum;
  end if;
  new.modifie_le := now();
  new.modifie_par := (select auth.uid());
  if new.valeur is distinct from old.valeur then
    insert into public.parametres_historique (cle, ancienne_valeur, nouvelle_valeur, modifie_par)
    values (old.cle, old.valeur, new.valeur, new.modifie_par);
  end if;
  return new;
end $$;

-- =====================================================================
-- Point 5 et 6 : discussions (verrou par membre, limite par minute et par 24 h)
-- =====================================================================
create or replace function public.discussions_ecrire(p_cle text, p_texte text) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false); g record; v_gid bigint; v_id bigint;
        v_txt text := trim(coalesce(p_texte, '')); n_min int; n_jour int; v_max_jour int;
begin
  m := public.disc_moi();
  if m.id is null then raise exception 'Aucune fiche membre liée à ce compte.'; end if;
  select * into g from public.disc_groupes(m.id, v_adm) x where x.cle = p_cle;
  if not found then raise exception 'Discussion introuvable ou réservée.'; end if;
  if g.ferme_le is not null and clock_timestamp() >= g.ferme_le then raise exception 'Ce groupe est fermé : il n''accepte plus de message.'; end if;
  if not public.disc_peut_ecrire(m, v_adm, g.ferme_le) then
    raise exception 'Vous ne pouvez pas écrire ici pour le moment (membre actif non suspendu seulement).';
  end if;
  if v_txt = '' then raise exception 'Message vide.'; end if;
  perform public.verifier_longueur(v_txt, 'long', 'message');
  if not v_adm then
    -- Verrou par membre : deux envois simultanés sont comptés l'un après l'autre.
    perform pg_advisory_xact_lock(hashtext('dfmm-discussions:' || m.id));
    select count(*) filter (where cree_le > clock_timestamp() - interval '1 minute'), count(*)
      into n_min, n_jour
      from public.discussions_messages where membre_id = m.id and cree_le > clock_timestamp() - interval '24 hours';
    if n_min >= public.equipe_param_int('discussions_max_minute', 10) then
      raise exception 'Trop de messages en une minute : attendez un peu.';
    end if;
    v_max_jour := public.equipe_param_int('discussions_max_jour', 200);
    if n_jour >= v_max_jour then
      raise exception 'Limite de % messages en 24 heures atteinte : réessayez plus tard.', v_max_jour;
    end if;
  end if;
  insert into public.discussions_groupes (cle, equipe_match_id, agenda_evenement_id)
    values (p_cle, case when p_cle like 'm-%' then substr(p_cle, 3)::bigint end, case when p_cle like 'e-%' then substr(p_cle, 3)::bigint end)
    on conflict (cle) do nothing;
  select id into v_gid from public.discussions_groupes where cle = p_cle;
  insert into public.discussions_messages (groupe_id, membre_id, texte) values (v_gid, m.id, v_txt) returning id into v_id;
  insert into public.discussions_lus (membre_id, groupe_id, dernier_id) values (m.id, v_gid, v_id)
    on conflict (membre_id, groupe_id) do update set dernier_id = greatest(public.discussions_lus.dernier_id, excluded.dernier_id);
  return v_id;
end $$;

-- =====================================================================
-- Point 5 : agenda (verrou par événement avant de compter places et joueurs)
-- =====================================================================
create function public.agenda_verrou(p_evt bigint) returns void
language sql security definer set search_path = ''
as $$ select pg_advisory_xact_lock(hashtext('dfmm-agenda:' || p_evt)) $$;

create or replace function public.agenda_participer(p_evt bigint, p_oui boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; e public.agenda_evenements%rowtype;
begin
  m := public.mon_membre_actif();
  perform public.agenda_verrou(p_evt);
  e := public.agenda_evt_ouvert(p_evt);
  if p_oui then
    if e.type = 'tournoi' then raise exception 'Tournoi : inscrivez une équipe ou rejoignez-en une.'; end if;
    insert into public.agenda_inscrits (evenement_id, membre_id) values (e.id, m.id) on conflict do nothing;
  else
    perform public.agenda_depart(e.id, m.id);
    delete from public.agenda_inscrits where evenement_id = e.id and membre_id = m.id;
  end if;
end $$;

create or replace function public.agenda_creer_equipe(p_evt bigint, p_nom text) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; e public.agenda_evenements%rowtype; v_nom text := trim(coalesce(p_nom, '')); v_id bigint;
begin
  m := public.mon_membre_actif();
  perform public.agenda_verrou(p_evt);
  e := public.agenda_evt_ouvert(p_evt);
  if e.type = 'soiree' then raise exception 'Cet événement n''a pas de squads ni d''équipes.'; end if;
  if v_nom = '' then raise exception 'Donnez un nom à votre %.', case when e.type = 'tournoi' then 'équipe' else 'squad' end; end if;
  if exists (select 1 from public.agenda_equipes where evenement_id = e.id and lower(trim(nom)) = lower(v_nom)) then
    raise exception 'Ce nom est déjà pris pour cet événement.';
  end if;
  if e.type = 'tournoi' and (select count(*) from public.agenda_equipes where evenement_id = e.id) >= e.places then
    raise exception 'Le tournoi est complet (% équipes).', e.places;
  end if;
  perform public.agenda_depart(e.id, m.id);
  insert into public.agenda_equipes (evenement_id, nom, chef_id) values (e.id, v_nom, m.id) returning id into v_id;
  insert into public.agenda_inscrits (evenement_id, membre_id, equipe_id) values (e.id, m.id, v_id)
    on conflict (evenement_id, membre_id) do update set equipe_id = excluded.equipe_id;
  return v_id;
end $$;

create or replace function public.agenda_rejoindre_equipe(p_equipe bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; e public.agenda_evenements%rowtype; q public.agenda_equipes%rowtype; v_evt bigint;
begin
  m := public.mon_membre_actif();
  select evenement_id into v_evt from public.agenda_equipes where id = p_equipe;
  if not found then raise exception 'Squad ou équipe introuvable.'; end if;
  perform public.agenda_verrou(v_evt);
  -- Relu après le verrou : l'équipe a pu disparaître entre-temps (dernier membre parti).
  select * into q from public.agenda_equipes where id = p_equipe;
  if not found then raise exception 'Squad ou équipe introuvable.'; end if;
  e := public.agenda_evt_ouvert(q.evenement_id);
  if exists (select 1 from public.agenda_inscrits where evenement_id = e.id and membre_id = m.id and equipe_id = q.id) then return; end if;
  if (select count(*) from public.agenda_inscrits where equipe_id = q.id) >= e.taille_equipe then
    raise exception '« % » est complet (% joueurs).', q.nom, e.taille_equipe;
  end if;
  perform public.agenda_depart(e.id, m.id);
  insert into public.agenda_inscrits (evenement_id, membre_id, equipe_id) values (e.id, m.id, q.id)
    on conflict (evenement_id, membre_id) do update set equipe_id = excluded.equipe_id;
end $$;

create or replace function public.agenda_quitter_equipe(p_evt bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; e public.agenda_evenements%rowtype;
begin
  m := public.mon_membre_actif();
  perform public.agenda_verrou(p_evt);
  e := public.agenda_evt_ouvert(p_evt);
  perform public.agenda_depart(e.id, m.id);
  if e.type = 'tournoi' then delete from public.agenda_inscrits where evenement_id = e.id and membre_id = m.id; end if;
end $$;

-- =====================================================================
-- Point 6 : messages à Katana (limite par 24 h, réclamations comprises)
-- =====================================================================
create or replace function public.ecrire_a_katana(p_texte text, p_publication bigint default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_m bigint := public.mon_membre_lecteur(); v_txt text := nullif(trim(coalesce(p_texte, '')), ''); pub public.publications%rowtype; v_mat integer;
        v_max int;
begin
  if v_m is null then raise exception 'La messagerie est réservée aux membres.'; end if;
  if v_txt is null then raise exception 'Le message est vide.'; end if;
  if p_publication is not null then
    select * into pub from public.publications where id = p_publication;
    if not found then raise exception 'Classement introuvable.'; end if;
    if clock_timestamp() > pub.publie_le + make_interval(hours => (public.lire_param('reclamation_h') #>> '{}')::int) then
      raise exception 'Le délai de réclamation sur ce classement est dépassé.';
    end if;
  end if;
  if not coalesce(public.est_admin(), false) then
    perform pg_advisory_xact_lock(hashtext('dfmm-messages:' || v_m));
    v_max := public.equipe_param_int('messages_katana_max_jour', 20);
    if (select count(*) from public.messages where membre_id = v_m and not de_katana
         and cree_le > clock_timestamp() - interval '24 hours') >= v_max then
      raise exception 'Limite de % messages à Katana en 24 heures atteinte : réessayez plus tard.', v_max;
    end if;
  end if;
  insert into public.messages (membre_id, de_katana, texte, publication_id) values (v_m, false, v_txt, p_publication);
  if p_publication is not null then
    select matricule into v_mat from public.membres where id = v_m;
    insert into public.journal (type, objet, decision) values ('Réclamation', 'DFMM-' || v_mat,
      'Réclamation sur le classement ' || case when pub.type = 'final' then 'final' else 'provisoire n° ' || pub.numero end);
  end if;
end $$;

-- =====================================================================
-- Point 6 : matchs libres déclarés (limite par organisateur et par 24 h, demandes retenues comprises)
-- =====================================================================
create or replace function public.declarer_match_libre(p jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare m public.membres%rowtype; s public.saisons%rowtype; v_debut timestamptz; v_h bigint; v_g bigint; v_delai int;
        v_bloques text[] := '{}'; v_champs text[] := '{}'; v_id bigint; v_match bigint; v_jour date;
        v_carte text := nullif(trim(coalesce(p->>'carte', '')), ''); v_max int;
begin
  m := public.mon_membre_actif();
  if coalesce(public.lire_param('matchs_libres_ouverts'), 'false'::jsonb) <> 'true'::jsonb then
    raise exception 'Les matchs libres ne sont pas encore ouverts.';
  end if;
  select * into s from public.saisons where active;
  if not found then raise exception 'Aucune saison en cours.'; end if;
  v_debut := nullif(p->>'debut', '')::timestamptz;
  if v_debut is null then raise exception 'Indiquez la date et l''heure de début.'; end if;
  v_delai := (public.lire_param('delai_declaration_h') #>> '{}')::int;
  if v_debut < clock_timestamp() + make_interval(hours => v_delai) then
    raise exception 'Un match libre se déclare au moins % h avant l''heure de début.', v_delai;
  end if;
  v_jour := (v_debut at time zone 'Indian/Antananarivo')::date;
  if v_jour < s.debut or v_jour > s.fin then raise exception 'Cette date est en dehors de la saison en cours.'; end if;
  if v_carte is null then raise exception 'Choisissez la carte prévue.'; end if;
  if not (v_carte = any(public.liste_cartes_libres())) then raise exception 'Carte prévue inconnue : choisissez-la dans la liste.'; end if;
  select id into v_h from public.membres where matricule = nullif(p->>'resp_haavk', '')::int;
  if v_h is null then raise exception 'Responsable HAAVK : matricule introuvable.'; end if;
  select id into v_g from public.membres where matricule = nullif(p->>'resp_gti', '')::int;
  if v_g is null then raise exception 'Responsable GTI : matricule introuvable.'; end if;
  if not coalesce(public.est_admin(), false) then
    perform pg_advisory_xact_lock(hashtext('dfmm-libres:' || m.id));
    v_max := public.equipe_param_int('matchs_libres_max_jour', 3);
    if (select count(*) from public.creneaux where organisateur_id = m.id
         and cree_le > clock_timestamp() - interval '24 hours') >= v_max then
      raise exception 'Limite de % matchs libres déclarés en 24 heures atteinte : réessayez plus tard.', v_max;
    end if;
  end if;
  if not public.autorise_libre(m.id, s.id, v_debut) then v_bloques := v_bloques || ('organisateur DFMM-' || m.matricule); v_champs := v_champs || 'organisateur'::text; end if;
  if not public.autorise_libre(v_h, s.id, v_debut) then v_bloques := v_bloques || ('responsable HAAVK DFMM-' || (p->>'resp_haavk')); v_champs := v_champs || 'resp_haavk'::text; end if;
  if not public.autorise_libre(v_g, s.id, v_debut) then v_bloques := v_bloques || ('responsable GTI DFMM-' || (p->>'resp_gti')); v_champs := v_champs || 'resp_gti'::text; end if;
  if cardinality(v_champs) > 0 then
    insert into public.creneaux (saison_id, organisateur_id, resp_haavk_id, resp_gti_id, debut, carte_prevue, statut, retenu_motif)
    values (s.id, m.id, v_h, v_g, v_debut, v_carte, 'retenu', 'Matricule non autorisé : ' || array_to_string(v_bloques, ', ')) returning id into v_id;
    insert into public.journal (type, objet, decision) values ('Match libre', 'L-' || v_id, 'Demande retenue (matricule non autorisé) : à traiter');
    return jsonb_build_object('id', v_id, 'statut', 'retenu', 'champs', to_jsonb(v_champs));
  end if;
  insert into public.creneaux (saison_id, organisateur_id, resp_haavk_id, resp_gti_id, debut, carte_prevue)
  values (s.id, m.id, v_h, v_g, v_debut, v_carte) returning id into v_id;
  v_match := public.creer_match_libre(v_id);
  insert into public.journal (type, objet, decision) values ('Match libre', 'L-' || v_id, 'Match libre enregistré (M-' || v_match || ') par DFMM-' || m.matricule);
  return jsonb_build_object('id', v_id, 'statut', 'annonce', 'match', v_match);
end $$;

-- =====================================================================
-- Point 7 : rappels : adresses des services de notification des navigateurs seulement
-- =====================================================================
-- Google (Chrome, Edge sur Android, Samsung, Opera…), Mozilla (Firefox), Apple (Safari), Microsoft (Edge sur Windows).
create function public.push_adresse_valide(p text) returns boolean
language sql immutable set search_path = ''
as $$
  select coalesce(p, '') ~ ('^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com'
                            || '|([a-z0-9-]+\.)*push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[^\s]+$')
     and length(p) <= 1000
$$;

create or replace function public.abonner_rappels(p jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_u uuid := (select auth.uid()); v_e text := trim(coalesce(p->>'endpoint', '')); v_k text := trim(coalesce(p->>'p256dh', '')); v_a text := trim(coalesce(p->>'auth', ''));
begin
  if v_u is null or not public.rappels_autorise(v_u) then raise exception 'Les rappels sont réservés aux membres actifs.'; end if;
  if not public.push_adresse_valide(v_e) then raise exception 'Adresse de notification invalide (navigateur non reconnu).'; end if;
  if v_k !~ '^[A-Za-z0-9_=-]{80,100}$' or v_a !~ '^[A-Za-z0-9_=-]{16,30}$' then raise exception 'Clé de notification invalide.'; end if;
  insert into public.abonnements_push (user_id, endpoint, p256dh, auth) values (v_u, v_e, v_k, v_a)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
     vu_le = clock_timestamp(), echecs = 0, derniere_erreur = null;
  delete from public.abonnements_push where user_id = v_u and id not in
    (select id from public.abonnements_push where user_id = v_u order by vu_le desc, id desc limit 5);
end $$;

-- Abonnements déjà enregistrés vers une autre adresse : retirés (aucun le 13/12/2026).
delete from public.abonnements_push where not public.push_adresse_valide(endpoint);

-- =====================================================================
-- Point 11 : une seule demande en cours par type et par membre
-- =====================================================================
-- Le verrou fait attendre le 2e envoi simultané ; il voit alors la 1re demande et reçoit un message clair.
-- L'index unique est la garantie finale. Changement de pseudo exclu : il se contrôle par compte de jeu.
create function public.demandes_une_en_cours() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.type = 'pseudo' or new.statut not in ('en_attente', 'precisions') then return new; end if;
  perform pg_advisory_xact_lock(hashtext('dfmm-demande:' || new.membre_id || ':' || new.type));
  if exists (select 1 from public.demandes where membre_id = new.membre_id and type = new.type
               and statut in ('en_attente', 'precisions') and id is distinct from new.id) then
    raise exception '%', case new.type
      when 'compte2' then 'Une demande d''ajout de compte est déjà en cours.'
      when 'compte_actif' then 'Une demande de changement de compte actif est déjà en cours.'
      when 'retrait' then 'Une demande de retrait est déjà en cours.'
      when 'effacement' then 'Une demande d''effacement est déjà en cours.'
      else 'Une demande de ce type est déjà en cours.' end;
  end if;
  return new;
end $$;

create trigger demandes_une_en_cours before insert on public.demandes
for each row execute function public.demandes_une_en_cours();

create unique index demandes_une_en_cours_idx on public.demandes (membre_id, type)
  where statut in ('en_attente', 'precisions') and type <> 'pseudo';

-- =====================================================================
-- Droits des nouvelles fonctions (outils internes seulement)
-- =====================================================================
revoke all on function public.agenda_verrou(bigint), public.push_adresse_valide(text), public.demandes_une_en_cours()
  from public, anon, authenticated;

commit;
