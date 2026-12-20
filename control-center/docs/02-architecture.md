# 02 — ארכיטקטורה

סטטוס: **הצעה**. פלטפורמה הוחלטה: **Cloudflare** (D-02). מגבלות ומחירים של כל רכיב טרם אומתו.

## תרשים רכיבים

```mermaid
flowchart TB
  Owner([בעלים])
  subgraph UI[חדר בקרה — RTL]
    Dash[דשבורד / מסכים]
    Chat[צ׳אט עם המנהל]
  end
  subgraph Channels[ערוצים — שלב ז׳, לאחר אישור]
    WA[WhatsApp]
    Tel[טלפוניה +972]
  end
  Owner --> UI
  Owner -.-> Channels

  subgraph API[Worker: protrack-control]
    Auth[אימות בעלים]
    Gate{{"Policy Gate\nכל קריאת כלי עוברת כאן"}}
    Appr[שירות אישורים]
    Pol[שירות מדיניות]
    Bud[שירות תקציב\nreserve → commit]
    Kill[עצירת חירום / מצבי סוכן]
  end
  UI --> Auth --> API
  Channels -.-> Auth

  subgraph Orchestr[מנוע תזמור]
    Q[(תור עמיד\nQueues / Durable Object)]
    W[עובדי משימות\ncheckpoints]
    Mgr[מנהל ראשי]
    Agents[סוכני פיילוט]
  end
  API --> Q --> W
  W --> Mgr & Agents
  Mgr & Agents -- "בקשת כלי" --> Gate
  Gate --> Pol & Appr & Bud & Kill

  subgraph Models[שכבת מודלים מתחלפת]
    Fake[ספק דמה — סימולציה/בדיקות]
    Claude[Claude API]
  end
  Gate -- "מאושר בלבד" --> Models

  subgraph Adapters[מתאמי שירותים]
    Mock[מתאמי דמה]
    Live[מתאמים חיים — כבויים עד אישור]
  end
  Gate -- "מאושר בלבד" --> Adapters

  DB[(D1\nמרחבים: אישי / עסקי / לקוחות)]
  Audit[(יומן ביקורת\nappend-only + hash chain)]
  Store[(אחסון תוצרים\nchecksum + גרסה)]
  Vault[(כספת סודות)]
  API --- DB
  Gate --> Audit
  W --- Store
  Adapters --- Vault
  Backup[גיבוי מוצפן + בדיקת שחזור] --- DB & Store & Audit
```

## מיפוי לרכיבי Cloudflare
| רכיב לוגי | רכיב Cloudflare | הערה |
|---|---|---|
| ממשק ניהול | Pages / Static Assets של Worker | RTL, נגיש לנייד |
| שרת API + Policy Gate | Worker נפרד, למשל `protrack-control` | לא משתף קוד או bindings עם `protrack-push` |
| מסד נתונים | SQLite של ה-Durable Object (במקום D1, ראו מסמך 09) | ממשק סינכרוני ששומר על אטומיות; D1 אפשרי לגיבוי ודוחות |
| תקציב, עצירת חירום, נעילות | Durable Object אחד לכל תחום תקציב | Durable Object מעבד בקשות אחת-אחת, ולכן הזמנת תקציב אטומית בלי מרוץ (AT-06) |
| תור משימות | Queues, או תור בתוך Durable Object אם Queues אינו זמין בתוכנית | טרם אומת |
| זרימות ארוכות + checkpoints | Workflows או Durable Object עם alarms | טרם אומת |
| תוצרים | R2 | checksum + גרסה |
| דוחות מתוזמנים | Cron Triggers, שעה לפי Asia/Jerusalem מחושבת בקוד | AT-30 |
| סודות | Worker Secrets (`wrangler secret`) | לא בקוד ולא בהנחיות מודל |
| יומן ביקורת | טבלת D1, INSERT בלבד דרך ה-Gate + שרשרת hash | AT-22 |
| גיבוי | D1 Time Travel + ייצוא מוצפן ל-R2 | נדרש לאמת שמירה ושחזור; D-09 |
| סביבות | dev / staging / prod כ-environments נפרדים ב-wrangler, עם D1, R2 וסודות נפרדים | §15.6 |
| מודלים | Claude API דרך שכבת מודלים, וספק דמה לבדיקות | Workers AI קיים בחשבון; לא יקבל נתונים ללא הרשאה (R-050) |

## עקרון מרכזי: Policy Gate
המודל **מציע** פעולה; השרת **מחליט**. כל קריאת כלי (מודל, מתאם חיצוני, כתיבה למסד) נבנית כ-`ActionRequest` ועוברת בסדר קבוע:

1. **עצירה כוללת** פעילה? → חסום.
2. **מצב הסוכן**: כבוי/מושהה → חסום. סימולציה → מנותב רק למתאמי דמה.
3. **מדיניות** (גרסה נוכחית של הסוכן): הפעולה ב-`denied` או לא ב-`allowed` → חסום (ברירת מחדל).
4. **אישור**: אם נדרש — מחפשים אישור בתוקף ש-`action_hash` שלו זהה ל-hash הקנוני של הבקשה הנוכחית. אין התאמה / פג / נדחה → יצירת בקשת אישור ועצירה.
5. **תקציב**: הזמנת עלות צפויה בטרנזקציה (`SELECT … FOR UPDATE` על מונה התקציב). לא מספיק → חסום + התראה.
6. **Idempotency**: אם קיימת תוצאה לאותו מפתח → מוחזרת התוצאה, ללא ביצוע חוזר.
7. ביצוע → רישום תוצאה (`success` / `failed` / `unknown`), עלות בפועל, אירוע ביומן.

שלבים 1–6 נבדקים שוב בכל חידוש משימה (R-004).

## החלטות עיצוב
| נושא | הצעה | נימוק |
|---|---|---|
| `action_hash` | SHA-256 על JSON קנוני של {פעולה, יעד, פרמטרים, גרסת תוצר, גרסת סוכן} | כל שינוי מהותי מבטל אישור אוטומטית (R-007) |
| תור | Cloudflare Queues או Durable Object; idempotency ב-D1 עם מפתח ייחודי | ללא Redis |
| יומן | טבלת `events` עם `prev_hash`; הרשאת INSERT בלבד לתפקיד האפליקציה | עמידות לשינוי (R-012) |
| פעולה חיצונית | רישום "יוצא" לפני שליחה, "הושלם/נכשל" אחרי; קריסה בין השניים → `unknown` → הסלמה, ללא retry | R-023 |
| סימולציה | הסביבה בוחרת מתאם (registry); בסביבת test/sim מתאמים חיים אינם נרשמים כלל | הוכחה מבנית ש-sim לא יכול לפרסם (AT-26) |
| שעון | שירות שעון מוזרק, להרצת דוחות ותזמונים בשעון מדומה | AT-15 |
| n8n | רק לאוטומציות דטרמיניסטיות, וגם הן דרך ה-Gate | §3 |

## מבנה מוצע בתוך `control-center/`
```
apps/web          ממשק חדר הבקרה
apps/worker       Worker: API, Gate, תור, cron
packages/core     policy gate, approvals, budget, state machines (ללא תלות ב-IO)
packages/db       סכמה + מיגרציות
packages/models   שכבת מודלים + ספק דמה
packages/adapters מתאמים (mock / live)
tests/acceptance  בדיקות קבלה AT-xx
```
