-- Base locale exclusivement. Identités fictives, tout est annulé.
-- Clan A : 1 chef, 2 vice-chef, 3 affilié. Clan B : 4 chef. 5 : administration. 6 à 20 : joueurs libres.
begin;
insert into auth.users(id,email) select md5('fictif88-'||i)::uuid,'corrections3-'||i||'@test.invalid' from generate_series(1,20) i;
insert into public.membres(user_id,matricule,nom_gamer,statut)
select md5('fictif88-'||i)::uuid,99800+i,'Essai M '||i,'actif' from generate_series(1,20) i;
insert into public.admins(user_id) values(md5('fictif88-5')::uuid);
insert into public.clans(id,nom,tag,statut) overriding system value
  values(99801,'Essai MA','MA','reconnu'),(99802,'Essai MB','MB','reconnu');
insert into public.clan_joueurs(clan_id,membre_id,etat,role)
select case when matricule<=99803 then 99801 else 99802 end,id,
  case when matricule in (99801,99804) then 'chef' else 'membre' end,
  case when matricule in (99801,99804) then 'chef' when matricule=99802 then 'vice_chef' else 'affilie' end
from public.membres where matricule between 99801 and 99804;
update public.parametres set valeur='true' where cle='clans_actifs';
select set_config('test.ids',array_agg(id order by matricule)::text,true) from public.membres where matricule between 99801 and 99820;
create function pg_temp.id(i int) returns bigint language sql as $$ select (current_setting('test.ids')::bigint[])[i] $$;
create function pg_temp.j(i int) returns void language sql as $$
  select set_config('request.jwt.claim.sub',md5('fictif88-'||i)::uuid::text,true) $$;
create function pg_temp.n(i int,t text) returns bigint language sql security definer as $$
  select count(*) from public.notifications where membre_id=pg_temp.id(i) and texte like t $$;
create function pg_temp.refus(q text,attendu text) returns void language plpgsql as $$
declare e text;
begin
  begin execute q; exception when raise_exception then e:=sqlerrm; end;
  assert e like attendu, q||' : '||coalesce(e,'accepté');
end $$;
create function pg_temp.inv(i int) returns bigint language sql security definer as $$
  select id from public.clan_candidatures where joueur=pg_temp.id(i) and type='invitation' and statut='attente' and clan_id=99801 $$;
create function pg_temp.regler(c text,v text) returns void language sql security definer as $$
  update public.parametres set valeur=v::jsonb where cle=c $$;
create function pg_temp.vieillir() returns void language sql security definer as $$
  update public.clan_envois set cree_le=now()-interval '25 hours' where id>0;
  update public.clan_candidatures set cree_le=now()-interval '25 hours' where id>0 $$;
create function pg_temp.envois(t text) returns bigint language sql security definer as $$
  select coalesce(sum(nombre),0) from public.clan_envois where type=t $$;
create function pg_temp.chef_absent(v boolean) returns void language sql security definer as $$
  update public.clans set chef_absent=v where id=99801 $$;

-- Point 16 : une seule fonction par action, rien d'interne n'est exécutable.
do $$
declare f text;
begin
  assert not exists(select from pg_proc where pronamespace='public'::regnamespace
    and proname in ('modifier_clan_71','creation_clan_74','gerer_clan_73','clan_traiter'));
  assert (select count(*)=1 from pg_proc where pronamespace='public'::regnamespace and proname='clan_sortir');
  foreach f in array array['clan_sortir(bigint,bigint,text,text,text,integer,bigint)','clan_compter(text,bigint,int,int,text)',
    'clan_recruteurs(bigint)','expirer_clans()'] loop
    assert not has_function_privilege('authenticated','public.'||f,'execute'),f;
    assert not has_function_privilege('anon','public.'||f,'execute'),f;
  end loop;
  foreach f in array array['gerer_clan(text,bigint,bigint,text,text,integer)','modifier_clan(bigint,jsonb)',
    'creation_clan(text,bigint,jsonb)','repondre_clan(text,bigint,bigint,bigint,text,boolean)','defi_clan(text,jsonb)','mes_clans()'] loop
    assert has_function_privilege('authenticated','public.'||f,'execute'),f;
    assert not has_function_privilege('anon','public.'||f,'execute'),f;
  end loop;
  assert not has_table_privilege('authenticated','public.clan_envois','insert,update,delete');
  assert not has_table_privilege('authenticated','public.clan_candidatures','insert,update,delete');
  assert not has_table_privilege('anon','public.clan_envois','select');
  assert has_table_privilege('service_role','public.clan_envois','select');
end $$;

