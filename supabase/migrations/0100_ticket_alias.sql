-- Migration 0100 : un ticket pour changer son alias (décision de Katana du 22/12/2026).
-- Chaque inscrit validé change son alias lui-même une seule fois ; ensuite, il fait une demande à l'administration.
-- Réexécutable sans effet double.
alter table public.membres add column if not exists alias_ticket_le timestamptz;
comment on column public.membres.alias_ticket_le is 'Date d''utilisation du ticket d''alias ; vide = ticket encore disponible.';

-- Contrôles communs au ticket et à la demande : rend l'alias propre ou refuse.
create or replace function public.alias_controle(p_alias text, p_membre bigint) returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_alias text := regexp_replace(trim(coalesce(p_alias, '')), '\s+', ' ', 'g');
begin
  perform public.verifier_longueur(v_alias, 'court', 'alias');
  if length(regexp_replace(v_alias, '[^[:alnum:]]', '', 'g')) < 2 then
    raise exception 'L''alias doit contenir au moins 2 lettres ou chiffres.';
  end if;
  if v_alias = (select alias from public.membres where id = p_membre) then raise exception 'C''est déjà votre alias.'; end if;
  if public.alias_pris(v_alias, p_membre) then
    raise exception 'Cet alias n''est pas disponible (déjà pris, ou trop ressemblant à celui d''un autre membre). Choisissez-en un autre.';
  end if;
  return v_alias;
end $$;

create or replace function public.utiliser_ticket_alias(p_alias text) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.membres%rowtype; v_alias text;
begin
  perform pg_advisory_xact_lock(hashtext('dfmm-alias'));
  select * into m from public.membres where user_id = (select auth.uid()) for update;
  if not found then raise exception 'Aucune fiche membre liée à ce compte.'; end if;
  if m.statut <> 'actif' or m.donnees_effacees then raise exception 'Cette démarche est réservée aux membres actifs.'; end if;
  if m.alias_ticket_le is not null then
    raise exception 'Votre ticket est déjà utilisé. Faites une demande à l''administration.';
  end if;
  v_alias := public.alias_controle(p_alias, m.id);
  update public.membres set alias = v_alias, alias_ticket_le = clock_timestamp() where id = m.id;
  update public.demandes set statut = 'annulee', decide_le = clock_timestamp(), motif_decision = 'Alias changé avec le ticket'
   where membre_id = m.id and type = 'alias' and statut in ('en_attente', 'precisions');
  insert into public.journal (type, objet, decision) values ('Alias', 'DFMM-' || m.matricule, 'Alias changé par le joueur (ticket utilisé)');
  return v_alias;
end $$;

create or replace function public.demander_alias(p_alias text) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.membres%rowtype; v_alias text;
begin
  select * into m from public.membres where user_id = (select auth.uid());
  if not found then raise exception 'Aucune fiche membre liée à ce compte.'; end if;
  if m.statut <> 'actif' or m.donnees_effacees then raise exception 'Cette démarche est réservée aux membres actifs.'; end if;
  if m.alias_ticket_le is null then raise exception 'Vous avez encore votre ticket. Rechargez la page pour changer votre alias vous-même.'; end if;
  v_alias := public.alias_controle(p_alias, m.id);
  insert into public.demandes (membre_id, type, details)
  values (m.id, 'alias', jsonb_build_object('alias', v_alias, 'ancien', m.alias));
  return 'en_attente';
end $$;

revoke all on function public.alias_controle(text, bigint), public.utiliser_ticket_alias(text), public.demander_alias(text) from public, anon, authenticated;
grant execute on function public.utiliser_ticket_alias(text), public.demander_alias(text) to authenticated;

-- Notification du 22/12/2026 sur l'alias : le texte parle maintenant du ticket.
update public.notifications set texte = replace(replace(texte,
  'Tu peux en proposer un vrai dans Mon compte > Mes informations > « Proposer un nouvel alias ».',
  'Tu as 1 ticket pour le changer toi-même, une seule fois, dans Mon compte > Mes informations > « Changer mon alias ».'),
  'Ne mets pas ton vrai nom complet.', 'Choisis bien, et ne mets pas ton vrai nom complet.')
where texte like 'Ton alias est le nom sous lequel%« Proposer un nouvel alias »%';
