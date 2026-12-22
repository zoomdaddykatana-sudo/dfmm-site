-- Migration 0099 : alias stable (décisions de Katana du 22/12/2026).
-- L'alias permet de reconnaître un joueur : il ne change que sur demande du joueur, acceptée par l'administration.
-- Un alias déjà pris, ou trop ressemblant à celui d'un autre membre, n'est pas disponible. Les anciens alias sont gardés.
-- Réexécutable sans effet double.

-- ---------- 1. Anciens alias ----------
create table if not exists public.alias_anciens (
  id bigint generated always as identity primary key,
  membre_id bigint not null references public.membres(id) on delete cascade,
  alias text not null,
  fin timestamptz not null default clock_timestamp()
);
create index if not exists alias_anciens_membre_idx on public.alias_anciens (membre_id);
alter table public.alias_anciens enable row level security;
revoke all on public.alias_anciens from public, anon, authenticated;
grant select on public.alias_anciens to authenticated;
grant all on public.alias_anciens to service_role;
drop policy if exists "admin lit" on public.alias_anciens;
create policy "admin lit" on public.alias_anciens for select to authenticated using ((select public.est_admin()));

create or replace function public.alias_garder_ancien() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.donnees_effacees and not old.donnees_effacees then
    delete from public.alias_anciens where membre_id = new.id;
    update public.demandes set details = details - 'alias' - 'ancien' where membre_id = new.id and type = 'alias';
  elsif new.alias is distinct from old.alias and old.alias is not null and not new.donnees_effacees then
    insert into public.alias_anciens (membre_id, alias) values (new.id, old.alias);
  end if;
  return null;
end $$;
drop trigger if exists alias_garder_ancien on public.membres;
create trigger alias_garder_ancien after update of alias, donnees_effacees on public.membres
  for each row execute function public.alias_garder_ancien();

-- ---------- 2. Ressemblance entre deux alias ----------
-- Forme comparée : sans accents, majuscules, espaces, symboles ni polices décorées ; lettres cyrilliques et grecques jumelles ;
-- chiffres du début et de la fin retirés ; chiffres écrits à la place de lettres (0 = o, 1 = i, 3 = e…) ; lettres doublées réduites.
create or replace function public.alias_forme(p_texte text) returns text
language plpgsql immutable set search_path = '' as $$
declare s text; t text;
begin
  s := lower(normalize(lower(normalize(coalesce(p_texte, ''), NFKD)), NFKD));
  s := translate(s, 'авекмнорстухіјѕαβεικνορτυχøðłıƨᴀʙᴄᴅᴇɢʜɪᴊᴋʟᴍɴᴏᴘʀᴛᴜᴠᴡʏᴢ',
                    'abekmhopctyxijsabeiknoptuxodlisabcdeghijklmnoprtuvwyz');
  s := regexp_replace(s, '[^[:alnum:]]', '', 'g');
  t := regexp_replace(s, '^[0-9]+|[0-9]+$', '', 'g');
  if length(t) >= 3 then s := t; end if;
  s := translate(s, '01345789ly', 'oieastbgii');
  return regexp_replace(s, '(.)\1+', '\1', 'g');
end $$;

-- Nombre de lettres à changer, ajouter ou retirer pour passer de l'un à l'autre.
create or replace function public.alias_ecart(a text, b text) returns int
language plpgsql immutable set search_path = '' as $$
declare v int[]; w int[]; i int; j int;
begin
  if abs(length(a) - length(b)) > 2 then return 99; end if;
  v := array(select g from generate_series(0, length(b)) g);
  for i in 1..length(a) loop
    w := array[i];
    for j in 1..length(b) loop
      w := w || least(w[j] + 1, v[j + 1] + 1, v[j] + (substr(a, i, 1) <> substr(b, j, 1))::int);
    end loop;
    v := w;
  end loop;
  return v[length(b) + 1];
end $$;

-- Un des deux alias est un mot entier (4 lettres au moins) de l'autre : « Rivo » et « Rivo Gaming ».
create or replace function public.alias_mot(p_forme text, p_autre text) returns boolean
language sql immutable set search_path = '' as $$
  select length(p_forme) >= 4 and exists (
    select 1 from regexp_split_to_table(normalize(coalesce(p_autre, ''), NFKC), '[^[:alnum:]]+') x where public.alias_forme(x) = p_forme)
