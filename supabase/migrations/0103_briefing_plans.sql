-- =====================================================================
-- DFMM · Salle de briefing · plans préparés à l'avance · migration 0103
-- Refonte du briefing, session 4 (docs/REFONTE-BRIEFING.md, travail 7, parties F1 et F2).
--   - un plan privé = un nom, une carte, des dessins par phase ; l'hôte seul le lit, l'écrit, le montre et le supprime ;
--   - montrer une phase en séance recopie ses dessins dans le direct : seuls les dessins de l'hôte sont remplacés, ceux des
--     invités restent ; la copie vit ensuite sans le plan ;
--   - garder des dessins du direct dans un plan : la base recopie elle-même les dessins de l'hôte encore visibles, jamais
--     ceux d'un invité, même remis par l'hôte ;
--   - une phase ou une carte utilisée par un plan ne peut pas être supprimée ;
--   - place limitée par deux réglages (20 plans, 256 Ko chacun).
-- Contenu : 2 réglages, 2 tables, des fonctions ; un type de ligne « plan » dans le direct (nombre de dessins seulement).
-- Aucune donnée existante n'est modifiée ni supprimée.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre, minimum) values
  ('briefing_plans_max', '20', 'entier', 'Plans de briefing gardés au plus', 'Salle de briefing', 6, 1),
  ('briefing_plan_max_ko', '256', 'entier', 'Place d''un plan de briefing, en Ko (toutes ses phases)', 'Salle de briefing', 7, 10);

create table public.briefing_plans (
  id         bigint generated always as identity primary key,
  nom        text not null check (nom = trim(nom) and char_length(nom) between 1 and 80),
  carte_id   bigint not null references public.briefing_cartes (id),
  version    integer not null default 1,
  cree_le    timestamptz not null default clock_timestamp(),
  modifie_le timestamptz not null default clock_timestamp()
);
create unique index briefing_plans_nom on public.briefing_plans (lower(nom));
create index briefing_plans_carte on public.briefing_plans (carte_id);

-- Une ligne par phase dessinée ; phase nulle = « Sans phase ». Une phase sans dessin n'a pas de ligne.
create table public.briefing_plan_phases (
  id        bigint generated always as identity primary key,
  plan_id   bigint not null references public.briefing_plans (id) on delete cascade,
  calque_id bigint references public.briefing_calques (id),
  donnees   jsonb not null check (jsonb_typeof(donnees) = 'array' and jsonb_array_length(donnees) > 0),
  unique nulls not distinct (plan_id, calque_id)
);
create index briefing_plan_phases_calque on public.briefing_plan_phases (calque_id);

alter table public.briefing_plans enable row level security;
alter table public.briefing_plan_phases enable row level security;
revoke all on public.briefing_plans, public.briefing_plan_phases from public, anon, authenticated;
grant select on public.briefing_plans, public.briefing_plan_phases to authenticated;
grant all on public.briefing_plans, public.briefing_plan_phases to service_role;
-- Lecture directe : l'administration seule (sauvegarde). Ces tables ne sont pas dans le direct.
create policy "admin lit" on public.briefing_plans for select to authenticated using ((select public.est_admin()));
create policy "admin lit" on public.briefing_plan_phases for select to authenticated using ((select public.est_admin()));

-- Ligne « plan » : une phase vient d'être montrée. donnees = { total : dessins visibles dans la phase }, rien du plan lui-même.
alter table public.briefing_flux drop constraint briefing_flux_type_check;
alter table public.briefing_flux add constraint briefing_flux_type_check
  check (type in ('trait', 'efface', 'vide', 'vue', 'carte', 'dessin', 'calque', 'plan'));

