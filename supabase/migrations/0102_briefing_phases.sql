-- =====================================================================
-- DFMM · Salle de briefing · dessins gardés par phase et par carte · migration 0102
-- Refonte du briefing, session 3 (docs/REFONTE-BRIEFING.md, travaux 6 et 8, partie F2).
--   - chaque dessin est rangé dans la carte et la phase où il a été tracé : changer de phase ou de carte ne l'efface plus ;
--   - « Effacer cette phase » et « Tout effacer » (toutes les phases de la carte affichée) sont deux effacements distincts ;
--   - chaque envoi porte une clé : renvoyé après une coupure, il n'est jamais écrit deux fois ;
--   - remettre un dessin gommé recopie l'original (contenu, auteur, origine), même quand l'hôte annule sa gomme sur un invité ;
--   - place des dessins d'une séance limitée (réglage), comptée en base ;
--   - phases fournies par le site : ni renommées ni supprimées ; une phase affichée ou dessinée dans une séance ouverte
--     ne peut pas être supprimée.
-- Signatures inchangées. Les précisions de l'envoi sont dans p_donnees.op = { cle, carte, calque, vu, de } ; sans elles
-- (page restée ouverte sur l'ancienne version), la base prend la carte et la phase affichées.
-- Données : les dessins encore visibles des séances ouvertes sont rangés dans la carte et la phase affichées. Rien n'est supprimé.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre, minimum) values
  ('briefing_direct_max_ko', '5120', 'entier', 'Place des dessins d''une séance, en Ko (au-delà, plus de nouveau dessin jusqu''à la fermeture)', 'Salle de briefing', 5, 100);

-- ---------- Contexte de chaque ligne du flux ----------
-- trait, efface, vide, vue : carte et phase concernées (phase nulle = « Sans phase »).
-- carte, calque : carte et phase que l'hôte vient de QUITTER, pour savoir ce que les invités ont déjà vu.
-- cible : trait gommé (efface), ou premier original d'un trait remis (trait).
-- acteur : qui a envoyé (0 = hôte, sinon numéro du membre) ; peut différer de l'auteur quand l'hôte remet le dessin d'un invité.
alter table public.briefing_flux
  add column carte_id  bigint references public.briefing_cartes (id) on delete cascade,
  add column calque_id bigint references public.briefing_calques (id) on delete cascade,
  add column hote      boolean not null default false,
  add column acteur    bigint,
  add column cle       text check (cle ~ '^[0-9A-Za-z-]{8,64}$'),
  add column cible     bigint;
create unique index briefing_flux_cle on public.briefing_flux (seance_id, acteur, cle) where cle is not null;
create index briefing_flux_contexte on public.briefing_flux (seance_id, carte_id, calque_id, id);
create index briefing_flux_cible on public.briefing_flux (seance_id, cible) where cible is not null;
create index briefing_flux_acteur on public.briefing_flux (acteur, cree_le);
create index briefing_flux_carte on public.briefing_flux (carte_id);
create index briefing_flux_calque on public.briefing_flux (calque_id);

alter table public.briefing_seances add column direct_octets bigint not null default 0;

-- Séances ouvertes : dessins encore visibles (ancienne règle) rangés dans la carte et la phase affichées.
-- Les autres restent sans carte : ils ne réapparaissent jamais.
update public.briefing_flux set cible = (donnees ->> 'id')::bigint where type = 'efface' and (donnees ->> 'id') ~ '^[0-9]{1,18}$';
update public.briefing_flux f set carte_id = s.carte_id,
    calque_id = (select k.id from public.briefing_calques k where k.id = s.calque_id and k.carte_id = s.carte_id),
    hote = exists (select 1 from public.membres m join public.admins a on a.user_id = m.user_id where m.id = f.membre_id)
  from public.briefing_seances s
 where s.id = f.seance_id and s.carte_id is not null
   and (f.type = 'vue' or (f.type = 'trait'
     and f.id > coalesce((select max(v.id) from public.briefing_flux v where v.seance_id = f.seance_id and v.type in ('vide', 'carte')), 0)
     and not exists (select 1 from public.briefing_flux e where e.seance_id = f.seance_id and e.type = 'efface' and e.cible = f.id)));
update public.briefing_seances s set direct_octets = t.n
  from (select seance_id, sum(octet_length(donnees::text)) n from public.briefing_flux where type <> 'vue' group by seance_id) t
 where t.seance_id = s.id;

-- Fermeture (à la main ou par le ménage) : le compteur repart de zéro avec les dessins.
create function public.briefing_place_vide() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin new.direct_octets := 0; return new; end $$;
create trigger place_vide before update of statut on public.briefing_seances
  for each row when (new.statut = 'fermee') execute function public.briefing_place_vide();

-- ---------- Dessins visibles ----------
-- D'une carte et d'une phase ; p_toutes : de toute la carte.
create function public.briefing_traits(p_seance bigint, p_carte bigint, p_calque bigint, p_toutes boolean default false) returns setof public.briefing_flux
language sql stable set search_path = ''
as $$
  select f.* from public.briefing_flux f
   where f.seance_id = p_seance and f.type = 'trait' and f.carte_id = p_carte and (p_toutes or f.calque_id is not distinct from p_calque)
     and not exists (select 1 from public.briefing_flux e where e.seance_id = p_seance and e.cible = f.id and e.type = 'efface')
     and not exists (select 1 from public.briefing_flux v where v.seance_id = p_seance and v.type = 'vide' and v.id > f.id and v.carte_id = f.carte_id
                       and (v.donnees ->> 'portee' is distinct from 'phase' or v.calque_id is not distinct from f.calque_id))
$$;
-- Dernier effacement qui touche cette phase (0 : aucun).
create function public.briefing_dernier_vide(p_seance bigint, p_carte bigint, p_calque bigint) returns bigint
language sql stable set search_path = ''
as $$
  select coalesce(max(v.id), 0) from public.briefing_flux v
   where v.seance_id = p_seance and v.type = 'vide' and v.carte_id = p_carte
     and (v.donnees ->> 'portee' is distinct from 'phase' or v.calque_id is not distinct from p_calque)
$$;
create function public.briefing_nombre(p text) returns bigint
language sql immutable set search_path = ''
as $$ select case when p ~ '^[0-9]{1,18}$' then p::bigint end $$;

-- ---------- Séance : seulement les dessins de la carte et de la phase affichées ----------
create or replace function public.briefing_seance(p_seance bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_role text := public.briefing_role(p_seance); v_s public.briefing_seances%rowtype; v_moi bigint; v_calque bigint; v_vide bigint; v_dep bigint;
begin
  if v_role is null then raise exception 'Séance fermée ou réservée aux invités.'; end if;
  select * into v_s from public.briefing_seances where id = p_seance;
  select m.id into v_moi from public.membres m where m.user_id = (select auth.uid());
  select k.id into v_calque from public.briefing_calques k where k.id = v_s.calque_id and k.carte_id = v_s.carte_id;
  v_vide := public.briefing_dernier_vide(p_seance, v_s.carte_id, v_calque);
  -- « depuis » sert à l'ancienne version du site : changer de phase y vide aussi l'historique d'annulation.
  -- Une ligne « calque » sans acteur annonce seulement des icônes corrigées (0101).
  select greatest(v_vide, coalesce(max(f.id), 0)) into v_dep from public.briefing_flux f
   where f.seance_id = p_seance and (f.type = 'carte' or (f.type = 'calque' and f.acteur is not null));
  return jsonb_build_object('id', v_s.id, 'titre', v_s.titre, 'statut', v_s.statut, 'role', v_role, 'moi', v_moi,
    'dessin_invites', v_s.dessin_invites, 'depuis', v_dep, 'vide', v_vide,
    'place', case when v_role = 'hote' then v_s.direct_octets * 100 / (public.equipe_param_int('briefing_direct_max_ko', 5120) * 1024::bigint) end,
    'carte', (select jsonb_build_object('id', c.id, 'nom', c.nom, 'fichier', c.fichier, 'largeur', c.largeur, 'hauteur', c.hauteur,
                'icones', (select i.donnees from public.briefing_icones i where i.carte_id = c.id))
                from public.briefing_cartes c where c.id = v_s.carte_id),
    'cartes', case when v_role = 'hote' then coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom) order by c.nom) from public.briefing_cartes c), '[]') end,
    'calques', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nom', k.nom) order by k.ordre, k.nom)
                  from public.briefing_calques k where k.carte_id = v_s.carte_id), '[]'),
    'calque', (select jsonb_build_object('id', k.id, 'nom', k.nom, 'donnees', k.donnees) from public.briefing_calques k where k.id = v_calque),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('membre_id', m.id, 'nom', m.nom_gamer, 'role', i.role) order by i.role desc, m.nom_gamer)
                  from public.briefing_invites i join public.membres m on m.id = i.membre_id where i.seance_id = p_seance), '[]'),
    'traits', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'membre_id', f.membre_id, 'd', f.donnees) order by f.id)
                  from public.briefing_traits(p_seance, v_s.carte_id, v_calque) f), '[]'),
    'vue', (select f.donnees from public.briefing_flux f where f.seance_id = p_seance and f.type = 'vue' and f.carte_id = v_s.carte_id order by f.id desc limit 1),
    'dernier', (select coalesce(max(f.id), 0) from public.briefing_flux f where f.seance_id = p_seance));
