-- =====================================================================
-- LEAGUE UV — DFMM · Cagnotte / Don, version 1 (vérification manuelle des dons MVola) · migration 0028
-- Référence : « LEAGUE UV — Note de conception Cagnotte » (29/11/2026) et réponses de Katana du 29/11/2026 :
--  - paiement fait après la clôture : déclaration acceptée, don compté « hors lots », rendu à la communauté ;
--  - saison finie un vendredi : classement final le dimanche 2 jours après, à partir de 18 h (réglage) ;
--  - fin de saison non confirmée : texte d'attente (case « fin officielle » de la saison, déjà existante).
-- Jamais en public : référence MVola, numéro de l'expéditeur, nom réel. Les visiteurs n'écrivent jamais
-- directement dans la table : tout passe par des fonctions. Version 2 (paiement automatique) : rien,
-- sauf la colonne « source » (« manuel » ; « api » réservé).
-- Le numéro MVola de DFMM n'est PAS ici : Katana le saisit lui-même (Administration > Paramètres > Cagnotte).
-- La cagnotte reste fermée (réglage « cagnotte_ouverte » à non) tant que Katana ne l'ouvre pas.
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- Ne supprime rien : ajoute 10 réglages, 2 tables et 12 fonctions. Titres et lots : le site appelle
-- synchroniser_lots_cagnotte (lots débloqués → lots « confirmés ») avant d'afficher et d'enregistrer l'attribution.
-- =====================================================================
begin;

-- ---------- Réglages (Administration > Paramètres) ----------
insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('cagnotte_ouverte',              'false', 'booleen', 'Cagnotte ouverte (bouton « Faire un don » et page Cagnotte / Don visibles)', 'Cagnotte', 1),
  ('cagnotte_numero_mvola',         '""',    'texte',   'Numéro MVola de DFMM (affiché aux donateurs)', 'Cagnotte', 2),
  ('cagnotte_valeur_lot',           '35000', 'entier',  'Valeur d''un lot (1 Pass Deluxe), en Ar', 'Cagnotte', 3),
  ('cagnotte_minimum',              '500',   'entier',  'Don minimum, en Ar', 'Cagnotte', 4),
  ('cagnotte_delai_verification_h', '48',    'entier',  'Délai de vérification affiché aux donateurs (h)', 'Cagnotte', 5),
  ('cagnotte_grace_heure',          '"12:00"', 'heure', 'Fin du délai de grâce, le samedi après la clôture (paiement fait avant la clôture)', 'Cagnotte', 6),
  ('cagnotte_max_heure',            '30',    'entier',  'Déclarations de dons par heure, pour tout le site, au plus', 'Cagnotte', 7),
  ('cagnotte_max_heure_ip',         '5',     'entier',  'Déclarations de dons par heure depuis une même connexion (adresse IP), au plus', 'Cagnotte', 8),
  ('cagnotte_contributeurs_page',   '10',    'entier',  'Contributeurs affichés avant « Voir plus »', 'Cagnotte', 9),
  ('publication_finale_vendredi_heure', '"18:00"', 'heure', 'Saison finie un vendredi : classement final publiable le dimanche à partir de', 'Classements', 6);

-- ---------- Compteur des codes DON-n (jamais réutilisé, une seule ligne) ----------
create table public.cagnotte_compteur (
  id      int primary key check (id = 1),
  dernier int not null default 0 check (dernier >= 0)
);
insert into public.cagnotte_compteur (id, dernier) values (1, 0);

-- ---------- Contributions ----------
create table public.contributions (
  id                  bigint generated always as identity primary key,
  numero              int not null unique check (numero > 0),          -- code public DON-n
  saison_id           bigint not null references public.saisons(id),
  montant_declare     int check (montant_declare > 0),                 -- vide pour un don ajouté par Katana
  montant_confirme    int check (montant_confirme > 0),                -- lu sur le SMS MVola : fait foi
  reference           text unique check (reference ~ '^[0-9]{5,30}$'),  -- privée ; effacée après le classement final
  numero_expediteur   text check (numero_expediteur ~ '^\+?[0-9]{6,15}$'), -- privé, facultatif ; effacé après le classement final
  nom_affiche         text check (char_length(nom_affiche) between 1 and 40),
  anonyme             boolean not null default false,
  paiement_declare    timestamptz,                                     -- heure du paiement donnée par le donateur
  paiement_le         timestamptz,                                     -- heure du paiement lue sur le SMS par Katana
  declare_le          timestamptz not null default clock_timestamp(),
  confirme_le         timestamptz,
  traite_le           timestamptz,
  statut              text not null default 'declaree' check (statut in ('declaree', 'confirmee', 'refusee', 'remboursee')),
  motif               text,                                            -- refus ou remboursement
  hors_lots           boolean not null default false,                  -- payé après la clôture : rendu à la communauté
  ajout_admin         boolean not null default false,                  -- don non déclaré, ajouté par Katana depuis son SMS
  membre_id           bigint references public.membres(id),            -- donateur connecté (facultatif)
  source              text not null default 'manuel' check (source in ('manuel', 'api')),
  empreinte_ip        text,                                            -- pour la limite par connexion ; effacée au bout de 24 h
  donnees_effacees_le timestamptz,
  check (anonyme or nom_affiche is not null),
  check (statut = 'declaree' or statut = 'refusee' or (montant_confirme is not null and paiement_le is not null))
);
create index contributions_saison on public.contributions (saison_id, statut);
create index contributions_declare on public.contributions (declare_le) where not ajout_admin;