-- ---------- Dessins d'une phase : forme vérifiée, seuls les champs connus sont gardés ----------
create function public.briefing_traits_propres(p jsonb) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare e jsonb; v_l jsonb[] := '{}';
begin
  if jsonb_typeof(p) is distinct from 'array' then raise exception 'Plan refusé, dessins mal formés.'; end if;
  for e in select value from jsonb_array_elements(p) loop
    if jsonb_typeof(e) <> 'object' or length(e::text) > 40000
       or coalesce(e ->> 'o', '') not in ('stylo', 'route', 'cercle', 'icone', 'texte')
       or coalesce(e ->> 'c', '') !~ '^#[0-9A-Fa-f]{6}$'
       or char_length(coalesce(e ->> 't', '')) > 60
       or coalesce(e ->> 'i', 'a') !~ '^[a-z_]{1,24}$'
       or coalesce(e ->> 'forme', 'rectangle') <> 'rectangle'
       or (e ? 'e' and jsonb_typeof(e -> 'e') <> 'number') or (e ? 'r' and jsonb_typeof(e -> 'r') <> 'number')
       or jsonb_typeof(e -> 'p') is distinct from 'array' then
      raise exception 'Plan refusé, dessin de forme inconnue.';
    end if;
    if jsonb_array_length(e -> 'p') not between 1 and 3000
       or exists (select 1 from jsonb_array_elements(e -> 'p') q where not case
            when jsonb_typeof(q) <> 'array' then false
            when jsonb_array_length(q) <> 2 or jsonb_typeof(q -> 0) <> 'number' or jsonb_typeof(q -> 1) <> 'number' then false
            else abs((q ->> 0)::numeric) <= 100 and abs((q ->> 1)::numeric) <= 100 end) then
      raise exception 'Plan refusé, points mal formés.';
    end if;
    v_l := v_l || jsonb_strip_nulls(jsonb_build_object('o', e -> 'o', 'forme', e -> 'forme', 'c', e -> 'c', 'e', e -> 'e', 'r', e -> 'r', 'i', e -> 'i', 't', e -> 't', 'p', e -> 'p'));
  end loop;
  return to_jsonb(v_l);
end $$;

-- Remplace les phases données d'un plan, laisse les autres. p_phases = [ { "calque": numéro ou null, "traits": [...] } ].
create function public.briefing_plan_ecrire(p_plan bigint, p_phases jsonb) returns void
language plpgsql set search_path = ''
as $$
declare e jsonb; v_carte bigint; v_calque bigint; v_d jsonb; v_max bigint := public.equipe_param_int('briefing_plan_max_ko', 256) * 1024::bigint;
begin
  select p.carte_id into v_carte from public.briefing_plans p where p.id = p_plan;
  if jsonb_typeof(p_phases) is distinct from 'array' or jsonb_array_length(p_phases) > 31 then raise exception 'Plan refusé, phases mal formées.'; end if;
  if octet_length(p_phases::text) > v_max * 2 + 100000 then raise exception 'Espace insuffisant pour ce plan. Réduis ses dessins.'; end if;
  for e in select value from jsonb_array_elements(p_phases) loop
    if jsonb_typeof(e) <> 'object' then raise exception 'Plan refusé, phases mal formées.'; end if;
    v_calque := public.briefing_nombre(e ->> 'calque');
    if (e ->> 'calque') is not null and not exists (select 1 from public.briefing_calques k where k.id = v_calque and k.carte_id = v_carte) then
      raise exception 'Phase introuvable pour cette carte.';
    end if;
    v_d := public.briefing_traits_propres(e -> 'traits');
    delete from public.briefing_plan_phases f where f.plan_id = p_plan and f.calque_id is not distinct from v_calque;
    if jsonb_array_length(v_d) > 0 then
      insert into public.briefing_plan_phases (plan_id, calque_id, donnees) values (p_plan, v_calque, v_d);
    end if;
  end loop;
  if (select coalesce(sum(octet_length(f.donnees::text)), 0) from public.briefing_plan_phases f where f.plan_id = p_plan) > v_max then
    raise exception 'Espace insuffisant pour ce plan. Réduis ses dessins.';
  end if;
end $$;

-- Nouvelle ligne, vide : nom libre et place vérifiés, un seul appel à la fois.
create function public.briefing_plan_nouveau(p_nom text, p_carte bigint) returns bigint
language plpgsql set search_path = ''
as $$
declare v_id bigint; v_nom text := trim(coalesce(p_nom, ''));
begin
  perform pg_advisory_xact_lock(hashtext('dfmm-briefing-plans'));
  if char_length(v_nom) not between 1 and 80 then raise exception 'Donne un nom au plan (80 caractères au plus).'; end if;
  if not exists (select 1 from public.briefing_cartes c where c.id = p_carte) then raise exception 'Choisis une carte.'; end if;
  if exists (select 1 from public.briefing_plans p where lower(p.nom) = lower(v_nom)) then raise exception 'Un plan porte déjà ce nom.'; end if;
  if (select count(*) from public.briefing_plans) >= public.equipe_param_int('briefing_plans_max', 20) then
    raise exception 'Espace insuffisant, nombre maximal de plans atteint. Supprime un plan.';
  end if;
  insert into public.briefing_plans (nom, carte_id) values (v_nom, p_carte) returning id into v_id;
  return v_id;