set local role authenticated;
-- Point 13 : annulation d'une invitation et notification à l'acceptation.
do $$
declare d bigint;
begin
  perform pg_temp.j(2);
  perform public.repondre_clan('inviter',99801,p_joueur=>pg_temp.id(6),p_message=>'Bienvenue');
  d:=pg_temp.inv(6);
  assert pg_temp.n(6,'Invitation à rejoindre · Essai MA')=1;
  -- Ni un affilié, ni un autre clan, ni le joueur invité ne peuvent annuler.
  perform pg_temp.j(3); perform pg_temp.refus(format('select public.repondre_clan(''annuler'',99801,%s)',d),'Décision non autorisée.');
  perform pg_temp.j(6); perform pg_temp.refus(format('select public.repondre_clan(''annuler'',99801,%s)',d),'Décision non autorisée.');
  perform pg_temp.j(4); perform pg_temp.refus(format('select public.repondre_clan(''annuler'',99801,%s)',d),'Décision non autorisée.');
  perform pg_temp.refus(format('select public.repondre_clan(''annuler'',99802,%s)',d),'Demande terminée%');
  -- Le chef annule l'invitation du vice-chef : une seule notification, qui dit qu'elle ne vaut plus.
  perform pg_temp.j(1); perform public.repondre_clan('annuler',99801,d);
  assert pg_temp.n(6,'Invitation à rejoindre%')=1 and pg_temp.n(6,'%· Invitation annulée par le clan')=1;
  assert public.recrutement_clan(99801)#>>'{demandes,0,statut}'='retiree';
  perform pg_temp.refus(format('select public.repondre_clan(''annuler'',99801,%s)',d),'Demande terminée%');
  perform pg_temp.j(6); perform pg_temp.refus(format('select public.repondre_clan(''accepter'',99801,%s)',d),'Demande terminée%');
  -- Une candidature ne s'annule pas par le clan : elle se refuse.
  perform public.repondre_clan('postuler',99801);
  d:=(public.recrutement_clan()#>>'{demandes,0,id}')::bigint;
  perform pg_temp.j(1); perform pg_temp.refus(format('select public.repondre_clan(''annuler'',99801,%s)',d),'Décision non autorisée.');
  perform pg_temp.j(6); perform public.repondre_clan('retirer',99801,d);
  -- Acceptation : chef et vice-chef prévenus une fois, pas les affiliés, ni l'administration.
  perform pg_temp.j(2); perform public.repondre_clan('inviter',99801,p_joueur=>pg_temp.id(6));
  perform pg_temp.j(6); perform public.repondre_clan('accepter',99801,pg_temp.inv(6));
  assert pg_temp.n(1,'Essai M 6 a accepté%')=1 and pg_temp.n(2,'Essai M 6 a accepté%')=1;
  assert pg_temp.n(3,'%a accepté%')=0 and pg_temp.n(5,'%a accepté%')=0 and pg_temp.n(6,'%a accepté%')=0;
  assert public.mes_clans() @> '[{"etat":"membre"}]';
  -- Chef absent : le vice-chef seul. Refus : personne.
  perform pg_temp.chef_absent(true);
  perform pg_temp.j(2); perform public.repondre_clan('inviter',99801,p_joueur=>pg_temp.id(7));
  perform public.repondre_clan('inviter',99801,p_joueur=>pg_temp.id(8));
  perform pg_temp.j(7); perform public.repondre_clan('accepter',99801,pg_temp.inv(7));
  perform pg_temp.j(8); perform public.repondre_clan('refuser',99801,pg_temp.inv(8));
  assert pg_temp.n(1,'Essai M 7%')=0 and pg_temp.n(2,'Essai M 7%')=1 and pg_temp.n(2,'Essai M 8%')=0;
  perform pg_temp.chef_absent(false);
end $$;

-- Point 15 : invitations répétées, défis en boucle, confirmations de création.
do $$
declare d bigint; f jsonb; k int; defi jsonb:='{"clan":99802,"mode":"Guerre","taille":4,"carte":"Carte","date":"2099-01-01T20:00","enjeu":"","message":""}';
begin
  perform pg_temp.j(1);
  for k in 1..3 loop
    perform public.repondre_clan('inviter',99801,p_joueur=>pg_temp.id(9));
    perform public.repondre_clan('annuler',99801,pg_temp.inv(9));
  end loop;
  perform pg_temp.refus('select public.repondre_clan(''inviter'',99801,p_joueur=>pg_temp.id(9))','Ce joueur a déjà reçu 3 invitation(s)%');
  perform public.repondre_clan('inviter',99801,p_joueur=>pg_temp.id(10));   -- un autre joueur reste invitable
  perform pg_temp.j(4); perform public.repondre_clan('inviter',99802,p_joueur=>pg_temp.id(9));   -- un autre clan aussi
  perform pg_temp.vieillir();
  perform pg_temp.j(1); perform public.repondre_clan('inviter',99801,p_joueur=>pg_temp.id(9));

  perform pg_temp.regler('clan_defis_par_jour','3');
  for k in 1..2 loop
    perform public.defi_clan('defier',defi);
    perform public.defi_clan('refuser',public.mes_defis()->0);
  end loop;
  perform public.defi_clan('defier',defi);
  perform pg_temp.refus('select public.defi_clan(''modifier'',(public.mes_defis()->0)||''{"taille":3}'')','Limite atteinte · 3 propositions de défi%');
  assert public.mes_defis()#>>'{0,taille}'='4' and pg_temp.n(4,'Nouveau défi amical%')=3;
  perform public.defi_clan('confirmer',public.mes_defis()->0);   -- répondre reste possible
  perform public.defi_clan('refuser',public.mes_defis()->0);
  perform pg_temp.refus(format('select public.defi_clan(''defier'',%L)',defi),'Limite atteinte%');
  perform pg_temp.j(2); perform public.defi_clan('defier',defi);   -- la limite est par joueur
  perform public.defi_clan('refuser',public.mes_defis()->0);
  perform pg_temp.vieillir();
  perform pg_temp.j(1); perform public.defi_clan('defier',defi);
  assert pg_temp.envois('defi')=1;   -- les anciens envois sont effacés

  -- Création : le premier dossier passe toujours, même avec une limite trop basse ; la boucle s'arrête.
  perform pg_temp.regler('clan_confirmations_par_jour','1');
  perform pg_temp.regler('clan_creation_max_declares','8');
  perform pg_temp.j(11);
  d:=public.creation_clan('preparer');
  insert into storage.objects(bucket_id,name) values('clans',d||'/essai.webp');
  f:=jsonb_build_object('fiche',jsonb_build_object('nom','Essai MC','tag','MC','logo',d||'/essai.webp','liens','[]'::jsonb,
    'conditions_recrutement',' Sérieux ','modes','{"guerre":"1","extraction":"2","detonation":"non_pratique"}'::jsonb),
    'joueurs',(select jsonb_agg(jsonb_build_object('id',pg_temp.id(i))) from generate_series(11,18) i));
  perform public.creation_clan('deposer',d,f);
  assert pg_temp.envois('confirmation')=7;
  perform public.creation_clan('remplacer',d,jsonb_build_object('ancien',pg_temp.id(18),'joueurs',jsonb_build_array(jsonb_build_object('id',pg_temp.id(19)))));
  perform pg_temp.refus(format('select public.creation_clan(''remplacer'',%s,%L)',d,
    jsonb_build_object('ancien',pg_temp.id(19),'joueurs',jsonb_build_array(jsonb_build_object('id',pg_temp.id(18))))),'Limite atteinte · 8 confirmations%');
  assert pg_temp.n(18,'Fondation à confirmer%')=1 and pg_temp.n(19,'Fondation à confirmer%')=1;
  -- Regroupement : les conditions de recrutement suivent toujours le dossier jusqu'au clan.
  for k in 12..17 loop perform pg_temp.j(k); perform public.creation_clan('oui',d); end loop;
  perform pg_temp.j(19); perform public.creation_clan('oui',d);
  perform pg_temp.j(5); assert public.creation_clan('valider',d)=d;
  perform pg_temp.j(11); assert public.fiche_clan(d)->>'conditions_recrutement'='Sérieux';
  perform public.modifier_clan(d,(public.fiche_clan(d)-'conditions_recrutement')||'{"devise":"Ensemble"}');
  assert public.fiche_clan(d)->>'conditions_recrutement'='Sérieux' and public.fiche_clan(d)->>'devise'='Ensemble';
  perform public.modifier_clan(d,public.fiche_clan(d)||'{"conditions_recrutement":" Le soir "}');
  assert public.fiche_clan(d)->>'conditions_recrutement'='Le soir';
end $$;

-- Interrupteur éteint : l'administration garde ses écrans, les joueurs n'ont plus rien.
do $$
begin
  perform pg_temp.regler('clans_actifs','false');
  perform pg_temp.j(5);
  assert jsonb_array_length(public.mes_clans())>=3;
  perform public.gerer_clan('creer',p_nom=>'Essai MD',p_matricule=>99820);
  perform public.gerer_clan('nommer',(select id from public.clans where nom='Essai MD'),p_matricule=>99808);
  perform pg_temp.j(9);
  perform pg_temp.refus('select public.repondre_clan(''postuler'',99801)','Compte indisponible.');
  perform pg_temp.refus('select public.gerer_clan(''demander'',99801)','Actualise la page%');
  perform pg_temp.j(1);
  perform pg_temp.refus('select public.defi_clan(''historique'',''{"clan":99801,"actif":true}'')','Accès réservé%');
  raise exception 'FIN DU TEST · Tout est bon';
end $$;
