---
name: "dfmm-apres-match"
description: "Après un match de la LEAGUE UV (Delta Force Mobile) : lit les captures de fin de match au format du site DFMM, fait les contrôles rapides, calcule les performances remarquables, écrit les titres et le texte (malgache puis français) et donne la consigne de l'affiche à faire dans ChatGPT et prépare la publication Facebook (ligne du tableur « File de publication » en Brouillon). Ne valide jamais le match."
---

# DFMM — Après un match de la LEAGUE UV

À utiliser quand Katana envoie une ou plusieurs captures du tableau de fin de match (écran « Historique détaillé », factions HAAVK et GTI), ou demande le texte des performances d'un match.

**Faire les étapes 1 à 4 d'un seul coup, sans attendre entre elles.** S'arrêter seulement si une information manque (par exemple le début annoncé) ou si une décision revient à Katana.

Katana est débutant : français simple, une étape à la fois, et dire exactement où cliquer et quoi coller.

## Ce que la compétence ne fait jamais

- **Elle ne valide pas le match.** La décision (valider, attente, refuser) se prend dans le site par Katana : Administration > Matchs. Seul le site contrôle les 50 % de membres confirmés et les deux comptes d'une même personne.
- Elle ne se connecte pas au site et n'écrit pas dans la base.
- Elle ne met **jamais** une ligne du tableur en « Validé » : c'est Katana qui valide.

## Règles à ne jamais oublier

- **Jamais d'UID.** La ligne du bas de la capture (« WW UID:…_AAAAMMJJHHMM ») contient l'UID de l'auteur : ne jamais le recopier, ni dans le JSON, ni dans le texte, ni dans le chat. On peut seulement dire l'heure de prise de la capture.
- Jamais de nom réel, jamais de sanction nominative.
- **Le site fait foi.** La lecture et les contrôles ci-dessous sont une aide. Si la consigne `PROMPT_CLAUDE` du site (fichier index.html du dépôt dfmm-site) a changé, suivre celle du site.
- Ne rien inventer. Valeur illisible = null. En cas de doute sur une règle, demander à Katana.
- Écritures imposées : DFMM, LEAGUE UV, HAAVK, GTI, MOST, BEST, BEST Survivor, matricules DFMM-1 (sans zéros). Cartes avec leurs accents : Craqué, Ascension, Lignes de tranchées, Accident de train, Faille.

## Étape 1 — Lire les captures

Produire exactement le JSON attendu par le site, en suivant la consigne `PROMPT_CLAUDE` :

- `carte` : nom de la carte dans l'en-tête, ou null.
- `mode` : le mode affiché, ou null.
- `fin` : date et heure affichées, format AAAA-MM-JJTHH:MM, ou null. **Attention** : en général, l'historique du jeu montre l'heure de **fin** du match ; mais après un problème de réseau ou de connexion pendant le match, il peut montrer l'heure de **début**. Recopier l'heure affichée telle quelle ; l'écart éventuel se règle à l'étape 2.
- `vainqueur` : "HAAVK" ou "GTI" selon la faction gagnante, ou null. Attention : « VICTOIRE » en haut = victoire de la faction de l'auteur de la capture.
- `lisible` : false si une partie est floue, coupée ou illisible.
- `effectif` : {"HAAVK": n, "GTI": n}, d'après les numéros à gauche de chaque tableau, joueurs grisés compris. Sur deux captures (haut et bas), le plus grand numéro de chaque tableau.
- `lignes` : une ligne par numéro, **sans en sauter aucune**. Chaque ligne : `faction`, `pseudo` (recopié caractère par caractère, tags de clan et symboles compris ; un pseudo fait de points comme « · · · » est un vrai pseudo ; « ¬ » et « 么 » gardés tels quels), puis les 8 colonnes de gauche à droite : `score`, `elim`, `morts`, `assist`, `med`, `ing`, `obj`, `tac`, et `parti` (true si le joueur est grisé, sinon false). Pseudo vraiment illisible = `"pseudo": null`, mais la ligne reste.
- Ignorer médailles et badges. Un joueur visible sur deux captures n'apparaît qu'une fois.
- Avant de répondre, vérifier que le nombre de lignes de chaque faction est égal à `effectif`.

Donner le JSON seul dans un bloc de code, prêt à copier, sous la forme :
`{"carte":…,"mode":…,"fin":…,"vainqueur":…,"lisible":…,"effectif":{"HAAVK":…,"GTI":…},"lignes":[…]}`

En dessous, signaler en une ou deux lignes : les pseudos à vérifier (symboles, points, illisibles), les valeurs null, et si la capture n'est pas lisible.

