-- =====================================================================
-- DFMM · Salle de briefing · corrections des icônes par Katana · migration 0101
-- Demande de Katana du 22/12/2026 : l'outil de cartes officiel n'est pas à jour (artilleries manquantes). Katana peut
-- ajouter, déplacer, tourner ou retirer une icône sur chaque carte.
--   - une ligne par carte : seulement les différences avec le fichier officiel (cartes/officiel/), jamais une copie,
--     pour qu'une mise à jour du fichier officiel continue d'arriver ;
--   - écriture par Katana seul ; lecture par les participants d'une séance, avec briefing_seance ;
--   - les séances ouvertes sur la carte sont prévenues en direct (message « calque » du flux, phase inchangée).
-- donnees = { "a": [ { "t": type, "x", "y" (0 à 1), "r": angle, "n": note, "p": [phases, 0 = occupation] } ],
--             "r": [ { "t", "x", "y", "o": vrai en occupation } ] }   (r = icônes officielles retirées)
-- Contenu : 1 table, 3 fonctions ; briefing_seance remplacée (ajout des corrections de la carte).
-- Aucune donnée existante n'est modifiée ni supprimée.
-- =====================================================================
begin;

create table public.briefing_icones (
  carte_id   bigint primary key references public.briefing_cartes (id) on delete cascade,
  donnees    jsonb not null check (jsonb_typeof(donnees) = 'object'),
  version    integer not null default 1,
  modifie_le timestamptz not null default clock_timestamp()
);
alter table public.briefing_icones enable row level security;
revoke all on public.briefing_icones from public, anon, authenticated;
grant select on public.briefing_icones to authenticated;
grant all on public.briefing_icones to service_role;
create policy "admin lit" on public.briefing_icones for select to authenticated using ((select public.est_admin()));

-- Refuse tout ce qui n'a pas la forme attendue ; renvoie une copie propre.
create function public.briefing_icones_propres(p jsonb) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare v_a jsonb := '[]'::jsonb; v_r jsonb := '[]'::jsonb; e jsonb; v_liste text; v_p jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 200000 then raise exception 'Icônes refusées, contenu trop long.'; end if;
  foreach v_liste in array array['a', 'r'] loop
    if jsonb_typeof(coalesce(p -> v_liste, '[]')) <> 'array' then raise exception 'Icônes refusées, forme inconnue.'; end if;
    if jsonb_array_length(coalesce(p -> v_liste, '[]')) > 300 then raise exception '300 icônes au plus par carte.'; end if;
    for e in select value from jsonb_array_elements(coalesce(p -> v_liste, '[]')) loop
      if jsonb_typeof(e) <> 'object' or coalesce(e ->> 't', '') !~ '^[a-z0-9_]{1,40}$'
         or jsonb_typeof(e -> 'x') is distinct from 'number' or jsonb_typeof(e -> 'y') is distinct from 'number' then
        raise exception 'Icône refusée, mal formée.';
      end if;
      if (e ->> 'x')::numeric not between 0 and 1 or (e ->> 'y')::numeric not between 0 and 1 then raise exception 'Icône hors de la carte.'; end if;
      if v_liste = 'r' then
        v_r := v_r || jsonb_build_array(jsonb_build_object('t', e ->> 't', 'x', round((e ->> 'x')::numeric, 5), 'y', round((e ->> 'y')::numeric, 5),
          'o', coalesce(e -> 'o' = 'true'::jsonb, false)));
        continue;
      end if;
      if (e ? 'r' and jsonb_typeof(e -> 'r') <> 'number') or char_length(coalesce(e ->> 'n', '')) > 80
         or jsonb_typeof(e -> 'p') is distinct from 'array' then raise exception 'Icône refusée, mal formée.'; end if;
      if coalesce((e ->> 'r')::numeric, 0) not between 0 and 360 then raise exception 'Icône refusée, angle inconnu.'; end if;
      if exists (select 1 from jsonb_array_elements(e -> 'p') q where jsonb_typeof(q) <> 'number' or q::text !~ '^([0-9]|1[0-9])$') then
        raise exception 'Icône refusée, phase inconnue.';
      end if;
      select jsonb_agg(distinct q) into v_p from jsonb_array_elements(e -> 'p') q;
      if v_p is null then raise exception 'Choisis au moins une phase pour chaque icône.'; end if;
      v_a := v_a || jsonb_build_array(jsonb_build_object('t', e ->> 't', 'x', round((e ->> 'x')::numeric, 5), 'y', round((e ->> 'y')::numeric, 5),
        'r', round(coalesce((e ->> 'r')::numeric, 0), 1), 'n', trim(coalesce(e ->> 'n', '')), 'p', v_p));
    end loop;
  end loop;
  return jsonb_build_object('a', v_a, 'r', v_r);
end $$;

create function public.briefing_icones(p_carte bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  if not exists (select 1 from public.briefing_cartes c where c.id = p_carte) then raise exception 'Carte introuvable.'; end if;
  return coalesce((select jsonb_build_object('version', i.version, 'donnees', i.donnees) from public.briefing_icones i where i.carte_id = p_carte),
                  '{"version": 0, "donnees": {"a": [], "r": []}}'::jsonb);
end $$;

-- p_version = version lue à l'ouverture : un autre appareil ne peut pas être écrasé sans le savoir. Renvoie la nouvelle version.
create function public.briefing_icones_enregistrer(p_carte bigint, p_version integer, p_donnees jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_d jsonb; v_nom text; v_version integer;
begin
  perform public.briefing_verifier_admin();
  select c.nom into v_nom from public.briefing_cartes c where c.id = p_carte for update;
  if not found then raise exception 'Carte introuvable.'; end if;
  v_d := public.briefing_icones_propres(p_donnees);
  select coalesce((select i.version from public.briefing_icones i where i.carte_id = p_carte), 0) into v_version;
  if p_version is distinct from v_version then
    raise exception 'Les icônes de cette carte ont changé sur un autre appareil. Rouvre la page avant d''enregistrer.';
  end if;
  insert into public.briefing_icones (carte_id, donnees) values (p_carte, v_d)
    on conflict (carte_id) do update set donnees = excluded.donnees, version = public.briefing_icones.version + 1, modifie_le = clock_timestamp()
    returning version into v_version;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', v_nom,
    'Icônes corrigées (' || jsonb_array_length(v_d -> 'a') || ' ajoutées, ' || jsonb_array_length(v_d -> 'r') || ' officielles retirées)');
  insert into public.briefing_flux (seance_id, type, donnees)
    select s.id, 'calque', jsonb_build_object('calque_id', s.calque_id) from public.briefing_seances s where s.carte_id = p_carte and s.statut = 'ouverte';
  return v_version;
end $$;

-- ---------- Séance : corrections des icônes avec la carte (le reste ne change pas) ----------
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
    'carte', (select jsonb_build_object('id', c.id, 'nom', c.nom, 'fichier', c.fichier, 'largeur', c.largeur, 'hauteur', c.hauteur,
                'icones', (select i.donnees from public.briefing_icones i where i.carte_id = c.id))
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

revoke all on function public.briefing_icones_propres(jsonb) from public, anon, authenticated;
revoke all on function public.briefing_icones(bigint), public.briefing_icones_enregistrer(bigint, integer, jsonb) from public, anon;
grant execute on function public.briefing_icones(bigint), public.briefing_icones_enregistrer(bigint, integer, jsonb) to authenticated;

commit;
