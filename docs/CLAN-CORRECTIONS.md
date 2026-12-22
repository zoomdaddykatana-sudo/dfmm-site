# Clans : corrections après l'audit final

Audit du 22/12/2026 par Claude Code, après le lancement (PR 347, migration 0085). Résultat : **80/100, aucun problème critique**. Les clans restent ouverts. **L'annonce Facebook attend la fin de la session 1.**

## Lancer une session

Ouvrir une nouvelle session Claude Code dans l'environnement « dfmm-site », en mode « Auto », puis coller **une seule** commande. Attendre la fin d'une session avant de lancer la suivante.

**Session 1**, à faire avant l'annonce Facebook :

```
Session 1 — corrections des clans. Lis docs/CLAN-CORRECTIONS.md et fais la session 1 en entier.
```

**Session 2**, après l'annonce :

```
Session 2 — corrections des clans. Lis docs/CLAN-CORRECTIONS.md et fais la session 2 en entier. Pose-moi d'abord les questions D1 à D5 en une seule fois.
```

**Session 3**, quand tu veux après la session 2 :

```
Session 3 — corrections des clans. Lis docs/CLAN-CORRECTIONS.md et fais la session 3 en entier.
```

## Suivi

| Session | Sujet | Points | État |
|---|---|---|---|
| 1 | Alertes et joueurs bloqués | 1, 2, 3, 5, 7, 8, 12 | Fait (PR 351) |
| Katana | Demander aux 4 chefs de compléter leur fiche (tag, logo, date de fondation) | | À faire |
| Katana | Annonce Facebook | | Après les fiches (session 1 faite) |
| 2 | Situations sans solution et confidentialité | 4, 6, 9, 10, 14 | Fait (PR 352) |
| 3 | Tests, nettoyage et documents | 11, 13, 15, 16, 17, 18 | Fait (PR 355) |

## Déroulé commun (pour Claude Code)

1. Lire `CLAUDE.md`, ce fichier, puis dans [`CLAN-PLAN.md`](CLAN-PLAN.md) seulement « Déroulé commun » et « Règles du lancement ». Chercher le reste avec Grep.
2. Partir de `main` à jour. Si la session précédente n'est pas « Fait » dans le suivi, le dire à Katana et s'arrêter.
3. **Avant de corriger, reproduire chaque point** en local avec de faux joueurs : le code a pu changer depuis l'audit.
4. Prendre le prochain numéro de migration libre (0086 au 22/12/2026). Ne jamais modifier une migration fusionnée. Repartir de la **dernière** version de chaque fonction (`pg_get_functiondef` sur la base locale), car plusieurs ont été réécrites.
5. Écrire le test SQL (fin « FIN DU TEST … Tout est bon »), avec un cas par point corrigé. Garder les droits : aucune table de clan modifiable directement, fonctions internes non exécutables par un compte.
6. Relancer les tests SQL des clans (0053, 0071 à 0077, 0079, 0080, 0082 à la dernière) et des discussions, `node --test tests/*.test.js`, `clans.e2e.js` à 320, 380 et 1 280 px, et l'essai de tout autre écran touché.
7. Changer `VERSION` dans `sw.js` si le site change. PR, fusion après réussite, puis vérifier « Migrations Supabase », « Publier le site » et la vraie base **en lecture seule**.
8. À la fin : passer la ligne du suivi à « Fait (PR n°) », mettre à jour `A-FAIRE.md`, `RELAIS.md`, la liste des migrations de `CLAUDE.md` et le journal de liaison. Dire à Katana en français simple ce qui change pour les joueurs.

**Limites** : ne pas toucher à `clans_actifs`, ne publier rien sur Facebook, ne mettre aucune donnée d'essai dans la vraie base. Les textes du chapitre 13 sont validés mot pour mot : tout changement est présenté à Katana avant la mise en ligne.

## Session 1 — Alertes et joueurs bloqués

