# Refonte de la salle de briefing

Demande de Katana du 22/12/2026 : améliorer la salle de briefing et tout ce qu'elle contient. **ChatGPT fait le plan et le design, Claude Code code** (même méthode que la [refonte des clans](refonte-clan.md)). ChatGPT écrit son plan dans **`docs/REFONTE-BRIEFING.md`** (maquettes dans `docs/refonte-briefing/`), par une PR que Claude Code relit.

- Captures de l'état actuel, avec de faux membres : `docs/refonte-briefing/avant/`.
- Défauts de la partie 3 : constatés le 22/12/2026 dans le code et sur ces captures, pas signalés par Katana.
- **Précisions de Katana (22/12/2026)** : ChatGPT planifie seulement, Claude Code est le seul codeur ; la refonte couvre **toute** la salle, traçage des phases et icônes compris ; **Claude Code divise le travail en sessions** pour économiser son utilisation, et chaque session ne s'arrête qu'à la fin de sa mission (code, essais, PR fusionnée, vérification en ligne, notes).
- Après la relecture du plan : Claude Code y ajoute le découpage en sessions, avec le message à copier pour lancer chacune.
- Codage : jamais en même temps qu'un [audit](../AUDIT-PLAN.md). Prochaine migration libre au 22/12/2026 : 0102.

## Texte pour ChatGPT

````text
Tu es designer d'interface et architecte logiciel. Prépare le plan d'amélioration de la « Salle de briefing » de mon site et de tout ce qu'elle contient. Tu es seulement le planificateur : Claude Code est le seul codeur, et c'est lui qui divisera le travail en sessions. Ton plan doit être précis et directement codable. N'écris aucun code du site. L'amélioration couvre l'intégralité de la salle : séances, invités, carte, dessin, voix, couches, véhicules, visiteurs, « Cartes et phases », « Tracer les phases » et « Modifier les icônes ». Tu écris le plan dans un fichier du dépôt GitHub (partie 9), pas dans la conversation. Réponds en français simple, je suis débutant.

0. LIS D'ABORD, PROPOSE ENSUITE
Adresses :
- Dépôt GitHub (public, branche main) : https://github.com/zoomdaddykatana-sudo/dfmm-site
- Site en ligne : https://zoomdaddykatana-sudo.github.io/dfmm-site/
- Salle de briefing : https://zoomdaddykatana-sudo.github.io/dfmm-site/#briefing (connexion obligatoire : comprends-la par le code et les captures)
- Captures des écrans actuels : https://github.com/zoomdaddykatana-sudo/dfmm-site/tree/main/docs/refonte-briefing/avant
- Source des icônes et véhicules : https://www.playdeltaforce.com/events/mapswiki/en/index.html
- Source des fonds, zones et phases : https://tacforcehub.com/

Lis dans cet ordre :
a) Les règles et mes décisions :
   https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/AGENTS.md
   https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/CLAUDE.md
b) Les 10 captures, de 01 à 10.
c) Le code de l'écran, fichier très long, à chercher par nom au lieu de tout lire :
   https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/js/app.js
   - Séances et invités : rendreBriefing, brModalInvites, ACTIONS['br-creer'], ACTIONS['br-guest']
   - Salle : brEntrer, brMajOutils, brRecharger, brIntegrer, brPeindre, brEnvoyer, brHistorique, brVueBougee, brExporter
   - Couches, icônes, véhicules : brcMenuPeindre, briCharger, briVehicules, brcInspecter
   - Voix : brChargerLK, BR_MODES, ACTIONS['br-voix'], brMicro, brMajVoix, brMajPastille
   - Tracer les phases : rendreTraceur et les fonctions qui commencent par « tq »
   - Modifier les icônes : icCharger, icBarre et les fonctions qui commencent par « ic »
d) Les styles, qui commencent par « .br- » (couleurs dans « :root », la dernière définition l'emporte) :
   https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/index.html
e) La base : fichiers 0045, 0046, 0048, 0049 et 0101 dans
   https://github.com/zoomdaddykatana-sudo/dfmm-site/tree/main/supabase/migrations
   Une fonction peut être redéfinie plus tard : garde sa version la plus récente.
f) La voix et les visiteurs :
   https://github.com/zoomdaddykatana-sudo/dfmm-site/tree/main/supabase/functions/briefing-voix
   https://github.com/zoomdaddykatana-sudo/dfmm-site/tree/main/supabase/functions/briefing-visiteur
   https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/outils/salle-briefing-livekit.md
g) Les cartes :
   https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/docs/CARTES-OFFICIELLES-PLAN.md
   https://github.com/zoomdaddykatana-sudo/dfmm-site/tree/main/cartes
