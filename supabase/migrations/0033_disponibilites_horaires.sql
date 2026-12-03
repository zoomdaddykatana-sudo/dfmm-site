-- =====================================================================
-- LEAGUE UV — DFMM · Nouveaux horaires du sondage des disponibilités · migration 0033
-- Demande de Katana du 03/12/2026 : créneaux de la grille (heure de Madagascar) changés en
--   12h–14h, 14h–16h, 16h–18h, 18h–20h, 20h–22h
-- (avant, migration 0032 : 12h–14h, 14h–16h, 17h–19h, 19h–21h, 21h–23h).
-- Contenu : la fonction enregistrer_disponibilites est remplacée ; seule la liste des créneaux acceptés change
-- (mêmes paramètres, mêmes droits, mêmes messages).
-- Réponses déjà enregistrées : rien n'est supprimé ni modifié. Une case aux anciens horaires (17-19, 19-21, 21-23)
-- reste dans la base mais n'est plus affichée ni comptée par le site ; le membre voit un message pour refaire sa grille,
-- et sa nouvelle réponse remplace l'ancienne quand il enregistre.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- =====================================================================
begin;

create or replace function public.enregistrer_disponibilites(p_cases jsonb, p_obstacles text[] default '{}',
                                                  p_preavis text default null, p_commentaire text default null)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare m public.membres%rowtype; c jsonb; v_cases jsonb := '[]'::jsonb; v_cles text[] := '{}'; v_cle text;
        v_obs text[]; v_pre text := nullif(trim(coalesce(p_preavis, '')), '');
        v_com text := nullif(trim(coalesce(p_commentaire, '')), ''); v_maj timestamptz;
begin
  m := public.mon_membre_actif();
  if p_cases is null or jsonb_typeof(p_cases) <> 'array' or jsonb_array_length(p_cases) = 0 then
    raise exception 'Coche au moins une case dans la grille.';
  end if;
  for c in select * from jsonb_array_elements(p_cases) loop
    if jsonb_typeof(c) <> 'object'
       or coalesce(c ->> 'jour', '') not in ('lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim')
       or coalesce(c ->> 'creneau', '') not in ('12-14', '14-16', '16-18', '18-20', '20-22')
       or coalesce(c ->> 'niveau', '') not in ('possible', 'ideal') then
      raise exception 'Case de la grille inconnue.';
    end if;
    v_cle := (c ->> 'jour') || ' ' || (c ->> 'creneau');
    if v_cle = any (v_cles) then raise exception 'Une case de la grille est en double.'; end if;
    v_cles := v_cles || v_cle;
    v_cases := v_cases || jsonb_build_array(jsonb_build_object('jour', c ->> 'jour', 'creneau', c ->> 'creneau', 'niveau', c ->> 'niveau'));
  end loop;
  select coalesce(array_agg(distinct o order by o), '{}') into v_obs from unnest(coalesce(p_obstacles, '{}')) o;
  if not (v_obs <@ array['horaires', 'connexion', 'annonce_tardive', 'matchs_longs', 'niveau', 'rien', 'autre']) then
    raise exception 'Réponse inconnue à la question 2.';
  end if;
  if v_pre is not null and v_pre not in ('jour_meme', 'veille', '2_3_jours') then raise exception 'Réponse inconnue à la question 3.'; end if;
  if length(v_com) > 200 then raise exception 'Commentaire trop long (200 caractères au plus).'; end if;
  insert into public.disponibilites (membre_id, cases, obstacles, preavis, commentaire)
    values (m.id, v_cases, v_obs, v_pre, v_com)
    on conflict (membre_id) do update
      set cases = excluded.cases, obstacles = excluded.obstacles, preavis = excluded.preavis,
          commentaire = excluded.commentaire, maj_le = clock_timestamp()
    returning maj_le into v_maj;
  return v_maj;
end $$;

commit;
