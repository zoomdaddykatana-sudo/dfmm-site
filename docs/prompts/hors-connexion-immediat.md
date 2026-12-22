# Hors connexion : tout afficher immédiatement

Demande de Katana du 22/12/2026, après son essai de la PR 381 sur son téléphone. À coder dans une nouvelle session.

## Ce que Katana a fait et vu

1. Application ouverte avec Internet, quelques minutes d'attente, presque tous les onglets ouverts, puis application fermée.
2. Mode avion, puis application rouverte. Le bandeau « Hors connexion » avec l'heure de la dernière connexion s'affiche bien.
3. **Équipe nationale** : message rouge d'échec de lecture (de mémoire, « couldn't fetch »), aucun contenu.
4. **Agenda** : interface grisée pendant 10 à 30 secondes (durée non mesurée), puis le contenu apparaît.

## Résultat voulu

- **Avec Internet**, à l'ouverture de l'application : le contenu de tous les onglets se télécharge tout seul, même si le membre ne les ouvre pas.
- **En mode avion**, après fermeture puis réouverture : tous ces contenus s'affichent immédiatement, sans chargement sur chaque onglet.
- **Équipe nationale** : son contenu est disponible hors connexion comme le reste.
- Inchangé : jamais de copie de l'administration, du code ou du mot de passe d'une salle, ni du briefing ; les envois demandent Internet.

## Pistes lues dans le code (à vérifier, rien n'est prouvé)

- **Version du téléphone inconnue** : le message rouge de l'équipe ressemble à ce que fait le code sans copie gardée, donc peut-être à une version d'avant la PR 381. La PR 381 est en ligne depuis le 22/12/2026 à 16 h 23 (Madagascar). Reproduire quand même la panne avec le code actuel.
- **Attente** : `lectureGardee` et `avecDelai` (`js/app.js`) essaient d'abord le réseau, même quand une copie existe : 1,5 s si le téléphone se dit hors ligne, sinon 8 s (`delaiReponse`). Ces attentes peuvent s'ajouter au démarrage (réglages, classements, compte, puis onglet). Vérifier ce que vaut `navigator.onLine` en mode avion dans l'APK. Piste : afficher la copie tout de suite, puis relire en arrière-plan.
- **Agenda** : `chargerAgenda` attend trois lectures ensemble avant d'afficher, copie comprise.
- **Équipe** : `chargerEquipe` met en rouge toute erreur. Vérifier qu'une lecture qui lève une exception (au lieu de rendre `error`) passe aussi par la copie dans `lectureGardee`.
- **Taille écartée** : la lecture publique de l'équipe pèse moins de 2 Ko, loin de `LECTURE_MAX`.
- **Préparation** : `preparerHorsConnexion` démarre 4 s après l'ouverture, lit les pages une par une et s'arrête à la première erreur ; vérifier qu'elle va jusqu'au bout.

## Essais attendus

- `tests/e2e/hors-ligne.e2e.js` : ouverture avec Internet sans toucher aux onglets, fermeture, réouverture sans Internet, puis chaque onglet affiché sans écran de chargement ; avec `navigator.onLine` à faux **et** à vrai (réseau muet), connexion du membre valide **et** expirée.
- Puis essai de Katana en mode avion sur son téléphone.
