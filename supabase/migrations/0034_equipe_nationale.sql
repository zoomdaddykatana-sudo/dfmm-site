-- =====================================================================
-- DFMM · Équipe nationale · migration 0034
-- Décisions de Katana du 12/12/2026 (CLAUDE.md, section 2 « Équipe nationale : critères d'entrée » ; journal de
-- liaison du 12/12/2026 ; maquette « Maquette plateforme DFMM ») :
--   - liste publique des joueurs de l'équipe (pseudo et catégories), fiche créée par Katana à partir de l'UID
--     (pseudo lu chez volsever), inscription sur le site facultative ; une fiche = un UID ; l'UID est vu par Katana seul ;
--     joueur qui quitte l'équipe : fiche gardée, marquée « ancien joueur » ; supprimée seulement s'il le demande ;
--   - matchs et scrims de l'équipe (adversaire, format, date et heure, manches avec carte, côté et heure), publics ;
--   - commandants nommés par Katana ; ils voient les demandes pour rejoindre (avec les chiffres du joueur) et proposent
--     des compositions (5 squads de 4 joueurs au plus : Ar, Bvi, Co, Dv, Eb ; remplaçants sans maximum) ;
--   - composition finale choisie par Katana seul, publique, modifiable jusqu'au début du match ; notification aux
--     retenus et aux remplaçants inscrits sur le site ;
--   - « Je veux rejoindre » : au moins N matchs validés (réglage equipe_min_matchs, 5) et meilleurs X % d'au moins une
--     statistique en moyenne par match (réglage equipe_top_pct, 25), saison active, même calcul que l'onglet
--     Statistiques ; demande refusée par la base tant que les 2 conditions ne sont pas remplies ;
--     demandes supprimées 6 mois après la décision (chapitre 13) ;
--   - pseudos relus chez volsever : bouton de Katana, et tout seuls avant chaque match (retenus et remplaçants),
--     par la fonction « equipe-pseudos » appelée par la base (pg_cron + pg_net), dans la limite des appels volsever.
-- Contenu : 3 réglages, 7 tables publiques, 1 table privée, des fonctions, 1 tâche toutes les 10 minutes.
-- Aucune donnée existante n'est supprimée ni modifiée (1 colonne ajoutée à volsever_appels).
-- À exécuter UNE fois dans Supabase : SQL Editor > New query > Run.
-- =====================================================================
begin;

-- ---------- Réglages (Administration > Paramètres, section « Équipe nationale ») ----------
insert into public.parametres (cle, valeur, type, libelle, section, ordre) values
  ('equipe_min_matchs', '5', 'entier', 'Rejoindre l''équipe nationale : nombre de matchs validés demandés (saison en cours)', 'Équipe nationale', 1),
  ('equipe_top_pct', '25', 'entier', 'Rejoindre l''équipe nationale : faire partie des meilleurs X % d''au moins une statistique (moyenne par match)', 'Équipe nationale', 2),
  ('equipe_pseudos_avant_h', '2', 'entier', 'Pseudos des retenus et remplaçants relus tout seuls chez volsever, X heures avant le match', 'Équipe nationale', 3);

-- ---------- Joueurs de l'équipe (UID : Katana seul) ----------
create table public.equipe_joueurs (
  id           bigint generated always as identity primary key,
  uid          text not null unique check (uid ~ '^[0-9]{5,25}$'),
  pseudo       text not null check (length(pseudo) between 1 and 100),
  categories   text[] not null default '{}'
               check (categories <@ array['Medic', 'Driver', 'Destructeur', 'Assaut Kill', 'Commandant', 'Infiltration', 'Polyvalent']),
  entree_le    date not null default ((clock_timestamp() at time zone 'Indian/Antananarivo')::date),
  ancien       boolean not null default false,          -- a quitté l'équipe : fiche gardée, « ancien joueur »
  ancien_le    date,
  pseudo_lu_le timestamptz,                             -- dernière lecture chez volsever
  cree_le      timestamptz not null default clock_timestamp()
);

create table public.equipe_pseudos_historique (
  id        bigint generated always as identity primary key,
  joueur_id bigint not null references public.equipe_joueurs (id) on delete cascade,
  ancien    text,
  nouveau   text not null,
  le        timestamptz not null default clock_timestamp()
);

-- ---------- Matchs et scrims de l'équipe (publics) ----------
create table public.equipe_matchs (
  id               bigint generated always as identity primary key,
  type             text not null default 'match' check (type in ('match', 'scrim')),
  adversaire       text not null check (length(trim(adversaire)) between 1 and 60),
  format           text not null check (length(trim(format)) between 1 and 40),   -- par exemple « Best of 3 »
  debut            timestamptz not null,                                          -- début du match (composition figée)
  -- Manches : [{"n":1,"carte":"Cyclone"|null,"cote":"defense"|"attaque"|null,"debut":"…"|null,"note":"…"|null}, …]
  manches          jsonb not null default '[]' check (jsonb_typeof(manches) = 'array' and jsonb_array_length(manches) <= 9),
  notes            text check (notes is null or length(notes) <= 300),
  statut           text not null default 'prevu' check (statut in ('prevu', 'annule')),
  composition_le   timestamptz,                         -- composition finale publiée (dernière modification)
  pseudos_relus_le timestamptz,                         -- relecture automatique des pseudos avant le match
  cree_le          timestamptz not null default clock_timestamp(),
  modifie_le       timestamptz not null default clock_timestamp()
);

