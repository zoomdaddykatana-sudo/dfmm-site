-- =====================================================================
-- DFMM · Salle de briefing, étape 2 : calques des phases (traçage) · migration 0046
-- Demande de Katana du 14/12/2026 : retracer, pour chaque carte, les zones de chaque phase (A, B, C, D, E…) sur un
-- fond unique, comme des feuilles transparentes posées sur la carte, au lieu de faire générer une image par phase.
--   - Katana seul trace : il pose la capture d'une phase en transparence sur le fond, clique le long des frontières
--     (zone verte, rouge, grise, zone d'objectif) et pose les repères (objectifs D1, D2, points de déploiement…) ;
--   - un calque = une phase d'une carte ; coordonnées en fractions de la largeur et de la hauteur de la carte
--     (comme les dessins de la salle), donc nettes à tous les zooms ;
--   - dans une séance, Katana choisit la phase affichée ; tous les participants la voient sous les dessins.
-- Rien n'est repris de TacForce Hub (référence de fonctionnement seulement) : les tracés sont faits par Katana.
-- Contenu : 1 table, 1 colonne, des fonctions ; briefing_seance et briefing_envoyer remplacées (ajout du calque).
-- Aucune donnée existante n'est modifiée ni supprimée.
-- =====================================================================
begin;

-- ---------- Table ----------
-- donnees = { "z": [ { "t": "verte|rouge|grise|objectif", "n": "A", "p": [[x, y], …] } ],
--             "m": [ { "t": <icône de la salle> | "lettre", "c": "#RRGGBB", "n": "D1", "x": x, "y": y } ] }
create table public.briefing_calques (
  id         bigint generated always as identity primary key,
  carte_id   bigint not null references public.briefing_cartes (id) on delete cascade,
  nom        text not null check (char_length(trim(nom)) between 1 and 30),
  ordre      smallint not null default 1 check (ordre between 1 and 50),
  donnees    jsonb not null default '{"z": [], "m": []}'::jsonb check (jsonb_typeof(donnees) = 'object'),
  modifie_le timestamptz not null default clock_timestamp(),
  unique (carte_id, nom)
);
alter table public.briefing_calques enable row level security;
revoke all on public.briefing_calques from anon, authenticated;
grant select on public.briefing_calques to authenticated;
grant all on public.briefing_calques to service_role;
create policy "admin lit" on public.briefing_calques for select to authenticated using ((select public.est_admin()));

-- Phase affichée dans une séance (choisie par l'hôte).
alter table public.briefing_seances add column calque_id bigint references public.briefing_calques (id) on delete set null;
create index briefing_seances_calque on public.briefing_seances (calque_id);

-- Nouveau message du flux : « calque » (l'hôte change la phase affichée).
alter table public.briefing_flux drop constraint if exists briefing_flux_type_check;
alter table public.briefing_flux add constraint briefing_flux_type_check check (type in ('trait', 'efface', 'vide', 'vue', 'carte', 'dessin', 'calque'));

-- ---------- Contrôle et remise en forme d'un calque ----------
-- Refuse tout ce qui n'a pas la forme attendue ; renvoie une copie propre (rien d'autre n'est gardé).
create function public.briefing_calque_propre(p jsonb) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  v_z jsonb := '[]'::jsonb; v_m jsonb := '[]'::jsonb; e jsonb; q jsonb; v_p jsonb; v_t text; v_n text; v_c text; v_x numeric; v_y numeric; v_np integer := 0;
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 400000 then raise exception 'Calque refusé : contenu trop long.'; end if;
  if jsonb_typeof(coalesce(p -> 'z', '[]')) <> 'array' or jsonb_typeof(coalesce(p -> 'm', '[]')) <> 'array' then raise exception 'Calque refusé : forme inconnue.'; end if;
  if jsonb_array_length(coalesce(p -> 'z', '[]')) > 80 then raise exception 'Calque refusé : 80 zones au plus.'; end if;
  if jsonb_array_length(coalesce(p -> 'm', '[]')) > 300 then raise exception 'Calque refusé : 300 repères au plus.'; end if;
  for e in select value from jsonb_array_elements(coalesce(p -> 'z', '[]')) loop
    v_t := e ->> 't'; v_n := trim(coalesce(e ->> 'n', ''));
    if jsonb_typeof(e) <> 'object' or v_t is null or v_t not in ('verte', 'rouge', 'grise', 'objectif') or char_length(v_n) > 4
       or jsonb_typeof(e -> 'p') <> 'array' or jsonb_array_length(e -> 'p') not between 3 and 600 then
      raise exception 'Calque refusé : zone mal formée.';
    end if;
    v_p := '[]'::jsonb;
    for q in select value from jsonb_array_elements(e -> 'p') loop
      if jsonb_typeof(q) <> 'array' or jsonb_array_length(q) <> 2 or jsonb_typeof(q -> 0) <> 'number' or jsonb_typeof(q -> 1) <> 'number' then
        raise exception 'Calque refusé : point mal formé.';
      end if;
      v_x := (q ->> 0)::numeric; v_y := (q ->> 1)::numeric;
      if v_x not between -0.1 and 1.1 or v_y not between -0.1 and 1.1 then raise exception 'Calque refusé : point hors de la carte.'; end if;
      v_p := v_p || jsonb_build_array(jsonb_build_array(round(v_x, 5), round(v_y, 5)));
      v_np := v_np + 1;
    end loop;
    v_z := v_z || jsonb_build_array(jsonb_build_object('t', v_t, 'n', v_n, 'p', v_p));
  end loop;
  if v_np > 12000 then raise exception 'Calque refusé : trop de points (12 000 au plus).'; end if;
  for e in select value from jsonb_array_elements(coalesce(p -> 'm', '[]')) loop
    v_t := e ->> 't'; v_n := trim(coalesce(e ->> 'n', '')); v_c := coalesce(e ->> 'c', '');
    if jsonb_typeof(e) <> 'object' or v_t is null
       or v_t not in ('lettre', 'objectif', 'attaque', 'defense', 'ennemi', 'danger', 'tireur', 'vehicule', 'soin', 'apparition')
       or v_c !~ '^#[0-9A-Fa-f]{6}$' or char_length(v_n) > 12 or (v_t = 'lettre' and v_n = '')
       or jsonb_typeof(e -> 'x') <> 'number' or jsonb_typeof(e -> 'y') <> 'number' then
      raise exception 'Calque refusé : repère mal formé.';
    end if;
    v_x := (e ->> 'x')::numeric; v_y := (e ->> 'y')::numeric;
    if v_x not between -0.1 and 1.1 or v_y not between -0.1 and 1.1 then raise exception 'Calque refusé : repère hors de la carte.'; end if;
    v_m := v_m || jsonb_build_array(jsonb_build_object('t', v_t, 'c', upper(v_c), 'n', v_n, 'x', round(v_x, 5), 'y', round(v_y, 5)));
  end loop;
  return jsonb_build_object('z', v_z, 'm', v_m);
end $$;

-- ---------- Katana : lire, enregistrer, supprimer les calques d'une carte ----------
create function public.briefing_calques(p_carte bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  if not exists (select 1 from public.briefing_cartes c where c.id = p_carte) then raise exception 'Carte introuvable.'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nom', k.nom, 'ordre', k.ordre, 'donnees', k.donnees, 'modifie_le', k.modifie_le) order by k.ordre, k.nom)
                     from public.briefing_calques k where k.carte_id = p_carte), '[]');
end $$;

-- p_id null = nouveau calque ; sinon, remplace le calque p_id (même carte).
create function public.briefing_calque_enregistrer(p_carte bigint, p_id bigint, p_nom text, p_ordre integer, p_donnees jsonb) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_d jsonb; v_id bigint; v_nom text := trim(coalesce(p_nom, ''));
begin
  perform public.briefing_verifier_admin();
  if not exists (select 1 from public.briefing_cartes c where c.id = p_carte) then raise exception 'Carte introuvable.'; end if;
  if char_length(v_nom) not between 1 and 30 then raise exception 'Donne un nom à la phase (30 caractères au plus).'; end if;
  if p_ordre is null or p_ordre not between 1 and 50 then raise exception 'Ordre de la phase : de 1 à 50.'; end if;
  v_d := public.briefing_calque_propre(p_donnees);
  if exists (select 1 from public.briefing_calques k where k.carte_id = p_carte and lower(k.nom) = lower(v_nom) and k.id is distinct from p_id) then
    raise exception 'Une phase porte déjà ce nom sur cette carte.';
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

create function public.briefing_calque_supprimer(p_id bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_nom text;
begin
  perform public.briefing_verifier_admin();
  delete from public.briefing_calques where id = p_id returning nom into v_nom;
  if v_nom is null then raise exception 'Phase introuvable.'; end if;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', v_nom, 'Phase supprimée');
end $$;

-- ---------- Séance : la phase affichée et la liste des phases de la carte ----------
create or replace function public.briefing_seance(p_seance bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_role text := public.briefing_role(p_seance); v_s public.briefing_seances%rowtype; v_dep bigint; v_moi bigint;
begin
  if v_role is null then raise exception 'Séance fermée ou réservée aux invités.'; end if;
  select * into v_s from public.briefing_seances where id = p_seance;
  select m.id into v_moi from public.membres m where m.user_id = (select auth.uid());
  select coalesce(max(f.id), 0) into v_dep from public.briefing_flux f where f.seance_id = p_seance and f.type in ('vide', 'carte');
  return jsonb_build_object('id', v_s.id, 'titre', v_s.titre, 'statut', v_s.statut, 'role', v_role, 'moi', v_moi,
    'dessin_invites', v_s.dessin_invites, 'depuis', v_dep,
    'carte', (select jsonb_build_object('id', c.id, 'nom', c.nom, 'fichier', c.fichier, 'largeur', c.largeur, 'hauteur', c.hauteur)
                from public.briefing_cartes c where c.id = v_s.carte_id),
    'cartes', case when v_role = 'hote' then coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom) order by c.nom) from public.briefing_cartes c), '[]') end,
    'calques', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nom', k.nom) order by k.ordre, k.nom)
                  from public.briefing_calques k where k.carte_id = v_s.carte_id), '[]'),
    'calque', (select jsonb_build_object('id', k.id, 'nom', k.nom, 'donnees', k.donnees)
                 from public.briefing_calques k where k.id = v_s.calque_id and k.carte_id = v_s.carte_id),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('membre_id', m.id, 'nom', m.nom_gamer, 'role', i.role) order by i.role desc, m.nom_gamer)
                  from public.briefing_invites i join public.membres m on m.id = i.membre_id where i.seance_id = p_seance), '[]'),
    'traits', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'membre_id', f.membre_id, 'd', f.donnees) order by f.id)
                  from public.briefing_flux f
                 where f.seance_id = p_seance and f.type = 'trait' and f.id > v_dep
                   and not exists (select 1 from public.briefing_flux e where e.seance_id = p_seance and e.type = 'efface'
                                     and e.id > f.id and (e.donnees ->> 'id') = f.id::text)), '[]'),
    'vue', (select f.donnees from public.briefing_flux f where f.seance_id = p_seance and f.type = 'vue' order by f.id desc limit 1),
    'dernier', (select coalesce(max(f.id), 0) from public.briefing_flux f where f.seance_id = p_seance));
