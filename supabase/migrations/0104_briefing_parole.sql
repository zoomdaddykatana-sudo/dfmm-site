-- =====================================================================
-- DFMM · Salle de briefing · droits de la voix en direct, main levée · migration 0104
-- Refonte du briefing, session 5 (docs/REFONTE-BRIEFING.md, travaux 5 et 14, partie F3).
--   - un spectateur (membre) lève la main ; l'hôte accorde ou refuse la parole, puis peut la retirer. La parole donne le
--     micro, jamais le dessin. Une ligne par demande en cours, supprimée au refus, au retrait, au changement de rôle et à la
--     fermeture : aucun historique. Un visiteur extérieur ne peut pas demander la parole ;
--   - un salon vocal par ouverture de séance : un ancien laissez-passer n'ouvre pas la séance rouverte ;
--   - droit perdu pendant l'appel (retrait, rôle, parole, visite finie, suspension, fermeture) : la base réveille la fonction
--     « briefing-coupure », qui compare les présents aux droits et retire chez LiveKit ceux qui n'en ont plus. La tâche de
--     chaque minute sert de secours ; elle n'appelle rien si aucun salon n'est en service.
-- Signatures inchangées pour les fonctions existantes. Aucune donnée supprimée.
-- =====================================================================
begin;

-- ---------- Ouvertures ----------
alter table public.briefing_seances add column ouverture integer not null default 1;
create function public.briefing_ouverture() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin new.ouverture := old.ouverture + 1; return new; end $$;
create trigger ouverture before update of statut on public.briefing_seances
  for each row when (old.statut = 'fermee' and new.statut = 'ouverte') execute function public.briefing_ouverture();

create function public.briefing_salle(p_seance bigint, p_ouverture integer) returns text
language sql immutable set search_path = ''
as $$ select 'dfmm-briefing-' || p_seance || '-' || p_ouverture $$;

-- ---------- Main levée ----------
-- Clé (seance_id, id) : le direct annonce une suppression à toute la séance, avec ces deux nombres seulement, jamais le membre.
create table public.briefing_parole (
  id        bigint generated always as identity,
  seance_id bigint not null,
  membre_id bigint not null,
  etat      text not null default 'demande' check (etat in ('demande', 'accordee')),
  cree_le   timestamptz not null default clock_timestamp(),
  primary key (seance_id, id),
  unique (seance_id, membre_id),
  foreign key (seance_id, membre_id) references public.briefing_invites (seance_id, membre_id) on delete cascade
);
alter table public.briefing_parole enable row level security;
revoke all on public.briefing_parole from public, anon, authenticated;
grant select on public.briefing_parole to authenticated;
grant all on public.briefing_parole to service_role;
-- L'hôte et le demandeur, personne d'autre.
create function public.briefing_parole_visible(p_seance bigint, p_membre bigint) returns boolean
language sql stable security definer set search_path = ''
as $$ select case public.briefing_role(p_seance) when 'hote' then true when 'ecoute' then
        exists (select 1 from public.membres m where m.id = p_membre and m.user_id = (select auth.uid())) else false end $$;
create policy "hôte et demandeur lisent" on public.briefing_parole for select to authenticated
  using (public.briefing_parole_visible(seance_id, membre_id));
alter publication supabase_realtime add table public.briefing_parole;

-- Dernière main levée, pour espacer les demandes. Vidé à la fermeture, hors sauvegarde.
create table prive.briefing_mains (
  seance_id bigint not null,
  membre_id bigint not null,
  leve_le   timestamptz not null default clock_timestamp(),
  primary key (seance_id, membre_id),
  foreign key (seance_id, membre_id) references public.briefing_invites (seance_id, membre_id) on delete cascade
);
revoke all on prive.briefing_mains from public, anon, authenticated;

-- Droit au micro : à part du rôle, qui donne le dessin.
create function public.briefing_peut_parler(p_role text, p_seance bigint, p_membre bigint) returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(p_role in ('hote', 'parle') or (p_role = 'ecoute' and exists (select 1 from public.briefing_parole p
        where p.seance_id = p_seance and p.membre_id = p_membre and p.etat = 'accordee')), false) $$;

