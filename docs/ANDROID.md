# ProTrack as an Android app (trial)

The same web app, wrapped with Capacitor, so it can read the phone's daily steps. In a browser nothing changes.

**Building** needs a JDK 21 and the Android SDK (platform 37). On the owner's Mac both are in `~/develop/android-tools`; run `. ~/develop/android-tools/env.sh` first:
```
npm ci
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
```
The file is `android/app/build/outputs/apk/debug/app-debug.apk`.

- Steps: `android/app/src/main/java/il/co/protrackil/app/StepsPlugin.java` (Google's Recording API on mobile: the phone's own
  step sensor, no Google account, no Google Fit, no Health Connect). One system question: physical activity.
- Counting starts at the moment of connecting; there are no steps from before it. Play services keeps up to ten days, and ProTrack keeps 14.
  Steps from a watch are not included. The phone needs Google Play services.
- The screens and the saving are block `v88` in `src/main.js`, shared with the iPhone app (see `IPHONE.md`).
- `@capgo/capacitor-health` is left out of Android on purpose (`includePlugins` in `capacitor.config.json`): it would ask for every health type.
- The trial file is signed with the debug key of the computer that built it. A file built elsewhere installs only after removing the old app.
  A real release needs a permanent key, kept as a secret and never in this public repository.
- Same known gaps as the iPhone app: no push notifications, no Google sign-in, and the worker (AI, WhatsApp) does not accept calls from inside the app yet.