end $$;

-- ---------- Lire, préparer, supprimer ----------
create function public.briefing_plans() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  return jsonb_build_object('max', public.equipe_param_int('briefing_plans_max', 20), 'max_ko', public.equipe_param_int('briefing_plan_max_ko', 256),
    'plans', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nom', p.nom, 'version', p.version, 'modifie_le', p.modifie_le, 'carte_id', p.carte_id, 'carte', c.nom,
        'octets', (select coalesce(sum(octet_length(f.donnees::text)), 0) from public.briefing_plan_phases f where f.plan_id = p.id),
        'phases', coalesce((select jsonb_agg(jsonb_build_object('calque', f.calque_id, 'nom', k.nom, 'n', jsonb_array_length(f.donnees)) order by k.ordre nulls first, k.nom)
                     from public.briefing_plan_phases f left join public.briefing_calques k on k.id = f.calque_id where f.plan_id = p.id), '[]'))
        order by p.modifie_le desc, p.id desc) from public.briefing_plans p join public.briefing_cartes c on c.id = p.carte_id), '[]'));
end $$;

create function public.briefing_plan(p_plan bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_p public.briefing_plans%rowtype;
begin
  perform public.briefing_verifier_admin();
  select * into v_p from public.briefing_plans where id = p_plan;
  if not found then raise exception 'Plan introuvable.'; end if;
  return jsonb_build_object('id', v_p.id, 'nom', v_p.nom, 'version', v_p.version, 'max_ko', public.equipe_param_int('briefing_plan_max_ko', 256),
    'carte', (select jsonb_build_object('id', c.id, 'nom', c.nom, 'fichier', c.fichier, 'largeur', c.largeur, 'hauteur', c.hauteur,
                'icones', (select i.donnees from public.briefing_icones i where i.carte_id = c.id)) from public.briefing_cartes c where c.id = v_p.carte_id),
    'calques', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nom', k.nom, 'donnees', k.donnees) order by k.ordre, k.nom)
                  from public.briefing_calques k where k.carte_id = v_p.carte_id), '[]'),
    'phases', coalesce((select jsonb_agg(jsonb_build_object('calque', f.calque_id, 'traits', f.donnees) order by f.id)
                  from public.briefing_plan_phases f where f.plan_id = p_plan), '[]'));
end $$;

create function public.briefing_plan_creer(p_nom text, p_carte bigint, p_phases jsonb default '[]') returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_id bigint;
begin
  perform public.briefing_verifier_admin();
  v_id := public.briefing_plan_nouveau(p_nom, p_carte);
  perform public.briefing_plan_ecrire(v_id, p_phases);
  return v_id;
end $$;