| Point | Constat de l'audit | Résultat attendu |
|---|---|---|
| **1** | Un dossier de création prêt (8 confirmations) n'envoie aucune notification. Le tableau de bord peut afficher « Rien n'attend ton action ». `creation_clan_74`, `tableauDeBord` | Katana reçoit **une** notification quand le dossier passe en examen, ou quand un clan existant atteint 7 confirmations. Ligne avec un nombre dans « À faire maintenant ». |
| **2** | Un joueur qui a confirmé ne peut plus se retirer ni rejoindre un autre clan. Le demandeur ne peut pas annuler. `creation_clan_74`, `clan_libre` | Avant la décision de Katana, un joueur confirmé peut se retirer et le demandeur peut annuler son dossier. Tous redeviennent libres. Sous le minimum, le dossier repasse en collecte avec une échéance. Après la validation, rien ne change. |
| **3** | Succession proposée, départ ou effacement du chef : personne n'est averti. Le chef n'apprend pas un refus de succession. `direction_clan`, `clan_sortir`, `clan_effacement` | Katana et les vice-chefs sont prévenus quand le clan perd son chef, Katana quand une succession est proposée, l'auteur quand elle est refusée. Les demandes de direction en attente comptent aussi dans « À faire maintenant ». |
| **5** | Un défi peut être confirmé après sa date. `defi_clan` | Confirmation refusée, avec un message qui propose une nouvelle date. |
| **7** | « Accepter mon départ », choisi par un vice-chef, n'a pas d'effet immédiat et Katana n'est pas averti. `direction_clan` | Katana est prévenu de la réponse. L'écran dit clairement que sa décision est encore attendue (D10 ne change pas). |
| **8** | Si un joueur confirmé efface son compte ou devient indisponible, le clan peut être créé avec 7 joueurs au lieu de 8. `clan_integrer` | À la validation, compter seulement les joueurs disponibles. Sous le minimum, pas de création : le dossier repasse en collecte et l'écran l'explique. L'exception des clans existants à 7 reste. Cela précise le choix du contrôle 2 : adapter le test 0077 si besoin, par un nouveau test. |
| **12** | Un bannissement de 90 jours s'affiche « 129600 min ». `clan_restriction` | Affichage en jours et heures, puis en minutes sous une heure. |

**Attention** : aucun motif, aucune défense et aucun commentaire dans une notification. Pas de double notification si la même action est répétée. Tester aussi un joueur qui se retire pendant que Katana valide (deux connexions).

**Message final à Katana** : dire que l'annonce Facebook est possible dès que les chefs ont complété leur fiche, et proposer un brouillon sans le publier.

**Fait** (22/12/2026, PR 351, migration 0086, test `0086_clans_corrections1_test.sql`). Les sept points reproduits sur la base locale, puis corrigés.
- Actions `retirer` et `annuler` de `creation_clan`, état `annule` et colonne `retour` (`retrait`, `indisponible`) de `clan_dossiers`.
- `clans_a_traiter()` (Katana seul) donne les nombres du tableau de bord ; `clan_avertir_admin`, `clan_sans_chef` et `clan_dossier_a_decider` sont internes.
- `creation_clan('valider' ou 'exception')` renvoie NULL quand il manque des joueurs disponibles : rien n'est créé et le dossier repart en collecte.

**Choix faits.**
- Un joueur retiré passe à « Refusé » : il ne peut pas reconfirmer seul, ce qui évite les alertes en boucle. Le demandeur le remplace.
- Une nouvelle alerte part si un dossier repassé en collecte redevient prêt. Un clan existant signalé à 7 ne l'est pas de nouveau à 8.
- L'effacement du compte du demandeur annule son dossier et libère les joueurs.
- Si le dernier affilié est le chef et qu'il part, Katana apprend que le clan est archivé.
- Le test 0077 compte maintenant 9 joueurs dans son dossier, car il faut 8 joueurs disponibles.

## Session 2 — Situations sans solution et confidentialité

### Questions à poser à Katana avant de coder

| N° | Question | Recommandation |
|---|---|---|
| **D1** | Comment annuler un défi déjà confirmé, et qui tranche si les deux camps donnent des résultats différents ? | Annulation si les deux camps sont d'accord. Après deux contestations, le match est classé « sans résultat », sans arbitrage de Katana. |
| **D2** | Un joueur suspendu peut-il quitter son clan ? | Oui, il peut partir, mais pas rejoindre un autre clan pendant la suspension. |
| **D3** | À l'effacement d'un compte, faut-il aussi effacer le message et l'enjeu de ses défis, et sa défense écrite ? | Oui pour les textes qu'il a écrits. Garder le résultat et la décision. |
| **D4** | Résultats officiels : cacher le bloc vide de la fiche, ou créer un écran de saisie ? | Le cacher tant qu'aucun match officiel n'existe. |
| **D5** | Le chef peut-il lever un bannissement décidé par Katana ? | Non, Katana seul. |

