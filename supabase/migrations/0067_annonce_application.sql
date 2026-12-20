-- =====================================================================
-- DFMM Community · Annonce de l'application Android sur le site · migration 0067
-- Application Android, session 12 (fiche docs/appdroid-dfmm.md) : encadré sur l'accueil, page d'aide
-- « Installer l'application » et bouton de téléchargement, mention « Android seulement ».
--   - « apk_annonce » (oui/non, non par défaut) : l'encadré de l'accueil et le bouton de téléchargement
--     n'apparaissent que si Katana le met à oui, une fois l'APK signé publié et les textes validés ;
--   - « apk_lien » : adresse du fichier APK (lien fixe de la dernière version signée dans les Releases GitHub) ;
--     réglable (par exemple vers l'APK d'essai pendant le test pilote) ; seule une adresse https est acceptée.
-- Aucune donnée personnelle. À exécuter UNE fois dans Supabase. Ne supprime rien.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('apk_annonce', 'false', 'booleen', 'Application Android : afficher l’encadré de l’accueil et le bouton de téléchargement', 'Site', 15),
  ('apk_lien',    '"https://github.com/zoomdaddykatana-sudo/dfmm-site/releases/latest/download/DFMM-Community.apk"', 'texte', 'Application Android : adresse du fichier à télécharger (https)', 'Site', 16);

alter table public.parametres add constraint parametres_apk_lien_https
  check (cle <> 'apk_lien' or (jsonb_typeof(valeur) = 'string' and (valeur #>> '{}') ~ '^https://[^\s"<>]+$'));

commit;
