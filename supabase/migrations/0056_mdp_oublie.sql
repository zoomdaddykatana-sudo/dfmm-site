-- =====================================================================
-- DFMM · Mot de passe oublié en libre-service · migration 0056
-- Demande de Katana du 18/12/2026 : le joueur change lui-même son mot de passe (« Mon compte » > « Mes informations »)
-- et, s'il l'a oublié, demande un lien depuis la page de connexion ; 1 demande par jour.
-- Le lien part par e-mail depuis le Gmail de Katana (même script Google que le code de confirmation,
-- outils/envoi-code-email.gs, type « mdp »). Le lien créé par Katana (Administration > Accès) reste possible.
--   - prive.mdp_oublis : empreinte (SHA-256) de l'adresse et de la connexion, jamais l'adresse elle-même ;
--     lignes de plus de 2 jours supprimées à chaque demande ;
--   - reserver_mdp_oubli (fonction « mdp-oublie » seulement) : limites par adresse, par connexion et pour tout le site ;
--   - 4 réglages (Administration > Paramètres, section Site) ; « mdp_oubli_actif » à non : rien ne part tant que
--     Katana n'a pas recollé le script Google et ne l'a pas mis à oui.
-- Aucune donnée existante n'est modifiée ni supprimée.
-- =====================================================================
begin;

create schema if not exists prive;
create table prive.mdp_oublis (
  id             bigint generated always as identity primary key,
  empreinte      text not null,
  empreinte_ip   text,
  cree_le        timestamptz not null default clock_timestamp()
);
create index mdp_oublis_empreinte on prive.mdp_oublis (empreinte, cree_le);
create index mdp_oublis_ip on prive.mdp_oublis (empreinte_ip, cree_le);
create index mdp_oublis_cree on prive.mdp_oublis (cree_le);
alter table prive.mdp_oublis enable row level security;
revoke all on prive.mdp_oublis from public, anon, authenticated;
grant usage on schema prive to service_role;
grant select, insert, update, delete on prive.mdp_oublis to service_role;

insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('mdp_oubli_actif',     'false', 'booleen', 'Mot de passe oublié : le joueur reçoit lui-même le lien par e-mail',       'Site', 11),
  ('mdp_oubli_par_jour',  '1',     'entier',  'Mot de passe oublié : demandes pour une même adresse en 24 h, au plus',   'Site', 12),
  ('mdp_oubli_par_ip',    '3',     'entier',  'Mot de passe oublié : demandes depuis une même connexion en 24 h, au plus', 'Site', 13),
  ('mdp_oubli_total_jour','20',    'entier',  'Mot de passe oublié : e-mails pour tout le site en 24 h, au plus',        'Site', 14);
update public.parametres set minimum = 1
 where cle in ('mdp_oubli_par_jour', 'mdp_oubli_par_ip', 'mdp_oubli_total_jour');

-- Renvoie : ok, inactif, limite (adresse), limite_ip (connexion), limite_site (tout le site).
-- Une demande refusée n'est pas comptée ; une demande acceptée l'est, même si aucun compte n'a cette adresse
-- (la fonction ne dit jamais au visiteur si un compte existe).
create function public.reserver_mdp_oubli(p_empreinte text, p_empreinte_ip text) returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(public.lire_param('mdp_oubli_actif') #>> '{}', 'false') <> 'true' then return 'inactif'; end if;
  if coalesce(p_empreinte, '') !~ '^[0-9a-f]{64}$' then raise exception 'empreinte invalide'; end if;
  perform pg_advisory_xact_lock(hashtext('mdp_oubli'));
  delete from prive.mdp_oublis where cree_le < clock_timestamp() - interval '2 days';
  if (select count(*) from prive.mdp_oublis where empreinte = p_empreinte and cree_le > clock_timestamp() - interval '24 hours')
     >= public.equipe_param_int('mdp_oubli_par_jour', 1) then return 'limite'; end if;
  if p_empreinte_ip is not null and (select count(*) from prive.mdp_oublis where empreinte_ip = p_empreinte_ip and cree_le > clock_timestamp() - interval '24 hours')
     >= public.equipe_param_int('mdp_oubli_par_ip', 3) then return 'limite_ip'; end if;
  if (select count(*) from prive.mdp_oublis where cree_le > clock_timestamp() - interval '24 hours')
     >= public.equipe_param_int('mdp_oubli_total_jour', 20) then return 'limite_site'; end if;
  insert into prive.mdp_oublis (empreinte, empreinte_ip) values (p_empreinte, p_empreinte_ip);
  return 'ok';
end $$;
revoke all on function public.reserver_mdp_oubli(text, text) from public, anon, authenticated;
grant execute on function public.reserver_mdp_oubli(text, text) to service_role;

commit;
