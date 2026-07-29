/**
 * Version 3 compatibility shim.
 *
 * The original browser-side Green API credentials were removed intentionally.
 * Restoring this backup keeps the booking flow usable, but WhatsApp delivery
 * remains disabled until it is implemented through a server-side integration.
 */
export async function sendWhatsAppMessage(
  _phone: string,
  _message: string,
): Promise<boolean> {
  console.warn(
    "WhatsApp delivery is disabled: configure a server-side provider integration.",
  );
  return false;
}