### Points à traiter

| Point | Constat de l'audit | Résultat attendu |
|---|---|---|
| **4** | Un défi confirmé ne peut plus être annulé, une contestation peut tourner en boucle, et un défi reste ouvert si le clan adverse disparaît. `defi_clan`, `mes_defis` | Selon D1. Un défi dont un camp n'existe plus se ferme proprement. |
| **6** | Un affilié suspendu qui veut partir reçoit « Compte indisponible ». `sortie_clan`, `clan_sortir` | Selon D2. |
| **9** | Après un effacement, le message et l'enjeu d'un défi, ainsi que la défense d'un vice-chef, restent. `clan_effacement` | Selon D3. Si le chapitre 13 doit changer, montrer le texte exact à Katana d'abord. |
| **10** | La fiche affiche toujours « Aucun match officiel » et « Tournois gagnés · 0 ». `fiche_clan`, table `clan_officiels` | Selon D4. |
| **14** | La gestion du clan peut lever un bannissement décidé par Katana. `sortie_clan` | Selon D5. |

**Réponses de Katana (22/12/2026).**
- **D1** : un seul camp peut annuler un défi confirmé, l'autre est prévenu. Résultats différents : les deux camps essaient de s'arranger, puis peuvent faire appel à l'administration, dans une discussion temporaire que Katana peut lire.
- **D2** : oui, un joueur suspendu peut quitter son clan, sans en rejoindre un autre pendant la suspension.
- **D3** : non, on garde tout.
- **D4** : bloc caché tant qu'aucun match officiel n'existe.
- **D5** : non, Katana seul. Les chefs et vice-chefs décident seulement pour leur clan.

**Fait** (22/12/2026, PR 352, migration 0087, test `0087_clans_corrections2_test.sql`). Points 4, 6 et 14 reproduits sur la base locale, puis corrigés. Point 9 : aucun changement (D3). Point 10 : `chiffresClan`, site seulement.
- `defi_clan` : actions `annuler` et `appel`. Colonnes `fin` (`annule`, `disparu`, `sans_resultat`), `annule_a`, `litige_le`, `appel_le`, `clos_le` et `par_admin` de `clan_defis`.
- Discussion du litige : groupe temporaire `d-<défi>` pour les chefs, vice-chefs et l'équipe libre. L'administration ne la lit qu'après un appel. Fermée à la décision, vidée après `discussions_conservation_jours`.
- Administration : `defis_en_appel()` et `trancher_defi()`, bouton « Défis à trancher » (Administration > Clans) et ligne du tableau de bord.
- `clan_defis_fermer` (interne) ferme les défis d'un clan archivé ou d'une équipe libre dont le compte est effacé.
- `clan_bannissements.par_admin` : demande validée par Katana, ou bannissement décidé pendant son intérim.

**Choix faits.**
- L'annulation par un seul camp s'arrête à l'heure du match, sinon le perdant pourrait effacer sa défaite.
- L'appel est possible dès la première contestation, ou `clan_appel_h` heures (24) après le match si aucun résultat n'est confirmé (camp muet, match non joué).
- Après un appel, les deux camps peuvent encore se mettre d'accord ; Katana en est prévenu.
- Un défi annulé, fermé ou sans résultat ne figure pas dans l'historique des amicaux.
- Un chef suspendu ne part que s'il avait déjà proposé un successeur.
- Les tests 0071 (nombre de réglages) et 0076 (levée par le chef) suivent les nouvelles règles.

**Chapitre 13** : phrase « Litige d'un défi entre clans » validée mot pour mot par Katana le 22/12/2026 et ajoutée à « Qui voit ».

## Session 3 — Tests, nettoyage et documents