## Étape 2 — Contrôles rapides

Un tableau court, une ligne par contrôle, avec ✅ ou ⚠️ :

| Contrôle | Règle en vigueur |
| --- | --- |
| Lignes lues = effectif | Pour HAAVK et pour GTI |
| Participants | 16 minimum, joueurs grisés compris |
| Écart entre factions | 1 joueur au plus entre HAAVK et GTI, grisés compris. **Sans exception** : si l'écart dépasse 1, le match est invalidé |
| Heure de fin | Entre le début annoncé et 1 h après (sinon le match passe en attente). Le début annoncé est l'heure affichée par le site (« Prochains événements » ou champ « Début annoncé » du match) : la demander à Katana si elle n'est pas connue, ne jamais la supposer |
| Délai d'envoi | Capture envoyée au plus 10 minutes après l'heure de fin |
| Membres | 50 % de membres confirmés au moins, arrondi vers le bas : **contrôlé par le site**, ne pas deviner |
| Même membre avec 2 comptes | **Contrôlé par le site**. Le match reste valide ; seules les statistiques de cette personne ne comptent pas dans ce match |

Si un contrôle est ⚠️, dire simplement ce que le site risque de décider et laisser Katana trancher.

**Délai d'envoi ou heure de fin en ⚠️ alors que la capture a été envoyée à temps** : demander à Katana s'il y a eu un problème de réseau ou de connexion pendant le match (l'historique affiche alors l'heure de début). Si oui, lui expliquer :
- **Délai d'envoi** : il peut poser une exception. Administration > Matchs > ouvrir le match > dans les vérifications, bouton « Exception » à droite de la ligne du délai > écrire le motif (par exemple « Problème de réseau pendant le match : le jeu affiche l'heure de début ») > enregistrer.
- **Heure de fin** : pas d'exception possible. Il corrige l'heure de fin dans le match avec l'heure réelle.
- **Écart entre les factions** : jamais d'exception.

## Étape 3 — Performances remarquables

Toujours faire cette étape, sauf si la lecture n'est pas lisible.

**Calcul (toujours avec du code, jamais de tête)** :
1. Pour chacune des 8 statistiques, calculer la moyenne et l'écart-type sur tous les joueurs du match, joueurs grisés compris (comme le tableur « Stats match »).
2. Pour chaque statistique, prendre le meilleur joueur **inscrit sur le site** et son écart : (valeur − moyenne) / écart-type. Règle de Katana du 24/12/2026 : seuls les inscrits sont mis en avant (l'équipe nationale est la seule exception). Si on ne sait pas qui est inscrit, demander à Katana, ne pas deviner. Si un joueur non inscrit a fait mieux, ne jamais écrire « le meilleur du match » : écrire « parmi les inscrits », sans citer le non-inscrit.
3. Il est retenu si son écart est d'au moins **2** écarts-types.
4. `morts` : un grand nombre de morts n'est jamais une distinction (écart négatif exclu). Exception au cas par cas : un nombre de morts exceptionnellement bas peut donner « le plus discipliné ». Le proposer à Katana, ne pas le décider.
5. Montrer à Katana le résultat du calcul (joueur, statistique, écart) dans un petit tableau. Ces chiffres restent dans le chat, jamais dans le texte publié.
6. Si personne n'atteint 2 écarts-types : le dire, ne pas écrire de texte ni préparer de publication.

**Titres et texte** :
- Un seul titre créatif par joueur, en MAJUSCULES, avec un émoji qui correspond (par exemple 🏆, 🎯, 🩺, ⚙️, 🧠, 🛡️). S'il est retenu sur plusieurs statistiques, un titre qui combine ses contributions. Les titres ne viennent pas d'une liste fixe : ils suivent le profil du match.
- Pour chaque joueur : son pseudo exact, son titre, puis 2 ou 3 phrases vivantes qui disent ce qu'il a apporté au match.
- Texte seulement : aucun chiffre exact, aucune capture, aucun UID.
- **Malgache d'abord, français ensuite**, dans la même publication, séparés par une ligne vide. Signaler que le malgache est à relire par Katana.
- Modèle (style de la première publication du 18/11/2026) :
  - en-tête : « 🔥 LEAGUE UV — Performances du match du [JJ/MM] » (en malgache puis en français) ;
  - les joueurs, chacun : « [émoji] [pseudo] — [TITRE] » puis ses phrases ;
  - fin : un mot d'encouragement pour tous les participants (« GG à tous… »), puis « La LEAGUE UV est indépendante de l'éditeur du jeu. », le lien https://zoomdaddykatana-sudo.github.io/dfmm-site/ et « #LeagueUV ».
- Si le texte parle du classement et qu'il n'est pas définitif : écrire « PROVISOIRE ».
- Si Katana (DFMM-6, hors concours ; son pseudo du jeu est dans la compétence installée, jamais dans le dépôt) est retenu, le signaler : ses distinctions sont relues par une deuxième personne avant publication.

**Contrôles avant de rendre le texte** (les écrire en une ligne avec ✅) :
- Chaque joueur n'apparaît qu'une fois.
- Aucun chiffre exact.
- Aucun écart négatif.
- Aucun UID, aucun nom réel.

## Étape 4 — Préparer la publication Facebook

Avec les connecteurs Google Drive et Google Sheets. La publication est de **catégorie B** : elle part seulement quand Katana passe la ligne en « Validé ».

1. **Consigne de l'affiche pour ChatGPT** (décision de Katana du 02/12/2026 : l'affiche d'après-match est faite par Katana dans ChatGPT, pas par Claude). Donner, dans un bloc de code prêt à copier, une consigne en français qui demande :
   - une image verticale 1080 × 1350, **fond noir** ;
   - en haut, en grand et en **vert** : « LEAGUE UV » ; dessous, en **rouge** : « PERFORMANCES DU MATCH » ; dessous, en **blanc** : la date du match (jour, JJ/MM/AAAA, et la carte si elle est connue) ;
   - **une case par joueur distingué**, dans l'ordre du texte : le titre en **rouge** (le même titre qu'en français dans le texte, sans émoji) et, dessous, le pseudo en **blanc**, recopié exactement, symboles compris ;
   - en bas, en **blanc** : « DFMM Community · #LeagueUV » ;
   - les trois couleurs (vert, rouge, blanc) bien visibles sur le noir, texte net et sans faute ; aucun autre texte, aucun chiffre, aucun logo ni personnage du jeu ou de son éditeur.
   Rappeler à Katana de vérifier sur l'image que chaque pseudo et chaque titre sont écrits exactement (les IA d'images font parfois des fautes).
