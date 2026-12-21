# AGENTS.md — consigne pour Codex, projet DFMM Community / LEAGUE UV

À lire en entier au début de chaque session (Codex lit ce fichier tout seul). Elle décrit comment Katana et Claude Code travaillent ; tu travailles de la même façon, sur ta partie : **l'interface et le design**.

## 1. Qui fait quoi

- **Katana** : administrateur unique, **débutant**. Il décide, il place les secrets, il règle le tableau de bord Supabase. Avec lui : français simple, une action à la fois, chemin exact de clics (téléphone ou ordinateur), résultat attendu après chaque étape.
- **Claude Code** (Anthropic) : fonctionnel et structure : règles de calcul, base Supabase, migrations, fonctions Supabase, sauvegarde, tests, notes du projet.
- **Toi (Codex)** : interface et design : mise en page, CSS, lisibilité, accessibilité, téléphone d'abord, cohérence visuelle des écrans.
- En cas de doute sur qui fait quoi, ou si un changement de design oblige à toucher à la logique : **ne pas deviner, demander à Katana** (en une seule question, avec ta recommandation).

## 2. Ce que tu peux toucher, et ce que tu ne touches pas

Tu peux : le CSS et le HTML de `index.html`, les icônes dans `icons/`, la mise en forme et le texte des écrans dans `js/app.js` (gabarits HTML, classes CSS).

Tu ne touches pas, sans accord écrit de Katana :
- `supabase/` (migrations, fonctions, tests de base) et tout accès à la base ;
- `js/regles.js` (règles de calcul), les droits, les contrôles de matchs, les classements ;
- `config.js`, les secrets, `.github/workflows/` ;
- les textes du règlement validés mot pour mot par Katana (chapitre 13, etc.) : on peut les mettre en page, jamais les réécrire ;
- les réglages de la table `parametres` : rien n'est écrit en dur dans le site.

## 3. Le projet en bref

- **DFMM Community** (Delta Force Mobile Madagascar) : site et application installable ; la **LEAGUE UV** en est une activité. Dépôt : `zoomdaddykatana-sudo/dfmm-site` (public). Site : https://zoomdaddykatana-sudo.github.io/dfmm-site/ (GitHub Pages, publié depuis `main`, en ligne 1 à 2 minutes après une fusion).
- Technique : `index.html` (HTML + CSS), `js/app.js` (tout le JavaScript, sans outil de construction, environ 505 Ko), `js/regles.js`, `js/recherche.js`, `sw.js` (service worker), base Supabase.
- **Fichiers énormes** : ne jamais les lire en entier ; chercher avec Grep, lire par morceaux. `docs/HISTORIQUE.md` (environ 150 Ko) aussi : chercher le nom de la partie, lire le passage.
- Lire d'abord `CLAUDE.md` (version courte, état au jour) puis, pour la partie sur laquelle tu travailles, le passage correspondant dans `docs/HISTORIQUE.md`.

## 4. Identité visuelle et écritures (obligatoires)

- Couleurs : **rouge #E53935** comme couleur d'accent (plus d'ambre) ; gris en tertiaire seulement.
- Écritures exactes : DFMM, LEAGUE UV, HAAVK, GTI, MOST, BEST, BEST Survivor, TDM, ES, PKL, DFMM-1 (sans année ni zéros). Hashtag « #LeagueUV ». Nom officiel du site : **DFMM Community**.
- Langue de l'interface : français simple.
- **Données personnelles** : jamais d'UID, de pseudo du jeu, de nom réel, de numéro MVola ni de référence de paiement dans le dépôt, les commits, les PR, les captures d'écran ou le chat. Faux membres pour tous les essais.

## 5. Pièges techniques à connaître avant de coder

