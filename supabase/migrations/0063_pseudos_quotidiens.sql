-- =====================================================================
-- LEAGUE UV — DFMM · Vérification automatique des pseudos chez volsever · migration 0063
-- Demande de Katana du 20/12/2026 (registre docs/A-FAIRE.md) : chaque jour, 10 joueurs relus chez volsever,
-- par ordre de matricule (DFMM-1, DFMM-2, DFMM-3…), puis retour à DFMM-1 à la fin de la liste.
-- Compte relu = compte de jeu actif d'un membre actif (avec matricule). Pseudo différent = remplace l'actuel
-- (ancien gardé dans l'historique, à sa date), noté au journal, joueur averti par une notification
-- (comme la vérification avant publication, migration 0023). UID inconnu chez volsever = noté au journal.
-- Quota volsever partagé (45 par 24 h) : la vérification s'arrête dès qu'il ne reste plus que
-- « pseudos_auto_reserve » appels (gardés pour les inscriptions et les classements) ; volsever muet = arrêt
-- immédiat, au plus « pseudos_auto_essais » essais par jour.
-- Réveil : tâche pg_cron « dfmm-pseudos-auto » toutes les 30 minutes, à partir de « pseudos_auto_heure »
-- (heure de Madagascar) ; elle appelle la fonction « equipe-pseudos » avec le mot de passe de prive.equipe_config.
-- À exécuter UNE fois dans Supabase. Ne supprime rien.
-- =====================================================================
begin;

insert into public.parametres (cle, valeur, type, libelle, section, ordre, minimum) values
  ('pseudos_auto_par_jour', '10', 'entier', 'Pseudos relus automatiquement chaque jour, par ordre de matricule (0 = arrêté)', 'Volsever', 5, 0),
  ('pseudos_auto_heure',    '3',  'entier', 'Heure de Madagascar à partir de laquelle la relecture automatique commence (0 à 23)', 'Volsever', 6, 0),
  ('pseudos_auto_reserve',  '20', 'entier', 'Appels volsever gardés pour les inscriptions et les classements (relecture automatique arrêtée en dessous)', 'Volsever', 7, 0),
  ('pseudos_auto_essais',   '4',  'entier', 'Essais par jour de la relecture automatique (volsever muet ou limite atteinte)', 'Volsever', 8, 1);

-- Où en est la rotation (une seule ligne, rôle serveur seulement).
create table prive.pseudos_auto (
  id                boolean primary key default true check (id),
  curseur_matricule integer not null default 0,   -- dernier matricule relu (0 = début de la liste)
  curseur_compte    bigint  not null default 0,   -- dernier compte relu de ce matricule
  jour              date,                         -- jour de Madagascar des compteurs ci-dessous
  faits             integer not null default 0,   -- comptes relus ce jour-là (trouvés ou introuvables)
  essais            integer not null default 0,   -- réveils de la fonction ce jour-là
  dernier_reveil    timestamptz,
  dernier_bilan     jsonb
);
revoke all on prive.pseudos_auto from public, anon, authenticated;
insert into prive.pseudos_auto default values;

create function public.pseudos_auto_aujourdhui() returns date
language sql stable set search_path = ''
as $$ select (clock_timestamp() at time zone 'Indian/Antananarivo')::date $$;

-- Remet les compteurs à zéro quand le jour de Madagascar change.
create function public.pseudos_auto_ligne() returns prive.pseudos_auto
language plpgsql security definer set search_path = ''
as $$
declare r prive.pseudos_auto%rowtype;
begin
  update prive.pseudos_auto set jour = public.pseudos_auto_aujourdhui(), faits = 0, essais = 0
   where id and jour is distinct from public.pseudos_auto_aujourdhui();
  select * into r from prive.pseudos_auto where id for update;
  return r;
end $$;

-- Comptes à relire maintenant : ceux qui suivent le curseur, par ordre de matricule, puis retour au début.
-- Nombre : ce qui reste du jour, sans entamer la réserve du quota volsever (24 heures glissantes).
create function public.pseudos_auto_liste() returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare r prive.pseudos_auto%rowtype; v_reste int; v_quota int; v_appels int;
begin
  r := public.pseudos_auto_ligne();
  v_reste := public.equipe_param_int('pseudos_auto_par_jour', 10) - r.faits;
  select count(*) into v_appels from public.volsever_appels
   where resultat <> 'quota' and cree_le >= clock_timestamp() - interval '24 hours';
  v_quota := public.equipe_param_int('volsever_max_jour', 45) - public.equipe_param_int('pseudos_auto_reserve', 20) - v_appels;
  v_reste := greatest(0, least(v_reste, v_quota));
  return jsonb_build_object('reste', v_reste, 'liste', coalesce((
    select jsonb_agg(jsonb_build_object('compte', x.id, 'uid', x.uid) order by x.rang)
      from (select c.id, c.uid,
                   row_number() over (order by ((m.matricule, c.id) <= (r.curseur_matricule, r.curseur_compte)), m.matricule, c.id) as rang
              from public.comptes_jeu c join public.membres m on m.id = c.membre_id
             where c.statut = 'actif' and m.statut = 'actif' and m.matricule is not null) x
     where x.rang <= v_reste), '[]'));
end $$;

-- Résultat d'une lecture. Trouvé ou introuvable : le curseur avance et le compte est compté pour le jour.
create function public.pseudos_auto_noter(p_compte bigint, p_resultat text, p_trouve text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare c public.comptes_jeu%rowtype; m public.membres%rowtype; v_mod boolean := false; v_ps text := trim(coalesce(p_trouve, ''));
begin
  if p_resultat not in ('trouve', 'introuvable', 'erreur', 'delai', 'quota') then raise exception 'Résultat inconnu.'; end if;
  select * into c from public.comptes_jeu where id = p_compte for update;
  if not found then raise exception 'Compte introuvable.'; end if;
  select * into m from public.membres where id = c.membre_id;
  if m.matricule is null then raise exception 'Ce compte n''appartient à aucun membre.'; end if;
  if p_resultat not in ('trouve', 'introuvable') or (p_resultat = 'trouve' and v_ps = '') then
    return jsonb_build_object('compte', c.id, 'resultat', p_resultat, 'change', false);
  end if;
  perform public.pseudos_auto_ligne();
  update prive.pseudos_auto set curseur_matricule = m.matricule, curseur_compte = c.id, faits = faits + 1 where id;
  if p_resultat = 'trouve' and c.statut <> 'remplace' then
    v_mod := public.changer_pseudo(c.id, v_ps);
    if v_mod then
      insert into public.journal (type, objet, decision, motif, auteur)
      values ('Pseudo', 'DFMM-' || m.matricule, 'Pseudo mis à jour par volsever : ' || c.pseudo || ' → ' || v_ps,
              'Vérification automatique quotidienne', null);
      perform public.notifier(m.id, 'Votre pseudo est mis à jour d''après votre profil de jeu : ' || v_ps || '.');
    end if;
  elsif p_resultat = 'introuvable' then
    insert into public.journal (type, objet, decision, motif, auteur)
    values ('Pseudo', 'DFMM-' || m.matricule, 'UID introuvable chez volsever, pseudo inchangé : ' || c.pseudo,
            'Vérification automatique quotidienne', null);
  end if;
  return jsonb_build_object('compte', c.id, 'matricule', m.matricule, 'resultat', p_resultat, 'change', v_mod);
end $$;

create function public.pseudos_auto_bilan(p_bilan jsonb) returns void
language sql security definer set search_path = ''
as $$ update prive.pseudos_auto set dernier_bilan = p_bilan where id $$;

-- Base → fonction : réveil toutes les 30 minutes (pg_cron), seulement si la relecture du jour n'est pas finie.
create function public.pseudos_auto_reveil() returns text
language plpgsql security definer set search_path = ''
as $$
declare c prive.equipe_config%rowtype; r prive.pseudos_auto%rowtype;
begin
  select * into c from prive.equipe_config;
  if not found then return 'sans réglage'; end if;
  if public.equipe_param_int('pseudos_auto_par_jour', 10) <= 0 then return 'arrêté'; end if;
  if extract(hour from clock_timestamp() at time zone 'Indian/Antananarivo') < public.equipe_param_int('pseudos_auto_heure', 3) then
    return 'trop tôt';
  end if;
  r := public.pseudos_auto_ligne();
  if r.faits >= public.equipe_param_int('pseudos_auto_par_jour', 10) then return 'déjà fait aujourd''hui'; end if;
  if r.essais >= public.equipe_param_int('pseudos_auto_essais', 4) then return 'essais du jour épuisés'; end if;
  if r.dernier_reveil > clock_timestamp() - interval '20 minutes' then return 'réveil trop récent'; end if;
  if (public.pseudos_auto_liste() ->> 'reste')::int = 0 then return 'réserve du quota atteinte'; end if;
  if not exists (select 1 from public.comptes_jeu cj join public.membres m on m.id = cj.membre_id
                  where cj.statut = 'actif' and m.statut = 'actif' and m.matricule is not null) then
    return 'aucun joueur';
  end if;
  update prive.pseudos_auto set essais = essais + 1, dernier_reveil = clock_timestamp() where id;
  if to_regnamespace('net') is null then return 'pg_net absent'; end if;
  execute 'select net.http_post(url := $1, body := ''{"quotidien":true}''::jsonb, headers := $2, timeout_milliseconds := 120000)'
    using c.url_fonction, jsonb_build_object('Content-Type', 'application/json', 'x-equipe-cle', c.secret);
  return 'fonction appelée';
end $$;

revoke all on function public.pseudos_auto_aujourdhui(), public.pseudos_auto_ligne(), public.pseudos_auto_liste(),
  public.pseudos_auto_noter(bigint, text, text), public.pseudos_auto_bilan(jsonb), public.pseudos_auto_reveil()
  from public, anon, authenticated;
grant execute on function public.pseudos_auto_liste(),
  public.pseudos_auto_noter(bigint, text, text), public.pseudos_auto_bilan(jsonb)
  to service_role;

-- Tâche toutes les 30 minutes (pg_cron, absent de la base locale de test).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dfmm-pseudos-auto', '7,37 * * * *', 'select public.pseudos_auto_reveil()');
  end if;
end $$;

commit;
