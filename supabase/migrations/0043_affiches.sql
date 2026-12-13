-- =====================================================================
-- DFMM · Affiche ou photo du lieu d'une rencontre · migration 0043
-- Demande de Katana du 13/12/2026 (« ajoute l'affiche du lieu sur les rencontres ») ; maquette « Maquette plateforme DFMM »,
-- écran Rencontres (« Affiche ou photo du lieu » en haut de la page de la rencontre).
--   - nouvel espace de stockage « affiches », PUBLIC (l'affiche est visible par tout le monde, visiteurs compris),
--     2 Mo par fichier au plus, images seulement ;
--   - Katana seul envoie, remplace et supprime une affiche (règles du stockage) ;
--   - colonne agenda_evenements.affiche (nom du fichier), renvoyée par agenda_public ;
--   - Administration > Sauvegarde, « Stockage des images » : les affiches comptées, une affiche que plus aucun
--     événement ne cite devient un fichier orphelin supprimable.
-- Aucune donnée existante n'est modifiée ni supprimée.
-- =====================================================================
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('affiches', 'affiches', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "affiches : lecture administrateur" on storage.objects for select to authenticated
  using (bucket_id = 'affiches' and (select public.est_admin()));
create policy "affiches : dépôt administrateur" on storage.objects for insert to authenticated
  with check (bucket_id = 'affiches' and (select public.est_admin()) and name ~ '^[0-9a-z-]{1,80}\.jpg$');
create policy "affiches : suppression administrateur" on storage.objects for delete to authenticated
  using (bucket_id = 'affiches' and (select public.est_admin()));

alter table public.agenda_evenements
  add column affiche text check (affiche is null or affiche ~ '^[0-9a-z-]{1,80}\.jpg$');

-- ---------- Lecture publique : nom du fichier de l'affiche ----------
create or replace function public.agenda_public() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare v_m public.membres%rowtype; v_adm boolean := coalesce((select public.est_admin()), false); v_peut boolean := false;
begin
  select * into v_m from public.membres where user_id = (select auth.uid());
  if found and v_m.statut = 'actif' and not public.est_suspendu(v_m.id, clock_timestamp()) then v_peut := true; end if;
  return jsonb_build_object(
    'maintenant', clock_timestamp(), 'admin', v_adm, 'peut_participer', v_peut,
    'evenements', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'activite', e.activite, 'type', e.type, 'titre', e.titre, 'debut', e.debut, 'rdv_min', e.rdv_min,
        'carte', e.carte, 'parametres', e.parametres, 'format', e.format, 'description', e.description,
        'lieu', e.lieu, 'participation', e.participation, 'affiche', e.affiche,
        -- Adresse exacte d'une rencontre : Katana et les inscrits seulement ; les autres savent seulement qu'elle existe.
        'adresse', case when v_adm or (v_m.id is not null and exists (select 1 from public.agenda_inscrits i where i.evenement_id = e.id and i.membre_id = v_m.id))
                        then e.adresse end,
        'adresse_cachee', e.adresse is not null and not (v_adm or (v_m.id is not null and exists (select 1 from public.agenda_inscrits i where i.evenement_id = e.id and i.membre_id = v_m.id))),
        'taille_equipe', e.taille_equipe, 'places', e.places, 'inscription_fin', e.inscription_fin,
        'inscriptions', e.inscriptions, 'ouvert', public.agenda_ouvert(e), 'retire_le', e.retire_le, 'motif_retrait', e.motif_retrait,
        'nb_inscrits', (select count(*) from public.agenda_inscrits i where i.evenement_id = e.id),
        'moi_inscrit', v_m.id is not null and exists (select 1 from public.agenda_inscrits i where i.evenement_id = e.id and i.membre_id = v_m.id),
        'mon_equipe', (select i.equipe_id from public.agenda_inscrits i where i.evenement_id = e.id and i.membre_id = v_m.id),
        'equipes', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'nom', q.nom, 'chef_moi', v_m.id is not null and q.chef_id = v_m.id,
            'membres', coalesce((select jsonb_agg(jsonb_build_object('nom_gamer', m.nom_gamer, 'matricule', m.matricule, 'chef', m.id = q.chef_id)
                                   order by i.cree_le, m.id)
                                 from public.agenda_inscrits i join public.membres m on m.id = i.membre_id where i.equipe_id = q.id), '[]'))
            order by q.cree_le, q.id) from public.agenda_equipes q where q.evenement_id = e.id), '[]'),
        'sans_equipe', (select count(*) from public.agenda_inscrits i where i.evenement_id = e.id and i.equipe_id is null),
        'rencontres', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'tour', r.tour, 'ordre', r.ordre,
            'a', r.equipe_a, 'b', r.equipe_b, 'vainqueur', r.vainqueur, 'score', r.score) order by r.tour, r.ordre)
            from public.agenda_rencontres r where r.evenement_id = e.id), '[]'),
        'inscrits', case when v_adm then coalesce((select jsonb_agg(jsonb_build_object('membre_id', m.id, 'nom_gamer', m.nom_gamer,
            'matricule', m.matricule, 'equipe_id', i.equipe_id) order by i.cree_le, m.id)
            from public.agenda_inscrits i join public.membres m on m.id = i.membre_id where i.evenement_id = e.id), '[]') end
      ) order by e.debut, e.id)
      from public.agenda_evenements e
      where e.debut > clock_timestamp() - interval '7 days'
        and (e.retire_le is null or (v_adm and e.retire_le > clock_timestamp() - interval '7 days'))), '[]'));
end $$;

-- ---------- Stockage des images (migration 0038) : affiches comptées et orphelines ----------
create or replace function public.stockage_etat() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  return jsonb_build_object(
    'dossiers', coalesce((select jsonb_object_agg(bucket_id, jsonb_build_object('fichiers', n, 'octets', o))
                            from (select bucket_id, count(*) n, coalesce(sum((metadata ->> 'size')::bigint), 0) o
                                    from storage.objects where bucket_id in ('profils', 'captures', 'affiches') group by bucket_id) t), '{}'::jsonb),
    'orphelins', coalesce((select jsonb_agg(jsonb_build_object('dossier', bucket_id, 'nom', name, 'octets', coalesce((metadata ->> 'size')::bigint, 0)) order by bucket_id, name)
                             from storage.objects o
                            where created_at < clock_timestamp() - interval '1 hour'
                              and ((bucket_id = 'captures' and not exists (select 1 from public.captures c where c.chemin = o.name))
                                or (bucket_id = 'profils' and public.profils_orphelin(o.name))
                                or (bucket_id = 'affiches' and not exists (select 1 from public.agenda_evenements e where e.affiche = o.name)))), '[]'::jsonb));
end $$;

commit;