-- p_version = version lue à l'ouverture : un autre appareil ne peut pas être écrasé sans le savoir. Renvoie la nouvelle version.
create function public.briefing_plan_enregistrer(p_plan bigint, p_version integer, p_nom text, p_phases jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_version integer; v_nom text := trim(coalesce(p_nom, ''));
begin
  perform public.briefing_verifier_admin();
  perform pg_advisory_xact_lock(hashtext('dfmm-briefing-plans'));
  select p.version into v_version from public.briefing_plans p where p.id = p_plan for update;
  if not found then raise exception 'Plan introuvable, il a peut-être été supprimé.'; end if;
  if p_version is distinct from v_version then raise exception 'Ce plan a changé sur un autre appareil.'; end if;
  if char_length(v_nom) not between 1 and 80 then raise exception 'Donne un nom au plan (80 caractères au plus).'; end if;
  if exists (select 1 from public.briefing_plans p where lower(p.nom) = lower(v_nom) and p.id <> p_plan) then raise exception 'Un plan porte déjà ce nom.'; end if;
  perform public.briefing_plan_ecrire(p_plan, p_phases);
  update public.briefing_plans set nom = v_nom, version = version + 1, modifie_le = clock_timestamp() where id = p_plan returning version into v_version;
  return v_version;
end $$;

create function public.briefing_plan_dupliquer(p_plan bigint, p_nom text) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_id bigint; v_carte bigint;
begin
  perform public.briefing_verifier_admin();
  select p.carte_id into v_carte from public.briefing_plans p where p.id = p_plan;
  if not found then raise exception 'Plan introuvable.'; end if;
  v_id := public.briefing_plan_nouveau(p_nom, v_carte);
  insert into public.briefing_plan_phases (plan_id, calque_id, donnees) select v_id, f.calque_id, f.donnees from public.briefing_plan_phases f where f.plan_id = p_plan order by f.id;
  return v_id;
end $$;

create function public.briefing_plan_supprimer(p_plan bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  delete from public.briefing_plans where id = p_plan;
  if not found then raise exception 'Plan introuvable.'; end if;
end $$;

-- ---------- Du direct vers un plan ----------
-- Dessins visibles d'une séance, par carte et par phase : n = ceux de l'hôte, autres = ceux des invités.
-- Toutes les phases de la carte affichée et des cartes où l'hôte a dessiné.
create function public.briefing_dessins(p_seance bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_s public.briefing_seances%rowtype;
begin
  perform public.briefing_verifier_admin();
  select * into v_s from public.briefing_seances where id = p_seance;
  if not found then raise exception 'Séance introuvable.'; end if;
  return coalesce((
    with cartes as (select v_s.carte_id id where v_s.carte_id is not null
                    union select f.carte_id from public.briefing_flux f where f.seance_id = p_seance and f.type = 'trait' and f.carte_id is not null),
         vus as (select f.carte_id, f.calque_id, count(*) filter (where f.hote) n, count(*) filter (where not f.hote) autres
                   from cartes x, lateral public.briefing_traits(p_seance, x.id, null, true) f group by 1, 2),
         phases as (select x.id carte_id, null::bigint calque_id, null::text nom, 0 ordre from cartes x
                    union all select k.carte_id, k.id, k.nom, k.ordre from public.briefing_calques k join cartes x on x.id = k.carte_id)
    select jsonb_agg(jsonb_build_object('carte_id', c.id, 'carte', c.nom, 'affichee', c.id is not distinct from v_s.carte_id,
             'phases', (select jsonb_agg(jsonb_build_object('calque', p.calque_id, 'nom', p.nom, 'n', coalesce(v.n, 0), 'autres', coalesce(v.autres, 0)) order by p.ordre, p.nom nulls first)
                          from phases p left join vus v on v.carte_id = p.carte_id and v.calque_id is not distinct from p.calque_id where p.carte_id = c.id))
             order by c.id is not distinct from v_s.carte_id desc, c.nom)
      from cartes x join public.briefing_cartes c on c.id = x.id
     where c.id is not distinct from v_s.carte_id or exists (select 1 from vus v where v.carte_id = c.id and v.n > 0)), '[]');
end $$;

-- p_plan nul : nouveau plan nommé p_nom. Sinon, seules les phases p_phases du plan sont remplacées ; p_vider : accord donné
-- pour vider une phase du plan quand l'hôte n'y a aucun dessin en séance. Renvoie le numéro du plan.
create function public.briefing_plan_garder(p_seance bigint, p_carte bigint, p_phases bigint[], p_plan bigint default null, p_version integer default null,
  p_nom text default null, p_vider boolean default false) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_id bigint := p_plan; v_p public.briefing_plans%rowtype; v_phases jsonb;
begin
  perform public.briefing_verifier_admin();
  -- Même verrou que les envois : aucun dessin ne change pendant la copie.
  perform 1 from public.briefing_seances s where s.id = p_seance and s.statut = 'ouverte' for update;
  if not found then raise exception 'Séance fermée, ses dessins sont déjà effacés.'; end if;
  if coalesce(cardinality(p_phases), 0) = 0 then raise exception 'Choisis au moins une phase.'; end if;
  select jsonb_agg(jsonb_build_object('calque', x.c, 'traits', coalesce((select jsonb_agg(f.donnees order by f.id)
           from public.briefing_traits(p_seance, p_carte, x.c) f where f.hote), '[]'::jsonb))) into v_phases
    from (select distinct unnest(p_phases) c) x;
  if p_plan is null then
    if not exists (select 1 from jsonb_array_elements(v_phases) e where jsonb_array_length(e -> 'traits') > 0) then raise exception 'Aucun de tes dessins dans ces phases.'; end if;
    v_id := public.briefing_plan_nouveau(p_nom, p_carte);
  else
    select * into v_p from public.briefing_plans where id = p_plan for update;
    if not found then raise exception 'Plan introuvable, il a peut-être été supprimé.'; end if;
    if v_p.carte_id is distinct from p_carte then raise exception 'Ce plan est fait pour une autre carte.'; end if;
    if p_version is distinct from v_p.version then raise exception 'Ce plan a changé sur un autre appareil.'; end if;
    if not p_vider and exists (select 1 from jsonb_array_elements(v_phases) e join public.briefing_plan_phases f
         on f.plan_id = p_plan and f.calque_id is not distinct from public.briefing_nombre(e ->> 'calque') where jsonb_array_length(e -> 'traits') = 0) then
      raise exception 'Confirme d''abord les phases du plan qui seront vidées.';
    end if;
  end if;
  perform public.briefing_plan_ecrire(v_id, v_phases);
  if p_plan is not null then update public.briefing_plans set version = version + 1, modifie_le = clock_timestamp() where id = p_plan; end if;
  return v_id;
end $$;

-- ---------- D'un plan vers le direct ----------
-- Montre une phase : la séance passe à cette phase, les dessins de l'hôte y sont remplacés par ceux du plan, d'un seul coup.
-- p_remplacer = nombre de dessins de l'hôte que l'on a accepté de remplacer. Phase déjà identique : rien n'est renvoyé.
create function public.briefing_plan_montrer(p_seance bigint, p_plan bigint, p_calque bigint, p_remplacer integer default 0) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_s public.briefing_seances%rowtype; v_p public.briefing_plans%rowtype; v_d jsonb; v_moi bigint; v_n integer; v_avant jsonb;
  v_ids bigint[]; v_poids bigint; v_total integer;
begin
  perform public.briefing_verifier_admin();
  perform 1 from public.briefing_seances where id = p_seance for update;
  select * into v_s from public.briefing_seances where id = p_seance;
  if v_s.statut is distinct from 'ouverte' then raise exception 'Séance fermée.'; end if;
  select * into v_p from public.briefing_plans where id = p_plan;
  if not found then raise exception 'Plan introuvable, il a peut-être été supprimé.'; end if;
  if v_p.carte_id is distinct from v_s.carte_id then raise exception 'Affiche d''abord la carte de ce plan.'; end if;
  select f.donnees into v_d from public.briefing_plan_phases f where f.plan_id = p_plan and f.calque_id is not distinct from p_calque;
  if not found then raise exception 'Cette phase du plan est vide.'; end if;
  select coalesce(array_agg(f.id order by f.id), '{}'), coalesce(jsonb_agg(f.donnees order by f.id), '[]') into v_ids, v_avant
    from public.briefing_traits(p_seance, v_s.carte_id, p_calque) f where f.hote;
  v_n := cardinality(v_ids);
  if v_avant <> v_d and v_n > 0 and v_n is distinct from p_remplacer then raise exception 'Tes dessins de cette phase ont changé, confirme de nouveau.'; end if;
  if v_s.calque_id is distinct from p_calque then perform public.briefing_envoyer(p_seance, 'calque', jsonb_build_object('calque_id', p_calque)); end if;
  if v_avant = v_d then return jsonb_build_object('montres', 0, 'deja', true); end if;
  select m.id into v_moi from public.membres m where m.user_id = (select auth.uid());
  select coalesce(sum(octet_length(e::text)), 0) into v_poids from jsonb_array_elements(v_d) e;
  select v_poids + coalesce(sum(octet_length(jsonb_build_object('id', i)::text)), 0) into v_poids from unnest(v_ids) i;
  if (select s.direct_octets from public.briefing_seances s where s.id = p_seance) + v_poids > public.equipe_param_int('briefing_direct_max_ko', 5120) * 1024::bigint then
    raise exception 'Plus de place pour les dessins de cette séance. L''administration peut la fermer puis la rouvrir.';
  end if;
  insert into public.briefing_flux (seance_id, membre_id, type, donnees, carte_id, calque_id, hote, acteur, cible)
    select p_seance, v_moi, 'efface', jsonb_build_object('id', i), v_s.carte_id, p_calque, true, 0, i from unnest(v_ids) with ordinality u (i, o) order by o;
  insert into public.briefing_flux (seance_id, membre_id, type, donnees, carte_id, calque_id, hote, acteur)
    select p_seance, v_moi, 'trait', e, v_s.carte_id, p_calque, true, 0 from jsonb_array_elements(v_d) with ordinality u (e, o) order by o;
  select count(*) into v_total from public.briefing_traits(p_seance, v_s.carte_id, p_calque);
  insert into public.briefing_flux (seance_id, membre_id, type, donnees, carte_id, calque_id, hote, acteur)
    values (p_seance, v_moi, 'plan', jsonb_build_object('total', v_total), v_s.carte_id, p_calque, true, 0);
  update public.briefing_seances set direct_octets = direct_octets + v_poids + octet_length(jsonb_build_object('total', v_total)::text) where id = p_seance;
  return jsonb_build_object('montres', jsonb_array_length(v_d), 'remplaces', v_n, 'deja', false);
end $$;

-- ---------- Phases et cartes utilisées par un plan : protégées (le reste ne change pas, 0102) ----------
create or replace function public.briefing_calque_supprimer(p_id bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_k public.briefing_calques%rowtype; v_plan text;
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
  select p.nom into v_plan from public.briefing_plan_phases f join public.briefing_plans p on p.id = f.plan_id where f.calque_id = p_id order by p.id limit 1;
  if found then raise exception 'Phase dessinée dans le plan « % », efface-la d''abord dans ce plan.', v_plan; end if;
  delete from public.briefing_calques where id = p_id;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', v_k.nom, 'Phase supprimée');
end $$;

create or replace function public.briefing_carte_supprimer(p_carte bigint) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_c public.briefing_cartes%rowtype; v_plan text;
begin
  perform public.briefing_verifier_admin();
  perform 1 from public.briefing_seances s where s.statut = 'ouverte' order by s.id for update;
  select * into v_c from public.briefing_cartes where id = p_carte;
  if not found then raise exception 'Carte introuvable.'; end if;
  if exists (select 1 from public.briefing_seances s where s.statut = 'ouverte'
               and (s.carte_id = p_carte or exists (select 1 from public.briefing_traits(s.id, p_carte, null, true)))) then
    raise exception 'Carte affichée ou dessinée dans une séance ouverte, ferme la séance d''abord.';
  end if;
  select p.nom into v_plan from public.briefing_plans p where p.carte_id = p_carte order by p.id limit 1;
  if found then raise exception 'Carte utilisée par le plan « % », supprime ce plan d''abord.', v_plan; end if;
  delete from public.briefing_cartes where id = p_carte;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', v_c.nom, 'Carte supprimée');
  return v_c.fichier;
end $$;

revoke all on function public.briefing_traits_propres(jsonb), public.briefing_plan_ecrire(bigint, jsonb), public.briefing_plan_nouveau(text, bigint)
  from public, anon, authenticated;
revoke all on function public.briefing_plans(), public.briefing_plan(bigint), public.briefing_plan_creer(text, bigint, jsonb),
  public.briefing_plan_enregistrer(bigint, integer, text, jsonb), public.briefing_plan_dupliquer(bigint, text), public.briefing_plan_supprimer(bigint),
  public.briefing_dessins(bigint), public.briefing_plan_garder(bigint, bigint, bigint[], bigint, integer, text, boolean),
  public.briefing_plan_montrer(bigint, bigint, bigint, integer) from public, anon;
grant execute on function public.briefing_plans(), public.briefing_plan(bigint), public.briefing_plan_creer(text, bigint, jsonb),
  public.briefing_plan_enregistrer(bigint, integer, text, jsonb), public.briefing_plan_dupliquer(bigint, text), public.briefing_plan_supprimer(bigint),
  public.briefing_dessins(bigint), public.briefing_plan_garder(bigint, bigint, bigint[], bigint, integer, text, boolean),
  public.briefing_plan_montrer(bigint, bigint, bigint, integer) to authenticated;

commit;
