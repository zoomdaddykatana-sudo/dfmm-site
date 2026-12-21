-- Session C. Réserver le numéro avant l'envoi permet de garder le chemin de logo de 0071.
begin;
create table public.clan_dossiers (
  id bigint primary key default nextval('public.clans_id_seq'),
  demandeur bigint not null references public.membres,
  etat text not null default 'brouillon' check (etat in ('brouillon','collecte','examen','refuse','valide','expire')),
  echeance timestamptz, minimum int, existant boolean not null default false,
  motif text check (length(motif)<=500),
  nom text check (length(nom) between 1 and 60), tag text check (length(tag) between 1 and 24),
  logo text check (length(logo)<=105), fondation text check (length(fondation)<=60),
  devise text, description text, province text, reglement text, liens jsonb, modes jsonb,
  recrutement_ouvert boolean, essai text check (essai is null)
);
create trigger clan_limites before insert or update on public.clan_dossiers
  for each row execute function public.clan_limites();
create unique index clan_depot_unique on public.clan_dossiers(demandeur)
  where etat in ('brouillon','collecte','examen');
create table public.clan_dossier_joueurs (
  dossier bigint references public.clan_dossiers, joueur bigint references public.membres,
  fondateur boolean not null, reponse text not null default 'attente' check (reponse in ('attente','oui','non')),
  primary key(dossier,joueur)
);
create index clan_dossier_par_joueur on public.clan_dossier_joueurs(joueur);
alter table public.clan_dossiers enable row level security;
alter table public.clan_dossier_joueurs enable row level security;
revoke all on public.clan_dossiers,public.clan_dossier_joueurs from public,anon,authenticated;
grant select on public.clan_dossiers,public.clan_dossier_joueurs to authenticated;
grant all on public.clan_dossiers,public.clan_dossier_joueurs to service_role;
create policy sauvegarde on public.clan_dossiers for select to authenticated using ((select public.est_admin()));
create policy sauvegarde on public.clan_dossier_joueurs for select to authenticated using ((select public.est_admin()));

-- Même quota et même protection du logo en place que pour les clans reconnus.
create or replace function public.depot_logo_clan(chemin text) returns boolean
language sql stable security definer set search_path='' as $$
  select chemin ~ '^[0-9]+/[a-z0-9-]{1,80}\.webp$' and (
    exists(select from public.clans c where c.id::text=split_part(chemin,'/',1)
      and public.gestion_clan(c.id) and c.logo is distinct from chemin)
    or exists(select from public.clan_dossiers d where d.id::text=split_part(chemin,'/',1)
      and d.demandeur=public.inscrit_clans() and d.etat='brouillon'))
$$;

create function public.clan_libre(p_id bigint) returns boolean
language sql stable set search_path='' as $$
  select not exists(select from public.clan_joueurs where membre_id=p_id and etat<>'banni')
    and not exists(select from public.clan_dossier_joueurs j join public.clan_dossiers d on d.id=j.dossier
      where joueur=p_id and reponse='oui' and (d.etat='examen' or (d.etat='collecte' and echeance>now())))
$$;

-- L'ancien écran ne doit pas pouvoir engager ailleurs un joueur qui a confirmé.
create function public.clan_engagement() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.etat<>'banni' and (tg_op='INSERT' or old.etat='banni') then
    perform pg_advisory_xact_lock(hashtext('clan_creation'));
    if exists(select from public.clan_dossier_joueurs j join public.clan_dossiers d on d.id=j.dossier
      where j.joueur=new.membre_id and j.reponse='oui' and d.id<>new.clan_id
        and (d.etat='examen' or (d.etat='collecte' and d.echeance>now())))
      then raise exception 'Une création de clan est déjà en cours.'; end if;
  end if;
  return new;
end $$;
revoke all on function public.clan_engagement() from public,anon,authenticated;
create trigger clan_engagement before insert or update of etat on public.clan_joueurs
  for each row execute function public.clan_engagement();

