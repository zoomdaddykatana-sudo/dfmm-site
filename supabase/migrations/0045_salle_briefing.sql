-- =====================================================================
-- DFMM · Salle de briefing · migration 0045
-- Demande de Katana du 14/12/2026 (« appels vocaux + photos visibles par tous en temps réel, pour les commandants
-- et les briefings ») ; décisions du même jour :
--   - Katana est le seul hôte ; il invite des membres inscrits (actifs), chacun « parle » ou « écoute » (spectateur) ;
--     jusqu'à 10 personnes qui parlent et une dizaine de spectateurs ;
--   - la « photo » est une carte topographique zoomable avec graffitis (référence de fonctionnement : l'outil
--     « Warfare — Interactive Map » de TacForce Hub, sans rien reprendre de leur code, de leurs images ni de leurs
--     données) ; les images des cartes sont des captures faites par Katana dans le jeu ;
--   - l'hôte et les invités « parlent » dessinent (stylo, itinéraire, cercle, icônes, texte), les spectateurs
--     regardent ; un interrupteur de l'hôte retire le droit de dessiner aux invités ;
--   - les dessins disparaissent à la fermeture de la séance (l'hôte peut enregistrer l'image sur son appareil).
-- La voix passe par LiveKit Cloud (fonction « briefing-voix », secrets placés par Katana) ; rien n'est enregistré.
-- Les dessins arrivent chez tous en direct par Supabase Realtime (table briefing_flux, lue selon les droits).
-- Contenu : 3 réglages, 4 tables, 1 espace de stockage public « briefing-cartes », des fonctions, 1 tâche de ménage.
-- Aucune donnée existante n'est modifiée ni supprimée.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre, minimum) values
  ('briefing_ouvert', 'true', 'booleen', 'Salle de briefing ouverte aux invités (non : seul Katana y entre)', 'Salle de briefing', 1, null),
  ('briefing_invites_max', '20', 'entier', 'Invités au plus par séance (parlent et écoutent)', 'Salle de briefing', 2, 1),
  ('briefing_max_minute', '240', 'entier', 'Envois par minute au plus pour un invité (traits, gommes)', 'Salle de briefing', 3, 10),
  ('briefing_duree_h', '12', 'entier', 'Séance fermée seule X heures après son ouverture (si Katana l''a oubliée)', 'Salle de briefing', 4, 1);

-- ---------- Tables ----------
-- Cartes : une capture du jeu par carte, envoyée par Katana dans l'espace « briefing-cartes ».
create table public.briefing_cartes (
  id       bigint generated always as identity primary key,
  nom      text not null unique check (char_length(trim(nom)) between 1 and 60),
  fichier  text not null unique check (fichier ~ '^[0-9a-z-]{1,80}\.jpg$'),
  largeur  integer not null check (largeur between 16 and 8192),
  hauteur  integer not null check (hauteur between 16 and 8192),
  cree_le  timestamptz not null default clock_timestamp()
);

create table public.briefing_seances (
  id             bigint generated always as identity primary key,
  titre          text not null check (char_length(trim(titre)) between 1 and 80),
  carte_id       bigint references public.briefing_cartes (id) on delete set null,
  statut         text not null default 'ouverte' check (statut in ('ouverte', 'fermee')),
  dessin_invites boolean not null default true,
  cree_le        timestamptz not null default clock_timestamp(),
  ouvert_le      timestamptz not null default clock_timestamp(),
  ferme_le       timestamptz
);
create index briefing_seances_carte on public.briefing_seances (carte_id);

create table public.briefing_invites (
  seance_id bigint not null references public.briefing_seances (id) on delete cascade,
  membre_id bigint not null references public.membres (id) on delete cascade,
  role      text not null check (role in ('parle', 'ecoute')),
  invite_le timestamptz not null default clock_timestamp(),
  primary key (seance_id, membre_id)
);
create index briefing_invites_membre on public.briefing_invites (membre_id);

