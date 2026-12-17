-- =====================================================================
-- DFMM · Bouton « Confirmer mon adresse » dans l'e-mail de confirmation · migration 0052
-- Demande de Katana du 17/12/2026 : plus simple que de recopier un code. L'e-mail contient un bouton (lien)
-- qui confirme l'adresse en un clic, même sans être connecté. Le code à 6 chiffres reste en secours
-- (tapé dans « Mon compte », comme avant).
--   - prive.codes_email.empreinte_lien : empreinte (SHA-256) du lien, jamais le lien lui-même ;
--   - preparer_code_email renvoie aussi « lien » (64 caractères aléatoires, une seule fois, pour l'e-mail) ;
--   - confirmer_email_lien (visiteur ou membre) : confirme l'adresse si le lien est bon et pas expiré.
-- Le lien a la même durée que le code ; il ne marche qu'une fois (la ligne est supprimée après confirmation).
-- Aucune donnée existante n'est modifiée ni supprimée.
-- =====================================================================
begin;

alter table prive.codes_email add column empreinte_lien text;
create unique index codes_email_empreinte_lien on prive.codes_email (empreinte_lien);

create or replace function public.preparer_code_email(p_user uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_m public.membres%rowtype; v_email text; v_conf timestamptz; v_envois timestamptz[]; v_code text; v_lien text;
begin
  if coalesce(public.lire_param('code_email_actif') #>> '{}', 'false') <> 'true' then return jsonb_build_object('resultat', 'inactif'); end if;
  select * into v_m from public.membres where user_id = p_user order by id desc limit 1 for update;
  if not found then return jsonb_build_object('resultat', 'sans_dossier'); end if;
  if v_m.statut not in ('en_attente', 'precisions') then return jsonb_build_object('resultat', 'statut'); end if;
  select email, email_confirme_le into v_email, v_conf from public.membres_prives where membre_id = v_m.id;
  if coalesce(v_email, '') = '' then return jsonb_build_object('resultat', 'sans_dossier'); end if;
  if v_conf is not null then return jsonb_build_object('resultat', 'deja_confirme'); end if;
  select coalesce(array_agg(e order by e), '{}') into v_envois
    from prive.codes_email c, unnest(c.envois) e
   where c.membre_id = v_m.id and e > clock_timestamp() - interval '24 hours';
  if cardinality(v_envois) >= public.equipe_param_int('code_email_envois_max', 3) then
    return jsonb_build_object('resultat', 'limite', 'prochain', v_envois[1] + interval '24 hours');
  end if;
  v_code := lpad(((('x' || left(replace(gen_random_uuid()::text, '-', ''), 8))::bit(32)::bigint) % 1000000)::text, 6, '0');
  v_lien := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into prive.codes_email (membre_id, empreinte, empreinte_lien, expire_le, essais, envois)
  values (v_m.id, public.empreinte_code_email(v_m.id, v_code), encode(sha256(convert_to(v_lien, 'UTF8')), 'hex'),
          clock_timestamp() + make_interval(hours => public.equipe_param_int('code_email_validite_h', 24)), 0,
          v_envois || clock_timestamp())
  on conflict (membre_id) do update set empreinte = excluded.empreinte, empreinte_lien = excluded.empreinte_lien,
    expire_le = excluded.expire_le, essais = 0, envois = excluded.envois;
  return jsonb_build_object('resultat', 'ok', 'code', v_code, 'lien', v_lien, 'email', v_email, 'nom_gamer', v_m.nom_gamer,
                            'validite_h', public.equipe_param_int('code_email_validite_h', 24));
end $$;

-- Renvoie : ok, expire, inconnu (lien faux, déjà utilisé ou remplacé par un e-mail plus récent).
create function public.confirmer_email_lien(p_lien text) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_c prive.codes_email%rowtype; v_l text := lower(btrim(coalesce(p_lien, '')));
begin
  if v_l !~ '^[0-9a-f]{64}$' then return 'inconnu'; end if;
  select * into v_c from prive.codes_email where empreinte_lien = encode(sha256(convert_to(v_l, 'UTF8')), 'hex') for update;
  if not found then return 'inconnu'; end if;
  if v_c.expire_le < clock_timestamp() then return 'expire'; end if;
  update public.membres_prives set email_confirme_le = clock_timestamp() where membre_id = v_c.membre_id and email_confirme_le is null;
  delete from prive.codes_email where membre_id = v_c.membre_id;
  return 'ok';
end $$;

revoke all on function public.preparer_code_email(uuid) from public, anon, authenticated;
grant execute on function public.preparer_code_email(uuid) to service_role;
revoke all on function public.confirmer_email_lien(text) from public;
grant execute on function public.confirmer_email_lien(text) to anon, authenticated, service_role;

commit;
