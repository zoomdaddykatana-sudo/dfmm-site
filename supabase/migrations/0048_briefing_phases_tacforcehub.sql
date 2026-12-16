-- =====================================================================
-- DFMM · Salle de briefing : phases et véhicules repris de TacForce Hub · migration 0048
-- ATTENTION (16/12/2026) : l'accord de TacForce Hub n'avait PAS été donné. Le site qui utilisait cette migration
-- (PR 161 et 162 : leurs images, leurs données et leurs icônes) a été retiré le 16/12/2026 ; plus aucune donnée de
-- TacForce Hub n'est dans le dépôt ni dans la base. Cette migration reste exécutée dans le vrai projet : elle ne fait
-- qu'élargir le contrôle des calques (aucune donnée), et ce fichier la garde pour que le dépôt reflète la base.
-- Le contrôle des calques (briefing_calque_propre) accepte en plus :
--   - un repère « tfh » : icône de TacForce Hub (« i », nom du fichier d'icône, copié dans cartes/tacforcehub/icons/),
--     angle facultatif « r » (degrés), texte « n » (lettre de l'objectif, 12 caractères au plus) ;
--   - « v » : véhicules disponibles de la phase (40 au plus) : camp « s » (attaque, defense), nom « n » (anglais,
--     comme dans le jeu, 40 caractères au plus), réapparition « cd » en secondes (facultative, 0 à 3 600) ;
--   - « src » : « tfh » quand les données viennent de TacForce Hub (leur nom et leur lien sont alors affichés).
-- Rien d'autre ne change : mêmes limites (80 zones, 600 points par zone, 12 000 points, 300 repères).
-- Aucune donnée existante n'est modifiée ni supprimée.
-- =====================================================================
begin;

create or replace function public.briefing_calque_propre(p jsonb) returns jsonb
language plpgsql immutable set search_path = ''
as $$
declare
  v_z jsonb := '[]'::jsonb; v_m jsonb := '[]'::jsonb; v_v jsonb := '[]'::jsonb; e jsonb; q jsonb; v_p jsonb; v_r jsonb;
  v_t text; v_n text; v_c text; v_i text; v_x numeric; v_y numeric; v_np integer := 0; v_res jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 400000 then raise exception 'Calque refusé : contenu trop long.'; end if;
  if jsonb_typeof(coalesce(p -> 'z', '[]')) <> 'array' or jsonb_typeof(coalesce(p -> 'm', '[]')) <> 'array'
     or jsonb_typeof(coalesce(p -> 'v', '[]')) <> 'array' then raise exception 'Calque refusé : forme inconnue.'; end if;
  if jsonb_array_length(coalesce(p -> 'z', '[]')) > 80 then raise exception 'Calque refusé : 80 zones au plus.'; end if;
  if jsonb_array_length(coalesce(p -> 'm', '[]')) > 300 then raise exception 'Calque refusé : 300 repères au plus.'; end if;
  if jsonb_array_length(coalesce(p -> 'v', '[]')) > 40 then raise exception 'Calque refusé : 40 véhicules au plus.'; end if;
  if p ? 'src' and coalesce(p ->> 'src', '') not in ('', 'tfh') then raise exception 'Calque refusé : source inconnue.'; end if;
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
    v_t := e ->> 't'; v_n := trim(coalesce(e ->> 'n', '')); v_c := coalesce(e ->> 'c', ''); v_i := coalesce(e ->> 'i', '');
    if jsonb_typeof(e) <> 'object' or v_t is null
       or v_t not in ('lettre', 'objectif', 'attaque', 'defense', 'ennemi', 'danger', 'tireur', 'vehicule', 'soin', 'apparition', 'tfh')
       or v_c !~ '^#[0-9A-Fa-f]{6}$' or char_length(v_n) > 12 or (v_t = 'lettre' and v_n = '')
       or (v_t = 'tfh' and v_i !~ '^[a-z0-9_]{1,24}$')
       or (v_t = 'tfh' and e ? 'r' and (jsonb_typeof(e -> 'r') <> 'number' or (e ->> 'r')::numeric not between -1000 and 1000))
       or jsonb_typeof(e -> 'x') <> 'number' or jsonb_typeof(e -> 'y') <> 'number' then
      raise exception 'Calque refusé : repère mal formé.';
    end if;
    v_x := (e ->> 'x')::numeric; v_y := (e ->> 'y')::numeric;
    if v_x not between -0.1 and 1.1 or v_y not between -0.1 and 1.1 then raise exception 'Calque refusé : repère hors de la carte.'; end if;
    v_r := jsonb_build_object('t', v_t, 'c', upper(v_c), 'n', v_n, 'x', round(v_x, 5), 'y', round(v_y, 5));
    if v_t = 'tfh' then
      v_r := v_r || jsonb_build_object('i', v_i);
      if e ? 'r' then v_r := v_r || jsonb_build_object('r', round((e ->> 'r')::numeric, 1)); end if;
    end if;
    v_m := v_m || jsonb_build_array(v_r);
  end loop;
  for e in select value from jsonb_array_elements(coalesce(p -> 'v', '[]')) loop
    v_t := e ->> 's'; v_n := trim(coalesce(e ->> 'n', ''));
    if jsonb_typeof(e) <> 'object' or v_t is null or v_t not in ('attaque', 'defense') or char_length(v_n) not between 1 and 40
       or (e ? 'cd' and e -> 'cd' <> 'null'::jsonb and (jsonb_typeof(e -> 'cd') <> 'number' or (e ->> 'cd')::numeric not between 0 and 3600)) then
      raise exception 'Calque refusé : véhicule mal formé.';
    end if;
    v_r := jsonb_build_object('s', v_t, 'n', v_n);
    if e ? 'cd' and e -> 'cd' <> 'null'::jsonb then v_r := v_r || jsonb_build_object('cd', round((e ->> 'cd')::numeric)); end if;
    v_v := v_v || jsonb_build_array(v_r);
  end loop;
  v_res := jsonb_build_object('z', v_z, 'm', v_m);
  if jsonb_array_length(v_v) > 0 then v_res := v_res || jsonb_build_object('v', v_v); end if;
  if coalesce(p ->> 'src', '') = 'tfh' then v_res := v_res || jsonb_build_object('src', 'tfh'); end if;
  return v_res;
end $$;

revoke all on function public.briefing_calque_propre(jsonb) from public, anon, authenticated;

commit;
