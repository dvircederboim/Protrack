# ProTrack as an iPhone app (trial)

The same web app, wrapped with Capacitor, so it can read the phone's daily steps from Apple Health.
In a browser nothing changes: steps are typed by hand.

```
npm ci
npm run build && npx cap sync ios
open ios/App/App.xcodeproj
```
In Xcode: App > Signing & Capabilities > choose your team, connect the iPhone, Run.

- Steps code: block `v88` in `src/main.js`; `stepsSave` / `stepsDelete` / `loadTraineeData` in `src/store.js`.
- Stored in `users/{uid}/health/steps` (daily numbers of the last 14 days). Covered by the existing rules: the trainee writes, the linked coach reads.
- Steps are read while the app is open and each time it comes back to the front, not in the background.
- Known gaps: no push notifications, no Google sign-in, and the worker (AI, WhatsApp) does not accept calls from inside the app yet. For Android see `ANDROID.md`.