-- ---------- Outils internes ----------
-- Bornes de la cagnotte d'une saison, en instants : « fin_lots » = samedi 0 h (Madagascar) après le vendredi de
-- clôture (premier vendredi à partir de la date de fin) ; « fin_grace » = ce samedi à « cagnotte_grace_heure ».
create function public.bornes_cagnotte(p_saison bigint, out fin_lots timestamptz, out fin_grace timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare v_fin date; v_ven date;
begin
  select fin into v_fin from public.saisons where id = p_saison;
  if v_fin is null then raise exception 'Saison introuvable.'; end if;
  v_ven := v_fin + ((5 - extract(dow from v_fin)::int + 7) % 7);
  fin_lots := ((v_ven + 1)::timestamp) at time zone 'Indian/Antananarivo';
  fin_grace := ((v_ven + 1)::timestamp + (public.lire_param('cagnotte_grace_heure') #>> '{}')::time) at time zone 'Indian/Antananarivo';
end $$;

-- Heure saisie « AAAA-MM-JJTHH:MM » (heure de Madagascar) → instant ; vide → null.
create function public.heure_madagascar(p text) returns timestamptz
language plpgsql stable set search_path = ''
as $$
begin
  if nullif(trim(coalesce(p, '')), '') is null then return null; end if;
  if trim(p) !~ '^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}$' then raise exception 'Heure du paiement invalide (date et heure attendues).'; end if;
  return (replace(trim(p), 'T', ' ')::timestamp) at time zone 'Indian/Antananarivo';
exception when invalid_datetime_format or datetime_field_overflow then
  raise exception 'Heure du paiement invalide (date et heure attendues).';
end $$;

create function public.normaliser_reference(p text) returns text
language sql immutable set search_path = ''
as $$ select regexp_replace(normalize(coalesce(p, ''), NFKC), '[\s\u200B-\u200D\u2060\uFEFF]', '', 'g') $$;

-- Lots débloqués par la cagnotte → lots « confirmés » de la saison (onglet Titres et lots), dans l'ordre officiel.
create function public.synchroniser_lots_cagnotte(p_saison bigint) returns int
language plpgsql security definer set search_path = ''
as $$
declare v_cats text[] := array['most_elim', 'most_med', 'most_ing', 'most_obj', 'most_tac', 'best_surv',
                               'best_elim', 'best_med', 'best_ing', 'best_obj', 'best_tac'];
        v_total bigint; v_val int := (public.lire_param('cagnotte_valeur_lot') #>> '{}')::int; n int; i int;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  if v_val is null or v_val <= 0 then raise exception 'Réglage « valeur d''un lot » invalide.'; end if;
  select coalesce(sum(montant_confirme), 0) into v_total from public.contributions
   where saison_id = p_saison and statut = 'confirmee' and not hors_lots;
  n := least(11, (v_total / v_val)::int);
  for i in 1..11 loop
    insert into public.lots (saison_id, categorie, confirme, description)
    values (p_saison, v_cats[i], i <= n, case when i <= n then '1 Pass Deluxe' end)
    on conflict (saison_id, categorie) do update
      set confirme = excluded.confirme, description = coalesce(public.lots.description, excluded.description)
      where public.lots.saison_id = excluded.saison_id and public.lots.categorie = excluded.categorie;
  end loop;
  return n;
end $$;

-- Règle de clôture pour une déclaration faite à l'instant p_t (testable à toute heure) : renvoie « hors lots » ou refuse.
-- Avant la clôture : compté. Pendant le délai de grâce : heure du paiement obligatoire ; payé après la clôture = hors lots.
-- Après le délai de grâce : accepté, hors lots (décision de Katana du 29/11/2026 : rendu à la communauté).
create function public.don_hors_lots(p_t timestamptz, p_fin_lots timestamptz, p_fin_grace timestamptz, p_paiement timestamptz) returns boolean
language plpgsql immutable set search_path = ''
as $$
begin
  if p_t < p_fin_lots then return false; end if;
  if p_t < p_fin_grace then
    if p_paiement is null then raise exception 'La cagnotte est clôturée : indiquez l''heure du paiement lue sur le SMS MVola.'; end if;
    return p_paiement >= p_fin_lots;
  end if;
  return true;
end $$;

-- ---------- Déclaration d'un don (tout le monde, sans compte) ----------
-- p : {montant, reference, numero (facultatif), nom, anonyme, paiement (« AAAA-MM-JJTHH:MM », obligatoire pendant le délai de grâce)}
create function public.declarer_don(p jsonb) returns jsonb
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
  insert into public.journal (type, objet, decision) values ('Cagnotte', 'DON-' || v_n,
    'Don déclaré : ' || v_montant || ' Ar' || case when v_hors then ' (après la clôture : hors lots)' else '' end);
  return jsonb_build_object('code', 'DON-' || v_n, 'hors_lots', v_hors);
end $$;

-- ---------- Administration (Katana) ----------
create function public.confirmer_don(p_id bigint, p_montant int, p_paiement text) returns void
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
  v_hors := v_paiement >= v_fin or (not c.ajout_admin and c.declare_le >= v_grace);
  update public.contributions set statut = 'confirmee', montant_confirme = p_montant, paiement_le = v_paiement,
         confirme_le = clock_timestamp(), traite_le = clock_timestamp(), hors_lots = v_hors
   where id = c.id;
  if c.membre_id is not null then
    insert into public.notifications (membre_id, texte) values (c.membre_id, 'Votre don DON-' || c.numero || ' (' || p_montant || ' Ar) a été vérifié. Merci !'
      || case when v_hors then ' Payé après la clôture, il est rendu à la communauté (hors lots).' else '' end);
  end if;
  insert into public.journal (type, objet, decision) values ('Cagnotte', 'DON-' || c.numero,
    'Don confirmé : ' || p_montant || ' Ar' || case when c.montant_declare is distinct from p_montant then ' (déclaré : ' || coalesce(c.montant_declare::text, '—') || ' Ar)' else '' end
    || case when v_hors then ', hors lots' else '' end);
end $$;

create function public.refuser_don(p_id bigint, p_motif text) returns void
language plpgsql security definer set search_path = ''
as $$
declare c public.contributions%rowtype; v_motif text := nullif(trim(coalesce(p_motif, '')), '');
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  if v_motif is null then raise exception 'Le motif est obligatoire.'; end if;
  select * into c from public.contributions where id = p_id for update;
  if not found then raise exception 'Don introuvable.'; end if;
  if c.statut <> 'declaree' then raise exception 'Ce don n''est plus en attente.'; end if;
  update public.contributions set statut = 'refusee', motif = v_motif, traite_le = clock_timestamp() where id = c.id;
  if c.membre_id is not null then
    insert into public.notifications (membre_id, texte) values (c.membre_id, 'Votre déclaration de don DON-' || c.numero || ' n''a pas été retenue : ' || v_motif);
  end if;
  insert into public.journal (type, objet, decision, motif) values ('Cagnotte', 'DON-' || c.numero, 'Déclaration de don refusée', v_motif);
end $$;

-- Don payé sans déclaration : Katana le crée depuis son SMS (montant, référence, heure), « Anonyme » par défaut.
create function public.ajouter_don(p jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_saison bigint; v_montant int; v_ref text; v_nom text; v_paiement timestamptz; v_fin timestamptz; v_hors boolean; v_n int;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  select id into v_saison from public.saisons where active;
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
  v_hors := v_paiement >= v_fin;
  update public.cagnotte_compteur set dernier = dernier + 1 where id = 1 returning dernier into v_n;
  insert into public.contributions (numero, saison_id, montant_confirme, reference, nom_affiche, anonyme, paiement_le,
                                    confirme_le, traite_le, statut, hors_lots, ajout_admin)
  values (v_n, v_saison, v_montant, v_ref, v_nom, v_nom is null, v_paiement, clock_timestamp(), clock_timestamp(), 'confirmee', v_hors, true);
  insert into public.journal (type, objet, decision) values ('Cagnotte', 'DON-' || v_n,
    'Don non déclaré ajouté depuis le SMS : ' || v_montant || ' Ar' || case when v_hors then ', hors lots' else '' end);
  return 'DON-' || v_n;
end $$;

create function public.rembourser_don(p_id bigint, p_motif text) returns void
language plpgsql security definer set search_path = ''
as $$
declare c public.contributions%rowtype; v_motif text := nullif(trim(coalesce(p_motif, '')), '');
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  if v_motif is null then raise exception 'Le motif est obligatoire.'; end if;
  select * into c from public.contributions where id = p_id for update;
  if not found then raise exception 'Don introuvable.'; end if;
  if c.statut <> 'confirmee' then raise exception 'Seul un don confirmé peut être remboursé.'; end if;
  update public.contributions set statut = 'remboursee', motif = v_motif, traite_le = clock_timestamp() where id = c.id;
  if c.membre_id is not null then
    insert into public.notifications (membre_id, texte) values (c.membre_id, 'Votre don DON-' || c.numero || ' a été remboursé : ' || v_motif);
  end if;
  insert into public.journal (type, objet, decision, motif) values ('Cagnotte', 'DON-' || c.numero, 'Don remboursé (' || c.montant_confirme || ' Ar), retiré du total', v_motif);
end $$;

-- Après la publication du classement final : références et numéros des expéditeurs effacés
-- (code, nom affiché, montants et statut restent).
create function public.effacer_donnees_cagnotte(p_saison bigint) returns int
language plpgsql security definer set search_path = ''
as $$
declare n int; v_nom text;
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  if not exists (select 1 from public.publications where saison_id = p_saison and type = 'final') then
    raise exception 'À faire après la publication du classement final de la saison.';
  end if;
  select count(*) into n from public.contributions where saison_id = p_saison and statut = 'declaree';
  if n > 0 then raise exception 'Il reste % don(s) en attente : confirmez-les ou refusez-les d''abord.', n; end if;
  update public.contributions set reference = null, numero_expediteur = null, empreinte_ip = null, donnees_effacees_le = clock_timestamp()
   where saison_id = p_saison and (reference is not null or numero_expediteur is not null or empreinte_ip is not null);
  get diagnostics n = row_count;
  select nom into v_nom from public.saisons where id = p_saison;
  insert into public.journal (type, objet, decision) values ('Cagnotte', v_nom, 'Données privées de la cagnotte effacées : ' || n || ' don(s)');
  return n;
end $$;

-- ---------- Lecture publique : jamais de référence ni de numéro ----------
create function public.cagnotte_publique() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare s public.saisons%rowtype; v_fin_lots timestamptz; v_fin_grace timestamptz;
begin
  select * into s from public.saisons where active;
  if not found then return jsonb_build_object('saison', null); end if;
  select b.fin_lots, b.fin_grace into v_fin_lots, v_fin_grace from public.bornes_cagnotte(s.id) b;
  return jsonb_build_object(
    'saison', jsonb_build_object('id', s.id, 'nom', s.nom, 'fin', s.fin, 'fin_confirmee', s.fin_confirmee),
    'fin_lots', v_fin_lots, 'fin_grace', v_fin_grace,
    'total', (select coalesce(sum(montant_confirme), 0) from public.contributions where saison_id = s.id and statut = 'confirmee' and not hors_lots),
    'hors_lots', (select coalesce(sum(montant_confirme), 0) from public.contributions where saison_id = s.id and statut = 'confirmee' and hors_lots),
    'non_attribues', (select count(*) from public.lots where saison_id = s.id and confirme and attribue_le is not null and beneficiaire_id is null),
    'contributeurs', coalesce((select jsonb_agg(jsonb_build_object('code', 'DON-' || numero, 'nom', case when anonyme then null else nom_affiche end,
                                                                   'montant', montant_confirme, 'hors_lots', hors_lots) order by confirme_le desc, numero desc)
                                 from public.contributions where saison_id = s.id and statut = 'confirmee'), '[]'::jsonb));
end $$;

-- =====================================================================
-- Règles d'accès : l'administrateur seul lit les contributions ; personne n'y écrit directement
-- =====================================================================
alter table public.contributions enable row level security;
alter table public.cagnotte_compteur enable row level security;
revoke all on public.contributions, public.cagnotte_compteur from anon, authenticated;
grant select on public.contributions, public.cagnotte_compteur to authenticated;
create policy "admin lit" on public.contributions for select to authenticated using ((select public.est_admin()));
create policy "admin lit" on public.cagnotte_compteur for select to authenticated using ((select public.est_admin()));
grant select, insert, update, delete on public.contributions, public.cagnotte_compteur to service_role;

revoke all on function public.bornes_cagnotte(bigint), public.heure_madagascar(text), public.normaliser_reference(text),
                       public.don_hors_lots(timestamptz, timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.declarer_don(jsonb), public.cagnotte_publique() from public;
grant execute on function public.declarer_don(jsonb), public.cagnotte_publique() to anon, authenticated;
revoke all on function public.confirmer_don(bigint, int, text), public.refuser_don(bigint, text), public.ajouter_don(jsonb),
                       public.rembourser_don(bigint, text), public.effacer_donnees_cagnotte(bigint), public.synchroniser_lots_cagnotte(bigint) from public, anon;
grant execute on function public.confirmer_don(bigint, int, text), public.refuser_don(bigint, text), public.ajouter_don(jsonb),
                          public.rembourser_don(bigint, text), public.effacer_donnees_cagnotte(bigint), public.synchroniser_lots_cagnotte(bigint) to authenticated;

commit;