-- Flux de la séance : tout ce qui change la carte partagée (trait, gomme, effacement, vue de l'hôte, carte, droit
-- de dessiner). Une ligne ajoutée = un message en direct chez chaque participant (Realtime, selon la règle de lecture).
create table public.briefing_flux (
  id        bigint generated always as identity primary key,
  seance_id bigint not null references public.briefing_seances (id) on delete cascade,
  membre_id bigint references public.membres (id) on delete set null,
  type      text not null check (type in ('trait', 'efface', 'vide', 'vue', 'carte', 'dessin')),
  donnees   jsonb not null default '{}'::jsonb check (jsonb_typeof(donnees) = 'object'),
  cree_le   timestamptz not null default clock_timestamp()
);
create index briefing_flux_seance on public.briefing_flux (seance_id, id);
create index briefing_flux_membre on public.briefing_flux (membre_id, cree_le);

alter table public.briefing_cartes enable row level security;
alter table public.briefing_seances enable row level security;
alter table public.briefing_invites enable row level security;
alter table public.briefing_flux enable row level security;
revoke all on public.briefing_cartes, public.briefing_seances, public.briefing_invites, public.briefing_flux from anon, authenticated;
grant select on public.briefing_cartes, public.briefing_seances, public.briefing_invites, public.briefing_flux to authenticated;
grant all on public.briefing_cartes, public.briefing_seances, public.briefing_invites, public.briefing_flux to service_role;
-- Lecture directe : Katana (sauvegarde) ; le flux aussi pour les participants de la séance (direct Realtime).
create policy "admin lit" on public.briefing_cartes for select to authenticated using ((select public.est_admin()));
create policy "admin lit" on public.briefing_seances for select to authenticated using ((select public.est_admin()));
create policy "admin lit" on public.briefing_invites for select to authenticated using ((select public.est_admin()));

-- ---------- Rôle dans une séance ----------
-- 'hote' (Katana), 'parle', 'ecoute', ou null (pas d'accès : séance fermée, salle fermée, membre non actif ou suspendu).
create function public.briefing_role_de(p_user uuid, p_seance bigint) returns text
language plpgsql stable security definer set search_path = ''
as $$
declare v_statut text; v_m public.membres%rowtype; v_r text;
begin
  if p_user is null then return null; end if;
  select s.statut into v_statut from public.briefing_seances s where s.id = p_seance;
  if not found then return null; end if;
  if exists (select 1 from public.admins a where a.user_id = p_user) then return 'hote'; end if;
  if v_statut <> 'ouverte' or not coalesce((public.lire_param('briefing_ouvert'))::boolean, true) then return null; end if;
  select * into v_m from public.membres m where m.user_id = p_user;
  if not found or v_m.statut <> 'actif' or public.est_suspendu(v_m.id, clock_timestamp()) then return null; end if;
  select i.role into v_r from public.briefing_invites i where i.seance_id = p_seance and i.membre_id = v_m.id;
  return v_r;
end $$;

create function public.briefing_role(p_seance bigint) returns text
language sql stable security definer set search_path = ''
as $$ select public.briefing_role_de((select auth.uid()), p_seance) $$;

create policy "participants lisent" on public.briefing_flux for select to authenticated
  using (public.briefing_role(seance_id) is not null);

-- Direct : chaque nouvelle ligne du flux est envoyée aux participants (Realtime, règle de lecture ci-dessus).
alter publication supabase_realtime add table public.briefing_flux;

-- ---------- Espace de stockage des cartes (public : captures du jeu, rien de personnel) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('briefing-cartes', 'briefing-cartes', true, 8388608, array['image/jpeg'])
on conflict (id) do nothing;
create policy "briefing-cartes : lecture administrateur" on storage.objects for select to authenticated
  using (bucket_id = 'briefing-cartes' and (select public.est_admin()));
create policy "briefing-cartes : dépôt administrateur" on storage.objects for insert to authenticated
  with check (bucket_id = 'briefing-cartes' and (select public.est_admin()) and name ~ '^[0-9a-z-]{1,80}\.jpg$');
create policy "briefing-cartes : suppression administrateur" on storage.objects for delete to authenticated
  using (bucket_id = 'briefing-cartes' and (select public.est_admin()));

-- ---------- Lecture ----------
-- Liste : Katana voit cartes, séances (ouvertes, et fermées depuis moins de 30 jours) ; un membre, ses séances ouvertes.
create function public.briefing_liste() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_adm boolean := coalesce((select public.est_admin()), false); v_m public.membres%rowtype;
begin
  if v_adm then
    return jsonb_build_object('admin', true, 'ouvert', coalesce((public.lire_param('briefing_ouvert'))::boolean, true),
      'cartes', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom, 'fichier', c.fichier, 'largeur', c.largeur, 'hauteur', c.hauteur,
          'utilisee', exists (select 1 from public.briefing_seances s where s.carte_id = c.id)) order by c.nom) from public.briefing_cartes c), '[]'),
      'seances', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'titre', s.titre, 'statut', s.statut, 'ouvert_le', s.ouvert_le, 'ferme_le', s.ferme_le,
          'carte', (select c.nom from public.briefing_cartes c where c.id = s.carte_id),
          'parlent', (select count(*) from public.briefing_invites i where i.seance_id = s.id and i.role = 'parle'),
          'ecoutent', (select count(*) from public.briefing_invites i where i.seance_id = s.id and i.role = 'ecoute'))
          order by s.statut desc, s.ouvert_le desc)
        from public.briefing_seances s where s.statut = 'ouverte' or s.ferme_le > clock_timestamp() - interval '30 days'), '[]'));
  end if;
  select * into v_m from public.membres m where m.user_id = (select auth.uid());
  if not found then return jsonb_build_object('admin', false, 'seances', '[]'::jsonb); end if;
  return jsonb_build_object('admin', false,
    'seances', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'titre', s.titre, 'role', i.role, 'ouvert_le', s.ouvert_le,
        'carte', (select c.nom from public.briefing_cartes c where c.id = s.carte_id)) order by s.ouvert_le desc)
      from public.briefing_seances s join public.briefing_invites i on i.seance_id = s.id and i.membre_id = v_m.id
      where public.briefing_role(s.id) is not null), '[]'));
