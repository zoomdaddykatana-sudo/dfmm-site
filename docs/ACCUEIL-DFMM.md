# Reprise de l’accueil DFMM Community — 18 décembre 2026

## Décision du 18 décembre 2026

Les cinq illustrations sont en ligne depuis les PR 236 à 239. Conserver les WebP dans `icons/accueil/`, les liens, Barlow Condensed, les couleurs et le crédit fan art unique du pied de page. Les anciennes instructions de récupération ne concernent plus le site.

1. 🇲🇬 DELTA FORCE MOBILE MADAGASCAR / UNE ÎLE. UNE PASSION. / UNE COMMUNAUTÉ.
2. La communauté en chiffres. La section reste masquée tant que les quatre totaux publics ne sont pas disponibles ensemble.
3. Nos activités. Les accroches restent courtes et sans impératif. Chaque carte mène à sa rubrique.
4. Une phrase d’accueil et « Rejoindre DFMM » vers le guide d’inscription, qui donne accès au formulaire.

Les échéances, la cagnotte, l’agenda et les discussions restent dans leurs rubriques. Une fois connecté, le membre garde en tête de page son profil et ses actualités selon ses droits. Les créneaux restent dans Mon compte → Mes disponibilités et le bouton « Je participe » dans LEAGUE UV → Événements. L’invitation disparaît.

### Relais pour Claude Code

`chargerPublic()` ne reçoit que les publications et la saison active. Les joueurs classés ne représentent pas tous les inscrits. Aucun total ne doit être extrapolé des classements.

Prévoir une lecture publique unique et légère, sans identifiant ni donnée individuelle. Faire confirmer le périmètre des décomptes à Katana, puis alimenter `PUB.chiffres` avec quatre entiers non négatifs, `membres` (inscrits), `matchs` (organisés), `clans` (représentés) et `saisons` (disputées). Relancer `rendreChiffresAccueil` si les chiffres arrivent après le premier rendu. En cas d’erreur, effacer les valeurs et masquer le bloc. Un zéro reçu est valide. Tester les deux états de connexion avec et sans réponse.

## Reconnaître les cinq versions exactes

Format commun panoramique horizontal proche de 2,2:1. Illustration de jeu vidéo semi-réaliste et cinématographique. Pas de titre de rubrique intégré dans les images, de bandeau d’interface, de bordures ou de logos promotionnels ajoutés. Les enseignes du décor et les étiquettes des boissons font partie de la scène. Les retouches validées sont déjà dans les images. Aucun filtre supplémentaire.

### 01 — LEAGUE UV · Baobabs

Nom proposé `01-league-uv-baobabs`. Repère de conversation « LEAGUE UV — Variante Baobabs », suivi de « On garde ».

- Adaptation du visuel officiel Victory Unite. Deux escouades opposées sur les côtés, femme accroupie à gauche, chef à casquette pointant vers la droite, opératrice aux cheveux clairs à droite. Ouverture centrale sur une plaine malgache aride de terre ocre.
- Deux grands baobabs de tailles différentes, d’autres à l’horizon, lumière dorée basse derrière le plus grand à droite, poussière et braises. Les éoliennes, les textes, la bande verte et les bandes noires ont disparu.
- Écarter les premières versions avec le drapeau malgache en fond, y compris la variante cinématique. Le drapeau est réservé à la bannière suivante.

### 02 — Équipe nationale · Drapeau harmonisé

Nom proposé `02-equipe-nationale-drapeau`. Chercher la retouche du contraste et de l’exposition du drapeau juste avant « On garde ça pour l'équipe nationale ».

- Huit opérateurs regroupés sur deux plans, certains agenouillés et d’autres debout. À gauche, homme barbu aux lunettes et archère avec arc bleu. Au centre, blonde aux lunettes sur le front et soldat casqué. À droite, femme masquée aux cheveux argentés, médecin blond et opérateur avec casque audio.
- Grand drapeau en tissu derrière eux. Blanc vertical à gauche, rouge en haut et vert en bas à droite. Plis visibles, blanc adouci, rouge et vert moins saturés, ombres et reflets chauds accordés aux opérateurs. Préférer cette retouche à la première image au drapeau vif. Écarter le montage source en colonnes « Operator Administration Office ».

### 03 — Extraction RDV · Ravinalas

Nom proposé `03-extraction-rdv-ravinalas`. Retenir l’image après la demande d’élargir la base de la fumée, suivie de « On le garde ». RDV signifie rendez-vous.

- De jour, barrage, cascade, hélicoptère en haut à gauche, ravinalas en éventail de chaque côté. Trois opérateurs, corde à gauche, personnage aux lunettes bleues au centre avec compagnon canin et butin doré, fusil à droite.
- À droite derrière le groupe, fumée verte au-dessus de la balise. La version finale montre une diffusion latérale plus large près du sol. Écarter la première au panache trop compact et la référence verticale avec texte.

### 04 — Détonation · Aloalo

Nom proposé `04-detonation-aloalo`. Retenir la génération réalisée avec **les deux références** fournies ensemble, scène de combat et photo des sculptures au musée, juste avant « On garde ».

- Hangar industriel sombre, opérateur accroupi devant une mallette et une grande caisse, câbles au sol, explosion, trajectoires lumineuses, bouclier, fumée verte et porte éclairée.
- Trois aloalo en bois patiné, à l’échelle du décor. Un brisé en deux au premier plan gauche avec éclats au sol, un incliné contre le mur gauche, celui de droite contre les caisses avec deux oiseaux en haut et une figure humaine sculptée à la base. Anneaux ajourés, croissants striés, losanges et figurines issus de la référence.
- Écarter les sculptures intactes dressées comme en exposition et la première version endommagée avec zébu à droite, antérieure à la photo de référence.

### 05 — Rencontres · Barbecue à Antananarivo

Nom proposé `05-rencontres-antananarivo`. **Prendre la version juste avant « C pas très convaincant ces bras ».** La correction suivante, coudes fléchis et une main à hauteur du menton, a été écartée par « On garde la version précédente ».

- Homme à gauche en veste bleue, assis contre le canapé, tête renversée en plein fou rire, **les deux mains bien haut au-dessus de sa tête**. C’est le critère décisif. Cinq opérateurs en tenue allégée, sans armes. Cadrage dézoomé, style illustré des autres rubriques.
- Femme assise à queue de cheval tenant une brochette. Homme à lunettes debout adossé à la rambarde avec canette verte Beaufort. Homme aux cheveux gris et foulard sur tabouret avec brochette et canette bleue Gold Blanche. Danseuse à droite en veste verte et lunettes orange sur le front, bouteille THB dans une main et autre bras levé. Les étiquettes générées sont approximatives.
- Sur la table basse en bois, plateau de grillades et deux grands verres de bière. Entre l’homme grisonnant et la danseuse, enceinte à deux anneaux LED bleus contre le muret, haute comme le bord en béton, à la place des deux pots. À droite, barbecue et table haute ronde avec les trois boissons.
- Terrasse simple et conviviale, toiture partielle, pavés, sans guirlandes. Crépuscule bleu sombre, éclairage chaud, ville et palais royal illuminés, lettres ANTANANARIVO visibles. Écarter le décor luxueux, les essais de jour, les scènes sans enceinte ou sans fou rire.
