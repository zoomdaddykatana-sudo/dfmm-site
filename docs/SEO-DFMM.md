# DFMM Community — Audit SEO du 18 décembre 2026

Objectif sur 90 jours à 0 € : aider les joueurs à trouver DFMM avec « Delta Force Mobile Madagascar », puis à rejoindre la communauté ou participer à la LEAGUE UV.

## Bilan du 18 décembre 2026 — [PR nº 230](https://github.com/zoomdaddykatana-sudo/dfmm-site/pull/230)

1. **Publication automatique.** Après la fusion nº 229 sur main, [Publier le site](https://github.com/zoomdaddykatana-sudo/dfmm-site/actions/runs/50209738336) a réussi. Le script principal en ligne pèse 519 204 octets contre 692 527 dans le dépôt, soit 25 % de moins avant compression réseau.
2. **Vitesse de l’accueil.** [PageSpeed mobile du 18 décembre](https://pagespeed.web.dev/analysis/https-zoomdaddykatana-sudo-github-io-dfmm-site/oh15sj5u5phww1r3zhd8b1?form_factor=mobile) donne 94/100 sur Moto G Power simulé en 4G lente. Premier contenu et contenu principal en 2,3 s, blocage total de 0 ms, décalage visuel de 0,087. Google ne fournit aucune mesure de visiteurs réels pour cette page.
3. **Indexation.** Selon le relais du 18 décembre, Google a confirmé l’accueil et les demandes ont été envoyées pour LEAGUE UV, Rejoindre DFMM et Matchs et tournois. Vérifier chaque guide dans Search Console dès que les rapports seront disponibles.
4. **Sitemap.** Le XML contient quatre adresses distinctes. Les quatre pages répondent en HTTP 200 avec une adresse canonique correcte et sans directive noindex. Google a accepté le nouvel envoi du sitemap selon le relais. Le nombre de pages découvertes par Google reste à confirmer.
5. **Événements.** L’agenda public ne contenait aucun événement. Les cinq tests SEO ont réussi, dont celui du modèle Event avec des données fictives. Dès la première publication, tester son adresse publique dans le test des résultats enrichis de Google.
6. **Recherches.** Les suggestions Google en français pour Madagascar incluaient « delta force mobile clans », « join clan delta force mobile » et « delta force mobile competition ». Le [guide d’inscription](../rejoindre-dfmm.html#clan) précise comment rejoindre un clan et accéder aux compétitions. Comparer ces sujets aux requêtes réelles de DFMM dès que Search Console les affiche. Les suggestions seules ne donnent aucun volume de recherche.

Contrôles du guide avant fusion — 130 tests réussis, 13 étapes du parcours Community réussies et aucun débordement à 320, 380 et 1 280 px.

## Suivi des e-mails de Search Console

| Date de l'e-mail | Message de Google | Ce que ça veut dire |
| --- | --- | --- |
| 17/12/2026 | « Get started using Search Console » | Propriété validée. |
| 20/12/2026 | « Monitor the Google Search traffic » (type WNC-756200) | Depuis le **18/12/2026**, Google compte des **impressions** : des pages DFMM apparaissent déjà dans les résultats pour certaines recherches. Rapport Performances disponible ; relever J1 le 21/12/2026 environ (données avec 2 à 3 jours de retard). |

Prochain e-mail attendu : rapport mensuel de performances (début janvier 2027) ou alerte d'erreur d'indexation. À chaque nouvel e-mail, ajouter une ligne ici.

## Relevé J1 — 21/12/2026 (Madagascar, mobile, recherche Web)

| Période | Clics | Impressions | Taux de clics | Position moyenne |
| --- | --- | --- | --- | --- |
| 17 au 19/12/2026 | 1 | 4 | 25 % | 5,75 |

Par jour : 18/12 = 0 clic pour 2 impressions (position 6,5) ; 19/12 = 1 clic pour 2 impressions (position 5). Pages et requêtes : listes vides dans l'export (Google masque les requêtes trop rares). Les quatre pages du sitemap ont été vérifiées par Katana dans Inspection de l'URL le 21/12/2026.

**Sitemap** : statut « Couldn't fetch » et 0 page découverte, aussi après un second envoi `sitemap.xml?v=2` le 21/12/2026. Le fichier répond pourtant en HTTP 200, `application/xml`, cinq adresses (mentions légales comprises) : retard d'affichage connu de Search Console, sans effet sur l'indexation. Revoir le statut au relevé J30 (vers le 17/01/2027) ; s'il reste bloqué, ne rien changer tant que les pages sont indexées.

## Reprise sur téléphone uniquement

Katana n’a pas d’ordinateur. Donner une seule action à la fois, en français simple, avec le résultat attendu. Ne pas demander de connexion au navigateur cloud. Une connexion sur le téléphone ne donne pas accès à la session de Katana depuis Codex. Ne jamais demander de mot de passe ou de code.

Google a confirmé par e-mail la validation de la propriété. Conserver le fichier HTML de validation. Le tableau de bord demandait une connexion pendant l’audit. Le bilan ci-dessus actualise les observations initiales. Les clics et les positions restent inconnus.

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
