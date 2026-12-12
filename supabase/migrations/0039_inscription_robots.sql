-- =====================================================================
-- LEAGUE UV — DFMM · Migration 0039 : inscription et cagnotte contre les robots (lot 3 de l'audit de décembre 2026)
-- Points 3, 4, 8 et 16 du rapport docs/AUDIT-2026-12.md. Pas de CAPTCHA pour l'instant (décision de Katana du 12/12/2026).
--  1. Table « alertes » : Katana est prévenu dans l'Administration quand la limite d'inscriptions de l'heure est
--     atteinte, quand les vérifications volsever du jour sont épuisées, ou quand la limite de déclarations de dons
--     de l'heure est atteinte. Une alerte non vue est complétée (compteur) au lieu d'être répétée.
--     Aucune donnée personnelle dans les alertes.
--  2. reserver_essai_inscription et declarer_don : mêmes règles qu'avant, plus l'alerte.
--  3. simplifier_email : adresse Gmail ramenée à sa forme simple (sans « + … » ni points, domaine gmail.com).
--  4. inscription_doublon : tous les doublons (e-mail, Gmail simplifié, lien Facebook, UID) vérifiés en une fois
--     par la fonction « inscription », APRÈS la réservation d'une place dans la limite de l'heure.
-- À exécuter APRÈS la migration 0038. Compatible avec l'ancienne fonction « inscription » (rien n'est retiré).
-- =====================================================================

-- ---------- 1. Alertes pour Katana ----------
create table public.alertes (
  id          bigint generated always as identity primary key,
  type        text not null check (type in ('inscriptions_limite', 'volsever_quota', 'cagnotte_limite')),
  nombre      int not null default 1,
  cree_le     timestamptz not null default now(),
  dernier_le  timestamptz not null default now(),
  vue_le      timestamptz
);
create index alertes_non_vues on public.alertes (type) where vue_le is null;
alter table public.alertes enable row level security;
create policy "alertes : lecture par l'administrateur" on public.alertes for select to authenticated
  using ((select public.est_admin()));
revoke all on public.alertes from anon, authenticated;
grant select on public.alertes to authenticated;
grant all on public.alertes to service_role;

