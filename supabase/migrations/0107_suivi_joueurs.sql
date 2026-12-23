-- =====================================================================
-- DFMM · Joueurs malagasy : statistiques générales du mode Guerre · migration 0107
-- Décision de Katana du 23/12/2026 (exception à la règle du 22/12/2026, docs/STATISTIQUES-JOUEURS-API.md) :
-- Katana enregistre des UID dans Administration > Résultats > Joueurs malagasy ; la fonction « stats-joueurs »
-- lit chez deltaforceapi.com l'aperçu Guerre, toutes les saisons, et le garde ici.
--   - administration seule : aucune lecture par un membre ni par un visiteur ;
--   - un joueur inscrit est affiché avec le pseudo de son compte (règle de la migration 0097), jamais une copie figée ;
--   - la clé du service est créée par la fonction et rangée dans prive.suivi_cle (rôle serveur seulement).
-- Ne supprime rien. À exécuter UNE fois.
-- =====================================================================
begin;

create table public.suivi_joueurs (
  id          bigint generated always as identity primary key,
  uid         text not null unique check (uid ~ '^[0-9]{5,25}$'),
  pseudo      text,               -- dernier pseudo lu chez le service
  externe_id  uuid,               -- identifiant du joueur chez le service
  niveau      integer,            -- niveau Guerre
  guerre      jsonb,              -- aperçu Guerre, toutes les saisons, tel que rendu par le service
  guerre_le   timestamptz,        -- date de ces chiffres chez le service
  resultat    text check (resultat in ('ok', 'ancien', 'introuvable', 'sans_stats', 'limite', 'cle', 'erreur')),
  essai_le    timestamptz,
  ajoute_le   timestamptz not null default clock_timestamp()
);
alter table public.suivi_joueurs enable row level security;
revoke all on public.suivi_joueurs from public, anon, authenticated;
grant select on public.suivi_joueurs to authenticated;
grant all on public.suivi_joueurs to service_role;
create policy "admin lit" on public.suivi_joueurs for select to authenticated using ((select public.est_admin()));

create table prive.suivi_cle (
  id          boolean primary key default true check (id),
  utilisateur text not null,
  secret      text not null,
  cle         text,
  cree_le     timestamptz not null default clock_timestamp()
);
revoke all on prive.suivi_cle from public, anon, authenticated;

create function public.suivi_verifier_admin() returns void
language plpgsql stable security definer set search_path = ''
as $$ begin if not coalesce((select public.est_admin()), false) then raise exception 'Réservé à l''administrateur.'; end if; end $$;

-- Ajoute une liste d'UID. Rend les nombres d'ajoutés, de déjà présents et la liste des refusés.
create function public.suivi_ajouter(p_uids text[]) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_bons text[]; v_refuses text[]; v_ids bigint[];
begin
  perform public.suivi_verifier_admin();
  if coalesce(cardinality(p_uids), 0) = 0 then raise exception 'Colle au moins un UID.'; end if;
  if cardinality(p_uids) > 200 then raise exception '200 UID au plus à la fois.'; end if;
  select array_agg(distinct u) filter (where u ~ '^[0-9]{5,25}$'), array_agg(distinct u) filter (where u !~ '^[0-9]{5,25}$')
    into v_bons, v_refuses from (select trim(x) as u from unnest(p_uids) x where x is not null) s;
  with a as (insert into public.suivi_joueurs (uid) select unnest(v_bons) on conflict (uid) do nothing returning id)
  select array_agg(id) into v_ids from a;
  if v_ids is not null then
    insert into public.journal (type, objet, decision) values ('Joueurs malagasy', 'Statistiques Guerre', cardinality(v_ids) || ' joueur(s) ajouté(s)');
  end if;
  return jsonb_build_object('ajoutes', to_jsonb(coalesce(v_ids, '{}')), 'deja', coalesce(cardinality(v_bons), 0) - coalesce(cardinality(v_ids), 0),
    'refuses', to_jsonb(coalesce(v_refuses, '{}')));
end $$;

create function public.suivi_retirer(p_id bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.suivi_verifier_admin();
  delete from public.suivi_joueurs where id = p_id;
  if not found then raise exception 'Ce joueur n''est plus dans la liste.'; end if;
  insert into public.journal (type, objet, decision) values ('Joueurs malagasy', 'Statistiques Guerre', '1 joueur retiré');
end $$;

create function public.suivi_liste() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.suivi_verifier_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'uid', s.uid, 'pseudo', coalesce(c.pseudo, s.pseudo), 'matricule', c.matricule,
      'niveau', s.niveau, 'guerre', s.guerre, 'guerre_le', s.guerre_le, 'resultat', s.resultat, 'essai_le', s.essai_le) order by s.id)
    from public.suivi_joueurs s
    left join lateral (select cj.pseudo, m.matricule from public.comptes_jeu cj join public.membres m on m.id = cj.membre_id
                        where cj.uid = s.uid and m.matricule is not null order by (cj.statut = 'actif') desc, cj.id desc limit 1) c on true), '[]');
end $$;

-- Rôle serveur : la clé du service.
create function public.suivi_cle_lire() returns jsonb
language sql stable security definer set search_path = ''
as $$ select jsonb_build_object('utilisateur', utilisateur, 'secret', secret, 'cle', cle) from prive.suivi_cle where id $$;

create function public.suivi_cle_noter(p_utilisateur text, p_secret text, p_cle text) returns void
language sql security definer set search_path = ''
as $$
  insert into prive.suivi_cle (utilisateur, secret, cle) values (p_utilisateur, p_secret, p_cle)
  on conflict (id) do update set utilisateur = excluded.utilisateur, secret = excluded.secret, cle = excluded.cle
$$;

-- Rôle serveur : résultat d'une lecture. Sans nouveaux chiffres, les derniers connus sont gardés.
create function public.suivi_noter(p_id bigint, p_resultat text, p_externe uuid, p_pseudo text, p_niveau integer, p_guerre jsonb) returns void
language sql security definer set search_path = ''
as $$
  update public.suivi_joueurs set resultat = p_resultat, essai_le = clock_timestamp(),
    externe_id = coalesce(p_externe, externe_id), pseudo = coalesce(nullif(p_pseudo, ''), pseudo), niveau = coalesce(p_niveau, niveau),
    guerre = coalesce(p_guerre, guerre), guerre_le = case when p_guerre is null then guerre_le else coalesce((p_guerre ->> 'updatedAt')::timestamptz, clock_timestamp()) end
  where id = p_id
$$;

revoke all on function public.suivi_verifier_admin(), public.suivi_ajouter(text[]), public.suivi_retirer(bigint), public.suivi_liste(),
  public.suivi_cle_lire(), public.suivi_cle_noter(text, text, text), public.suivi_noter(bigint, text, uuid, text, integer, jsonb) from public, anon, authenticated;
grant execute on function public.suivi_ajouter(text[]), public.suivi_retirer(bigint), public.suivi_liste() to authenticated;
grant execute on function public.suivi_cle_lire(), public.suivi_cle_noter(text, text, text), public.suivi_noter(bigint, text, uuid, text, integer, jsonb) to service_role;

commit;