-- État de la parole pour qui demande ; nul : plus d'accès. Les autres invités ne voient ni demande ni réponse.
create function public.briefing_paroles(p_seance bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_role text := public.briefing_role(p_seance); v_moi bigint;
begin
  if v_role is null then return null; end if;
  if v_role = 'hote' then
    return jsonb_build_object('role', v_role, 'parle', true, 'demandes', coalesce((select jsonb_agg(jsonb_build_object('membre_id', m.id, 'nom', m.nom_gamer, 'etat', p.etat) order by p.cree_le, p.id)
      from public.briefing_parole p join public.membres m on m.id = p.membre_id where p.seance_id = p_seance), '[]'));
  end if;
  select m.id into v_moi from public.membres m where m.user_id = (select auth.uid());
  return jsonb_build_object('role', v_role, 'parle', public.briefing_peut_parler(v_role, p_seance, v_moi),
    'etat', (select p.etat from public.briefing_parole p where p.seance_id = p_seance and p.membre_id = v_moi));
end $$;

-- Le spectateur lève la main, la baisse ou rend la parole.
create function public.briefing_main(p_seance bigint, p_lever boolean) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare v_role text; v_moi bigint;
begin
  perform 1 from public.briefing_seances where id = p_seance and statut = 'ouverte' for share;
  v_role := public.briefing_role(p_seance);
  if v_role is null then raise exception 'Séance fermée ou réservée aux invités.'; end if;
  select i.membre_id into v_moi from public.briefing_invites i join public.membres m on m.id = i.membre_id
   where i.seance_id = p_seance and m.user_id = (select auth.uid()) for update of i;
  if v_moi is null or v_role = 'hote' then raise exception 'Réservé aux membres invités.'; end if;
  if not coalesce(p_lever, false) then
    delete from public.briefing_parole where seance_id = p_seance and membre_id = v_moi;
    return public.briefing_paroles(p_seance);
  end if;
  if v_role <> 'ecoute' then raise exception 'Tu peux déjà parler.'; end if;
  if not exists (select 1 from public.briefing_parole p where p.seance_id = p_seance and p.membre_id = v_moi) then
    if exists (select 1 from prive.briefing_mains b where b.seance_id = p_seance and b.membre_id = v_moi and b.leve_le > clock_timestamp() - interval '10 seconds') then
      raise exception 'Attends quelques secondes avant de lever la main de nouveau.';
    end if;
    insert into prive.briefing_mains (seance_id, membre_id) values (p_seance, v_moi) on conflict (seance_id, membre_id) do update set leve_le = excluded.leve_le;
    insert into public.briefing_parole (seance_id, membre_id) values (p_seance, v_moi);
  end if;
  return public.briefing_paroles(p_seance);
end $$;

-- L'hôte : accorder, refuser, retirer.
create function public.briefing_parole_decider(p_seance bigint, p_membre bigint, p_decision text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  perform 1 from public.briefing_seances where id = p_seance and statut = 'ouverte' for share;
  if not found then raise exception 'Séance fermée.'; end if;
  if p_decision = 'accorder' then
    if public.briefing_role_de((select m.user_id from public.membres m where m.id = p_membre), p_seance) is distinct from 'ecoute' then
      raise exception 'Ce membre n''écoute plus cette séance.';
    end if;
    update public.briefing_parole set etat = 'accordee' where seance_id = p_seance and membre_id = p_membre;
    if not found then raise exception 'Cette demande a été retirée.'; end if;
  elsif p_decision in ('refuser', 'retirer') then
    delete from public.briefing_parole where seance_id = p_seance and membre_id = p_membre and etat = case p_decision when 'refuser' then 'demande' else 'accordee' end;
  else
    raise exception 'Décision inconnue.';
  end if;
  return public.briefing_paroles(p_seance);
end $$;

-- ---------- Salons vocaux en service (aucun nom, aucune présence) ----------
-- demandes : coupures demandées ; faites : coupures vérifiées chez LiveKit. vu_le : dernier laissez-passer ou dernier présent.
create table prive.briefing_voix_salles (
  salle     text primary key,
  seance_id bigint not null,
  vu_le     timestamptz not null default clock_timestamp(),
  demandes  integer not null default 0,
  faites    integer not null default 0
);
create table prive.briefing_voix_config (
  id           boolean primary key default true check (id),
  secret       text not null,                 -- mot de passe envoyé par la base à la fonction « briefing-coupure »
  url_fonction text not null
);
revoke all on prive.briefing_voix_salles, prive.briefing_voix_config from public, anon, authenticated;
insert into prive.briefing_voix_config (secret, url_fonction)
values (replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'https://ijpbplzbjohfrqwnvrqv.supabase.co/functions/v1/briefing-coupure');
-- Anciens salons (un par séance, sans numéro d'ouverture) : fermés au premier contrôle.
insert into prive.briefing_voix_salles (salle, seance_id, demandes) select 'dfmm-briefing-' || id, id, 1 from public.briefing_seances where statut = 'ouverte';

create function public.briefing_voix_config() returns jsonb
language sql stable security definer set search_path = ''
as $$ select jsonb_build_object('secret', secret) from prive.briefing_voix_config $$;

-- Appel de la fonction, une fois par opération, sans jamais bloquer l'action en cours.
create function public.briefing_voix_appeler() returns text
language plpgsql security definer set search_path = ''
as $$
declare c prive.briefing_voix_config%rowtype;
begin
  if current_setting('dfmm.voix_appelee', true) = txid_current()::text then return 'déjà appelée'; end if;
  perform set_config('dfmm.voix_appelee', txid_current()::text, true);
  select * into c from prive.briefing_voix_config;
  if not found then return 'sans réglage'; end if;
  if to_regnamespace('net') is null then return 'pg_net absent'; end if;
  execute 'select net.http_post(url := $1, body := ''{}''::jsonb, headers := $2, timeout_milliseconds := 30000)'
    using c.url_fonction, jsonb_build_object('Content-Type', 'application/json', 'x-briefing-cle', c.secret);
  return 'fonction appelée';
exception when others then
  return 'appel impossible';   -- la tâche de chaque minute reprendra
end $$;
create function public.briefing_voix_couper(p_seance bigint) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update prive.briefing_voix_salles set demandes = demandes + 1 where seance_id = p_seance;
  if found then perform public.briefing_voix_appeler(); end if;
end $$;

-- Chaque minute : demandes de parole sans accès retirées, salons oubliés effacés, puis contrôle s'il reste un salon.
create function public.briefing_voix_reveil() returns text
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.briefing_parole p using public.membres m
   where m.id = p.membre_id and public.briefing_role_de(m.user_id, p.seance_id) is distinct from 'ecoute';
  delete from prive.briefing_voix_salles v where v.vu_le < clock_timestamp() - interval '1 day'
    and not exists (select 1 from public.briefing_seances s where s.id = v.seance_id and s.statut = 'ouverte');
  if not exists (select 1 from prive.briefing_voix_salles) then return 'rien à contrôler'; end if;
  return public.briefing_voix_appeler();
end $$;

-- Ce que la fonction doit faire respecter : par salon, qui a droit d'y être, et avec quel droit au micro.
create function public.briefing_voix_controle() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('salle', v.salle, 'demandes', v.demandes, 'ouverte', s.id is not null,
    'permis', case when s.id is null then '{}'::jsonb else jsonb_build_object('hote', true)
      || coalesce((select jsonb_object_agg('m' || m.id, public.briefing_peut_parler(r.role, s.id, m.id))
           from public.briefing_invites i join public.membres m on m.id = i.membre_id cross join lateral (select public.briefing_role_de(m.user_id, s.id) as role) r
          where i.seance_id = s.id and r.role in ('parle', 'ecoute')), '{}')
      || coalesce((select jsonb_object_agg('v' || x.user_id, false) from public.briefing_visiteurs x
          where x.seance_id = s.id and public.briefing_role_de(x.user_id, s.id) = 'ecoute'), '{}') end) order by v.salle), '[]')
    from prive.briefing_voix_salles v
    left join public.briefing_seances s on s.id = v.seance_id and s.statut = 'ouverte' and v.salle = public.briefing_salle(s.id, s.ouverture)
$$;
-- Résultat vérifié d'un salon. Vide depuis 15 minutes (plus long qu'un laissez-passer) : il n'est plus surveillé.
create function public.briefing_voix_bilan(p_salle text, p_demandes integer, p_presents integer) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update prive.briefing_voix_salles set faites = greatest(faites, least(p_demandes, demandes)),
         vu_le = case when p_presents > 0 then clock_timestamp() else vu_le end where salle = p_salle;
  delete from prive.briefing_voix_salles where salle = p_salle and p_presents = 0 and faites >= demandes and vu_le < clock_timestamp() - interval '15 minutes';