2. Ouvrir le tableur Drive « File de publication » (Drive DFMM > 01 Publications). Colonnes : A Date et heure de publication | B Catégorie | C Type | D Texte de la publication | E Lien de l'affiche | F Statut | G Lien de la publication.
3. **Ne jamais créer de doublon** : si une ligne existe déjà avec le type « Performances » et la date de ce match, la mettre à jour seulement si elle est encore en Brouillon ; sinon ne rien faire et le dire.
4. Ajouter une ligne en bas :
   - A : `JJ/MM/AAAA 20:00`, le jour du match (texte simple, heure de Madagascar). Si cette heure est déjà passée : l'heure entière suivante ; après 20 h, le lendemain `08:00`.
   - B : `B` ; C : `Performances` ; D : le texte de l'étape 3 (malgache puis français).
   - E : **vide** : Katana y collera le lien de l'affiche faite dans ChatGPT. Sans affiche, Make ne publie rien.
   - F : `Brouillon` ; G : vide.
5. Relire la ligne ajoutée dans le tableur (date, texte, lien, statut).
6. Ajouter une entrée courte en bas du Google Doc « 00 Journal de liaison Claude (Projet ↔ Code) » : « [date] — Après-match (Claude) », avec Fait (match lu, nombre de joueurs distingués, ligne ajoutée en Brouillon, sans affiche) et À faire (affiche ChatGPT et validation par Katana). Aucun pseudo, aucune donnée personnelle, aucun UID.

Sans les connecteurs Google : donner le texte prêt à copier et dire à Katana où le coller (nouvelle ligne du tableur, colonnes comme ci-dessus).

## Fin — Ce qui reste à Katana

Terminer toujours par ces gestes, numérotés :

1. « Copie le bloc de l'étape 1, puis colle-le dans le site : Administration > Matchs > ouvre le match > case « Réponse de claude.ai » > bouton « Lire la réponse ». »
2. « Regarde les vérifications du match, puis clique sur Valider si tout est bon (ou pose l'exception expliquée plus haut). »
3. « Copie la consigne de l'affiche dans ChatGPT. Vérifie que chaque pseudo et chaque titre sont bien écrits, puis télécharge l'image. »
4. « Range l'image dans Drive > 01 Publications > Affiches (partagées par lien), en la nommant « Affiche performances JJ-MM ». Puis clic droit sur l'image > Partager > Copier le lien. »
5. « Ouvre le tableur « File de publication », colle ce lien dans la colonne E de la ligne « Performances », relis le texte (surtout le malgache), puis passe la ligne en Validé. Make publiera à l'heure prévue. Ne la valide que si le match est validé dans le site. »
