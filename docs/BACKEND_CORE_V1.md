# מאסטר־תור — Backend Core V1

## מצב נוכחי

Backend Core V1 פרוס ומחובר לפרויקט:

- Project: `mastertor-prod`
- Project ref: `bzulureiwidzpdxegbzz`
- Region: `eu-central-1` — Central EU (Frankfurt)
- Organization: `eden`

הפרויקט הישן `eden_v2` ב־Seoul לא שונה. כל שמונת ה־migrations הוחלו ב־Frankfurt,
שתי ה־Edge Functions פרוסות, משתני ה־Edge המקומיים הוגדרו, וה־Frontend המקומי
מחובר באמצעות publishable key בלבד.

## ארכיטקטורה

- React/Vite משתמש רק ב־Supabase publishable key.
- כל מחיר, משך, הרשאה וזמינות מחושבים מחדש ב־PostgreSQL.
- הזמנת אורח עוברת דרך `create-guest-appointment` עם rate limit ו־service role
  שנשאר ב־Edge Runtime בלבד.
- אותה Edge Function מטפלת גם בהזמנה של משתמש מחובר, אבל מאמתת את ה־Bearer
  token ומבצעת את ה־RPC בהרשאת המשתמש ולא באמצעות service role.
- לאחר שמירת תור היא מנסה לשלוח WhatsApp דרך Green API רק אם הוגדרו secrets.
  כשל בשליחה נרשם בלוג ומוחזר כסטטוס התראה, בלי לבטל את התור.
- הזמנת עובד עוברת דרך `invite-staff`; רק `owner` מאומת רשאי להזמין, והשיוך
  לטבלאות העסק מתבצע בטרנזקציה במסד.
- תפקידי העסק נשמרים ב־`business_memberships`. `user_metadata` משמש רק לשם
  תצוגה; הוא אינו מקור להרשאה. Edge Function מעדכנת גם `app_metadata` לעובדים
  מוזמנים, אך RLS נשען על הטבלה כדי לא להסתמך על JWT ישן.
- תאריכים נשמרים ב־UTC ומומרים ל־`Asia/Jerusalem`.
- exclusion constraint על `staff_id + tstzrange` מונע חפיפות גם בין בקשות
  מקבילות.

## Migrations

לפי סדר ההרצה:

1. `20260728122956_backend_core_v1.sql` — schema, enums, constraints, indexes,
   auth/status triggers.
2. `20260728123031_backend_core_api.sql` — quote/availability helpers וכל RPC
   התורים.
3. `20260728123035_backend_core_rls.sql` — grants, RLS policies והרשאות RPC.
4. `20260728123903_seed_mastertor_core.sql` — העסק, הסניף, מתן, נאור, שירותים,
   אפשרויות ושעות עבודה.
5. `20260728130152_invite_staff_backend.sql` — provision אטומי לעובד מוזמן.
6. `20260728131355_booking_security_hardening.sql` — rate limit להזמנות אורח.
7. `20260728210220_advisor_hardening.sql` — הסרת אינדקס GiST כפול והעברת
   `btree_gist` לסכמת `extensions`.
8. `20260729103600_fix_staff_time_off_rls.sql` — קריאת חסימות לעובד דרך
   helper מאובטח, בלי לחשוף `staff_profiles.user_id` ללקוח.

הטבלאות:

`profiles`, `businesses`, `branches`, `business_memberships`,
`staff_profiles`, `service_categories`, `services`,
`service_option_groups`, `service_options`, `staff_services`,
`booking_settings`, `staff_working_hours`, `staff_time_off`, `customers`,
`appointments`, `appointment_status_history`.

טבלאות אבטחה פרטיות:

`private.staff_pin_credentials`, `private.guest_booking_rate_limits`.

## מטריצת גישה