-- Note une alerte (appelée par les fonctions de la base et par la fonction « inscription »).
create function public.noter_alerte(p_type text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_type not in ('inscriptions_limite', 'volsever_quota', 'cagnotte_limite') then
    raise exception 'Type d''alerte inconnu.';
  end if;
  perform pg_advisory_xact_lock(hashtext('dfmm_alertes'));
  update public.alertes set nombre = nombre + 1, dernier_le = clock_timestamp()
   where type = p_type and vue_le is null;
  if not found then
    insert into public.alertes (type, cree_le, dernier_le) values (p_type, clock_timestamp(), clock_timestamp());
  end if;
  delete from public.alertes where vue_le is not null and vue_le < clock_timestamp() - interval '30 days';
end $$;

-- Katana a vu les alertes : elles disparaissent du tableau de bord.
create function public.marquer_alertes_vues() returns int
language plpgsql security definer set search_path = ''
as $$
declare n int;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  update public.alertes set vue_le = clock_timestamp() where vue_le is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- 2. Limite d'inscriptions de l'heure (migration 0018) + alerte ----------
create or replace function public.reserver_essai_inscription(p_empreinte_ip text) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_max    int  := (public.lire_param('inscriptions_max_heure') #>> '{}')::int;
        v_max_ip int  := (public.lire_param('inscriptions_max_heure_ip') #>> '{}')::int;
        v_ip     text := nullif(trim(coalesce(p_empreinte_ip, '')), '');
begin
  perform pg_advisory_xact_lock(hashtext('dfmm_inscription_essais'));   -- deux envois en même temps : l'un après l'autre
  -- Les empreintes de plus de 24 h sont effacées (le compteur commun garde la ligne, sans empreinte).
  update public.inscription_essais set empreinte_ip = null
   where empreinte_ip is not null and cree_le < clock_timestamp() - interval '24 hours';
  if v_max is null or (select count(*) from public.inscription_essais where cree_le > clock_timestamp() - interval '1 hour') >= v_max then
    perform public.noter_alerte('inscriptions_limite');
    return 'limite';
  end if;
  if v_ip is not null and v_max_ip is not null and (select count(*) from public.inscription_essais
       where empreinte_ip = v_ip and cree_le > clock_timestamp() - interval '1 hour') >= v_max_ip then
    return 'limite_ip';
  end if;
  insert into public.inscription_essais (empreinte_ip) values (v_ip);
  return 'ok';
end $$;

-- ---------- 3. Déclaration de don (migration 0028) + alerte quand la limite de l'heure est atteinte ----------
create or replace function public.declarer_don(p jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_saison public.saisons%rowtype; v_min int; v_montant int; v_ref text; v_nom text; v_anon boolean; v_num text;
        v_paiement timestamptz; v_fin_lots timestamptz; v_fin_grace timestamptz; v_hors boolean := false;
        v_max int; v_max_ip int; v_h json; v_ip text; v_emp text; v_n int; v_membre bigint;
        v_t timestamptz := clock_timestamp();
begin
  if (public.lire_param('cagnotte_ouverte') #>> '{}') is distinct from 'true'
     or coalesce(public.lire_param('cagnotte_numero_mvola') #>> '{}', '') !~ '[0-9]' then
    raise exception 'La cagnotte n''est pas ouverte pour le moment.';
  end if;
  select * into v_saison from public.saisons where active;
  if not found then raise exception 'Aucune saison en cours : la cagnotte est fermée.'; end if;
  -- Montant : entier, au moins le minimum
  v_min := (public.lire_param('cagnotte_minimum') #>> '{}')::int;
  if coalesce(p->>'montant', '') !~ '^\s*[0-9]{1,9}\s*$' then raise exception 'Montant invalide : indiquez un nombre entier d''ariary.'; end if;
  v_montant := trim(p->>'montant')::int;
  if v_montant < v_min then raise exception 'Le don minimum est de % Ar.', v_min; end if;
  -- Référence MVola : chiffres, unique
  v_ref := public.normaliser_reference(p->>'reference');
  if v_ref !~ '^[0-9]{5,30}$' then raise exception 'Référence MVola invalide : recopiez les chiffres de la référence du SMS.'; end if;
  if exists (select 1 from public.contributions where reference = v_ref) then raise exception 'Cette référence MVola a déjà été déclarée.'; end if;
  -- Nom affiché ou « Anonyme »
  v_anon := coalesce(p->>'anonyme', 'false') = 'true';
  v_nom := nullif(trim(regexp_replace(coalesce(p->>'nom', ''), '\s+', ' ', 'g')), '');
  if v_anon then v_nom := null;
  elsif v_nom is null then raise exception 'Indiquez un nom affiché, ou cochez « Anonyme ».';
  elsif char_length(v_nom) > 40 then raise exception 'Nom affiché trop long (40 caractères au plus).';
  end if;
  -- Numéro de l'expéditeur : facultatif
  v_num := nullif(regexp_replace(coalesce(p->>'numero', ''), '[^0-9+]', '', 'g'), '');
  if v_num is not null and v_num !~ '^\+?[0-9]{6,15}$' then raise exception 'Numéro de l''expéditeur invalide.'; end if;
  -- Clôture : après le vendredi 23 h 59, heure du paiement obligatoire pendant le délai de grâce ;
  -- payé après la clôture, ou déclaré après le délai de grâce : don « hors lots », rendu à la communauté.
  v_paiement := public.heure_madagascar(p->>'paiement');
  if v_paiement is not null and v_paiement > v_t + interval '5 minutes' then raise exception 'L''heure du paiement ne peut pas être dans le futur.'; end if;
  select b.fin_lots, b.fin_grace into v_fin_lots, v_fin_grace from public.bornes_cagnotte(v_saison.id) b;
  v_hors := public.don_hors_lots(v_t, v_fin_lots, v_fin_grace, v_paiement);
  -- Limites par heure : pour tout le site, et par connexion (empreinte de l'adresse IP, jamais l'adresse)
  perform pg_advisory_xact_lock(hashtext('dfmm_cagnotte'));
  update public.contributions set empreinte_ip = null
   where empreinte_ip is not null and declare_le < v_t - interval '24 hours';
  v_max := (public.lire_param('cagnotte_max_heure') #>> '{}')::int;
  v_max_ip := (public.lire_param('cagnotte_max_heure_ip') #>> '{}')::int;
  if v_max is null or (select count(*) from public.contributions where not ajout_admin and declare_le > v_t - interval '1 hour') >= v_max then
    raise exception 'Trop de déclarations en ce moment : réessayez dans une heure.';
  end if;
  begin v_h := nullif(current_setting('request.headers', true), '')::json; exception when others then v_h := null; end;
  v_ip := nullif(trim(coalesce(v_h->>'cf-connecting-ip', v_h->>'x-real-ip', split_part(coalesce(v_h->>'x-forwarded-for', ''), ',', 1))), '');
  if v_ip is not null then v_emp := encode(sha256(convert_to('don:' || lower(v_ip), 'UTF8')), 'hex'); end if;
  if v_emp is not null and v_max_ip is not null and (select count(*) from public.contributions
       where empreinte_ip = v_emp and declare_le > v_t - interval '1 hour') >= v_max_ip then
    raise exception 'Trop de déclarations depuis cette connexion : réessayez dans une heure.';
  end if;
  -- Donateur connecté : membre lié (pour la notification)
  select id into v_membre from public.membres where user_id = (select auth.uid());
  update public.cagnotte_compteur set dernier = dernier + 1 where id = 1 returning dernier into v_n;
  begin
    insert into public.contributions (numero, saison_id, montant_declare, reference, numero_expediteur, nom_affiche, anonyme,
                                      paiement_declare, declare_le, hors_lots, membre_id, empreinte_ip)
    values (v_n, v_saison.id, v_montant, v_ref, v_num, v_nom, v_anon, v_paiement, v_t, v_hors, v_membre, v_emp);
  exception when unique_violation then raise exception 'Cette référence MVola a déjà été déclarée.';
  end;
  -- Lot 3 de l'audit : la limite de l'heure vient d'être atteinte (les suivants seront refusés) : Katana est prévenu.
  if (select count(*) from public.contributions where not ajout_admin and declare_le > v_t - interval '1 hour') >= v_max then
    perform public.noter_alerte('cagnotte_limite');
  end if;
  insert into public.journal (type, objet, decision) values ('Cagnotte', 'DON-' || v_n,
    'Don déclaré : ' || v_montant || ' Ar' || case when v_hors then ' (après la clôture : hors lots)' else '' end);
  return jsonb_build_object('code', 'DON-' || v_n, 'hors_lots', v_hors);
end $$;


-- ---------- 4. Adresse Gmail simplifiée ----------
-- « Jean.Rakoto+dfmm@googlemail.com » → « jeanrakoto@gmail.com ». Les autres adresses : en minuscules, sans espaces.
create function public.simplifier_email(p_email text) returns text
language sql immutable set search_path = ''
as $$
  select case
    when e ~ '^[^@]+@(gmail|googlemail)\.com$'
      then replace(split_part(split_part(e, '@', 1), '+', 1), '.', '') || '@gmail.com'
    else e end
  from (select lower(trim(coalesce(p_email, ''))) as e) x
$$;

-- ---------- 5. Doublons d'inscription, en une seule réponse oui / non ----------
-- p_empreintes : empreintes de l'adresse tapée et de sa forme simplifiée ; p_email_simple : forme simplifiée
-- (pour les anciens membres Gmail dont l'empreinte a été calculée sur l'adresse tapée).
create function public.inscription_doublon(p_empreintes text[], p_emp_fb text, p_email_simple text, p_uid text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.membres where empreinte_email = any (p_empreintes) or empreinte_facebook = p_emp_fb)
      or exists (select 1 from public.comptes_jeu where uid = p_uid)
      or (coalesce(p_email_simple, '') like '%@gmail.com' and exists (select 1 from public.membres_prives
            where email ~* '@(gmail|googlemail)\.com\s*$' and public.simplifier_email(email) = p_email_simple))
$$;

-- ---------- 6. Droits ----------
revoke all on function public.noter_alerte(text), public.marquer_alertes_vues(),
  public.inscription_doublon(text[], text, text, text), public.simplifier_email(text) from public, anon, authenticated;
grant execute on function public.noter_alerte(text), public.inscription_doublon(text[], text, text, text),
  public.simplifier_email(text) to service_role;
grant execute on function public.marquer_alertes_vues() to authenticated;
-- reserver_essai_inscription et declarer_don gardent leurs droits (create or replace ne les change pas).
