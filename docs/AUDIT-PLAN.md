# Audits de fin décembre 2026 : le site, puis l'application Android

Demande de Katana du 22/12/2026 : deux audits complets, méthodiques, **sans arrêt en cours de route**, terminés **avant le 25/12/2026**.

| Audit | Quand | Rapport à écrire | Statut |
|---|---|---|---|
| 1. Site | Après la refonte du briefing (prévu le 23/12/2026) | `docs/AUDIT-SITE.md` | À lancer par Katana |
| 2. Application Android | Quand l'audit 1 est fusionné (prévu le 24/12/2026) | `docs/AUDIT-APPLI.md` | À lancer par Katana |

**Ordre changé par Katana le 22/12/2026** : la [refonte des clans](REFONTE-CLAN.md) passe avant les audits ; elle est terminée (PR 367, 369, 371 et 372). L'audit du site contrôle donc aussi la page « Clans » (`#clans`), la fiche (`#clans-<id>`), l'espace « Mon clan » (`#compte-clans`) et les migrations 0089 et 0090.

**Deuxième changement de Katana, le 22/12/2026** : la [refonte du briefing](REFONTE-BRIEFING.md) (8 sessions) passe aussi avant les audits. La date du 25/12 est à refixer selon l'avancement. L'audit du site contrôle donc aussi la nouvelle salle de briefing et ses migrations (à partir de 0102).

Une session par audit, l'une après l'autre : les deux touchent `js/app.js`.

## 1. Lancer un audit (Katana)

1. Sur claude.ai/code, ouvrir une **nouvelle session** : dépôt `dfmm-site`, environnement « dfmm-site », mode « **Auto** ».
2. Copier le message ci-dessous et l'envoyer. **Ce message donne les autorisations** de la section 2.
3. Si la session s'arrête (limite d'utilisation, coupure), écrire dans la même session : « Reprends l'audit où il en est. »

Message pour le **site** :

```
Fais l'audit complet du site en suivant docs/AUDIT-PLAN.md, sections 2 à 4 puis 6. Je te donne toutes les autorisations de la section 2. Ne t'arrête pas et ne me pose aucune question avant la fin : note-les dans le rapport et continue. Corrige ce que la section 2 permet, fusionne, puis fais-moi le bilan en français simple.
```

Message pour l'**application** :

```
Fais l'audit complet de l'application Android en suivant docs/AUDIT-PLAN.md, sections 2, 3, 5 et 6. Je te donne toutes les autorisations de la section 2. Ne t'arrête pas et ne me pose aucune question avant la fin : note-les dans le rapport et continue. Corrige ce que la section 2 permet, fusionne, puis fais-moi le bilan en français simple.
```

## 2. Autorisations et limites

