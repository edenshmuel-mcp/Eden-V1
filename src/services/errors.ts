const errorMessages: Record<string, string> = {
  supabase_not_configured: "חיבור Supabase עדיין לא הוגדר בסביבת היישום.",
  session_expired: "החיבור לחשבון פג. יש להתחבר מחדש.",
  invalid_phone: "מספר הטלפון אינו תקין.",
  invalid_full_name: "יש להזין שם מלא תקין.",
  invalid_service_options: "אפשרויות השירות שנבחרו אינן תקינות.",
  service_not_available_for_staff: "השירות אינו זמין אצל העובד שנבחר.",
  minimum_advance_not_met: "לא ניתן לקבוע תור בהתראה קצרה כל כך.",
  maximum_advance_exceeded: "התאריך רחוק מעבר לטווח ההזמנה האפשרי.",
  outside_working_hours: "השעה מחוץ לשעות העבודה.",
  staff_unavailable: "העובד אינו זמין בשעה שנבחרה.",
  block_overlaps_appointment: "לא ניתן לחסום שעה שבה כבר קיים תור פעיל.",
  slot_unavailable: "השעה נתפסה בינתיים. יש לבחור שעה אחרת.",
  appointment_in_past: "לא ניתן לקבוע תור בעבר.",
  customer_identity_conflict:
    "מספר הטלפון כבר משויך לחשבון אחר. אפשר להזמין כאורח או לפנות לעסק.",
  too_many_booking_attempts:
    "בוצעו יותר מדי ניסיונות הזמנה. יש להמתין כמה דקות ולנסות שוב.",
  permission_denied: "אין לך הרשאה לבצע את הפעולה.",
  appointment_not_editable: "לא ניתן עוד לשנות את התור הזה.",
  cancellation_window_closed:
    "חלון הביטול או השינוי נסגר. יש ליצור קשר ישירות עם העסק.",
  invalid_status_transition: "שינוי הסטטוס המבוקש אינו אפשרי בשלב הזה.",
  email_rate_limited: "נשלחו יותר מדי הזמנות אימייל. יש להמתין ולנסות שוב.",
  staff_invite_failed: "לא הצלחנו ליצור את חשבון העובד או לשלוח את ההזמנה.",
  staff_creation_failed: "לא הצלחנו ליצור את חשבון העובד.",
  staff_auth_creation_failed:
    "לא הצלחנו ליצור את חשבון ההתחברות לעובד. אפשר לנסות שוב.",
  invalid_staff_payload: "פרטי העובד אינם תקינים.",
  invalid_staff_name: "יש להזין שם עובד תקין.",
  invalid_staff_gender: "נא לבחור מגדר תקין לצורך התאמת תמונת הפרופיל.",
  invalid_staff_bio: "התיאור המקצועי אינו תקין או ארוך מ־160 תווים.",
  invalid_staff_profile: "פרופיל העובד לא נמצא.",
  invalid_working_day: "יום העבודה שנבחר אינו תקין.",
  duplicate_working_day: "אותו יום עבודה הוגדר יותר מפעם אחת.",
  invalid_working_hours_range: "שעת הסיום חייבת להיות מאוחרת משעת ההתחלה.",
  pin_not_unique: "קוד הכניסה כבר נמצא בשימוש בעסק. יש לבחור קוד אחר.",
  cannot_change_owner: "לא ניתן לשנות את תפקיד בעל העסק דרך הזמנת עובד.",
  cannot_deactivate_self: "לא ניתן להשבית את המשתמש המחובר.",
  cannot_deactivate_owner: "לא ניתן להשבית בעל עסק דרך פעולה זו.",
  staff_already_inactive: "איש הצוות כבר אינו פעיל.",
  request_not_allowed: "הבקשה נחסמה מטעמי אבטחה.",
  invalid_pin: "קוד ה־PIN אינו נכון.",
  too_many_pin_attempts:
    "בוצעו יותר מדי ניסיונות PIN. יש להמתין 15 דקות ולנסות שוב.",
  pin_login_unavailable:
    "כניסת ה־PIN אינה זמינה כרגע. אפשר להתחבר באמצעות אימייל וסיסמה.",
  guest_booking_disabled: "הזמנה כאורח אינה זמינה כרגע. יש להתחבר לחשבון.",
  booking_failed: "לא הצלחנו לשמור את התור. אפשר לנסות שוב.",
};

export function getPublicErrorMessage(error: unknown, fallback = "אירעה שגיאה. אפשר לנסות שוב.") {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error && "message" in error
        ? String((error as { message: unknown }).message)
        : String(error || "");

  return errorMessages[message] || fallback;
}

export function throwIfError(error: { message?: string } | null) {
  if (error) {
    throw new Error(error.message || "backend_error");
  }
}
