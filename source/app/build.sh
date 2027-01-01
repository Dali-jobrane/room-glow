set -e; cd /home/claude/app; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS; J=/usr/share/java/com.android.android-23.jar; rm -rf out; mkdir -p out/c out/t; cp ../rg/dist/room-glow.js assets/panel.js
javac -encoding UTF-8 -source 8 -target 8 -nowarn -Xlint:-options -bootclasspath $J -d out/c src/tn/roomglow/panel/*.java
javac -d out/t src/tn/roomglow/panel/Schedule.java src/tn/roomglow/panel/StripCode.java test/*.java && java -cp out/t tn.roomglow.panel.T && java -cp out/t tn.roomglow.panel.S
dalvik-exchange --dex --min-sdk-version=21 --output=out/classes.dex out/c
aapt package -f -M AndroidManifest.xml -S res -A assets -I $J -F out/a.apk; (cd out && aapt add a.apk classes.dex >/dev/null); zipalign -f 4 out/a.apk out/b.apk
[ -f key.jks ] || { head -c 18 /dev/urandom | base64 > key.pass; chmod 600 key.pass; keytool -genkeypair -keystore key.jks -storepass:file key.pass -alias k -keyalg RSA -keysize 2048 -validity 12000 -dname "CN=Room Glow" 2>/dev/null; }
apksigner sign --ks key.jks --ks-pass file:key.pass --min-sdk-version 21 --out room-glow.apk out/b.apk; apksigner verify -v --min-sdk-version 21 room-glow.apk | head -4; aapt dump badging room-glow.apk | grep -E "^package|sdk|target|perm|launch"; unzip -l room-glow.apk | grep -E "dex|panel|update"; ls -la room-glow.apk
