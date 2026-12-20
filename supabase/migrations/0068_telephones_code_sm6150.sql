-- =====================================================================
-- DFMM · Application Android, outil « Mon téléphone » · Code de plateforme SM6150 · migration 0068
-- Quatrième téléphone relevé par Katana (20/12/2026, docs/appdroid-dfmm.md, section 16 bis) : un Snapdragon 732G
-- annonce la plateforme « sm6150 » (ro.board.platform), comme les Snapdragon 730 et 730G (même famille de puces).
-- La base V1 ne donnait ce code qu'au Snapdragon 675 : un téléphone de cette famille sous Android 11 ou moins
-- (sans le nom exact de la puce) aurait été pris pour un Snapdragon 675.
-- Le code SM6150 est ajouté aux trois puces ; l'outil départage ensuite par la puce graphique (Adreno 612 pour le 675,
-- Adreno 618 pour les 730) puis par la fréquence. Aucune note ne change.
-- =====================================================================
begin;

update public.tel_puces
   set codes = codes || array['SM6150']::text[],
       remarques = concat_ws(' ', nullif(remarques, ''), 'Code SM6150 (plateforme) ajouté le 20/12/2026 d''après un téléphone relevé.')
 where id in ('QC-SD730', 'QC-SD730G', 'QC-SD732G')
   and not ('SM6150' = any(codes));

insert into public.journal (type, objet, decision)
values ('Téléphones', 'Snapdragon 730, 730G et 732G', 'Code SM6150 ajouté (migration 0068).');

commit;
