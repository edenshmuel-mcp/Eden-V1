import {
  buildBookingWhatsAppMessage,
  getBookingNotificationGate,
  isProductionNotificationOrigin,
  normalizeWhatsAppPhone,
  sendGreenApiMessage,
} from "./green-api.ts";

const assertEquals = (actual: unknown, expected: unknown, message: string) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${message}: expected ${JSON.stringify(expected)}, received ${
        JSON.stringify(actual)
      }`,
    );
  }
};

Deno.test("Green API stays disabled unless explicitly enabled", () => {
  assertEquals(
    getBookingNotificationGate({
      enabledValue: "false",
      activeFromValue: "2026-09-01T10:00:00+03:00",
      appointmentCreatedAt: "2026-09-01T11:00:00+03:00",
    }),
    "disabled",
    "disabled flag must block notifications",
  );
});

Deno.test("appointments created before activation and demo appointments are skipped", () => {
  assertEquals(
    getBookingNotificationGate({
      enabledValue: "true",
      activeFromValue: "2026-09-01T10:00:00+03:00",
      appointmentCreatedAt: "2026-09-01T09:59:59+03:00",
    }),
    "before_activation",
    "old appointments must never be backfilled",
  );
  assertEquals(
    getBookingNotificationGate({
      enabledValue: "true",
      activeFromValue: "2026-09-01T10:00:00+03:00",
      appointmentCreatedAt: "2026-09-01T11:00:00+03:00",
      appointmentNotes: "DEMO_MASTER_TOR_2026_08",
    }),
    "demo_skipped",
    "demo appointments must never notify",
  );
});

Deno.test("only appointments created after activation are eligible", () => {
  assertEquals(
    getBookingNotificationGate({
      enabledValue: "true",
      activeFromValue: "2026-09-01T10:00:00+03:00",
      appointmentCreatedAt: "2026-09-01T10:00:00+03:00",
    }),
    "before_activation",
    "activation boundary itself must not trigger a notification",
  );
  assertEquals(
    getBookingNotificationGate({
      enabledValue: "true",
      activeFromValue: "2026-09-01T10:00:00+03:00",
      appointmentCreatedAt: "2026-09-01T10:00:00.001+03:00",
    }),
    "eligible",
    "only appointments created after activation are eligible",
  );
});

Deno.test("Israeli phones are normalized without leaking credentials", () => {
  assertEquals(
    normalizeWhatsAppPhone("050-123-4567"),
    "972501234567",
    "local mobile",
  );
  assertEquals(
    normalizeWhatsAppPhone("+972 50 123 4567"),
    "972501234567",
    "international mobile",
  );
  assertEquals(
    normalizeWhatsAppPhone("03-1234567"),
    null,
    "non-mobile numbers are rejected",
  );
});

Deno.test("booking message contains service, price and secure action links", () => {
  const message = buildBookingWhatsAppMessage({
    customerName: "לקוח בדיקה",
    staffName: "איש צוות",
    serviceName: "שירות",
    startsAt: "2026-09-02T07:00:00.000Z",
    priceAgorot: 10000,
    confirmationUrl: "https://example.invalid/confirm-token",
    cancellationUrl: "https://example.invalid/cancel-token",
  });
  for (
    const expected of [
      "לקוח בדיקה",
      "איש צוות",
      "שירות",
      "100",
      "confirm-token",
      "cancel-token",
    ]
  ) {
    if (!message.includes(expected)) {
      throw new Error(`message is missing ${expected}`);
    }
  }
});

Deno.test("Green API request is mocked and sends exactly once", async () => {
  let calls = 0;
  const result = await sendGreenApiMessage({
    apiBaseUrl: "https://api.green-api.com",
    instanceId: "test-instance",
    apiToken: "test-token",
    phone: "0501234567",
    message: "test",
    fetcher: async () => {
      calls += 1;
      return new Response(JSON.stringify({ idMessage: "mock-message" }), {
        status: 200,
      });
    },
  });
  assertEquals(calls, 1, "mock request count");
  assertEquals(
    result,
    { status: "sent", providerMessageId: "mock-message" },
    "mock result",
  );
});

Deno.test("WhatsApp notifications are isolated to the configured Production origin", () => {
  assertEquals(
    isProductionNotificationOrigin(
      "https://mastertor-ten.vercel.app",
      "https://mastertor-ten.vercel.app/#customer-home",
    ),
    true,
    "Production origin is eligible",
  );
  assertEquals(
    isProductionNotificationOrigin(
      "https://mastertor-git-demo-eden-shmuel.vercel.app",
      "https://mastertor-ten.vercel.app",
    ),
    false,
    "Preview origin must never send real notifications",
  );
});