-- Composition finale (Katana seul) : une ligne par joueur retenu ou remplaçant. Le pseudo est gardé dans la ligne :
-- si la fiche est supprimée à la demande du joueur, son pseudo reste dans les matchs déjà joués (chapitre 13).
create table public.equipe_compositions (
  match_id  bigint not null references public.equipe_matchs (id) on delete cascade,
  joueur_id bigint references public.equipe_joueurs (id) on delete set null,
  pseudo    text not null,
  role      text not null check (role in ('retenu', 'remplacant')),
  squad     text check (squad in ('Ar', 'Bvi', 'Co', 'Dv', 'Eb')),
  check (role = 'retenu' or squad is null)
);
create unique index equipe_compositions_joueur on public.equipe_compositions (match_id, joueur_id) where joueur_id is not null;

-- Propositions des commandants : une par commandant et par match (la nouvelle remplace l'ancienne).
create table public.equipe_propositions (
  id          bigint generated always as identity primary key,
  match_id    bigint not null references public.equipe_matchs (id) on delete cascade,
  auteur      uuid not null,
  auteur_nom  text not null,
  joueurs     jsonb not null check (jsonb_typeof(joueurs) = 'array'),   -- [{"joueur_id":1,"role":"retenu","squad":"Ar"}, …]
  commentaire text check (commentaire is null or length(commentaire) <= 300),
  cree_le     timestamptz not null default clock_timestamp(),
  unique (match_id, auteur)
);

-- ---------- Commandants (nommés par Katana ; ce sont des membres du site) ----------
create table public.equipe_commandants (
  membre_id bigint primary key references public.membres (id) on delete cascade,
  nomme_le  timestamptz not null default clock_timestamp()
);

-- ---------- Demandes pour rejoindre (supprimées 6 mois après la décision) ----------
create table public.equipe_demandes (
  id             bigint generated always as identity primary key,
  membre_id      bigint not null references public.membres (id) on delete cascade,
  cree_le        timestamptz not null default clock_timestamp(),
  matchs_valides integer not null,                       -- chiffres au moment de la demande
  meilleure_stat text,
  meilleur_rang  integer,
  nb_joueurs     integer,
  statut         text not null default 'en_attente' check (statut in ('en_attente', 'proposee', 'acceptee', 'refusee')),
  proposee_par   text,
  proposee_le    timestamptz,
  decidee_le     timestamptz,
  motif          text check (motif is null or length(motif) <= 300),
  joueur_id      bigint references public.equipe_joueurs (id) on delete set null
);
create unique index equipe_demandes_une_ouverte on public.equipe_demandes (membre_id) where statut in ('en_attente', 'proposee');

-- Appels volsever : joueur de l'équipe concerné (les fiches de l'équipe n'ont pas de compte du site).
alter table public.volsever_appels add column equipe_joueur_id bigint references public.equipe_joueurs (id) on delete set null;

-- ---------- Droits : aucune lecture ni écriture directe, sauf l'administrateur (lecture, sauvegarde) ----------
do $$
declare t text;
begin
  foreach t in array array['equipe_joueurs', 'equipe_pseudos_historique', 'equipe_matchs', 'equipe_compositions',
                           'equipe_propositions', 'equipe_commandants', 'equipe_demandes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "admin lit" on public.%I for select to authenticated using ((select public.est_admin()))', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

-- =====================================================================
-- Outils internes
-- =====================================================================
-- Commandant : administrateur, ou membre actif nommé par Katana.
create function public.est_commandant() returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.est_admin() or exists (
    select 1 from public.equipe_commandants c join public.membres m on m.id = c.membre_id
     where m.user_id = (select auth.uid()) and m.statut = 'actif')
$$;

-- Membre actif du site relié à une fiche de l'équipe (même UID dans ses comptes de jeu).
create function public.equipe_membre_du_uid(p_uid text) returns bigint
language sql stable security definer set search_path = ''
as $$
  select m.id from public.comptes_jeu c join public.membres m on m.id = c.membre_id
   where c.uid = p_uid and m.statut = 'actif' and c.statut <> 'remplace'
   order by (c.statut = 'actif') desc, c.id limit 1
$$;

create function public.equipe_param_int(p_cle text, p_defaut integer) returns integer
language sql stable security definer set search_path = ''
as $$ select coalesce(nullif(public.lire_param(p_cle) #>> '{}', '')::numeric::integer, p_defaut) $$;

-- Nom d'une statistique (mêmes noms que js/regles.js, L.STATS).
create function public.equipe_stat_nom(p_k text) returns text
language sql immutable set search_path = ''
as $$
  select case p_k when 'score' then 'Score du match' when 'elim' then 'Éliminations' when 'morts' then 'Morts'
    when 'assist' then 'Assistances' when 'med' then 'Contribution médicale' when 'ing' then 'Contribution ingénieur'
    when 'obj' then 'Contribution aux objectifs' when 'tac' then 'Contribution tactique' else p_k end
$$;

-- Lignes des matchs validés de la saison active, comme l'onglet Statistiques (L.statsJoueurs) :
-- inscrit = regroupé par membre ; non inscrit = par pseudo exact ; lignes laissées de côté : statistiques retirées
-- par décision, et un même membre présent plusieurs fois dans un match (deux comptes), sauf exception « passage ».
create function public.equipe_lignes_saison()
returns table (cle text, match_id bigint, score numeric, elim numeric, morts numeric, assist numeric,
               med numeric, ing numeric, obj numeric, tac numeric)
language sql stable security definer set search_path = ''
as $$
  select case when l.membre_id is not null then 'M:' || l.membre_id else 'P:' || trim(l.pseudo) end,
         l.match_id, l.score, l.elim, l.morts, l.assist, l.med, l.ing, l.obj, l.tac
    from public.match_lignes l
    join public.matchs m on m.id = l.match_id
    join public.saisons s on s.id = m.saison_id and s.active
   where m.statut = 'valide'
     and (l.membre_id is not null or trim(coalesce(l.pseudo, '')) <> '')
     and not exists (select 1 from public.sanctions x where x.type = 'retrait_statistiques' and x.statut = 'active'
                      and x.match_id = l.match_id and x.membre_id = l.membre_id)
     and (l.membre_id is null
          or exists (select 1 from public.matchs_exceptions e where e.match_id = l.match_id and e.critere = 'passage')
          or (select count(*) from public.match_lignes d where d.match_id = l.match_id and d.membre_id = l.membre_id) = 1)
$$;

-- Chiffres d'un membre pour « Rejoindre l'équipe nationale » : matchs validés et meilleure statistique.
-- Rang = 1 + joueurs strictement meilleurs (Morts : moins = meilleur) ; dans les meilleurs X % si
-- rang <= max(1, arrondi au-dessus de N × X / 100), N = joueurs qui ont une valeur pour cette statistique
-- (même règle que L.topStats).
create function public.equipe_chiffres(p_membre bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_min int := public.equipe_param_int('equipe_min_matchs', 5);
        v_pct int := greatest(0, least(100, public.equipe_param_int('equipe_top_pct', 25)));
        v_matchs int; b record; v_ok_stat boolean := false;
begin
  select count(*) into v_matchs from public.equipe_lignes_saison() x where x.cle = 'M:' || p_membre;
  with l as (select * from public.equipe_lignes_saison()),
  s as (
    select l.cle, v.k, v.o, avg(v.v) val
      from l, lateral (values ('score', 1, l.score), ('elim', 2, l.elim), ('morts', 3, l.morts), ('assist', 4, l.assist),
                              ('med', 5, l.med), ('ing', 6, l.ing), ('obj', 7, l.obj), ('tac', 8, l.tac)) v(k, o, v)
     where v.v is not null group by l.cle, v.k, v.o
  ),
  r as (
    select a.k, a.o,
           1 + (select count(*) from s z where z.k = a.k
                 and case when a.k = 'morts' then z.val < a.val - 1e-9 else z.val > a.val + 1e-9 end) rang,
           (select count(*) from s z where z.k = a.k) n
      from s a where a.cle = 'M:' || p_membre
  )
  select r.k, r.o, r.rang::int rang, r.n::int n,
         (v_pct > 0 and r.rang <= greatest(1, ceil(r.n * v_pct / 100.0 - 1e-9))) top
    into b
    from r order by r.rang::numeric / r.n, r.o limit 1;
  if found then v_ok_stat := b.top; end if;
  return jsonb_build_object('matchs', v_matchs, 'min_matchs', v_min, 'top_pct', v_pct,
    'ok_matchs', v_matchs >= v_min, 'ok_stat', v_ok_stat,
    'meilleure', case when b.k is null then null else jsonb_build_object('stat', b.k, 'nom', public.equipe_stat_nom(b.k),
                 'rang', b.rang, 'n', b.n, 'top', b.top) end);
end $$;

-- Ménage du chapitre 13 : demandes supprimées 6 mois après la décision.
create function public.equipe_menage() returns void
language sql security definer set search_path = ''
as $$ delete from public.equipe_demandes where decidee_le is not null and decidee_le < clock_timestamp() - interval '6 months' $$;

-- Contrôle d'une liste de joueurs (proposition ou composition finale) ; renvoie la liste nettoyée.
create function public.equipe_controle_liste(p_joueurs jsonb) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare x jsonb; v_out jsonb := '[]'; v_vus bigint[] := '{}'; v_id bigint; v_role text; v_sq text; v_n int;
begin
  if p_joueurs is null or jsonb_typeof(p_joueurs) <> 'array' or jsonb_array_length(p_joueurs) = 0 then
    raise exception 'Choisis au moins un joueur.';
  end if;
  for x in select * from jsonb_array_elements(p_joueurs) loop
    v_id := (x ->> 'joueur_id')::bigint; v_role := x ->> 'role'; v_sq := nullif(x ->> 'squad', '');
    if v_id is null or not exists (select 1 from public.equipe_joueurs j where j.id = v_id and not j.ancien) then
      raise exception 'Joueur inconnu ou ancien joueur.';
    end if;
    if v_id = any (v_vus) then raise exception 'Un joueur est choisi deux fois.'; end if;
    v_vus := v_vus || v_id;
    if coalesce(v_role, '') not in ('retenu', 'remplacant') then raise exception 'Rôle inconnu (retenu ou remplaçant).'; end if;
    if v_sq is not null and v_sq not in ('Ar', 'Bvi', 'Co', 'Dv', 'Eb') then raise exception 'Squad inconnue.'; end if;
    if v_role = 'remplacant' then v_sq := null; end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object('joueur_id', v_id, 'role', v_role, 'squad', v_sq));
  end loop;
  select max(c) into v_n from (select count(*) c from jsonb_array_elements(v_out) e where e ->> 'squad' is not null group by e ->> 'squad') q;
  if coalesce(v_n, 0) > 4 then raise exception 'Une squad a plus de 4 joueurs.'; end if;
  return v_out;
end $$;

create function public.equipe_texte_match(p_match public.equipe_matchs) returns text
language sql stable set search_path = ''
as $$
  select 'DFMM contre ' || p_match.adversaire || ', ' ||
         to_char(p_match.debut at time zone 'Indian/Antananarivo', 'DD/MM/YYYY "à" HH24 "h" MI')
$$;

revoke all on function public.equipe_membre_du_uid(text), public.equipe_param_int(text, integer), public.equipe_stat_nom(text),
  public.equipe_lignes_saison(), public.equipe_chiffres(bigint), public.equipe_menage(), public.equipe_controle_liste(jsonb),
  public.equipe_texte_match(public.equipe_matchs) from public, anon, authenticated;

-- =====================================================================
-- Lecture publique (visiteurs compris) : jamais d'UID
-- =====================================================================
create function public.equipe_publique() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'maintenant', clock_timestamp(),
    'moi', jsonb_build_object('connecte', (select auth.uid()) is not null, 'admin', public.est_admin(),
                              'commandant', public.est_commandant(),
                              'joueur_id', (select j.id from public.equipe_joueurs j
                                             join public.comptes_jeu c on c.uid = j.uid
                                             join public.membres m on m.id = c.membre_id
                                            where m.user_id = (select auth.uid()) limit 1)),
    'joueurs', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'pseudo', j.pseudo, 'categories', to_jsonb(j.categories),
                          'ancien', j.ancien, 'entree_le', j.entree_le, 'inscrit', public.equipe_membre_du_uid(j.uid) is not null)
                          order by lower(j.pseudo)) from public.equipe_joueurs j), '[]'),
    'matchs', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'type', e.type, 'adversaire', e.adversaire, 'format', e.format,
                          'debut', e.debut, 'manches', e.manches, 'notes', e.notes, 'statut', e.statut, 'composition_le', e.composition_le,
                          'composition', (select coalesce(jsonb_agg(jsonb_build_object('joueur_id', c.joueur_id, 'pseudo', coalesce(j.pseudo, c.pseudo),
                                            'role', c.role, 'squad', c.squad) order by c.role desc, c.squad nulls last, lower(coalesce(j.pseudo, c.pseudo))), '[]')
                                          from public.equipe_compositions c left join public.equipe_joueurs j on j.id = c.joueur_id
                                         where c.match_id = e.id))
                          order by e.debut) from public.equipe_matchs e), '[]'))
