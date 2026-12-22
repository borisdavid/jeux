# Appli Android « Jeux de soirée »

- APK : `appli/jeux-de-soiree.apk` (Android 8 et plus), servi par GitHub Pages. Paquet `io.github.borisdavid.jeux`.
- L’appli affiche https://borisdavid.github.io/jeux/ dans une WebView : un jeu ajouté ou corrigé sur le site apparaît tout de suite, sans nouvel APK. Il faut Internet.
- Code : `android/` (Java, sans Gradle ni AndroidX), à fabriquer avec `android/construire.sh` (mode d’emploi en tête du script).

## Le pont `AppliJeux`

La WebView n’a ni `navigator.share`, ni `navigator.wakeLock`, ni reconnaissance vocale. La fin de `config.js`, chargé en premier par tous les jeux, les remplace par des appels à l’objet natif `AppliJeux`. Un nouveau jeu qui inclut `config.js` avant son code n’a rien d’autre à faire. Le pont sert aussi à copier un lien et à enregistrer une image PNG (`<a download href="data:image/png…">`).

- `window.open` / `target="_blank"` vers une page du site (écran TV) : s’ouvre par-dessus la partie, Retour y ramène. Vers un autre site : navigateur ou appli concernée.
- GPS et micro : autorisation demandée au moment où un jeu s’en sert. Photo : passe par l’appareil photo du téléphone.
- Lire le presse-papiers n’est pas possible dans l’appli : on colle à la main dans le champ.

## Liens d’invitation

Ils s’ouvrent dans le navigateur par défaut. Pour qu’ils s’ouvrent dans l’appli : Paramètres › Applis › Jeux de soirée › « Ouvrir par défaut » › ajouter `borisdavid.github.io`. L’association automatique demanderait un fichier `assetlinks.json` à la racine de `borisdavid.github.io`, hors de ce dépôt.

## Nouvelle version

Monter `versionCode` et `versionName` dans `android/AndroidManifest.xml`, puis relancer le script avec **la même clé** : sinon Android refuse la mise à jour. La clé n’est pas dans ce dépôt public ; elle est dans les fichiers du projet Claude, dossier `apk/`.
