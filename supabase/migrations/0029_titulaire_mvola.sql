-- =====================================================================
-- LEAGUE UV — DFMM · Cagnotte : titulaire du compte MVola de DFMM · migration 0029
-- Demande de Katana du 29/11/2026 : afficher le titulaire du compte MVola sous le numéro, pour que les
-- donateurs vérifient le nom affiché par MVola avant d'envoyer (pas d'erreur de destinataire).
-- Le nom n'est PAS ici : Katana le saisit lui-même (Administration > Paramètres > Cagnotte).
-- Tant que le numéro et le titulaire ne sont pas remplis, le site garde la cagnotte cachée.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- Ne supprime rien : ajoute 1 réglage.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('cagnotte_titulaire_mvola', '""', 'texte', 'Titulaire du compte MVola de DFMM (nom affiché par MVola, montré aux donateurs)', 'Cagnotte', 2);

commit;
