-- Base locale exclusivement. Identités fictives, tout est annulé.
begin;
insert into auth.users(id,email) select md5('fictif86-'||i)::uuid,'corrections1-'||i||'@test.invalid' from generate_series(1,30) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select md5('fictif86-'||i)::uuid,99600+i,'Essai K '||i,'actif' from generate_series(1,30) i;
insert into public.admins(user_id) values(md5('fictif86-1')::uuid);
update public.parametres set valeur='true' where cle='clans_actifs';
select set_config('test.ids',array_agg(id order by matricule)::text,true) from public.membres where matricule between 99601 and 99630;
create function pg_temp.id(i int) returns bigint language sql as $$ select (current_setting('test.ids')::bigint[])[i] $$;
create function pg_temp.j(i int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',md5('fictif86-'||i)::uuid::text,true) $$;
-- Notifications d'un joueur contenant un texte.
create function pg_temp.n(i int,t text) returns bigint language sql security definer as $$
  select count(*) from public.notifications where membre_id=pg_temp.id(i) and texte like t $$;
create function pg_temp.etat(d bigint) returns text language sql security definer as $$
  select etat||coalesce(':'||retour,'') from public.clan_dossiers where id=d $$;
create function pg_temp.dispo(i int,s text) returns void language sql security definer as $$
  update public.membres set statut=s where id=pg_temp.id(i) $$;
create function pg_temp.efface(i int) returns void language sql security definer as $$
  update public.membres set donnees_effacees=true where id=pg_temp.id(i) $$;
create function pg_temp.logo(d bigint) returns void language sql security definer as $$
  insert into storage.objects(bucket_id,name) values('clans',d||'/logo.webp') $$;
create function pg_temp.refus(q text,attendu text) returns void language plpgsql as $$
declare e text;
begin
  begin execute q; exception when raise_exception then e:=sqlerrm; end;
  assert e like attendu, q||' : '||coalesce(e,'accepté');
end $$;
-- Dossier du joueur « chef » avec les joueurs a à b.
create function pg_temp.depot(chef int,a int,b int,existe boolean default false) returns bigint language plpgsql as $$
declare d bigint;
begin
  perform pg_temp.j(chef);
  d:=public.creation_clan('preparer');
  perform pg_temp.logo(d);
  perform public.creation_clan('deposer',d,jsonb_build_object('existant',existe,
    'joueurs',(select jsonb_agg(jsonb_build_object('id',pg_temp.id(i),'fondateur',false)) from generate_series(a,b) i),
    'fiche',jsonb_build_object('nom','Essai K'||d,'tag','K'||d,'logo',d||'/logo.webp','liens','[]'::jsonb,
      'modes','{"guerre":"1","extraction":"2","detonation":"3"}'::jsonb)));
  return d;
end $$;
create function pg_temp.oui(d bigint,a int,b int) returns void language plpgsql as $$
begin
  for i in a..b loop perform pg_temp.j(i); perform public.creation_clan('oui',d); end loop;
end $$;

do $$ begin
  assert not has_function_privilege('authenticated','public.clan_avertir_admin(text,bigint)','execute');
  assert not has_function_privilege('authenticated','public.clan_sans_chef(bigint,bigint)','execute');
  assert not has_function_privilege('authenticated','public.clan_dossier_a_decider(bigint)','execute');
  assert not has_function_privilege('authenticated','public.creation_clan_74(text,bigint,jsonb)','execute');
  assert not has_function_privilege('authenticated','public.clan_sortir(bigint,bigint,text,text,text,integer,boolean,bigint)','execute');
  assert not has_function_privilege('anon','public.clans_a_traiter()','execute');
  assert not has_table_privilege('authenticated','public.clan_dossiers','update');
  assert not has_table_privilege('authenticated','public.clan_dossier_joueurs','update');
end $$;

set local role authenticated;
-- Points 1 et 2 : alerte unique, retrait, retour en collecte, annulation.
do $$
declare d bigint; d2 bigint; x jsonb;
begin
  d:=pg_temp.depot(2,2,9);
  perform pg_temp.oui(d,3,8);
  assert pg_temp.n(1,'Création de clan à examiner%')=0;
  perform pg_temp.j(1);
  assert (public.clans_a_traiter()->>'dossiers')::int=0;
  perform pg_temp.oui(d,9,9);
  assert pg_temp.etat(d)='examen' and pg_temp.n(1,'Création de clan à examiner%')=1;
  perform pg_temp.refus(format('select public.creation_clan(''oui'',%s)',d),'%');
  assert pg_temp.n(1,'Création de clan à examiner%')=1;
  assert public.clans_a_traiter() is null,'Nombres réservés à Katana';
  perform pg_temp.j(1);
  assert (public.clans_a_traiter()->>'dossiers')::int=1;

  -- Le joueur confirmé voit son dossier, sans fiche ni liste, et peut se retirer.
  perform pg_temp.j(9);
  x:=public.mes_dossiers_clan()->'dossiers'->0;
  assert x->>'reponse'='oui' and x->>'joueurs' is null and x->>'fiche' is null;
  perform public.creation_clan('retirer',d);
  assert pg_temp.etat(d)='collecte:retrait';
  assert (public.mes_dossiers_clan()->>'libre')::boolean and public.mes_dossiers_clan()->'dossiers'='[]';
  assert pg_temp.n(2,'Un joueur s’est retiré%')=1;
  perform pg_temp.refus(format('select public.creation_clan(''retirer'',%s)',d),'Aucune confirmation%');
  perform pg_temp.refus(format('select public.creation_clan(''oui'',%s)',d),'Aucune confirmation%');
  assert pg_temp.n(2,'Un joueur s’est retiré%')=1;
  perform pg_temp.j(1);
  assert (public.clans_a_traiter()->>'dossiers')::int=0;
  perform pg_temp.refus(format('select public.creation_clan(''valider'',%s)',d),'Action non autorisée%');
  perform pg_temp.j(2);
  assert (select (y->>'echeance')::timestamptz>now()+interval '13 days'
    from jsonb_array_elements(public.mes_dossiers_clan()->'dossiers') y);
  perform pg_temp.refus(format('select public.creation_clan(''retirer'',%s)',d),'Annule plutôt%');
  -- Remplacé, le dossier repart chez Katana avec une nouvelle alerte.
  perform public.creation_clan('remplacer',d,jsonb_build_object('ancien',pg_temp.id(9),
    'joueurs',jsonb_build_array(jsonb_build_object('id',pg_temp.id(10)))));
  perform pg_temp.oui(d,10,10);
  assert pg_temp.etat(d)='examen' and pg_temp.n(1,'Création de clan à examiner%')=2;

  -- Annulation : seulement le demandeur, tout le monde redevient libre.
  perform pg_temp.refus(format('select public.creation_clan(''annuler'',%s)',d),'Action non autorisée%');
  perform pg_temp.j(2);
  perform public.creation_clan('annuler',d);
  assert (public.mes_dossiers_clan()->>'libre')::boolean and public.mes_dossiers_clan()->'dossiers'='[]';
  assert pg_temp.n(10,'Création annulée%')=1 and pg_temp.n(9,'Création annulée%')=0;
  perform pg_temp.refus(format('select public.creation_clan(''annuler'',%s)',d),'Dossier fermé%');
  perform pg_temp.j(1);
  perform pg_temp.refus(format('select public.creation_clan(''valider'',%s)',d),'Dossier fermé%');
  assert (public.clans_a_traiter()->>'dossiers')::int=0;

  -- Le demandeur peut déposer à nouveau, avec un joueur en plus ; après la validation, plus de retrait.
  d2:=pg_temp.depot(2,2,10);
  perform pg_temp.oui(d2,3,10);
  perform public.creation_clan('retirer',d2);
  assert pg_temp.etat(d2)='examen','Encore 8 confirmations';
  perform pg_temp.j(1);
  assert public.creation_clan('valider',d2)=d2;
  perform pg_temp.j(3);
  perform pg_temp.refus(format('select public.creation_clan(''retirer'',%s)',d2),'Ce clan est déjà reconnu%');
  perform pg_temp.j(2);
  perform pg_temp.refus(format('select public.creation_clan(''annuler'',%s)',d2),'Action non autorisée%');
  perform set_config('test.clan',d2::text,true);
end $$;

-- Point 8 : effacement et indisponibilité avant la validation.
do $$
declare d bigint; e bigint;
begin
  d:=pg_temp.depot(11,11,19);
  perform pg_temp.oui(d,12,18);
  perform pg_temp.efface(18);
  perform pg_temp.j(1);
  assert public.creation_clan('valider',d) is null;
  assert pg_temp.etat(d)='collecte:indisponible' and pg_temp.n(11,'Dossier à compléter%')=1;
  assert (public.clans_a_traiter()->>'dossiers')::int=0;
  perform pg_temp.oui(d,19,19);
  assert pg_temp.etat(d)='examen';
  -- 8 disponibles, puis le futur chef indisponible.
  perform pg_temp.dispo(11,'en_attente');
  perform pg_temp.j(1);
  perform pg_temp.refus(format('select public.creation_clan(''valider'',%s)',d),'Le futur chef est indisponible%');
  perform pg_temp.dispo(11,'actif');
  assert public.creation_clan('valider',d)=d;
  assert (select count(*) from jsonb_array_elements(public.effectif_clan(d)->'joueurs'))=8;

  -- Clan existant : une alerte à 7, pas une deuxième à 8 ; 8 moins 1 indisponible = exception à 7.
  e:=pg_temp.depot(20,20,27,true);
  perform pg_temp.oui(e,21,25);
  assert pg_temp.n(1,'Création de clan à examiner · Essai K'||e||'%')=0;
  perform pg_temp.oui(e,26,26);
  assert pg_temp.etat(e)='collecte' and pg_temp.n(1,'Création de clan à examiner · Essai K'||e||'%')=1;
  perform pg_temp.oui(e,27,27);
  assert pg_temp.etat(e)='examen' and pg_temp.n(1,'Création de clan à examiner · Essai K'||e||'%')=1;
  perform pg_temp.dispo(27,'en_attente');
  perform pg_temp.j(1);
  assert public.creation_clan('valider',e) is null;
  assert (public.clans_a_traiter()->>'dossiers')::int=1;
  -- L'exception compte elle aussi les joueurs disponibles.
  perform pg_temp.dispo(26,'en_attente');
  assert public.creation_clan('exception',e) is null;
  assert (public.clans_a_traiter()->>'dossiers')::int=0;
  perform pg_temp.dispo(26,'actif');
  perform pg_temp.oui(e,26,26);
  perform pg_temp.j(1);
  assert public.creation_clan('exception',e)=e;
  assert (select count(*) from jsonb_array_elements(public.effectif_clan(e)->'joueurs'))=7;
end $$;

-- Points 3 et 7 : succession, réponse d'un vice-chef, départ et effacement du chef.
do $$
declare c bigint:=current_setting('test.clan')::bigint; dem bigint; p bigint; avant bigint;
begin
  perform pg_temp.j(2);
  perform public.direction_clan(c,'vice_chef',pg_temp.id(3));
  perform public.direction_clan(c,'vice_chef',pg_temp.id(4));
  perform public.direction_clan(c,'succession',pg_temp.id(5));
  perform pg_temp.refus(format('select public.direction_clan(%s,''succession'',%s)',c,pg_temp.id(6)),'Une demande est déjà%');
  assert pg_temp.n(1,'%Succession proposée%')=1;
  perform pg_temp.j(1);
  assert (public.clans_a_traiter()->>'directions')::int=1 and public.clans_a_traiter()->>'clans'='Essai K'||c;
  dem:=(public.effectif_clan(c)->'demandes'->0->>'id')::bigint;
  perform public.direction_clan(c,'refuser',null,'Motif secret',dem);
  assert pg_temp.n(2,'%Succession proposée refusée%')=1 and pg_temp.n(5,'%Succession%')=0;
  assert (public.clans_a_traiter()->>'directions')::int=0;

  perform pg_temp.j(2);
  perform public.direction_clan(c,'bannissement',pg_temp.id(3),'Motif secret');
  perform pg_temp.j(3);
  dem:=(public.effectif_clan(c)->'demandes'->0->>'id')::bigint;
  perform public.direction_clan(c,'depart',null,'Texte secret',dem);
  assert pg_temp.n(1,'%Le vice-chef a répondu%')=1;
  perform pg_temp.refus(format('select public.direction_clan(%s,''contester'',null,null,%s)',c,dem),'Réservé à Katana%');
  assert pg_temp.n(1,'%Le vice-chef a répondu%')=1;
  assert (select count(*) from jsonb_array_elements(public.effectif_clan(c)->'joueurs') j
    where (j->>'id')::bigint=pg_temp.id(3) and j->>'role'='vice_chef')=1,'La réponse n’a pas d’effet immédiat';
  perform pg_temp.j(1);
  assert (public.clans_a_traiter()->>'directions')::int=1;

  -- Le chef part après avoir proposé un successeur.
  perform pg_temp.j(2);
  perform public.direction_clan(c,'succession',pg_temp.id(5));
  p:=(select (x->>'periode')::bigint from jsonb_array_elements(public.mes_clans()) x where (x->>'id')::bigint=c);
  perform public.sortie_clan(c,p,'depart','Raison personnelle','Commentaire secret');
  assert pg_temp.n(1,'%n’a plus de chef%')=1 and pg_temp.n(3,'%n’a plus de chef%')=1 and pg_temp.n(4,'%n’a plus de chef%')=1;
  assert pg_temp.n(5,'%n’a plus de chef%')=0 and pg_temp.n(2,'%n’a plus de chef%')=0;
  perform pg_temp.j(1);
  dem:=(select (x->>'id')::bigint from jsonb_array_elements(public.effectif_clan(c)->'demandes') x where x->>'sujet'='succession');
  perform public.direction_clan(c,'valider',null,null,dem);
  assert pg_temp.n(1,'%n’a plus de chef%')=1,'Nommer un chef n’alerte pas';
  assert pg_temp.n(3,'%n’a plus de chef%')=1;
  -- Changer de chef directement n'alerte pas non plus.
  perform public.gerer_clan('nommer',c,p_matricule=>99606);
  assert pg_temp.n(1,'%n’a plus de chef%')=1;
  perform pg_temp.efface(6);
  assert pg_temp.n(1,'%n’a plus de chef%')=2 and pg_temp.n(3,'%n’a plus de chef%')=2;
end $$;
reset role;

-- Effacement du demandeur : les joueurs confirmés sont libérés. Chef resté seul : clan archivé, Katana prévenu.
insert into public.clans(id,nom) overriding system value values (99601,'Essai K seul'),(99602,'Essai K défi');
insert into public.clan_joueurs(clan_id,membre_id,etat) values (99601,pg_temp.id(28),'chef'),(99602,pg_temp.id(29),'chef');
insert into public.clan_dossiers(id,demandeur,etat,minimum,echeance,nom,tag,logo) values(99603,pg_temp.id(30),'examen',1,null,'Essai K fin','KF','99603/l.webp');
insert into public.clan_dossier_joueurs values(99603,pg_temp.id(30),false,'oui'),(99603,pg_temp.id(10),false,'oui');
do $$ begin
  assert not public.clan_libre(pg_temp.id(10));
  perform pg_temp.efface(30);
  assert public.clan_libre(pg_temp.id(10)) and pg_temp.etat(99603)='annule' and pg_temp.n(10,'Création annulée · Essai K fin%')=1;
  perform pg_temp.efface(28);
  assert (select statut from public.clans where id=99601)='archive' and pg_temp.n(1,'%le clan est archivé%')=1;
  assert not exists(select from public.notifications where texte like '%secret%' ),'Motif, défense ou commentaire dans une notification';
end $$;

-- Point 5 : confirmation refusée après la date, possible après une nouvelle date.
insert into public.clan_defis(clan_a,joueur,equipe,mode,taille,carte,rencontre)
  values(99602,pg_temp.id(9),'Équipe fictive','Guerre',2,'Test',now()+interval '1 day');
do $$
declare d jsonb;
begin
  perform pg_temp.j(9);
  perform public.defi_clan('confirmer',public.mes_defis()->0);
  update public.clan_defis set rencontre=now()-interval '1 minute' where clan_a=99602;
  perform pg_temp.j(29);
  d:=public.mes_defis()->0;
  perform pg_temp.refus(format('select public.defi_clan(''confirmer'',%L::jsonb)',d),'%nouvelle date%');
  perform public.defi_clan('modifier',d||jsonb_build_object('date',to_char(now()+interval '3 days','YYYY-MM-DD"T"HH24:MI')));
  perform public.defi_clan('confirmer',public.mes_defis()->0);
end $$;

-- Point 12 : jours et heures, puis minutes sous une heure.
insert into public.clan_bannissements(clan_id,joueur,periode,debut,echeance,responsable)
  select clan_id,joueur,id,now(),now()+interval '90 days',joueur from public.clan_parcours where joueur=pg_temp.id(28) limit 1;
do $$
declare v record; c bigint; t text;
begin
  for v in select * from (values ('90 days','90 j.'),('2 days 4 hours 30 minutes','2 j 5 h.'),('23 hours 30 minutes','1 j.'),
      ('5 hours','5 h.'),('60 minutes','1 h.'),('59 minutes','59 min.'),('20 seconds','1 min.')) x(duree,attendu) loop
    update public.clan_bannissements set echeance=statement_timestamp()+v.duree::interval,
      debut=statement_timestamp()+v.duree::interval-interval '2160 hours' where joueur=pg_temp.id(28) returning clan_id into c;
    t:=public.clan_restriction(c,pg_temp.id(28),null);
    assert t='Bannissement en cours · Temps restant avant de postuler : '||v.attendu, v.duree||' : '||t;
  end loop;
end $$;
rollback;
do $$ begin
  assert not exists(select from public.membres where matricule between 99601 and 99630);
  assert not exists(select from public.clans where id between 99601 and 99603);
  raise notice 'FIN DU TEST 0086 · Tout est bon';
end $$;
