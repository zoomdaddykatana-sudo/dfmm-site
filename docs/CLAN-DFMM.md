# Clan DFMM — Carnet de conception
Delta Force Mobile Madagascar · DFMM Community · Katana

## Reprendre le projet Clan DFMM

**Revue de cohérence du 21/12/2026.** Le carnet a été relu en entier et comparé au site. Les décisions sont reportées dans les sections concernées et résumées dans la [revue de cohérence](#revue-coherence) ; R1 à R7 tranchées. **Prochaine reprise — plan de codage du lancement, puis textes du chapitre 13 à valider par Katana.** Les votes D7–D8 et la succession détaillée D13 sont reportés à la version 2.

**[Section H](#section-h) clôturée.** **[Section I](#section-i) renseignée.** Question 100 reportée. **[Section J](#section-j) renseignée.** **[Section K](#section-k) clôturée.** **[Section L](#section-l) clôturée.** Revoir la question 130 lors de la conception du championnat et la question 132 avec les chefs de clan. **[Section M](#section-m) renseignée.** Questions 135 à 142 reportées.

**[Section N](#section-n) renseignée.** Les sanctions ne sont pas prioritaires. 

**[Section O](#section-o) clôturée.** C7 corrigée. Les 15 sections A à O ont été abordées. Prochaine reprise proposée — [D13](#section-d) sur la succession, puis D7 et D8 sur les votes. Présenter les questions ensemble avec une phrase d’explication par question. Soumettre les éventuelles questions de raffinement avant toute mise à jour GitHub et attendre le feu vert de Katana pour enregistrer les réponses.

**[Section G](#section-g) clôturée.** G19 écartée et G20 validée. Reprendre la succession en D13 et les conditions de médiation en G9. G13 attend la consultation des chefs.

**[Section E](#section-e) clôturée.** E1 à E14 validées. Recueillir ultérieurement les suggestions des clans.

**À reprendre également — [section D](#section-d), D13.** Préciser les modes de succession et les candidats possibles, puis revoir les votes D7–D8. A et B clôturées. C8 attend les règlements des clans.

**Autorisation permanente de Katana.** À chaque session Clan DFMM, mettre à jour directement `docs/CLAN-DFMM.md` sur `main` sans redemander son accord. Consigner les réponses, les corrections, les sujets reportés et le prochain point de reprise. Cette autorisation concerne uniquement le carnet.

**Ordre de révision initial** — C puis D avant de commencer E.

| Section | Questions initiales | Points de reprise |
|---|---|---|
| [A · Place des clans](#section-a) | 1 à 10 | A1 à A19 · Terminé |
| [B · Reconnaissance](#section-b) | 11 à 20 | B1 à B9 · Terminé |
| [C · Identité](#section-c) | 21 à 27 | C1 à C7 et C9 décidés · C8 reporté |
| [D · Hiérarchie](#section-d) | 28 à 40 | D1 à D13 · Rôles et gouvernance en cours. Entraînements reportés (36). |
| [E · Recrutement](#section-e) | 41 à 54 | E1 à E14 · Terminé |
| [F · Effectifs et essais](#section-f) | 55 à 62 | Section clôturée. Fonctionnalité F8 reportée. |
| [G · Départs, exclusions et transferts](#section-g) | 63 à 75 | G1 à G18 · G19 écartée · G20 validée · Suivi en D13, G9 et G13. |
| [H · Vie quotidienne](#section-h) | 76 à 87 | H1 à H26 · Clôturée. Assiduité et espace permanent reportés. |
| [I · Confrontations entre clans](#section-i) | 88 à 102 | Retards, absences et forfaits à reprendre (100). |

**Message à copier dans une nouvelle session**

```text
Reprends le projet Clan DFMM. Utilise GitHub et lis ce carnet sur main avant de répondre.
https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/docs/CLAN-DFMM.md
Suis le point de reprise en tête du carnet. Regroupe les questions utiles de la section dans un seul message. N’ajoute aucune question si les réponses sont claires. Aucun code.
```

Si Katana indique une section précise, elle est prioritaire. Utiliser ce carnet GitHub comme référence. À la fin d’une session, noter ici le prochain point ouvert et actualiser les réponses dans la section concernée. Conserver les numéros d’origine. Si le fichier est inaccessible, signaler le problème et demander le carnet plutôt que de reconstruire le contexte depuis la charte.

Une section par session. Ouvrir la section demandée, afficher toutes ses questions numérotées et les réponses acquises, puis approfondir seulement les points ouverts. Accepter les réponses en plusieurs messages. Actualiser ce carnet avec les décisions, corrections et questions restantes. Attendre le choix de Katana avant de changer de section. Ne pas coder sans demande explicite.

**Avancement** — A et B clôturées. C et D abordées, à approfondir. E et F clôturées. Voir le suivi en tête du carnet pour les sections G à O. Les questions sont reformulées avec leur numérotation initiale. Les pistes et exemples ne valent pas décision.

## Sommaire
- [A · Place des clans dans DFMM](#section-a) · 1–10
- [B · Création et reconnaissance officielle](#section-b) · 11–20
- [C · Identité et présentation](#section-c) · 21–27
- [D · Hiérarchie et gouvernance](#section-d) · 28–40
- [E · Recrutement et invitations](#section-e) · 41–54
- [F · Effectifs et périodes d'essai](#section-f) · 55–62
- [G · Départs, exclusions et transferts](#section-g) · 63–75
- [H · Vie quotidienne](#section-h) · 76–87
- [I · Confrontations entre clans](#section-i) · 88–102
- [J · Compositions et résultats](#section-j) · 103–115
- [K · Relations avec la LEAGUE UV](#section-k) · 116–123
- [L · Tournois et événements officiels](#section-l) · 124–133
- [M · Statistiques, prestige et récompenses](#section-m) · 134–142
- [N · Discipline et administration](#section-n) · 143–154
- [O · Expérience utilisateur](#section-o) · 155–164

## Repères
DFMM réunit les joueurs de Delta Force Mobile à Madagascar. Le système du jeu regroupe des joueurs autour de tâches quotidiennes et de récompenses. DFMM veut faciliter les rendez-vous, le recrutement et les affrontements communautaires. Une équipe ponctuelle de tournoi, un clan durable et la sélection nationale sont trois structures distinctes.

Lors de la première lecture du [dépôt](https://github.com/zoomdaddykatana-sudo/dfmm-site), le [guide](https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/rejoindre-dfmm.html) décrivait une validation manuelle avec capture du profil, UID, Messenger et vérification de l'e-mail selon le dossier. Le matricule est attribué après approbation. Deux comptes Delta Force maximum par matricule, un seul actif à la fois, sept jours entre changements. La LEAGUE UV est individuelle et saisonnière en Victory Unite.

La [migration 0053](https://github.com/zoomdaddykatana-sudo/dfmm-site/blob/main/supabase/migrations/0053_clans.sql) prévoit un chef unique et une seule adhésion ou demande en cours, des notifications et un motif obligatoire de départ ou de bannissement. L'ancien champ de clan à l'inscription ne vaut pas adhésion. Le [suivi du projet](../CLAUDE.md) indique que la migration 0053 a été exécutée. Le 21/12/2026, la production comptait 4 clans créés par Katana, chacun avec son chef, 1 affilié et 1 demande en attente. Le projet garde un seul chef par clan (question 30). Plusieurs candidatures simultanées sont permises (E2), contrairement à la migration 0053.

### Vocabulaire (21/12/2026)

- **Inscrit** — personne qui a un matricule DFMM validé. Toute autre personne est un **visiteur**.
- **Affilié** — inscrit qui appartient à un clan. Remplace « membre du clan ».
- **Direction** ou **dirigeants** — chef, vice-chefs (deux au maximum) et fondateurs encore affiliés.
- **Gestion** — seuls le chef et les vice-chefs en fonction paramètrent et gèrent le clan. Le titre de fondateur ne donne aucun pouvoir.

<a id="section-a"></a>

## A — Place des clans dans DFMM

**1.** Les clans existaient-ils indépendamment du site et de la communauté structurée ? **Oui**, certains depuis des années, d'autres sont récents.

**2.** Combien de clans actifs connais-tu à Madagascar ? **Environ cinq à sept.**

**3.** Combien de membres ont-ils généralement ? **Sept à huit** pour les petits, **plus de quinze** pour les grands. La plupart jouent surtout en Opérations. Certains ne jouent jamais en Guerre en tant que clan.

**4.** Ont-ils une organisation, un règlement, un logo et un groupe Messenger ? Certains ont leur propre organisation et règlement. Tous ont leur groupe Messenger. Certains clans ont déjà un logo et une identité visuelle, d’autres non.

**5.** Comment reconnaît-on un membre ? Le préfixe du pseudo est aujourd'hui le seul indice cité. Des membres n'en portent pas.

**6.** Les joueurs utilisent-ils habituellement un tag dans le jeu ? Oui, sans généralisation ni obligation DFMM.

**7.** Y a-t-il des rivalités historiques ? Oui, assez mineures pour les écarter.

**8.** Y a-t-il déjà des confrontations organisées hors du site ? Aucune confrontation interclans organisée à Madagascar selon Katana.

**9.** Quels problèmes de gestion observes-tu ? Difficulté à mobiliser les joueurs. Katana ne fait partie d'aucun clan et ignore les causes. Ne pas lui redemander pourquoi.

**10.** Quelle place donner aux clans face à la LEAGUE UV ? Katana souhaite que les clans compétitifs contribuent à l'équipe nationale lors des compétitions et événements.

### Raffinement terminé — Représentation nationale

**A1.** Madagascar sélectionne des joueurs individuellement. Seuls les membres de l’équipe nationale peuvent être retenus pour un match international. Les commandants adaptent la composition aux besoins tactiques, à l’enjeu et aux forces adverses. La représentativité compte dans la mesure où elle préserve les chances de victoire et la réputation de DFMM.

**A2.** Les joueurs indépendants ont les mêmes chances d’intégrer l’équipe nationale que les membres de clans.

**A3.** Aucun plafond par clan. En mode Guerre, Unité des Victorieux (20 contre 20), douze joueurs d’un même clan peuvent par exemple être retenus si leur niveau et la situation le justifient.

**A4.** Même à niveau égal, ni le prestige ni la sous-représentation d’un clan ne donnent de priorité à ses membres.

**A5.** La représentativité inclut les indépendants.

**A6.** Les chefs peuvent recommander des joueurs, notamment pour remplacer un absent. Les chefs impliqués dans les compétitions, les événements, la stratégie et la coordination pourraient devenir commandants. Les commandants peuvent déjà proposer une composition et des remplaçants pour chaque match.

**A7.** DFMM peut repérer et solliciter directement un joueur sans passer par son chef.

**A8.** La LEAGUE UV fournit actuellement les preuves statistiques permettant de repérer les joueurs qui se distinguent parmi les joueurs malagasy.

**A9.** Une sélection nationale n’oblige pas à conserver son appartenance ni ses responsabilités dans son clan.

**A10.** Le classement général fondé sur le score en jeu sert de premier repère. Les statistiques spécialisées et le jugement des commandants permettent aussi de reconnaître un ingénieur qui détruit des véhicules ou un médecin indispensable malgré un score général modeste.

**A11.** La contribution collective peut primer sur la performance individuelle. Les commandants apprécient aussi l’esprit d’équipe et l’effet du joueur sur l’ambiance.

**A12.** Encourager la rotation lors des rencontres à faible enjeu pour donner de l’expérience internationale aux autres membres de la sélection.

**A13.** La cohésion éprouvée d’une squad ou d’un clan est un avantage tactique à apprécier selon l’adversaire et l’enjeu.

### Vie communautaire

**A14.** Encourager l’adhésion pour renforcer le sentiment d’appartenance, la responsabilité et l’engagement. Rester indépendant est un choix tout aussi respectable.

**A15.** Les clans de loisirs et de compétition bénéficient de la même reconnaissance. DFMM prévoit aussi des événements purement ludiques.

**A16.** Les clans organisent librement leur fonctionnement interne dans le respect des règles communautaires. Le RMT (Real Money Trading) est strictement interdit dans toute la communauté.

**A17.** Encourager les rivalités positives, les entraînements communs, les échanges d’expérience et les rencontres amicales pour mieux représenter Madagascar ensemble.

**A18.** À deux ans, les priorités sont une communauté plus active et davantage de compétitions internes et externes.

**A19.** Certains clans possèdent déjà un logo et une identité visuelle, d’autres non. Réponse intégrée à la question 4.

### Sujets reportés

- **G — Transferts.** Consulter les chefs sur les changements de clan abusifs susceptibles de nuire à la réputation des clans. Voir G3 pour le délai de 24 h et G13 pour la consultation.
- **M — Statistiques.** Étudier la reconnaissance des contributions spécialisées.
- **N — Discipline.** L’interdiction du RMT reste en place. Les sanctions associées sont à préciser ultérieurement.
- **Gouvernance et équipe nationale.** Formaliser les critères d’admission, la place du jugement des commandants et les conditions d’accès des chefs au rang de commandant.

<a id="section-b"></a>

## B — Création et reconnaissance officielle

**11.** Katana conserve-t-il la création et la nomination des chefs ? Oui pour le moment. Voir D39 pour les transmissions ultérieures.

**12.** Un membre actif peut-il demander une création sur le site ? Oui, si ce membre est le futur chef. Il fournit les informations du clan et les matricules ou pseudos des membres constitutifs et désigne les fondateurs. Identifiant à choisir. Piste proposée, rechercher par l'un ou l'autre puis sélectionner le bon profil.

**13.** Quel minimum de membres constitutifs ? Huit joueurs disposant chacun d’un matricule DFMM validé, futur chef compris, sans obligation de jouer régulièrement. Voir B8 pour la dérogation.

**14.** Chacun doit-il confirmer ? Oui. Dès huit confirmations, le dossier est transmis à Katana pour examen. Chaque joueur reçoit une notification personnelle avec un bouton de confirmation pour empêcher les ajouts sans consentement. Piste à valider, afficher les réponses et l'avancement au demandeur avant examen par Katana.

**15.** Quelle ancienneté exiger du chef ? Aucune pour le moment.

**16.** Le clan doit-il exister dans le système intégré au jeu ? Non.

**17.** Peut-il exister exclusivement sur le site ? Katana attend un vrai regroupement de joueurs. Les critères restent à préciser ultérieurement.

**18.** Distinguer plusieurs statuts de reconnaissance ? Oui. Pistes à arbitrer — constitution, attente de validation, essai, reconnaissance, inactivité, suspension, dissolution et archivage. Katana envisage un tableau administratif de participation communautaire, une possible dissolution pour inactivité et la conservation de l'historique. Règles à définir plus tard.

**19.** Une organisation peut-elle avoir plusieurs clans, par exemple une académie ? Un seul pour le moment.

**20.** L'administration peut-elle refuser un clan et pourquoi ? Oui, au cas par cas. Note de refus motivée obligatoire et communiquée au demandeur.

### Décisions validées — section B clôturée

- **B1.** Le demandeur compte parmi les huit membres constitutifs.
- **B2.** Le demandeur doit être le futur chef du clan.
- **B3.** Si huit des quinze joueurs déclarés confirment, le dossier est transmis à Katana. Les sept autres restent en attente et rejoignent le clan dès qu’ils confirment individuellement leur participation.
- **B4.** En cas de refus, le dossier reste en attente. Le demandeur peut remplacer le joueur sans recommencer la demande ni perdre les confirmations acquises.
- **B5.** Un joueur doit quitter son clan actuel avant de pouvoir confirmer la fondation d’un autre clan.
- **B6.** La demande expire si les huit confirmations ne sont pas réunies dans un délai de **14 jours**.
- **B7.** Un clan reconnu conserve son statut s’il passe sous huit membres. Une participation insuffisante à la vie communautaire, notamment aux événements, peut justifier sa dissolution sur le site DFMM. Le clan reste libre de poursuivre ses activités ailleurs.
- **B8.** Katana peut exceptionnellement reconnaître un clan déjà existant qui compte sept joueurs matriculés.
- **B9.** Chaque membre constitutif doit avoir un matricule DFMM validé. Une inscription en attente ne suffit pas.

**Sujets reportés** — Statuts de reconnaissance, critères de participation communautaire, conditions de dissolution pour inactivité et conservation de l’historique des clans dissous.

<a id="section-c"></a>

## C — Identité et présentation

**21.** Quelles informations doivent figurer sur la fiche du clan ?

| Champ | Réponse de Katana |
|---|---|
| Nom officiel, tag ou abréviation, logo | Tous obligatoires |
| Bannière | Personnalisable sur le site avec photos proposées et textes saisis. Génération envisagée. Logo intégré, styles et aperçu restent des pistes |
| Devise, description, province ou zone d'origine | Facultatives |
| Fondation réelle | Date affichée obligatoire. Saisie libre en année, mois et année ou date complète. À défaut utiliser la validation DFMM. Ne pas inventer les précisions manquantes |
| Règlement interne | Dépôt obligatoire. Contenu et droits d’accès à définir en C8 |
| Groupe Messenger | Aucun lien sur le site |
| Réseaux sociaux | Liens facultatifs, notamment page Facebook |
| Modes | Pour Guerre, Extraction et Détonation, la fiche affiche la priorité choisie par le chef ou la mention « Non pratiqué » |
| Langues et horaires habituels | Supprimés de la fiche. Le malgache est attendu |
| Conditions de recrutement | Décision reportée après consultation des chefs |
| Palmarès | Reporté. Seuls les succès communautaires archivés et prouvés sont envisagés pour l'instant. Résultats externes ou antérieurs à étudier |

**22.** Le tag doit-il être unique ? Oui. Refuser aussi les imitations, par exemple les trois mêmes lettres avec d'autres symboles ou une seule lettre différente. À la création et au changement de nom ou tag, montrer les tags existants, exclure les tags pris des disponibilités et estimer les ressemblances avec les clans existants. Katana juge manuellement les ressemblances. Point de vigilance pour la discussion, [l’historique](HISTORIQUE.md) signale que « ¬ » est un tag valide à conserver tel quel.

**23.** Le joueur doit-il porter le tag dans son pseudo ? Non.

**24.** Les deux comptes doivent-ils le porter ? Non. Un seul clan par matricule. Au moins un compte doit être associé au clan du matricule. Le second peut rester neutre ou rejoindre ce même clan avec l’accord du chef. Impossible de représenter un autre clan.

**25.** Le chef modifie-t-il librement nom, tag et logo ? Oui pour le nom et le logo. Le chef actuel peut aussi modifier le tag (C6).

**26.** Faut-il une validation de Katana ? Pas de validation préalable générale. Notifier Katana de chaque modification. Voir le contrôle des ressemblances en 22.

**27.** Une vraie page de profil accessible sans connexion ? Oui à la fiche dédiée, accès réservé aux inscrits connectés. Les droits d’accès au règlement restent à définir (C8).

### Décisions complémentaires

- **C1.** Pour représenter un clan dans une compétition ou un événement de la communauté DFMM, le compte utilisé doit être associé à ce clan.
- **C2.** Le propriétaire décide de demander l’association du deuxième compte. À l’ajout de ce compte ou lorsque le joueur rejoint un clan, le site lui rappelle l’existence du deuxième compte et lui présente les options disponibles pour ce clan.
- **C3.** Si le compte neutre devient actif, l’autre devient inactif. Le compte actif reste neutre et ne peut donc pas représenter le clan.
- **C4.** Le chef doit donner son accord avant l’association du compte supplémentaire.
- **C5.** Tant que le matricule appartient à un clan, au moins un compte doit y être associé.
- **C6.** Le chef actuel peut modifier le tag. Conserver l’historique des modifications. Le contrôle concerne le site et la communauté DFMM. Les joueurs restent libres de choisir leur tag en jeu. Si le nouveau tag ressemble à celui d’un clan existant, Katana en discute personnellement avec le chef. Pour éviter les conflits, le clan peut être suspendu de toutes les compétitions DFMM. Cette mesure reste facultative.
- **C7.** Seuls les inscrits connectés disposant d’un matricule DFMM peuvent consulter les informations publiques des profils de joueurs et des fiches de clans. Toute personne sans matricule reste visiteur, même si sa demande d’adhésion est en attente (voir 157 et 158).

### Règlements et modes de jeu

- **C8.** Katana va recueillir les règlements internes des clans pour comparer leur structure. Définir ensuite les rubriques obligatoires et les droits de consultation des inscrits connectés, candidats, membres du clan, administrateurs et organisateurs.
- **C9.** Dans les réglages propres à son clan, le chef choisit pour chaque mode un rang de priorité ou la mention « Non pratiqué ». Il peut par exemple classer Guerre en premier, Extraction en deuxième et Détonation en troisième, ou indiquer « Non pratiqué » pour Détonation.

<a id="section-d"></a>

## D — Hiérarchie et gouvernance

**28.** Quels rôles retenir ? Chef, vice-chef, capitaine, membre et recrue en période d’essai (rôle facultatif, voir F5). Le titre de fondateur retrace l’origine du clan. Voir D1 à D3.

**29.** Fondateur et chef peuvent-ils être différents ? Oui. Nombre de fondateurs illimité.

**30.** Plusieurs chefs simultanés ? Non, un seul chef en fonction.

**31.** Combien de vice-chefs ? Deux au maximum.

**32.** Rôles communs ou personnalisables ? Communs à tous. Demandes supplémentaires à Katana en message privé. Nombre de capitaines illimité.

**33.** Qui accepte ou refuse les candidatures ? Le chef et les vice-chefs en fonction (décision du 21/12/2026 : le fondateur n’a aucun pouvoir). Voir D6 pour les réglages.

**34.** Qui invite des joueurs extérieurs ? Choix du clan, de certains dirigeants à tous les membres. Participation des recrues et effet de l’invitation à préciser (D12).

**35.** Qui exclut ou bannit ? **Le chef seul peut bannir un affilié ordinaire** (21/12/2026). Le chef peut bannir directement un capitaine. Voir D10 pour les protections. Voir G12 pour la confidentialité des motifs et G6 pour les sanctions. La délégation du bannissement et les pouvoirs d’exclusion restent à préciser.

**36.** Qui organise les matchs ? En interne, Katana envisage le chef et les vice-chefs. Entraînements reportés. Matchs amicaux et organisation des compétitions à préciser séparément de l’inscription.

**37.** Qui inscrit le clan à une compétition ? Le chef pour les compétitions DFMM organisées sur le site. Les compétitions extérieures sont hors périmètre.

**38.** Qui modifie les informations du clan ? Le chef. Les accès aux paramètres de gouvernance sont précisés en D6.

**39.** Comment transmettre le rôle de chef ? Katana ne connaît pas de pratique établie à ce jour. Il envisage un réglage par clan permettant notamment le vote ou la nomination directe. Aucun mode imposé. Voir D13.

**40.** Si le chef disparaît, devient inactif ou est sanctionné ? Relais par un vice-chef et contact avec Katana pour régulariser la situation. Modalités à valider en D13.

### Décisions et points ouverts

- **D1.** Le futur chef qui dépose la demande désigne les véritables fondateurs. Les huit confirmations de la section B ne confèrent aucun titre automatique. Un clan créé par trois personnes peut ainsi garder ses trois fondateurs.
- **D2.** On parle de rôles. Pas de cumul de rôles actifs. **Fondateur est un titre honorifique, sans aucun pouvoir, cumulable avec un rôle** : un fondateur peut être chef, vice-chef ou simple affilié (21/12/2026).
- **D3.** Le titre reste acquis après avoir quitté la direction. Après le départ du clan, le fondateur figure dans l’historique, sans être compté dans l’effectif ni conserver de droits internes.
- **D4.** Le chef en fonction nomme et rétrograde les vice-chefs et les capitaines.
- **D5.** ~~Seuls les fondateurs encore membres peuvent destituer le chef.~~ Caduc depuis le 21/12/2026 : le fondateur n’a aucun pouvoir. Katana nomme les chefs (question 11). Voir R1.
- **D6.** Le chef peut modifier seul les paramètres de gouvernance et en déléguer l’accès aux vice-chefs en fonction.
- **D7.** Katana envisage de rendre les votes nominatifs et le décompte visibles à tout le clan. Visibilité et moment de publication à confirmer.
- **D8.** Seuils, égalités et participation restent ouverts. Voir les propositions ci-dessous.
- **D9.** Chaque clan définit les missions de ses capitaines. Un joueur actif peut former les nouveaux, conseiller dans sa spécialité (ingénierie, soins…), animer le groupe ou relayer les informations du chef. Aucune de ces missions n’est obligatoire.
- **D10.** Le chef ne peut pas bannir directement un vice-chef (protection des fondateurs retirée, R5). Il adresse une demande à l’administration DFMM, qui prévient la personne concernée. Le rôle de capitaine ne donne aucune protection contre le bannissement direct.
- **D11.** Le demandeur est le premier chef après validation par Katana. Une nomination ultérieure ne crée pas de deuxième poste de chef.
- **D12.** Il s’agit d’une invitation à rejoindre le clan. Reste à décider si l’acceptation du joueur suffit ou si un dirigeant doit aussi donner son accord.
- **D13.** Reprendre la piste de Katana en question 39. Qui peut être choisi, tout membre ou seulement un vice-chef ? Qui vote ou nomme ? Comment départager deux vice-chefs pour l’intérim ? Distinguer remplacement temporaire et succession définitive.

### Propositions à valider par Katana

- **D7–D8.** Selon le clan, décision directe, vote consultatif, majorité simple (plus de la moitié des suffrages exprimés), majorité renforcée (au moins deux tiers) ou unanimité de tous les électeurs. Discussion et vote nominatif pendant 48 h, règles figées à l’ouverture, choix modifiable jusqu’à la clôture. Publication des noms, votes et résultats dans le clan après clôture.
- **D8.** Participation minimale de la moitié des électeurs, arrondie au supérieur. L’abstention compte uniquement pour la participation. En cas de participation insuffisante, prolonger une fois de 24 h puis annuler si le seuil reste hors d’atteinte. À égalité, une proposition soumise à un vote décisionnel est rejetée.
- **D5.** Destitution avec l’accord des deux tiers des fondateurs encore membres, hors chef concerné. Saisir DFMM si aucun fondateur ne peut voter.
- **D10.** Demande motivée avec preuves facultatives. Réponses possibles « Accepter mon départ », « Contester la demande » ou « Présenter ma défense ». Le silence ne vaut pas accord. L’administration statue après examen.
- **D12.** Faire valider une invitation de membre par un dirigeant après acceptation du joueur. Pour une invitation du chef ou d’un vice-chef, l’acceptation du joueur suffirait.
- **D13.** Intérim programmé ou vice-chef prioritaire désigné à l’avance. En cas d’inactivité, rappel à 14 jours, intérim à 21 jours et examen de la succession à 30 jours, sans transfert automatique. Pendant l’intérim, gestion courante uniquement, sans dissolution, changement des règles de succession ni prise définitive du poste. Si aucun vice-chef n’est disponible, solliciter les fondateurs encore membres puis DFMM. En cas de sanction, supervision par DFMM. Pour un départ volontaire, demander l’accord du successeur.

<a id="section-e"></a>

## E — Recrutement et invitations

**41.** Quels modes proposer — adhésion immédiate, candidature, invitation uniquement ou recrutement fermé ?

**E1.** Aucune adhésion immédiate sur DFMM. Un joueur peut uniquement présenter sa candidature ou recevoir une invitation du clan qu’il consulte et confirme. Fermer le recrutement bloque les nouvelles candidatures. Le clan peut toujours inviter des joueurs. Dans les deux cas, le questionnaire et l’évaluation s’appliquent (E10 et E11).

**42.** Un joueur sans clan peut-il envoyer plusieurs candidatures simultanées malgré la limite actuelle ?

**E2.** Oui, un joueur sans clan peut déposer plusieurs candidatures en parallèle.

**43.** Peut-il recevoir plusieurs invitations à la fois ?

**E3.** Oui, plusieurs clans peuvent inviter simultanément le même joueur.

**44.** Peut-il recevoir une invitation avec une candidature en attente ailleurs ?

**E4.** Oui, même si une candidature est en attente ailleurs.

**45.** Peut-on inviter un membre d'un autre clan ?

**E5.** Non, seuls les joueurs sans clan peuvent être invités.

**46.** Son chef actuel doit-il en être informé ?

**E6.** Sans objet au vu de la règle 45.

**47.** L'acceptation d'une invitation ou l'adhésion annule-t-elle les autres invitations et candidatures ?

**E7.** Dès que le joueur rejoint un clan, toutes ses autres candidatures et invitations en attente deviennent inactives. Elles restent visibles et ne permettent plus de rejoindre un autre clan. Les notifications existantes sont conservées et mises à jour avec la mention « Ce joueur appartient déjà à un autre clan ».

**48.** Après quel délai les invitations expirent-elles ?

**E8.** Les invitations expirent après 14 jours.

**49.** Peut-on joindre un message personnalisé à une invitation ?

**E9.** Oui. Message limité à 200 caractères.

**50.** Prévoir une lettre de motivation ou un questionnaire défini par le clan ?

**E10.** Seuls le chef et les vice-chefs en fonction peuvent modifier le questionnaire et les critères. Les candidats et les joueurs invités remplissent le questionnaire du clan. Aucune lettre de motivation.

L’éditeur permet d’ajouter, modifier, supprimer et réorganiser jusqu’à cinq questions, de définir les choix proposés, de rendre chaque réponse obligatoire ou facultative et de prévisualiser le formulaire avant publication. Deux formats sont disponibles, le choix multiple et la réponse courte de 200 caractères maximum.

Les modifications du questionnaire s’appliquent aussi aux candidatures déjà envoyées. Le site conserve les réponses aux questions inchangées, avertit les candidats concernés et leur demande de répondre uniquement aux questions ajoutées ou modifiées. La candidature affiche le statut « Candidature à compléter » lorsqu’une nouvelle réponse obligatoire est attendue.

**51.** Quels critères le chef peut-il imposer — matchs validés et classement LEAGUE UV, ancienneté, disponibilités, mode, province, absence de sanction ?

**E11.** Le clan choisit les critères à activer, fixe leurs seuils et décide pour chacun s’il est obligatoire ou facultatif. Il peut aussi créer ses propres critères. DFMM propose des exemples sans imposer de rubrique ni de valeur — matchs validés, ancienneté, classement LEAGUE UV, disponibilités, mode de jeu, province ou absence de sanction. Un clan peut par exemple demander cinq matchs validés.

**Évaluation et exceptions.** Un critère obligatoire non rempli ne bloque pas le dépôt de la candidature. Les responsables du recrutement voient le résultat de chaque critère, y compris pour les invités. Une invitation ne dispense d’aucun contrôle. Les responsables peuvent accorder des exceptions et doivent consigner un motif écrit pour chaque exception.

**Pour plus tard.** Recueillir les suggestions des clans et étudier la récupération des statistiques du compte du joueur à partir de son UID.

**52.** Créer un annuaire des joueurs qui se déclarent à la recherche d'un clan ?

**E12.** Deux annuaires sont prévus, l’un pour les joueurs qui se déclarent à la recherche d’un clan et l’autre pour les clans qui cherchent des membres.

**53.** Peut-on désactiver les invitations ?

**E13.** Oui, le joueur peut désactiver les invitations.

**54.** Quel délai après un refus avant de renouveler une candidature ou une invitation ?

**E14.** Aucun délai après un refus, pour une candidature comme pour une invitation.

<a id="section-f"></a>

## F — Effectifs et périodes d'essai

**55. F1 — Un clan a-t-il une capacité maximale ?** Non, l’effectif est illimité.

**56. F2 — Qui fixe cette capacité ?** Sans objet, aucun plafond n’est prévu.

**57. F3 — Distinguer les membres compétitifs et occasionnels ?** Aucune catégorie pour le moment. Les statistiques des matchs en jeu et de la participation aux événements communautaires permettront d’apprécier l’activité de chacun.

**58. F4 — Accepter les joueurs intéressés uniquement par Extraction ?** Oui. Un clan peut accueillir tout joueur souhaitant le rejoindre, quel que soit son mode de jeu.

**59. F5 — Comment organiser la période d’essai ?** Chaque clan peut activer ou désactiver le rôle de recrue dans ses réglages. S’il choisit de l’utiliser, il définit les modalités et la durée de l’essai.

**60. F6 — Une recrue peut-elle participer aux compétitions officielles ?** Pour l’équipe nationale, tout joueur, y compris une recrue à l’essai, peut être sélectionné s’il satisfait aux critères de niveau et aux autres conditions qui seront définies. Pour les compétitions officielles entre clans, DFMM autorise une recrue à représenter son clan sous réserve du règlement de la compétition. Le chef de clan décide de la sélectionner ou non.

**61. F7 — La recrue est-elle membre pendant l’essai ?** Oui, elle appartient déjà au clan et compte dans son effectif. L’essai relève de l’organisation interne du clan.

**62. F8 — Le chef peut-il répartir les membres en équipes internes par mode de jeu ?** Fonctionnalité reportée. À réexaminer si les chefs de clan en font la demande.

<a id="section-g"></a>

## G — Départs, exclusions et transferts

**63.** Conserver le motif obligatoire pour quitter un clan ?

**G1.** Choix obligatoire dans une liste prédéfinie, dans cet ordre.

1. Manque de disponibilité
2. Manque d’activité du clan
3. Mauvaise ambiance
4. Problème avec la direction
5. Conflit avec un membre
6. Objectifs différents
7. Souhait de rejoindre un autre clan
8. Création de son propre clan
9. Arrêt du jeu
10. Raison personnelle
11. Je préfère ne pas préciser

« Raison personnelle » remplace « Autre » et permet de saisir un commentaire facultatif. « Je préfère ne pas préciser » reste en dernière position.

**64.** Le départ prend-il effet immédiatement ?

**G2.** Le départ prend effet immédiatement après confirmation. Pour le départ du chef unique, reprendre D13. Deux pistes restent ouvertes. Un vice-chef assure l’intérim ou les vice-chefs gèrent ensemble la transition sans chef temporaire. Ils pourraient ensuite nommer le successeur ou organiser un vote.

**65.** Quel délai avant de rejoindre un autre clan — aucun, 24 h, 72 h, sept jours ou autre ?

**G3.** Après un départ volontaire, attendre 24 h avant de candidater ailleurs. Afficher le temps restant et permettre la consultation des clans. Aucun délai pour une première adhésion, une exclusion simple, une dissolution ou un bannissement limité à l’ancien clan. En cas de décision administrative DFMM, appliquer les conditions de cette décision.

**66.** Limiter les changements par mois ou par saison ?

**G4.** Surveillance administrative sans quota mensuel ou saisonnier ni blocage automatique. Aucun seuil d’alerte fixé.

**67.** Peut-on partir pendant une compétition ?

**G5.** Départ autorisé pendant une compétition. En compétition officielle DFMM, le joueur cesse de représenter son ancien clan et ne peut pas en représenter un autre dans la même épreuve. Conserver ses résultats antérieurs et avertir les organisateurs. Le clan peut demander un remplacement selon le règlement. Les compétitions indépendantes fixent leurs conditions.

**68.** Distinguer exclusion simple et bannissement ?

**G6.** Distinguer l’avertissement (le joueur reste membre), l’exclusion simple (retour possible selon G7) et le bannissement (retour interdit jusqu’à expiration ou levée). Voir D10 pour les protections existantes.

**69.** Un joueur exclu peut-il immédiatement repostuler ?

**G7.** Après une exclusion simple, attendre 72 h pour repostuler dans le même clan. Le chef peut réinviter le joueur immédiatement. Afficher le délai restant. Aucun délai pour rejoindre un autre clan.

**70.** Un bannissement peut-il être temporaire ?

**G8.** Le responsable choisit entre 24 h, 3 jours, 7 jours, 14 jours, 30 jours, 90 jours ou un bannissement permanent. À l’expiration, le joueur peut repostuler sans réintégration automatique.

**71.** Peut-on contester un bannissement auprès de Katana ?

**G9.** Le clan règle les contestations internes. Katana reste neutre. Le joueur peut le contacter si les conséquences dépassent le clan, notamment si elles affectent son adhésion ailleurs ou sa participation à la communauté DFMM. Pour une médiation interne demandée par le clan, l’accord de la majorité est une piste à examiner. Aucune procédure de médiation arrêtée. Distinguer ce recours de la procédure préalable de D10.

**72.** Garder un historique des clans avec dates d'entrée et de sortie ?

**G10.** Conserver un historique privé des clans, dates d’entrée et de sortie, durées, grades et distinctions. Séparer les données disciplinaires et leurs droits d’accès du parcours du joueur.

**73.** Les autres chefs peuvent-ils le consulter avant de recruter ?

**G11.** Aucune publication de l’historique. Lors d’une candidature, les responsables habilités du clan destinataire peuvent consulter le parcours avec l’accord du joueur. Exclure les motifs, sanctions, contestations et notes internes.

**74.** Qui voit les motifs de départ et d'exclusion ?

**G12.** Seule la direction du clan concerné voit les motifs de départ, d’exclusion et de bannissement. Aucune diffusion publique, aux membres ordinaires ou aux autres clans.

**75.** Existe-t-il un problème de débauchage abusif entre clans ?

**G13.** Consulter les chefs de clan actuels pour identifier les éventuels problèmes de débauchage, leur fréquence, leurs effets et les solutions possibles. Aucune mesure spécifique au débauchage décidée avant cette consultation.

### Questions complémentaires

**G14 — Départ accidentel.** Un départ confirmé est définitif, même en cas d’erreur. Pour revenir, le joueur doit demander sa réintégration.

**G15 — Retour et grades.** Un ancien membre revient comme simple membre. Les fondateurs conservent leur titre conformément à D3. Le chef ou la direction en fonction attribue les rôles. Les anciens grades ne sont pas rétablis automatiquement.

**G16 — Ancienneté.** Conserver deux compteurs. L’ancienneté actuelle court depuis la dernière adhésion. L’ancienneté cumulée additionne toutes les périodes d’adhésion au même clan, hors interruptions.

**G17 — Contributions.** Le clan conserve les contributions du membre après son départ, avec leur attribution.

**G18 — Levée des sanctions.** Seule la direction en fonction du clan peut lever un bannissement interne, y compris lorsqu’une direction précédente l’a prononcé. Seule l’administration DFMM peut lever les sanctions communautaires qu’elle impose.

**G19 — Exclusions simultanées.** Question écartée. Aucune règle spécifique adoptée. Si un incident survient, notamment une prise de contrôle suivie d’exclusions visant à saboter le clan, examiner les faits en profondeur avant de décider des mesures à prendre.

**G20 — Départs volontaires groupés.** Aucune surveillance particulière ni alerte automatique. L’administration examine uniquement les incidents signalés par les personnes concernées et qui touchent la communauté DFMM. Elle étudie les faits avant d’envisager une intervention.

<a id="section-h"></a>

## H — Vie quotidienne

**Section clôturée.** Les questions 76 à 87 correspondent à H1 à H12. Les précisions H13 à H26 sont regroupées avec les décisions concernées.

### Espace privé et communication

**76 et 78 · H1, H3, H13 et H14 — Discussions du clan.** Chaque clan dispose d’un espace privé avec exactement trois discussions obligatoires. La création de discussions supplémentaires est exclue pour limiter le stockage.

| Discussion | Accès | Usage |
|---|---|---|
| Dirigeants | Fondateur, chef et vice-chef uniquement | Gestion interne |
| Général | Tous les membres du clan | Échanges quotidiens |
| Compétitions et rencontres | Tous les membres du clan | Discussions importantes sur les tournois, compétitions, scrims et rencontres |

**77 · H2 et H15 — Annonces officielles.** Prévoir un fil avec filtre dédié et notifications aux membres. Le chef peut publier de droit et autoriser jusqu’à deux autres personnes à publier, soit trois personnes au maximum.

**79 et 80 · H4 et H5 — Communications.** Aucune messagerie individuelle entre membres sur le site. DFMM favorise l’usage du site et laisse chaque clan libre de ses communications extérieures. Messenger et les autres plateformes restent hors du périmètre de DFMM.

**H16 et H17 — Historique.** Dès son départ, un membre perd tout accès aux discussions du clan. Ses messages restent visibles aux personnes autorisées, avec le pseudo utilisé au moment de chaque publication. Les nouveaux membres peuvent consulter tout l’historique des discussions auxquelles ils ont accès.

### Disponibilités et événements

**81 · H6 — Saisie unique.** La vue communautaire réunit les disponibilités de tous les joueurs, tous clans confondus. La vue privée reprend les mêmes données, filtrées sur les membres du clan et consultables uniquement par eux.

**82 · H7 — Rendez-vous.** Les dirigeants peuvent activer ou désactiver dans les paramètres du clan la possibilité pour les membres ordinaires de proposer une activité.

**83 · H8 — Agenda.** L’agenda général DFMM intègre les événements privés du clan. Seuls ses membres les voient. Les dirigeants peuvent ainsi repérer les conflits de calendrier et restent libres de maintenir des événements simultanés.

**84 · H9 et H18 — Participation.** Pour les événements de clan et de la communauté, proposer trois boutons « Présent », « Absent » et « Incertain ». Permettre d’identifier les personnes sans réponse.

**85 · H10 — Assiduité. Principe accepté, mise en œuvre reportée.** Le chef souhaite suivre les présences réelles, distinctes des intentions déclarées. Étudier l’extraction des pseudos à partir de captures d’écran, si possible sans API externe, puis le rapprochement avec l’effectif et la vérification manuelle avant validation.

**86 · H11 et H19 — Disponibilité immédiate.** Le bouton « Disponible pour jouer maintenant » signale la disponibilité du joueur à son clan pendant 30 minutes. Le statut expire automatiquement.

### Modération et épinglage

**H20, H22 et H24 — Modérateurs.** Les dirigeants disposent automatiquement des pouvoirs de modération. Ils peuvent nommer jusqu’à deux modérateurs par discussion, quel que soit leur grade. Cette nomination ne donne aucun accès à la discussion des dirigeants.

**H23 — Permissions.** Dans sa discussion, un modérateur peut signaler un message aux dirigeants, avertir un membre, le mettre temporairement en sourdine, épingler et désépingler des messages. Il ne peut pas supprimer de message.

**87 · H12, H21, H25 et H26 — Épinglage dans toutes les discussions.** Les dirigeants et les modérateurs désignés peuvent épingler et désépingler dans les discussions de clan auxquelles ils ont accès selon leurs fonctions. Dans les discussions communautaires, ces droits reviennent aux administrateurs et aux modérateurs communautaires.

- Trois messages épinglés maximum par discussion. Chaque épinglage expire automatiquement après sept jours.
- Pour épingler un quatrième message, la personne doit choisir lequel désépingler. Aucun remplacement automatique.

**H12 — Espace permanent reporté.** L’emplacement des consignes, stratégies, compositions et du règlement interne reste à déterminer indépendamment de l’épinglage temporaire.

<a id="section-i"></a>

## I — Confrontations entre clans

### Modes et salons personnalisés (88 à 91)

| Mode | Capacité du salon | Rencontres organisées par DFMM |
|---|---|---|
| Unité des victorieux (Guerre) | De 1v1 à 20v20 | À partir de 8v8 |
| Détonation | Jusqu’à 5v5 | Format envisagé de 5v5, le maximum actuel |

Le seuil de 8v8 ne s’applique pas aux défis libres entre clans. L’hôte crée le salon dans le jeu et invite directement les joueurs ou partage le code du salon avec un mot de passe facultatif. La création est gratuite. Chaque participant doit disposer de la carte choisie.

### Défis entre clans (92 à 96)

- **Défi privé.** Un chef peut défier un clan depuis la fiche de celui-ci. Seuls les chefs et vice-chefs des deux clans concernés voient le défi.
- **Conditions.** Le défi précise le mode, le format, la date, l’heure et la carte. Les armes sont libres et il est inutile de renseigner les remplaçants. Prévoir en principe au moins deux manches, sans imposer ce minimum à ce stade.
- **Enjeu facultatif.** Les clans peuvent proposer un enjeu dans le respect du règlement communautaire et du fair-play. La rivalité toxique et la diffamation sont exclues.
- **Accord.** Les dirigeants peuvent discuter après l’envoi du défi, proposer une autre date ou modifier les conditions. Les deux chefs confirment les conditions finales.
- **Défi ouvert.** Un clan peut indiquer sur sa propre fiche qu’il est ouvert aux défis. **Tout inscrit peut cliquer sur « Relever le défi »** et contacter le clan, qu’il soit affilié ou non, chef ou non (21/12/2026). L’équipe qui relève le défi se compose librement, y compris de joueurs étrangers ou non inscrits. Le site sert seulement à faciliter le contact et à encourager les défis.

### Organisation des rencontres (97 à 100)

Les clans organisent librement leurs entraînements et leurs défis amicaux. Seule l’administration DFMM organise et supervise les rencontres officielles de la communauté, notamment les tournois et les scrims officiels.

Pour un défi, les deux clans choisissent ensemble qui crée le salon et partage les accès.

**100 — Discussion reportée.** Reprendre plus tard le traitement des retards, des absences et des forfaits, notamment pour les matchs officiels.

### Spectateurs et diffusion (101 et 102)

Le mode spectateur reste indisponible pour le public dans les salons accessibles à DFMM. La diffusion en direct et les commentaires sont autorisés pour les rencontres officielles. Pour les défis et scrims privés, les clans doivent s’informer mutuellement et se mettre d’accord avant toute diffusion.

### À faire et pistes à étudier

- [ ] Créer un groupe de discussion commun réservé aux chefs et vice-chefs de clan en fonction. Mettre à jour les accès lors des changements de dirigeants.
- [ ] Étudier un espace de match réservé aux personnes concernées pour partager la date, l’heure, la carte, le code du salon et le mot de passe éventuel.
- [ ] À terme, se renseigner sur les conditions requises pour demander à Delta Force l’accès aux salons avancés et à leurs options de configuration.

<a id="section-j"></a>

## J — Compositions et résultats

**103.** Le chef sélectionne-t-il lui-même les représentants du clan ?

Chaque clan choisit ses représentants et sa méthode de sélection, y compris en compétition officielle interclans. Pour l’équipe nationale, l’administration pilote la sélection. Si plusieurs membres du clan sont retenus et remplissent les critères de niveau, le clan peut exprimer sa préférence parmi eux.

**104.** Chaque joueur doit-il confirmer sa présence ?

DFMM n’impose aucune confirmation individuelle en amical ou en compétition officielle interclans. Chaque clan peut utiliser un sondage interne facultatif pour connaître les disponibilités de ses membres à une date et une heure données.

**105.** Peut-on désigner titulaires et remplaçants ?

Oui, les clans peuvent désigner des titulaires et des remplaçants.

**106.** Quand verrouiller la composition avant le match ?

Aucun verrouillage en amical ou en compétition officielle interclans. Les clans peuvent modifier leur composition à tout moment, même à la dernière minute, dans le respect des règles de participation.

**107.** Peut-on emprunter exceptionnellement un joueur extérieur ?

En compétition officielle interclans, aucun emprunt. Titulaires et remplaçants doivent être inscrits sur DFMM et identifiés sur le site comme membres du clan représenté. En amical, les clans peuvent convenir d’accepter des joueurs extérieurs, même non inscrits sur DFMM.

**108.** Faut-il jouer uniquement avec le compte actif sur DFMM ?

Oui en match officiel. En amical, les clans choisissent librement les comptes utilisés, y compris des comptes non déclarés sur DFMM. Le site facilite les demandes de défi et leur organisation.

**109.** Que se passe-t-il si le compte actif change après l'inscription au match ?

Avant le début du match officiel, le joueur peut changer de compte à condition de déclarer le nouveau compte actif dans **Mon compte** sur DFMM.

**110.** Quelles preuves de résultat le jeu fournit-il pour chaque mode ?

Pour les matchs officiels, l’administration recueille les preuves ou désigne des responsables comme en LEAGUE UV. Les captures fournies par différentes personnes doivent concorder. Les écrans disponibles pour chaque mode restent à recenser.

**111.** Les deux chefs doivent-ils envoyer des captures ?

Les deux chefs ne sont pas tenus d’envoyer eux-mêmes les captures. Pour les matchs officiels, les responsables désignés peuvent s’en charger.

**112.** Les deux camps doivent-ils confirmer le résultat ?

Oui. Résultats possibles : **victoire, défaite ou égalité** (égalité ajoutée le 21/12/2026). Chaque clan organise le nombre de manches et la façon de départager. En amical, un chef déclare le résultat et le chef adverse le confirme pour permettre son enregistrement. En compétition officielle interclans, les deux clans confirment le résultat avant la validation définitive par l’administration.

**113.** Qui tranche si leurs déclarations divergent ?

Appliquer la procédure de règlement des litiges de la LEAGUE UV.

**114.** Enregistrer seulement le résultat collectif ou aussi les performances individuelles ?

Toujours enregistrer les performances individuelles. Pour le clan, conserver uniquement le résultat (victoire, défaite ou égalité). Il reste à préciser comment enregistrer les performances des joueurs non inscrits en amical.

**115.** Afficher les amicaux dans l'historique visible des clans ?

Les amicaux sont enregistrés dans l’historique. Chaque clan choisit dans ses paramètres si son historique des amicaux est public ou privé. Le choix de l’un ne modifie pas celui de l’autre. Un même résultat peut donc apparaître sur les deux fiches publiques, sur une seule ou sur aucune.

<a id="section-k"></a>

## K — Relations avec la LEAGUE UV

**116.** Deux membres d'un clan peuvent-ils être adversaires sans restriction en ligue individuelle ?

En LEAGUE UV individuelle, chaque joueur choisit librement sa faction et son escouade. Deux membres du même clan peuvent jouer ensemble ou s’affronter sans restriction liée au clan.

**117.** Afficher logo ou tag à côté des joueurs dans les classements ?

Afficher le logo du clan à côté du pseudo du joueur. Conserver le pseudo tel quel, y compris le tag s’il y figure déjà. DFMM n’ajoute aucun tag. Les classements sont publics : les visiteurs verront donc aussi ces logos, ce que Katana accepte (21/12/2026). C’est la seule exception à C7 et 157.

**118.** Les performances individuelles alimentent-elles un classement des clans ?

Oui sur le principe. **Mode de calcul à étudier plus en profondeur** (21/12/2026) : comment mesurer individuellement la LEAGUE UV et la rattacher aux clans. Ce classement est distinct du classement national clan contre clan (135).

**119.** En cas de transfert en cours de saison, les performances passées restent-elles à l'ancien clan ?

Chaque performance compte pour le clan du joueur au moment du match. Si un joueur quitte Alpha après quatre semaines pour rejoindre un autre clan, Alpha conserve les points des quatre premières semaines. Seuls les matchs joués après le transfert contribuent au classement du nouveau clan.

**120.** Fournir aux chefs un tableau de bord des performances individuelles de leurs membres ?

**Le chef et les vice-chefs** ont accès à un tableau de bord des performances individuelles de leurs affiliés (validé le 21/12/2026). Exception voulue à « Statistiques des joueurs », réservées à Katana pour le reste de la communauté.

**121.** Distinguer le meilleur joueur de chaque clan par saison ?

Le meilleur joueur de chaque clan est **visible uniquement par les dirigeants du clan**, jamais publié pour le public ni pour les affiliés (21/12/2026). Dans les paramètres du clan, les dirigeants peuvent choisir d’afficher un classement interne à leurs affiliés. Cohérent avec la règle du 21/12/2026 « jamais qui est le meilleur » en public.

**122.** Un match interclans peut-il aussi compter en LEAGUE UV ?

Non. Seuls les matchs de la LEAGUE UV comptent (matchs du calendrier de Katana et matchs libres déclarés). Les matchs interclans en sont exclus.

**123.** Quelles mesures prendre contre les arrangements entre membres d'un clan en ligue individuelle ?

Appliquer le règlement général de la LEAGUE UV en matière de fraude, d’arrangements entre joueurs et de manipulation artificielle des résultats. Vérifier les sanctions prévues dans le règlement en vigueur.

<a id="section-l"></a>

## L — Tournois et événements officiels

**124.** Les tournois Détonation doivent-ils continuer d'accepter les équipes mixtes de plusieurs clans ?

Dans les éditions de Détonation réservées aux clans, chaque équipe réunit exclusivement des membres du même clan. Dans les éditions ouvertes à toute la communauté, les joueurs composent librement leurs équipes.

**125.** Créer des tournois réservés aux clans reconnus ?

Oui. Seuls les clans officiellement reconnus par DFMM peuvent participer aux tournois réservés aux clans.

**126.** Un clan peut-il inscrire plusieurs équipes au même tournoi ?

Oui. Chaque équipe inscrite par un clan doit être composée exclusivement de membres de ce clan.

**127.** Reprendre automatiquement nom, logo et membres du clan pour l'équipe ?

À l’inscription, le système reprend automatiquement le nom, le logo et la liste des membres du clan pour constituer l’équipe. Si le clan inscrit plusieurs équipes, le système les numérote automatiquement, par exemple Alpha 1 et Alpha 2.

**128.** Les joueurs sans clan peuvent-ils participer à certains événements interclans ?

Non. Les joueurs sans clan ne peuvent participer à aucun événement réservé aux clans, même comme invités ou renforts. Le défi ouvert n’est pas concerné (section I).

**129.** Créer un championnat interclans indépendant de la LEAGUE UV ?

Oui. DFMM prévoit un championnat interclans indépendant de la LEAGUE UV. Sa conception commencera après celle du système de clans.

**130.** Prévoir ses propres saisons, divisions, poules et phases éliminatoires ?

**Décision reportée.** Le calendrier, les divisions, les poules et les phases éliminatoires seront étudiés lors de la conception du championnat interclans. La possibilité de partager les saisons de la LEAGUE UV reste ouverte.

**131.** Exiger une ancienneté minimale dans le clan pour concourir ?

Non. Aucune ancienneté minimale dans le clan n’est exigée pour concourir.

**132.** Prévoir des périodes officielles de transfert entre saisons ?

**À discuter avec les chefs de clan.** Des périodes officielles de transfert entre les saisons (mercato) sont envisagées. Leur adoption reste à confirmer.

**133.** Les clans peuvent-ils organiser des événements ouverts à toute la communauté DFMM ?

Pour le moment, seule l’administration DFMM organise les événements communautaires. Un clan peut toutefois publier un défi ouvert à toute la communauté. Tout inscrit, affilié ou non, peut le relever (section I).

<a id="section-m"></a>

## M — Statistiques, prestige et récompenses

**134.** Quelles statistiques afficher sur le profil d’un clan ?

Chaque profil affiche obligatoirement les six informations suivantes, sans option de personnalisation pour le moment.

- L’effectif du clan
- Le nombre de matchs joués
- Le résultat de chaque match (victoire, défaite ou égalité)
- Le taux de victoire
- Le nombre de tournois gagnés
- L’ancienneté du clan

Seuls les matchs et tournois interclans organisés par la communauté DFMM comptent dans les résultats. Les organisateurs peuvent ainsi vérifier que chaque joueur appartient bien au clan qu’il représente.

**135.** Créer un classement national des clans malgaches ?

**Décision reportée.** Le classement national ne compterait que les rencontres clan contre clan, entre affiliés exclusivement. Trop complexe pour le moment. Distinct du classement tiré de la LEAGUE UV (118).

**Les questions 136 à 142 seront réexaminées ultérieurement.**

**136.** Fonder le classement national sur les confrontations, les performances individuelles ou les deux ?

**137.** Comment éviter un avantage systématique aux grands effectifs ?

**138.** Afficher badges, trophées et distinctions sur les profils ?

**139.** Prévoir une progression par niveaux de clan ?

**140.** Quelles récompenses — prestige, objets en jeu, lots physiques, argent ou autres ?

**141.** Les clans pourraient-ils disposer de leur propre cagnotte ?

**142.** Conserver définitivement le palmarès après dissolution ? Revoir la question 18 et C21.

<a id="section-n"></a>

## N — Discipline et administration

### Sanctions — orientations provisoires

La révision des sanctions est reportée. Les pistes 143 à 146 ne modifient aucune règle existante. Revoir plus tard le conflit de tag (C6), l’intérim et la supervision du chef (D13) ainsi que les sanctions liées au RMT.

**143.** Une suspension DFMM bloque-t-elle toute activité de clan ? La suspension viserait les matchs, tournois et événements organisés par DFMM (administration, site ou communauté), tout en laissant le joueur participer aux activités internes et aux rencontres organisées directement entre clans.

**144.** Le joueur suspendu compte-t-il dans l'effectif ? Le joueur suspendu continuerait de compter dans l’effectif.

**145.** Un chef suspendu perd-il temporairement ses permissions ? **Résolu le 21/12/2026 (Katana a confié le choix à Claude)** : le chef suspendu garde son rôle, mais ne peut rien faire sur le site pendant la suspension, comme tout inscrit suspendu aujourd’hui. Les vice-chefs gèrent le clan en attendant. Sans vice-chef, Katana s’en charge. Le chef retrouve tous ses droits à la fin de la suspension.

**146.** Peut-on sanctionner tout un clan pour le comportement de certains membres ? Aucune sanction collective pour le comportement de certains membres n’est envisagée à ce stade.

### Administration et vie des clans

**147.** Quand Katana peut-il intervenir dans les affaires internes ? Les conditions d’intervention de Katana restent ouvertes et évolueront avec les propositions des clans et des membres de la communauté.

**148.** Un joueur peut-il signaler son chef ? Un joueur peut signaler toute personne, y compris son chef.

**149.** Un chef peut-il signaler un autre clan ? Un chef peut signaler un autre clan.

**150.** Prévoir des réclamations liées aux matchs ? Les réclamations liées aux matchs sont prévues sur le modèle de la LEAGUE UV (« ligue UFL » était une mauvaise transcription, voir R7).

**151.** L'administration doit-elle disposer d'un journal des actions importantes ? L’administration dispose d’un journal des actions importantes.

**152.** Quel sort réserver à un clan vide ? Un clan vide est archivé.

**153.** Comment définir l'inactivité et au bout de combien de temps ? L’inactivité s’apprécie principalement selon la participation à la vie communautaire (événements, matchs, défis et confrontations), sans durée fixée pour le moment.

**154.** Un clan dissous peut-il être restauré ? La question de la restauration d’un clan dissous est reportée jusqu’à ce qu’un besoin concret se présente.

<a id="section-o"></a>

## O — Expérience utilisateur

**155.** Garder les clans dans « Mon compte » ou créer une rubrique principale ? Conserver la rubrique Clan dans « Mon compte ».

**156.** Proposer un annuaire national avec recherche et filtres ? Oui, avec recherche et filtres multicritères. L’annuaire est réservé aux inscrits connectés.

**157.** Que montrer aux visiteurs non inscrits, sachant que les fiches sont réservées aux inscrits connectés en C27 ? Sur l’accueil, afficher uniquement deux compteurs publics pour la communauté, le nombre de joueurs inscrits et le nombre de clans reconnus par DFMM. Ils font partie des quatre totaux déjà prévus et encore masqués sur l’accueil : membres inscrits, matchs organisés, clans représentés, saisons disputées. Aucune fiche ni information sur un clan en particulier.

**158.** Quelles informations réserver aux membres validés de DFMM ? DFMM distingue deux catégories. Un inscrit a une adhésion validée et un matricule DFMM. Toute personne sans matricule est un visiteur, y compris pendant l’examen de sa demande. La demande ne confère aucun droit supplémentaire. La consultation des profils et des fiches exige une connexion au compte inscrit.

**159.** Quelles informations limiter aux membres du même clan ? Les activités internes du clan restent strictement confidentielles. Seuls ses membres peuvent consulter ses discussions, annonces internes, événements privés et informations d’organisation, selon leurs permissions.

**160.** Afficher clan actuel et logo sur les profils individuels ? Oui. Tout inscrit connecté peut consulter les informations publiques des autres joueurs, dont leur clan actuel et son logo.

**161.** Adapter l'accueil selon que le joueur est sans clan, membre ou chef ? Aucune adaptation automatique pour le moment.

**162.** Quelles actions déclenchent une notification ? Inclure les confirmations de fondation, les refus motivés et les modifications signalées à Katana. Limiter les notifications aux personnes concernées et aux événements suivants.

- Fondation à confirmer → fondateurs concernés.
- Reconnaissance ou refus motivé du clan → fondateurs.
- Modification officielle à signaler → Katana.
- Nouvelle candidature → responsables du recrutement.
- Candidature acceptée ou refusée → candidat.
- Invitation à rejoindre un clan → joueur invité.
- Nomination, changement de grade ou exclusion → joueur concerné.
- Annonce officielle du clan → membres du clan.
- Défi ou réponse à un défi → dirigeants concernés.
- Modification ou annulation d’un événement → participants concernés.

Éviter les notifications systématiques pour les visites de profils, les modifications mineures, les arrivées ordinaires et les messages de discussion.

**163.** Quels canaux utiliser — site, e-mail, notifications mobiles ? Utiliser le système habituel de notifications de DFMM.

**164.** Que doit pouvoir faire immédiatement un chef qui ouvre le site sur son téléphone ? Prévoir quatre accès rapides pour traiter les candidatures, publier une annonce, gérer les défis et les événements, et consulter ou gérer l’effectif.

<a id="revue-coherence"></a>

## Revue de cohérence du 21/12/2026

Relecture complète du carnet par Claude Code et comparaison avec le site. Réponses de Katana reportées ci-dessus : chef unique avec deux vice-chefs au maximum, fondateur sans pouvoir, vocabulaire « inscrit » et « affilié », bannissement d’un affilié ordinaire par le chef seul, logos visibles dans les classements publics, tableau des performances (chef et vice-chefs), meilleur joueur réservé aux dirigeants, égalité ajoutée, défi ouvert à tout inscrit, sanction du chef suspendu (145), corrections de K122 et de la référence de M142, mauvaises transcriptions retirées.

### Décisions R1 à R7 (21/12/2026)

Katana a confié ces choix à Claude Code (« je te fais confiance »), en s’appuyant sur les principes de la communauté : un seul responsable clair par clan, Katana garde la nomination des chefs, le site facilite sans multiplier les règles, données personnelles réduites au nécessaire. Katana peut revenir sur chacune.

- **R1 — Départ ou absence du chef.** Le chef ne peut pas quitter son clan sans avoir proposé un successeur parmi les affiliés. Katana nomme le nouveau chef (question 11). Si le chef disparaît ou devient inactif, les vice-chefs gèrent le clan en attendant, puis le clan propose un successeur à Katana. Sans vice-chef, Katana s’en charge. Votes D7–D8 et succession détaillée D13 reportés à la version 2.
- **R2 — Les 4 clans déjà créés.** Ils sont gardés comme clans existants (même esprit que B8 et B7), sans nouvelle demande. Leur chef complète la fiche obligatoire (tag, logo, date de fondation) ; en attendant, la fiche affiche « Fiche à compléter ».
- **R3 — Règlement interne.** Facultatif au lancement, en texte libre. Il redeviendra obligatoire quand C8 aura défini ses rubriques.
- **R4 — Exclusion simple.** Le chef seul, comme le bannissement. Les vice-chefs ne l’obtiennent que pendant l’absence ou la suspension du chef (R1 et 145).
- **R5 — Protection des fondateurs.** Retirée : le titre est sans pouvoir et ne protège pas non plus. La protection de D10 reste pour les vice-chefs.
- **R6 — Données personnelles.** Discussions de clan gardées comme les discussions permanentes actuelles : jusqu’à suppression par l’auteur ; à l’effacement d’un compte, ses messages restent sans nom (H16–H17 inchangés sinon). Les textes du chapitre 13 seront préparés par Claude Code et **validés mot pour mot par Katana avant la mise en ligne** (cette validation ne se délègue pas).
- **R7 — Termes.** « Ligue UFL » = LEAGUE UV (150). « Ligue Free » retiré : les rencontres organisées par DFMM en mode Guerre commencent à 8v8.

**Prochaine étape** — Découper le lancement en sessions de codage (fiche du clan et rôles, création avec confirmations, candidatures et invitations, départs et exclusions, discussions, défis), puis faire valider les textes du chapitre 13.

### Garde-fous techniques proposés (sans changer les règles)

- Une seule candidature en cours par clan et une limite de candidatures par 24 h, malgré E2 et E14.
- Expiration des candidatures sans réponse, comme les invitations (E8).
- Un joueur inscrit dans l’annuaire « je cherche un clan » ne peut pas désactiver les invitations (E12 et E13).
- Notifications à ajouter en 162 : candidature à compléter, demande de bannissement d’un vice-chef ou d’un fondateur (D10), invitation expirée.

### Reporté à une version 2

Votes D7–D8 et succession détaillée D13, questionnaire et critères automatiques (E10–E11, remplacés au lancement par un texte libre « conditions de recrutement »), deuxième compte associé (C2–C5), modérateurs, sourdine, épinglage et fil d’annonces (H15–H26), assiduité par captures (H10), bannière générée, historique des tags, classement tiré de la LEAGUE UV (118), championnat, classement national, palmarès et mercato, performances individuelles en amical (le résultat seul est gardé au lancement).
