-- Test de la migration 0068 (code de plateforme SM6150 ajouté aux Snapdragon 730). Tout est annulé à la fin.
begin;
do $$
begin
  assert (select count(*) from public.tel_puces where 'SM6150' = any(codes)) = 4, '1 : SM6150 sur 4 puces (675, 730, 730G, 732G)';
  assert (select codes from public.tel_puces where id = 'QC-SD732G') @> array['SM7150-AC', 'SM6150'], '2 : ancien code gardé';
  assert (select count(*) from public.tel_puces) = 309, '3 : toujours 309 puces';
  assert (select note_soc from public.tel_puces where id = 'QC-SD732G') = 41 and (select note_soc from public.tel_puces where id = 'QC-SD675') = 36, '4 : notes inchangées';
  assert (select count(*) from public.tel_puces t, unnest(t.codes) c where c = 'SM6150' group by t.id having count(*) > 1 limit 1) is null, '5 : aucun doublon de code';
  assert exists (select from public.journal where type = 'Téléphones' and decision like '%0068%'), '6 : noté au journal';
end $$;
do $$ begin
  raise exception 'FIN DU TEST : 6 réussi(s) sur 6. Tout est bon. Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).';
end $$;
rollback;
