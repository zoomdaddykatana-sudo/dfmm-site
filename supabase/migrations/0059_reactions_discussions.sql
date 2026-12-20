-- =====================================================================
-- DFMM · Réactions aux messages des discussions · migration 0059
-- Demande de Katana du 20/12/2026 : sept réactions (🤣 🫡 😡 🔥 🍻 ♥️ 🙏), bouton sur la ligne de « Répondre,
-- Copier, Supprimer », réactions affichées en bas à droite de chaque message avec leur nombre.
--   - une seule réaction par membre et par message (comme Messenger) : en choisir une autre la remplace,
--     toucher la sienne l'enlève ;
--   - réagir : comme écrire (membre actif non suspendu, groupe ouvert ; Katana toujours) ;
--   - seuls les nombres sont montrés, pas les noms ;
--   - une réaction disparaît avec son message, ou avec la fiche de son auteur.
-- Les réactions sont rangées par code (rire, salut, colere, feu, biere, coeur, merci), les emojis sont dans le site.
-- Contenu : 1 table, 1 nouvelle fonction, discussions_lire remplacée (mêmes paramètres). Aucune donnée modifiée.
-- =====================================================================
begin;

create table public.discussions_reactions (
  message_id bigint not null references public.discussions_messages (id) on delete cascade,
  membre_id  bigint not null references public.membres (id) on delete cascade,
  code       text not null check (code in ('rire', 'salut', 'colere', 'feu', 'biere', 'coeur', 'merci')),
  cree_le    timestamptz not null default clock_timestamp(),
  primary key (message_id, membre_id)
);
create index discussions_reactions_membre on public.discussions_reactions (membre_id, cree_le);

alter table public.discussions_reactions enable row level security;
revoke all on public.discussions_reactions from anon, authenticated;
grant select on public.discussions_reactions to authenticated;
create policy "admin lit" on public.discussions_reactions for select to authenticated using ((select public.est_admin()));
grant all on public.discussions_reactions to service_role;

-- Réactions d'un message : [{c: code, n: nombre, moi: vrai si c'est la mienne}], dans l'ordre fixe des sept.
create function public.disc_reactions(p_message bigint, p_membre bigint) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('c', r.code, 'n', r.n, 'moi', r.moi)
                  order by array_position(array['rire','salut','colere','feu','biere','coeur','merci'], r.code)), '[]')
    from (select code, count(*) as n, bool_or(membre_id = p_membre) as moi
            from public.discussions_reactions where message_id = p_message group by code) r
$$;

-- Réagir à un message (ou enlever sa réaction : même code, ou p_code null). Rend les réactions du message.
create function public.discussions_reagir(p_id bigint, p_code text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false); x public.discussions_messages%rowtype;
        v_cle text; g record; v_avant text;
begin
  m := public.disc_moi();
  if m.id is null then raise exception 'Aucune fiche membre liée à ce compte.'; end if;
  select * into x from public.discussions_messages where id = p_id;
  if not found then raise exception 'Message introuvable (déjà supprimé ?).'; end if;
  select cle into v_cle from public.discussions_groupes where id = x.groupe_id;
  select * into g from public.disc_groupes(m.id, v_adm) d where d.cle = v_cle;
  if not found then raise exception 'Discussion introuvable ou réservée.'; end if;
  if not public.disc_peut_ecrire(m, v_adm, g.ferme_le) then
    raise exception 'Vous ne pouvez pas réagir ici pour le moment (membre actif non suspendu, groupe ouvert).';
  end if;
  if p_code is not null and p_code not in ('rire', 'salut', 'colere', 'feu', 'biere', 'coeur', 'merci') then
    raise exception 'Réaction inconnue.';
  end if;
  select code into v_avant from public.discussions_reactions where message_id = p_id and membre_id = m.id;
  if p_code is null or p_code = v_avant then
    delete from public.discussions_reactions where message_id = p_id and membre_id = m.id;
  else
    if not v_adm and (select count(*) from public.discussions_reactions
                       where membre_id = m.id and cree_le > clock_timestamp() - interval '1 minute') >= 30 then
      raise exception 'Trop de réactions en une minute : attendez un peu.';
    end if;
    insert into public.discussions_reactions (message_id, membre_id, code) values (p_id, m.id, p_code)
      on conflict (message_id, membre_id) do update set code = excluded.code, cree_le = clock_timestamp();
  end if;
  return public.disc_reactions(p_id, m.id);
