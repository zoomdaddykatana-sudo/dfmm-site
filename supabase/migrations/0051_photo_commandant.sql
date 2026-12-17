-- La nomination est explicite, y compris pour un administrateur.
create function public.photo_commandant_autorisee() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.equipe_commandants c
    join public.membres m on m.id = c.membre_id
    where m.user_id = auth.uid() and m.statut = 'actif' and not m.donnees_effacees)
$$;
revoke all on function public.photo_commandant_autorisee() from public, anon;
grant execute on function public.photo_commandant_autorisee() to authenticated;

create or replace function public.choisir_photo_profil(p_photo text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_photo is null then raise exception 'Choisis une photo.' using errcode = '22004'; end if;
  if p_photo = 'commandant' then
    -- Une révocation simultanée doit attendre la fin du choix.
    perform 1 from public.equipe_commandants c join public.membres m on m.id = c.membre_id
      where m.user_id = auth.uid() and m.statut = 'actif' for key share of c;
    if not found then raise exception 'Photo réservée aux commandants.' using errcode = '42501'; end if;
  end if;
  update public.membres set photo_profil = p_photo
    where user_id = auth.uid() and not donnees_effacees;
  if not found then raise exception 'Compte indisponible.'; end if;
end $$;

create function public.remplacer_photo_commandant() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.membres set photo_profil = 'polyvalent'
    where id = old.membre_id and photo_profil = 'commandant';
  return old;
end $$;
revoke all on function public.remplacer_photo_commandant() from public, anon, authenticated;
create trigger photo_fin_commandement after delete on public.equipe_commandants
  for each row execute function public.remplacer_photo_commandant();
