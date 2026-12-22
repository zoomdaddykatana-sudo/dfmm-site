-- Base locale exclusivement. Identités fictives, tout est annulé.
-- Clan A : 1 chef, 2 vice-chef, 3 affilié. Clan B : 4 chef, 5 vice-chef. 6 : équipe libre. 7 : administration. Clan C : 8 chef seul.
begin;
insert into auth.users(id,email) select md5('fictif87-'||i)::uuid,'corrections2-'||i||'@test.invalid' from generate_series(1,9) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select md5('fictif87-'||i)::uuid,99700+i,'Essai L '||i,'actif' from generate_series(1,9) i;
insert into public.admins(user_id) values(md5('fictif87-7')::uuid);
insert into public.clans(id,nom,tag,statut) overriding system value
  values(99701,'Essai LA','LA','reconnu'),(99702,'Essai LB','LB','reconnu'),(99703,'Essai LC','LC','reconnu');
insert into public.clan_joueurs(clan_id,membre_id,etat,role)
select case when matricule<=99703 then 99701 when matricule<=99705 then 99702 else 99703 end,id,
  case when matricule in (99701,99704,99708) then 'chef' else 'membre' end,
  case when matricule in (99701,99704,99708) then 'chef' when matricule in (99702,99705) then 'vice_chef' else 'affilie' end
