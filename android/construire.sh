#!/bin/bash
# Fabrique appli/jeux-de-soiree.apk sans Gradle ni SDK Google : outils des dépôts Ubuntu, API Android 14 de Maven Central.
#   sudo apt-get install aapt apksigner zipalign dalvik-exchange openjdk-21-jdk-headless
#   CLE=/chemin/jeux.p12 CLE_MDP=/chemin/mot-de-passe.txt android/construire.sh
# La clé n'est PAS dans le dépôt (public). Sans la même clé, Android refuse la mise à jour d'une appli déjà installée.
# Monter versionCode et versionName dans AndroidManifest.xml à chaque nouvelle version.
set -euo pipefail
cd "$(dirname "$0")"
: "${CLE:?chemin de la clé de signature}" "${CLE_MDP:?fichier contenant le mot de passe}"
V=14-robolectric-10818077
API="${API:-$HOME/.cache/android-all-$V.jar}"
if [ ! -f "$API" ]; then
  mkdir -p "$(dirname "$API")"
  curl -fL -o "$API.tmp" "https://repo1.maven.org/maven2/org/robolectric/android-all/$V/android-all-$V.jar"
  echo "94b1490a891e9be559aa35c87cd8a0c163f32d83  $API.tmp" | sha1sum -c -
  mv "$API.tmp" "$API"
fi
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
mkdir "$T/classes"
javac --release 8 -Xlint:-options -encoding UTF-8 -cp "$API" -d "$T/classes" src/io/github/borisdavid/jeux/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$T/classes.dex" "$T/classes"
aapt package -f -M AndroidManifest.xml -S res -I "$API" -F "$T/brut.apk"
(cd "$T" && aapt add brut.apk classes.dex >/dev/null)
zipalign -f -p 4 "$T/brut.apk" "$T/aligne.apk"
mkdir -p ../appli
apksigner sign --ks "$CLE" --ks-type PKCS12 --ks-pass "file:$CLE_MDP" --v1-signing-enabled false --out "$T/fini.apk" "$T/aligne.apk"
mv "$T/fini.apk" ../appli/jeux-de-soiree.apk
apksigner verify --verbose ../appli/jeux-de-soiree.apk
ls -l ../appli/jeux-de-soiree.apk
