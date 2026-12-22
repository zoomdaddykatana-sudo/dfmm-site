-- =====================================================================
-- DFMM Community · Migration 0092 : deux dons séparés (décision de Katana du 22/12/2026)
--  - « ligue » : cagnotte LEAGUE UV, qui finance les lots des gagnants (règles de 0028 inchangées) ;
--  - « communaute » : soutien à l'organisation et à l'administration, utilisation libre par l'administration, toute l'année.
-- Un don à la communauté est toujours « hors lots » (contrainte) : il n'entre jamais dans le total ni dans les lots.
-- En public : son code et le nom choisi, jamais son montant. Les dons déjà reçus restent à la LEAGUE UV.
-- Ne supprime rien : 1 colonne, 4 fonctions remplacées à l'identique sauf ce choix (droits gardés).
-- =====================================================================
begin;

alter table public.contributions
  add column pour text not null default 'ligue' check (pour in ('ligue', 'communaute')),
  add constraint contributions_communaute_hors_lots check (pour = 'ligue' or hors_lots);

create or replace function public.declarer_don(p jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_saison public.saisons%rowtype; v_min int; v_montant int; v_ref text; v_nom text; v_anon boolean; v_num text;
        v_paiement timestamptz; v_fin_lots timestamptz; v_fin_grace timestamptz; v_hors boolean := false;
        v_max int; v_max_ip int; v_h json; v_ip text; v_emp text; v_n int; v_membre bigint;
        v_t timestamptz := clock_timestamp(); v_pour text := coalesce(nullif(trim(p->>'pour'), ''), 'ligue');
begin
  if (public.lire_param('cagnotte_ouverte') #>> '{}') is distinct from 'true'
     or coalesce(public.lire_param('cagnotte_numero_mvola') #>> '{}', '') !~ '[0-9]' then
    raise exception 'La cagnotte n''est pas ouverte pour le moment.';
  end if;
  if v_pour not in ('ligue', 'communaute') then raise exception 'Choisissez le don : LEAGUE UV ou communauté.'; end if;
  select * into v_saison from public.saisons where active;
  -- Don à la communauté : possible toute l'année, rangé avec la dernière saison (pour l'effacement des données privées).
  if not found and v_pour = 'communaute' then select * into v_saison from public.saisons order by debut desc limit 1; end if;
  if v_saison.id is null then raise exception 'Aucune saison en cours : la cagnotte est fermée.'; end if;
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
  v_hors := v_pour = 'communaute' or public.don_hors_lots(v_t, v_fin_lots, v_fin_grace, v_paiement);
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
                                      paiement_declare, declare_le, hors_lots, membre_id, empreinte_ip, pour)
    values (v_n, v_saison.id, v_montant, v_ref, v_num, v_nom, v_anon, v_paiement, v_t, v_hors, v_membre, v_emp, v_pour);
  exception when unique_violation then raise exception 'Cette référence MVola a déjà été déclarée.';
  end;
  -- Lot 3 de l'audit : la limite de l'heure vient d'être atteinte (les suivants seront refusés) : Katana est prévenu.
  if (select count(*) from public.contributions where not ajout_admin and declare_le > v_t - interval '1 hour') >= v_max then
    perform public.noter_alerte('cagnotte_limite');
  end if;
  insert into public.journal (type, objet, decision) values ('Cagnotte', 'DON-' || v_n,
    'Don déclaré : ' || v_montant || ' Ar' || case when v_pour = 'communaute' then ' (communauté)' when v_hors then ' (après la clôture : hors lots)' else '' end);
  return jsonb_build_object('code', 'DON-' || v_n, 'hors_lots', v_hors, 'pour', v_pour);
end $$;

create or replace function public.confirmer_don(p_id bigint, p_montant int, p_paiement text) returns void
language plpgsql security definer set search_path = ''
as $$
declare c public.contributions%rowtype; v_paiement timestamptz; v_fin timestamptz; v_grace timestamptz; v_hors boolean;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  select * into c from public.contributions where id = p_id for update;
  if not found then raise exception 'Don introuvable.'; end if;
  if c.statut <> 'declaree' then raise exception 'Ce don n''est plus en attente.'; end if;
  if p_montant is null or p_montant <= 0 then raise exception 'Indiquez le montant lu sur le SMS MVola.'; end if;
  v_paiement := public.heure_madagascar(p_paiement);
  if v_paiement is null then raise exception 'Indiquez l''heure du paiement lue sur le SMS MVola.'; end if;
  if v_paiement > clock_timestamp() + interval '5 minutes' then raise exception 'L''heure du paiement ne peut pas être dans le futur.'; end if;
  select b.fin_lots, b.fin_grace into v_fin, v_grace from public.bornes_cagnotte(c.saison_id) b;
  -- Hors lots : payé après la clôture (le SMS fait foi), ou déclaré après la fin du délai de grâce.
  -- Don à la communauté : jamais compté pour les lots.
  v_hors := c.pour = 'communaute' or v_paiement >= v_fin or (not c.ajout_admin and c.declare_le >= v_grace);
  update public.contributions set statut = 'confirmee', montant_confirme = p_montant, paiement_le = v_paiement,
         confirme_le = clock_timestamp(), traite_le = clock_timestamp(), hors_lots = v_hors
   where id = c.id;
  if c.membre_id is not null then
    insert into public.notifications (membre_id, texte) values (c.membre_id, 'Votre don DON-' || c.numero || ' (' || p_montant || ' Ar) a été vérifié. Merci !'
      || case when c.pour = 'communaute' then ' Il soutient l''organisation et l''administration de DFMM Community.' when v_hors then ' Payé après la clôture, il est rendu à la communauté (hors lots).' else '' end);
  end if;
  insert into public.journal (type, objet, decision) values ('Cagnotte', 'DON-' || c.numero,
    'Don confirmé : ' || p_montant || ' Ar' || case when c.montant_declare is distinct from p_montant then ' (déclaré : ' || coalesce(c.montant_declare::text, '—') || ' Ar)' else '' end
    || case when c.pour = 'communaute' then ', communauté' when v_hors then ', hors lots' else '' end);
end $$;

create or replace function public.ajouter_don(p jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_saison bigint; v_montant int; v_ref text; v_nom text; v_paiement timestamptz; v_fin timestamptz; v_hors boolean; v_n int;
        v_pour text := coalesce(nullif(trim(p->>'pour'), ''), 'ligue');
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  if v_pour not in ('ligue', 'communaute') then raise exception 'Choisissez le don : LEAGUE UV ou communauté.'; end if;
  select id into v_saison from public.saisons where active;
  if v_saison is null and v_pour = 'communaute' then select id into v_saison from public.saisons order by debut desc limit 1; end if;
  if v_saison is null then raise exception 'Aucune saison active.'; end if;
  if coalesce(p->>'montant', '') !~ '^\s*[0-9]{1,9}\s*$' or trim(p->>'montant')::int <= 0 then raise exception 'Montant invalide.'; end if;
  v_montant := trim(p->>'montant')::int;
  v_ref := public.normaliser_reference(p->>'reference');
  if v_ref !~ '^[0-9]{5,30}$' then raise exception 'Référence MVola invalide : chiffres seulement.'; end if;
  if exists (select 1 from public.contributions where reference = v_ref) then raise exception 'Cette référence MVola est déjà enregistrée.'; end if;
  v_paiement := public.heure_madagascar(p->>'paiement');
  if v_paiement is null then raise exception 'Indiquez l''heure du paiement lue sur le SMS MVola.'; end if;
  if v_paiement > clock_timestamp() + interval '5 minutes' then raise exception 'L''heure du paiement ne peut pas être dans le futur.'; end if;
  v_nom := nullif(trim(regexp_replace(coalesce(p->>'nom', ''), '\s+', ' ', 'g')), '');
  if char_length(v_nom) > 40 then raise exception 'Nom affiché trop long (40 caractères au plus).'; end if;
  select b.fin_lots into v_fin from public.bornes_cagnotte(v_saison) b;
  v_hors := v_pour = 'communaute' or v_paiement >= v_fin;
  update public.cagnotte_compteur set dernier = dernier + 1 where id = 1 returning dernier into v_n;
  insert into public.contributions (numero, saison_id, montant_confirme, reference, nom_affiche, anonyme, paiement_le,
                                    confirme_le, traite_le, statut, hors_lots, ajout_admin, pour)
  values (v_n, v_saison, v_montant, v_ref, v_nom, v_nom is null, v_paiement, clock_timestamp(), clock_timestamp(), 'confirmee', v_hors, true, v_pour);
  insert into public.journal (type, objet, decision) values ('Cagnotte', 'DON-' || v_n,
    'Don non déclaré ajouté depuis le SMS : ' || v_montant || ' Ar' || case when v_pour = 'communaute' then ', communauté' when v_hors then ', hors lots' else '' end);
  return 'DON-' || v_n;
end $$;

create or replace function public.cagnotte_publique() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare s public.saisons%rowtype; v_fin_lots timestamptz; v_fin_grace timestamptz; v_soutiens jsonb;
begin
  -- Dons à la communauté : code et nom choisi, jamais le montant ni un total (choix de Katana du 22/12/2026).
  select coalesce(jsonb_agg(jsonb_build_object('code', 'DON-' || x.numero, 'nom', case when x.anonyme then null else x.nom_affiche end)
                            order by x.confirme_le desc, x.numero desc), '[]'::jsonb) into v_soutiens
    from (select * from public.contributions where pour = 'communaute' and statut = 'confirmee' order by confirme_le desc, numero desc limit 200) x;
  select * into s from public.saisons where active;
  if not found then return jsonb_build_object('saison', null, 'soutiens', v_soutiens); end if;
  select b.fin_lots, b.fin_grace into v_fin_lots, v_fin_grace from public.bornes_cagnotte(s.id) b;
  return jsonb_build_object(
    'soutiens', v_soutiens,
    'saison', jsonb_build_object('id', s.id, 'nom', s.nom, 'fin', s.fin, 'fin_confirmee', s.fin_confirmee),
    'fin_lots', v_fin_lots, 'fin_grace', v_fin_grace,
    'total', (select coalesce(sum(montant_confirme), 0) from public.contributions where saison_id = s.id and pour = 'ligue' and statut = 'confirmee' and not hors_lots),
    'hors_lots', (select coalesce(sum(montant_confirme), 0) from public.contributions where saison_id = s.id and pour = 'ligue' and statut = 'confirmee' and hors_lots),
    'non_attribues', (select count(*) from public.lots where saison_id = s.id and confirme and attribue_le is not null and beneficiaire_id is null),
    'contributeurs', coalesce((select jsonb_agg(jsonb_build_object('code', 'DON-' || numero, 'nom', case when anonyme then null else nom_affiche end,
                                                                   'montant', montant_confirme, 'hors_lots', hors_lots) order by confirme_le desc, numero desc)
                                 from public.contributions where saison_id = s.id and pour = 'ligue' and statut = 'confirmee'), '[]'::jsonb));
end $$;

commit;
