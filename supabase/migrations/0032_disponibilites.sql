-- =====================================================================
-- LEAGUE UV — DFMM · Sondage permanent des disponibilités · migration 0032
-- Demande de Katana du 03/12/2026 : savoir quels jours et à quelles heures les membres peuvent jouer
-- les matchs de la LEAGUE UV. Le sondage n'a aucune date de clôture : il reste ouvert en permanence.
-- Une seule réponse par membre, modifiable à tout moment (la nouvelle remplace l'ancienne).
-- Contenu :
--   1. table disponibilites : une ligne par membre (clé = membre_id), lisible par le membre (sa ligne)
--      et par l'administrateur (toutes) ; aucune écriture directe ;
--   2. enregistrer_disponibilites : enregistre (insert ou remplace) la réponse du membre connecté,
--      seulement s'il est actif et non suspendu (même contrôle que les autres démarches : mon_membre_actif) ;
--   3. mes_disponibilites : état de la carte « Mes disponibilités » et du bandeau de l'Accueil ;
--   4. effacement des données d'un membre (migration 0005/0027) : sa réponse est supprimée aussi.
-- Créneaux (heure de Madagascar) : 12h–14h, 14h–16h, 17h–19h, 19h–21h, 21h–23h ; jours : lun à dim.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- Ne supprime ni ne modifie aucune donnée existante : ajoute 1 table, 3 fonctions et 1 déclencheur.
-- =====================================================================
begin;

create table public.disponibilites (
  membre_id   bigint primary key references public.membres (id) on delete cascade,
  -- Cases cochées : [{"jour":"lun","creneau":"12-14","niveau":"possible"}, …] (vérifiées par enregistrer_disponibilites).
  cases       jsonb not null check (jsonb_typeof(cases) = 'array' and jsonb_array_length(cases) between 1 and 35),
  obstacles   text[] not null default '{}'
              check (obstacles <@ array['horaires', 'connexion', 'annonce_tardive', 'matchs_longs', 'niveau', 'rien', 'autre']),
  preavis     text check (preavis in ('jour_meme', 'veille', '2_3_jours')),
  commentaire text check (commentaire is null or length(commentaire) between 1 and 200),
  cree_le     timestamptz not null default now(),
  maj_le      timestamptz not null default now()
);
alter table public.disponibilites enable row level security;
revoke all on public.disponibilites from anon, authenticated;
grant select on public.disponibilites to authenticated;
create policy "membre lit la sienne" on public.disponibilites for select to authenticated
  using (membre_id in (select public.mes_membres()));
create policy "admin lit tout" on public.disponibilites for select to authenticated
  using ((select public.est_admin()));
grant select, insert, update, delete on public.disponibilites to service_role;

-- Enregistre la réponse du membre connecté. Une seule ligne par membre : la nouvelle réponse remplace l'ancienne.
-- Refusé (même message que les autres démarches) : pas de fiche, membre non actif, membre suspendu.
create function public.enregistrer_disponibilites(p_cases jsonb, p_obstacles text[] default '{}',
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
       or coalesce(c ->> 'creneau', '') not in ('12-14', '14-16', '17-19', '19-21', '21-23')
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

-- État pour la carte « Mes disponibilités » (Mon compte) et le bandeau de l'Accueil :
-- non_membre (aucune fiche), non_actif (en attente, refusé, retiré, exclu), suspendu (avec le message des démarches),
-- vide (rien rempli) ou rempli (avec la réponse).
create function public.mes_disponibilites() returns jsonb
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
    'preavis', d.preavis, 'commentaire', d.commentaire, 'maj_le', d.maj_le));
end $$;

revoke all on function public.enregistrer_disponibilites(jsonb, text[], text, text), public.mes_disponibilites() from public, anon;
grant execute on function public.enregistrer_disponibilites(jsonb, text[], text, text), public.mes_disponibilites() to authenticated;

-- Effacement des données d'un membre (donnees_effacees passe à vrai) : sa réponse au sondage est supprimée.
create function public.disponibilites_effacement() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.disponibilites where membre_id = new.id;
  return new;
end $$;
revoke all on function public.disponibilites_effacement() from public, anon, authenticated;
create trigger disponibilites_effacement after update of donnees_effacees on public.membres
  for each row when (new.donnees_effacees is true and old.donnees_effacees is distinct from true)
  execute function public.disponibilites_effacement();

commit;