from public.membres where matricule between 99701 and 99705 or matricule=99708;
update public.parametres set valeur='true' where cle='clans_actifs';
select set_config('test.ids',array_agg(id order by matricule)::text,true) from public.membres where matricule between 99701 and 99709;
create function pg_temp.id(i int) returns bigint language sql as $$ select (current_setting('test.ids')::bigint[])[i] $$;
create function pg_temp.j(i int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',md5('fictif87-'||i)::uuid::text,true) $$;
create function pg_temp.n(i int,t text) returns bigint language sql security definer as $$
  select count(*) from public.notifications where membre_id=pg_temp.id(i) and texte like t $$;
create function pg_temp.refus(q text,attendu text) returns void language plpgsql as $$
declare e text;
begin
  begin execute q; exception when raise_exception then e:=sqlerrm; end;
  assert e like attendu, q||' : '||coalesce(e,'accepté');
end $$;
create function pg_temp.defi(a text,p jsonb default '{}') returns void language sql as $$
  select public.defi_clan(a,(public.mes_defis()->0)||p) $$;
create function pg_temp.passe(h int) returns void language sql security definer as $$
  update public.clan_defis set rencontre=now()-make_interval(hours=>h) where not termine $$;
create function pg_temp.vide() returns void language sql security definer as $$ delete from public.clan_defis where id>0 $$;
create function pg_temp.dernier() returns public.clan_defis language sql security definer as $$
  select * from public.clan_defis order by id desc limit 1 $$;
create function pg_temp.cles() returns text[] language sql as $$
  select coalesce(array_agg(g->>'cle'),'{}') from jsonb_array_elements(public.discussions_liste()->'groupes') g $$;
create function pg_temp.suspendre(i int) returns void language sql security definer as $$
  insert into public.sanctions(membre_id,type,motif,debut,fin,recours_jusqu)
    values(pg_temp.id(i),'suspension','Test',now(),now()+interval '7 days',now()+interval '2 days') $$;
create function pg_temp.periode(i int) returns bigint language sql security definer as $$
  select id from public.clan_parcours where joueur=pg_temp.id(i) and fin is null $$;
create function pg_temp.ban(i int) returns bigint language sql security definer as $$
  select id from public.clan_bannissements where joueur=pg_temp.id(i) and leve_le is null $$;
create function pg_temp.efface(i int) returns void language sql security definer as $$
  update public.membres set donnees_effacees=true where id=pg_temp.id(i) $$;
create function pg_temp.vieillir(c text) returns void language sql security definer as $$
  update public.clan_defis set clos_le=now()-interval '31 days' where 'd-'||id=c $$;
create function pg_temp.menage() returns int language sql security definer as $$ select public.discussions_menage() $$;
create function pg_temp.messages(c text) returns bigint language sql security definer as $$
  select count(*) from public.discussions_messages m join public.discussions_groupes g on g.id=m.groupe_id where g.cle=c $$;
-- Défi confirmé par A et B.
create function pg_temp.confirme() returns void language plpgsql as $$
begin
  perform pg_temp.vide();
  perform pg_temp.j(1);
  perform public.defi_clan('defier','{"clan":99702,"mode":"Guerre","taille":4,"carte":"Carte","date":"2099-01-01T20:00","enjeu":"Honneur","message":"Salut"}');
  perform pg_temp.defi('confirmer');
  perform pg_temp.j(4); perform pg_temp.defi('confirmer');
end $$;

do $$ begin
  assert not has_function_privilege('authenticated','public.clan_defis_fermer(bigint,bigint)','execute');
  assert not has_function_privilege('authenticated','public.clan_defi_appel(public.clan_defis)','execute');
  assert not has_function_privilege('authenticated','public.clan_archive_defis()','execute');
  assert not has_function_privilege('authenticated','public.clan_sortir(bigint,bigint,text,text,text,integer,boolean,bigint)','execute');
  assert not has_function_privilege('authenticated','public.disc_groupes(bigint,boolean)','execute');
  assert not has_function_privilege('anon','public.trancher_defi(bigint,int,text)','execute');
  assert not has_function_privilege('anon','public.defis_en_appel()','execute');
  assert not has_table_privilege('authenticated','public.clan_defis','update');
  assert not has_table_privilege('authenticated','public.clan_bannissements','update');
end $$;

set local role authenticated;

-- Point 4, D1 : un seul camp annule un défi confirmé, avant le match ; l'autre est prévenu.
do $$
declare d public.clan_defis; cle text; x jsonb;
begin
  perform pg_temp.confirme();
  perform pg_temp.j(5); perform pg_temp.refus('select pg_temp.defi(''annuler'')','Confirmation réservée%');
  perform pg_temp.j(4); perform pg_temp.defi('annuler');
  d:=pg_temp.dernier();
  assert d.termine and d.fin='annule' and not d.annule_a and d.resultat is null;
  assert pg_temp.n(1,'Défi annulé par Essai LB%')=1 and pg_temp.n(4,'Défi annulé%')=0;
  perform pg_temp.refus('select pg_temp.defi(''annuler'')','Rouvre%');
  perform pg_temp.j(1);
  assert public.mes_defis()->0->>'fin'='annule';
  assert public.fiche_clan(99701)->'amicaux'='[]','Un défi annulé ne figure pas dans l’historique';
  -- Une proposition non confirmée ne s'annule pas ainsi.
  perform public.defi_clan('defier','{"clan":99702,"mode":"Guerre","taille":4,"carte":"Carte","date":"2099-01-01T20:00"}');
  perform pg_temp.refus('select public.defi_clan(''annuler'',(select x from jsonb_array_elements(public.mes_defis()) x where x->>''termine''=''false''))','Action impossible%');
  -- Match commencé : plus d'annulation.
  perform pg_temp.confirme(); perform pg_temp.passe(1);
  perform pg_temp.refus('select pg_temp.defi(''annuler'')','Le match a commencé%');
  perform pg_temp.refus('select pg_temp.defi(''appel'')','Essayez d’abord%');

  -- Résultats différents : discussion temporaire, invisible de l'administration avant l'appel.
  perform pg_temp.defi('declarer','{"resultat":"1"}');
  cle:='d-'||(public.mes_defis()->0->>'id');
  assert not cle=any(pg_temp.cles());
  perform pg_temp.refus('select pg_temp.defi(''contester'')','Action impossible%');
  perform pg_temp.j(1); perform pg_temp.defi('contester');
  assert pg_temp.n(4,'Résultat contesté · Essai LA contre Essai LB%')=1;
  assert cle=any(pg_temp.cles());
  perform public.discussions_ecrire(cle,'Explication fictive');
  perform pg_temp.j(5); assert cle=any(pg_temp.cles()); perform public.discussions_ecrire(cle,'Réponse fictive');
  perform pg_temp.j(3); assert not cle=any(pg_temp.cles()),'Affilié simple';
  perform pg_temp.refus(format('select public.discussions_lire(%L)',cle),'Discussion introuvable%');
  perform pg_temp.j(8); assert not cle=any(pg_temp.cles()),'Autre clan';
  perform pg_temp.j(7); assert not cle=any(pg_temp.cles()),'Administration avant l’appel';
  perform pg_temp.refus(format('select public.discussions_lire(%L)',cle),'Discussion introuvable%');
  assert public.defis_en_appel()='[]' and (public.clans_a_traiter()->>'defis')::int=0;
  perform pg_temp.refus(format('select public.trancher_defi(%s,%s,''1'')',(pg_temp.dernier()).id,(pg_temp.dernier()).revision),'Ce défi%');

  -- Appel : une seule alerte à l'administration, qui lit la discussion et tranche.
  perform pg_temp.j(2); perform pg_temp.refus('select pg_temp.defi(''appel'')','Confirmation réservée%');
  perform pg_temp.j(1); perform pg_temp.defi('appel');
  assert pg_temp.n(7,'Défi à trancher%')=1 and pg_temp.n(4,'Appel à l’administration%')=1;
  perform pg_temp.refus('select pg_temp.defi(''appel'')','L’administration est déjà prévenue%');
  assert public.defis_en_appel() is null,'Réservé à Katana';
  d:=pg_temp.dernier();
  perform pg_temp.refus(format('select public.trancher_defi(%s,%s,''1'')',d.id,d.revision),'Réservé à Katana%');
  perform pg_temp.j(7);
  assert cle=any(pg_temp.cles()) and jsonb_array_length(public.discussions_lire(cle)->'messages')=2;
  perform public.discussions_ecrire(cle,'Question fictive');
  assert jsonb_array_length(public.defis_en_appel())=1 and (public.clans_a_traiter()->>'defis')::int=1;
  perform pg_temp.refus(format('select public.trancher_defi(%s,%s,''2'')',d.id,d.revision),'Choisis%');
  perform pg_temp.refus(format('select public.trancher_defi(%s,%s,''1'')',d.id,d.revision-1),'Rouvre%');
  perform public.trancher_defi(d.id,d.revision,'-1');
  perform pg_temp.refus(format('select public.trancher_defi(%s,%s,''1'')',d.id,d.revision+1),'Ce défi%');
  assert pg_temp.n(1,'Décision de l’administration sur un défi%')=1 and pg_temp.n(4,'Décision de l’administration%')=1;
  perform pg_temp.j(4);
  x:=public.mes_defis()->0;
  assert x->>'resultat'='-1' and x->>'termine'='true' and x->>'par_admin'='true' and x->>'litige'='true';
  assert public.fiche_clan(99702)#>>'{amicaux,0,resultat}'='1';
  -- Discussion fermée tout de suite, puis vidée après le délai.
  assert public.discussions_lire(cle)->>'ferme'='true';
  perform pg_temp.refus(format('select public.discussions_ecrire(%L,''Encore'')',cle),'Ce groupe est fermé%');
  assert pg_temp.menage()=0 and pg_temp.messages(cle)=3;
  perform pg_temp.vieillir(cle);
  assert not cle=any(pg_temp.cles()) and pg_temp.menage()=3 and pg_temp.messages(cle)=0;
end $$;

-- Sans résultat, accord après l'appel, et camp muet après le match.
do $$
declare d public.clan_defis;
begin
  perform pg_temp.confirme(); perform pg_temp.passe(25);
  assert public.mes_defis()->0->>'appel_possible'='true';
  perform pg_temp.defi('appel');
  d:=pg_temp.dernier();
  perform pg_temp.j(7); perform public.trancher_defi(d.id,d.revision,'sans_resultat');
  d:=pg_temp.dernier(); assert d.termine and d.fin='sans_resultat' and d.resultat is null;
  perform pg_temp.j(1); assert public.fiche_clan(99701)->'amicaux'='[]';

  perform pg_temp.confirme(); perform pg_temp.passe(25); perform pg_temp.defi('appel');
  perform pg_temp.defi('declarer','{"resultat":"0"}');
  perform pg_temp.j(1); perform pg_temp.defi('valider');
  d:=pg_temp.dernier(); assert d.termine and d.resultat=0 and d.fin is null and not d.par_admin;
  assert pg_temp.n(7,'Défi réglé par les deux camps%')=1;
  perform pg_temp.j(7); assert public.defis_en_appel()='[]';
end $$;

-- Point 6, D2 : un affilié suspendu part, mais ne rejoint aucun clan.
do $$
declare c jsonb;
begin
  perform pg_temp.suspendre(3); perform pg_temp.j(3);
  select x into c from jsonb_array_elements(public.mes_clans()) x where x->>'id'='99701';
  assert c->>'periode' is not null and c->>'depart'='true' and c->>'suspendu'='true';
  perform pg_temp.refus(format('select public.sortie_clan(99701,%s,''exclusion'',''Motif'')',pg_temp.periode(2)),'Compte indisponible%');
  perform pg_temp.refus(format('select public.sortie_clan(99701,%s,''depart'',''Arrêt du jeu'')',pg_temp.periode(2)),'Départ non autorisé%');
  perform public.sortie_clan(99701,pg_temp.periode(3),'depart','Arrêt du jeu');
  assert pg_temp.periode(3) is null;
  perform pg_temp.refus('select public.repondre_clan(''postuler'',99702)','%');
  assert pg_temp.periode(3) is null;
  -- Un chef suspendu sans successeur proposé reste dans son clan.
  perform pg_temp.suspendre(4); perform pg_temp.j(4);
  perform pg_temp.refus(format('select public.sortie_clan(99702,%s,''depart'',''Arrêt du jeu'')',pg_temp.periode(4)),'Propose d’abord%');
end $$;
reset role;
delete from public.sanctions where membre_id=pg_temp.id(4);
insert into public.clan_joueurs(clan_id,membre_id,etat,role) values(99701,pg_temp.id(9),'membre','affilie');
set local role authenticated;

-- Point 14, D5 : le clan lève ses bannissements, jamais ceux de l'administration.
do $$
declare b bigint; d bigint;
begin
  perform pg_temp.j(1);
  perform public.sortie_clan(99701,pg_temp.periode(9),'bannissement','Motif',null,7);
  assert public.effectif_clan(99701)#>>'{bans,0,levable}'='true' and public.effectif_clan(99701)#>>'{bans,0,par_admin}'='false';
  b:=pg_temp.ban(9);
  perform pg_temp.j(7); assert public.effectif_clan(99701)->>'bans' is null,'Bannissement interne au clan';
  perform pg_temp.refus(format('select public.sortie_clan(99701,%s,''lever'')',b),'Gestion réservée%');
  perform pg_temp.j(2); perform public.sortie_clan(99701,b,'lever');

  perform pg_temp.j(1); perform public.direction_clan(99701,'bannissement',pg_temp.id(2),'Motif');
  d:=(public.effectif_clan(99701)#>>'{demandes,0,id}')::bigint;
  perform pg_temp.j(7); perform public.direction_clan(99701,'valider',null,'0',d);
  b:=pg_temp.ban(2);
  perform pg_temp.j(1);
  assert public.effectif_clan(99701)#>>'{bans,0,levable}'='false' and public.effectif_clan(99701)#>>'{bans,0,par_admin}'='true';
  perform pg_temp.refus(format('select public.sortie_clan(99701,%s,''lever'')',b),'Bannissement décidé par l’administration%');
  assert pg_temp.ban(2)=b;
  perform pg_temp.j(7); assert public.effectif_clan(99701)#>>'{bans,0,levable}'='true';
  perform public.sortie_clan(99701,b,'lever');
  assert pg_temp.ban(2) is null;
end $$;

-- Point 4 : un camp disparaît (clan archivé, puis compte de l'équipe libre effacé).
do $$
declare d public.clan_defis;
begin
  perform pg_temp.vide(); perform pg_temp.j(8);
  perform public.defi_clan('defier','{"clan":99702,"mode":"Guerre","taille":4,"carte":"Carte","date":"2099-01-01T20:00"}');
  perform public.sortie_clan(99703,pg_temp.periode(8),'depart','Arrêt du jeu');
  d:=pg_temp.dernier(); assert d.termine and d.fin='disparu';
  assert pg_temp.n(4,'Défi fermé · Essai LC n’existe plus%')=1 and pg_temp.n(5,'Défi fermé%')=1;

  perform pg_temp.vide(); perform pg_temp.j(4);
  perform public.defi_clan('ouverture','{"clan":99702,"actif":true}');
  perform pg_temp.j(6);
  perform public.defi_clan('relever','{"clan":99702,"equipe":"Amis","mode":"Guerre","taille":4,"carte":"Carte","date":"2099-01-01T20:00","message":"Bonjour"}');
  perform pg_temp.defi('confirmer'); perform pg_temp.j(4); perform pg_temp.defi('confirmer');
  perform pg_temp.efface(6);
  d:=pg_temp.dernier(); assert d.termine and d.fin='disparu' and d.message='Bonjour','D3 : le texte est gardé';
  assert pg_temp.n(4,'Défi fermé · Équipe libre%')=1;
end $$;
reset role;

do $$ begin raise exception 'FIN DU TEST 0087 · Tout est bon'; end $$;