end $$;
-- L'hôte : une coupure demandée n'est pas encore vérifiée.
create function public.briefing_coupure(p_seance bigint) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.briefing_verifier_admin();
  return exists (select 1 from prive.briefing_voix_salles v where v.seance_id = p_seance and v.demandes > v.faites);
end $$;

-- ---------- Droits perdus ----------
create function public.briefing_droit_perdu() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'briefing_invites' and tg_op = 'UPDATE' then
    delete from public.briefing_parole where seance_id = new.seance_id and membre_id = new.membre_id;
  end if;
  perform public.briefing_voix_couper(old.seance_id);
  return null;
end $$;
create trigger droit_perdu after update of role on public.briefing_invites for each row when (old.role is distinct from new.role) execute function public.briefing_droit_perdu();
create trigger droit_retire after delete on public.briefing_invites for each row execute function public.briefing_droit_perdu();
create trigger parole_retiree after delete on public.briefing_parole for each row when (old.etat = 'accordee') execute function public.briefing_droit_perdu();
create trigger visite_retiree after delete on public.briefing_visiteurs for each row execute function public.briefing_droit_perdu();
create trigger visite_ailleurs after update of seance_id on public.briefing_visiteurs for each row when (old.seance_id is distinct from new.seance_id) execute function public.briefing_droit_perdu();

