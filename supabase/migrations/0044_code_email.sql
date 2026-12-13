-- =====================================================================
-- DFMM · Code de confirmation par e-mail à l'inscription · migration 0044
-- Demande de Katana du 13/12/2026. Choix de Katana : e-mail envoyé depuis son Gmail par un petit script Google
-- (Apps Script, outils/envoi-code-email.gs) ; code envoyé APRÈS l'envoi du formulaire (la demande est créée,
-- puis le joueur confirme son adresse dans « Mon compte ») ; le code Messenger « UV-XXXXXX » est gardé.
--   - membres_prives.email_confirme_le : date de la confirmation (vide = pas confirmée) ; remise à vide si l'adresse change ;
--   - prive.codes_email : empreinte (SHA-256) du code, jamais le code lui-même ; illisible depuis le site ;
--     la ligne est supprimée dès que l'adresse est confirmée ;
--   - preparer_code_email (fonctions « inscription » et « code-email » seulement) : nouveau code à 6 chiffres,
--     limites d'envoi ; confirmer_code_email (le joueur) : essais limités ; etat_code_email (le joueur) : ce qu'il voit ;
--   - 4 réglages (Administration > Paramètres, section Site) ; « code_email_actif » à non : rien ne part tant que
--     Katana n'a pas installé le script et ne l'a pas mis à oui.
-- Aucune donnée existante n'est modifiée ni supprimée (les membres déjà inscrits n'ont pas de code).
-- =====================================================================
begin;

-- ---------- 1. Date de confirmation ----------
alter table public.membres_prives add column email_confirme_le timestamptz;
comment on column public.membres_prives.email_confirme_le is 'Adresse e-mail confirmée par le code envoyé (vide = pas confirmée).';

create function public.membres_prives_email_change() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.email is distinct from old.email then new.email_confirme_le := null; end if;
  return new;
end $$;
create trigger membres_prives_email_change before update of email on public.membres_prives
for each row execute function public.membres_prives_email_change();

-- ---------- 2. Codes (empreintes seulement) ----------
create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;
create table prive.codes_email (
  membre_id  bigint primary key references public.membres(id) on delete cascade,
  empreinte  text not null,
  expire_le  timestamptz not null,
  essais     integer not null default 0,
  envois     timestamptz[] not null default '{}'
);
alter table prive.codes_email enable row level security;
revoke all on prive.codes_email from public, anon, authenticated;
grant usage on schema prive to service_role;
grant select, insert, update, delete on prive.codes_email to service_role;

-- ---------- 3. Réglages ----------
insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('code_email_actif',      'false', 'booleen', 'Inscription : envoyer un code de confirmation par e-mail',              'Site', 7),
  ('code_email_validite_h', '24',    'entier',  'Code de confirmation par e-mail : valable (heures)',                   'Site', 8),
  ('code_email_essais_max', '5',     'entier',  'Code de confirmation par e-mail : essais pour le taper, au plus',      'Site', 9),
  ('code_email_envois_max', '3',     'entier',  'Code de confirmation par e-mail : envois à un même joueur en 24 h, au plus', 'Site', 10);
update public.parametres set minimum = 1
 where cle in ('code_email_validite_h', 'code_email_essais_max', 'code_email_envois_max');

-- Empreinte d'un code (le numéro du membre est mêlé au code).
create function public.empreinte_code_email(p_membre bigint, p_code text) returns text
language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(p_membre::text || ':' || p_code, 'UTF8')), 'hex') $$;

