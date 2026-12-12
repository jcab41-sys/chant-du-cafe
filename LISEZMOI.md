# Le Chant du café – appli (PWA)

Appli web installable : la carte, la carte de fidélité et les infos du café.

- `index.html` : l'appli des clients (carte, fidélité, infos, photos)
- `gerant.html` : l'espace gérant (QR fidélité, modifier la carte, photos, QR à imprimer)
- `carte.json` : toute la carte et les infos (modifiée par l'espace gérant)

## Mise en ligne (GitHub Pages)
1. Créer le dépôt public **chant-du-cafe** sur le compte jcab41-sys.
2. Y envoyer tout le contenu de ce dossier (Add file → Upload files).
3. Settings → Pages → Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
4. L'appli est sur https://jcab41-sys.github.io/chant-du-cafe/ (1 à 2 min après).

## Jeton GitHub pour l'espace gérant
GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token :
dépôt **chant-du-cafe** uniquement, permission **Contents : Read and write**.
Le coller dans gerant.html → Réglages. Le jeton reste sur le téléphone.

## Fidélité
Sur le téléphone du comptoir : gerant.html → Fidélité → « Créer la clé et l'activer ».
Puis Réglages → « Sauvegarder la clé » (fichier à garder en lieu sûr).
Les QR codes sont signés et changent toutes les 20 s : impossible de fabriquer de faux tampons.
Les tampons sont gardés sur le téléphone du client.
