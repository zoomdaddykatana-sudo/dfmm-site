# Recharger une sauvegarde du site

À suivre seulement si des données du site sont perdues ou abîmées. **Katana : n'essaie pas seul.** Ouvre une session Claude Code et écris : « Suis `outils/restaurer-sauvegarde.md`, il faut recharger la sauvegarde du … ». Les étapes notées **Katana** sont les seules que tu fais toi-même.

## Ce qui revient, ce qui ne revient pas

| Revient avec la sauvegarde | À refaire |
|---|---|
| Joueurs, matricules, alias, comptes de jeu, matchs, classements, sanctions, clans, équipe nationale, agenda, discussions, briefing, réglages | Mots de passe : chaque joueur touche « Mot de passe oublié ? » |
| Comptes de connexion, recréés avec le même identifiant et la même adresse | Images : à renvoyer depuis la copie mensuelle (.zip) |
| Compteurs : le prochain matricule et le prochain match gardent le bon numéro | Tout ce qui a été fait après la date de la sauvegarde |

Les codes de confirmation en attente ne sont pas dans la sauvegarde : les joueurs concernés en redemandent un.

## Avant de commencer

1. **Katana** : retrouve dans le Drive, dossier « Sauvegarde app dfmm », le dernier fichier `DFMM_Community_sauvegarde_….json` et le dernier `DFMM_Community_images_….zip`.
2. **Katana** : si le site s'ouvre encore, télécharge aussi une sauvegarde de l'état actuel (Administration > Sauvegarde). Elle sert à revenir en arrière.
3. Le fichier contient des données personnelles : jamais dans le dépôt, un commit, une PR ou le chat. Le ranger dans un dossier temporaire et l'effacer à la fin. Ne pas afficher son contenu.
4. Lire le fichier, puis faire l'essai complet (PostgreSQL local, rien ne sort de la machine) :

```
node outils/restaurer-sauvegarde.mjs <fichier> --verifier
node outils/restaurer-sauvegarde.mjs <fichier> --essai
```

L'essai doit finir par « Essai réussi ». Sinon, s'arrêter là : prendre la sauvegarde précédente ou corriger l'outil.

## Cas A. Le projet Supabase existe encore (données effacées ou abîmées)

1. **Katana** : crée un jeton temporaire dans Supabase (photo du compte > Account preferences > Access Tokens > Generate new token). Il se donne par le formulaire sécurisé de la session (`request_credential`, hôte `api.supabase.com`), jamais dans le chat. La session ajoute elle-même le vrai jeton aux demandes : écrire seulement `SUPABASE_ACCESS_TOKEN=formulaire` dans la commande.
2. L'environnement doit autoriser `api.supabase.com`.
3. Lancer (`--remplacer` est obligatoire quand la base contient encore des membres) :

```
SUPABASE_ACCESS_TOKEN=formulaire node outils/restaurer-sauvegarde.mjs <fichier> --projet ijpbplzbjohfrqwnvrqv --remplacer
```

Tout se charge en une seule opération. Au moindre écart, rien n'est changé. Les comptes de connexion encore présents gardent leur mot de passe.

## Cas B. Le projet Supabase est perdu (nouveau projet)

1. **Katana** : crée un nouveau projet Supabase, puis note sa référence (20 lettres, dans son adresse).
2. Remplacer l'ancienne référence `ijpbplzbjohfrqwnvrqv` partout où elle sert (`grep -rn ijpbplzbjohfrqwnvrqv`) : `config.js` (avec la nouvelle clé publishable), la CSP de `index.html`, les workflows, `outils/pages-evenements.mjs`. Ne pas modifier les anciennes migrations.
3. Exécuter toutes les migrations de `supabase/migrations/`, dans l'ordre. Avant la 0055, retirer « Canal d'Akh » de la rotation des cartes, comme dans `outils/base-locale.sh`.
4. Dans la nouvelle base, corriger l'adresse des fonctions, toujours celle de l'ancien projet : colonne `url_fonction` de `prive.rappels_config`, `prive.equipe_config` et `prive.briefing_voix_config`.
5. Charger la sauvegarde : même commande que le cas A, avec la nouvelle référence et **sans** `--remplacer`. Si l'outil annonce que la base contient déjà des membres, s'arrêter et vérifier la référence.
6. Déployer les fonctions (Actions > « Fonctions Supabase »).
7. **Katana** : replace les secrets des fonctions (liste dans `CLAUDE.md`, section 4) et les réglages de connexion : inscriptions directes fermées, mot de passe de 8 caractères au moins, adresse du site.
8. Les clés des notifications du navigateur changent : les joueurs les réactivent dans « Mon compte ».

## Remettre les images

**Katana**, sur ordinateur :

1. Ouvre le fichier .zip : il contient un dossier par espace (`captures`, `profils`, `affiches`, `clans`, `briefing-cartes`).
2. Dans Supabase > Storage, ouvre l'espace du même nom.
3. Fais glisser dedans **le contenu** du dossier, sous-dossiers compris, sans rien renommer.

Seules les images manquantes sont à remettre.

## Contrôles à la fin

1. Le bilan de l'outil : « Administrateurs sans compte de connexion : 0 ». Un membre sans compte est à voir un par un.
2. **Katana** : choisis ton nouveau mot de passe avec « Mot de passe oublié ? », puis ouvre l'Administration. Si l'e-mail n'arrive pas, change le mot de passe dans Supabase > Authentication > Users.
3. Vérifier les classements, un match, un clan et une image.
4. Supprimer le jeton temporaire et les copies locales du fichier.
5. **Katana** : préviens les joueurs qu'ils doivent choisir un nouveau mot de passe (cas B, ou comptes recréés).

## Essai de l'outil

`node outils/essai-restauration.mjs` remplit toutes les tables d'une base imitée avec des lignes inventées, les exporte, les recharge et compare chaque valeur. À relancer après une migration qui change une table, et au moins à chaque nouvelle saison.