-- Les invités ne voient ni la liste des autres réponses, ni le motif privé.
create function public.mes_dossiers_clan(p_admin boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare moi bigint:=public.inscrit_clans();
begin
  if moi is null or (p_admin and not coalesce(public.est_admin(),false)) then raise exception 'Accès refusé.'; end if;
  return jsonb_build_object('moi',moi,'libre',public.clan_libre(moi),'dossiers',coalesce((
    select jsonb_agg(jsonb_build_object('id',d.id,'nom',d.nom,'logo',d.logo,'tag',d.tag,
      'chef',m.nom_gamer,'demandeur',d.demandeur,'existant',d.existant,'minimum',d.minimum,
      'etat',case when d.etat='collecte' and d.echeance<=now() then 'expire' else d.etat end,
      'echeance',d.echeance,'reponse',j.reponse,'fondateur',j.fondateur,
      'exception',d.existant and d.etat='collecte' and n.total=7 and d.echeance>now(),
      'fiche',case when p_admin or d.demandeur=moi then to_jsonb(d) end,
      'joueurs',case when p_admin or d.demandeur=moi then (
        select jsonb_agg(jsonb_build_object('id',x.joueur,'nom',a.nom_gamer,'matricule',a.matricule,
          'fondateur',x.fondateur,'reponse',x.reponse) order by x.joueur=d.demandeur desc,a.nom_gamer)
        from public.clan_dossier_joueurs x join public.membres a on a.id=x.joueur where x.dossier=d.id
      ) end) order by d.id desc)
    from public.clan_dossiers d join public.membres m on m.id=d.demandeur
    left join public.clan_dossier_joueurs j on j.dossier=d.id and j.joueur=moi
    cross join lateral (select count(*) total from public.clan_dossier_joueurs where dossier=d.id and reponse='oui') n
    where d.etat<>'brouillon' and case when p_admin then d.etat='examen' or
      (d.existant and d.etat='collecte' and d.echeance>now() and n.total=7)
      else d.demandeur=moi or (j.reponse='attente' and d.etat in ('collecte','examen','valide')
        and (d.etat<>'collecte' or d.echeance>now())) end
  ),'[]'));
end $$;

create function public.chercher_creation_clan(p_texte text) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(j)),'[]') from (
    select id,nom_gamer nom,matricule from public.membres
    where public.inscrit_clans() is not null and length(trim(p_texte)) between 1 and 60
      and statut='actif' and matricule is not null and not donnees_effacees and id<>public.inscrit_clans()
      and (strpos(lower(nom_gamer),lower(trim(p_texte)))>0 or matricule::text=regexp_replace(trim(p_texte),'^DFMM-','','i'))
    order by nom_gamer limit 20
  ) j
$$;

-- Le titre doit précéder l'affiliation pour clan_retour.
create function public.clan_integrer(d public.clan_dossiers, cible bigint default null) returns void
language plpgsql set search_path='' as $$
declare j record;
begin
  for j in select * from public.clan_dossier_joueurs where dossier=d.id and reponse='oui'
      and (cible is null or joueur=cible) order by joueur loop
    perform from public.membres where id=j.joueur and statut='actif' and matricule is not null
      and not donnees_effacees and not public.est_suspendu(id,now()) for share;
    if not found then raise exception 'Un joueur confirmé est indisponible.'; end if;
    if j.fondateur then insert into public.clan_fondateurs values(d.id,j.joueur); end if;
    insert into public.clan_joueurs(clan_id,membre_id,etat)
      values(d.id,j.joueur,case when j.joueur=d.demandeur then 'chef' else 'membre' end);
  end loop;
end $$;

create function public.creation_clan(p_action text,p_id bigint default null,p_data jsonb default '{}') returns bigint
language plpgsql security definer set search_path='' as $$
declare
  moi bigint:=public.inscrit_clans(); d public.clan_dossiers%rowtype; f jsonb:=p_data->'fiche';
  v_min int; v_max int; jours int; total int; cible bigint; ancien bigint; destinataire bigint;
  liste jsonb:=p_data->'joueurs'; item jsonb; v_motif text:=trim(p_data->>'motif');