$$;

create or replace function public.alias_ressemble(p_a text, p_b text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare a text := public.alias_forme(p_a); b text := public.alias_forme(p_b); n int;
begin
  if a = '' or b = '' then return false; end if;
  if a = b then return true; end if;
  n := least(length(a), length(b));
  if n >= 5 and public.alias_ecart(a, b) <= (case when n >= 9 then 2 else 1 end) then return true; end if;
  return public.alias_mot(a, p_b) or public.alias_mot(b, p_a);
end $$;

-- Pris : l'alias d'un autre membre est le même ou lui ressemble, ou c'est le pseudo de jeu d'un autre membre.
-- Les inscriptions refusées et les données effacées ne bloquent rien.
create or replace function public.alias_pris(p_alias text, p_membre bigint default null) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membres m
                  where m.id is distinct from p_membre and m.statut <> 'refuse' and not m.donnees_effacees
                    and (public.alias_ressemble(p_alias, m.alias)
                      or exists (select 1 from public.comptes_jeu c where c.membre_id = m.id and c.statut <> 'remplace'
                                   and public.alias_forme(c.pseudo) = public.alias_forme(p_alias))))
$$;

-- Formulaire d'inscription (visiteur) : oui ou non, sans dire qui.
create or replace function public.alias_disponible(p_alias text) returns boolean
language sql stable security definer set search_path = '' as $$
  select length(coalesce(p_alias, '')) <= 100 and length(regexp_replace(coalesce(p_alias, ''), '[^[:alnum:]]', '', 'g')) >= 2
     and not public.alias_pris(p_alias)
$$;

-- ---------- 3. Demande du joueur ----------
alter table public.demandes drop constraint if exists demandes_type_check;
alter table public.demandes add constraint demandes_type_check
  check (type in ('compte2', 'compte_actif', 'retrait', 'pseudo', 'effacement', 'alias'));

create or replace function public.demander_alias(p_alias text) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.membres%rowtype; v_alias text := regexp_replace(trim(coalesce(p_alias, '')), '\s+', ' ', 'g');
begin
  select * into m from public.membres where user_id = (select auth.uid());
  if not found then raise exception 'Aucune fiche membre liée à ce compte.'; end if;
  if m.statut <> 'actif' or m.donnees_effacees then raise exception 'Cette démarche est réservée aux membres actifs.'; end if;
  perform public.verifier_longueur(v_alias, 'court', 'alias');
  if length(regexp_replace(v_alias, '[^[:alnum:]]', '', 'g')) < 2 then
    raise exception 'L''alias doit contenir au moins 2 lettres ou chiffres.';
  end if;
  if v_alias = m.alias then raise exception 'C''est déjà votre alias.'; end if;
  if public.alias_pris(v_alias, m.id) then
    raise exception 'Cet alias n''est pas disponible (déjà pris, ou trop ressemblant à celui d''un autre membre). Choisissez-en un autre.';
  end if;
  insert into public.demandes (membre_id, type, details)
  values (m.id, 'alias', jsonb_build_object('alias', v_alias, 'ancien', m.alias));
  return 'en_attente';
end $$;

revoke all on function public.alias_garder_ancien(), public.alias_forme(text), public.alias_ecart(text, text), public.alias_mot(text, text),
  public.alias_ressemble(text, text), public.alias_pris(text, bigint), public.alias_disponible(text), public.demander_alias(text)
  from public, anon, authenticated;
grant execute on function public.alias_disponible(text) to anon, authenticated, service_role;
grant execute on function public.demander_alias(text) to authenticated;

