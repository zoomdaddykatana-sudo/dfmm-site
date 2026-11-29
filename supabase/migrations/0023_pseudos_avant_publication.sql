-- =====================================================================
-- LEAGUE UV — DFMM · Pseudos vérifiés avant la publication d'un classement · migration 0023
-- Décision de Katana du 29/11/2026 (choix 1A, 2 oui, 3 oui) : entre le calcul et la publication,
-- le pseudo du compte actif de chaque joueur en tête (co-lauréats compris) est relu chez volsever.
-- Un pseudo différent remplace l'actuel tout seul (ancien gardé dans l'historique, à sa date),
-- noté au journal, joueur averti par une notification. Le calcul n'appelle jamais volsever.
-- À exécuter UNE fois dans Supabase. Ne supprime rien : ajoute une fonction (rôle serveur seulement),
-- appelée par la fonction « pseudo-volsever » avec { verifier_pseudo_classement: <n° du compte> }.
-- =====================================================================
begin;

create function public.noter_pseudo_classement(p_admin uuid, p_compte bigint, p_resultat text, p_trouve text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare m public.membres%rowtype; c public.comptes_jeu%rowtype; v_mod boolean := false; v_avant text;
begin
  if not exists (select 1 from public.admins where user_id = p_admin) then raise exception 'Accès réservé à l''administrateur.'; end if;
  if p_resultat not in ('trouve', 'introuvable', 'erreur', 'delai', 'quota') then raise exception 'Résultat inconnu.'; end if;
  select * into c from public.comptes_jeu where id = p_compte for update;
  if not found then raise exception 'Compte introuvable.'; end if;
  if c.statut = 'remplace' then raise exception 'Ce compte est remplacé.'; end if;
  select * into m from public.membres where id = c.membre_id;
  if m.matricule is null then raise exception 'Ce compte n''appartient à aucun membre.'; end if;
  v_avant := c.pseudo;
  if p_resultat = 'trouve' and coalesce(trim(p_trouve), '') <> '' then
    v_mod := public.changer_pseudo(c.id, p_trouve);
    insert into public.journal (type, objet, decision, motif, auteur)
    values ('Pseudo', 'DFMM-' || m.matricule,
            case when v_mod then 'Pseudo mis à jour par volsever : ' || v_avant || ' → ' || p_trouve
                 else 'Pseudo vérifié par volsever, inchangé : ' || p_trouve end,
            'Vérification avant la publication d''un classement', p_admin);
    if v_mod then
      perform public.notifier(m.id, 'Votre pseudo est mis à jour d''après votre profil de jeu : ' || p_trouve || '.');
    end if;
  end if;
  return jsonb_build_object('compte', c.id, 'matricule', m.matricule, 'resultat', p_resultat,
                            'avant', v_avant, 'apres', case when v_mod then p_trouve else v_avant end, 'change', v_mod);
end $$;

revoke all on function public.noter_pseudo_classement(uuid, bigint, text, text) from public, anon, authenticated;
grant execute on function public.noter_pseudo_classement(uuid, bigint, text, text) to service_role;

commit;
