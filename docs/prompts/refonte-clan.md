# Refonte de l'espace Clans

Demande de Katana du 22/12/2026 : rendre les clans plus visibles, plus accessibles et plus présentables. **ChatGPT fait le plan et le design, Claude Code code.** ChatGPT lit d'abord le code du site, puis écrit son plan dans **`docs/REFONTE-CLAN.md`** (maquettes dans `docs/refonte-clan/`), par une PR. Claude Code part de ce fichier pour coder.

## Décisions de Katana (22/12/2026)

1. Priorité au joueur qui cherche un clan.
2. Une vraie page « Clans » (annuaire) et une grande carte « Mon clan » dans Mon compte ; pas de nouvel onglet dans le menu principal.
3. Les visiteurs voient les cartes de l'annuaire (logo, nom, recrutement) ; la fiche complète reste réservée aux inscrits connectés. Cette décision remplace C27 du [carnet](../CLAN-DFMM.md) pour les cartes seulement.
4. Le chef choisit le logo et une couleur dans une liste ; pas de bannière en image. **Précision de Katana du 22/12/2026** : les vice-chefs peuvent aussi changer le logo et la couleur.
5. Clan incomplet affiché avec un emblème automatique (initiales), après les fiches complètes.
6. La fiche montre le chef, les vice-chefs et le nombre d'affiliés, pas la liste des affiliés.
7. Ambiance militaire et tactique, comme Delta Force.

## À prévoir au codage

- Migration : couleur du clan, lecture publique limitée aux cartes, chef et vice-chefs dans `fiche_clan`.
- Chapitre 13 : cartes visibles par les visiteurs, chef et vice-chefs visibles par tous les inscrits. Textes à faire valider mot pour mot par Katana **avant** la mise en ligne.
- ~~Commencer après les deux audits~~ Ordre changé par Katana le 22/12/2026 : la refonte passe avant.

## Texte pour ChatGPT

````text
Tu es directeur artistique et designer d'interface. Prépare le plan et le design de la refonte de l'espace « Clans » de mon site. Un développeur (Claude Code) codera ensuite ton plan : il doit être précis et directement codable. Tu ne rends pas le plan dans la conversation : tu l'écris dans un fichier du dépôt GitHub (partie 10). N'écris pas le code du site. Réponds en français simple, je suis débutant.

0. AVANT TOUT : LIS LE SITE ET SON CODE
Ne propose aucun design avant d'avoir fini cette lecture.
- Dépôt GitHub (public) : https://github.com/zoomdaddykatana-sudo/dfmm-site, branche main.
- Site en ligne : https://zoomdaddykatana-sudo.github.io/dfmm-site/ (les écrans des clans demandent une connexion : comprends-les par le code).
Lis dans cet ordre :
a) AGENTS.md et CLAUDE.md : les règles du projet et mes décisions.
b) docs/prompts/refonte-clan.md : mes décisions sur cette refonte. docs/CLAN-PLAN.md, partie « Règles du lancement » : les règles des clans.
c) index.html : l'en-tête, le menu, l'accueil et les styles. Les couleurs sont dans « :root » (la dernière définition l'emporte) et les styles des clans commencent par « .clan- ».
d) js/app.js, fichier très long : cherche ces noms au lieu de tout lire. afficherClans (page Clans actuelle), ouvrirAnnuaire (annuaire), voirFicheClan, chiffresClan et amicauxClan (fiche), editerFicheClan (modification), voirEspaceClan (espace du clan), performancesClan (performances), ACTIONS['recrutement-clan'] (candidatures), ACTIONS['effectif-clan'] (effectif), carteCm et SOUS_COMPTE (Mon compte).
e) supabase/migrations : cherche la version la plus récente de annuaire_clans et de fiche_clan, pour connaître les données réelles.
f) tests/e2e/clans.e2e.js et tests/e2e/clans-faux.js : les écrans et de faux clans d'exemple.
Si tu ne peux pas ouvrir un de ces fichiers, dis-le-moi et arrête-toi : ne devine pas son contenu. Si le code contredit ce message sur un fait, signale-le dans le plan. Mes décisions de la partie 3 restent valables.

