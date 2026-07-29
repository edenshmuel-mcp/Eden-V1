# מאסטר־תור

מערכת תורים בעברית למספרה, עם זרימת הזמנה מותאמת למובייל, יומן ניהול ו־Backend
אמיתי ב־Supabase.

## מה עובד

- הזמנת תור כאורח או כמשתמש מחובר.
- חישוב זמינות, מחיר ומשך בצד השרת.
- מניעת חפיפות אטומית במסד הנתונים.
- ניהול תורים: יצירה, שינוי מועד, ביטול ושינוי סטטוס.
- שעות עבודה, הפסקות וחסימות.
- RLS לפי לקוח, עובד, מנהל ובעל עסק.
- הוספה ל־Google Calendar והורדת קובץ ICS.
- הודעת WhatsApp אופציונלית מ־Edge Function בלבד.
- ממשק RTL רספונסיבי לדסקטופ ולמובייל.

פרויקט Supabase המחובר הוא `mastertor-prod` באזור Frankfurt
(`bzulureiwidzpdxegbzz`). הפרויקט הישן ב־Seoul אינו בשימוש.

## הרצה מקומית

דרישות: Node.js 20 ומעלה.

```powershell
npm.cmd install
Copy-Item .env.example .env.local
npm.cmd run dev
```

יש לעדכן ב־`.env.local` רק ערכים ציבוריים:

```dotenv
VITE_SUPABASE_URL="https://PROJECT_REF.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_..."
VITE_APP_URL="http://localhost:3000"
VITE_ENABLE_GOOGLE_AUTH="false"
VITE_ENABLE_APPLE_AUTH="false"
VITE_ENABLE_WHATSAPP_NOTIFICATIONS="false"
```

אסור להוסיף ל־Vite מפתח `service_role`, סיסמת Database, סודות OAuth או פרטי
Green API.

## בדיקות

```powershell
npm.cmd run lint
npm.cmd run build
deno check --config supabase/functions/create-guest-appointment/deno.json supabase/functions/create-guest-appointment/index.ts
deno check --config supabase/functions/invite-staff/deno.json supabase/functions/invite-staff/index.ts
python tests/e2e/guest_booking_e2e.py
```

בדיקות Database/RLS נמצאות ב־
`supabase/tests/database/backend_core_v1.test.sql` וכוללות 23 תרחישים.

## מבנה

- `src/` — Frontend ושכבות הגישה ל־Supabase.
- `supabase/migrations/` — סכמת המסד, RLS, RPCs ו־seed.
- `supabase/functions/` — הזמנת תור ושליחת הזמנת עובד.
- `supabase/tests/` — בדיקות pgTAP למסד ול־RLS.
- `tests/e2e/` — בדיקת דפדפן מלאה בדסקטופ ובמובייל.
- `docs/BACKEND_CORE_V1.md` — תיעוד Backend, הרשאות והגדרות.
- `vercel.json` — הגדרת Vercel וכותרות אבטחה.

## הגדרות חיצוניות

Google ו־Apple Login מוסתרים כל עוד אין credentials. WhatsApp נשאר כבוי כל עוד
לא הוגדרו ב־Supabase Edge Function Secrets:

```dotenv
GREEN_API_ID_INSTANCE=""
GREEN_API_TOKEN_INSTANCE=""
GREEN_API_BASE_URL="https://api.green-api.com"
```

כשל WhatsApp אינו מבטל תור שנשמר. פרטים נוספים נמצאים ב־
[`docs/BACKEND_CORE_V1.md`](docs/BACKEND_CORE_V1.md).