h) L'historique, en cherchant « briefing » (surtout « Consommation de la salle de briefing ») :
   https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/docs/HISTORIQUE.md
i) Les essais d'écran, qui montrent le comportement attendu :
   https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/tests/e2e/briefing.e2e.js
Si tu ne peux pas ouvrir un de ces fichiers, dis-le-moi et arrête-toi : ne devine pas son contenu. Si le code contredit ce message sur un fait, signale-le dans le plan.

1. LE PROJET
DFMM Community (Delta Force Mobile Madagascar) est le site d'une communauté de joueurs. Il s'utilise surtout sur téléphone Android, parfois modeste, avec une connexion limitée et payée au volume. Il existe aussi en application Android avec le même contenu. La salle sert à préparer un match : je réunis les commandants autour d'une carte, on se parle et on dessine la stratégie en direct.

2. CE QUI EXISTE DÉJÀ
- Séances : j'ouvre, ferme, rouvre ou supprime une séance, et j'invite les membres.
- Quatre rôles : hôte (moi), « parle » (voix et dessin), « écoute » (spectateur), visiteur extérieur sans compte membre (écoute seule, écran d'attente en anglais).
- Carte partagée : 15 cartes Warfare, phases avec zones, phase « Occupation » sur 14 cartes, icônes du jeu, véhicules à déployer, couches à masquer sur son propre écran.
- Dessin en direct : stylo, itinéraire, cercle, rectangle, icône, texte, gomme, 8 couleurs, épaisseur, annuler et rétablir.
- Hôte : choisir carte et phase, faire suivre sa vue, autoriser le dessin des invités, tout effacer, enregistrer l'image.
- Voix : micro, trois qualités, compteur de consommation, pastille quand on change de page.
- Préparation, moi seul : « Cartes et phases », « Tracer les phases », « Modifier les icônes ».

3. LES DÉFAUTS CONSTATÉS (vérifie chacun dans le code et cherche les autres)
- Sur téléphone, la carte arrive trop bas : titre, « Plein écran », voix, participants, textes d'aide et outils passent avant elle (captures 04 et 06).
- Pour l'hôte, réglages de séance, outils de dessin et actions rares comme « Tout effacer » sont empilés, avec le même poids (03 et 04).
- Sur ordinateur, la salle reste dans une colonne étroite : la carte est petite et les côtés sont vides (03).
- Sur la carte, « Couches », « Véhicules à déployer » et les crédits prennent beaucoup de place ; ouvert, le panneau des couches cache la carte (05).
- Les messages courts s'affichent au milieu de la carte (06 et 07).
- Les phases s'appellent « TFH · A » : ce nom technique ne dit rien aux joueurs.
- Changer de carte efface tous les dessins, sans avertissement. Les dessins ne sont liés à aucune phase : ceux de la phase A restent affichés en phase B.
- Rien ne se prépare à l'avance : pas de plan enregistré avant la séance, puis tout est effacé à la fermeture. Il reste seulement une image.
- Un dessin dont l'envoi échoue est perdu : il faut le refaire.
- Un spectateur n'a aucun moyen de se manifester, par exemple pour demander la parole.
- Une séance n'a ni date ni heure prévue, et les invitations se font une par une (01 et 02).
- « Cartes et phases » est une très longue liste sur téléphone (08). Le traceur et les icônes demandent de faire défiler la page entre la carte et ses réglages (09 et 10).

4. L'OBJECTIF, DANS CET ORDRE
1) La carte d'abord : visible dès l'entrée et aussi grande que possible.
2) Mener un briefing d'une main sur téléphone : changer de phase, dessiner et parler en une ou deux touches.
3) Préparer une stratégie avant la séance et la retrouver après.
4) Fiabilité avec un mauvais réseau et faible consommation de données.
5) Tracer les phases et placer les icônes plus vite, sur téléphone comme sur ordinateur.
Cet ordre fixe les priorités, pas le périmètre : le traçage et les icônes doivent être aussi détaillés que la salle.

5. MES DÉCISIONS (ne les change pas)
- Je suis le seul hôte et le seul à préparer les cartes, les phases et les icônes. Entrée sur invitation seulement.
- Cartes Warfare et version Mobile seulement : ni Operations, ni PC.
- Les zones, phases, fonds et icônes en place sont validés : ne les refais pas, ne change pas de source. Les crédits et liens visibles vers Delta Force et TacForce Hub sont obligatoires ; tu peux les rendre plus discrets, pas les retirer.
- Voix par LiveKit, jamais enregistrée. Économique (12 kb/s) reste la qualité par défaut.
- Tout ce qui marche aujourd'hui doit rester possible, même rangé autrement.

