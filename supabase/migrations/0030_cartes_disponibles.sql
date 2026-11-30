-- =====================================================================
-- LEAGUE UV — DFMM · Cartes disponibles · migration 0030
-- Décision de Katana du 30/11/2026 : le jeu bug, certaines cartes ne démarrent pas.
--  - Liste des 14 cartes du jeu, par ordre alphabétique (réglage « cartes_matchs_libres »).
--  - Administration > Paramètres > « Cartes disponibles » : une case par carte (cochée = jouable) et un
--    motif facultatif (réglages « cartes_indisponibles » et « cartes_indisponibles_motif »).
--  - Une carte indisponible est sautée dans la rotation des matchs de Katana (les dates à venir sont
--    recalculées tout de suite) et ne peut plus être choisie comme carte prévue d'un match libre.
--  - Match libre déjà déclaré sur une carte devenue indisponible : la carte reste, l'organisateur
--    seul reçoit une notification pour la changer avant l'heure de début.
--  - Orthographe officielle du jeu : « Lignes de tranchées » (au lieu de « Ligne de tranchées »),
--    changée partout (rotation, calendrier, matchs, matchs libres).
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- Ne supprime rien : ajoute 2 réglages, 3 fonctions et 2 déclencheurs ; change 2 réglages, le nom
-- d'une carte et 2 fonctions (liste des cartes des matchs libres, calcul du calendrier).
-- =====================================================================
begin;

-- ---------- Réglages (Administration > Paramètres > Matchs) ----------
insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('cartes_indisponibles', '""', 'texte',
   'Cartes indisponibles pour le moment (problème du jeu), séparées par des virgules', 'Matchs', 8),
  ('cartes_indisponibles_motif', '""', 'texte',
   'Motif des cartes indisponibles (facultatif)', 'Matchs', 9);

update public.parametres
   set valeur = to_jsonb('Accident de train, Ascension, Colisée, Contraint, Craqué, Cyclone, Faille, Le Mog, Lignes de tranchées, Monument, Port Zénith, Réplique, Seuil, Tranchant de couteau'::text),
       libelle = 'Cartes du jeu, par ordre alphabétique (séparées par des virgules)'
 where cle = 'cartes_matchs_libres';