-- ---------- 4. Nouveau code (appelé par les fonctions « inscription » et « code-email ») ----------
-- Renvoie le code EN CLAIR (une seule fois, pour l'e-mail), l'adresse et le nom de gamer ; ou un refus :
-- inactif, sans_dossier, statut (demande déjà traitée), deja_confirme, limite (envois des 24 dernières heures).
create function public.preparer_code_email(p_user uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_m public.membres%rowtype; v_email text; v_conf timestamptz; v_envois timestamptz[]; v_code text;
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
  insert into prive.codes_email (membre_id, empreinte, expire_le, essais, envois)
  values (v_m.id, public.empreinte_code_email(v_m.id, v_code),
          clock_timestamp() + make_interval(hours => public.equipe_param_int('code_email_validite_h', 24)), 0,
          v_envois || clock_timestamp())
  on conflict (membre_id) do update set empreinte = excluded.empreinte, expire_le = excluded.expire_le, essais = 0, envois = excluded.envois;
  return jsonb_build_object('resultat', 'ok', 'code', v_code, 'email', v_email, 'nom_gamer', v_m.nom_gamer,
                            'validite_h', public.equipe_param_int('code_email_validite_h', 24));
end $$;

-- ---------- 5. Confirmation par le joueur ----------
-- Renvoie : ok, deja, sans_code, expire, trop_essais, faux, sans_dossier.
create function public.confirmer_code_email(p_code text) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_m public.membres%rowtype; v_c prive.codes_email%rowtype; v_code text := regexp_replace(coalesce(p_code, ''), '\s', '', 'g');
begin
  select * into v_m from public.membres where user_id = (select auth.uid()) order by id desc limit 1;
  if not found then return 'sans_dossier'; end if;
  if exists (select 1 from public.membres_prives where membre_id = v_m.id and email_confirme_le is not null) then return 'deja'; end if;
  select * into v_c from prive.codes_email where membre_id = v_m.id for update;
  if not found then return 'sans_code'; end if;
  if v_c.essais >= public.equipe_param_int('code_email_essais_max', 5) then return 'trop_essais'; end if;
  if v_c.expire_le < clock_timestamp() then return 'expire'; end if;
  if v_code !~ '^\d{6}$' or public.empreinte_code_email(v_m.id, v_code) <> v_c.empreinte then
    update prive.codes_email set essais = essais + 1 where membre_id = v_m.id;
    return 'faux';
  end if;
  update public.membres_prives set email_confirme_le = clock_timestamp() where membre_id = v_m.id;
  delete from prive.codes_email where membre_id = v_m.id;
  return 'ok';
end $$;

-- ---------- 6. Ce que le joueur voit dans « Mon compte » ----------
create function public.etat_code_email() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_m public.membres%rowtype; v_c prive.codes_email%rowtype; v_conf timestamptz; v_n int;
begin
  select * into v_m from public.membres where user_id = (select auth.uid()) order by id desc limit 1;
  if not found then return jsonb_build_object('actif', false); end if;
  select email_confirme_le into v_conf from public.membres_prives where membre_id = v_m.id;
  select * into v_c from prive.codes_email where membre_id = v_m.id;
  select count(*) into v_n from unnest(coalesce(v_c.envois, '{}')) e where e > clock_timestamp() - interval '24 hours';
  return jsonb_build_object(
    'actif', coalesce(public.lire_param('code_email_actif') #>> '{}', 'false') = 'true',
    'confirme_le', v_conf,
    'code_envoye', v_c.membre_id is not null,
    'expire_le', v_c.expire_le,
    'expire', v_c.expire_le is not null and v_c.expire_le < clock_timestamp(),
    'essais_restants', greatest(public.equipe_param_int('code_email_essais_max', 5) - coalesce(v_c.essais, 0), 0),
    'envois_restants', greatest(public.equipe_param_int('code_email_envois_max', 3) - v_n, 0));
end $$;

revoke all on function public.preparer_code_email(uuid) from public, anon, authenticated;
grant execute on function public.preparer_code_email(uuid) to service_role;
revoke all on function public.confirmer_code_email(text), public.etat_code_email() from public, anon;
grant execute on function public.confirmer_code_email(text), public.etat_code_email() to authenticated;
revoke all on function public.empreinte_code_email(bigint, text) from public, anon, authenticated;
revoke all on function public.membres_prives_email_change() from public, anon, authenticated;

commit;
