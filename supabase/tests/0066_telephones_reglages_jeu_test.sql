-- Test de la migration 0066 (réglages conseillés avec les noms des options du jeu). Tout est annulé à la fin.
begin;
do $$
begin
  assert (select count(*) from public.tel_reglages) = 12, '1 : toujours 12 réglages';
  assert (select count(*) from public.tel_reglages where verifie) = 12, '2 : noms confirmés';
  assert not exists (select from public.tel_reglages where qualite ~* 'smooth|ultimate|rapporté' or frequence ~* 'niveau moyen'), '3 : plus de noms anglais ni de niveaux relatifs';
  assert (select qualite from public.tel_reglages where id = 'P01') = 'Lisse'
     and (select frequence from public.tel_reglages where id = 'P01') = 'Bas', '4 : économie au plus bas';
  assert (select categorie || '/' || profil from public.tel_reglages where id = 'P11') = 'Excellent/qualite', '5 : catégories et profils inchangés';
  assert not exists (select from public.tel_reglages where frequence ~ '(90|120) FPS' and frequence !~ 'si '), '6 : aucun FPS promis';
end $$;
do $$ begin
  raise exception 'FIN DU TEST : 6 réussi(s) sur 6. Tout est bon. Rien n''a été gardé dans la base (ce message apparaît comme une erreur exprès, pour tout annuler).';
end $$;
rollback;