1. LE PROJET
DFMM Community (Delta Force Mobile Madagascar) est le site d'une communauté de joueurs. Il s'utilise surtout sur téléphone Android, parfois modeste, avec une connexion limitée. Il existe aussi en application Android avec le même contenu. Le site est en français et tutoie les joueurs.

2. LES PROBLÈMES ACTUELS
- Les clans sont une simple ligne dans « Mon compte ». Il faut 4 touches pour lire une fiche.
- Une seule page mélange mon clan, tous les clans, les candidatures, les défis et l'aide, avec beaucoup de boutons semblables.
- L'annuaire est une petite fenêtre : les filtres prennent la moitié de l'écran et les logos font 22 pixels.
- La fiche est aussi une fenêtre : une liste de textes sans mise en valeur, avec « Postuler » tout en bas.
- Sur 5 clans, un seul a un logo, un tag et une date de fondation. Les clans ont aujourd'hui 1 ou 2 affiliés sur le site.

3. MES DÉCISIONS (ne les change pas)
- Priorité au joueur qui cherche un clan.
- Une vraie page « Clans » avec l'annuaire, et une grande carte « Mon clan » bien distincte dans « Mon compte ». Pas de nouvel onglet dans le menu principal, déjà plein : propose les endroits du site qui mèneront à la page Clans (menu actuel : Accueil, Activités, Agenda, Discussions, Classements, Équipe, Règlement, Mon compte).
- Dans l'annuaire, chaque clan est une grande carte avec son logo et l'essentiel. On touche la carte pour ouvrir la fiche complète, sur une vraie page.
- Un visiteur non connecté voit seulement les cartes (logo, nom, recrutement). S'il touche une carte, on l'invite à se connecter ou à s'inscrire. La fiche complète est réservée aux inscrits connectés.
- Le chef personnalise le logo et une couleur choisie dans une liste. Pas de bannière en image.
- Un clan sans logo reçoit un emblème automatique fait de ses initiales. Les clans incomplets passent après les fiches complètes.
- La fiche montre le chef, les vice-chefs et le nombre d'affiliés, jamais la liste des affiliés.
- Ambiance militaire et tactique, comme le jeu Delta Force, sans copier ses logos ni ses images.

4. LES INFORMATIONS DISPONIBLES
Toujours : nom, nombre d'affiliés, recrutement ouvert ou fermé.
Selon le clan (parfois vide) : tag (24 caractères au plus, avec symboles possibles), logo carré de 256 pixels, date de fondation, ancienneté sur DFMM, chef, 2 vice-chefs au plus, devise (120 caractères), province (60), description (1 000), conditions de recrutement (1 000), règlement interne (5 000), 5 liens au plus, modes de jeu Guerre, Extraction et Détonation (priorité 1, 2, 3 ou non pratiqué), ouvert ou non aux défis.
Résultats : matchs officiels, taux de victoire et tournois gagnés, cachés s'il n'y a aucun match officiel. Matchs amicaux, si le clan les rend publics.
N'invente aucune autre donnée. Si une idée en demande une nouvelle, place-la dans une partie « Plus tard ».

5. LES ACTIONS À PLACER
- Joueur sans clan : chercher et filtrer (nom ou tag, province, mode, recrutement ouvert), postuler avec la case facultative de partage de son parcours, suivre ses candidatures et invitations, dire qu'il cherche un clan, demander la création d'un clan.
- Affilié : discussions du clan, « Disponible pour jouer maintenant », effectif et rôles, performances, son parcours, quitter le clan.
- Chef et vice-chefs : modifier la fiche, candidatures et invitations, défis, publier dans « Général ». Le chef seul gère les rôles et les exclusions.
- Joueur d'un clan adverse : un chef ou un vice-chef peut défier le clan.
Toutes ces actions existent déjà. Range-les clairement, sans en supprimer ni changer les règles.

