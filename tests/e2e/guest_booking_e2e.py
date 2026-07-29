import json
import os
import time
from pathlib import Path

from playwright.sync_api import (
    Browser,
    Page,
    TimeoutError as PlaywrightTimeoutError,
    expect,
    sync_playwright,
)


ROOT = Path(__file__).resolve().parents[2]
BASE_URL = os.environ.get("MASTERTOR_BASE_URL", "http://127.0.0.1:3010")
ARTIFACTS = ROOT / "artifacts" / "e2e"


def read_public_env() -> dict[str, str]:
    values: dict[str, str] = {}
    for line in (ROOT / ".env.local").read_text(encoding="utf-8").splitlines():
        if not line or line.lstrip().startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"')
    return values


def unique_button(page: Page, name: str):
    locator = page.get_by_role("button", name=name, exact=True)
    assert locator.count() == 1, f"Expected one button named {name!r}"
    return locator


def choose_first_available_slot(page: Page) -> tuple[str, str]:
    date_buttons = page.locator(".date-strip button")
    date_count = date_buttons.count()
    assert date_count > 0, "No date choices rendered"

    for index in range(date_count):
        date_button = date_buttons.nth(index)
        date_value = date_button.get_attribute("data-value")
        date_button.click()

        loading = page.get_by_text("בודק זמינות תורים בזמן אמת...", exact=True)
        if loading.count() == 1:
            loading.wait_for(state="hidden", timeout=15_000)

        available = page.locator('button[aria-label$=", פנוי להזמנה"]')
        if available.count() == 0:
            continue

        slot = available.nth(0)
        aria_label = slot.get_attribute("aria-label") or ""
        slot_time = aria_label.split(",", 1)[0]
        slot.click()

        selected_date = page.locator("#booking-date").input_value()
        assert selected_date
        return selected_date if not date_value else selected_date, slot_time

    raise AssertionError("No available appointment slot found in the rendered range")


def book_guest(
    browser: Browser,
    viewport: dict[str, int],
    label: str,
    full_name: str,
    phone: str,
) -> dict:
    context = browser.new_context(
        viewport=viewport,
        locale="he-IL",
        timezone_id="Asia/Jerusalem",
        accept_downloads=True,
    )
    page = context.new_page()
    booking_exchange: dict[str, object] = {}
    console_errors: list[str] = []
    page.on(
        "console",
        lambda message: console_errors.append(message.text)
        if message.type == "error"
        else None,
    )

    def capture_booking_response(response):
        if "/functions/v1/create-guest-appointment" not in response.url:
            return
        booking_exchange["status"] = response.status
        booking_exchange["request"] = response.request.post_data_json
        try:
            booking_exchange["response"] = response.json()
        except Exception:
            booking_exchange["response"] = {}

    page.on("response", capture_booking_response)
    page.goto(BASE_URL, wait_until="networkidle")

    assert page.get_by_role("button", name="Google", exact=True).count() == 0
    assert page.get_by_role("button", name="Apple", exact=True).count() == 0
    unique_button(page, "המשך כאורח לקביעת תור").click()

    page.get_by_role("heading", name="בחירת מעצב שיער", exact=True).wait_for()
    staff_cards = page.locator(".staff-selection-card")
    try:
        staff_cards.nth(0).wait_for(state="visible", timeout=15_000)
    except PlaywrightTimeoutError:
        print(
            json.dumps(
                {
                    "catalogFailureText": page.locator("main").inner_text(),
                    "consoleErrors": console_errors,
                },
                ensure_ascii=False,
                indent=2,
            )
        )
        raise
    staff_cards.nth(0).click()
    staff_continue = unique_button(page, "המשך לבחירת שירות")
    expect(staff_continue).to_be_enabled(timeout=10_000)
    staff_continue.click()

    gender = page.get_by_role("button", name="גברים / ילדים")
    assert gender.count() == 1
    gender.click()
    unique_button(page, "המשך לבחירת שירות").click()

    page.get_by_role("heading", name="התאמת שירות סלוני", exact=True).wait_for()
    services = page.locator(".service-card-grid button")
    assert services.count() > 0
    services.nth(0).click()
    unique_button(page, "המשך לבחירת תאריך").click()

    selected_date, selected_time = choose_first_available_slot(page)
    unique_button(page, "המשך להזנת פרטים").click()

    page.get_by_label("שם מלא של הלקוח/ה", exact=True).fill(full_name)
    page.get_by_label("מספר טלפון לווטסאפ:", exact=True).fill(phone)
    unique_button(page, "אשר ושמור את התור").click()

    try:
        page.get_by_role("heading", name="התור נקבע בהצלחה!", exact=True).wait_for(
            timeout=20_000
        )
    except PlaywrightTimeoutError:
        print(
            json.dumps(
                {
                    "bookingFailure": label,
                    "exchange": booking_exchange,
                    "visibleText": page.locator("main").inner_text(),
                    "consoleErrors": console_errors,
                },
                ensure_ascii=False,
                indent=2,
            )
        )
        raise
    assert booking_exchange.get("status") == 201, booking_exchange
    payload = booking_exchange.get("response")
    assert isinstance(payload, dict) and payload.get("appointment")

    appointment = payload["appointment"]
    assert appointment["customerName"] == full_name
    assert appointment["customerPhone"].replace("-", "") == phone.replace("-", "")
    assert appointment["status"] == "confirmed"

    google_link = page.get_by_role("link", name="הוסף ל־Google Calendar", exact=True)
    assert google_link.count() == 1
    assert (google_link.get_attribute("href") or "").startswith(
        "https://calendar.google.com/"
    )
    assert unique_button(page, "הורד ליומן Apple / ICS").is_enabled()
    with page.expect_download(timeout=10_000) as download_info:
        unique_button(page, "הורד ליומן Apple / ICS").click()
    calendar_download = download_info.value
    calendar_path = ARTIFACTS / f"{label}-appointment.ics"
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    calendar_download.save_as(calendar_path)
    calendar_contents = calendar_path.read_text(encoding="utf-8")
    assert "BEGIN:VCALENDAR" in calendar_contents
    assert "BEGIN:VEVENT" in calendar_contents

    assert page.evaluate(
        "document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"
    ), "Horizontal overflow detected"
    assert not console_errors, f"Browser console errors: {console_errors}"

    screenshot_path = ARTIFACTS / f"{label}-success.png"
    page.screenshot(path=str(screenshot_path), full_page=True)

    result = {
        "label": label,
        "appointment": appointment,
        "request": booking_exchange["request"],
        "notification": payload.get("notification"),
        "selectedDate": selected_date,
        "selectedTime": selected_time,
        "screenshot": str(screenshot_path),
    }
    context.close()
    return result