end $$;

-- Une séance : rôle, carte, participants, dessins en place (depuis le dernier effacement ou changement de carte), vue de l'hôte.
create function public.briefing_seance(p_seance bigint) returns jsonb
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

-- ---------- Envoi (trait, gomme, effacement, vue, carte, droit de dessiner) ----------
create function public.briefing_envoyer(p_seance bigint, p_type text, p_donnees jsonb) returns bigint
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
  if p_type in ('vide', 'vue', 'carte', 'dessin') and v_role <> 'hote' then raise exception 'Réservé à l''hôte de la séance.'; end if;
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
    update public.briefing_seances set carte_id = v_c where id = p_seance;
    v_d := jsonb_build_object('carte_id', v_c);
  elsif p_type = 'dessin' then
    if jsonb_typeof(v_d -> 'invites') <> 'boolean' then raise exception 'Réglage refusé.'; end if;
    update public.briefing_seances set dessin_invites = (v_d ->> 'invites')::boolean where id = p_seance;
    v_d := jsonb_build_object('invites', (v_d ->> 'invites')::boolean);
  else
    raise exception 'Envoi refusé : type inconnu.';
  end if;
  insert into public.briefing_flux (seance_id, membre_id, type, donnees) values (p_seance, v_moi, p_type, v_d) returning id into v_id;
  return v_id;
end $$;

-- ---------- Katana : cartes, séances, invitations ----------
create function public.briefing_verifier_admin() returns void
language plpgsql stable security definer set search_path = ''
as $$ begin if not coalesce((select public.est_admin()), false) then raise exception 'Réservé à l''administrateur.'; end if; end $$;

create function public.briefing_carte_ajouter(p_nom text, p_fichier text, p_largeur integer, p_hauteur integer) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_id bigint;
begin
  perform public.briefing_verifier_admin();
  if exists (select 1 from public.briefing_cartes c where lower(c.nom) = lower(trim(p_nom))) then raise exception 'Une carte porte déjà ce nom.'; end if;
  insert into public.briefing_cartes (nom, fichier, largeur, hauteur) values (trim(p_nom), p_fichier, p_largeur, p_hauteur) returning id into v_id;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', trim(p_nom), 'Carte ajoutée');
  return v_id;
end $$;

-- Renvoie le nom du fichier, que le site supprime ensuite du stockage.
create function public.briefing_carte_supprimer(p_carte bigint) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_c public.briefing_cartes%rowtype;
begin
  perform public.briefing_verifier_admin();
  select * into v_c from public.briefing_cartes where id = p_carte;
  if not found then raise exception 'Carte introuvable.'; end if;
  if exists (select 1 from public.briefing_seances s where s.carte_id = p_carte and s.statut = 'ouverte') then
    raise exception 'Carte affichée dans une séance ouverte : change de carte ou ferme la séance d''abord.';
  end if;
  delete from public.briefing_cartes where id = p_carte;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', v_c.nom, 'Carte supprimée');
  return v_c.fichier;
