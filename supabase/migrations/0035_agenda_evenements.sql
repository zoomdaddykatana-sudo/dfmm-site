-- =====================================================================
-- DFMM · Agenda et événements des activités · migration 0035
-- Étape 3 de « DFMM Community » (demande de Katana du 12/12/2026 ; maquette « Maquette plateforme DFMM »,
-- écrans Agenda, Rendez-vous Extraction et Détonation ; page « Structure ») :
--   - Opérations · Extraction : rendez-vous publié (date, heure de lancement du matchmaking, heure de rendez-vous,
--     carte, paramètres, taille du squad) ; chacun crée ou rejoint un squad ; tout le monde lance à la même minute ;
--   - Détonation : soirées régulières (simple « Je participe ») et mini-tournois (inscription par équipe, places
--     limitées, date limite d'inscription, tableau des rencontres à élimination directe et résultats) ;
--   - organisateur : Katana seul pour l'instant (il publie, modifie et retire les événements) ;
--   - inscription réservée aux membres actifs non suspendus (même règle que « Je participe » des matchs de Katana) ;
--   - publics : titre, date, paramètres, noms de gamer des inscrits dans les squads et équipes (chapitre 13 :
--     « Publics : nom de gamer, pseudos, matricule… ») ;
--   - événement retiré, changé d'heure, ou inscrit retiré par Katana : notification aux membres concernés ;
--   - effacement des données d'un membre : ses inscriptions sont supprimées.
-- Les événements « Communauté » existants (table evenements) ne changent pas.
-- Contenu : 4 tables, des fonctions. Aucune donnée existante n'est modifiée ni supprimée.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- =====================================================================
begin;

-- ---------- Événements des activités ----------
create table public.agenda_evenements (
  id              bigint generated always as identity primary key,
  activite        text not null check (activite in ('extraction', 'detonation')),
  type            text not null check (type in ('rendez_vous', 'soiree', 'tournoi')),
  titre           text not null check (trim(titre) <> ''),
  debut           timestamptz not null,                       -- lancement du matchmaking (Extraction) ou début
  rdv_min         int check (rdv_min between 0 and 240),      -- rendez-vous X minutes avant le début
  carte           text,
  parametres      text,                                       -- difficulté, mode, etc. (texte libre)
  format          text,                                       -- tournoi : format (ex. « élimination directe, BO1 »)
  description     text,
  taille_equipe   int check (taille_equipe between 1 and 10), -- joueurs par squad (Extraction) ou par équipe (tournoi)
  places          int check (places between 2 and 64),        -- tournoi : nombre d'équipes au plus
  inscription_fin timestamptz,                                -- facultatif : sinon jusqu'au début
  inscriptions    boolean not null default true,              -- faux : simple annonce, sans inscription
  retire_le       timestamptz,
  motif_retrait   text,
  cree_le         timestamptz not null default clock_timestamp(),
  modifie_le      timestamptz,
  check ((activite = 'extraction' and type = 'rendez_vous') or (activite = 'detonation' and type in ('soiree', 'tournoi'))),
  check (type = 'soiree' or taille_equipe is not null),
  check (type <> 'tournoi' or places is not null),
  check (inscription_fin is null or inscription_fin <= debut)
);
create index agenda_evenements_debut on public.agenda_evenements (debut);

-- Squads (Extraction) et équipes (tournoi Détonation). Le chef est le créateur ; s'il part, le plus ancien membre restant.
create table public.agenda_equipes (
  id           bigint generated always as identity primary key,
  evenement_id bigint not null references public.agenda_evenements (id) on delete cascade,
  nom          text not null check (trim(nom) <> ''),
  chef_id      bigint references public.membres (id) on delete set null,
  cree_le      timestamptz not null default clock_timestamp()
);
create unique index agenda_equipes_nom on public.agenda_equipes (evenement_id, lower(trim(nom)));

create table public.agenda_inscrits (
  evenement_id bigint not null references public.agenda_evenements (id) on delete cascade,
  membre_id    bigint not null references public.membres (id) on delete cascade,
  equipe_id    bigint references public.agenda_equipes (id) on delete set null,
  cree_le      timestamptz not null default clock_timestamp(),
  primary key (evenement_id, membre_id)
);
create index agenda_inscrits_equipe on public.agenda_inscrits (equipe_id);
create index agenda_inscrits_membre on public.agenda_inscrits (membre_id);

-- Tableau d'un tournoi (élimination directe) : tour 1, 2, … ; rencontre n du tour t → rencontre (n+1)/2 du tour t+1.
create table public.agenda_rencontres (
  id           bigint generated always as identity primary key,
  evenement_id bigint not null references public.agenda_evenements (id) on delete cascade,
  tour         int not null check (tour between 1 and 8),
  ordre        int not null check (ordre between 1 and 64),
  equipe_a     bigint references public.agenda_equipes (id) on delete set null,
  equipe_b     bigint references public.agenda_equipes (id) on delete set null,
  vainqueur    bigint references public.agenda_equipes (id) on delete set null,
  score        text,
  unique (evenement_id, tour, ordre),
  check (vainqueur is null or vainqueur = equipe_a or vainqueur = equipe_b)
);

-- Longueurs des textes (mêmes limites que le reste du site : réglages longueur_max_court et longueur_max_long).
create function public.agenda_longueurs() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'agenda_evenements' then
    perform public.verifier_longueur(new.titre, 'court', 'titre');
    perform public.verifier_longueur(new.carte, 'court', 'carte');
    perform public.verifier_longueur(new.parametres, 'court', 'paramètres');
    perform public.verifier_longueur(new.format, 'court', 'format');
    perform public.verifier_longueur(new.description, 'long', 'description');
    perform public.verifier_longueur(new.motif_retrait, 'court', 'motif');
  elsif tg_table_name = 'agenda_equipes' then
    perform public.verifier_longueur(new.nom, 'court', 'nom de l''équipe');
  elsif tg_table_name = 'agenda_rencontres' then
    perform public.verifier_longueur(new.score, 'court', 'score');
  end if;
  return new;
end $$;
create trigger longueurs_textes before insert or update on public.agenda_evenements for each row execute function public.agenda_longueurs();
create trigger longueurs_textes before insert or update on public.agenda_equipes for each row execute function public.agenda_longueurs();
create trigger longueurs_textes before insert or update on public.agenda_rencontres for each row execute function public.agenda_longueurs();

-- ---------- Droits : lecture publique par agenda_public() ; Katana écrit les événements directement ----------
alter table public.agenda_evenements enable row level security;
alter table public.agenda_equipes enable row level security;
alter table public.agenda_inscrits enable row level security;
alter table public.agenda_rencontres enable row level security;
revoke all on public.agenda_evenements, public.agenda_equipes, public.agenda_inscrits, public.agenda_rencontres from anon, authenticated;
grant select, insert, update on public.agenda_evenements to authenticated;
grant select on public.agenda_equipes, public.agenda_inscrits, public.agenda_rencontres to authenticated;
create policy "admin gère" on public.agenda_evenements for all to authenticated
  using ((select public.est_admin())) with check ((select public.est_admin()));
create policy "admin lit" on public.agenda_equipes for select to authenticated using ((select public.est_admin()));
create policy "admin lit" on public.agenda_inscrits for select to authenticated using ((select public.est_admin()));
create policy "admin lit" on public.agenda_rencontres for select to authenticated using ((select public.est_admin()));
grant all on public.agenda_evenements, public.agenda_equipes, public.agenda_inscrits, public.agenda_rencontres to service_role;

-- =====================================================================
-- Outils internes
-- =====================================================================
-- Inscriptions ouvertes : pas retiré, inscriptions prévues, avant la date limite (sinon avant le début).
create function public.agenda_ouvert(e public.agenda_evenements) returns boolean
language sql stable set search_path = ''
as $$ select e.retire_le is null and e.inscriptions and clock_timestamp() < coalesce(e.inscription_fin, e.debut) $$;

-- Un membre quitte son squad ou son équipe : équipe vide supprimée ; chef parti = le plus ancien membre restant.
create function public.agenda_depart(p_evt bigint, p_membre bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_eq bigint; v_chef bigint;
begin
  select equipe_id into v_eq from public.agenda_inscrits where evenement_id = p_evt and membre_id = p_membre;
  if v_eq is null then return; end if;
  update public.agenda_inscrits set equipe_id = null where evenement_id = p_evt and membre_id = p_membre;
  if not exists (select 1 from public.agenda_inscrits where equipe_id = v_eq) then
    delete from public.agenda_equipes where id = v_eq;
  elsif (select chef_id from public.agenda_equipes where id = v_eq) is not distinct from p_membre then
    select membre_id into v_chef from public.agenda_inscrits where equipe_id = v_eq order by cree_le, membre_id limit 1;
    update public.agenda_equipes set chef_id = v_chef where id = v_eq;
  end if;
end $$;

-- Événement à modifier par un membre : existe, inscriptions ouvertes ; tableau d'un tournoi pas encore fait.
create function public.agenda_evt_ouvert(p_evt bigint) returns public.agenda_evenements
language plpgsql stable security definer set search_path = ''
as $$
declare e public.agenda_evenements%rowtype;
begin
  select * into e from public.agenda_evenements where id = p_evt;
  if not found then raise exception 'Événement introuvable.'; end if;
  if e.retire_le is not null then raise exception 'Cet événement est annulé.'; end if;
  if not e.inscriptions then raise exception 'Cet événement n''a pas d''inscription.'; end if;
  if clock_timestamp() >= coalesce(e.inscription_fin, e.debut) then raise exception 'Les inscriptions sont fermées.'; end if;
  if e.type = 'tournoi' and exists (select 1 from public.agenda_rencontres where evenement_id = e.id) then
    raise exception 'Le tableau du tournoi est déjà fait : demandez à Katana.';
  end if;
  return e;
end $$;

-- =====================================================================
-- Lecture publique (visiteurs compris) : événements à venir et des 7 derniers jours
-- =====================================================================
create function public.agenda_public() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_m public.membres%rowtype; v_adm boolean := coalesce((select public.est_admin()), false); v_peut boolean := false;
begin
  select * into v_m from public.membres where user_id = (select auth.uid());
  if found and v_m.statut = 'actif' and not public.est_suspendu(v_m.id, clock_timestamp()) then v_peut := true; end if;
  return jsonb_build_object(
    'maintenant', clock_timestamp(), 'admin', v_adm, 'peut_participer', v_peut,
    'evenements', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'activite', e.activite, 'type', e.type, 'titre', e.titre, 'debut', e.debut, 'rdv_min', e.rdv_min,
        'carte', e.carte, 'parametres', e.parametres, 'format', e.format, 'description', e.description,
        'taille_equipe', e.taille_equipe, 'places', e.places, 'inscription_fin', e.inscription_fin,
        'inscriptions', e.inscriptions, 'ouvert', public.agenda_ouvert(e), 'retire_le', e.retire_le, 'motif_retrait', e.motif_retrait,
        'nb_inscrits', (select count(*) from public.agenda_inscrits i where i.evenement_id = e.id),
        'moi_inscrit', v_m.id is not null and exists (select 1 from public.agenda_inscrits i where i.evenement_id = e.id and i.membre_id = v_m.id),
        'mon_equipe', (select i.equipe_id from public.agenda_inscrits i where i.evenement_id = e.id and i.membre_id = v_m.id),
        'equipes', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'nom', q.nom, 'chef_moi', v_m.id is not null and q.chef_id = v_m.id,
            'membres', coalesce((select jsonb_agg(jsonb_build_object('nom_gamer', m.nom_gamer, 'matricule', m.matricule, 'chef', m.id = q.chef_id)
                                   order by i.cree_le, m.id)
                                 from public.agenda_inscrits i join public.membres m on m.id = i.membre_id where i.equipe_id = q.id), '[]'))
            order by q.cree_le, q.id) from public.agenda_equipes q where q.evenement_id = e.id), '[]'),
        'sans_equipe', (select count(*) from public.agenda_inscrits i where i.evenement_id = e.id and i.equipe_id is null),
        'rencontres', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'tour', r.tour, 'ordre', r.ordre,
            'a', r.equipe_a, 'b', r.equipe_b, 'vainqueur', r.vainqueur, 'score', r.score) order by r.tour, r.ordre)
            from public.agenda_rencontres r where r.evenement_id = e.id), '[]'),
        'inscrits', case when v_adm then coalesce((select jsonb_agg(jsonb_build_object('membre_id', m.id, 'nom_gamer', m.nom_gamer,
            'matricule', m.matricule, 'equipe_id', i.equipe_id) order by i.cree_le, m.id)
            from public.agenda_inscrits i join public.membres m on m.id = i.membre_id where i.evenement_id = e.id), '[]') end
      ) order by e.debut, e.id)
      from public.agenda_evenements e
      where e.debut > clock_timestamp() - interval '7 days'
        and (e.retire_le is null or (v_adm and e.retire_le > clock_timestamp() - interval '7 days'))), '[]'));