| משאב | anon | customer | staff | manager | owner |
|---|---|---|---|---|---|
| קטלוג פעיל וזמינות | קריאה | קריאה | קריאה | קריאה/ניהול | קריאה/ניהול |
| customers | אין | הרשומה שלו | לקוחות של תורים משויכים | כל העסק | כל העסק |
| appointments | אין | תורים שלו | תורים משויכים | כל העסק | כל העסק |
| שעות וחסימות | זמינות בלבד דרך RPC | זמינות בלבד | קריאת שלו | ניהול | ניהול |
| חברויות ותפקידים | אין | שלו בלבד אם קיימת | שלו | קריאה | ניהול |
| הזמנת אורח | Edge בלבד | Edge בלבד | Edge בלבד | Edge בלבד | Edge בלבד |
| הזמנת צוות | אין | אין | אין | אין | Edge בלבד |

PIN הוא שכבת נוחות לאחר Session פעיל בלבד. הוא אינו יוצר Session ואינו עוקף
RLS.

## פעולות Backend

- `get_available_slots`
- `get_my_staff_id`
- `get_business_staff_roster`
- `create_authenticated_appointment`
- `create_guest_appointment` — service role בלבד
- `admin_create_appointment`
- `reschedule_appointment`
- `cancel_appointment`
- `set_appointment_status`
- `set_staff_pin`
- `verify_staff_pin`
- `provision_invited_staff` — service role בלבד
- `consume_guest_booking_rate_limit` — service role בלבד

Edge Functions:

- `create-guest-appointment`
- `invite-staff`

## משתני סביבה

בדפדפן בלבד:

```dotenv
VITE_SUPABASE_URL=https://PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_APP_URL=https://APP_DOMAIN
VITE_ENABLE_GOOGLE_AUTH=false
VITE_ENABLE_APPLE_AUTH=false
VITE_ENABLE_WHATSAPP_NOTIFICATIONS=false
```

Edge Function secrets:

```dotenv
APP_ALLOWED_ORIGINS=https://APP_DOMAIN
APP_URL=https://APP_DOMAIN
GREEN_API_ID_INSTANCE=
GREEN_API_TOKEN_INSTANCE=
GREEN_API_BASE_URL=https://api.green-api.com
```

`SUPABASE_URL` ו־`SUPABASE_SERVICE_ROLE_KEY` מוזרקים אוטומטית ל־Edge Runtime.
אין להעתיק אותם ל־Vite, ל־Git או לקוד לקוח.

## מצב הפריסה

- local project ref: `bzulureiwidzpdxegbzz` (בקובץ מקומי מוחרג מ־Git).
- `create-guest-appointment`: פרוס, `verify_jwt=false`.
- `invite-staff`: פרוס, `verify_jwt=false`.
- `APP_ALLOWED_ORIGINS`: localhost/127.0.0.1 בפורטים 3000 ו־3010.
- `APP_URL`: `http://localhost:3000`.
- Site URL: `http://localhost:3000`.
- Redirect URLs: localhost/127.0.0.1 בפורטים 3000 ו־3010.
- פרויקט Vercel `mastertor` קושר מקומית, `vercel.json` וכותרות האבטחה מוכנים,
  ומשתני ה־Production הציבוריים הוגדרו. כתובת חיצונית דורשת השלמת העלאת
  Preview ועדכון ה־origin/redirect לאותה כתובת.

שתי הפונקציות מוגדרות `verify_jwt=false` בשער Supabase כי כל אחת מבצעת אימות
מותאם בתוך הקוד: הזמנת אורח מוגבלת לפי origin, payload ו־rate limit; הזמנת
עובד דורשת Bearer Session, מאמתת אותו באמצעות `auth.getUser` ובודקת membership
פעיל מסוג `owner`. הגדרת ה־Dashboard נקראת `Verify JWT with legacy secret`
ומציינת במפורש שהיא מקבלת JWT שנחתם במפתח ה־legacy בלבד וממליצה להשאיר אותה
כבויה כאשר האימות מבוצע בקוד. לכן זהו צורך טכני אמיתי ולא עקיפה של הרשאות.

## Auth והגדרות ידניות

1. לאחר בחירת דומיין Production, להחליף את `APP_URL`,
   `APP_ALLOWED_ORIGINS`, Site URL ו־Redirect URLs מערכי localhost לדומיין.
2. להשאיר Email/password פעיל ולהגדיר Custom SMTP לפני Production.
3. Google: ליצור OAuth Client, ולהוסיף את callback של Supabase:
   `https://bzulureiwidzpdxegbzz.supabase.co/auth/v1/callback`.
