export type BookingNotificationGate = {
  enabledValue?: string | null;
  activeFromValue?: string | null;
  appointmentCreatedAt: string;
  appointmentNotes?: string | null;
};

export type GreenApiSendInput = {
  apiBaseUrl: string;
  instanceId: string;
  apiToken: string;
  phone: string;
  message: string;
  fetcher?: typeof fetch;
};

export const DEMO_DATA_MARKER = "DEMO_MASTER_TOR_2026_08";

export const normalizeWhatsAppPhone = (value: string) => {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `972${digits.slice(1)}`;
  return /^9725\d{8}$/.test(digits) ? digits : null;
};

export const getBookingNotificationGate = ({
  enabledValue,
  activeFromValue,
  appointmentCreatedAt,
  appointmentNotes,
}: BookingNotificationGate) => {
  if (enabledValue?.trim().toLowerCase() !== "true") return "disabled" as const;
  if (!activeFromValue?.trim()) return "not_configured" as const;
  if (appointmentNotes?.includes(DEMO_DATA_MARKER)) {
    return "demo_skipped" as const;
  }

  const activeFrom = Date.parse(activeFromValue);
  const createdAt = Date.parse(appointmentCreatedAt);
  if (Number.isNaN(activeFrom) || Number.isNaN(createdAt)) {
    return "not_configured" as const;
  }
  if (createdAt <= activeFrom) return "before_activation" as const;
  return "eligible" as const;
};

export const isProductionNotificationOrigin = (
  requestOrigin: string,
  appUrlValue?: string | null,
) => {
  if (!appUrlValue?.trim()) return false;
  try {
    const appUrl = new URL(appUrlValue);
    return appUrl.protocol === "https:" && appUrl.origin === requestOrigin;
  } catch {
    return false;
  }
};

export const buildBookingWhatsAppMessage = (input: {
  customerName: string;
  staffName: string;
  serviceName: string;
  startsAt: string;
  priceAgorot: number;
  confirmationUrl: string;
  cancellationUrl: string;
}) => {
  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    throw new Error("invalid_appointment_timestamp");
  }

  const date = new Intl.DateTimeFormat("he-IL", {
    timeZone: "Asia/Jerusalem",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(startsAt);
  const time = new Intl.DateTimeFormat("he-IL", {
    timeZone: "Asia/Jerusalem",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(startsAt);
  const price = new Intl.NumberFormat("he-IL", {
    style: "currency",
    currency: "ILS",
    maximumFractionDigits: 0,
  }).format(input.priceAgorot / 100);

  return [
    `שלום ${input.customerName},`,
    "",
    `התור שלך אצל ${input.staffName} נקבע ל־${date} בשעה ${time}.`,
    "",
    `שירות: ${input.serviceName}`,
    "",
    `מחיר: ${price}`,
    "",
    "לאישור הגעה:",
    input.confirmationUrl,
    "",
    "לביטול התור:",
    input.cancellationUrl,
    "",
    "מתן אלון מספרה",
  ].join("\n");
};

export const sendGreenApiMessage = async ({
  apiBaseUrl,
  instanceId,
  apiToken,
  phone,
  message,
  fetcher = fetch,
}: GreenApiSendInput) => {
  const normalizedPhone = normalizeWhatsAppPhone(phone);
  if (!normalizedPhone) return { status: "invalid_phone" as const };

  const baseUrl = apiBaseUrl.trim().replace(/\/$/, "");
  const endpoint = `${baseUrl}/waInstance${
    encodeURIComponent(instanceId)
  }/sendMessage/${encodeURIComponent(apiToken)}`;
  try {
    const response = await fetcher(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chatId: `${normalizedPhone}@c.us`, message }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) {
      return { status: "failed" as const, httpStatus: response.status };
    }
    const payload = await response.json().catch(() => ({})) as {
      idMessage?: unknown;
    };
    return {
      status: "sent" as const,
      providerMessageId: typeof payload.idMessage === "string"
        ? payload.idMessage
        : null,
    };
  } catch {
    return { status: "failed" as const };
  }
};

export const randomActionToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
};

export const sha256Hex = async (value: string) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};