end $$;

create function public.briefing_creer(p_titre text, p_carte bigint) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_id bigint;
begin
  perform public.briefing_verifier_admin();
  if p_carte is not null and not exists (select 1 from public.briefing_cartes c where c.id = p_carte) then raise exception 'Carte introuvable.'; end if;
  insert into public.briefing_seances (titre, carte_id) values (trim(coalesce(p_titre, '')), p_carte) returning id into v_id;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', 'Séance ' || v_id, 'Séance ouverte');
  return v_id;
end $$;

-- Membres actifs qu'on peut inviter (Katana seul).
create function public.briefing_membres() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'nom', m.nom_gamer, 'matricule', m.matricule) order by lower(m.nom_gamer), m.id)
                     from public.membres m where m.statut = 'actif' and not public.est_suspendu(m.id, clock_timestamp())), '[]');
end $$;

create function public.briefing_inviter(p_seance bigint, p_membre bigint, p_role text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_nouveau boolean;
begin
  perform public.briefing_verifier_admin();
  if p_role not in ('parle', 'ecoute') then raise exception 'Rôle inconnu.'; end if;
  if not exists (select 1 from public.briefing_seances s where s.id = p_seance) then raise exception 'Séance introuvable.'; end if;
  if not exists (select 1 from public.membres m where m.id = p_membre and m.statut = 'actif') then raise exception 'Seuls les membres actifs peuvent être invités.'; end if;
  if not exists (select 1 from public.briefing_invites i where i.seance_id = p_seance and i.membre_id = p_membre)
     and (select count(*) from public.briefing_invites i where i.seance_id = p_seance) >= public.equipe_param_int('briefing_invites_max', 20) then
    raise exception 'Nombre maximal d''invités atteint pour cette séance (réglage « Invités au plus par séance »).';
  end if;
  v_nouveau := not exists (select 1 from public.briefing_invites i where i.seance_id = p_seance and i.membre_id = p_membre);
  insert into public.briefing_invites (seance_id, membre_id, role) values (p_seance, p_membre, p_role)
    on conflict (seance_id, membre_id) do update set role = excluded.role;
  -- Le membre est prévenu dans « Mon compte » (cloche), une fois, à sa première invitation à la séance.
  if v_nouveau then
    perform public.notifier(p_membre, 'Katana t''invite à la séance de briefing « ' || (select s.titre from public.briefing_seances s where s.id = p_seance)
      || ' » (' || case when p_role = 'parle' then 'tu peux parler et dessiner' else 'tu écoutes et tu regardes' end
      || ') : Discussions > Salle de briefing.');
  end if;
end $$;

create function public.briefing_retirer(p_seance bigint, p_membre bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  delete from public.briefing_invites where seance_id = p_seance and membre_id = p_membre;
end $$;

-- Fermer : les dessins de la séance sont supprimés ; rouvrir garde les invités.
create function public.briefing_fermer(p_seance bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  update public.briefing_seances set statut = 'fermee', ferme_le = clock_timestamp() where id = p_seance and statut = 'ouverte';
  if not found then raise exception 'Séance introuvable ou déjà fermée.'; end if;
  delete from public.briefing_flux where seance_id = p_seance;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', 'Séance ' || p_seance, 'Séance fermée');
end $$;

create function public.briefing_rouvrir(p_seance bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  update public.briefing_seances set statut = 'ouverte', ferme_le = null, ouvert_le = clock_timestamp() where id = p_seance and statut = 'fermee';
  if not found then raise exception 'Séance introuvable ou déjà ouverte.'; end if;
  insert into public.journal (type, objet, decision) values ('Salle de briefing', 'Séance ' || p_seance, 'Séance rouverte');
end $$;

create function public.briefing_supprimer(p_seance bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  delete from public.briefing_seances where id = p_seance and statut = 'fermee';
  if not found then raise exception 'Ferme la séance avant de la supprimer.'; end if;
end $$;

-- ---------- Voix (fonction « briefing-voix », rôle serveur seulement) ----------
-- Qui entre dans le salon vocal, avec quel droit : 'hote' et 'parle' parlent, 'ecoute' écoute seulement.
create function public.briefing_voix_acces(p_user uuid, p_seance bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_role text := public.briefing_role_de(p_user, p_seance); v_m public.membres%rowtype;
begin
  if v_role is null then return null; end if;
  select * into v_m from public.membres m where m.user_id = p_user;
  return jsonb_build_object('role', v_role, 'salle', 'dfmm-briefing-' || p_seance,
    'identite', case when v_role = 'hote' then 'hote' else 'm' || v_m.id end,
    'nom', case when v_role = 'hote' then 'Katana' else v_m.nom_gamer end);
end $$;

-- ---------- Ménage chaque nuit : séances oubliées fermées, séances fermées depuis 30 jours supprimées ----------
create function public.briefing_menage() returns void
language plpgsql security definer set search_path = ''
as $$
declare v_h int := public.equipe_param_int('briefing_duree_h', 12);
begin
  delete from public.briefing_flux f using public.briefing_seances s
   where f.seance_id = s.id and s.statut = 'ouverte' and s.ouvert_le < clock_timestamp() - make_interval(hours => v_h);
  update public.briefing_seances set statut = 'fermee', ferme_le = clock_timestamp()
   where statut = 'ouverte' and ouvert_le < clock_timestamp() - make_interval(hours => v_h);
  delete from public.briefing_seances where statut = 'fermee' and ferme_le < clock_timestamp() - interval '30 days';
end $$;

-- ---------- Stockage des images (migration 0038) : cartes de briefing comptées et orphelines ----------
create or replace function public.stockage_etat() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  return jsonb_build_object(
    'dossiers', coalesce((select jsonb_object_agg(bucket_id, jsonb_build_object('fichiers', n, 'octets', o))
                            from (select bucket_id, count(*) n, coalesce(sum((metadata ->> 'size')::bigint), 0) o
                                    from storage.objects where bucket_id in ('profils', 'captures', 'affiches', 'briefing-cartes') group by bucket_id) t), '{}'::jsonb),
    'orphelins', coalesce((select jsonb_agg(jsonb_build_object('dossier', bucket_id, 'nom', name, 'octets', coalesce((metadata ->> 'size')::bigint, 0)) order by bucket_id, name)
                             from storage.objects o
                            where created_at < clock_timestamp() - interval '1 hour'
                              and ((bucket_id = 'captures' and not exists (select 1 from public.captures c where c.chemin = o.name))
                                or (bucket_id = 'profils' and public.profils_orphelin(o.name))
                                or (bucket_id = 'affiches' and not exists (select 1 from public.agenda_evenements e where e.affiche = o.name))
                                or (bucket_id = 'briefing-cartes' and not exists (select 1 from public.briefing_cartes b where b.fichier = o.name)))), '[]'::jsonb));
end $$;

-- ---------- Droits sur les fonctions ----------
revoke all on function public.briefing_role_de(uuid, bigint), public.briefing_voix_acces(uuid, bigint), public.briefing_menage(),
  public.briefing_verifier_admin() from public, anon, authenticated;
grant execute on function public.briefing_voix_acces(uuid, bigint) to service_role;
revoke all on function public.briefing_role(bigint), public.briefing_liste(), public.briefing_seance(bigint), public.briefing_envoyer(bigint, text, jsonb),
  public.briefing_carte_ajouter(text, text, integer, integer), public.briefing_carte_supprimer(bigint), public.briefing_creer(text, bigint),
  public.briefing_membres(), public.briefing_inviter(bigint, bigint, text), public.briefing_retirer(bigint, bigint),
  public.briefing_fermer(bigint), public.briefing_rouvrir(bigint), public.briefing_supprimer(bigint) from public, anon;
grant execute on function public.briefing_role(bigint), public.briefing_liste(), public.briefing_seance(bigint), public.briefing_envoyer(bigint, text, jsonb),
  public.briefing_carte_ajouter(text, text, integer, integer), public.briefing_carte_supprimer(bigint), public.briefing_creer(text, bigint),
  public.briefing_membres(), public.briefing_inviter(bigint, bigint, text), public.briefing_retirer(bigint, bigint),
  public.briefing_fermer(bigint), public.briefing_rouvrir(bigint), public.briefing_supprimer(bigint) to authenticated;

-- Tâche chaque nuit à 00 h 33 UTC = 03 h 33 à Madagascar (pg_cron, absent de la base locale de test).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dfmm-briefing-menage', '33 0 * * *', 'select public.briefing_menage()');
  end if;
end $$;

commit;
