-- =====================================================================
-- DFMM Community — Migration 0097 : un pseudo mis à jour l'est partout (règle de Katana du 22/12/2026)
-- Dès que le pseudo Delta Force d'un compte change (relecture quotidienne, bouton « Vérifier le pseudo », déclaration du
-- joueur, demande acceptée, vérification avant classement, relecture de l'équipe nationale), tous les endroits du site
-- qui affichent ce pseudo suivent :
--   1. fiches de l'équipe nationale (effectif, composition, invités) : elles recopient le compte du même UID ;
--   2. dans l'autre sens, un pseudo lu chez volsever pour l'équipe met aussi à jour le compte du joueur ;
--   3. rencontres jouées : pseudo actuel de la fiche (la ligne enregistrée garde celui de la capture, comme preuve) ;
--   4. classements publiés : contenu figé inchangé, le site lit les pseudos actuels avec « pseudos_publies ».
-- Seuls les comptes d'un membre avec matricule comptent : une inscription pas encore approuvée ne change jamais une fiche.
-- À exécuter UNE fois dans Supabase. Ne supprime rien.
-- =====================================================================
begin;

-- ---------- 1. Compte du site → fiche de l'équipe nationale ----------
create function public.equipe_suivre_pseudo(p_uid text) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_ps text; j record;
begin
  select c.pseudo into v_ps from public.comptes_jeu c join public.membres m on m.id = c.membre_id
   where c.uid = p_uid and c.statut <> 'remplace' and m.matricule is not null
   order by (c.statut = 'actif') desc, c.id limit 1;
  if v_ps is null or trim(v_ps) = '' then return; end if;
  for j in select id, pseudo from public.equipe_joueurs where uid = p_uid and pseudo <> v_ps for update loop
    update public.equipe_joueurs set pseudo = v_ps where id = j.id;
    insert into public.equipe_pseudos_historique (joueur_id, ancien, nouveau) values (j.id, j.pseudo, v_ps);
  end loop;
end $$;

create function public.equipe_suivre_compte() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin perform public.equipe_suivre_pseudo(new.uid); return null; end $$;
-- Après « equipe_relier_au_compte » (ordre alphabétique des déclencheurs).
create trigger equipe_suivre_compte after insert or update of pseudo, uid, statut on public.comptes_jeu
  for each row execute function public.equipe_suivre_compte();
-- Fiche créée ou reliée à un UID : elle prend le pseudo du compte.
create trigger equipe_suivre_fiche after insert or update of uid on public.equipe_joueurs
  for each row when (new.uid is not null) execute function public.equipe_suivre_compte();

-- Inscription approuvée (matricule donné) : la fiche suit à partir de ce moment.
create function public.equipe_suivre_membre() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.equipe_suivre_pseudo(c.uid) from public.comptes_jeu c where c.membre_id = new.id and c.statut <> 'remplace';
  return null;
end $$;
create trigger equipe_suivre_membre after update of matricule on public.membres
  for each row when (new.matricule is not null and old.matricule is distinct from new.matricule)
  execute function public.equipe_suivre_membre();