| Point | Constat de l'audit | Résultat attendu |
|---|---|---|
| **11** | `disponibilites.e2e.js` attend 21 onglets au lieu de 22. `mise-a-jour-apk.e2e.js` échoue depuis la PR 332 : il utilise un numéro d'application plus ancien que `version-minimale.txt`. Une étape, « APK trop ancien », échoue encore avec un numéro récent, cause non trouvée. | Les deux essais réussissent sans affaiblir ce qu'ils vérifient. GitHub lance les essais d'écran des clans à chaque PR qui touche le site. |
| **13** | Le clan ne peut pas annuler une invitation et n'est pas averti si elle est acceptée. `clan_traiter` | Bouton « Annuler l'invitation » et notification à l'acceptation. |
| **15** | Proposer puis retirer un défi, ou remplacer un joueur, en boucle, envoie une notification à chaque fois. `defi_clan`, `creation_clan_74` | Limite par 24 h, réglable dans Paramètres > Clans. |
| **16** | Fonctions empilées (`modifier_clan_71`, `gerer_clan_73`, `creation_clan_74`) et restes de l'ancien système. | Regrouper sans changer le comportement. Vérifier d'abord que plus rien ne les appelle, et que le site marche encore si `clans_actifs` est à non (en local). |
| **17** | 12 clés étrangères des clans sans index (risque théorique). | Ajouter seulement les index utiles aux requêtes réelles. |
| **18** | Tailles de fichiers fausses dans `CLAUDE.md`, « Prochaine étape — codage » encore dans `CLAN-DFMM.md`. | Documents à jour. |

**À vérifier aussi** : la fonction `normaliser_reference` (cagnotte, hors clans) diffère entre le dépôt et la vraie base. Trouver pourquoi avant de proposer un changement.

**Fait** (22/12/2026, PR 355, migration 0088, test `0088_clans_corrections3_test.sql`).
- **11** : `mise-a-jour-apk.e2e.js` prend le numéro dans `version-minimale.txt`. La cause de « APK trop ancien » : l'essai demandait au moins la version 9, plus petite que tout numéro récent ; il demande maintenant le numéro installé plus un. `disponibilites.e2e.js` attend 22 onglets (Téléphones ajouté le 20/12). Workflow « Essais des clans » à 320, 380 et 1 280 px.
- **13** : action `annuler` de `repondre_clan`, bouton « Annuler l'invitation ». À l'acceptation, le chef et les vice-chefs sont prévenus (`clan_recruteurs`).
- **15** : réglages `clan_defis_par_jour` (10), `clan_confirmations_par_jour` (40) et `clan_invitations_par_jour` (3). Table `clan_envois` (joueur, type, nombre, date), effacée après 24 h par `expirer_clans` et `clan_compter`.
- **16** : `modifier_clan`, `creation_clan`, `gerer_clan` et `repondre_clan` en une seule fonction chacune. Les actions de l'ancien écran n'étaient plus appelées par le site : elles répondent « Actualise la page pour cette action. »
- **17** : index `clan_parcours_clan` et `clan_demandes_en_cours`. Les autres clés sont déjà couvertes par un index, sur une table vide ou jamais cherchées seules.
- **18** : tailles des fichiers et `CLAN-DFMM.md` à jour.
- **`normaliser_reference`** : aucun changement à faire. Le connecteur Supabase a transformé `\u200B` et les codes voisins en vrais caractères invisibles (déjà noté dans l'[audit](AUDIT-2026-12.md), écart 3). Le même texte d'essai donne le même résultat dans les deux bases.

**Choix faits.**
- Une invitation annulée n'envoie pas de nouvelle alerte : celle déjà reçue ajoute « Invitation annulée par le clan ».
- Une contre-proposition compte comme une proposition de défi. Accepter, refuser ou retirer reste toujours possible.
- Le premier dossier de création passe toujours, même si la limite est réglée plus bas que sa taille.
- La limite des invitations compte un même joueur invité par un même clan ; elle ne freine pas le recrutement d'autres joueurs.
- Les tests 0053, 0071 et 0073 à 0076 passent par les fonctions actuelles ; 0086 et 0087 suivent la nouvelle signature de `clan_sortir`.

**Chapitre 13** : ligne « Limites d'envoi des clans » validée mot pour mot par Katana le 22/12/2026 et ajoutée à « Durée », après « Candidatures et invitations ».

## Plus tard (version 2)

Fil d'annonces, votes, championnat, classement national, palmarès, questionnaire de recrutement et restauration d'un clan. Liste complète dans [`CLAN-DFMM.md`](CLAN-DFMM.md#revue-coherence).
