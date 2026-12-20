-- =====================================================================
-- LEAGUE UV — DFMM · Sondage des disponibilités : délai de prévenance à choix multiple · migration 0060
-- Demande de Katana du 20/12/2026 : la question 3 « Prévenu combien de temps avant ? » accepte plusieurs choix
-- (avant : un seul) et une réponse libre écrite par le membre (100 caractères au plus).
-- Contenu :
--   1. table disponibilites : 2 colonnes ajoutées, preavis_choix (liste des délais cochés) et preavis_autre (réponse libre) ;
--      les réponses déjà enregistrées sont reprises (leur délai unique devient une liste d'un élément) ;
--      l'ancienne colonne preavis est gardée et reçoit le délai le plus court coché (compatibilité) ;
--   2. enregistrer_disponibilites : 2 paramètres ajoutés (p_preavis_choix, p_preavis_autre), mêmes droits et contrôles ;
--      un appel de l'ancien site (p_preavis seul) reste accepté ;
--   3. mes_disponibilites : renvoie aussi preavis_choix et preavis_autre.
-- Ne supprime aucune donnée. À exécuter UNE fois dans Supabase.
-- =====================================================================
begin;

alter table public.disponibilites
  add column preavis_choix text[] not null default '{}'
    check (preavis_choix <@ array['jour_meme', 'veille', '2_3_jours']),
  add column preavis_autre text check (preavis_autre is null or length(preavis_autre) between 1 and 100);

update public.disponibilites set preavis_choix = array[preavis] where preavis is not null;

drop function public.enregistrer_disponibilites(jsonb, text[], text, text);
create function public.enregistrer_disponibilites(p_cases jsonb, p_obstacles text[] default '{}',
                                                  p_preavis text default null, p_commentaire text default null,
                                                  p_preavis_choix text[] default null, p_preavis_autre text default null)
returns timestamptz
language plpgsql security definer set search_path = ''
as $$
declare m public.membres%rowtype; c jsonb; v_cases jsonb := '[]'::jsonb; v_cles text[] := '{}'; v_cle text;
        v_obs text[]; v_pre text[]; v_ordre constant text[] := array['jour_meme', 'veille', '2_3_jours'];
        v_autre text := nullif(trim(coalesce(p_preavis_autre, '')), '');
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
  -- Délais cochés : la liste (nouveau site) ou, à défaut, le délai unique (ancien site). Sans doublon, du plus court au plus long.
  select coalesce(array_agg(o order by array_position(v_ordre, o)), '{}') into v_pre
    from (select distinct nullif(trim(x), '') o
            from unnest(coalesce(p_preavis_choix, case when nullif(trim(coalesce(p_preavis, '')), '') is null then '{}'::text[] else array[p_preavis] end)) x) s
   where o is not null;
  if not (v_pre <@ v_ordre) then raise exception 'Réponse inconnue à la question 3.'; end if;
  if length(v_autre) > 100 then raise exception 'Réponse libre de la question 3 trop longue (100 caractères au plus).'; end if;
  if length(v_com) > 200 then raise exception 'Commentaire trop long (200 caractères au plus).'; end if;
  insert into public.disponibilites (membre_id, cases, obstacles, preavis, preavis_choix, preavis_autre, commentaire)
    values (m.id, v_cases, v_obs, v_pre[1], v_pre, v_autre, v_com)
    on conflict (membre_id) do update
      set cases = excluded.cases, obstacles = excluded.obstacles, preavis = excluded.preavis,
          preavis_choix = excluded.preavis_choix, preavis_autre = excluded.preavis_autre,
          commentaire = excluded.commentaire, maj_le = clock_timestamp()
    returning maj_le into v_maj;
  return v_maj;
end $$;

create or replace function public.mes_disponibilites() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare m public.membres%rowtype; d public.disponibilites%rowtype;
begin
  select * into m from public.membres where user_id = (select auth.uid());
  if not found then return jsonb_build_object('etat', 'non_membre'); end if;
  if m.statut <> 'actif' then return jsonb_build_object('etat', 'non_actif'); end if;
  if public.est_suspendu(m.id, clock_timestamp()) then
    return jsonb_build_object('etat', 'suspendu', 'message',
      'Démarche impossible pendant une suspension. Vous pouvez contester la sanction dans « Mon compte » pendant le délai prévu.');
  end if;
  select * into d from public.disponibilites where membre_id = m.id;
  if not found then return jsonb_build_object('etat', 'vide'); end if;
  return jsonb_build_object('etat', 'rempli', 'ligne', jsonb_build_object('cases', d.cases, 'obstacles', to_jsonb(d.obstacles),
    'preavis', d.preavis, 'preavis_choix', to_jsonb(d.preavis_choix), 'preavis_autre', d.preavis_autre,
    'commentaire', d.commentaire, 'maj_le', d.maj_le));
end $$;

revoke all on function public.enregistrer_disponibilites(jsonb, text[], text, text, text[], text) from public, anon;
grant execute on function public.enregistrer_disponibilites(jsonb, text[], text, text, text[], text) to authenticated;

commit;
