begin;

insert into public.parametres (cle,valeur,type,libelle,section,ordre) values
  ('clans_actifs','false','booleen','Ouvrir les nouvelles fiches aux inscrits','Clans',1),
  ('clan_creation_min','8','entier','Création · minimum de joueurs','Clans',2),
  ('clan_creation_max_declares','15','entier','Création · maximum de joueurs déclarés','Clans',3),
  ('clan_creation_jours','14','entier','Création · délai en jours','Clans',4),
  ('clan_invitation_jours','14','entier','Invitation · durée en jours','Clans',5),
  ('clan_candidature_jours','30','entier','Candidature · durée en jours','Clans',6),
  ('clan_candidatures_par_jour','5','entier','Candidatures par jour','Clans',7),
  ('clan_delai_depart_h','24','entier','Délai après un départ en heures','Clans',8),
  ('clan_delai_exclusion_h','72','entier','Délai après une exclusion en heures','Clans',9),
  ('clan_dispo_minutes','30','entier','Disponibilité en minutes','Clans',10),
  ('clan_logo_ko','200','entier','Logo · taille maximale en Ko','Clans',11);

-- Un tag composé uniquement de symboles (par exemple ¬) garde sa graphie.
create function public.cle_tag_clan(t text) returns text
language sql immutable strict set search_path = '' as $$
  select coalesce(nullif(regexp_replace(lower(t),'[^[:alnum:]]','','g'),''), t)
$$;

alter table public.clans
  add tag text check (length(tag) between 1 and 24),
  add logo text, add devise text, add description text, add province text,
  add fondation text, add reglement text,
  add liens jsonb not null default '[]',
  add modes jsonb not null default '{"guerre":"non_pratique","extraction":"non_pratique","detonation":"non_pratique"}',
  add recrutement_ouvert boolean not null default true,
  add statut text not null default 'reconnu' check (statut in ('reconnu','archive')),
  add cree_le timestamptz, add modifie_le timestamptz not null default now();
-- Aucun horodatage de validation dans 0053. Ne pas en inventer pour les anciens clans.
alter table public.clans alter cree_le set default now();
create unique index clans_tag on public.clans(public.cle_tag_clan(tag));

alter table public.clan_joueurs
  add role text, add fondateur boolean not null default false, add depuis timestamptz;
update public.clan_joueurs set role = case etat when 'chef' then 'chef' else 'affilie' end
  where etat in ('chef','membre');
alter table public.clan_joueurs add constraint clan_role check (
  case etat when 'chef' then role is not distinct from 'chef'
    when 'membre' then role is not null and role in ('affilie','vice_chef','capitaine','recrue')
    else role is null end);

-- 0053 continue à lire et à écrire etat, y compris lors d'une succession.
create function public.clan_etat_role() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.etat = 'chef' then new.role := 'chef';
  elsif new.etat = 'membre' then
    if new.role is null or new.role = 'chef' then new.role := 'affilie'; end if;
  else new.role := null; new.depuis := null; end if;
  if new.role is not null and (tg_op = 'INSERT' or old.role is null) then new.depuis := now(); end if;
  return new;
end $$;
create trigger clan_etat_role before insert or update of etat on public.clan_joueurs
  for each row execute function public.clan_etat_role();

create table public.clan_historique (
  clan_id bigint not null references public.clans,
  membre_id bigint not null references public.membres,
  modifie_le timestamptz not null default now(),
  champ text not null check (champ in ('nom','tag','logo')), avant text, apres text
);
alter table public.clan_historique enable row level security;
revoke all on public.clan_historique from public, anon, authenticated;
grant select on public.clan_historique to authenticated;
create policy sauvegarde on public.clan_historique for select to authenticated using ((select public.est_admin()));

create function public.inscrit_clans() returns bigint
language sql stable security definer set search_path = '' as $$
  select m.id from public.membres m where m.user_id = auth.uid() and m.matricule is not null
    and m.statut = 'actif' and not m.donnees_effacees and not public.est_suspendu(m.id,now())
    and (public.est_admin() or exists (select from public.parametres where cle='clans_actifs' and valeur='true'))
$$;
create function public.gestion_clan(p_clan bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select from public.clan_joueurs j join public.clans c on c.id=j.clan_id
    where c.id=p_clan and c.statut='reconnu' and j.membre_id=public.inscrit_clans()
      and j.role in ('chef','vice_chef'))
$$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  select 'clans','clans',true,valeur::bigint*1024,array['image/webp']
  from public.parametres where cle='clan_logo_ko';
create function public.limite_logo_clan() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.valeur::bigint < 1 then raise exception 'Taille de logo invalide.'; end if;
  update storage.buckets set file_size_limit=new.valeur::bigint*1024 where id='clans';
  return new;
end $$;
create trigger limite_logo_clan after update of valeur on public.parametres
  for each row when (new.cle='clan_logo_ko') execute function public.limite_logo_clan();

-- Fichiers immuables : pas de remplacement contournant l'historique.
create function public.depot_logo_clan(chemin text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select from public.clans c where c.id::text=split_part(chemin,'/',1)
    and chemin ~ '^[0-9]+/[a-z0-9-]{1,80}\.webp$' and public.gestion_clan(c.id)
    and c.logo is distinct from chemin)
$$;
create policy clans_depot on storage.objects for insert to authenticated
  with check (bucket_id='clans' and public.depot_logo_clan(name));
