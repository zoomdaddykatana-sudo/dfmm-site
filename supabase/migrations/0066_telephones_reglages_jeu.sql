-- =====================================================================
-- DFMM · Application Android, session 11 · Réglages conseillés avec les noms du jeu · migration 0066
-- Les 12 réglages de la base V1 donnaient des niveaux relatifs (« bas », « moyen »…) et des noms anglais rapportés
-- par la presse (« Smooth », « HD », « Ultimate »). Captures de Katana du 20/12/2026 (jeu en français, décembre 2026,
-- Réglages > Graphismes et son > Graphismes ; docs/appdroid-dfmm.md, section 16 bis) :
--   Qualité : Lisse, Standard, Exquis, HD, Ultime, Max ; FPS : Bas, Moyen, Haut, Ultra, Extrême, 90 à 185 FPS.
-- Chaque niveau relatif est traduit par l'option du jeu correspondante (le plus bas = Lisse / Bas ; « HD » et « Ultime »
-- gardés là où la presse les rapportait) ; aucune catégorie, aucun profil ni aucune justification ne change.
-- « verifie » passe à vrai : les noms des options sont confirmés par les captures. La confiance reste celle de la base V1
-- (propositions non testées par des essais DFMM). Jamais de FPS promis : niveaux « si proposé (non grisé) ».
-- =====================================================================
begin;

create temp table r66 (id text primary key, qualite text, frequence text, autres text, notes text) on commit drop;
insert into r66 values
  ('P01', 'Lisse', 'Bas', 'Profondeur de champ, Rayonnement, Anti-aliasing, Reflet de l''eau, Éclairage volumétrique et Ray Tracing désactivés ; Consommation d''énergie adaptative activée', 'Noms des options vérifiés sur les captures du jeu (20/12/2026)'),
  ('P02', 'Lisse', 'Bas', 'Comme en économie ; fermer les autres applications avant de jouer', null),
  ('P03', 'Lisse', 'Moyen', 'Profondeur de champ, Rayonnement, Reflet de l''eau et Éclairage volumétrique désactivés', null),
  ('P04', 'Lisse ou Standard', 'Moyen', 'Anti-aliasing selon préférence', 'À valider par des essais DFMM'),
  ('P05', 'Lisse', 'Bas', 'Consommation d''énergie adaptative activée ; luminosité réduite ; mode économie du téléphone désactivé pendant le jeu', null),
  ('P06', 'Standard', 'Haut, ou 90 FPS si proposé (non grisé)', 'Profondeur de champ, Rayonnement et Éclairage volumétrique désactivés', 'Ne jamais promettre un FPS'),
  ('P07', 'HD', 'Moyen ou Haut', 'Anti-aliasing activé', null),
  ('P08', 'HD', 'Moyen', 'Éclairage volumétrique activé', null),
  ('P09', 'Exquis', 'Le plus haut proposé (120 FPS si non grisé)', 'Profondeur de champ et Rayonnement désactivés', 'Le niveau proposé dépend du jeu et de l''appareil'),
  ('P10', 'HD', 'Haut ou Ultra', 'Anti-aliasing activé', null),
  ('P11', 'Ultime, ou Max si proposé', 'Moyen', 'Toutes les options proposées activées (Ray Tracing compris, s''il n''est pas grisé)', null),
  ('P12', 'Commencer par Lisse, puis monter d''un cran à la fois', 'Commencer par Bas', 'Monter d''un cran seulement si le jeu reste fluide et ne chauffe pas', null);

update public.tel_reglages t
   set qualite = r.qualite, frequence = r.frequence, autres = r.autres, notes = coalesce(r.notes, t.notes), verifie = true
  from r66 r
 where t.id = r.id;

do $$
begin
  if (select count(*) from public.tel_reglages where verifie) < 12 then raise exception 'réglages conseillés incomplets'; end if;
end $$;

commit;