6. LE STYLE DU SITE
- Fond sombre seulement : fond #0B0C10, panneaux #16181E et #1E2129, lignes #2A2D36, texte blanc, texte secondaire gris clair.
- Rouge DFMM #E53935, vert #35D66F pour les boutons principaux. Pas de rose ni d'ambre. Couleurs avec parcimonie.
- Police DM Sans uniquement. Présentation compacte, dégradés et transitions discrets.
- La couleur du clan reste un accent : elle ne doit pas gêner la lecture ni remplacer le rouge et le vert du site.

7. LES LIMITES TECHNIQUES
- Site en HTML, CSS et JavaScript simples, sans React ni Tailwind ni autre bibliothèque. Aucune image, police ou icône chargée depuis un autre site.
- Décors faits en CSS ou en petits SVG. Pas d'image lourde, de vidéo ni d'effet de flou sur l'en-tête.
- Écrans à prévoir : 320, 380 et 1280 pixels de large. Boutons d'au moins 44 pixels de haut, textes bien contrastés, animations coupées si le téléphone le demande.
- Le design doit rester beau avec 5 clans comme avec 50, une fiche presque vide, un nom très long et un logo de n'importe quelle couleur.

8. LES INTERDITS
- Aucun classement des clans, aucun « meilleur clan », aucun « meilleur joueur ».
- Aucune information privée hors du clan : discussions, motifs de départ ou d'exclusion, bannissements, performances individuelles.

9. LE CONTENU DU PLAN
Commence par « Ce que j'ai lu et compris » : les fichiers lus, le fonctionnement actuel en 10 lignes, ce que tu gardes et ce que tu changes. Ensuite :
A. L'idée générale en 5 lignes.
B. Le parcours : qui touche quoi, et où il arrive, pour un visiteur, un joueur sans clan, un affilié et un chef.
C. Chaque écran décrit de haut en bas, sur téléphone puis sur ordinateur : page Clans, carte d'un clan, fiche complète, carte « Mon clan » dans Mon compte, espace « Mon clan ». Pour chacun : fonction actuelle concernée dans js/app.js, ordre des blocs, tailles, espacements, couleurs, textes exacts des titres et des boutons.
D. Les états : chargement, annuaire vide, aucun résultat, sans logo, fiche incomplète, recrutement fermé, candidature déjà envoyée, visiteur, sans clan, hors connexion.
E. L'emblème automatique et la liste de 8 à 10 couleurs de clan, avec leurs codes, toutes lisibles sur fond sombre.
F. L'ordre des cartes dans l'annuaire, avec une règle neutre et équitable.
G. Une image de maquette sur téléphone pour la page Clans, la fiche complète et la carte « Mon clan ».
H. Le découpage en 3 ou 4 étapes de codage, la plus utile d'abord.
I. Une partie « Plus tard » pour les idées hors sujet.

10. OÙ ÉCRIRE LE PLAN
- Crée le fichier docs/REFONTE-CLAN.md dans le dépôt zoomdaddykatana-sudo/dfmm-site. Il contient tout le plan : Claude Code ne lira pas notre conversation.
- Range les images de maquette dans le dossier docs/refonte-clan/, en WebP ou PNG de moins de 500 Ko chacune, et affiche-les dans le fichier.
- Travaille sur une nouvelle branche nommée refonte-clan, puis ouvre une PR vers main intitulée « Refonte clan : plan et design ». Ne la fusionne pas : Claude Code la relira.
- Ne modifie aucun autre fichier : ni index.html, ni js, ni supabase, ni sw.js.
- Le dépôt est public : aucun nom réel, pseudo du jeu, UID, adresse e-mail ni mot de passe. Dans les maquettes, utilise des noms inventés comme « Clan Alpha » et « Joueur 1 ».
- Si tu ne peux pas écrire sur GitHub, ne dis pas que c'est fait : donne-moi le fichier REFONTE-CLAN.md et les images à télécharger.

11. POUR FINIR
Si une décision me revient, pose-moi au plus 5 questions, toutes ensemble, après ta lecture du code et avant d'écrire le plan, avec ton conseil pour chacune. Sinon, écris directement le plan.
Dans la conversation, réponds seulement par un résumé de 5 lignes et le lien de la PR.
````