create policy clans_lecture on storage.objects for select to authenticated
  using (bucket_id='clans' and (public.est_admin() or public.depot_logo_clan(name)));
create policy clans_nettoyage on storage.objects for delete to authenticated
  using (bucket_id='clans' and public.depot_logo_clan(name));

create function public.fiche_clan(p_clan bigint) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(c) || jsonb_build_object('gestion',public.gestion_clan(c.id))
  from public.clans c where c.id=p_clan and c.statut='reconnu' and public.inscrit_clans() is not null
$$;
create function public.tags_clans() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'tag',tag) order by tag),'[]')
  from public.clans where tag is not null and public.inscrit_clans() is not null
$$;

create function public.modifier_clan(p_clan bigint,p_fiche jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  ancien public.clans%rowtype; nouveau public.clans%rowtype;
  auteur bigint := public.inscrit_clans(); admin_id bigint; champ text; changements text;
  chemin text := p_fiche->>'logo'; v_liens jsonb := coalesce(p_fiche->'liens','[]');
  v_modes jsonb := p_fiche->'modes'; v_fondation text;
begin
  select * into ancien from public.clans where id=p_clan for update;
  if not found or not public.gestion_clan(p_clan) then raise exception 'Modification réservée au chef et aux vice-chefs.'; end if;
  v_fondation := coalesce(nullif(trim(p_fiche->>'fondation'),''),to_char(ancien.cree_le at time zone 'Indian/Antananarivo','DD/MM/YYYY'));
  if jsonb_typeof(p_fiche->'nom') is distinct from 'string'
    or jsonb_typeof(p_fiche->'tag') is distinct from 'string'
    or coalesce(p_fiche->>'nom','') !~ '[^[:space:]]' or nullif(trim(p_fiche->>'tag'),'') is null
    or coalesce(v_fondation,'') !~ '[^[:space:]]' or length(v_fondation)>60 or (p_fiche->>'tag') ~ '[[:space:]]'
    then raise exception 'Vérifie le nom, le tag sans espaces et la fondation.'; end if;
  if chemin is null or split_part(chemin,'/',1)<>p_clan::text or chemin !~ '^[0-9]+/[a-z0-9-]{1,80}\.webp$'
    or not exists(select from storage.objects where bucket_id='clans' and name=chemin)
    then raise exception 'Choisis un logo pour ce clan.'; end if;
  if length(p_fiche->>'nom')>60 or length(p_fiche->>'tag')>24 then
    raise exception 'Nom limité à 60 caractères et tag à 24.';
  end if;
  if jsonb_typeof(v_liens) <> 'array' or exists(select from jsonb_array_elements_text(v_liens) l
    where l is null or l !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]\\]*)?$'
      or l ~* '(messenger|[/.]m\.me(/|$)|facebook\.com/(messages|groups/[^/]+/chats)|[/.]msng\.link/)')
    then raise exception 'Indique un lien HTTPS par ligne, sans Messenger.'; end if;
  if v_modes is null or jsonb_typeof(v_modes)<>'object' or not v_modes ?& array['guerre','extraction','detonation']
    or exists(select from jsonb_each_text(v_modes) where key not in ('guerre','extraction','detonation')
      or value is null or value not in ('1','2','3','non_pratique'))
    or exists(select from jsonb_each_text(v_modes) where value<>'non_pratique' group by value having count(*)>1)
    then raise exception 'Choisis une priorité différente pour chaque mode pratiqué.'; end if;
  update public.clans set nom=trim(p_fiche->>'nom'),tag=trim(p_fiche->>'tag'),logo=chemin,
    devise=trim(p_fiche->>'devise'),description=trim(p_fiche->>'description'),province=trim(p_fiche->>'province'),
    fondation=v_fondation,reglement=trim(p_fiche->>'reglement'),liens=v_liens,modes=v_modes,
    recrutement_ouvert=coalesce((p_fiche->>'recrutement_ouvert')::boolean,ancien.recrutement_ouvert),modifie_le=now()
    where id=p_clan returning * into nouveau;
  foreach champ in array array['nom','tag','logo'] loop
    if to_jsonb(ancien)->>champ is distinct from to_jsonb(nouveau)->>champ then
      insert into public.clan_historique(clan_id,membre_id,champ,avant,apres)
        values(p_clan,auteur,champ,to_jsonb(ancien)->>champ,to_jsonb(nouveau)->>champ);
      changements := concat_ws(', ',changements,champ);
    end if;
  end loop;
  if changements is not null then
    select m.id into admin_id from public.admins a join public.membres m using(user_id);
    if admin_id is not null then perform public.notifier(admin_id,'Clan '||nouveau.nom||' ['||nouveau.tag||'] · modification du clan ('||changements||').'); end if;
  end if;
exception when unique_violation then raise exception 'Nom ou tag déjà pris.';
end $$;

revoke all on function public.inscrit_clans(),public.gestion_clan(bigint),public.clan_etat_role(),
  public.limite_logo_clan(),public.depot_logo_clan(text),public.fiche_clan(bigint),public.tags_clans(),
  public.modifier_clan(bigint,jsonb) from public,anon,authenticated;
grant execute on function public.depot_logo_clan(text),public.fiche_clan(bigint),public.tags_clans(),
  public.modifier_clan(bigint,jsonb) to authenticated;
commit;