end $$;

-- ---------- Envoi ----------
create or replace function public.briefing_envoyer(p_seance bigint, p_type text, p_donnees jsonb) returns bigint
language plpgsql security definer set search_path = ''
as $$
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
      if coalesce(v_d ->> 'o', '') not in ('stylo', 'route', 'cercle', 'icone', 'texte')
         or jsonb_typeof(v_d -> 'p') is distinct from 'array' or jsonb_array_length(v_d -> 'p') not between 1 and 3000
         or coalesce(v_d ->> 'c', '') !~ '^#[0-9A-Fa-f]{6}$'
         or char_length(coalesce(v_d ->> 't', '')) > 60 then
        raise exception 'Dessin refusé : forme inconnue.';
      end if;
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
  update public.briefing_seances set direct_octets = direct_octets + v_poids where id = p_seance and v_poids > 0;
  insert into public.briefing_flux (seance_id, membre_id, type, donnees, carte_id, calque_id, hote, acteur, cle, cible)
    values (p_seance, v_auteur, p_type, v_d, v_carte, v_calque, v_hote, v_acteur, v_cle, v_cible) returning id into v_id;
  return v_id;
end $$;

-- ---------- Phases fournies par le site ----------
-- Noms, dans l'ordre officiel (le rang sert aux icônes) ; nul pour une carte personnelle. Même liste que TFH_PHASES (js/app.js).
create function public.briefing_phases_fournies(p_carte bigint) returns text[]
language sql stable set search_path = ''
as $$
  select v.phases from public.briefing_cartes c join (values
    ('cyclone', 'cyclone', array['TFH · A', 'TFH · B1', 'TFH · C', 'TFH · D1 / D2', 'TFH · E1 / E2', 'Occupation']),
    ('trenchlines', 'trench lines', array['TFH · A', 'TFH · B1 / B2', 'TFH · C1', 'TFH · D1 / D2', 'TFH · E', 'Occupation']),
    ('cracked', 'cracked', array['TFH · A', 'TFH · B1 / B2', 'TFH · C1 / C2', 'Occupation']),
    ('ascension', 'ascension', array['TFH · A', 'TFH · B1 / B2', 'TFH · C1 / C2', 'TFH · D', 'Occupation']),
    ('trainwreck', 'trainwreck', array['TFH · A', 'TFH · B1', 'TFH · C1 / C2', 'TFH · D1 / D2', 'Occupation']),
    ('fault', 'fault', array['TFH · A1', 'TFH · B1 / B2', 'TFH · C1 / C2', 'Occupation']),
    ('threshold', 'threshold', array['TFH · A', 'TFH · B1 / B2', 'TFH · C1 / C2', 'Occupation']),
    ('shafted', 'shafted', array['TFH · A', 'TFH · B1 / B2', 'TFH · C', 'Occupation']),
    ('knifeedge', 'knife edge', array['TFH · A', 'TFH · B1 / B2', 'TFH · C1 / C2', 'Occupation']),
    ('monument', 'monument', array['TFH · A', 'TFH · B1', 'TFH · C1 / C2', 'TFH · D1 / D2', 'Occupation']),
    ('aftershock', 'aftershock', array['TFH · A', 'TFH · B1 / B2', 'TFH · C1 / C2', 'TFH · D1', 'Occupation']),
    ('akhcanal', 'akh canal', array['TFH · A', 'TFH · B1 / B2', 'TFH · C1', 'TFH · D1 / D2', 'Occupation']),
    ('coliseum', 'coliseum', array['TFH · A', 'TFH · B1 / B2 / B3', 'TFH · C1 / C2', 'TFH · D1 / D2 / D3', 'Occupation']),
    ('mog', 'the mog', array['TFH · A', 'TFH · B1 / B2 / B3', 'TFH · C1 / C2', 'Occupation']),
    ('zenithport', 'zenith port', array['TFH · A1', 'TFH · A1 / A', 'TFH · B1 / B2', 'TFH · C1 / C2 / C3'])
  ) v (cle, nom, phases) on lower(c.nom) = 'tfh - ' || v.nom or c.fichier like 'tfh-' || v.cle || '-%'
   where c.id = p_carte limit 1