**Autorisé sans demander :**
- lire tout le dépôt, les PR, les journaux de GitHub Actions, le cahier des règles et le journal de liaison ;
- lire dans le vrai projet Supabase le catalogue (tables, droits, fonctions, tâches), les conseillers, les journaux techniques et des **nombres** ;
- lire les pages publiques du vrai site, sans compte ;
- lancer tous les tests, la base imitée et les écrans, et écrire de nouveaux tests ;
- corriger toute erreur dont la bonne réponse est claire : sécurité, panne, calcul contraire au cahier, affichage, lenteur, accessibilité, code mort ;
- créer des migrations (test réussi d'abord), modifier les fonctions Supabase et les workflows ;
- créer les branches et les PR, puis les fusionner quand les tests réussissent ;
- construire l'APK d'essai.

**À ne pas faire. Écrire la question dans le rapport, avec une recommandation, et passer à la suite :**
- changer ou inventer une règle de la ligue, ou un texte validé par Katana (chapitre 13, règlement) ;
- retirer une fonction utilisée par les joueurs, ou refaire le design d'un écran ;
- changer un réglage de `parametres`, dont `apk_annonce` et `apk_lien` ;
- publier quoi que ce soit pour les joueurs (résultats, classement, Facebook, APK signé) ;
- modifier ou supprimer des données réelles de joueurs ;
- toucher aux secrets, au tableau de bord Supabase ou à l'environnement cloud (Katana seul) ;
- engager une dépense.

**Interdit dans tous les cas :** essai d'attaque ou de charge sur le vrai site ou la vraie base (copie locale seulement), message ou notification à un vrai joueur, lecture de données personnelles réelles, appel volsever pour un essai (45 par jour, réservés aux joueurs), secret ou donnée personnelle dans le dépôt. Une faille grave encore ouverte ne se décrit pas dans le dépôt, qui est public : la corriger d'abord, la documenter ensuite ; si seul Katana peut la fermer, la lui dire dans le chat.

## 3. Méthode, pour ne jamais s'arrêter

1. **Départ** : repartir de `main`, lire `CLAUDE.md`, `docs/A-FAIRE.md` et le relais, puis regarder les PR ouvertes. Créer le rapport avec la liste des blocs, tous « À faire ». Lancer tous les tests et noter le résultat de départ.
2. **Un bloc à la fois, dans l'ordre.** À la fin de chaque bloc : écrire dans le rapport ce qui a été vérifié, comment, et les problèmes trouvés ; passer le bloc à « Fait » ; commit et push. Une session coupée reprend au premier bloc non fait.
3. **D'abord tout contrôler, ensuite corriger.** Seule exception : une faille grave se corrige tout de suite.
4. **Prouver chaque problème** par un essai, un test ou la ligne de code. Sinon, l'écrire « à confirmer ».
5. **Blocage** : après trois essais différents, noter « Non vérifié », la raison, et continuer. Un accès refusé ne se contourne pas.
6. **Corrections par lots**, du plus grave au moins grave, une PR par lot. Chaque erreur corrigée reçoit un test qui échoue avant et réussit après. Tests complets, fusion, puis vérifier que la mise en ligne a réussi avant le lot suivant. Une mise en ligne qui casse quelque chose est annulée tout de suite.
7. **Si le 25/12 approche** : finir Critique, Élevée et Moyenne. Le reste va dans `docs/A-FAIRE.md` avec sa note.
8. **Économie** : grands fichiers lus par morceaux, pas de sous-agents. Ne pas refaire ce que [l'audit du 12/12](AUDIT-2026-12.md) a déjà validé et qui n'a pas changé depuis.

**Gravité** : Critique (données exposées ou site en panne) · Élevée (fonction importante cassée, abus facile) · Moyenne (gêne réelle, contournement possible) · Faible (finition) · Info.

**Tableau du rapport** : N° · Gravité · Bloc · Où (fichier et ligne) · Ce qui arrive au joueur · Preuve · Correction · Statut (Corrigé avec le n° de PR, Reporté, Attend Katana).

## 4. Audit 1 : le site

Point de départ : le premier audit s'arrête à la migration 0037. Priorité à tout ce qui est venu après (0038 à 0085) : rencontres, briefing, mot de passe oublié, réactions, liste des joueurs, notifications, équipe nationale et surtout les **clans**, ouverts le 22/12/2026.

| Bloc | À contrôler |
|---|---|
| S1. Base et droits | RLS et droits de chaque table et fonction ; vrai projet identique au dépôt ; conseillers Supabase ; intrusions sur la base imitée en visiteur, inscrit, membre, suspendu, chef, vice-chef, commandant et ancien affilié ; actions simultanées ; index |
| S2. Fonctions et serveur | Les 10 fonctions Supabase : connexion exigée, rôle, limites, CORS, erreurs, réglage « Verify JWT » ; tâches planifiées ; workflows GitHub ; aucun secret dans le dépôt ni dans son historique |
| S3. Sécurité des pages | Textes piégés dans tous les champs ajoutés depuis le premier audit (clans, réactions, rencontres, briefing) ; CSP ; liens ; fichiers envoyés ; bibliothèques embarquées à jour |
| S4. Compte | Inscription, code par e-mail, connexion, « Se souvenir de moi », mot de passe oublié, changement de pseudo, effacement, déconnexion ; messages d'erreur compréhensibles |
| S5. Règles de la ligue | Calculs comparés au cahier, section 12 comprise : classements, médiane, Q1, seuils, égalités, hors concours, sanctions, matchs libres, cagnotte ; fin de saison Aurora simulée |
| S6. Écrans | Chaque page et chaque onglet, pour chaque rôle, à 320, 380 et 1 280 px : boutons, liste vide, longue liste, texte long, double appui, retour arrière, coupure d'Internet, erreurs JavaScript |
| S7. Clans | Parcours complet : création, candidature, invitation, rôles, départ, exclusion, bannissement, discussions, défis, performances, effacement ; ce qu'un ancien membre voit encore |
| S8. Vitesse | Poids et temps de démarrage sur téléphone modeste et réseau lent, nombre de demandes à la base, relectures en arrière-plan, images, service worker et mise à jour |
| S9. Accessibilité et textes | Contrastes, clavier, lecteur d'écran, taille des boutons, français, écritures officielles, recherche rapide complète |
| S10. Données personnelles | Chapitre 13 comparé à ce que le site fait vraiment : données, visibilité, durées, effacement complet, fichiers, copies sur l'appareil. Écart = question pour Katana, jamais de texte réécrit |
| S11. Fonctionnement | Sauvegarde complète et restauration essayée en local, limites du forfait gratuit (base, fichiers, e-mails, volsever), référencement et pages des événements, notes du projet à jour |

## 5. Audit 2 : l'application Android

Lire d'abord la [fiche de l'application](appdroid-dfmm.md). Les écrans communs au site sont couverts par l'audit 1 : ne contrôler ici que ce qui change dans l'APK. Déjà au registre, donc hors audit : le nouveau design des bulles, la publication et le test pilote.

| Bloc | À contrôler |
|---|---|
| A1. Code natif | Les six fichiers de `app-android/natif/` et `preparer.sh` : plantages, écrans exposés aux autres applications, données reçues non vérifiées, permissions inutiles, sauvegarde Android des données, trafic non chiffré |
| A2. Construction et signature | Les deux workflows, versions fixées, `npm audit`, numéro de version croissant, empreinte de la clé inchangée, aucun secret dans l'APK ni dans les journaux |
| A3. Mise à jour sans réinstaller | Téléchargement coupé, fichier abîmé, plus de place, deux mises à jour de suite, retour à la copie de l'APK ; cause de la page « 404 » du 21/12/2026 ; `version-minimale.txt` |
| A4. Hors connexion | Premier démarrage sans Internet, copie ancienne, retour du réseau, envoi raté ; copie privée effacée à la déconnexion et absente si « Se souvenir de moi » est décoché ; changement de compte sur le même téléphone |
| A5. Connexion et liens | Session gardée ou expirée, liens reçus par e-mail ou Messenger, liens externes, bouton « retour » d'Android, envoi de photo et permissions |
| A6. Notifications | Jetons Firebase (création, renouvellement, déconnexion, effacement), contenu envoyé, doublons, refus de la permission, ouverture au bon endroit |
| A7. Bulles | « Ouvrir en bulle », mode `?bulle=1`, accès après déconnexion, Android 8 à 10 sans bulles |
| A8. Mon téléphone | Lecture de l'appareil, puce inconnue, note et conseils, détection du jeu, rien d'envoyé sans la case cochée |
| A9. Vrai Android | APK d'essai lancé sur émulateur dans GitHub Actions (Android 8, 11 et le plus récent possible) : installation, démarrage, connexion avec la fausse base, captures d'écran, journal sans plantage. Si l'émulateur ne marche pas après trois essais : le noter et préparer la liste d'essais de Katana |
| A10. Poids et affichage | Taille de l'APK, temps de démarrage, mémoire, petits écrans, encoches, clavier, grande police, thème sombre |
| A11. Prêt à publier | Page d'aide `#appli`, message Android 7 et moins, annonce éteinte, règle Google de 2027, ordre de publication (fiche, section 20). Conclusion claire : prête ou non, et pourquoi |

Une correction dans `app-android/natif/` ne part pas avec la mise à jour sans réinstaller : relever `version-minimale.txt` si besoin et indiquer à Katana qu'un nouvel APK signé est nécessaire, avec les clics exacts.

## 6. Fin d'un audit

1. Relancer tous les tests et comparer avec le départ.
2. Vérifier le vrai site après la dernière mise en ligne.
3. Compléter le rapport : résumé pour Katana en dix lignes au plus, tableau, ce qui va bien, ce qui n'a pas pu être vérifié et pourquoi.
4. Mettre à jour `docs/A-FAIRE.md`, `docs/RELAIS.md`, une ligne dans `CLAUDE.md`, le statut en haut de cette page, et le journal de liaison.
5. Bilan dans le chat, en français simple : ce qui a été corrigé, ce qui reste, puis **toutes les questions et les essais sur téléphone en une seule fois**, chacun avec une recommandation et le chemin de clics.

**Terminé quand** : chaque bloc est « Fait » ou « Non vérifié » avec sa raison, aucun problème Critique ou Élevé corrigeable ne reste ouvert, et tous les tests réussissent.
