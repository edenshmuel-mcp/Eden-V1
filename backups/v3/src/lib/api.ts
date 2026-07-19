/**
 * Green API integration for sending WhatsApp confirmation messages.
 */

const ID_INSTANCE = "7107659101";
const API_TOKEN = "e993c239a25f4341a92ce00b312e583ab24b08357e534bd191";

export async function sendWhatsAppMessage(phoneNumber: string, text: string): Promise<boolean> {
  try {
    // 1. Clean up phone number (remove spaces, hyphens and other symbols)
    let cleanPhone = phoneNumber.replace(/[^0-9+]/g, "");

    // Handle leading "+" or country codes, but specifically convert Israeli leading '0' to '972'
    if (cleanPhone.startsWith("0")) {
      cleanPhone = "972" + cleanPhone.substring(1);
    } else if (cleanPhone.startsWith("+")) {
      cleanPhone = cleanPhone.substring(1);
    }

    // Append @c.us for chatId required by Green API
    const chatId = `${cleanPhone}@c.us`;

    // 2. Perform POST request to Green API
    const url = `https://api.green-api.com/waInstance${ID_INSTANCE}/sendMessage/${API_TOKEN}`;
    
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chatId: chatId,
        message: text,
      }),
    });

    if (!response.ok) {
      console.error("Failed to send WhatsApp message via Green API status:", response.status);
      return false;
    }

    const data = await response.json();
    console.log("Green API message sent successfully:", data);
    return true;
  } catch (error) {
    console.error("Error sending WhatsApp message:", error);
    return false;
  }
}
