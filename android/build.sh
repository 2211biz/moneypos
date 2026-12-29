#!/bin/bash
# Uso: SDK_BT=<build-tools> SDK_JAR=<android.jar> KS=<chiave.jks> KS_PASS_FILE=<file password> VC=1 VN=1.0 android/build.sh
set -euo pipefail; cd "$(dirname "$0")"; O=../dist/apk; rm -rf $O; mkdir -p $O/{gen,cls,dex,assets}
cp -r ../dist/web $O/assets/web; rm -f $O/assets/web/sw.js
$SDK_BT/aapt2 compile --dir res -o $O/res.zip
$SDK_BT/aapt2 link -o $O/u.apk -I $SDK_JAR --manifest AndroidManifest.xml --java $O/gen -A $O/assets --min-sdk-version 26 --target-sdk-version 36 --version-code $VC --version-name $VN $O/res.zip
javac -nowarn --release 11 -cp $SDK_JAR -d $O/cls $(find java $O/gen -name '*.java') 2>&1 | grep -v 'Picked up' || true
$SDK_BT/d8 --release --min-api 26 --lib $SDK_JAR --output $O/dex $(find $O/cls -name '*.class')
(cd $O/dex && zip -q ../u.apk classes.dex)
$SDK_BT/zipalign -f -P 16 4 $O/u.apk $O/a.apk
$SDK_BT/apksigner sign --ks $KS --ks-key-alias moneypos --ks-pass file:$KS_PASS_FILE --out ../MoneyPos-$VN.apk $O/a.apk
$SDK_BT/apksigner verify --verbose ../MoneyPos-$VN.apk