$$;

-- =====================================================================
-- Membre connecté : « Rejoindre l'équipe nationale »
-- =====================================================================
create function public.equipe_mes_chiffres() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare m public.membres%rowtype; d public.equipe_demandes%rowtype; v_dans boolean;
begin
  select * into m from public.membres where user_id = (select auth.uid());
  if not found then return jsonb_build_object('etat', 'non_membre'); end if;
  if m.statut <> 'actif' then return jsonb_build_object('etat', 'non_actif'); end if;
  select exists (select 1 from public.equipe_joueurs j join public.comptes_jeu c on c.uid = j.uid
                  where c.membre_id = m.id and not j.ancien) into v_dans;
  select * into d from public.equipe_demandes where membre_id = m.id order by cree_le desc limit 1;
  return jsonb_build_object('etat', case when v_dans then 'dans_equipe'
                                         when public.est_suspendu(m.id, clock_timestamp()) then 'suspendu' else 'membre' end,
    'chiffres', public.equipe_chiffres(m.id),
    'demande', case when d.id is null then null else jsonb_build_object('statut', d.statut, 'cree_le', d.cree_le,
               'decidee_le', d.decidee_le, 'motif', d.motif) end);
end $$;

create function public.equipe_demander() returns bigint
language plpgsql security definer set search_path = ''
as $$
declare m public.membres%rowtype; c jsonb; v_id bigint; k bigint;
begin
  m := public.mon_membre_actif();
  perform public.equipe_menage();
  if exists (select 1 from public.equipe_joueurs j join public.comptes_jeu cj on cj.uid = j.uid
              where cj.membre_id = m.id and not j.ancien) then
    raise exception 'Tu fais déjà partie de l''équipe nationale.';
  end if;
  if exists (select 1 from public.equipe_demandes where membre_id = m.id and statut in ('en_attente', 'proposee')) then
    raise exception 'Ta demande est déjà envoyée : attends la réponse.';
  end if;
  c := public.equipe_chiffres(m.id);
  if not (c ->> 'ok_matchs')::boolean or not (c ->> 'ok_stat')::boolean then
    raise exception 'Les 2 conditions ne sont pas encore remplies.';
  end if;
  insert into public.equipe_demandes (membre_id, matchs_valides, meilleure_stat, meilleur_rang, nb_joueurs)
    values (m.id, (c ->> 'matchs')::int, c #>> '{meilleure,stat}', (c #>> '{meilleure,rang}')::int, (c #>> '{meilleure,n}')::int)
    returning id into v_id;
  for k in select cm.membre_id from public.equipe_commandants cm join public.membres x on x.id = cm.membre_id
            where x.statut = 'actif' and cm.membre_id <> m.id loop
    perform public.notifier(k, 'Équipe nationale : nouvelle demande pour rejoindre (' || m.nom_gamer || '). Voir Équipe nationale > Demandes pour rejoindre.');
  end loop;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Demande n° ' || v_id, 'Demande pour rejoindre envoyée par ' || m.nom_gamer);
  return v_id;
end $$;

-- =====================================================================
-- Commandants (et Katana)
-- =====================================================================
create function public.equipe_espace_commandants() returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.est_commandant() then raise exception 'Réservé aux commandants.'; end if;
  perform public.equipe_menage();
  return jsonb_build_object(
    'demandes', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'nom_gamer', m.nom_gamer, 'matricule', m.matricule,
                  'cree_le', d.cree_le, 'statut', d.statut, 'proposee_par', d.proposee_par, 'proposee_le', d.proposee_le,
                  'decidee_le', d.decidee_le, 'motif', d.motif,
                  'chiffres_demande', jsonb_build_object('matchs', d.matchs_valides, 'stat', d.meilleure_stat,
                                      'nom', public.equipe_stat_nom(d.meilleure_stat), 'rang', d.meilleur_rang, 'n', d.nb_joueurs),
                  'chiffres', case when d.statut in ('en_attente', 'proposee') then public.equipe_chiffres(d.membre_id) end)
                  order by (d.statut in ('en_attente', 'proposee')) desc, d.cree_le desc)
                  from public.equipe_demandes d join public.membres m on m.id = d.membre_id), '[]'),
    'propositions', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'match_id', p.match_id, 'auteur_nom', p.auteur_nom,
                  'moi', p.auteur = (select auth.uid()), 'joueurs', p.joueurs, 'commentaire', p.commentaire, 'cree_le', p.cree_le)
                  order by p.cree_le desc) from public.equipe_propositions p), '[]'));