end $$;

-- Lecture des messages : chaque message porte ses réactions ; à la relecture (p_apres), « reactions » donne
-- aussi celles des 200 derniers messages déjà chargés (à partir de « reactions_depuis »), pour les mettre à jour.
create or replace function public.discussions_lire(p_cle text, p_apres bigint default null, p_avant bigint default null) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare m public.membres; v_adm boolean := coalesce(public.est_admin(), false); g record; v_gid bigint; v_msgs jsonb; v_max bigint; v_plus boolean := false;
        v_reac jsonb; v_depuis bigint;
begin
  m := public.disc_moi();
  select * into g from public.disc_groupes(m.id, v_adm) x where x.cle = p_cle;
  if not found then raise exception 'Discussion introuvable ou réservée.'; end if;
  select id into v_gid from public.discussions_groupes where cle = p_cle;
  with l as (
    select x.id, x.texte, x.cree_le, x.membre_id, a.nom_gamer, a.matricule, a.photo_profil,
           exists (select 1 from public.admins ad where ad.user_id = a.user_id) as katana
      from public.discussions_messages x left join public.membres a on a.id = x.membre_id
     where x.groupe_id = v_gid
       and (p_apres is null or x.id > p_apres) and (p_avant is null or x.id < p_avant)
     order by case when p_apres is null then -x.id else x.id end
     limit case when p_apres is null then 51 else 200 end)
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'texte', l.texte, 'le', l.cree_le, 'nom', coalesce(l.nom_gamer, 'Membre'),
           'photo_profil', l.photo_profil, 'matricule', l.matricule, 'katana', l.katana, 'moi', m.id is not null and l.membre_id = m.id,
           'supprimer', v_adm or (m.id is not null and l.membre_id = m.id),
           'reactions', public.disc_reactions(l.id, m.id)) order by l.id), '[]'),
         max(l.id), count(*) > 50 and p_apres is null
    into v_msgs, v_max, v_plus from l;
  if v_plus then v_msgs := v_msgs - 0; end if;   -- 51e message : sert seulement à savoir s'il y en a d'autres
  if p_apres is not null and v_gid is not null then
    select min(id) into v_depuis
      from (select id from public.discussions_messages where groupe_id = v_gid and id <= p_apres order by id desc limit 200) d;
    select coalesce(jsonb_object_agg(r.message_id::text, public.disc_reactions(r.message_id, m.id)), '{}')
      into v_reac
      from (select distinct r.message_id from public.discussions_reactions r
              join public.discussions_messages x on x.id = r.message_id
             where x.groupe_id = v_gid and x.id >= v_depuis and x.id <= p_apres) r;
  end if;
  if v_gid is not null and m.id is not null and v_max is not null then
    insert into public.discussions_lus (membre_id, groupe_id, dernier_id) values (m.id, v_gid, v_max)
      on conflict (membre_id, groupe_id) do update set dernier_id = greatest(public.discussions_lus.dernier_id, excluded.dernier_id);
  end if;
  return jsonb_build_object('cle', g.cle, 'titre', g.titre, 'categorie', g.categorie, 'sous_titre', g.sous_titre,
    'ferme_le', g.ferme_le, 'ferme', g.ferme_le is not null and clock_timestamp() >= g.ferme_le,
    'ecrire', public.disc_peut_ecrire(m, v_adm, g.ferme_le), 'admin', v_adm,
    'messages', v_msgs, 'plus_anciens', v_plus, 'maintenant', clock_timestamp(),
    'reactions', v_reac, 'reactions_depuis', v_depuis);
end $$;

revoke all on function public.disc_reactions(bigint, bigint) from public, anon, authenticated;
revoke all on function public.discussions_reagir(bigint, text) from public, anon;
grant execute on function public.discussions_reagir(bigint, text) to authenticated;

commit;
