# 00 — גילוי תשתיות

עודכן: 18.12.2026. הבדיקות היו קריאה בלבד.

## מה נבדק ומה נמצא

| מקור | מה נבדק | ממצא |
|---|---|---|
| מאגר `Protrack` | `AGENTS.md`, `CLAUDE.md`, רשימת קבצים בשורש, טריגרים של workflows | אפליקציית אימון אונליין בעברית (PWA, JavaScript ללא framework, Vite). אחסון ואימות: Firebase (Auth, Firestore, Storage). התראות: Cloudflare Worker (`worker/`). אתר חי ב-GitHub Pages; **כל push ל-`main` מפרסם את האתר**. Workflows: בדיקת build על PR ל-`main`, פריסה על push ל-`main`, פריסת worker כשמשתנה `worker/`. |
| קוד Protrack (קריאה בלבד, באישור הבעלים 18.12.2026) | `src/`, `worker/`, `landing/`, כללי Firestore/Storage, workflows | ראו "ממצאי קוד" למטה. |
| כללי הבעלים (`AGENTS.md`) | — | אין מיזוג ל-`main` ללא אישור; עבודה בענף `claude/<נושא>`; סקיצה ואישור לפני כל שינוי נראה; **אסור Base44**; **אסור לשדרג את Firebase ל-Blaze**; אין להמציא נתונים; עברית בלבד. |
| רשימת מאגרי GitHub בחשבון | שמות בלבד | `Protrack`, `-Protrack-Landing-page`, `finance-web`, `car-share`, `car-share-1`. מאגרי car-share אינם חלק מחדר הבקרה. |
| Base44 | רשימת אפליקציות | קיימת אפליקציה "ProTrack אימונים", אך לפי כללי הבעלים אין להשתמש ב-Base44. לא נפתחה. |
| Vercel | צוותים ופרויקטים | צוות אחד, 0 פרויקטים. |
| סביבת הפיתוח (קונטיינר ענן זמני) | גרסאות כלים | Node 22, PostgreSQL 16, Redis 7, Docker — **לפיתוח ובדיקות בלבד**, לא תשתית ייצור. |

## ממצאי קוד (קריאה בלבד)
| נושא | ממצא | משמעות לחדר הבקרה |
|---|---|---|
| Cloudflare | Worker קיים `protrack-push` (כתובת workers.dev), עם Durable Objects מבוססי SQLite (`Timer`, `Foods`) ו-Workers AI. נפרס מ-GitHub Actions עם סודות `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`. | חשבון Cloudflare פעיל ותהליך פריסה קיים. חדר הבקרה יהיה Worker **נפרד** ולא ייגע ב-`protrack-push`. |
| פריסת האתר | push ל-`main` בונה עם Vite ומפרסם ל-GitHub Pages, ול-Firebase Hosting אם מוגדר סוד. Vite בונה רק מ-`index.html` / `src` / `public`. | תיקיית `control-center/` אינה נכנסת לבנייה. |
| Firebase | Auth, Firestore, Storage. כללי Firestore: כל משתמש רואה רק את `users/{uid}`; מאמן קורא נתוני מתאמן מקושר. | נתוני מתאמנים הם מרחב "לקוחות" (§9). חדר הבקרה לא יקרא אותם ללא אישור ייעודי ולא יכתוב אליהם. |
| ממשקים חיצוניים בקוד | Google Calendar (OAuth בדפדפן), Open Food Facts, USDA FoodData, קישור WhatsApp (`wa.me`), קישור ל-Green Invoice | אין חיבור שרת ל-WhatsApp או לחשבוניות; קיימים רק קישורים. |
| אנליטיקס | **לא נמצא** כלי מדידה (Google Analytics, Pixel וכו׳) לא באפליקציה ולא בדף הנחיתה. | למנתח האתר ולמנתח האפליקציה **אין כרגע מקור נתונים**. ראו D-18. |
| דף הנחיתה (`landing/`) | פרויקט סטטי נפרד, עם עורך ויזואלי שעובד דרך GitHub API (`?edit=1`) ו-assistant. | מקור אפשרי לנתוני תוכן. לא נבדק לעומק. |

## מסקנות
1. אין כיום שרת, מסד נתונים רלציוני או תור עבור חדר הבקרה. יש להקים אותם (D-02).
2. פרויקט Firebase של Protrack פועל ללא Blaze, ולכן אין בו Cloud Functions. חדר הבקרה צריך שרת API ותור משלו.
3. **הוחלט: Cloudflare** (D-02). Durable Objects עם SQLite כבר עובדים בחשבון.
4. חדר הבקרה ישב ב-`control-center/` כתיקייה עצמאית. הוא לא ייכלל בבניית האתר ובפריסה שלו, כדי ש-push ל-`main` לא יפרוס אותו בטעות ולא ישבור את האתר.
5. הפרדת נתונים: מומלצים מסד נתונים וחשבונות שירות נפרדים מנתוני המתאמנים ב-Firebase (§9, §15.6).

## מה לא נבדק, ולמה
| פריט | סיבה |
|---|---|
| נתוני Firestore בפועל, חשבון Cloudflare (תוכנית, מגבלות) | אושרה קריאת קוד בלבד, לא גישה לנתונים או לחשבונות |
| חשבונות טלפוניה, WhatsApp, רשתות חברתיות | אין חיבור; מחייב אישור |
| מחירי API, תנאי שימוש, גרסאות מודלים | יש לאמת ממקור רשמי בעת ההחלטה; לא הוזנו מהזיכרון |
| האם מנוי Claude קיים מכסה שימוש API | §3: אין להניח; ממתין לאימות (D-05) |
