-- =====================================================================
-- DFMM · Migration 0058 — Mot de passe oublié : un envoi raté ne compte plus (demande de Katana du 19/12/2026)
-- Le 19/12/2026, le script Gmail a refusé des envois : la demande était quand même comptée, le joueur ne
-- pouvait plus redemander de la journée, et un nouvel essai répondait « envoyé » sans rien envoyer.
-- La fonction « mdp-oublie » rend maintenant la place réservée quand l'e-mail n'a pas pu partir.
-- Aucune donnée existante n'est modifiée ni supprimée (hors la place de l'envoi raté).
-- =====================================================================
begin;

-- Retire la demande la plus récente de cette adresse (15 dernières minutes seulement). Renvoie vrai si une ligne est retirée.
create function public.liberer_mdp_oubli(p_empreinte text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare n int;
begin
  if coalesce(p_empreinte, '') !~ '^[0-9a-f]{64}$' then raise exception 'empreinte invalide'; end if;
  delete from prive.mdp_oublis where id = (
    select id from prive.mdp_oublis
     where empreinte = p_empreinte and cree_le > clock_timestamp() - interval '15 minutes'
     order by cree_le desc, id desc limit 1);
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.liberer_mdp_oubli(text) from public, anon, authenticated;
grant execute on function public.liberer_mdp_oubli(text) to service_role;

commit;