4. Apple: ליצור Services ID, key ו־return URL זהה לפי מדריך Supabase.
5. להירשם בפרויקט עם `nadavb234@gmail.com`. ה־auth trigger
   ייצור profile ו־membership מסוג `owner`.
6. לעדכן את פרטי העסק ב־seed/טבלת `businesses`: טלפון, כתובת ואימייל שירות.
7. לבטל ולסובב אצל Green API את הטוקן שהיה בקוד הישן.
8. להפעלת WhatsApp לספק `GREEN_API_ID_INSTANCE` ו־
   `GREEN_API_TOKEN_INSTANCE` כ־Edge Function Secrets בלבד.

אם Google/Apple עדיין לא הוגדרו, Email/password ואורח ממשיכים לעבוד.

## בדיקות

בדיקות המסד נמצאות ב־
`supabase/tests/database/backend_core_v1.test.sql` וכוללות RLS, anon, תפקידים,
חפיפה חלקית, ביטול שמשחרר שעה, מחיר שרת, שעות עבודה, הפסקה, DST ו־rate limit.

```powershell
npx.cmd supabase start
npx.cmd supabase db reset
npx.cmd supabase test db
npx.cmd supabase db lint --local
npm.cmd run lint
npm.cmd run build
deno check --config supabase/functions/create-guest-appointment/deno.json supabase/functions/create-guest-appointment/index.ts
deno check --config supabase/functions/invite-staff/deno.json supabase/functions/invite-staff/index.ts
```

תוצאות האימות על `mastertor-prod`:

- pgTAP Database/RLS: ‏23/23 עברו.
- E2E: הזמנת אורח בדסקטופ ובמובייל, שמירה אמיתית, Google Calendar, הורדת ICS,
  RTL ללא גלילה אופקית ומניעת חפיפה עברו.
- Admin UI: התור הוזז מ־09:00 ל־10:00, בוטל דרך חלון האישור ונעלם; כל משבצות
  10:00 חזרו להציג “+ קבע תור”. משתמש ותורי הבדיקה נמחקו בסיום.
- Edge endpoints: שתי הפונקציות החיות החזירו תשובות validation מהשרת.
- TypeScript: עבר.
- Production build: עבר.
- Deno check לשתי הפונקציות: עבר.
- Security Advisor: ‏0 errors, ‏12 warnings, ‏0 info.
- Performance Advisor: ‏0 errors, ‏11 warnings, ‏14 info.

11 מאזהרות ה־Security הן עבור RPCs מסוג `SECURITY DEFINER`: פונקציית זמינות
ציבורית אחת ופונקציות למשתמש מחובר שמבצעות טרנזקציות, חישוב מחיר/משך ובדיקות
הרשאה מפורשות. לכל 24 פונקציות ה־definer בסכמות `public`/`private` יש
`search_path` קבוע; רק פונקציית הזמינות ניתנת ל־anon. האזהרה ה־12 היא
`Leaked Password Protection Disabled`, הגדרת Auth שאינה נדרשת לזרימת האורח
אך מומלץ להפעיל לפני שימוש נרחב בסיסמאות.

11 אזהרות ה־Performance הן על policies נפרדים לקריאה ציבורית ולניהול מאומת
ב־11 טבלאות קטלוג/הגדרות. הן יוצרות בדיקה נוספת בלבד ואינן תקלה בזרימת
ההדגמה. האינדקס הכפול והרחבת `btree_gist` בסכמת `public` תוקנו.

## אבטחה ותפעול

- ה־Green API הוסר מהקוד הפעיל ומה־bundle. יש לבטל/לסובב אצל הספק את המפתח
  שהיה קיים בעבר.
- אין הרשאת קריאה ל־anon עבור `customers` או `appointments`.
- מזהי Auth של עובדים אינם חשופים בקטלוג הציבורי.
- הזדהות לקוח לפי טלפון אינה יכולה לקשר לחשבון רשומה עם אימייל שונה.
- Google Calendar נפתח בקישור לקוח; ICS נוצר מקומית ללא מפתח חיצוני.
- WhatsApp, SMS, Push, סליקה, waitlist וסנכרון יומן דו־כיווני נדחו לשלב הבא.