def assert_overlap_is_blocked(
    browser: Browser,
    public_env: dict[str, str],
    booking: dict,
) -> dict:
    context = browser.new_context(
        locale="he-IL",
        timezone_id="Asia/Jerusalem",
        extra_http_headers={"Origin": BASE_URL},
    )
    request_body = dict(booking["request"])
    request_body["fullName"] = "בדיקת חפיפה"
    request_body["phone"] = "050-555-0199"

    supabase_url = public_env["VITE_SUPABASE_URL"]
    publishable_key = public_env["VITE_SUPABASE_PUBLISHABLE_KEY"]
    response = context.request.post(
        f"{supabase_url}/functions/v1/create-guest-appointment",
        headers={
            "apikey": publishable_key,
            "Authorization": f"Bearer {publishable_key}",
            "Content-Type": "application/json",
        },
        data=request_body,
    )
    body = response.json()
    assert response.status == 409, (response.status, body)
    assert body.get("error") == "slot_unavailable", body
    context.close()
    return {"status": response.status, "error": body["error"]}


def main() -> None:
    public_env = read_public_env()
    required = {"VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY"}
    missing = required.difference(public_env)
    assert not missing, f"Missing public environment variables: {sorted(missing)}"

    stamp = int(time.time())
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        desktop = book_guest(
            browser,
            {"width": 1440, "height": 1000},
            "desktop",
            f"בדיקת דסקטופ {stamp}",
            "050-555-0101",
        )
        overlap = assert_overlap_is_blocked(browser, public_env, desktop)
        mobile = book_guest(
            browser,
            {"width": 390, "height": 844},
            "mobile",
            f"בדיקת מובייל {stamp}",
            "050-555-0102",
        )
        browser.close()

    print(
        json.dumps(
            {
                "baseUrl": BASE_URL,
                "desktopAppointmentId": desktop["appointment"]["id"],
                "desktopSlot": desktop["appointment"]["startsAt"],
                "desktopNotification": desktop["notification"],
                "mobileAppointmentId": mobile["appointment"]["id"],
                "mobileSlot": mobile["appointment"]["startsAt"],
                "mobileNotification": mobile["notification"],
                "overlap": overlap,
                "screenshots": [desktop["screenshot"], mobile["screenshot"]],
            },
            ensure_ascii=False,
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