end $$;

-- =====================================================================
-- Membres actifs non suspendus
-- =====================================================================
-- « Je participe » / « Je ne participe plus ». Tournoi : inscription par équipe seulement (créer ou rejoindre).
create function public.agenda_participer(p_evt bigint, p_oui boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; e public.agenda_evenements%rowtype;
begin
  m := public.mon_membre_actif();
  e := public.agenda_evt_ouvert(p_evt);
  if p_oui then
    if e.type = 'tournoi' then raise exception 'Tournoi : inscrivez une équipe ou rejoignez-en une.'; end if;
    insert into public.agenda_inscrits (evenement_id, membre_id) values (e.id, m.id) on conflict do nothing;
  else
    perform public.agenda_depart(e.id, m.id);
    delete from public.agenda_inscrits where evenement_id = e.id and membre_id = m.id;
  end if;
end $$;

-- Créer un squad (Extraction) ou inscrire une équipe (tournoi) : le membre en devient le chef.
create function public.agenda_creer_equipe(p_evt bigint, p_nom text) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; e public.agenda_evenements%rowtype; v_nom text := trim(coalesce(p_nom, '')); v_id bigint;
begin
  m := public.mon_membre_actif();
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

-- Rejoindre un squad ou une équipe (places libres) : on quitte l'ancien.
create function public.agenda_rejoindre_equipe(p_equipe bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; e public.agenda_evenements%rowtype; q public.agenda_equipes%rowtype;
begin
  m := public.mon_membre_actif();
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

-- Quitter son squad (Extraction : on reste inscrit) ; tournoi : quitter son équipe = se désinscrire.
create function public.agenda_quitter_equipe(p_evt bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; e public.agenda_evenements%rowtype;
begin
  m := public.mon_membre_actif();
  e := public.agenda_evt_ouvert(p_evt);
  perform public.agenda_depart(e.id, m.id);
  if e.type = 'tournoi' then delete from public.agenda_inscrits where evenement_id = e.id and membre_id = m.id; end if;
end $$;

-- =====================================================================
-- Katana
-- =====================================================================
-- Retirer un inscrit (le membre est prévenu).
create function public.agenda_retirer_inscrit(p_evt bigint, p_membre bigint, p_motif text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare e public.agenda_evenements%rowtype;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à Katana.'; end if;
  perform public.verifier_longueur(p_motif, 'court', 'motif');
  select * into e from public.agenda_evenements where id = p_evt;
  if not found then raise exception 'Événement introuvable.'; end if;
  if not exists (select 1 from public.agenda_inscrits where evenement_id = p_evt and membre_id = p_membre) then
    raise exception 'Ce membre n''est pas inscrit.';
  end if;
  perform public.agenda_depart(p_evt, p_membre);
  delete from public.agenda_inscrits where evenement_id = p_evt and membre_id = p_membre;
  perform public.notifier(p_membre, 'Katana vous a retiré de « ' || e.titre || ' » ('
    || to_char(e.debut at time zone 'Indian/Antananarivo', 'DD/MM à HH24"h"MI') || ')'
    || coalesce(' : ' || nullif(trim(p_motif), ''), '') || '.');
  insert into public.journal (type, objet, decision) values ('Agenda', e.titre, 'Inscrit retiré');
end $$;

-- Tableau du tournoi : tirage au sort du premier tour entre les équipes inscrites (refait tant qu'aucun résultat
-- n'est noté). Nombre impair : une équipe passe directement au tour suivant.
create function public.agenda_tableau_generer(p_evt bigint) returns int
language plpgsql security definer set search_path = ''
as $$
declare e public.agenda_evenements%rowtype; v_eq bigint[]; n int; k int := 0; i int := 1;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à Katana.'; end if;
  select * into e from public.agenda_evenements where id = p_evt;
  if not found or e.type <> 'tournoi' then raise exception 'Tournoi introuvable.'; end if;
  if exists (select 1 from public.agenda_rencontres where evenement_id = p_evt and vainqueur is not null and tour = 1 and equipe_b is not null) then
    raise exception 'Des résultats sont déjà notés : le tableau ne peut plus être tiré.';
  end if;
  select array_agg(id order by random()) into v_eq from public.agenda_equipes where evenement_id = p_evt;
  n := coalesce(array_length(v_eq, 1), 0);
  if n < 2 then raise exception 'Il faut au moins 2 équipes.'; end if;
  delete from public.agenda_rencontres where evenement_id = p_evt;
  while i <= n loop
    k := k + 1;
    insert into public.agenda_rencontres (evenement_id, tour, ordre, equipe_a, equipe_b)
      values (p_evt, 1, k, v_eq[i], case when i + 1 <= n then v_eq[i + 1] end);
    i := i + 2;
  end loop;
  -- Équipe seule : qualifiée d'office.
  perform public.agenda_resultat(r.id, r.equipe_a, null) from public.agenda_rencontres r
    where r.evenement_id = p_evt and r.tour = 1 and r.equipe_b is null;
  insert into public.journal (type, objet, decision) values ('Agenda', e.titre, 'Tableau tiré au sort (' || n || ' équipes)');
  return k;
end $$;

-- Résultat d'une rencontre (p_vainqueur null = effacer) ; le vainqueur passe au tour suivant.
create function public.agenda_resultat(p_rencontre bigint, p_vainqueur bigint, p_score text) returns void
language plpgsql security definer set search_path = ''
as $$
declare r public.agenda_rencontres%rowtype; n1 int; v_tours int; v_ordre int; v_ancien bigint;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à Katana.'; end if;
  select * into r from public.agenda_rencontres where id = p_rencontre;
  if not found then raise exception 'Rencontre introuvable.'; end if;
  if p_vainqueur is not null and p_vainqueur is distinct from r.equipe_a and p_vainqueur is distinct from r.equipe_b then
    raise exception 'Le vainqueur doit être une des deux équipes de la rencontre.';
  end if;
  v_ancien := r.vainqueur;
  update public.agenda_rencontres set vainqueur = p_vainqueur, score = nullif(trim(coalesce(p_score, '')), '') where id = r.id;
  -- Nombre de tours : 1 + plafond(log2(nombre de rencontres du tour 1)).
  select count(*) into n1 from public.agenda_rencontres where evenement_id = r.evenement_id and tour = 1;
  v_tours := 1; while (2 ^ (v_tours - 1)) < n1 loop v_tours := v_tours + 1; end loop;
  if r.tour >= v_tours then return; end if;
  v_ordre := (r.ordre + 1) / 2;
  insert into public.agenda_rencontres (evenement_id, tour, ordre) values (r.evenement_id, r.tour + 1, v_ordre)
    on conflict (evenement_id, tour, ordre) do nothing;
  if r.ordre % 2 = 1 then
    update public.agenda_rencontres set equipe_a = p_vainqueur,
           vainqueur = case when v_ancien is distinct from p_vainqueur and vainqueur is not distinct from v_ancien then null else vainqueur end
     where evenement_id = r.evenement_id and tour = r.tour + 1 and ordre = v_ordre;
  else
    update public.agenda_rencontres set equipe_b = p_vainqueur,
           vainqueur = case when v_ancien is distinct from p_vainqueur and vainqueur is not distinct from v_ancien then null else vainqueur end
     where evenement_id = r.evenement_id and tour = r.tour + 1 and ordre = v_ordre;
  end if;
end $$;

-- Événement retiré : les inscrits sont prévenus.
create function public.agenda_retrait_notifier() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.notifier(i.membre_id, '« ' || new.titre || ' » ('
      || to_char(new.debut at time zone 'Indian/Antananarivo', 'DD/MM à HH24"h"MI') || ') est annulé'
      || coalesce(' : ' || nullif(trim(new.motif_retrait), ''), '') || '.')
    from public.agenda_inscrits i where i.evenement_id = new.id;
  insert into public.journal (type, objet, decision) values ('Agenda', new.titre, 'Événement retiré');
  return new;
end $$;
create trigger agenda_retrait after update of retire_le on public.agenda_evenements
  for each row when (new.retire_le is not null and old.retire_le is null) execute function public.agenda_retrait_notifier();

-- Date ou heure changée par Katana : les inscrits sont prévenus de la nouvelle heure.
create function public.agenda_date_notifier() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.notifier(i.membre_id, '« ' || new.titre || ' » change d''heure : '
      || to_char(new.debut at time zone 'Indian/Antananarivo', 'DD/MM à HH24"h"MI') || ' (au lieu du '
      || to_char(old.debut at time zone 'Indian/Antananarivo', 'DD/MM à HH24"h"MI') || ').')
    from public.agenda_inscrits i where i.evenement_id = new.id;
  return new;
end $$;
create trigger agenda_date after update of debut on public.agenda_evenements
  for each row when (new.debut is distinct from old.debut and new.retire_le is null) execute function public.agenda_date_notifier();

-- Effacement des données d'un membre : ses inscriptions sont supprimées.
create function public.agenda_effacement() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare x record;
begin
  for x in select evenement_id from public.agenda_inscrits where membre_id = new.id loop
    perform public.agenda_depart(x.evenement_id, new.id);
  end loop;
  delete from public.agenda_inscrits where membre_id = new.id;
  update public.agenda_equipes set chef_id = null where chef_id = new.id;
  return new;
end $$;
create trigger agenda_effacement after update of donnees_effacees on public.membres
  for each row when (new.donnees_effacees is true and old.donnees_effacees is distinct from true)
  execute function public.agenda_effacement();

-- ---------- Droits sur les fonctions ----------
revoke all on function public.agenda_longueurs(), public.agenda_ouvert(public.agenda_evenements), public.agenda_depart(bigint, bigint),
  public.agenda_evt_ouvert(bigint), public.agenda_retrait_notifier(), public.agenda_date_notifier(), public.agenda_effacement()
  from public, anon, authenticated;
revoke all on function public.agenda_public(), public.agenda_participer(bigint, boolean), public.agenda_creer_equipe(bigint, text),
  public.agenda_rejoindre_equipe(bigint), public.agenda_quitter_equipe(bigint), public.agenda_retirer_inscrit(bigint, bigint, text),
  public.agenda_tableau_generer(bigint), public.agenda_resultat(bigint, bigint, text) from public, anon;
grant execute on function public.agenda_public() to anon, authenticated;
grant execute on function public.agenda_participer(bigint, boolean), public.agenda_creer_equipe(bigint, text),
  public.agenda_rejoindre_equipe(bigint), public.agenda_quitter_equipe(bigint), public.agenda_retirer_inscrit(bigint, bigint, text),
  public.agenda_tableau_generer(bigint), public.agenda_resultat(bigint, bigint, text) to authenticated;

commit;