end $$;

create function public.equipe_proposer_demande(p_demande bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_nom text;
begin
  if not public.est_commandant() then raise exception 'Réservé aux commandants.'; end if;
  select nom_gamer into v_nom from public.membres where user_id = (select auth.uid());
  update public.equipe_demandes set statut = 'proposee', proposee_par = coalesce(v_nom, 'Katana'), proposee_le = clock_timestamp()
   where id = p_demande and statut = 'en_attente';
  if not found then raise exception 'Demande introuvable ou déjà traitée.'; end if;
end $$;

create function public.equipe_enregistrer_proposition(p_match bigint, p_joueurs jsonb, p_commentaire text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare e public.equipe_matchs%rowtype; v_l jsonb; v_nom text; v_com text := nullif(trim(coalesce(p_commentaire, '')), '');
begin
  if not public.est_commandant() then raise exception 'Réservé aux commandants.'; end if;
  select * into e from public.equipe_matchs where id = p_match;
  if not found or e.statut <> 'prevu' then raise exception 'Match introuvable ou annulé.'; end if;
  if clock_timestamp() >= e.debut then raise exception 'Le match a commencé : plus de proposition.'; end if;
  v_l := public.equipe_controle_liste(p_joueurs);
  if length(v_com) > 300 then raise exception 'Commentaire trop long (300 caractères au plus).'; end if;
  select nom_gamer into v_nom from public.membres where user_id = (select auth.uid());
  insert into public.equipe_propositions (match_id, auteur, auteur_nom, joueurs, commentaire)
    values (p_match, (select auth.uid()), coalesce(v_nom, 'Katana'), v_l, v_com)
    on conflict (match_id, auteur) do update set joueurs = excluded.joueurs, commentaire = excluded.commentaire,
      auteur_nom = excluded.auteur_nom, cree_le = clock_timestamp();
end $$;

-- =====================================================================
-- Katana seul
-- =====================================================================
create function public.equipe_admin() returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  return jsonb_build_object(
    'joueurs', coalesce((select jsonb_agg(jsonb_build_object('id', j.id, 'uid', j.uid, 'pseudo', j.pseudo, 'pseudo_lu_le', j.pseudo_lu_le,
                 'membre_id', public.equipe_membre_du_uid(j.uid))) from public.equipe_joueurs j), '[]'),
    'commandants', coalesce((select jsonb_agg(jsonb_build_object('membre_id', m.id, 'matricule', m.matricule, 'nom_gamer', m.nom_gamer,
                 'statut', m.statut, 'nomme_le', c.nomme_le) order by lower(m.nom_gamer))
                 from public.equipe_commandants c join public.membres m on m.id = c.membre_id), '[]'),
    'volsever', jsonb_build_object('max_jour', public.equipe_param_int('volsever_max_jour', 45),
                 'jour', (select count(*) from public.volsever_appels where resultat <> 'quota' and cree_le >= clock_timestamp() - interval '24 hours')));
end $$;

-- UID d'un membre (bouton « Accepter » d'une demande : la fiche se crée à partir de l'UID de son compte actif).
create function public.equipe_uid_demande(p_demande bigint) returns text
language plpgsql stable security definer set search_path = ''
as $$
declare v text;
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  select c.uid into v from public.equipe_demandes d join public.comptes_jeu c on c.membre_id = d.membre_id
   where d.id = p_demande order by (c.statut = 'actif') desc, c.id limit 1;
  return v;
end $$;

-- Ajouter un joueur (ou faire revenir un ancien joueur) ; p_demande : demande acceptée (le joueur est prévenu).
create function public.equipe_ajouter_joueur(p_uid text, p_pseudo text, p_categories text[], p_demande bigint default null) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_uid text := regexp_replace(coalesce(p_uid, ''), '\s', '', 'g'); v_ps text := trim(coalesce(p_pseudo, ''));
        v_id bigint; v_anc text; d public.equipe_demandes%rowtype;
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  if v_uid !~ '^[0-9]{5,25}$' then raise exception 'UID invalide : il ne contient que des chiffres (de 5 à 25).'; end if;
  if v_ps = '' then raise exception 'Lis d''abord le pseudo chez volsever.'; end if;
  if not (coalesce(p_categories, '{}') <@ array['Medic', 'Driver', 'Destructeur', 'Assaut Kill', 'Commandant', 'Infiltration', 'Polyvalent']) then
    raise exception 'Catégorie inconnue.';
  end if;
  select id, pseudo into v_id, v_anc from public.equipe_joueurs where uid = v_uid;
  if v_id is null then
    insert into public.equipe_joueurs (uid, pseudo, categories, pseudo_lu_le) values (v_uid, v_ps, coalesce(p_categories, '{}'), clock_timestamp())
      returning id into v_id;
    insert into public.equipe_pseudos_historique (joueur_id, ancien, nouveau) values (v_id, null, v_ps);
  else
    if not (select ancien from public.equipe_joueurs where id = v_id) then raise exception 'Ce joueur est déjà dans l''équipe.'; end if;
    update public.equipe_joueurs set ancien = false, ancien_le = null, pseudo = v_ps, categories = coalesce(p_categories, '{}'),
      entree_le = (clock_timestamp() at time zone 'Indian/Antananarivo')::date, pseudo_lu_le = clock_timestamp() where id = v_id;
    if v_anc is distinct from v_ps then insert into public.equipe_pseudos_historique (joueur_id, ancien, nouveau) values (v_id, v_anc, v_ps); end if;
  end if;
  if p_demande is not null then
    update public.equipe_demandes set statut = 'acceptee', decidee_le = clock_timestamp(), joueur_id = v_id
     where id = p_demande and statut in ('en_attente', 'proposee') returning * into d;
    if d.id is not null then
      perform public.notifier(d.membre_id, 'Équipe nationale : ta demande est acceptée. Bienvenue dans l''équipe nationale DFMM !');
    end if;
  end if;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Joueur n° ' || v_id, 'Joueur ajouté à l''équipe : ' || v_ps);
  return v_id;
end $$;

create function public.equipe_modifier_joueur(p_id bigint, p_categories text[], p_ancien boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  if not (coalesce(p_categories, '{}') <@ array['Medic', 'Driver', 'Destructeur', 'Assaut Kill', 'Commandant', 'Infiltration', 'Polyvalent']) then
    raise exception 'Catégorie inconnue.';
  end if;
  update public.equipe_joueurs set categories = coalesce(p_categories, '{}'), ancien = coalesce(p_ancien, false),
    ancien_le = case when coalesce(p_ancien, false) then coalesce(ancien_le, (clock_timestamp() at time zone 'Indian/Antananarivo')::date) end
   where id = p_id;
  if not found then raise exception 'Joueur introuvable.'; end if;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Joueur n° ' || p_id,
    case when coalesce(p_ancien, false) then 'Fiche modifiée (ancien joueur)' else 'Fiche modifiée' end);
end $$;

-- Suppression d'une fiche, seulement à la demande du joueur (chapitre 13) : les compositions gardent son pseudo.
create function public.equipe_supprimer_joueur(p_id bigint, p_motif text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  if length(trim(coalesce(p_motif, ''))) = 0 then raise exception 'Le motif est obligatoire.'; end if;
  delete from public.equipe_joueurs where id = p_id;
  if not found then raise exception 'Joueur introuvable.'; end if;
  insert into public.journal (type, objet, decision, motif) values ('Équipe nationale', 'Joueur n° ' || p_id, 'Fiche supprimée à la demande du joueur', trim(p_motif));
end $$;

create function public.equipe_refuser_demande(p_demande bigint, p_motif text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare d public.equipe_demandes%rowtype; v_m text := nullif(trim(coalesce(p_motif, '')), '');
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  update public.equipe_demandes set statut = 'refusee', decidee_le = clock_timestamp(), motif = v_m
   where id = p_demande and statut in ('en_attente', 'proposee') returning * into d;
  if d.id is null then raise exception 'Demande introuvable ou déjà traitée.'; end if;
  perform public.notifier(d.membre_id, 'Équipe nationale : ta demande n''est pas retenue pour le moment.' || coalesce(' Motif : ' || v_m, '') ||
    ' Continue à jouer la LEAGUE UV : tu pourras redemander.');
  insert into public.journal (type, objet, decision, motif) values ('Équipe nationale', 'Demande n° ' || p_demande, 'Demande refusée', v_m);
end $$;

create function public.equipe_nommer_commandant(p_matricule integer) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.membres%rowtype;
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  select * into m from public.membres where matricule = p_matricule;
  if not found or m.statut <> 'actif' then raise exception 'Membre introuvable ou pas actif (matricule DFMM-%).', p_matricule; end if;
  insert into public.equipe_commandants (membre_id) values (m.id) on conflict do nothing;
  if not found then raise exception 'Ce membre est déjà commandant.'; end if;
  perform public.notifier(m.id, 'Équipe nationale : Katana t''a nommé commandant. Tu vois maintenant les demandes pour rejoindre et tu peux proposer des compositions (onglet Équipe nationale).');
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'DFMM-' || p_matricule, 'Nommé commandant');
end $$;

create function public.equipe_retirer_commandant(p_membre bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare v_mat integer;
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  delete from public.equipe_commandants where membre_id = p_membre;
  if not found then raise exception 'Ce membre n''est pas commandant.'; end if;
  select matricule into v_mat from public.membres where id = p_membre;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'DFMM-' || v_mat, 'Rôle de commandant retiré');
end $$;

-- Match ou scrim : ajout (sans id) ou modification. Manches : 1 à 9, carte et heure facultatives.
create function public.equipe_enregistrer_match(p jsonb) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_id bigint := nullif(p ->> 'id', '')::bigint; v_type text := coalesce(nullif(p ->> 'type', ''), 'match');
        v_adv text := trim(coalesce(p ->> 'adversaire', '')); v_fmt text := trim(coalesce(p ->> 'format', ''));
        v_deb timestamptz; v_notes text := nullif(trim(coalesce(p ->> 'notes', '')), '');
        v_statut text := coalesce(nullif(p ->> 'statut', ''), 'prevu'); x jsonb; v_m jsonb := '[]'; i int := 0; v_c text; v_cote text;
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  if v_type not in ('match', 'scrim') then raise exception 'Type inconnu (match ou scrim).'; end if;
  if v_adv = '' or length(v_adv) > 60 then raise exception 'Adversaire obligatoire (60 caractères au plus).'; end if;
  if v_fmt = '' or length(v_fmt) > 40 then raise exception 'Format obligatoire (par exemple « Best of 3 »).'; end if;
  begin v_deb := (p ->> 'debut')::timestamptz; exception when others then v_deb := null; end;
  if v_deb is null then raise exception 'Date et heure du match obligatoires.'; end if;
  if v_statut not in ('prevu', 'annule') then raise exception 'Statut inconnu.'; end if;
  if length(v_notes) > 300 then raise exception 'Notes trop longues (300 caractères au plus).'; end if;
  if jsonb_typeof(coalesce(p -> 'manches', '[]')) <> 'array' or jsonb_array_length(coalesce(p -> 'manches', '[]')) > 9 then
    raise exception 'Manches : 9 au plus.';
  end if;
  for x in select * from jsonb_array_elements(coalesce(p -> 'manches', '[]')) loop
    i := i + 1;
    v_c := nullif(trim(coalesce(x ->> 'carte', '')), ''); v_cote := nullif(x ->> 'cote', '');
    if v_cote is not null and v_cote not in ('defense', 'attaque') then raise exception 'Côté inconnu (défense ou attaque).'; end if;
    if length(v_c) > 40 or length(x ->> 'note') > 120 then raise exception 'Manche % : texte trop long.', i; end if;
    if nullif(x ->> 'debut', '') is not null then
      begin perform (x ->> 'debut')::timestamptz; exception when others then raise exception 'Manche % : heure invalide.', i; end;
    end if;
    v_m := v_m || jsonb_build_array(jsonb_build_object('n', i, 'carte', v_c, 'cote', v_cote,
      'debut', nullif(x ->> 'debut', ''), 'note', nullif(trim(coalesce(x ->> 'note', '')), '')));
  end loop;
  if v_id is null then
    insert into public.equipe_matchs (type, adversaire, format, debut, manches, notes, statut)
      values (v_type, v_adv, v_fmt, v_deb, v_m, v_notes, v_statut) returning id into v_id;
    insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Match n° ' || v_id, 'Match ajouté : DFMM contre ' || v_adv);
  else
    update public.equipe_matchs set type = v_type, adversaire = v_adv, format = v_fmt,
      pseudos_relus_le = case when debut is distinct from v_deb then null else pseudos_relus_le end,
      debut = v_deb, manches = v_m, notes = v_notes, statut = v_statut, modifie_le = clock_timestamp()
     where id = v_id;
    if not found then raise exception 'Match introuvable.'; end if;
    insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Match n° ' || v_id,
      case when v_statut = 'annule' then 'Match annulé' else 'Match modifié' end);
  end if;
  return v_id;
end $$;

-- Composition finale (Katana seul), jusqu'au début du match. Notifications : à la première publication, à tous les
-- retenus et remplaçants inscrits ; ensuite, seulement à ceux dont la place change (ajoutés, changés, retirés).
create function public.equipe_publier_composition(p_match bigint, p_joueurs jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare e public.equipe_matchs%rowtype; v_l jsonb; x jsonb; v_ancien jsonb; r record; v_mb bigint; v_txt text; v_place text;
begin
  if not public.est_admin() then raise exception 'Réservé à l''administrateur.'; end if;
  select * into e from public.equipe_matchs where id = p_match for update;
  if not found or e.statut <> 'prevu' then raise exception 'Match introuvable ou annulé.'; end if;
  if clock_timestamp() >= e.debut then raise exception 'Le match a commencé : la composition ne se modifie plus.'; end if;
  v_l := public.equipe_controle_liste(p_joueurs);
  select coalesce(jsonb_object_agg(joueur_id::text, jsonb_build_object('role', role, 'squad', squad)), '{}') into v_ancien
    from public.equipe_compositions where match_id = p_match and joueur_id is not null;
  delete from public.equipe_compositions where match_id = p_match;
  insert into public.equipe_compositions (match_id, joueur_id, pseudo, role, squad)
    select p_match, j.id, j.pseudo, z ->> 'role', z ->> 'squad'
      from jsonb_array_elements(v_l) z join public.equipe_joueurs j on j.id = (z ->> 'joueur_id')::bigint;
  update public.equipe_matchs set composition_le = clock_timestamp(), modifie_le = clock_timestamp() where id = p_match;
  v_txt := public.equipe_texte_match(e);
  -- Retenus, remplaçants, et joueurs retirés de la composition
  for r in
    select j.uid, (z ->> 'joueur_id') jid, z ->> 'role' role, z ->> 'squad' squad from jsonb_array_elements(v_l) z
      join public.equipe_joueurs j on j.id = (z ->> 'joueur_id')::bigint
    union all
    select j.uid, k, null, null from jsonb_object_keys(v_ancien) k join public.equipe_joueurs j on j.id = k::bigint
     where not exists (select 1 from jsonb_array_elements(v_l) z where z ->> 'joueur_id' = k)
  loop
    if v_ancien ? r.jid and r.role is not null and v_ancien -> r.jid = jsonb_build_object('role', r.role, 'squad', r.squad) then continue; end if;
    v_mb := public.equipe_membre_du_uid(r.uid);
    if v_mb is null then continue; end if;
    v_place := case when r.role is null then 'tu n''es plus dans la composition'
                    when r.role = 'remplacant' then 'tu es remplaçant'
                    else 'tu es retenu' || coalesce(' (squad ' || r.squad || ' · ' ||
                      case r.squad when 'Ar' then 'rouge' when 'Bvi' then 'violet' when 'Co' then 'orange' when 'Dv' then 'vert' else 'bleu' end || ')', '') end;
    perform public.notifier(v_mb, 'Équipe nationale · ' || v_txt || ' : ' || v_place || '. Voir l''onglet Équipe nationale.');
  end loop;
  insert into public.journal (type, objet, decision) values ('Équipe nationale', 'Match n° ' || p_match,
    case when e.composition_le is null then 'Composition finale publiée' else 'Composition finale modifiée' end);
end $$;

revoke all on function public.est_commandant(), public.equipe_publique(), public.equipe_mes_chiffres(), public.equipe_demander(),
  public.equipe_espace_commandants(), public.equipe_proposer_demande(bigint), public.equipe_enregistrer_proposition(bigint, jsonb, text),
  public.equipe_admin(), public.equipe_uid_demande(bigint), public.equipe_ajouter_joueur(text, text, text[], bigint),
  public.equipe_modifier_joueur(bigint, text[], boolean), public.equipe_supprimer_joueur(bigint, text),
  public.equipe_refuser_demande(bigint, text), public.equipe_nommer_commandant(integer), public.equipe_retirer_commandant(bigint),
  public.equipe_enregistrer_match(jsonb), public.equipe_publier_composition(bigint, jsonb) from public, anon;
grant execute on function public.est_commandant(), public.equipe_publique() to anon, authenticated;
grant execute on function public.equipe_mes_chiffres(), public.equipe_demander(), public.equipe_espace_commandants(),
  public.equipe_proposer_demande(bigint), public.equipe_enregistrer_proposition(bigint, jsonb, text), public.equipe_admin(),
  public.equipe_uid_demande(bigint), public.equipe_ajouter_joueur(text, text, text[], bigint), public.equipe_modifier_joueur(bigint, text[], boolean),
  public.equipe_supprimer_joueur(bigint, text), public.equipe_refuser_demande(bigint, text), public.equipe_nommer_commandant(integer),
  public.equipe_retirer_commandant(bigint), public.equipe_enregistrer_match(jsonb), public.equipe_publier_composition(bigint, jsonb) to authenticated;

-- =====================================================================
-- Pseudos relus chez volsever (fonction « equipe-pseudos », rôle serveur)
-- =====================================================================
create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;
create table prive.equipe_config (
  id             boolean primary key default true check (id),
  secret         text not null,                 -- mot de passe envoyé par la base à la fonction « equipe-pseudos »
  url_fonction   text not null,
  dernier_reveil timestamptz,
  dernier_bilan  jsonb
);
revoke all on prive.equipe_config from public, anon, authenticated;
insert into prive.equipe_config (secret, url_fonction)
values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
        'https://ijpbplzbjohfrqwnvrqv.supabase.co/functions/v1/equipe-pseudos');

create function public.equipe_fonction_config() returns jsonb
language sql stable security definer set search_path = ''
as $$ select jsonb_build_object('secret', secret) from prive.equipe_config $$;

-- Joueurs à relire : p_match donné = retenus et remplaçants de ce match ; sinon tous les joueurs actuels,
-- les moins récemment relus d'abord (bouton « Mettre à jour les pseudos »).
create function public.equipe_a_relire(p_match bigint default null) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'uid', j.uid) order by j.pseudo_lu_le nulls first, j.id), '[]')
    from public.equipe_joueurs j
   where not j.ancien and (p_match is null or exists (select 1 from public.equipe_compositions c where c.match_id = p_match and c.joueur_id = j.id))
