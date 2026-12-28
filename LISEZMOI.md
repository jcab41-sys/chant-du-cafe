# Le Chant du café – appli (PWA)

Appli web installable (Android et iPhone) : la carte, la carte de fidélité et les infos du café.

- `index.html` : l'appli des clients (carte, fidélité, infos, photos, Instagram)
- `site/index.html` : le site internet (lit les mêmes données que l'appli)
- `gerant.html` : l'espace gérant, avec comptes (administrateur et modérateurs)
- `commandes.js` : prise de commande et caisse (onglet 📝 Commandes de l'espace gérant ; `gerant.html#caisse` ouvre directement la caisse)
- `firebase-config.js` : configuration Firebase (comptes et données)
- `firestore.rules` : règles de sécurité à coller dans Firebase
- `carte.json` : carte de départ (importée dans Firebase à la première installation, et secours si Firebase n'est pas configuré)

Appli : https://jcab41-sys.github.io/chant-du-cafe/
Site internet : https://jcab41-sys.github.io/chant-du-cafe/site/ (mêmes données que l'appli)

## Rôles
| | Administrateur | Modérateur |
|---|---|---|
| Carte : prix, articles, épuisé | ✔ | ✔ |
| Annonce et horaires | ✔ | ✔ |
| Photos et publications Instagram | ✔ | ✔ |
| Prendre les commandes, caisse, tables et endroits | ✔ | ✔ |
| Donner des tampons / valider une récompense | ✔ | ✔ |
| Nom, adresse, téléphone, lien Instagram | ✔ | |
| Réglages fidélité (nombre de tampons, récompense, clé) | ✔ | |
| Ajouter / retirer des collaborateurs | ✔ | |

## Mise en place de Firebase (une seule fois)
1. https://console.firebase.google.com → « Créer un projet » (Google Analytics inutile).
2. Créer → Authentication → « Commencer » → Fournisseur « Adresse e-mail/Mot de passe » → Activer.
3. Créer → Firestore Database → « Créer une base de données » → emplacement europe-west → mode production.
4. Firestore → onglet « Règles » → coller le contenu de `firestore.rules` → Publier.
5. Paramètres du projet (roue dentée) → « Vos applications » → icône Web `</>` → nom « Chant du café » → copier l'objet `firebaseConfig`.
6. Coller cet objet dans `firebase-config.js` à la place de `null`.
7. Ouvrir gerant.html → « Première installation » → créer le compte administrateur (la carte actuelle est importée).

## Options (espace gérant → ⚙️ Options, toute l'équipe)
Chaque option a un bouton marche / arrêt : éteinte, les clients ne la voient pas.
Message « Nouveau », plat ou boisson du jour, cadeau d'anniversaire, parrainage, allergènes et « fait maison », rayon thé / café en vrac, avis Google.

## Fidélité
Deux cartes : ☕ Consommations et 🫖 Thé / café en sachet ou vrac (nom, nombre de tampons et récompense réglables par l'administrateur).
Au comptoir (onglet Fidélité de l'espace gérant) : choisir la carte, puis Tampons, Récompense ou Corriger (déplacer un tampon mis sur la mauvaise carte).
Quand une carte est complète, le client donne son nom et son e-mail, puis scanne le code Récompense : la récompense est enregistrée pour le suivi comptable (onglet 🧾 Récompenses, export CSV).
Les QR codes des tampons sont signés et changent toutes les 20 s : impossible de fabriquer de faux tampons.
La clé de signature est gardée dans Firebase, lisible uniquement par l'équipe connectée.
Les tampons sont gardés sur le téléphone du client.