-- ---------- 2. Pseudo lu chez volsever pour l'équipe → compte du site ----------
create function public.pseudo_lu_volsever(p_uid text, p_pseudo text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare c record; v_ps text := trim(coalesce(p_pseudo, ''));
begin
  if v_ps = '' then return false; end if;
  select x.id, x.pseudo, m.id as membre, m.matricule, m.statut into c
    from public.comptes_jeu x join public.membres m on m.id = x.membre_id
   where x.uid = p_uid and x.statut <> 'remplace' and m.matricule is not null
   order by (x.statut = 'actif') desc, x.id limit 1;
  if not found or not public.changer_pseudo(c.id, v_ps) then return false; end if;
  insert into public.journal (type, objet, decision, motif, auteur)
  values ('Pseudo', 'DFMM-' || c.matricule, 'Pseudo mis à jour par volsever : ' || c.pseudo || ' → ' || v_ps,
          'Relecture de l''équipe nationale', null);
  if c.statut = 'actif' then
    perform public.notifier(c.membre, 'Votre pseudo est mis à jour d''après votre profil de jeu : ' || v_ps || '.');
  end if;
  return true;
end $$;

-- Identique à la migration 0034, avec le compte du site mis à jour en même temps.
create or replace function public.equipe_noter_pseudo(p_joueur bigint, p_resultat text, p_pseudo text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_anc text; v_uid text; v_ps text := trim(coalesce(p_pseudo, ''));
begin
  select pseudo, uid into v_anc, v_uid from public.equipe_joueurs where id = p_joueur;
  if not found then return jsonb_build_object('change', false); end if;
  if p_resultat <> 'trouve' or v_ps = '' then return jsonb_build_object('change', false); end if;
  update public.equipe_joueurs set pseudo = v_ps, pseudo_lu_le = clock_timestamp() where id = p_joueur;
  if v_anc is distinct from v_ps then
    insert into public.equipe_pseudos_historique (joueur_id, ancien, nouveau) values (p_joueur, v_anc, v_ps);
  end if;
  perform public.pseudo_lu_volsever(v_uid, v_ps);
  return jsonb_build_object('change', v_anc is distinct from v_ps);
end $$;

-- ---------- 3. Rencontres jouées : pseudo actuel de la fiche ----------
create or replace function public.equipe_rencontre_json(p_match bigint, p_admin boolean) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'resultat', public.equipe_resultat_match(p_match),
    'bilan', (select jsonb_build_object('jouees', count(*) filter (where resultat <> 'non_jouee'),
                       'victoires', count(*) filter (where resultat = 'victoire'), 'defaites', count(*) filter (where resultat = 'defaite'),
                       'nuls', count(*) filter (where resultat = 'nul'),
                       'cachees', count(*) filter (where resultat <> 'non_jouee' and not publiee))
                from public.equipe_resultats where match_id = p_match),
    'manches', coalesce((select jsonb_agg(jsonb_build_object('n', r.manche, 'carte', r.carte, 'joue_le', r.joue_le, 'resultat', r.resultat, 'affiche', r.affiche)
                           || case when p_admin then jsonb_build_object('faction', r.faction, 'publiee', r.publiee) else '{}'::jsonb end order by r.manche)
                         from public.equipe_resultats r where r.match_id = p_match and (p_admin or r.publiee)), '[]'),
    'lignes', coalesce((select jsonb_agg(jsonb_build_object('manche', p.manche, 'joueur_id', p.joueur_id, 'pseudo', coalesce(j.pseudo, p.pseudo),
                           'score', p.score, 'elim', p.elim, 'morts', p.morts, 'assist', p.assist, 'med', p.med, 'ing', p.ing,
                           'obj', p.obj, 'tac', p.tac, 'parti', p.parti) order by p.manche, lower(coalesce(j.pseudo, p.pseudo)))
                         from public.equipe_participations p join public.equipe_resultats r on r.match_id = p.match_id and r.manche = p.manche
                         left join public.equipe_joueurs j on j.id = p.joueur_id
                        where p.match_id = p_match and (p_admin or r.publiee)), '[]'))
$$;

-- ---------- 4. Classements publiés : pseudos actuels des joueurs qui y figurent (compte actif en premier) ----------
-- Lecture publique : ces classements montrent déjà les pseudos de ces joueurs. Aucun UID, aucun autre membre.
create function public.pseudos_publies() returns jsonb
language sql stable security definer set search_path = ''
as $$
  with cites as (
    select distinct x #>> '{}' as mat from public.publications p,
           lateral jsonb_path_query(p.contenu, '$.categories[*].lignes[*].mat') x
  )
  select coalesce(jsonb_object_agg(t.mat, t.pseudos), '{}'::jsonb) from (
    select 'DFMM-' || m.matricule as mat, jsonb_agg(c.pseudo order by (c.statut = 'actif') desc, c.id) as pseudos
      from public.membres m join public.comptes_jeu c on c.membre_id = m.id and c.statut <> 'remplace'
     where m.matricule is not null and not m.donnees_effacees and 'DFMM-' || m.matricule in (select mat from cites)
     group by m.matricule) t
$$;

-- ---------- 5. Droits, puis rattrapage des fiches en retard ----------
revoke all on function public.equipe_suivre_pseudo(text), public.equipe_suivre_compte(), public.equipe_suivre_membre(),
  public.pseudo_lu_volsever(text, text) from public, anon, authenticated;
grant execute on function public.pseudo_lu_volsever(text, text) to service_role;
revoke all on function public.pseudos_publies() from public;
grant execute on function public.pseudos_publies() to anon, authenticated;

do $$ begin perform public.equipe_suivre_pseudo(uid) from public.equipe_joueurs where uid is not null; end $$;

commit;