$$;

-- Matchs dont les pseudos sont à relire maintenant (dans les X heures avant le début, pas encore relus).
create function public.equipe_matchs_a_relire() returns setof bigint
language sql stable security definer set search_path = ''
as $$
  select e.id from public.equipe_matchs e
   where e.statut = 'prevu' and e.pseudos_relus_le is null and e.composition_le is not null
     and e.debut > clock_timestamp()
     and e.debut <= clock_timestamp() + make_interval(hours => public.equipe_param_int('equipe_pseudos_avant_h', 2))
$$;

-- Résultat d'une lecture : pseudo changé = historique ; la date de lecture est notée dans tous les cas « trouvé ».
create function public.equipe_noter_pseudo(p_joueur bigint, p_resultat text, p_pseudo text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_anc text; v_ps text := trim(coalesce(p_pseudo, ''));
begin
  select pseudo into v_anc from public.equipe_joueurs where id = p_joueur;
  if not found then return jsonb_build_object('change', false); end if;
  if p_resultat <> 'trouve' or v_ps = '' then return jsonb_build_object('change', false); end if;
  update public.equipe_joueurs set pseudo = v_ps, pseudo_lu_le = clock_timestamp() where id = p_joueur;
  if v_anc is distinct from v_ps then
    insert into public.equipe_pseudos_historique (joueur_id, ancien, nouveau) values (p_joueur, v_anc, v_ps);
    return jsonb_build_object('change', true);
  end if;
  return jsonb_build_object('change', false);
end $$;

create function public.equipe_match_relu(p_match bigint, p_bilan jsonb) returns void
language sql security definer set search_path = ''
as $$
  update public.equipe_matchs set pseudos_relus_le = clock_timestamp() where id = p_match;
  update prive.equipe_config set dernier_bilan = p_bilan where id;
$$;

-- Base → fonction : réveil toutes les 10 minutes (pg_cron), seulement s'il y a un match dont les pseudos sont à relire.
create function public.equipe_pseudos_reveil() returns text
language plpgsql security definer set search_path = ''
as $$
declare c prive.equipe_config%rowtype;
begin
  select * into c from prive.equipe_config;
  if not found then return 'sans réglage'; end if;
  if not exists (select 1 from public.equipe_matchs_a_relire()) then return 'rien à relire'; end if;
  update prive.equipe_config set dernier_reveil = clock_timestamp() where id;
  if to_regnamespace('net') is null then return 'pg_net absent'; end if;
  execute 'select net.http_post(url := $1, body := ''{}''::jsonb, headers := $2, timeout_milliseconds := 60000)'
    using c.url_fonction, jsonb_build_object('Content-Type', 'application/json', 'x-equipe-cle', c.secret);
  return 'fonction appelée';
end $$;

revoke all on function public.equipe_fonction_config(), public.equipe_a_relire(bigint), public.equipe_matchs_a_relire(),
  public.equipe_noter_pseudo(bigint, text, text), public.equipe_match_relu(bigint, jsonb), public.equipe_pseudos_reveil()
  from public, anon, authenticated;
grant execute on function public.equipe_fonction_config(), public.equipe_a_relire(bigint), public.equipe_matchs_a_relire(),
  public.equipe_noter_pseudo(bigint, text, text), public.equipe_match_relu(bigint, jsonb)
  to service_role;

-- Tâche toutes les 10 minutes (pg_cron, absent de la base locale de test).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dfmm-equipe-pseudos', '*/10 * * * *', 'select public.equipe_pseudos_reveil()');
  end if;
end $$;

commit;
