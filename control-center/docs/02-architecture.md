# 02 — ארכיטקטורה

סטטוס: **הצעה**. הטכנולוגיות הן ברירת מחדל מוצעת (§3), לא תשתית שנבדקה. בחירה סופית: D-02.

## תרשים רכיבים

```mermaid
flowchart TB
  Owner([בעלים])
  subgraph UI[חדר בקרה — Next.js, RTL]
    Dash[דשבורד / מסכים]
    Chat[צ׳אט עם המנהל]
  end
  subgraph Channels[ערוצים — שלב ז׳, לאחר אישור]
    WA[WhatsApp]
    Tel[טלפוניה +972]
  end
  Owner --> UI
  Owner -.-> Channels

  subgraph API[שרת API]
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
    Q[(תור עמיד\nBullMQ/Redis או pg-boss)]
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

  DB[(PostgreSQL\nמרחבים: אישי / עסקי / לקוחות)]
  Audit[(יומן ביקורת\nappend-only + hash chain)]
  Store[(אחסון תוצרים\nchecksum + גרסה)]
  Vault[(כספת סודות)]
  API --- DB
  Gate --> Audit
  W --- Store
  Adapters --- Vault
  Backup[גיבוי מוצפן + בדיקת שחזור] --- DB & Store & Audit
```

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
| תור | התחלה עם `pg-boss` על PostgreSQL; מעבר ל-BullMQ אם נדרש | רכיב תשתית אחד פחות, טרנזקציה משותפת עם תקציב ו-idempotency |
| יומן | טבלת `events` עם `prev_hash`; הרשאת INSERT בלבד לתפקיד האפליקציה | עמידות לשינוי (R-012) |
| פעולה חיצונית | רישום "יוצא" לפני שליחה, "הושלם/נכשל" אחרי; קריסה בין השניים → `unknown` → הסלמה, ללא retry | R-023 |
| סימולציה | הסביבה בוחרת מתאם (registry); בסביבת test/sim מתאמים חיים אינם נרשמים כלל | הוכחה מבנית ש-sim לא יכול לפרסם (AT-26) |
| שעון | שירות שעון מוזרק, להרצת דוחות ותזמונים בשעון מדומה | AT-15 |
| n8n | רק לאוטומציות דטרמיניסטיות, וגם הן דרך ה-Gate | §3 |

## מבנה מאגר מוצע (לאחר החלטה D-01)
```
apps/web          Next.js — חדר הבקרה
apps/worker       עובדי תור
packages/core     policy gate, approvals, budget, state machines (ללא תלות ב-IO)
packages/db       סכמה + מיגרציות
packages/models   שכבת מודלים + ספק דמה
packages/adapters מתאמים (mock / live)
tests/acceptance  בדיקות קבלה AT-xx
```