$$;

create or replace function public.briefing_calque_enregistrer(p_carte bigint, p_id bigint, p_nom text, p_ordre integer, p_donnees jsonb) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_d jsonb; v_id bigint; v_nom text := trim(coalesce(p_nom, '')); v_ancien text; v_fournies text[];
begin
  perform public.briefing_verifier_admin();
  if not exists (select 1 from public.briefing_cartes c where c.id = p_carte) then raise exception 'Carte introuvable.'; end if;
  if char_length(v_nom) not between 1 and 30 then raise exception 'Donne un nom à la phase (30 caractères au plus).'; end if;
  if p_ordre is null or p_ordre not between 1 and 50 then raise exception 'Ordre de la phase : de 1 à 50.'; end if;
  v_d := public.briefing_calque_propre(p_donnees);
  if exists (select 1 from public.briefing_calques k where k.carte_id = p_carte and lower(k.nom) = lower(v_nom) and k.id is distinct from p_id) then
    raise exception 'Une phase porte déjà ce nom sur cette carte.';
  end if;
  select k.nom into v_ancien from public.briefing_calques k where k.id = p_id and k.carte_id = p_carte;
  v_fournies := public.briefing_phases_fournies(p_carte);
  if v_fournies is not null and v_nom is distinct from v_ancien then
    if v_ancien = any (v_fournies) then raise exception 'Cette phase est fournie par le site, son nom ne change pas.'; end if;
    -- Une phase personnelle ne prend pas un nom réservé ; une phase fournie manquante peut être recréée.
    if (lower(v_nom) like 'tfh ·%' or exists (select 1 from unnest(v_fournies) n where lower(n) = lower(v_nom)))
       and not (p_id is null and v_nom = any (v_fournies)) then
      raise exception 'Ce nom est réservé aux phases fournies par le site.';
    end if;
  end if;
  if p_id is null then
    if (select count(*) from public.briefing_calques k where k.carte_id = p_carte) >= 30 then raise exception '30 phases au plus par carte.'; end if;
    insert into public.briefing_calques (carte_id, nom, ordre, donnees) values (p_carte, v_nom, p_ordre, v_d) returning id into v_id;
    insert into public.journal (type, objet, decision) values ('Salle de briefing', v_nom, 'Phase tracée');
  else
    update public.briefing_calques set nom = v_nom, ordre = p_ordre, donnees = v_d, modifie_le = clock_timestamp()
     where id = p_id and carte_id = p_carte returning id into v_id;
    if v_id is null then raise exception 'Phase introuvable.'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.briefing_calque_supprimer(p_id bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_k public.briefing_calques%rowtype;
begin
  perform public.briefing_verifier_admin();
  -- Aucun dessin ne peut arriver pendant le contrôle : les envois verrouillent aussi la séance.
  perform 1 from public.briefing_seances s where s.statut = 'ouverte' order by s.id for update;
  select * into v_k from public.briefing_calques where id = p_id for update;
  if not found then raise exception 'Phase introuvable.'; end if;
  if v_k.nom = any (public.briefing_phases_fournies(v_k.carte_id)) then raise exception 'Cette phase est fournie par le site, elle ne se supprime pas.'; end if;
  if exists (select 1 from public.briefing_seances s where s.statut = 'ouverte'
               and (s.calque_id = p_id or exists (select 1 from public.briefing_traits(s.id, v_k.carte_id, p_id)))) then
    raise exception 'Phase affichée ou dessinée dans une séance ouverte, ferme la séance d''abord.';
  end if;
  delete from public.briefing_calques where id = p_id;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', v_k.nom, 'Phase supprimée');
end $$;

create or replace function public.briefing_carte_supprimer(p_carte bigint) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_c public.briefing_cartes%rowtype;
begin
  perform public.briefing_verifier_admin();
  perform 1 from public.briefing_seances s where s.statut = 'ouverte' order by s.id for update;
  select * into v_c from public.briefing_cartes where id = p_carte;
  if not found then raise exception 'Carte introuvable.'; end if;
  if exists (select 1 from public.briefing_seances s where s.statut = 'ouverte'
               and (s.carte_id = p_carte or exists (select 1 from public.briefing_traits(s.id, p_carte, null, true)))) then
    raise exception 'Carte affichée ou dessinée dans une séance ouverte, ferme la séance d''abord.';
  end if;
  delete from public.briefing_cartes where id = p_carte;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', v_c.nom, 'Carte supprimée');
  return v_c.fichier;
end $$;

revoke all on function public.briefing_place_vide(), public.briefing_traits(bigint, bigint, bigint, boolean),
  public.briefing_dernier_vide(bigint, bigint, bigint), public.briefing_nombre(text), public.briefing_phases_fournies(bigint)
  from public, anon, authenticated;

commit;