-- Fermeture, à la main ou par le ménage : visites, demandes et réponses effacées, salon fermé.
create or replace function public.briefing_fin_visite() returns trigger language plpgsql security definer set search_path='' as $$
begin
  delete from public.briefing_visiteurs where seance_id=new.id;
  delete from public.briefing_parole where seance_id=new.id;
  delete from prive.briefing_mains where seance_id=new.id;
  perform public.briefing_voix_couper(new.id);
  return new;
end $$;

-- ---------- Laissez-passer ----------
-- Séance ouverte exigée, même pour l'hôte. duree : 60 secondes au plus, moins si la visite finit avant.
create or replace function public.briefing_voix_acces(p_user uuid, p_seance bigint) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare v_role text; v_m public.membres%rowtype; v_s public.briefing_seances%rowtype; v_fin timestamptz; v_duree int := 60; v_salle text;
begin
  select * into v_s from public.briefing_seances where id = p_seance and statut = 'ouverte' for share;
  if not found then return null; end if;
  v_role := public.briefing_role_de(p_user, p_seance);
  if v_role is null then return null; end if;
  if v_role = 'ecoute' then
    select expiration into v_fin from public.briefing_visiteurs where user_id = p_user and seance_id = p_seance;
    if found then v_duree := least(60, floor(extract(epoch from v_fin - clock_timestamp())))::int; end if;
    if v_duree < 1 then return null; end if;
  end if;
  v_salle := public.briefing_salle(p_seance, v_s.ouverture);
  insert into prive.briefing_voix_salles (salle, seance_id) values (v_salle, p_seance) on conflict (salle) do update set vu_le = excluded.vu_le;
  if v_fin is not null then
    return jsonb_build_object('role', 'ecoute', 'parle', false, 'duree', v_duree, 'salle', v_salle, 'identite', 'v' || p_user, 'nom', 'Visiteur');
  end if;
  select * into v_m from public.membres m where m.user_id = p_user;
  return jsonb_build_object('role', v_role, 'parle', public.briefing_peut_parler(v_role, p_seance, v_m.id), 'duree', v_duree, 'salle', v_salle,
    'identite', case when v_role = 'hote' then 'hote' else 'm' || v_m.id end,
    'nom', case when v_role = 'hote' then 'Katana' else v_m.nom_gamer end);
end $$;