6. LE STYLE
- Fond sombre seulement : fond #0B0C10, panneaux #16181E et #1E2129, lignes #2A2D36, texte blanc, texte secondaire gris clair.
- Rouge DFMM #E53935, vert #35D66F pour les boutons principaux. Pas de rose ni d'ambre dans l'interface. Les 8 couleurs de dessin peuvent rester.
- Police DM Sans. Présentation compacte et tactique, transitions discrètes.

7. LES LIMITES TECHNIQUES
- HTML, CSS et JavaScript simples : ni React, ni Tailwind, ni nouvelle bibliothèque. Carte dessinée dans un canvas. Aucune ressource chargée depuis un nouvel autre site.
- Base Supabase gratuite (1 Go de fichiers) et LiveKit gratuit : aucune idée payante. Vérifie les limites actuelles sur les pages officielles et donne l'adresse consultée.
- Écrans : 320, 380 et 1280 pixels de large, portrait et paysage. Boutons d'au moins 44 pixels, bons contrastes, animations coupées si le téléphone le demande.
- Pas d'effet de flou sur l'en-tête. Le site doit marcher dans le navigateur et dans l'application.
- Tout droit (dessiner, parler, voir) est vérifié par la base, jamais seulement par l'écran.
- Toute nouvelle donnée gardée sur un membre exige une phrase au chapitre 13 du règlement, que je valide mot pour mot. Signale-les toutes.
- Pour chaque idée, indique : changement d'écran seul, changement de base, ou nouvelle version de l'application.

8. LE CONTENU DU PLAN
Commence par « Ce que j'ai lu et compris » : fichiers lus, fonctionnement actuel en 10 lignes, défauts confirmés, défauts écartés et nouveaux défauts, avec le nom de la fonction concernée. Ensuite :
A. L'idée générale en 5 lignes.
B. Le parcours de l'hôte, d'un invité qui parle, d'un spectateur et d'un visiteur : avant, pendant et après la séance.
C. Chaque écran, de haut en bas, sur téléphone portrait, paysage puis ordinateur : liste des séances, invités, salle, panneaux (outils, couches, véhicules, voix, participants), Cartes et phases, Tracer les phases, Modifier les icônes. Pour chacun : fonction actuelle concernée, ordre des blocs, tailles, couleurs, textes exacts des boutons.
D. Un tableau : chaque commande actuelle, sa nouvelle place, qui la voit.
E. Les états : chargement, sans carte, connexion perdue, envoi raté, micro refusé, voix indisponible, droit de dessiner retiré, séance fermée, aucune séance, hors connexion.
F. Les plans préparés à l'avance et les dessins par phase : fonctionnement, données à garder, durée, droits, effet sur la place utilisée.
G. Un tableau de toutes les améliorations : problème réglé, utilité de 1 à 3, effort petit, moyen ou grand, risque. Écarte celles qui ne valent pas l'effort et dis pourquoi.
H. Les maquettes : salle de l'hôte et d'un spectateur sur téléphone portrait, plein écran paysage, salle sur ordinateur.
I. La liste des travaux, le plus utile d'abord, sans les diviser en sessions : Claude Code s'en charge. Pour chaque travail : contenu, fonctions et tables touchées, travaux à finir avant lui, essais à réussir, ce que je dois vérifier sur mon téléphone.
J. Une partie « Plus tard » pour les idées hors sujet.

9. OÙ ÉCRIRE LE PLAN
- Crée le fichier docs/REFONTE-BRIEFING.md dans le dépôt zoomdaddykatana-sudo/dfmm-site. Il contient tout : Claude Code ne lira pas notre conversation.
- Range les maquettes dans docs/refonte-briefing/, en WebP ou PNG de moins de 500 Ko chacune, et affiche-les dans le fichier. Ne touche pas au sous-dossier « avant ».
- Travaille sur une nouvelle branche nommée refonte-briefing, puis ouvre une PR vers main intitulée « Refonte briefing : plan et design ». Ne la fusionne pas : Claude Code la relira. Cette consigne passe avant l'accord de fusion écrit dans AGENTS.md.
- Ne modifie aucun autre fichier.
- Le dépôt est public : aucun nom réel, pseudo du jeu, UID, adresse e-mail ni mot de passe. Dans les maquettes, écris « Joueur 1 » et « Briefing Alpha ».
- Si tu ne peux pas écrire sur GitHub, ne dis pas que c'est fait : donne-moi le fichier et les images à télécharger.

10. POUR FINIR
Après ta lecture et avant d'écrire le plan, pose-moi au plus 5 questions, toutes ensemble, avec ton conseil pour chacune, seulement si la décision me revient. Sinon, écris directement le plan.
À la fin, réponds seulement par un résumé de 5 lignes et le lien de la PR.
````
