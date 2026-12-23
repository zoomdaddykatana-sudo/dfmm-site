# Brancher la voix de la Salle de briefing (Katana)

La Salle de briefing (Discussions > Salle de briefing) marche déjà **sans la voix** : cartes, séances, invités,
dessins en direct. La voix passe par **LiveKit Cloud** (offre gratuite « Build ») : il faut un compte et 3 secrets.
Tant que les secrets ne sont pas en place, le bouton « Rejoindre la voix » affiche « La voix n'est pas encore configurée ».
Rien n'est enregistré : LiveKit fait seulement passer la voix entre les participants.

Fais les étapes sur un **ordinateur**.

## Étape 1 : créer le compte LiveKit Cloud

1. Ouvre https://cloud.livekit.io et clique **Sign up** (inscription avec ton Google, c'est le plus simple).
2. Quand LiveKit demande un nom de projet, écris `dfmm-briefing`, puis valide.
   Résultat : tu arrives sur le tableau de bord du projet `dfmm-briefing`.
3. Ne choisis aucune offre payante : l'offre gratuite suffit pour nos briefings.

## Étape 2 : copier l'adresse et créer la clé

1. Menu de gauche : **Settings** > **API Keys** (ou **Keys**).
2. Clique **Create key** (ou **Add new key**), nom `site-dfmm`, puis valide.
3. Une fenêtre montre 3 informations. Garde-la ouverte pour l'étape 3 :
   - **WebSocket URL** : elle commence par `wss://` et finit par `.livekit.cloud` ;
   - **API Key** : elle commence en général par `API` ;
   - **Secret Key** : une longue suite de lettres et chiffres (montrée **une seule fois**).

## Étape 3 : ranger les trois secrets dans Supabase

1. Ouvre https://supabase.com/dashboard, projet DFMM > **Edge Functions** (menu de gauche) > **Secrets**.
2. Ajoute :
   - Nom `LIVEKIT_URL`, valeur : la **WebSocket URL** (exemple de forme : `wss://dfmm-briefing-xxxx.livekit.cloud`) ;
   - Nom `LIVEKIT_API_KEY`, valeur : l'**API Key** ;
   - Nom `LIVEKIT_API_SECRET`, valeur : la **Secret Key**.
3. Clique **Save**. Résultat : les trois noms apparaissent dans la liste (les valeurs restent cachées).

Ne colle jamais ces valeurs dans le chat, un message ou un fichier : seulement dans Supabase.

## Étape 4 : prévenir Claude

Écris à Claude Code : « secrets LiveKit en place ». Claude vérifie que la fonction « briefing-voix » répond,
puis tu fais un essai réel : ouvre une séance, rejoins la voix depuis ton téléphone et ton ordinateur.

## Bon à savoir

- Sur téléphone, garde la page de la salle ouverte : si l'écran se verrouille ou si tu passes à une autre appli,
  le navigateur peut couper le micro ou le son. Sur Android, le site installé (application) tient mieux.
- Les spectateurs (« Écoute ») ne peuvent pas parler : le serveur LiveKit refuse leur micro, sauf si tu leur accordes la parole.
- Retirer un invité, sa parole ou fermer la séance coupe aussi sa voix chez LiveKit (fonction « briefing-coupure », mêmes secrets).
- Consommation : un briefing d'une heure avec 10 personnes compte environ 600 « minutes de participant » chez LiveKit.
  Le tableau de bord LiveKit (**Usage**) montre ce qui reste dans l'offre gratuite du mois.
- Si un jour tu crées une nouvelle clé, remplace `LIVEKIT_API_KEY` et `LIVEKIT_API_SECRET` dans Supabase.
