import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.110.9";
import { sha256Hex } from "../_shared/green-api.ts";

const htmlResponse = (
  title: string,
  message: string,
  status = 200,
  form = "",
) =>
  new Response(
    `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head><body><main><h1>${title}</h1><p>${message}</p>${form}</main></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );

Deno.serve(async (request) => {
  if (request.method !== "GET" && request.method !== "POST") {
    return htmlResponse(
      "הפעולה לא זמינה",
      "יש לפתוח את הקישור מתוך ההודעה.",
      405,
    );
  }

  const url = new URL(request.url);
  let action = url.searchParams.get("action") || "";
  let token = url.searchParams.get("token") || "";
  if (request.method === "POST") {
    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("application/x-www-form-urlencoded")) {
      return htmlResponse(
        "הבקשה אינה תקינה",
        "יש לפתוח מחדש את הקישור מתוך ההודעה.",
        415,
      );
    }
    const body = await request.formData();
    action = typeof body.get("action") === "string"
      ? String(body.get("action"))
      : "";
    token = typeof body.get("token") === "string"
      ? String(body.get("token"))
      : "";
  }
  if (
    !["confirm", "cancel"].includes(action) ||
    !/^[A-Za-z0-9_-]{43}$/.test(token)
  ) {
    return htmlResponse(
      "הקישור אינו תקין",
      "ייתכן שהקישור פג או שכבר נעשה בו שימוש.",
      400,
    );
  }

  if (request.method === "GET") {
    const title = action === "confirm" ? "אישור הגעה" : "ביטול תור";
    const button = action === "confirm" ? "אישור הגעה לתור" : "ביטול התור";
    const form =
      `<form method="post"><input type="hidden" name="action" value="${action}"><input type="hidden" name="token" value="${token}"><button type="submit">${button}</button></form>`;
    return htmlResponse(
      title,
      "יש ללחוץ על הכפתור כדי להשלים את הפעולה.",
      200,
      form,
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return htmlResponse("השירות אינו זמין", "אפשר לנסות שוב מאוחר יותר.", 503);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
  const { error } = await admin.rpc("consume_appointment_action_token", {
    p_token_hash: await sha256Hex(token),
    p_action: action,
  });
  if (error) {
    const safeCode = typeof error.message === "string" ? error.message : "";
    if (safeCode.includes("cancellation_window_closed")) {
      return htmlResponse(
        "לא ניתן לבטל דרך הקישור",
        "מועד הביטול העצמי עבר. ניתן ליצור קשר עם המספרה.",
        409,
      );
    }
    return htmlResponse(
      "הקישור אינו זמין",
      "ייתכן שהקישור פג או שכבר נעשה בו שימוש.",
      400,
    );
  }

  return action === "confirm"
    ? htmlResponse("ההגעה אושרה", "תודה, אישור ההגעה נשמר בהצלחה.")
    : htmlResponse("התור בוטל", "ביטול התור נשמר בהצלחה.");
});
