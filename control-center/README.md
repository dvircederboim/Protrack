# Protrack AI Control Center — שלב א׳ (גילוי ותכנון)

סטטוס: **שלב ג׳ בעבודה — המסך העתידני רץ מקומית ומחובר לשרת. 44 בדיקות יחידה ו-41 בדיקות מקצה לקצה עוברות. אין פריסה, לא חובר שום שירות.**

הרצה: `cd control-center && npm install && npm test` · שרת מקומי: `npm run dev` · בדיקה מקצה לקצה: `npm run e2e`
מסמך מקור: "מסמך דרישות והנחיות ל-Claude Code", גרסה 1.1, 17.12.2026.

## מיקום
תיקייה `control-center/` בתוך מאגר Protrack, לפי החלטת הבעלים (D-01, 18.12.2026).
התיקייה עצמאית: אינה נוגעת ב-`src/`, `public/`, `worker/`, בכללי Firebase או ב-workflows, ואינה חלק מבניית האתר.
העבודה נעשית בענף `claude/control-center-docs`; אין מיזוג ל-`main` ללא אישור הבעלים (push ל-`main` מפרסם את האתר).

## תוכן
| מסמך | תוכן |
|---|---|
| [00-infrastructure-discovery.md](docs/00-infrastructure-discovery.md) | מה נבדק בפועל, מה נמצא, ומה לא נבדק ולמה |
| [01-requirements-matrix.md](docs/01-requirements-matrix.md) | מטריצת דרישות: מזהה, מקור בסעיף, שלב, בדיקת קבלה |
| [02-architecture.md](docs/02-architecture.md) | תרשים ארכיטקטורה, רכיבים, זרימת אכיפה |
| [03-permissions-matrix.md](docs/03-permissions-matrix.md) | מטריצת הרשאות לכל סוכן ולכל סוג פעולה |
| [04-work-plan.md](docs/04-work-plan.md) | תוכנית עבודה לפי שלבים א–ח, תנאי כניסה ויציאה |
| [05-acceptance-tests.md](docs/05-acceptance-tests.md) | בדיקות קבלה (§12, §15.8) בפורמט Given/When/Then |
| [06-open-decisions.md](docs/06-open-decisions.md) | רשימת החלטות פתוחות לבעלים, עם מה חוסם מה |
| [07-stage-b-core-report.md](docs/07-stage-b-core-report.md) | דוח שלב ב׳ חלק 1: מה נבנה, תוצאות בדיקות, מגבלות |
| [10-stage-c-hud-report.md](docs/10-stage-c-hud-report.md) | דוח שלב ג׳: המסך העתידני מחובר לשרת |
| [09-stage-b-server-report.md](docs/09-stage-b-server-report.md) | דוח שלב ב׳: שמירת נתונים, שרת, כניסה, בדיקות מקצה לקצה |
| [08-department-manager-role.md](docs/08-department-manager-role.md) | מבנה המחלקות ותפקיד מנהל מחלקה |

סקיצות: https://claude.ai/artifact/3Zi3SxvxRuhwoy7CjuczNo

## מה לא נעשה, במכוון
- מקוד Protrack נקראו רק `AGENTS.md` ו-`CLAUDE.md` (כללי עבודה במאגר). קוד האפליקציה (`src/`) ונתוניה לא נותחו — גישת קריאה לגילוי (D-15) עדיין ממתינה לאישור.
- לא נבחרה טכנולוגיה סופית — התשתית הקיימת שנמצאה אינה מכריעה (ראו מסמך 00).
- לא הוזנו מחירים, מכסות או גרסאות מודל — יש לאמת מול מקור רשמי בעת ההחלטה.