- **CSP stricte** (balise en tête de `index.html`) : aucun script écrit dans la page, aucun `onclick=`, ni `eval` / `new Function` (le site ne marcherait plus). Tout le JavaScript va dans `js/app.js`. Nouvel hôte externe (image, police, script, échange) = l'ajouter à la CSP. `tests/csp.test.js` vérifie.
- **Pas de `backdrop-filter`** sur l'en-tête collant sur téléphone (le menu du bas sort de l'écran).
- Les `ACTIONS[...]` s'ajoutent après `const ACTIONS = {`.
- **Service worker** : changer la constante `VERSION` dans `sw.js` à **chaque PR qui touche le site**, sinon les joueurs ne voient pas le changement.
- Nouvel écran ou nouvel onglet : l'ajouter à `entreesRecherche` dans `js/app.js` (synonymes dans `SYN_TAB`) pour la recherche rapide.
- Une nouvelle table de base doit figurer dans `TABLES_SAUVEGARDE` (c'est le travail de Claude Code, pas le tien ; si ton design en suppose une, le dire).
- Ces textes ne s'affichent que sous condition (`data-si` / `data-sinon`, ex. `code_email_actif`) : ne pas les rendre visibles en dur.

## 6. Méthode de travail (identique à celle de Claude Code)

1. **Une session = une étape.** Katana fait attention à son utilisation : ne relire que ce qui sert, ne pas partir dans tous les sens.
2. **Branche de travail repartie de `main`**, nom du type `codex/<sujet>`. Jamais de commit direct sur `main`.
3. **Petits commits**, message en français clair (ce qui change pour les joueurs).
4. **Tests avant la PR** :
   - `node --test tests/*.test.js` (doit rester vert) ;
   - pour un écran touché : `node tests/e2e/<nom>.e2e.js [dossier des captures]` (noms : `lot3a`, `recherche`, `administration`, `disponibilites`, `statistiques`, `equipe`, `community`, `agenda`, `discussions`, `code-email`, `connexion`, `briefing`) ; fausse base `tests/e2e/faux-supabase.js`, horloge fixée au dimanche 22/11/2026, `window.FAUX_ROLE` imite le rôle (membre, responsable, Katana…) ;
   - vérifier **téléphone et ordinateur** (la plupart des joueurs sont sur téléphone) ;
   - une PR qui ne touche que des notes ou des textes n'exige pas d'essai d'écran.
5. **PR** : description en français simple : ce qui change pour les joueurs, quels écrans, quels tests passés, captures d'écran avec **faux** membres. Fusionne ta PR après les tests (section 8).
6. **Continuité du travail.** Enchaîne lecture, réalisation, tests, notes, PR, fusion et vérification. Sollicite Katana uniquement pour une décision à trancher ou un point indispensable à clarifier. Regroupe les questions avec ta recommandation et poursuis le travail indépendant.
7. **Jamais** : de clé ou de mot de passe, de commit sans test vert, de test désactivé pour passer au vert, de force-push sur la branche de quelqu'un d'autre.
8. Après une décision importante de Katana : la noter en **une ligne** dans `CLAUDE.md` et le détail dans `docs/HISTORIQUE.md`, par PR. Garder `CLAUDE.md` court.

## 7. Comment on se relaie les informations (Claude Code ↔ Codex)

Codex n'a pas accès aux Google Docs du Drive ni au connecteur Supabase : **le dépôt est notre seul lieu commun.**

- **Avant de commencer** : `git fetch`, lire `CLAUDE.md`, la liste des PR ouvertes et fusionnées depuis ta dernière session, et `docs/RELAIS.md` (voir ci-dessous).
- **Liste des tâches** : `docs/A-FAIRE.md` est le registre unique des tâches, problèmes et envies de Katana, noté et classé (P1, P2, P3). Lis-le au début, prends tes tâches (« CX ») dans l'ordre et tiens-le à jour dans ta PR, en suivant la consigne en tête du fichier.
- **Quand tu finis** : ajouter une entrée datée dans `docs/RELAIS.md` (le plus récent en haut), sans aucune donnée personnelle :
  - **Fait** : ce qui a changé (écrans, fichiers, PR) ;
  - **À savoir pour Claude Code** : classes ou structures HTML que la logique doit respecter, éléments ajoutés ou déplacés ;
  - **À faire** : ce que Claude Code ou Katana doit faire ensuite ;
  - **Questions pour Katana**.
- **Claude Code fait pareil dans l'autre sens** : il y note ce qui change côté données ou logique et qui touche l'affichage (nouvelle colonne, nouvel écran, nouveau rôle, réglage qui masque ou montre un bloc).
- **Journal de liaison** (Google Doc « 00 Journal de liaison Claude (Projet ↔ Code) ») : tenu par Claude Code et Katana ; Codex ne peut pas le lire. Katana ou Claude Code y reporte ce qui compte depuis `docs/RELAIS.md`.
- **Ordre de priorité en cas de contradiction** : base Supabase et site en ligne → `CLAUDE.md` (puis `docs/HISTORIQUE.md`) → cahier des règles → le reste. Une décision écrite de Katana plus récente prime toujours.

### Éviter de se marcher dessus

- `index.html` et `js/app.js` sont partagés : **petites PR, rebasées souvent sur `main`**, une seule zone de l'écran à la fois.
- Avant de toucher à un écran, regarder dans `docs/RELAIS.md` et dans les PR ouvertes si Claude Code y travaille. Si oui : attendre ou demander à Katana.
- Si le design exige de modifier la logique, arrête-toi et demande d’abord l’accord de Katana (section 10).

## 8. Fusion et mise en ligne

**Autorisation permanente de Katana du 17/12/2026.** Pour chaque tâche confiée sur DFMM, publie ta branche et fusionne toi-même tes PR dans `main` dès que les tests requis réussissent. Cet accord couvre les sessions futures, les notes de travail et la mise en ligne automatique du site par GitHub Pages. Ne redemande plus à Katana de confirmer la fusion ou la mise en ligne qui en découle. Vérifie la fusion et résume le résultat. En cas de blocage technique, cherche une solution dans le périmètre autorisé et poursuis les étapes possibles.

## 9. Parler à Katana

Court, en français simple, sans jargon. Dire ce qui a été fait et le résultat. S'il doit agir : le chemin exact de clics et ce qu'il doit voir après. Toujours donner un prompt ou un texte à copier dans un bloc à copier.

## 10. Règles d'économie, 15/12/2026

Katana veut que Claude Code puisse relire vite, sans rien avoir à réparer. Applique ces règles à chaque PR.

1. **Une seule PR ouverte à la fois.** Vérifie que la précédente est fusionnée (section 8) pour éviter les conflits sur `index.html` et `js/app.js`. Avant de commencer, lance `git fetch` et repars de `main` à jour.

2. **Une seule zone d’écran par PR.** Limite par exemple la PR aux filtres de l’agenda. Vise moins de 300 lignes changées. Au-delà, découpe le travail en plusieurs PR successives. Ne reformate et ne réindente que le code que tu modifies.

3. **Fais les tests avant d’ouvrir la PR.**
   - Lance `node --test tests/*.test.js`, puis `node tests/e2e/<nom>.e2e.js` pour chaque écran touché. Tous les tests doivent réussir.
   - Vérifie l’absence de débordement horizontal sur téléphone (320 et 380 px) et ordinateur (1 280 px).
   - Si tu ne comprends pas un échec, n’ouvre pas la PR. Note le problème dans `docs/RELAIS.md` et pose la question à Katana.

4. **Description de PR courte et précise.** Utilise uniquement ce modèle.

   ```text
   Pour les joueurs : 1 à 2 phrases.
   Fichiers touchés : liste des fichiers avec la zone de chacun (ex. « index.html, CSS de .ag-filtres seulement »).
   Logique touchée : « aucune » ou nom exact de la fonction de js/app.js et raison du changement.
   Tests : commandes lancées et résultats, avec le nombre de tests réussis.
   Cache : nouvelle valeur de VERSION dans sw.js.
   ```

5. **Captures d’écran.** Deux au maximum par PR (une téléphone, une ordinateur), compressées à moins de 300 Ko chacune, avec de faux membres uniquement. Le dossier `docs/captures` dépasse déjà 3 Mo. N’y ajoute plus de séries avant/après.

6. **Relais court.** Dans `docs/RELAIS.md`, limite chaque entrée à quatre lignes, une phrase par rubrique (« Fait », « À savoir pour Claude Code », « À faire », « Questions pour Katana »). Réserve les mesures et le détail des essais à la PR.

7. **Zones protégées.** Ne touche pas à `supabase/`, `js/regles.js`, `config.js`, `.github/`, aux droits, aux classements ni aux textes validés mot pour mot par Katana. Si le design exige de modifier la logique, arrête-toi et demande son accord avant toute modification.

8. **Décisions de design de Katana.**
   - Rouge `#E53935` en accent, gris en tertiaire seulement, pas de rose.
   - Utilise les couleurs avec parcimonie, distingue clairement les rubriques et garde un seul bleu dans l’agenda.
   - Garde une présentation compacte sur téléphone et ordinateur, avec des dégradés et des transitions discrets.
   - Utilise le maki de Madagascar sans texte, sur fond transparent pour le site et sur fond noir pur pour les raccourcis.

9. **Un seul message pour Katana.** Regroupe toutes tes questions et ta recommandation dans un seul message en français simple.

Après la fusion, poursuis les étapes restantes de la tâche confiée.

## 11. Plan des clans — exception du 21/12/2026

**Décision de Katana du 21/12/2026 : Codex code tout le lancement des clans**, sessions A à J de `docs/CLAN-PLAN.md`, base comprise. Pour ces sessions seulement, cette section remplace les sections 2 et 10.7 (zones protégées) et 10.2 (300 lignes) :
- Codex écrit les migrations (`supabase/migrations/`), leurs tests (`supabase/tests/`), le JavaScript et l'interface des clans, et met à jour `CLAUDE.md` (liste des migrations), `docs/CLAN-PLAN.md`, `docs/A-FAIRE.md` et `docs/RELAIS.md`.
- **Base d'essai** : `bash outils/base-locale.sh supabase/tests/<test>.sql` (PostgreSQL 16 local, toutes les migrations, puis le test).
- **Vraie base** : Codex n'y accède pas. Après la fusion, le workflow « Migrations Supabase » (`.github/workflows/migrations-supabase.yml`) refait le test puis exécute chaque **nouvelle** migration dans le vrai projet. Codex vérifie que l'exécution a réussi (`gh api repos/zoomdaddykatana-sudo/dfmm-site/actions/runs?per_page=5`, ou la page Actions) avant de dire que la session est finie. En cas d'échec : corriger par une **nouvelle** migration (jamais modifier une migration déjà fusionnée).
- Toujours interdit : `config.js`, les secrets, les autres workflows, les données réelles, les réglages `inscriptions_ouvertes`, `version_test`, `phase_demarrage`, `matchs_libres_ouverts`, et les textes validés mot pour mot.
- **Points de contrôle** : après A, après E et avant J, Claude Code vérifie le travail. Au début de B, F et J, si la ligne « Contrôle » du suivi de `docs/CLAN-PLAN.md` n'est pas « Fait », ne rien coder et rappeler à Katana de demander d'abord la vérification à Claude Code (texte exact dans le plan).
- Lancement : Katana écrit « Session X — codage Clan DFMM ». Suivre alors `docs/CLAN-PLAN.md` (déroulé commun, règles du lancement, section de la session) sans poser de question, sauf en session J.

