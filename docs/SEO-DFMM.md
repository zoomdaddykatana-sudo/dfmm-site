# DFMM Community — Audit SEO du 18 décembre 2026

Objectif sur 90 jours à 0 € : aider les joueurs à trouver DFMM avec « Delta Force Mobile Madagascar », puis à rejoindre la communauté ou participer à la LEAGUE UV.

## Reprise sur téléphone uniquement

Katana n’a pas d’ordinateur. Donner une seule action à la fois, en français simple, avec le résultat attendu. Ne pas demander de connexion au navigateur cloud. Une connexion sur le téléphone ne donne pas accès à la session de Katana depuis Codex. Ne jamais demander de mot de passe ou de code.

Google a confirmé par e-mail la validation de la propriété. Conserver le fichier HTML de validation. Le tableau de bord demandait une connexion pendant l’audit. La soumission et la lecture du sitemap, l’indexation, les clics et les positions restent inconnus.

1. Sur le téléphone, ouvrir [Search Console](https://search.google.com/search-console/) avec le compte qui a validé le site et choisir la propriété `https://zoomdaddykatana-sudo.github.io/dfmm-site/`.
2. Dans ☰ → Sitemaps, chercher `sitemap.xml`. S’il manque, le soumettre une fois. Vérifier le statut, la dernière lecture et le nombre de pages découvertes (quatre attendues après actualisation).
3. Dans Inspection de l’URL, vérifier séparément les quatre adresses du sitemap. Pour une page absente de Google, tester l’URL publiée, puis demander l’indexation si le test est favorable. Sinon, relever le motif.
4. Si une aide est nécessaire, demander uniquement le statut affiché ou une capture recadrée sans information personnelle. Poursuivre le travail public sans attendre la connexion.

## Contrôles après la [PR n° 218](https://github.com/zoomdaddykatana-sudo/dfmm-site/pull/218)

Le [sitemap XML](https://zoomdaddykatana-sudo.github.io/dfmm-site/sitemap.xml) contient les trois pages. Elles répondent en HTTP 200, avec titres et descriptions distincts, adresses canoniques cohérentes et aucune directive noindex détectée. Le fichier robots.txt à la racine du domaine répond 404, ce qui ne bloque pas l’exploration. Ces contrôles ne prouvent pas l’indexation.

| Page | Sujet et amélioration proposée |
| --- | --- |
| [Accueil](https://zoomdaddykatana-sudo.github.io/dfmm-site/) | Delta Force Mobile Madagascar et DFMM Community. Liens vers les deux guides disponibles même sans JavaScript. |
| [LEAGUE UV](https://zoomdaddykatana-sudo.github.io/dfmm-site/league-uv.html) | Compétition, matchs et classements. Ajouter un prochain match daté avec heure locale et carte si les données restent à jour. |
| [Rejoindre DFMM](https://zoomdaddykatana-sudo.github.io/dfmm-site/rejoindre-dfmm.html) | Inscription gratuite et recherche de partenaires. Vérifier le parcours avant d’expliquer quoi faire si le code n’arrive pas. |

Tests de publication réussis : 9 fichiers de tests, 13 étapes du parcours Community et trois pages aux largeurs 320, 380 et 1 280 px.

## Comparaisons et prochaines actions

Les classements Google à Madagascar et les volumes de recherche n’ont pas pu être mesurés. Ces références ne constituent pas un classement de concurrents locaux.

- [Delta Force France](https://disboard.org/fr/server/1274447569950347264) propose la recherche de joueurs. Mettre en avant les modes de jeu et les horaires locaux.
- [LE TEAM RSA](https://disboard.org/fr/server/606164416282492941) précise l’accueil des débutants. Expliquer les conditions du premier match DFMM.
- Le [site de l’éditeur](https://www.playdeltaforce.com/fr/) présente le jeu et son téléchargement. Privilégier les besoins locaux des joueurs.
- La [Malagasy Esports Federation](https://iesf.org/members/MAD) est un repère institutionnel. Aucun lien officiel avec DFMM établi par l’audit.

Suivi des priorités :

1. [Matchs et tournois](https://zoomdaddykatana-sudo.github.io/dfmm-site/matchs-tournois.html) — quatrième page du sitemap, avec accès aux filtres de l’agenda. Les dates exactes et cartes de la ligue restent réservées aux membres approuvés.
2. Données structurées ajoutées le 18/12/2026. L’accueil décrit DFMM Community et son site en JSON-LD. Chaque guide indique sa place dans le site avec un fil d’Ariane. Réserver Event aux événements publics ayant chacun une adresse et des dates fiables.
3. Mesurer la vitesse sur mobile et tester le chargement différé des fonctions réservées aux membres. Transferts observés : HTML 52 ko, script principal 202 ko, logo 81 ko. Les performances réelles des joueurs restent à mesurer.
4. Enrichir les guides selon les recherches réelles et rechercher des liens depuis les communautés locales, sans prise de contact sans accord.

À J1, J30, J60 et J90, relever les pages indexées, impressions, clics, taux de clics et position moyenne par page et requête. Comparer des périodes de même durée en filtrant Madagascar et mobile. Marquer les données indisponibles comme telles. Si les impressions augmentent sans clics, retravailler les titres selon les requêtes observées.