-- ---------- 4. Décision de l'administration ----------
CREATE OR REPLACE FUNCTION public.decider_demande(p_demande bigint, p_decision text, p_motif text DEFAULT NULL::text, p_pseudo_valide text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.demandes%rowtype; m public.membres%rowtype; v_cpt bigint; v_max int; v_jours int; v_txt text;
begin
  if not public.est_admin() then raise exception 'Accès réservé à l''administrateur.'; end if;
  select * into d from public.demandes where id = p_demande for update;
  if not found then raise exception 'Demande introuvable.'; end if;
  if d.statut not in ('en_attente', 'precisions') then raise exception 'Cette demande a déjà été traitée.'; end if;
  select * into m from public.membres where id = d.membre_id for update;
  v_txt := case d.type when 'compte2' then 'ajout d''un 2e compte' when 'compte_actif' then 'changement de compte actif'
           when 'pseudo' then 'changement de pseudo' when 'retrait' then 'retrait' when 'alias' then 'changement d''alias' else d.type end;

  if p_decision in ('refuser', 'precisions') then
    if coalesce(trim(p_motif), '') = '' then raise exception 'Le motif est obligatoire.'; end if;
    update public.demandes set statut = case when p_decision = 'refuser' then 'refusee' else 'precisions' end,
      motif_decision = trim(p_motif), decide_le = clock_timestamp() where id = d.id;
    insert into public.journal (type, objet, decision, motif)
    values ('Demande', 'DFMM-' || m.matricule, case when p_decision = 'refuser' then 'Demande refusée : ' else 'Précisions demandées : ' end || v_txt, trim(p_motif));
    perform public.notifier(m.id, case when p_decision = 'refuser' then 'Votre demande (' || v_txt || ') est refusée. Motif : ' else 'Katana demande des précisions sur votre demande (' || v_txt || ') : ' end || trim(p_motif));
    return d.statut;
  elsif p_decision <> 'accepter' then
    raise exception 'Décision inconnue.';
  end if;

  if d.type = 'compte2' then
    v_max := (public.lire_param('comptes_max') #>> '{}')::int;
    if (select count(*) from public.comptes_jeu where membre_id = m.id and statut <> 'remplace') >= v_max then
      raise exception 'Ce membre a déjà le nombre maximum de comptes (%).', v_max;
    end if;
    if exists (select 1 from public.comptes_jeu where uid = d.details->>'uid') then raise exception 'Cet UID est déjà enregistré.'; end if;
    insert into public.comptes_jeu (membre_id, uid, pseudo, statut) values (m.id, d.details->>'uid', d.details->>'pseudo', 'en_pause')
    returning id into v_cpt;
    insert into public.pseudos_historique (compte_id, pseudo, debut) values (v_cpt, d.details->>'pseudo', clock_timestamp());
    if coalesce((d.details->>'activer')::boolean, false) then
      perform public.activer_compte(m.id, v_cpt);
      update public.membres set dernier_changement_compte = clock_timestamp() where id = m.id;
    end if;
  elsif d.type = 'compte_actif' then
    v_jours := (public.lire_param('delai_changement_compte_jours') #>> '{}')::int;
    if m.dernier_changement_compte is not null and clock_timestamp() < m.dernier_changement_compte + make_interval(days => v_jours) then
      raise exception 'Le délai de % jours depuis le dernier changement n''est pas écoulé.', v_jours;
    end if;
    perform public.activer_compte(m.id, (d.details->>'compte_id')::bigint);
    update public.membres set dernier_changement_compte = clock_timestamp() where id = m.id;
  elsif d.type = 'pseudo' then
    if coalesce(trim(p_pseudo_valide), '') = '' then raise exception 'Indiquez le pseudo vérifié.'; end if;
    perform public.changer_pseudo((d.details->>'compte_id')::bigint, trim(p_pseudo_valide));
    d.details := d.details || jsonb_build_object('pseudo_valide', trim(p_pseudo_valide));
  elsif d.type = 'alias' then
    perform pg_advisory_xact_lock(hashtext('dfmm-alias'));
    if public.alias_pris(d.details->>'alias', m.id) then
      raise exception 'Cet alias n''est plus disponible (un autre membre a le même, ou un alias trop ressemblant). Refusez la demande en l''expliquant au joueur.';
    end if;
    update public.membres set alias = trim(d.details->>'alias') where id = m.id;
  elsif d.type = 'retrait' then
    perform public.appliquer_retrait(m.id, d.details->>'motif');
  else
    raise exception 'Ce type de demande se traite ailleurs.';
  end if;

  update public.demandes set statut = 'acceptee', decide_le = clock_timestamp(), details = d.details,
    motif_decision = nullif(trim(coalesce(p_motif, '')), '') where id = d.id;
  insert into public.journal (type, objet, decision, motif)
  values ('Demande', 'DFMM-' || m.matricule, 'Demande acceptée : ' || v_txt, nullif(trim(coalesce(p_motif, '')), ''));
  if d.type <> 'retrait' then perform public.notifier(m.id, 'Votre demande (' || v_txt || ') est acceptée.'); end if;
  return 'acceptee';
end $function$;