begin
  if moi is null then raise exception 'Compte indisponible.'; end if;
  -- Une seule transition à la fois, y compris entre deux dossiers ayant un joueur en commun.
  perform pg_advisory_xact_lock(hashtext('clan_creation'));
  update public.clan_dossiers set etat='expire' where etat='collecte' and echeance<=now();
  select (valeur::text)::int into v_min from public.parametres where cle='clan_creation_min';
  select (valeur::text)::int into v_max from public.parametres where cle='clan_creation_max_declares';
  select (valeur::text)::int into jours from public.parametres where cle='clan_creation_jours';
  if v_min is null or v_min<1 or v_max is null or v_max<v_min or jours is null or jours<1
    then raise exception 'Réglages de création invalides.'; end if;
  if p_action='preparer' then
    if not public.clan_libre(moi) then raise exception 'Tu es déjà engagé.'; end if;
    select * into d from public.clan_dossiers where demandeur=moi and etat='brouillon';
    if not found then insert into public.clan_dossiers(demandeur) values(moi) returning * into d; end if;
    return d.id;
  end if;
  select * into d from public.clan_dossiers where id=p_id for update;
  if not found or d.etat in ('expire','refuse') then raise exception 'Dossier fermé ou introuvable.'; end if;
  if p_action='deposer' and d.demandeur=moi and d.etat='brouillon' then
    if not public.clan_libre(moi) then raise exception 'Tu es déjà engagé.'; end if;
    if coalesce(f->>'nom','') !~ '[^[:space:]]' or coalesce(f->>'tag','') !~ '^[^[:space:]]+$'
      or split_part(f->>'logo','/',1) is distinct from d.id::text
      or not coalesce(public.depot_logo_clan(f->>'logo'),false)
      then raise exception 'Vérifie le nom, le tag et le logo.'; end if;
    perform from storage.objects where bucket_id='clans' and name=f->>'logo' for update;
    if not found then raise exception 'Logo manquant.'; end if;
    if exists(select from public.clans where lower(nom)=lower(trim(f->>'nom'))
      or public.cle_tag_clan(tag)=public.cle_tag_clan(f->>'tag')) then raise exception 'Nom ou tag déjà pris.'; end if;
    if jsonb_typeof(f->'liens') is distinct from 'array' or exists(select from jsonb_array_elements_text(f->'liens') l
      where l is null or l !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]\\]*)?$'
        or l ~* '(messenger|[/.]m\.me(/|$)|facebook\.com/(messages|groups/[^/]+/chats)|[/.]msng\.link/)')
      then raise exception 'Vérifie les liens HTTPS, sans Messenger.'; end if;
    if jsonb_typeof(f->'modes') is distinct from 'object' or not (f->'modes') ?& array['guerre','extraction','detonation']
      or exists(select from jsonb_each_text(f->'modes') where key not in ('guerre','extraction','detonation')
        or value is null or value not in ('1','2','3','non_pratique'))
      or exists(select from jsonb_each_text(f->'modes') where value<>'non_pratique' group by value having count(*)>1)
      then raise exception 'Vérifie les priorités des modes.'; end if;
    if jsonb_typeof(liste) is distinct from 'array' or jsonb_array_length(liste)>v_max
      or jsonb_array_length(liste)<(case when p_data->>'existant'='true' then least(7,v_min) else v_min end)
      then raise exception 'Vérifie le nombre de joueurs.'; end if;
    update public.clan_dossiers set etat='collecte', minimum=v_min, echeance=now()+make_interval(days=>jours),
      existant=coalesce((p_data->>'existant')::boolean,false),nom=trim(f->>'nom'),tag=f->>'tag',logo=f->>'logo',
      fondation=nullif(trim(f->>'fondation'),''),devise=f->>'devise',description=f->>'description',
      province=f->>'province',reglement=f->>'reglement',liens=f->'liens',modes=f->'modes',
      recrutement_ouvert=coalesce((f->>'recrutement_ouvert')::boolean,true)
      where id=d.id returning * into d;
  elsif p_action='remplacer' and d.demandeur=moi and d.etat in ('collecte','examen') then
    ancien:=(p_data->>'ancien')::bigint;
    delete from public.clan_dossier_joueurs where dossier=d.id and joueur=ancien and reponse<>'oui';
    if not found or jsonb_typeof(liste) is distinct from 'array' or jsonb_array_length(liste) is distinct from 1 then raise exception 'Remplacement impossible.'; end if;
  elsif p_action in ('oui','non') and d.etat in ('collecte','examen','valide') then
    if p_action='oui' and not public.clan_libre(moi) then raise exception 'Quitte ton clan ou termine ta demande en cours avant de confirmer.'; end if;
    update public.clan_dossier_joueurs set reponse=p_action where dossier=d.id and joueur=moi and reponse='attente';
    if not found then raise exception 'Aucune confirmation attendue.'; end if;
    if d.etat='valide' and p_action='oui' then
      perform from public.clans where id=d.id and statut='reconnu' for update;
      if not found then raise exception 'Clan indisponible.'; end if;
      perform public.clan_integrer(d,moi);
    end if;
  elsif p_action in ('valider','exception','refuser') and public.est_admin() and
      (d.etat='examen' or (d.existant and d.etat='collecte')) then
    select count(*) into total from public.clan_dossier_joueurs where dossier=d.id and reponse='oui';
    if d.etat='collecte' and total<>7 then raise exception 'Dossier incomplet.'; end if;
    if p_action='refuser' then
      if coalesce(v_motif,'') !~ '[^[:space:]]' or length(v_motif)>500 then raise exception 'Motif obligatoire, 500 caractères au maximum.'; end if;
      update public.clan_dossiers set etat='refuse',motif=v_motif where id=d.id;
    else
      if (p_action='exception')<>(d.etat='collecte') then raise exception 'Vérifie le nombre de confirmations.'; end if;
      insert into public.clans(id,nom,tag,logo,fondation,devise,description,province,reglement,liens,modes,recrutement_ouvert)
        overriding system value values(d.id,d.nom,d.tag,d.logo,coalesce(d.fondation,to_char(now() at time zone 'Indian/Antananarivo','DD/MM/YYYY')),
          d.devise,d.description,d.province,d.reglement,d.liens,d.modes,d.recrutement_ouvert);
      perform public.clan_integrer(d);
      update public.clan_dossiers set etat='valide' where id=d.id;
    end if;
    for destinataire in select joueur from public.clan_dossier_joueurs where dossier=d.id
        and (joueur=d.demandeur or (fondateur and reponse='oui')) loop
      perform public.notifier(destinataire,d.nom||case when p_action='refuser' then ' · Reconnaissance refusée. Motif : '||v_motif
        else ' · Clan reconnu par DFMM.' end);
    end loop;
    return d.id;
  else raise exception 'Action non autorisée.'; end if;

  if p_action in ('deposer','remplacer') then
    for item in select * from jsonb_array_elements(liste) loop
      cible:=(item->>'id')::bigint;
      perform from public.membres where id=cible and matricule is not null and statut='actif' and not donnees_effacees for share;
      if not found or cible=ancien then raise exception 'Choisis un autre inscrit actif.'; end if;
      insert into public.clan_dossier_joueurs values(d.id,cible,coalesce((item->>'fondateur')::boolean,false),
        case when cible=moi then 'oui' else 'attente' end);
      if cible<>moi then perform public.notifier(cible,'Fondation à confirmer · '||d.nom||' · Mon compte → Clans.'); end if;
    end loop;
    if not exists(select from public.clan_dossier_joueurs where dossier=d.id and joueur=moi)
      then raise exception 'Le futur chef doit figurer dans la liste.'; end if;
  end if;
  if d.etat='collecte' and (select count(*) from public.clan_dossier_joueurs where dossier=d.id and reponse='oui')>=d.minimum
    then update public.clan_dossiers set etat='examen' where id=d.id; end if;
  return d.id;
exception when unique_violation then raise exception 'Nom, tag ou joueur déjà engagé ou en double.';
end $$;

revoke all on function public.clan_libre(bigint),public.clan_integrer(public.clan_dossiers,bigint),
  public.creation_clan(text,bigint,jsonb),public.mes_dossiers_clan(boolean),public.chercher_creation_clan(text)
  from public,anon,authenticated;
grant execute on function public.creation_clan(text,bigint,jsonb),public.mes_dossiers_clan(boolean),
  public.chercher_creation_clan(text) to authenticated;
commit;
