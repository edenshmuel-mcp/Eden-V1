import React from "react";
import { CalendarPlus, CalendarRange, Pencil, Trash2 } from "lucide-react";
import {
  cancelAppointment,
  getAvailableSlots,
  getVisibleAppointments,
  rescheduleAppointment,
  type AvailableSlot,
} from "../../services/appointments";
import {
  buildGoogleCalendarUrl,
  downloadAppointmentIcs,
} from "../../services/calendar";
import { getBookingCatalog } from "../../services/catalog";
import { getPublicErrorMessage } from "../../services/errors";
import {
  formatJerusalemDate,
  formatJerusalemTime,
  getJerusalemDateInputValue,
} from "../../lib/datetime";
import type { AppointmentView, BookingCatalog } from "../../types/backend";

export default function CustomerAppointments() {
  const [appointments, setAppointments] = React.useState<AppointmentView[]>([]);
  const [catalog, setCatalog] = React.useState<BookingCatalog | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [actionId, setActionId] = React.useState("");
  const [editingId, setEditingId] = React.useState("");
  const [rescheduleDate, setRescheduleDate] = React.useState("");
  const [slots, setSlots] = React.useState<AvailableSlot[]>([]);
  const [selectedStartsAt, setSelectedStartsAt] = React.useState("");
  const [pendingCancelId, setPendingCancelId] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nextAppointments, nextCatalog] = await Promise.all([
        getVisibleAppointments(),
        getBookingCatalog(),
      ]);
      setAppointments(
        nextAppointments.filter(
          (appointment) =>
            new Date(appointment.endsAt) >= new Date() &&
            appointment.status !== "cancelled",
        ),
      );
      setCatalog(nextCatalog);
    } catch (loadError) {
      setError(getPublicErrorMessage(loadError, "לא הצלחנו לטעון את התורים שלך."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const loadSlots = async (appointment: AppointmentView, date: string) => {
    setRescheduleDate(date);
    setSelectedStartsAt("");
    setSlots([]);
    if (!date) return;
    try {
      setSlots(
        await getAvailableSlots({
          branchId: appointment.branchId,
          staffId: appointment.staffId,
          serviceId: appointment.serviceId,
          optionIds: appointment.optionIds,
          localDate: date,
        }),
      );
    } catch (slotError) {
      setError(getPublicErrorMessage(slotError, "לא הצלחנו לטעון שעות חלופיות."));
    }
  };

  const handleCancel = async () => {
    const appointmentId = pendingCancelId;
    if (!appointmentId) return;

    setActionId(appointmentId);
    setError("");
    try {
      await cancelAppointment(appointmentId, "בוטל על ידי הלקוח");
      setPendingCancelId("");
      await load();
    } catch (cancelError) {
      setError(getPublicErrorMessage(cancelError, "לא הצלחנו לבטל את התור."));
    } finally {
      setActionId("");
    }
  };

  const handleReschedule = async (appointment: AppointmentView) => {
    if (!selectedStartsAt) return;
    setActionId(appointment.id);
    setError("");
    try {
      await rescheduleAppointment(
        appointment.id,
        selectedStartsAt,
        appointment.optionIds,
      );
      setEditingId("");
      await load();
    } catch (rescheduleError) {
      setError(
        getPublicErrorMessage(rescheduleError, "לא הצלחנו לשנות את מועד התור."),
      );
    } finally {
      setActionId("");
    }
  };

  if (loading) {
    return (
      <section className="next-appointment">
        <p>טוען את התורים שלך...</p>
      </section>
    );
  }

  if (!appointments.length && !error) return null;

  const businessDetails = {
    businessName: catalog?.business.name || "מאסטר-תור",
    address: catalog?.branch.address || "",
    phone: catalog?.branch.phone || "",
  };

  return (
    <section className="next-appointment" aria-labelledby="customer-appointments-title">
      <div className="next-appointment__heading">
        <span className="eyebrow">הביקורים הבאים</span>
        <h2 id="customer-appointments-title">התורים שלך</h2>
      </div>

      {error && (
        <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="space-y-4">
        {appointments.map((appointment) => (
          <article key={appointment.id} className="next-appointment__card">
            <span className="next-appointment__icon" aria-hidden="true">
              <CalendarRange />
            </span>
            <div className="min-w-0 flex-1">
              <strong>
                {formatJerusalemDate(appointment.startsAt)} ·{" "}
                {formatJerusalemTime(appointment.startsAt)}
              </strong>
              <p>
                {appointment.serviceName} עם {appointment.staffName}
              </p>

              {editingId === appointment.id && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    min={getJerusalemDateInputValue(new Date().toISOString())}
                    value={rescheduleDate}
                    onChange={(event) => loadSlots(appointment, event.target.value)}
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm"
                  />
                  <select
                    value={selectedStartsAt}
                    onChange={(event) => setSelectedStartsAt(event.target.value)}
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">בחר שעה</option>
                    {slots.map((slot) => (
                      <option key={slot.startsAt} value={slot.startsAt}>
                        {slot.time}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedStartsAt || actionId === appointment.id}
                    onClick={() => handleReschedule(appointment)}
                    className="rounded-xl bg-brand-purple px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    שמירת מועד חדש
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingId((current) =>
                    current === appointment.id ? "" : appointment.id,
                  );
                  setRescheduleDate("");
                  setSlots([]);
                  setSelectedStartsAt("");
                }}
                className="icon-action"
                title="שינוי מועד"
                aria-label="שינוי מועד"
              >
                <Pencil />
              </button>
              <a
                href={buildGoogleCalendarUrl(appointment, businessDetails)}
                target="_blank"
                rel="noreferrer"
                className="icon-action"
                title="הוספה ל-Google Calendar"
                aria-label="הוספה ל-Google Calendar"
              >
                <CalendarPlus />
              </a>
              <button
                type="button"
                onClick={() => downloadAppointmentIcs(appointment, businessDetails)}
                className="icon-action"
                title="הורדת קובץ ליומן"
                aria-label="הורדת קובץ ליומן"
              >
                ICS
              </button>
              <button
                type="button"
                disabled={actionId === appointment.id}
                onClick={() => setPendingCancelId(appointment.id)}
                className="icon-action icon-action--danger"
                title="ביטול תור"
                aria-label="ביטול תור"
              >
                <Trash2 />
              </button>
            </div>
          </article>
        ))}
      </div>

      {pendingCancelId && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target && !actionId) {
              setPendingCancelId("");
            }
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="cancel-appointment-title"
            aria-describedby="cancel-appointment-description"
            className="w-full max-w-md rounded-3xl border border-white/20 bg-white p-6 text-right shadow-2xl"
          >
            <div className="mb-5 flex items-start gap-4">
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600"
                aria-hidden="true"
              >
                <Trash2 />
              </span>
              <div>
                <h3
                  id="cancel-appointment-title"
                  className="text-xl font-bold text-gray-950"
                >
                  לבטל את התור?
                </h3>
                <p
                  id="cancel-appointment-description"
                  className="mt-2 text-sm leading-6 text-gray-600"
                >
                  לאחר האישור התור יסומן כמבוטל והשעה תשתחרר מיד להזמנות
                  אחרות.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={Boolean(actionId)}
                onClick={() => setPendingCancelId("")}
                className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-bold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
              >
                חזרה
              </button>
              <button
                type="button"
                disabled={Boolean(actionId)}
                onClick={handleCancel}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-50"
              >
                {actionId ? "מבטלים את התור..." : "אישור ביטול התור"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
