-- =====================================================================
-- DFMM Community — Migration 0098 : le pseudo Delta Force est affiché partout, « Nom de gamer » devient « Alias »
-- (décision de Katana du 22/12/2026)
--   1. nouvelle colonne membres.alias : le nom choisi à l'inscription (ancien « nom de gamer ») y est gardé ;
--   2. membres.nom_gamer devient le NOM AFFICHÉ : pseudo du compte actif, recopié seul à chaque changement.
--      Toutes les fonctions qui affichent un joueur le lisent déjà : elles suivent sans être réécrites ;
--   3. discussions des clans : les messages déjà envoyés prennent aussi le pseudo actuel ;
--   4. alias ajouté à la liste des joueurs et à la recherche de fondateurs d'un clan.
-- Peut être exécutée deux fois sans dommage. Ne supprime rien.
-- =====================================================================
begin;

-- ---------- 1. Alias ----------
alter table public.membres add column if not exists alias text;
update public.membres set alias = nom_gamer where alias is null;
alter table public.membres alter column alias set not null;

create or replace function public.membre_alias() returns trigger
language plpgsql set search_path = '' as $$
begin new.alias := coalesce(new.alias, new.nom_gamer); return new; end $$;
drop trigger if exists membre_alias on public.membres;
create trigger membre_alias before insert on public.membres for each row execute function public.membre_alias();

-- ---------- 2. Nom affiché = pseudo du compte actif ----------
create or replace function public.nom_suivre_pseudo() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_ps text;
begin
  select c.pseudo into v_ps from public.comptes_jeu c
   where c.membre_id = new.membre_id and c.statut <> 'remplace' and trim(c.pseudo) <> ''
   order by (c.statut = 'actif') desc, c.id limit 1;
  update public.membres set nom_gamer = v_ps where id = new.membre_id and v_ps is not null and nom_gamer <> v_ps;
  return null;
end $$;
drop trigger if exists nom_suivre_pseudo on public.comptes_jeu;
create trigger nom_suivre_pseudo after insert or update of pseudo, statut, membre_id on public.comptes_jeu
  for each row execute function public.nom_suivre_pseudo();

-- ---------- 3. Messages des discussions de clan (jamais ceux d'un compte effacé : nom_publie y est vide) ----------
create or replace function public.disc_suivre_nom() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.discussions_messages set nom_publie = new.nom_gamer
   where membre_id = new.id and nom_publie is not null and nom_publie <> new.nom_gamer;
  return null;
end $$;
drop trigger if exists disc_suivre_nom on public.membres;
create trigger disc_suivre_nom after update of nom_gamer on public.membres
  for each row when (new.nom_gamer is distinct from old.nom_gamer and not new.donnees_effacees)
  execute function public.disc_suivre_nom();

revoke all on function public.membre_alias(), public.nom_suivre_pseudo(), public.disc_suivre_nom() from public, anon, authenticated;

-- ---------- 4. Alias dans la liste des joueurs, la recherche de fondateurs et les messages d'erreur ----------
CREATE OR REPLACE FUNCTION public.liste_joueurs()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_admin boolean := public.est_admin();
begin
  if not v_admin and not exists (select 1 from public.membres
                                  where user_id = (select auth.uid()) and statut = 'actif' and matricule is not null) then
    raise exception 'Liste réservée aux membres inscrits.';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'matricule', m.matricule,
             'nom', m.nom_gamer, 'alias', m.alias,
             'suspendu', public.est_suspendu(m.id, clock_timestamp()),
             'comptes', coalesce((
               select jsonb_agg(jsonb_build_object(
                        'pseudo', c.pseudo,
                        'actif', c.statut = 'actif',
                        'uid', case when m.uid_public then c.uid end)
                      order by (c.statut = 'actif') desc, c.id)
                 from public.comptes_jeu c
                where c.membre_id = m.id and c.statut <> 'remplace'), '[]'::jsonb))
           order by m.matricule)
      from public.membres m
     where m.statut = 'actif' and m.matricule is not null and not m.donnees_effacees), '[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.chercher_creation_clan(p_texte text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(to_jsonb(j)),'[]') from (
    select id,nom_gamer nom,alias,matricule from public.membres
    where public.inscrit_clans() is not null and length(trim(p_texte)) between 1 and 60
      and statut='actif' and matricule is not null and not donnees_effacees and id<>public.inscrit_clans()
      and (strpos(lower(nom_gamer),lower(trim(p_texte)))>0 or strpos(lower(alias),lower(trim(p_texte)))>0 or matricule::text=regexp_replace(trim(p_texte),'^DFMM-','','i'))
    order by nom_gamer limit 20
  ) j
$function$;

CREATE OR REPLACE FUNCTION public.longueurs_textes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_table_name in ('messages', 'messages_litige') then
    perform public.verifier_longueur(new.texte, 'long', 'message');
  elsif tg_table_name = 'sanctions' then
    perform public.verifier_longueur(new.contestation, 'long', 'contestation');
  elsif tg_table_name = 'creneaux' then
    perform public.verifier_longueur(new.motif, 'long', 'motif');
  elsif tg_table_name = 'demandes' then
    perform public.verifier_longueur(new.details->>'pseudo', 'court', 'pseudo');
    perform public.verifier_longueur(new.details->>'pseudo_declare', 'court', 'pseudo');
    perform public.verifier_longueur(new.details->>'uid', 'court', 'UID');
    perform public.verifier_longueur(new.details->>'motif', 'long', 'motif');
  elsif tg_table_name = 'membres' then
    perform public.verifier_longueur(new.nom_gamer, 'court', 'alias');
  elsif tg_table_name = 'membres_prives' then
    perform public.verifier_longueur(new.nom_reel, 'court', 'nom réel');
    perform public.verifier_longueur(new.email, 'court', 'e-mail');
    perform public.verifier_longueur(new.clan, 'court', 'clan');
    perform public.verifier_longueur(new.pays, 'court', 'pays');
    perform public.verifier_longueur(new.facebook, 'long', 'lien Facebook');
  elsif tg_table_name = 'evenements' then
    perform public.verifier_longueur(new.titre, 'court', 'titre');
    perform public.verifier_longueur(new.description, 'long', 'description');
  end if;
  return new;
end $function$;

-- ---------- 5. Rattrapage de tous les membres ----------
update public.membres m set nom_gamer = x.pseudo
  from (select distinct on (c.membre_id) c.membre_id, c.pseudo from public.comptes_jeu c
         where c.statut <> 'remplace' and trim(c.pseudo) <> ''
         order by c.membre_id, (c.statut = 'actif') desc, c.id) x
 where x.membre_id = m.id and m.nom_gamer <> x.pseudo;

commit;