end $$;

-- ---------- Envoi : ajout du type « calque » ; un changement de carte retire la phase affichée ----------
create or replace function public.briefing_envoyer(p_seance bigint, p_type text, p_donnees jsonb) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_role text := public.briefing_role(p_seance);
  v_moi bigint; v_s public.briefing_seances%rowtype; v_id bigint; v_cible public.briefing_flux%rowtype; v_c bigint;
  v_d jsonb := coalesce(p_donnees, '{}'::jsonb);
begin
  if v_role is null then raise exception 'Séance fermée ou réservée aux invités.'; end if;
  if v_role = 'ecoute' then raise exception 'Les spectateurs regardent seulement : pas de dessin.'; end if;
  perform 1 from public.briefing_seances where id = p_seance for update;
  select * into v_s from public.briefing_seances where id = p_seance;
  if v_s.statut <> 'ouverte' then raise exception 'Séance fermée.'; end if;
  if jsonb_typeof(v_d) <> 'object' or length(v_d::text) > 40000 then raise exception 'Envoi refusé : contenu trop long.'; end if;
  select m.id into v_moi from public.membres m where m.user_id = (select auth.uid());
  if p_type in ('vide', 'vue', 'carte', 'dessin', 'calque') and v_role <> 'hote' then raise exception 'Réservé à l''hôte de la séance.'; end if;
  if v_role = 'parle' then
    if not v_s.dessin_invites then raise exception 'L''hôte a retiré le droit de dessiner pour le moment.'; end if;
    if (select count(*) from public.briefing_flux f where f.membre_id = v_moi and f.cree_le > clock_timestamp() - interval '1 minute')
         >= public.equipe_param_int('briefing_max_minute', 240) then
      raise exception 'Trop d''envois en une minute : attends un instant.';
    end if;
  end if;
  if p_type = 'trait' then
    if coalesce(v_d ->> 'o', '') not in ('stylo', 'route', 'cercle', 'icone', 'texte')
       or jsonb_typeof(v_d -> 'p') <> 'array' or jsonb_array_length(v_d -> 'p') not between 1 and 3000
       or coalesce(v_d ->> 'c', '') !~ '^#[0-9A-Fa-f]{6}$'
       or char_length(coalesce(v_d ->> 't', '')) > 60 then
      raise exception 'Dessin refusé : forme inconnue.';
    end if;
  elsif p_type = 'efface' then
    select * into v_cible from public.briefing_flux f where f.id = (case when (v_d ->> 'id') ~ '^[0-9]{1,18}$' then (v_d ->> 'id')::bigint end)
      and f.seance_id = p_seance and f.type = 'trait';
    if not found then raise exception 'Dessin introuvable.'; end if;
    if v_role <> 'hote' and v_cible.membre_id is distinct from v_moi then raise exception 'Tu ne peux gommer que tes propres dessins.'; end if;
    v_d := jsonb_build_object('id', v_cible.id);
  elsif p_type = 'vide' then
    v_d := '{}'::jsonb;
  elsif p_type = 'vue' then
    if coalesce(v_d ->> 'x', '') !~ '^-?[0-9.]{1,12}$' or coalesce(v_d ->> 'y', '') !~ '^-?[0-9.]{1,12}$' or coalesce(v_d ->> 'z', '') !~ '^[0-9.]{1,12}$' then
      raise exception 'Vue refusée.';
    end if;
    v_d := jsonb_build_object('x', (v_d ->> 'x')::numeric, 'y', (v_d ->> 'y')::numeric, 'z', (v_d ->> 'z')::numeric);
    -- Une seule vue gardée par séance (la dernière) : la table ne grossit pas pendant un long briefing.
    delete from public.briefing_flux f where f.seance_id = p_seance and f.type = 'vue';
  elsif p_type = 'carte' then
    select c.id into v_c from public.briefing_cartes c where c.id = (case when (v_d ->> 'carte_id') ~ '^[0-9]{1,18}$' then (v_d ->> 'carte_id')::bigint end);
    if not found then raise exception 'Carte introuvable.'; end if;
    update public.briefing_seances set carte_id = v_c, calque_id = null where id = p_seance;
    v_d := jsonb_build_object('carte_id', v_c);
  elsif p_type = 'dessin' then
    if jsonb_typeof(v_d -> 'invites') <> 'boolean' then raise exception 'Réglage refusé.'; end if;
    update public.briefing_seances set dessin_invites = (v_d ->> 'invites')::boolean where id = p_seance;
    v_d := jsonb_build_object('invites', (v_d ->> 'invites')::boolean);
  elsif p_type = 'calque' then
    if jsonb_typeof(v_d -> 'calque_id') = 'null' or not (v_d ? 'calque_id') then
      v_c := null;
    else
      select k.id into v_c from public.briefing_calques k
       where k.id = (case when (v_d ->> 'calque_id') ~ '^[0-9]{1,18}$' then (v_d ->> 'calque_id')::bigint end) and k.carte_id = v_s.carte_id;
      if not found then raise exception 'Phase introuvable pour cette carte.'; end if;
    end if;
    update public.briefing_seances set calque_id = v_c where id = p_seance;
    v_d := jsonb_build_object('calque_id', v_c);
  else
    raise exception 'Envoi refusé : type inconnu.';
  end if;
  insert into public.briefing_flux (seance_id, membre_id, type, donnees) values (p_seance, v_moi, p_type, v_d) returning id into v_id;
  return v_id;
end $$;

-- ---------- Droits sur les fonctions ----------
revoke all on function public.briefing_calque_propre(jsonb) from public, anon, authenticated;
revoke all on function public.briefing_calques(bigint), public.briefing_calque_enregistrer(bigint, bigint, text, integer, jsonb),
  public.briefing_calque_supprimer(bigint) from public, anon;
grant execute on function public.briefing_calques(bigint), public.briefing_calque_enregistrer(bigint, bigint, text, integer, jsonb),
  public.briefing_calque_supprimer(bigint) to authenticated;

commit;
