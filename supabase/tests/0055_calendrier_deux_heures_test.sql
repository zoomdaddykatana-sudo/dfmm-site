-- =====================================================================
-- DFMM · LEAGUE UV · Test de la migration 0055 (calendrier à deux heures)
-- À exécuter APRÈS la migration 0055. Faux calendrier seulement (les dates sans match sont retirées le temps du test),
-- faux membre (matricule fictif 9955001). Tout est annulé à la fin.
-- Le résultat s'affiche dans un message rouge voulu (« FIN DU TEST … »).
-- =====================================================================
begin;
create temp table resultats (n serial, test text, ok boolean, detail text);

do $$
declare td date := (clock_timestamp() at time zone 'Indian/Antananarivo')::date;
        mer date; dim date; sam date; sam2 date; passe date; m bigint; j_sam bigint; j_sam2 bigint; v text; n int; u uuid := gen_random_uuid();
begin
  -- ---------- Réglages ----------
  select string_agg(cle || '=' || (valeur #>> '{}'), ', ' order by ordre) into v from public.parametres
   where cle in ('calendrier_jour_1', 'calendrier_heure', 'calendrier_jour_2', 'calendrier_heure_2');
  insert into resultats (test, ok, detail) values ('Mercredi 20 h 30, dimanche 15 h 00, dans cet ordre',
    v = 'calendrier_jour_1=3, calendrier_heure=20:30, calendrier_jour_2=0, calendrier_heure_2=15:00', v);
  select count(*) into n from public.parametres where section = 'Calendrier' group by ordre having count(*) > 1 limit 1;
  insert into resultats (test, ok, detail) values ('Aucun ordre en double dans la section Calendrier', n is null, coalesce(n::text, 'aucun'));

  -- ---------- Heure de chaque jour ----------
  mer := td + 1 + ((3 - extract(dow from td + 1)::int + 7) % 7);
  dim := td + 1 + ((0 - extract(dow from td + 1)::int + 7) % 7);
  insert into resultats (test, ok, detail) values ('Mercredi à 20 h 30 (heure de Madagascar)',
    to_char(public.debut_jour(mer) at time zone 'Indian/Antananarivo', 'HH24:MI') = '20:30', to_char(public.debut_jour(mer) at time zone 'Indian/Antananarivo', 'HH24:MI'));
  insert into resultats (test, ok, detail) values ('Dimanche à 15 h 00 (heure de Madagascar)',
    to_char(public.debut_jour(dim) at time zone 'Indian/Antananarivo', 'HH24:MI') = '15:00', to_char(public.debut_jour(dim) at time zone 'Indian/Antananarivo', 'HH24:MI'));

  -- ---------- Faux calendrier : une date passée, deux samedis à venir (l'un avec une salle) ----------
  delete from public.jours_match j where not exists (select 1 from public.matchs mt where mt.jour_id = j.id);
  update public.parametres set valeur = '4' where cle = 'calendrier_dates_affichees';
  passe := td - 30; sam := td + 1 + ((6 - extract(dow from td + 1)::int + 7) % 7); sam2 := sam + 7;
  insert into public.jours_match (jour, debut, carte) values (passe, clock_timestamp() - interval '30 days', 'Craqué');
  insert into public.jours_match (jour, debut, carte) values (sam, clock_timestamp() + interval '1 day', 'Ascension') returning id into j_sam;
  insert into public.jours_match (jour, debut, carte) values (sam2, clock_timestamp() + interval '8 days', 'Faille') returning id into j_sam2;
  insert into auth.users (id) values (u);
  insert into public.membres (user_id, nom_gamer, statut, matricule) values (u, 'Faux test', 'actif', 9955001) returning id into m;
  insert into public.participations (jour_id, membre_id) values (j_sam, m);
  insert into public.salles (jour_id, code) values (j_sam2, 'X');

  perform public.calendrier_preparer();

  insert into resultats (test, ok, detail) values ('Samedi à venir sans salle supprimé (avec son « Je participe »)',
    not exists (select 1 from public.jours_match where id = j_sam) and not exists (select 1 from public.participations where jour_id = j_sam), '');
  insert into resultats (test, ok, detail) values ('Samedi à venir avec une salle gardé', exists (select 1 from public.jours_match where id = j_sam2), '');
  insert into resultats (test, ok, detail) values ('Date passée gardée', exists (select 1 from public.jours_match where jour = passe and carte = 'Craqué'), '');
  select string_agg(to_char(jour, 'Dy') || ' ' || to_char(debut at time zone 'Indian/Antananarivo', 'HH24:MI'), ', ' order by jour) into v
    from public.jours_match where debut > clock_timestamp() and extract(dow from jour)::int in (0, 3);
  insert into resultats (test, ok, detail) values ('4 dates à venir, mercredi 20:30 et dimanche 15:00 seulement',
    (select count(*) from public.jours_match where debut > clock_timestamp() and extract(dow from jour)::int in (0, 3)) = 4
    and v !~ 'Wed (?!20:30)' and v !~ 'Sun (?!15:00)', v);
  select carte into v from public.jours_match where debut > clock_timestamp() and statut = 'prevu' and extract(dow from jour)::int in (0, 3) order by jour limit 1;
  insert into resultats (test, ok, detail) values ('La rotation reprend après la dernière date passée (Ascension après Craqué)', v = 'Ascension', coalesce(v, 'aucune'));

  -- ---------- Heure changée dans les réglages ----------
  update public.parametres set valeur = '"21:00"' where cle = 'calendrier_heure';
  perform public.calendrier_preparer();
  select count(*) into n from public.jours_match where debut > clock_timestamp() and extract(dow from jour)::int = 3
    and to_char(debut at time zone 'Indian/Antananarivo', 'HH24:MI') <> '21:00';
  insert into resultats (test, ok, detail) values ('Nouvelle heure du mercredi appliquée aux dates à venir', n = 0, n || ' date(s) à l''ancienne heure');
  select count(*) into n from public.jours_match where debut > clock_timestamp() and extract(dow from jour)::int = 0
    and to_char(debut at time zone 'Indian/Antananarivo', 'HH24:MI') <> '15:00';
  insert into resultats (test, ok, detail) values ('Le dimanche garde 15 h 00', n = 0, n || ' date(s) changée(s)');

  -- ---------- Même jour réglé deux fois : une seule heure ----------
  update public.parametres set valeur = '3' where cle = 'calendrier_jour_2';
  insert into resultats (test, ok, detail) values ('Deux fois le même jour : heure du 1er jour',
    to_char(public.debut_jour(mer) at time zone 'Indian/Antananarivo', 'HH24:MI') = '21:00', to_char(public.debut_jour(mer) at time zone 'Indian/Antananarivo', 'HH24:MI'));

  insert into resultats (test, ok, detail) values ('Fonctions fermées aux visiteurs et aux membres',
    not has_function_privilege('authenticated', 'public.calendrier_preparer()', 'execute')
    and not has_function_privilege('anon', 'public.debut_jour(date)', 'execute'), '');
end $$;

-- ---------- Résultat (tout est annulé) ----------
do $$
declare total int; echecs int; liste text;
begin
  select count(*), count(*) filter (where not ok) into total, echecs from resultats;
  select string_agg(n || '. ' || test || ' (' || detail || ')', ' | ' order by n) into liste from resultats where not ok;
  raise exception 'FIN DU TEST : % réussi(s) sur %. % Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).',
    total - echecs, total, case when echecs = 0 then 'Tout est bon.' else 'ÉCHECS : ' || liste || '.' end;
end $$;
