# ProTrack אימונים

יומן אימונים לטלפון: תוכנית של שלושה אימונים בסבב (א׳ / ג׳ / ה׳), רישום סט אחרי סט, טיימר מנוחה, שיאים אישיים, החלפת תרגילים והוספת תרגילים ידנית, ריצות עם חישוב קצב, משקל גוף, תמונות מעקב וסיכום שבועי עם ייצוא PDF.

האפליקציה היא אתר שאפשר להתקין (PWA): פותחים את הכתובת בטלפון ובוחרים "הוסף למסך הבית". הנתונים נשמרים ב-Firebase, נטענים גם בלי אינטרנט ומסונכרנים כשהחיבור חוזר.

## מבנה

| קובץ | תפקיד |
|---|---|
| `src/main.js` | כל המסכים והלוגיקה |
| `src/store.js` | שכבת הנתונים: Firebase Auth, Firestore, Storage (או localStorage כשאין הגדרות) |
| `src/firebase-config.js` | הגדרות ה-Web App מ-Firebase |
| `src/style.css` | העיצוב |
| `public/` | manifest, service worker ואייקונים להתקנה |
| `public/landing/` | דף הנחיתה למאמני כושר (HTML, תמונות ו-GSAP) |
| `firebase.json` | הגדרות Firebase Hosting וחוקי האבטחה |
| `firestore.rules`, `storage.rules` | חוקי אבטחה: כל משתמש רואה רק את הנתונים שלו |

מבנה הנתונים ב-Firestore:
- `users/{uid}`: הגדרות (זמן מנוחה, מיקום בסבב), קישורי הדרכה, החלפות תרגילים ותרגילים שהוספת
- `users/{uid}/workouts`, `runs`, `weights`, `photos`: רשומה לכל אימון, ריצה, שקילה ותמונה
- תמונות ב-Storage: `users/{uid}/photos/{id}.jpg`

## הקמה (פעם אחת)

1. **Firebase:** ב-console.firebase.google.com צור פרויקט ו-Web App, והדבק את ה-config בקובץ `src/firebase-config.js`.
2. **Authentication:** Build → Authentication → Get started. הפעל את Google ואת Email/Password. ב-Settings → Authorized domains הוסף את `dvircederboim.github.io`.
3. **Firestore:** Build → Firestore Database → Create database (production mode). בלשונית Rules הדבק את התוכן של `firestore.rules` ולחץ Publish.
4. **Storage:** Build → Storage → Get started. בלשונית Rules הדבק את `storage.rules` ולחץ Publish. (בפרויקטים חדשים Storage דורש תוכנית Blaze; בלי זה הכול עובד חוץ מהעלאת תמונות.)
5. **GitHub Pages:** Settings → Pages → Source: **GitHub Actions**. כל push ל-`main` בונה ומפרסם אוטומטית.

הכתובות:
- האפליקציה: https://dvircederboim.github.io/Protrack/
- דף הנחיתה למאמנים: https://dvircederboim.github.io/Protrack/landing/

## Firebase Hosting

`firebase.json` מפרסם את אותה בנייה (`dist`): האפליקציה בכתובת `/` ודף הנחיתה ב-`/landing/`.
כדי שכל push יעלה גם ל-Firebase:
1. במאגר: Settings → Secrets and variables → Actions.
2. בלשונית Variables הוסף `FIREBASE_PROJECT_ID` עם ה-Project ID של הפרויקט.
3. בלשונית Secrets הוסף `FIREBASE_SERVICE_ACCOUNT` עם קובץ ה-JSON של חשבון שירות (Firebase Console → Project settings → Service accounts → Generate new private key).
בלי הסוד הזה הפרסום ל-Firebase פשוט מדולג, ו-GitHub Pages ממשיך לעבוד.

אחרי הפרסום הכתובות יהיו `https://<project-id>.web.app/` ו-`https://<project-id>.web.app/landing/`.

## פיתוח מקומי

```bash
npm install
npm run dev
```

כשהקובץ `firebase-config.js` ריק (`null`), האפליקציה עובדת במצב מקומי ושומרת הכול בדפדפן בלבד.

## מאגר התרגילים

`public/exercises.json` נבנה מתוך [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (רישיון Unlicense, רשות הציבור), בלי תרגילי מתיחות, עם קבוצות שריר בעברית. התמונות נטענות ישירות מהמאגר.