-- ---------- Séance : la parole en plus, le reste comme en 0102 ----------
create or replace function public.briefing_seance(p_seance bigint) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_role text := public.briefing_role(p_seance); v_s public.briefing_seances%rowtype; v_moi bigint; v_calque bigint; v_vide bigint; v_dep bigint;
begin
  if v_role is null then raise exception 'Séance fermée ou réservée aux invités.'; end if;
  select * into v_s from public.briefing_seances where id = p_seance;
  select m.id into v_moi from public.membres m where m.user_id = (select auth.uid());
  select k.id into v_calque from public.briefing_calques k where k.id = v_s.calque_id and k.carte_id = v_s.carte_id;
  v_vide := public.briefing_dernier_vide(p_seance, v_s.carte_id, v_calque);
  -- « depuis » sert à l'ancienne version du site : changer de phase y vide aussi l'historique d'annulation.
  -- Une ligne « calque » sans acteur annonce seulement des icônes corrigées (0101).
  select greatest(v_vide, coalesce(max(f.id), 0)) into v_dep from public.briefing_flux f
   where f.seance_id = p_seance and (f.type = 'carte' or (f.type = 'calque' and f.acteur is not null));
  return jsonb_build_object('id', v_s.id, 'titre', v_s.titre, 'statut', v_s.statut, 'role', v_role, 'moi', v_moi,
    'dessin_invites', v_s.dessin_invites, 'parole', public.briefing_paroles(p_seance), 'depuis', v_dep, 'vide', v_vide,
    'place', case when v_role = 'hote' then v_s.direct_octets * 100 / (public.equipe_param_int('briefing_direct_max_ko', 5120) * 1024::bigint) end,
    'carte', (select jsonb_build_object('id', c.id, 'nom', c.nom, 'fichier', c.fichier, 'largeur', c.largeur, 'hauteur', c.hauteur,
                'icones', (select i.donnees from public.briefing_icones i where i.carte_id = c.id))
                from public.briefing_cartes c where c.id = v_s.carte_id),
    'cartes', case when v_role = 'hote' then coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom) order by c.nom) from public.briefing_cartes c), '[]') end,
    'calques', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'nom', k.nom) order by k.ordre, k.nom)
                  from public.briefing_calques k where k.carte_id = v_s.carte_id), '[]'),
    'calque', (select jsonb_build_object('id', k.id, 'nom', k.nom, 'donnees', k.donnees) from public.briefing_calques k where k.id = v_calque),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('membre_id', m.id, 'nom', m.nom_gamer, 'role', i.role) order by i.role desc, m.nom_gamer)
                  from public.briefing_invites i join public.membres m on m.id = i.membre_id where i.seance_id = p_seance), '[]'),
    'traits', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'membre_id', f.membre_id, 'd', f.donnees) order by f.id)
                  from public.briefing_traits(p_seance, v_s.carte_id, v_calque) f), '[]'),
    'vue', (select f.donnees from public.briefing_flux f where f.seance_id = p_seance and f.type = 'vue' and f.carte_id = v_s.carte_id order by f.id desc limit 1),
    'dernier', (select coalesce(max(f.id), 0) from public.briefing_flux f where f.seance_id = p_seance));
end $$;

-- ---------- Droits sur les fonctions ----------
revoke all on function public.briefing_ouverture(), public.briefing_salle(bigint, integer), public.briefing_peut_parler(text, bigint, bigint),
  public.briefing_voix_config(), public.briefing_voix_appeler(), public.briefing_voix_couper(bigint), public.briefing_voix_reveil(),
  public.briefing_voix_controle(), public.briefing_voix_bilan(text, integer, integer), public.briefing_droit_perdu() from public, anon, authenticated;
grant execute on function public.briefing_voix_config(), public.briefing_voix_controle(), public.briefing_voix_bilan(text, integer, integer) to service_role;
revoke all on function public.briefing_parole_visible(bigint, bigint), public.briefing_paroles(bigint), public.briefing_main(bigint, boolean),
  public.briefing_parole_decider(bigint, bigint, text), public.briefing_coupure(bigint) from public, anon;
grant execute on function public.briefing_parole_visible(bigint, bigint), public.briefing_paroles(bigint), public.briefing_main(bigint, boolean),
  public.briefing_parole_decider(bigint, bigint, text), public.briefing_coupure(bigint) to authenticated;

-- Contrôle de secours chaque minute (pg_cron, absent de la base locale de test).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('dfmm-briefing-voix', '* * * * *', 'select public.briefing_voix_reveil()');
  end if;
end $$;

commit;
