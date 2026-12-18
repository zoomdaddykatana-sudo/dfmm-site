# Installer l'envoi du code de confirmation par e-mail (Katana)

Le code part de **ton Gmail** (choix du 13/12/2026), par un petit script Google. Rien ne part tant que le réglage
« Inscription : envoyer un code de confirmation par e-mail » est à **non** (Administration > Paramètres > Site).
Le script ne peut envoyer **que** le message du code : personne ne peut s'en servir pour écrire autre chose.
Limite de Google : 100 e-mails par jour depuis un Gmail gratuit.

Fais les étapes sur un **ordinateur**, connecté au Gmail qui doit envoyer les codes.

## Étape 1 : créer le script

1. Ouvre https://script.google.com, puis clique **Nouveau projet**.
   Résultat : un éditeur s'ouvre avec un fichier `Code.gs` qui contient `function myFunction() {}`.
2. Clique sur le titre « Projet sans titre » en haut et écris **DFMM Community - code e-mail**, puis **Renommer**.
3. Efface tout le contenu de `Code.gs`, puis colle tout le contenu du fichier
   [`outils/envoi-code-email.gs`](envoi-code-email.gs) du dépôt (bouton « Copy raw file » sur GitHub).
4. Clique l'icône **Enregistrer** (disquette).

## Étape 2 : créer le mot de passe partagé

1. En haut, dans la liste des fonctions, choisis **creerMotDePasse**, puis clique **Exécuter**.
2. Google demande une autorisation : **Examiner les autorisations** > choisis ton compte >
   « Google n'a pas validé cette application » : **Paramètres avancés** > **Accéder à DFMM Community - code e-mail (non sécurisé)** > **Autoriser**.
   (C'est normal : c'est ton propre script.)
3. En bas, le **Journal d'exécution** affiche : « Mot de passe à copier dans Supabase … : » suivi d'une longue suite de lettres et de chiffres.
   Copie cette suite. **Ne l'envoie à personne, ni dans le chat.**

## Étape 3 : essai d'envoi

1. Choisis la fonction **essai**, puis **Exécuter** (accepte l'autorisation d'envoyer des e-mails si elle est demandée).
2. Résultat : dans ta boîte Gmail, un message « DFMM Community — ton code de confirmation (essai) » avec le code 123456.

## Étape 4 : mettre le script en ligne

1. En haut à droite : **Déployer** > **Nouveau déploiement**.
2. Clique la roue dentée à côté de « Sélectionner le type » > **Application Web**.
3. Remplis : Description **code e-mail** ; Exécuter en tant que **Moi** ; Qui peut accéder **Tout le monde**.
4. Clique **Déployer**, puis copie l'**URL de l'application Web** (elle commence par `https://script.google.com/macros/s/` et finit par `/exec`).

## Étape 5 : ranger les deux secrets dans Supabase

1. Ouvre https://supabase.com/dashboard, projet DFMM > **Edge Functions** (menu de gauche) > **Secrets**.
2. Ajoute :
   - Nom `GMAIL_SCRIPT_URL`, valeur : l'URL de l'étape 4.
   - Nom `GMAIL_SCRIPT_SECRET`, valeur : le mot de passe de l'étape 2.
3. Clique **Save**. Résultat : les deux noms apparaissent dans la liste (les valeurs restent cachées).

## Étape 6 : prévenir Claude

Écris à Claude Code : « script et secrets du code e-mail en place ». Claude fera un essai avec un faux membre,
puis mettra le réglage à **oui** (seulement après ta validation des textes du règlement).

## Si un jour tu changes le script

Après une modification : **Déployer** > **Gérer les déploiements** > crayon > Version **Nouvelle version** > **Déployer**
(l'URL ne change pas). Si tu relances `creerMotDePasse`, recopie le nouveau mot de passe dans `GMAIL_SCRIPT_SECRET`.

## Mise à jour du 17/12/2026 : bouton « Confirmer mon adresse » (migration 0052)

L'e-mail contient maintenant un bouton vert en dégradé **Confirmer mon adresse** : un clic suffit, sans se connecter.
Le code à 6 chiffres reste écrit en dessous, en secours. Pour l'activer, remplace le script une seule fois :

1. Ouvre https://script.google.com > ton projet du code e-mail.
2. Sélectionne tout le texte du fichier `Code.gs` et efface-le.
3. Colle tout le contenu de `outils/envoi-code-email.gs` (dans GitHub : ouvre le fichier > bouton **Copy raw file**).
4. Clique l'icône disquette (**Enregistrer**).
5. **Déployer** > **Gérer les déploiements** > crayon > Version **Nouvelle version** > **Déployer**. L'URL ne change pas.
6. En haut, choisis la fonction **essai** > **Exécuter**. Dans ta boîte Gmail arrive « (essai) » avec le bouton vert.
   Le bouton de l'essai ouvre le site avec « Lien déjà utilisé ou remplacé » : c'est normal (faux lien).

Tant que ce n'est pas fait, tout marche comme avant (code seul).

## Mise à jour du 18/12/2026 : « Mot de passe oublié » en libre-service (migration 0056)

Le joueur qui a oublié son mot de passe appuie sur **Mot de passe oublié ?** dans la page de connexion, tape son
adresse, et reçoit un e-mail avec un bouton rouge **Choisir un nouveau mot de passe** (usage unique, valable 1 heure).
Une seule demande par adresse et par 24 heures (réglage `mdp_oubli_par_jour`). Pour l'activer, sur ordinateur :

1. Ouvre https://script.google.com > ton projet du code e-mail.
2. Sélectionne tout le texte du fichier `Code.gs` et efface-le.
3. Colle tout le contenu de `outils/envoi-code-email.gs` (dans GitHub : ouvre le fichier > bouton **Copy raw file**).
4. Clique l'icône disquette (**Enregistrer**).
5. **Déployer** > **Gérer les déploiements** > crayon > Version **Nouvelle version** > **Déployer**. L'URL ne change pas.
6. En haut, choisis la fonction **essaiMdp** > **Exécuter**. Dans ta boîte Gmail arrive
   « DFMM Community — choisis un nouveau mot de passe (essai) » avec le bouton rouge.
7. Sur le site : **Administration > Paramètres**, section Site, ligne
   « Mot de passe oublié : le joueur reçoit lui-même le lien par e-mail » → **Oui** → **Enregistrer**.
   Résultat attendu : la page de connexion montre le bouton **Mot de passe oublié ?**.

Tant que ce n'est pas fait, tout marche comme avant (lien créé par l'administration, envoyé sur Messenger).