-- ---------- Nouveau nom : « Lignes de tranchées » ----------
update public.parametres
   set valeur = to_jsonb(array_to_string(array(
         select case when trim(x) = 'Ligne de tranchées' then 'Lignes de tranchées' else trim(x) end
           from unnest(string_to_array(valeur #>> '{}', ',')) with ordinality as t(x, n)
          where trim(x) <> '' order by n), ', '))
 where cle = 'rotation_cartes' and (valeur #>> '{}') like '%Ligne de tranchées%';
update public.jours_match set carte = 'Lignes de tranchées' where carte = 'Ligne de tranchées';
update public.matchs set carte = 'Lignes de tranchées' where carte = 'Ligne de tranchées';
update public.creneaux set carte_prevue = 'Lignes de tranchées' where carte_prevue = 'Ligne de tranchées';

-- ---------- Outils internes ----------
-- Liste « a, b, c » → tableau, dans l'ordre, sans les vides.
create function public.decouper_cartes(p text) returns text[]
language sql immutable set search_path = ''
as $$ select coalesce(array_agg(trim(x) order by n) filter (where trim(x) <> ''), '{}')
      from unnest(string_to_array(coalesce(p, ''), ',')) with ordinality as t(x, n) $$;

-- Les 14 cartes du jeu (réglage « cartes_matchs_libres »).
create function public.liste_cartes_jeu() returns text[]
language sql stable security definer set search_path = ''
as $$ select public.decouper_cartes(public.lire_param('cartes_matchs_libres') #>> '{}') $$;

-- Cartes indisponibles pour le moment.
create function public.liste_cartes_indisponibles() returns text[]
language sql stable security definer set search_path = ''
as $$ select public.decouper_cartes(public.lire_param('cartes_indisponibles') #>> '{}') $$;

-- Cartes au choix pour la carte prévue d'un match libre : les cartes du jeu disponibles.
create or replace function public.liste_cartes_libres() returns text[]
language sql stable security definer set search_path = ''
as $$ select coalesce(array_agg(c order by n) filter (where not (c = any(public.liste_cartes_indisponibles()))), '{}')
      from unnest(public.liste_cartes_jeu()) with ordinality as t(c, n) $$;

-- Carte de chaque date (comme en 0016), une carte indisponible étant sautée : la date prend la carte
-- disponible suivante de la rotation ; si aucune carte de la rotation n'est disponible, pas de carte.
-- Les dates passées gardent leur carte ; leur place se lit dans la rotation complète.
create or replace function public.calendrier_recalculer() returns void
language plpgsql security definer set search_path = ''
as $$
declare r record; v_cartes text[] := public.liste_cartes(); v_indispo text[] := public.liste_cartes_indisponibles();
        n int; idx int := 0; premier boolean := true; pos int; v_carte text; k int;
begin
  n := coalesce(array_length(v_cartes, 1), 0);
  for r in select * from public.jours_match order by jour for update loop
    if premier or (r.debut <= clock_timestamp() and (r.carte is not null or r.statut = 'annule')) then
      if r.carte is not null then
        pos := array_position(v_cartes, r.carte);
        if pos is not null then idx := pos - 1 + case when r.statut = 'prevu' then 1 else 0 end; end if;
      end if;
    else
      v_carte := null;
      if r.statut <> 'annule' and n > 0 then
        k := 0;
        while k < n and v_cartes[((idx + k) % n) + 1] = any(v_indispo) loop k := k + 1; end loop;
        if k < n then
          v_carte := v_cartes[((idx + k) % n) + 1];
          idx := idx + k + case when r.statut = 'prevu' then 1 else 0 end;
        end if;
      end if;
      update public.jours_match set carte = v_carte,
             debut = case when r.debut > clock_timestamp() and r.statut = 'prevu' then public.debut_jour(r.jour) else r.debut end
       where id = r.id and (carte is distinct from v_carte
             or (r.debut > clock_timestamp() and r.statut = 'prevu' and debut is distinct from public.debut_jour(r.jour)));
    end if;
    premier := false;
  end loop;
end $$;

-- ---------- Contrôle des réglages de cartes (avant l'enregistrement) ----------
-- Cartes du jeu : au moins une, sans doublon. Rotation et cartes indisponibles : prises dans les cartes
-- du jeu. Cartes indisponibles rangées dans l'ordre des cartes du jeu. Motif : 200 caractères au plus.
create function public.parametres_cartes_controle() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_jeu text[]; v_l text[]; v_x text;
begin
  if jsonb_typeof(new.valeur) <> 'string' then return new; end if;   -- le contrôle du type refusera
  if new.cle = 'cartes_indisponibles_motif' then
    new.valeur := to_jsonb(trim(new.valeur #>> '{}'));
    if char_length(new.valeur #>> '{}') > 200 then raise exception 'Motif trop long (200 caractères au plus).'; end if;
    return new;
  end if;
  v_jeu := case when new.cle = 'cartes_matchs_libres' then public.decouper_cartes(new.valeur #>> '{}') else public.liste_cartes_jeu() end;
  if new.cle = 'cartes_matchs_libres' then
    if cardinality(v_jeu) = 0 then raise exception 'La liste des cartes du jeu ne peut pas être vide.'; end if;
    select x into v_x from unnest(v_jeu) x group by x having count(*) > 1 limit 1;
    if v_x is not null then raise exception 'Carte en double dans la liste des cartes du jeu : %.', v_x; end if;
    v_l := public.liste_cartes();
  else
    v_l := public.decouper_cartes(new.valeur #>> '{}');
  end if;
  if new.cle in ('cartes_matchs_libres', 'rotation_cartes') then
    select x into v_x from unnest(v_l) x where not (x = any(v_jeu)) limit 1;
    if v_x is not null then raise exception 'Carte de la rotation absente de la liste des cartes du jeu : %.', v_x; end if;
  end if;
  if new.cle = 'cartes_indisponibles' then
    select x into v_x from unnest(v_l) x where not (x = any(v_jeu)) limit 1;
    if v_x is not null then raise exception 'Carte inconnue : % (elle doit être dans la liste des cartes du jeu).', v_x; end if;
    new.valeur := to_jsonb(array_to_string(array(select c from unnest(v_jeu) with ordinality as t(c, n) where c = any(v_l) order by n), ', '));
  end if;
  return new;
end $$;

-- Nom choisi pour passer avant « parametres_avant_maj » (ordre alphabétique) : l'historique note la
-- valeur rangée.
create trigger parametres_a0_cartes before update on public.parametres
for each row when (new.cle in ('cartes_matchs_libres', 'rotation_cartes', 'cartes_indisponibles', 'cartes_indisponibles_motif'))
execute function public.parametres_cartes_controle();

-- ---------- Après l'enregistrement : calendrier, journal, notifications ----------
create function public.parametres_cartes_apres() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_new text[]; v_old text[]; v_motif text; c record;
begin
  perform public.calendrier_recalculer();
  if new.cle = 'cartes_indisponibles' then
    v_new := public.decouper_cartes(new.valeur #>> '{}');
    v_old := public.decouper_cartes(old.valeur #>> '{}');
    insert into public.journal (type, objet, decision) values ('Cartes', 'Cartes disponibles',
      case when cardinality(v_new) = 0 then 'Toutes les cartes sont disponibles'
           else 'Cartes indisponibles : ' || array_to_string(v_new, ', ') end);
    v_motif := nullif(rtrim(trim(coalesce(public.lire_param('cartes_indisponibles_motif') #>> '{}', '')), ' .'), '');
    -- Matchs libres à venir dont la carte prévue vient de devenir indisponible : l'organisateur seul.
    for c in select cr.* from public.creneaux cr
              where cr.statut in ('annonce', 'retenu') and cr.debut > clock_timestamp()
                and cr.carte_prevue = any(v_new) and not (cr.carte_prevue = any(v_old))
                and not exists (select 1 from public.matchs mt where mt.creneau_id = cr.id and mt.statut = 'valide')
              order by cr.debut loop
      perform public.notifier(c.organisateur_id,
        'La carte prévue de votre match libre L-' || c.id || ' du '
        || to_char(c.debut at time zone 'Indian/Antananarivo', 'DD/MM/YYYY') || ' à ' || public.rappel_h(c.debut)
        || ' (' || c.carte_prevue || ') est indisponible pour le moment' || coalesce(' (motif : ' || v_motif || ')', '')
        || '. Choisissez une autre carte prévue dans « Mon compte », partie « Matchs libres », avant l''heure de début.');
    end loop;
  end if;
  return null;
end $$;

create trigger parametres_cartes_apres after update on public.parametres
for each row when (new.cle in ('rotation_cartes', 'cartes_indisponibles') and old.valeur is distinct from new.valeur)
execute function public.parametres_cartes_apres();

revoke all on function public.decouper_cartes(text), public.liste_cartes_jeu(), public.liste_cartes_indisponibles(),
  public.parametres_cartes_controle(), public.parametres_cartes_apres() from public, anon, authenticated;
grant execute on function public.decouper_cartes(text), public.liste_cartes_jeu(), public.liste_cartes_indisponibles() to service_role;

-- Dates à venir recalculées avec le nouveau nom.
select public.calendrier_recalculer();

commit;
