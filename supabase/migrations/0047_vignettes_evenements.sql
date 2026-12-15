-- =====================================================================
-- DFMM · Vignettes de partage des événements · migration 0047
-- Décision de Katana du 15/12/2026 (priorité 1 de DFMM Community) : chaque événement de l'agenda a sa vignette
-- (image 1200 × 630 dessinée par le site quand Katana enregistre l'événement) et sa petite page de partage
-- (e/<n°>.html, créée par GitHub) que Facebook et Messenger lisent.
--   - colonne agenda_evenements.vignette (nom du fichier, espace public « affiches », envoyé par Katana seul :
--     règles de 0043 inchangées), renvoyée par agenda_public ;
--   - Administration > Sauvegarde, « Stockage des images » : une vignette citée par un événement n'est pas orpheline.
-- Rien de privé dans la vignette : titre, activité, date, heure, lieu public (jamais l'adresse exacte ni les inscrits).
-- Aucune donnée existante n'est modifiée ni supprimée.
-- =====================================================================
begin;

alter table public.agenda_evenements
  add column vignette text check (vignette is null or vignette ~ '^[0-9a-z-]{1,80}\.jpg$');

-- ---------- Lecture publique : nom du fichier de la vignette ----------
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
        'lieu', e.lieu, 'participation', e.participation, 'affiche', e.affiche, 'vignette', e.vignette,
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

-- ---------- Stockage des images : vignettes citées non orphelines ----------
create or replace function public.stockage_etat() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (select public.est_admin()) then raise exception 'Réservé à l''administrateur.'; end if;
  return jsonb_build_object(
    'dossiers', coalesce((select jsonb_object_agg(bucket_id, jsonb_build_object('fichiers', n, 'octets', o))
                            from (select bucket_id, count(*) n, coalesce(sum((metadata ->> 'size')::bigint), 0) o
                                    from storage.objects where bucket_id in ('profils', 'captures', 'affiches', 'briefing-cartes') group by bucket_id) t), '{}'::jsonb),
    'orphelins', coalesce((select jsonb_agg(jsonb_build_object('dossier', bucket_id, 'nom', name, 'octets', coalesce((metadata ->> 'size')::bigint, 0)) order by bucket_id, name)
                             from storage.objects o
                            where created_at < clock_timestamp() - interval '1 hour'
                              and ((bucket_id = 'captures' and not exists (select 1 from public.captures c where c.chemin = o.name))
                                or (bucket_id = 'profils' and public.profils_orphelin(o.name))
                                or (bucket_id = 'affiches' and not exists (select 1 from public.agenda_evenements e where (e.affiche = o.name or e.vignette = o.name)))
                                or (bucket_id = 'briefing-cartes' and not exists (select 1 from public.briefing_cartes b where b.fichier = o.name)))), '[]'::jsonb));
end $$;

commit;
