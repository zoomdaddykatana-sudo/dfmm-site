-- Contrôle 2 (Claude Code, 21/12/2026), sessions B à E. Rejouable sans effet de bord.
begin;
select pg_advisory_xact_lock(hashtext('clan_creation'));

-- 1. R1 et question 152 : un chef resté seul n'a aucun successeur possible.
-- Sans autre affilié, son départ est permis et le clan vide est archivé par clan_periode.
create or replace function public.clan_successeur(c bigint,j bigint) returns boolean
language sql stable set search_path='' as $$
  select exists(select from public.clan_demandes_direction where clan_id=c and sujet='succession'
      and auteur=j and decision is null and public.clan_eligible(c,cible))
    or not exists(select from public.clan_joueurs x join public.membres m on m.id=x.membre_id
      where x.clan_id=c and x.membre_id<>j and x.role is not null and not m.donnees_effacees)
$$;

-- 2. Session C : un joueur confirmé devenu indisponible (suspendu, inactif, données effacées)
-- ne bloque plus la validation par Katana. Il repasse « en attente » et pourra confirmer plus tard.
-- Le futur chef reste obligatoire, et un joueur qui confirme lui-même doit être disponible.
create or replace function public.clan_integrer(d public.clan_dossiers, cible bigint default null) returns void
language plpgsql set search_path='' as $$
declare j record;
begin
  for j in select * from public.clan_dossier_joueurs where dossier=d.id and reponse='oui'
      and (cible is null or joueur=cible) order by joueur loop
    perform from public.membres where id=j.joueur and statut='actif' and matricule is not null
      and not donnees_effacees and not public.est_suspendu(id,now()) for share;
    if not found then
      if cible is null and j.joueur<>d.demandeur then
        update public.clan_dossier_joueurs set reponse='attente' where dossier=d.id and joueur=j.joueur;
        continue;
      end if;
      raise exception 'Un joueur confirmé est indisponible.';
    end if;
    if j.fondateur then insert into public.clan_fondateurs values(d.id,j.joueur) on conflict do nothing; end if;
    insert into public.clan_joueurs(clan_id,membre_id,etat)
      values(d.id,j.joueur,case when j.joueur=d.demandeur then 'chef' else 'membre' end);
  end loop;
end $$;

-- 3. Fonctions de déclencheur : aucun droit d'exécution pour les comptes.
revoke all on function public.clan_successeur(bigint,bigint),public.clan_integrer(public.clan_dossiers,bigint),
  public.clan_fin_mandat(),public.clan_retour() from public,anon,authenticated;
commit;
