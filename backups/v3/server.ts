import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

// Interfaces / Database Schema
export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  isVip: boolean;
  createdAt: string; // ISO date
}

export interface Appointment {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  staffId: string; // "matan" | "naor"
  staffName: string;
  serviceId: string; // m1, m2, ft1, ft2...
  serviceName: string;
  price: number; // calculated dynamically
  duration: number; // in minutes (calculated dynamically)
  date: string; // format YYYY-MM-DD
  time: string; // format HH:MM
  status: "pending" | "approved" | "completed";
  isWaitlist: boolean;
  warnDuplicity: boolean; // Indicates duplicate appointments for warning flag (⚠️)
  isDummy?: boolean; // Indicates dummy appointment (errand/break)
  createdAt: string;
}

export interface Staff {
  id: string;
  name: string;
  accessCode: string;
  role: "admin" | "staff" | "SUPER_ADMIN";
}

// In-Memory Database (mocking production relational DB)
let customers: Customer[] = [
  { id: "c1", fullName: "עדן שמואל", phone: "0501234567", email: "eden.shmuel@gmail.com", isVip: true, createdAt: "2026-06-01T10:00:00.000Z" },
  { id: "c2", fullName: "מיכל כהן", phone: "0529876543", email: "michal.cohen@gmail.com", isVip: false, createdAt: "2026-06-15T15:24:00.000Z" },
  { id: "c3", fullName: "דניאל לוי", phone: "0545558899", email: "daniel.levi@gmail.com", isVip: false, createdAt: "2026-06-21T08:12:00.000Z" },
  { id: "c4", fullName: "יובל אברהם", phone: "0536661122", email: "yuval.avraham@gmail.com", isVip: true, createdAt: "2026-06-20T11:45:00.000Z" },
];

let appointments: Appointment[] = [
  // Historical appointments (Completed - "הושלם" matching status "completed")
  {
    id: "a1",
    customerId: "c1",
    customerName: "עדן שמואל",
    customerPhone: "0501234567",
    staffId: "matan",
    staffName: "מתן אלון",
    serviceId: "m1",
    serviceName: "תספורת מבוגר",
    price: 100,
    duration: 30,
    date: "2026-06-10",
    time: "10:00",
    status: "completed",
    isWaitlist: false,
    warnDuplicity: false,
    createdAt: "2026-06-09T18:00:00.000Z"
  },
  {
    id: "a2",
    customerId: "c2",
    customerName: "מיכל כהן",
    customerPhone: "0529876543",
    staffId: "naor",
    staffName: "נאור עזרן",
    serviceId: "ft3",
    serviceName: "פן פרימיום ועיצוב מלא (חלק, שיער קצר)",
    price: 100,
    duration: 30,
    date: "2026-06-16",
    time: "12:00",
    status: "completed",
    isWaitlist: false,
    warnDuplicity: false,
    createdAt: "2026-06-15T16:00:00.000Z"
  },
  // Active / Approved bookings
  {
    id: "a3",
    customerId: "c3",
    customerName: "דניאל לוי",
    customerPhone: "0545558899",
    staffId: "matan",
    staffName: "מתן אלון",
    serviceId: "m1",
    serviceName: "תספורת מבוגר",
    price: 100,
    duration: 30,
    date: "2026-06-25", // Historical
    time: "09:30",
    status: "approved",
    isWaitlist: false,
    warnDuplicity: false,
    createdAt: "2026-06-21T09:00:00.000Z"
  },
  {
    id: "a4",
    customerId: "c4",
    customerName: "יובל אברהם",
    customerPhone: "0536661122",
    staffId: "matan",
    staffName: "מתן אלון",
    serviceId: "ft1",
    serviceName: "תספורת ועיצוב קצוות (מתולתל, שיער בינוני)",
    price: 210, // 180 + 30 medium addition
    duration: 80, // 50 base + 15 curly + 15 medium
    date: "2026-06-25", // Historical
    time: "11:00",
    status: "pending",
    isWaitlist: false,
    warnDuplicity: false,
    createdAt: "2026-06-20T12:00:00.000Z"
  }
];

const staffList: Staff[] = [
  { id: "matan", name: "מתן אלון", role: "admin", accessCode: "123654" },
  { id: "naor", name: "נאור עזרן", role: "staff", accessCode: "987456" },
  { id: "super_master", name: "עדן (מנהל מערכת ראשי)", role: "SUPER_ADMIN", accessCode: "150588" }
];

export interface DayWorkingHours {
  dayIndex: number; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  dayName: string;
  enabled: boolean;
  startTime: string; // e.g. "09:00"
  endTime: string; // e.g. "18:00"
}

let staffHours: Record<string, DayWorkingHours[]> = {
  matan: [
    { dayIndex: 0, dayName: "ראשון", enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 1, dayName: "שני", enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 2, dayName: "שלישי", enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 3, dayName: "רביעי", enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 4, dayName: "חמישי", enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 5, dayName: "שישי", enabled: false, startTime: "09:00", endTime: "13:00" },
    { dayIndex: 6, dayName: "שבת", enabled: false, startTime: "09:00", endTime: "18:00" }
  ],
  naor: [
    { dayIndex: 0, dayName: "ראשון", enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 1, dayName: "שני", enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 2, dayName: "שלישי", enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 3, dayName: "רביעי", enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 4, dayName: "חמישי", enabled: true, startTime: "09:00", endTime: "18:00" },
    { dayIndex: 5, dayName: "שישי", enabled: false, startTime: "09:00", endTime: "13:00" },
    { dayIndex: 6, dayName: "שבת", enabled: false, startTime: "09:00", endTime: "18:00" }
  ]
};

export function getStaffHours(staffId: string): DayWorkingHours[] {
  if (!staffHours[staffId]) {
    staffHours[staffId] = [
      { dayIndex: 0, dayName: "ראשון", enabled: true, startTime: "09:00", endTime: "18:00" },
      { dayIndex: 1, dayName: "שני", enabled: true, startTime: "09:00", endTime: "18:00" },
      { dayIndex: 2, dayName: "שלישי", enabled: true, startTime: "09:00", endTime: "18:00" },
      { dayIndex: 3, dayName: "רביעי", enabled: true, startTime: "09:00", endTime: "18:00" },
      { dayIndex: 4, dayName: "חמישי", enabled: true, startTime: "09:00", endTime: "18:00" },
      { dayIndex: 5, dayName: "שישי", enabled: false, startTime: "09:00", endTime: "13:00" },
      { dayIndex: 6, dayName: "שבת", enabled: false, startTime: "09:00", endTime: "18:00" }
    ];
  }
  return staffHours[staffId];
}

export interface ServiceCatalog {
  maleServices: any[];
  femaleServiceTypesList: any[];
  combinedServices: any[];
  categories: {
    male: boolean;
    female: boolean;
    combined: boolean;
  };
}

let stylistServices: Record<string, ServiceCatalog> = {
  matan: {
    maleServices: [
      { id: "m1", name: "תספורת מבוגר", duration: "30 דק׳", price: "₪100" },
      { id: "m2", name: "תספורת ילד", duration: "25 דק׳", price: "₪80" },
    ],
    femaleServiceTypesList: [
      { id: "ft1", name: "תספורת ועיצוב קצוות", priceBase: 180, durationBase: 50, desc: "חפיפה מפנקת, מסכה טיפולית, תספורת ועיצוב קצוות" },
      { id: "ft2", name: "צבע או גוונים מעוצבים", priceBase: 250, durationBase: 90, desc: "צביעת שורש, הבזקי אור, בליאג' בהתאמה אישית" },
      { id: "ft3", name: "פן פרימיום ועיצוב מלא", priceBase: 100, durationBase: 40, desc: "חפיפה איכותית, ייבוש מקצועי ופן חלק או מוברש" },
      { id: "ft4", name: "טיפול שיקום והזנה עמוקה", priceBase: 220, durationBase: 65, desc: "שיקום סיב השערה באמפולות לחויות וסגירת קצוות" },
    ],
    combinedServices: [
      { id: "c1", name: "חבילה משולבת - תספורת וצבע", duration: "120 דק׳", price: "₪300" }
    ],
    categories: {
      male: true,
      female: true,
      combined: true
    }
  },
  naor: {
    maleServices: [
      { id: "m1", name: "תספורת מבוגר", duration: "30 דק׳", price: "₪110" },
      { id: "m2", name: "תספורת ילד", duration: "25 דק׳", price: "₪85" },
    ],
    femaleServiceTypesList: [
      { id: "ft1", name: "תספורת ועיצוב קצוות", priceBase: 190, durationBase: 50, desc: "חפיפה מפנקת, מסכה טיפולית, תספורת ועיצוב קצוות" },
      { id: "ft2", name: "צבע או גוונים מעוצבים", priceBase: 260, durationBase: 90, desc: "צביעת שורש, הבזקי אור, בליאג' בהתאמה אישית" },
      { id: "ft3", name: "פן פרימיום ועיצוב מלא", priceBase: 110, durationBase: 40, desc: "חפיפה איכותית, ייבוש מקצועי ופן חלק או מוברש" },
      { id: "ft4", name: "טיפול שיקום והזנה עמוקה", priceBase: 230, durationBase: 65, desc: "שיקום סיב השערה באמפולות לחויות וסגירת קצוות" },
    ],
    combinedServices: [
      { id: "c1", name: "חבילה משולבת - תספורת וצבע", duration: "120 דק׳", price: "₪320" }
    ],
    categories: {
      male: true,
      female: true,
      combined: true
    }
  }
};

function saveServicesToDisk(staffId: string = "matan") {
  const catalog = stylistServices[staffId] || stylistServices["matan"];
  
  const formattedMale = (catalog.maleServices || []).map(s => {
    let p = 100;
    if (typeof s.price === "number") {
      p = s.price;
    } else if (typeof s.price === "string") {
      p = parseInt(s.price.replace(/[^0-9]/g, '')) || 100;
    }
    
    let d = 30;
    if (typeof s.duration === "number") {
      d = s.duration;
    } else if (typeof s.duration === "string") {
      d = parseInt(s.duration.replace(/[^0-9]/g, '')) || 30;
    }
    
    return {
      id: s.id,
      name: s.name,
      price: p,
      duration: d,
      tag: "גברים"
    };
  });

  const formattedFemale = (catalog.femaleServiceTypesList || []).map(s => {
    let p = 180;
    if (typeof s.priceBase === "number") {
      p = s.priceBase;
    } else if (typeof s.priceBase === "string") {
      p = parseInt(s.priceBase.replace(/[^0-9]/g, '')) || 180;
    } else if (typeof s.price === "number") {
      p = s.price;
    } else if (typeof s.price === "string") {
      p = parseInt(s.price.replace(/[^0-9]/g, '')) || 180;
    }

    let d = 50;
    if (typeof s.durationBase === "number") {
      d = s.durationBase;
    } else if (typeof s.durationBase === "string") {
      d = parseInt(s.durationBase.replace(/[^0-9]/g, '')) || 50;
    } else if (typeof s.duration === "number") {
      d = s.duration;
    } else if (typeof s.duration === "string") {
      d = parseInt(s.duration.replace(/[^0-9]/g, '')) || 50;
    }

    return {
      id: s.id,
      name: s.name,
      price: p,
      duration: d,
      tag: "נשים",
      desc: s.desc || s.description || ""
    };
  });

  const fileContent = `export const BOOKING_DATA = {
  men: {
    title: "גברים",
    services: ${JSON.stringify(formattedMale, null, 2)}
  },
  women: {
    title: "נשים",
    generalServices: ${JSON.stringify(formattedFemale, null, 2)}
  }
};
`;
  try {
    fs.writeFileSync(path.join(process.cwd(), "src/data/services.ts"), fileContent, "utf8");
    console.log("Successfully saved updated services to src/data/services.ts on disk.");
  } catch (err) {
    console.error("Failed to write services to disk:", err);
  }
}

const DB_FILE_PATH = path.join(process.cwd(), "src/data/stylist_db.json");

function loadDbFromDisk() {
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const raw = fs.readFileSync(DB_FILE_PATH, "utf8");
      const data = JSON.parse(raw);
      if (data.staffList && Array.isArray(data.staffList)) {
        staffList.length = 0;
        staffList.push(...data.staffList);
      }
      if (data.staffHours) {
        Object.assign(staffHours, data.staffHours);
      }
      if (data.stylistServices) {
        Object.assign(stylistServices, data.stylistServices);
      }
      console.log("Successfully loaded stylist DB from disk.");
    }
  } catch (err) {
    console.error("Failed to load stylist DB from disk:", err);
  }
}

function saveDbToDisk() {
  try {
    const data = {
      staffList,
      staffHours,
      stylistServices
    };
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(data, null, 2), "utf8");
    console.log("Successfully saved stylist DB to disk.");
  } catch (err) {
    console.error("Failed to save stylist DB to disk:", err);
  }
}

// ---------------- BACKGROUND FUNCTIONS / UTILS ----------------

/**
 * Parses time string (HH:MM) and returns numerical minutes from start of day
 */
function parseTimeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Checks if a new appointment overlaps with an existing appointment for the same stylist on the same day.
 */
function isAppointmentOverlapping(
  newTime: string,
  newDuration: number,
  existingApps: Appointment[],
  staffId: string,
  date: string,
  ignoreId?: string
): boolean {
  const newStart = parseTimeToMinutes(newTime);
  const newEnd = newStart + newDuration;

  return existingApps.some(app => {
    if (app.id === ignoreId) return false;
    if (app.date !== date || app.staffId !== staffId || app.isWaitlist) return false;

    const existStart = parseTimeToMinutes(app.time);
    const existEnd = existStart + app.duration;

    // Overlap formula: (startA < endB) && (endA > startB)
    return (newStart < existEnd) && (newEnd > existStart);
  });
}

/**
 * Re-scans all appointments for a given date and customer phone to flag multi-bookings (warnDuplicity = true)
 */
function updateDuplicateWarnings(phone: string, date: string): void {
  const relatedApps = appointments.filter(app => app.customerPhone === phone && app.date === date);
  const hasMultiple = relatedApps.length >= 2;

  appointments = appointments.map(app => {
    if (app.customerPhone === phone && app.date === date) {
      return { ...app, warnDuplicity: hasMultiple };
    }
    return app;
  });
}

// ---------------- EXPORTED API CONTROLLERS ----------------

async function startServer() {
  loadDbFromDisk();
  
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // 1. POST /api/appointments: Creating an appointment
  app.post("/api/appointments", (req, res) => {
    try {
      const {
        fullName,
        phone,
        email,
        staffId,
        serviceId,
        serviceName,
        price, // number or string like "₪100"
        duration, // in minutes or string like "30 דק׳"
        date, // YYYY-MM-DD
        time, // HH:MM
        isWaitlist = false,
        isDummy = false
      } = req.body;

      if (isDummy) {
        if (!staffId || !date || !time) {
          return res.status(400).json({ error: "נא למלא את כל השדות ההכרחיים לחסימה (ספר, תאריך ושעה)" });
        }
      } else {
        if (!fullName || !phone || !staffId || !date || !time) {
          return res.status(400).json({ error: "נא למלא את כל השדות ההכרחיים (שם, טלפון, ספר, תאריך ושעה)" });
        }
      }

      // Safe parse price & duration
      const finalPrice = isDummy ? 0 : (typeof price === "number" ? price : parseInt(String(price).replace(/[^0-9]/g, "")) || 100);
      const finalDuration = typeof duration === "number" ? duration : parseInt(String(duration).replace(/[^0-9]/g, "")) || 30;

      // Find or create customer
      let customer;
      if (isDummy) {
        customer = {
          id: "dummy_cust",
          fullName: fullName || "הפסקה / סידורים",
          phone: "0500000000",
          email: "dummy@tori.co.il",
          isVip: false,
          createdAt: new Date().toISOString()
        };
      } else {
        const cleanPhone = phone.replace(/[^0-9]/g, "");
        customer = customers.find(c => c.phone === cleanPhone);
        if (!customer) {
          customer = {
            id: `c_${Date.now()}`,
            fullName,
            phone: cleanPhone,
            email: email || `${cleanPhone}@tori.co.il`,
            isVip: false,
            createdAt: new Date().toISOString()
          };
          customers.push(customer);
        }
      }

      const stylist = staffList.find(s => s.id === staffId) || staffList[0];

      // Double-check Overlap (if not on waitlist)
      if (!isWaitlist) {
        const overlapping = isAppointmentOverlapping(time, finalDuration, appointments, staffId, date);
        if (overlapping) {
          return res.status(409).json({
            error: "השעה המבוקשת כבר תפוסה אצל הספר שנבחר.",
            overlap: true
          });
        }
      }

      // Generate a new appointment
      const newApp: Appointment = {
        id: `a_${Date.now()}`,
        customerId: customer.id,
        customerName: customer.fullName,
        customerPhone: customer.phone,
        staffId: stylist.id,
        staffName: stylist.name,
        serviceId: isDummy ? "dummy" : (serviceId || "custom"),
        serviceName: isDummy ? "חסימה (הפסקה / סידורים)" : (serviceName || "עיצוב שיער מותאם אישית"),
        price: finalPrice,
        duration: finalDuration,
        date: date,
        time: time,
        status: isWaitlist ? "pending" : "approved",
        isWaitlist: !!isWaitlist,
        warnDuplicity: false,
        isDummy: !!isDummy,
        createdAt: new Date().toISOString()
      };

      appointments.push(newApp);

      if (!isDummy) {
        // Re-evaluate co-booking warnings for that day to activate the ⚠️ red indicator dynamically
        updateDuplicateWarnings(customer.phone, date);
      }

      return res.status(201).json({
        success: true,
        message: "התור נקבע בהצלחה במערכת!",
        appointment: appointments.find(a => a.id === newApp.id)
      });
    } catch (error) {
      console.error("Error creating appointment:", error);
      return res.status(500).json({ error: "שרת נכשל בעיבוד ההזמנה" });
    }
  });

  // 2. GET /api/availability: Fetch staff availability slots dynamically
  app.get("/api/availability", (req, res) => {
    try {
      const { staffId, date, duration } = req.query;

      if (!staffId || !date) {
        return res.status(400).json({ error: "מזהה ספר ותאריך חובה לצורך בדיקת פניות" });
      }

      const requestedDuration = Number(duration) || 30; // default 30 mins

      // Get day of the week in Israel timezone-safe manner
      const [year, month, day] = String(date).split("-").map(Number);
      const dayOfWeek = new Date(year, month - 1, day).getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday

      // Fetch the staff member's working hours roster
      const hoursConfig = getStaffHours(String(staffId));
      const dayConfig = hoursConfig.find(h => h.dayIndex === dayOfWeek);

      const slots: { time: string; available: boolean }[] = [];

      // If the day is disabled for this stylist, return no slots
      if (!dayConfig || !dayConfig.enabled) {
        return res.json({
          date: date,
          staffId: staffId,
          duration: requestedDuration,
          slots: []
        });
      }

      // Timezone-aware date calculations for Israel (Asia/Jerusalem)
      const todayStrIL = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });
      const isPastDay = String(date) < todayStrIL;
      const isToday = String(date) === todayStrIL;

      let nowMinutes = 0;
      if (isToday) {
        const nowIL = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }));
        nowMinutes = nowIL.getHours() * 60 + nowIL.getMinutes();
      }

      const startMin = parseTimeToMinutes(dayConfig.startTime);
      const endMin = parseTimeToMinutes(dayConfig.endTime);

      // Generate intervals of 15 minutes within the stylist's custom working hours
      for (let min = startMin; min < endMin; min += 15) {
        const h = Math.floor(min / 60);
        const m = min % 60;
        const timeStr = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

        // Check if this slot conflicts with an existing appointment for this stylist
        const hasConflict = isAppointmentOverlapping(
          timeStr,
          requestedDuration,
          appointments,
          String(staffId),
          String(date)
        );

        const slotMinutes = min;
        let isAvailable = !hasConflict;

        // Block retro-booking of past hours if date is in the past, or if today is being queried and slot is in the past
        if (isPastDay) {
          isAvailable = false;
        } else if (isToday && slotMinutes <= nowMinutes) {
          isAvailable = false;
        }

        slots.push({
          time: timeStr,
          available: isAvailable
        });
      }

      return res.json({
        date: date,
        staffId: staffId,
        duration: requestedDuration,
        slots: slots
      });
    } catch (error) {
      console.error("Error evaluating availability slots:", error);
      return res.status(500).json({ error: "כשל בפענוח זמינות התורים" });
    }
  });

  // 3. GET /api/admin/dashboard: Return real-time business performance analytics (KPIs)
  app.get("/api/admin/dashboard", (req, res) => {
    try {
      const todayStr = new Date().toISOString().split("T")[0];
      const currentMonth = new Date().getMonth(); // 0-indexed
      const currentYear = new Date().getFullYear();

      // Filter appointments for KPI calculations
      const completedAppsThisMonth = appointments.filter(app => {
        const appDate = new Date(app.date);
        return (
          app.status === "completed" &&
          appDate.getMonth() === currentMonth &&
          appDate.getFullYear() === currentYear
        );
      });

      // KPI 1: Revenue this month
      const incomeMonth = completedAppsThisMonth.reduce((sum, app) => sum + app.price, 0);

      // KPI 2: Approved / Scheduled percentage
      const approvedOrCompleted = appointments.filter(app => app.status === "approved" || app.status === "completed");
      const approvalPercentage = appointments.length > 0 
        ? Math.round((approvedOrCompleted.length / appointments.length) * 100) 
        : 100;

      // KPI 3: Today's appointments count
      const appointmentsToday = appointments.filter(app => app.date === todayStr);
      const appointmentsTodayCount = appointmentsToday.length;

      // KPI 4: New customers this month
      const newCustomersThisMonthCount = customers.filter(c => {
        const cDate = new Date(c.createdAt);
        return cDate.getMonth() === currentMonth && cDate.getFullYear() === currentYear;
      }).length;

      return res.json({
        kpis: {
          incomeMonth: `₪${incomeMonth}`,
          approvalRate: `${approvalPercentage}%`,
          appointmentsToday: appointmentsTodayCount,
          newCustomersMonth: newCustomersThisMonthCount
        },
        appointments: appointments.map(app => {
          // Double check warnings for safety
          const warningCount = appointments.filter(a => a.customerPhone === app.customerPhone && a.date === app.date).length;
          return { ...app, warnDuplicity: warningCount >= 2 };
        }),
        customers: customers.map(c => {
          const clientBookings = appointments.filter(a => a.customerPhone === c.phone && a.status === "completed");
          const totalPaid = clientBookings.reduce((sum, a) => sum + a.price, 0);
          const lastBooking = clientBookings.length > 0 ? clientBookings[clientBookings.length - 1].date : "";
          return {
            ...c,
            bookingsCount: clientBookings.length,
            totalSpent: `₪${totalPaid}`,
            lastVisit: lastBooking
          };
        }),
        staff: staffList,
        staffHours: staffHours
      });
    } catch (error) {
      console.error("Error compiling admin dashboard states:", error);
      return res.status(500).json({ error: "כשל בהפקת מדדי דשבורד מנהל" });
    }
  });

  // Get staff working hours
  app.get("/api/admin/staff/hours", (req, res) => {
    return res.json({ staffHours });
  });

  // Save/update staff working hours
  app.post("/api/admin/staff/hours", (req, res) => {
    try {
      const { staffId, hours } = req.body;
      if (!staffId || !hours || !Array.isArray(hours)) {
        return res.status(400).json({ error: "מידע חסר או לא תקין לעדכון שעות" });
      }
      staffHours[staffId] = hours;
      saveDbToDisk();
      return res.json({ success: true, hours });
    } catch (err) {
      console.error("Error saving staff working hours:", err);
      return res.status(500).json({ error: "שגיאה בשמירת שעות הפעילות" });
    }
  });

  // Provide Toggle endpoint for VIP status changes in customer panel
  app.post("/api/admin/customers/:id/toggle-vip", (req, res) => {
    const { id } = req.params;
    const custIndex = customers.findIndex(c => c.id === id);
    if (custIndex === -1) {
      return res.status(404).json({ error: "הלקוח המבוקש לא נמצא" });
    }
    customers[custIndex].isVip = !customers[custIndex].isVip;
    return res.json({ success: true, customer: customers[custIndex] });
  });

  // Public GET /api/staff: Get list of all staff with their services attached for real-time discovery
  app.get("/api/staff", (req, res) => {
    const staffWithServices = staffList.map(s => ({
      ...s,
      services: stylistServices[s.id] || {
        maleServices: [],
        femaleServiceTypesList: [],
        combinedServices: [],
        categories: { male: true, female: true, combined: true }
      }
    }));
    return res.json(staffWithServices);
  });

  // Create new staff member
  app.post("/api/admin/staff", (req, res) => {
    try {
      const { name, role, accessCode, services } = req.body;
      if (!name || !role || !accessCode) {
        return res.status(400).json({ error: "נא למלא את כל שדות העובד (שם, תפקיד וקוד גישה)" });
      }
      
      const exists = staffList.some(s => s.accessCode === accessCode);
      if (exists) {
        return res.status(400).json({ error: "קוד הגישה הזה כבר בשימוש במערכת" });
      }

      const newId = name.toLowerCase().includes("naor") ? "naor" : `s_${Date.now()}`;
      const newStaff: Staff = {
        id: newId,
        name,
        role,
        accessCode
      };
      staffList.push(newStaff);

      // Auto-populate default working hours for the new staff member
      staffHours[newId] = [
        { dayIndex: 0, dayName: "ראשון", enabled: true, startTime: "09:00", endTime: "18:00" },
        { dayIndex: 1, dayName: "שני", enabled: true, startTime: "09:00", endTime: "18:00" },
        { dayIndex: 2, dayName: "שלישי", enabled: true, startTime: "09:00", endTime: "18:00" },
        { dayIndex: 3, dayName: "רביעי", enabled: true, startTime: "09:00", endTime: "18:00" },
        { dayIndex: 4, dayName: "חמישי", enabled: true, startTime: "09:00", endTime: "18:00" },
        { dayIndex: 5, dayName: "שישי", enabled: false, startTime: "09:00", endTime: "13:00" },
        { dayIndex: 6, dayName: "שבת", enabled: false, startTime: "09:00", endTime: "18:00" }
      ];

      // Auto-populate custom or default services for the new staff member
      if (services) {
        const formattedMaleServices = (services.maleServices || []).map((s: any) => {
          let priceStr = String(s.price);
          if (!priceStr.startsWith("₪")) {
            priceStr = `₪${priceStr}`;
          }
          let durationStr = String(s.duration);
          if (!durationStr.endsWith("דק׳")) {
            durationStr = `${durationStr} דק׳`;
          }
          return {
            id: s.id,
            name: s.name,
            price: priceStr,
            duration: durationStr,
            desc: s.desc || "מחיר קבוע לכל סוגי השיער"
          };
        });

        const formattedFemaleServices = (services.femaleServiceTypesList || []).map((s: any) => {
          return {
            id: s.id,
            name: s.name,
            priceBase: Number(s.priceBase || s.price || 180),
            durationBase: Number(s.durationBase || s.duration || 50),
            desc: s.desc || "אין תיאור נוסף"
          };
        });

        stylistServices[newId] = {
          maleServices: formattedMaleServices,
          femaleServiceTypesList: formattedFemaleServices,
          combinedServices: services.combinedServices || [],
          categories: services.categories || { male: true, female: true, combined: true }
        };
      } else {
        const sourceCatalog = stylistServices.matan;
        stylistServices[newId] = {
          maleServices: JSON.parse(JSON.stringify(sourceCatalog.maleServices)),
          femaleServiceTypesList: JSON.parse(JSON.stringify(sourceCatalog.femaleServiceTypesList)),
          combinedServices: JSON.parse(JSON.stringify(sourceCatalog.combinedServices || [])),
          categories: { male: true, female: true, combined: true }
        };
      }

      saveDbToDisk();
      saveServicesToDisk(newId);

      return res.json({ success: true, staff: staffList });
    } catch (err) {
      console.error("Error creating staff:", err);
      return res.status(500).json({ error: "כשל ביצירת עובד חדש" });
    }
  });

  // Update staff member credentials (for SUPER_ADMIN)
  app.post("/api/admin/staff/update", (req, res) => {
    try {
      const { id, name, role, accessCode } = req.body;
      if (!id || !name || !role || !accessCode) {
        return res.status(400).json({ error: "מידע חסר לעדכון עובד" });
      }

      const member = staffList.find(s => s.id === id);
      if (!member) {
        return res.status(404).json({ error: "העובד לא נמצא" });
      }

      // Check if accessCode is already used by someone else
      const duplicateCode = staffList.some(s => s.id !== id && s.accessCode === accessCode);
      if (duplicateCode) {
        return res.status(400).json({ error: "קוד הגישה הזה כבר בשימוש במערכת על ידי עובד אחר" });
      }

      // Update details
      member.name = name;
      member.role = role;
      member.accessCode = accessCode;

      saveDbToDisk();
      return res.json({ success: true, staff: staffList });
    } catch (err) {
      console.error("Error updating staff:", err);
      return res.status(500).json({ error: "כשל בעדכון פרטי העובד" });
    }
  });

  // Delete staff member (for SUPER_ADMIN)
  app.delete("/api/admin/staff/:id", (req, res) => {
    try {
      const { id } = req.params;
      if (id === "super_master" || id === "matan") {
        return res.status(400).json({ error: "לא ניתן למחוק את מנהל המערכת הראשי או מנהל ברירת המחדל" });
      }

      const index = staffList.findIndex(s => s.id === id);
      if (index === -1) {
        return res.status(404).json({ error: "העובד לא נמצא" });
      }

      staffList.splice(index, 1);
      delete stylistServices[id];
      delete staffHours[id];

      saveDbToDisk();
      return res.json({ success: true, staff: staffList });
    } catch (err) {
      console.error("Error deleting staff:", err);
      return res.status(500).json({ error: "כשל במחיקת העובד" });
    }
  });

  // Provide Toggle endpoint for updating existing appointments (Approval / Completion etc.)
  app.post("/api/appointments/:id/status", (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const appIndex = appointments.findIndex(a => a.id === id);
    if (appIndex === -1) {
      return res.status(404).json({ error: "התור המבוקש לא נמצא" });
    }
    appointments[appIndex].status = status;
    
    // Also update duplicate warnings for the associated client and day
    updateDuplicateWarnings(appointments[appIndex].customerPhone, appointments[appIndex].date);
    
    return res.json({ success: true, appointment: appointments[appIndex] });
  });

  // DELETE /api/appointments/:id: Delete/Cancel an appointment
  app.delete("/api/appointments/:id", (req, res) => {
    const { id } = req.params;
    const appIndex = appointments.findIndex(a => a.id === id);
    if (appIndex === -1) {
      return res.status(404).json({ error: "התור המבוקש לא נמצא" });
    }
    const removed = appointments.splice(appIndex, 1)[0];
    if (removed.customerPhone) {
      updateDuplicateWarnings(removed.customerPhone, removed.date);
    }
    return res.json({ success: true, message: "התור נמחק בהצלחה!" });
  });

  // 4. GET /api/services: Retrieve services catalog
  app.get("/api/services", (req, res) => {
    const staffId = (req.query.staffId as string) || "matan";
    let catalog = stylistServices[staffId];
    if (!catalog) {
      // If stylist doesn't have custom, fall back to matan but with their own object copy
      const sourceCatalog = stylistServices.matan;
      catalog = {
        maleServices: JSON.parse(JSON.stringify(sourceCatalog.maleServices)),
        femaleServiceTypesList: JSON.parse(JSON.stringify(sourceCatalog.femaleServiceTypesList)),
        combinedServices: JSON.parse(JSON.stringify(sourceCatalog.combinedServices || [])),
        categories: { male: true, female: true, combined: true }
      };
      stylistServices[staffId] = catalog;
    }
    return res.json(catalog);
  });

  // 5. POST /api/services: Create or update a service
  app.post("/api/services", (req, res) => {
    try {
      const { staffId, category, id, name, price, duration, desc, isSuperAdmin } = req.body;
      const targetStaffId = staffId || "matan";
      
      if (!name || !price || !duration) {
        return res.status(400).json({ error: "נא למלא את כל שדות השירות (שם, מחיר ומשך)" });
      }

      // If isGlobalEditActive is true or isEditModeActive is true, write to all stylists' catalogs to update globally in real-time
      const isGlobalEditActive = req.body.isGlobalEditActive === true || req.body.isGlobalEditActive === "true";
      const targetStaffIds = isGlobalEditActive
        ? staffList.map(s => s.id)
        : [targetStaffId];

      for (const tId of targetStaffIds) {
        if (!stylistServices[tId]) {
          stylistServices[tId] = {
            maleServices: [],
            femaleServiceTypesList: [],
            combinedServices: [],
            categories: { male: true, female: true, combined: true }
          };
        }

        const catalog = stylistServices[tId];
        if (!catalog.categories) {
          catalog.categories = { male: true, female: true, combined: true };
        }

        if (category === "male") {
          catalog.categories.male = true;
          const serviceObj = { 
            id: id || `m_${Date.now()}`, 
            name, 
            duration: `${duration} דק׳`, 
            price: `₪${price}` 
          };
          const existingIndex = catalog.maleServices.findIndex(s => s.id === serviceObj.id);
          if (existingIndex > -1) {
            catalog.maleServices[existingIndex] = serviceObj;
          } else {
            catalog.maleServices.push(serviceObj);
          }
        } else if (category === "female") {
          catalog.categories.female = true;
          const serviceObj = { 
            id: id || `ft_${Date.now()}`, 
            name, 
            priceBase: Number(price), 
            durationBase: Number(duration), 
            desc: desc || "" 
          };
          const existingIndex = catalog.femaleServiceTypesList.findIndex(s => s.id === serviceObj.id);
          if (existingIndex > -1) {
            catalog.femaleServiceTypesList[existingIndex] = serviceObj;
          } else {
            catalog.femaleServiceTypesList.push(serviceObj);
          }
        } else if (category === "combined") {
          catalog.categories.combined = true;
          const serviceObj = { 
            id: id || `c_${Date.now()}`, 
            name, 
            duration: `${duration} דק׳`, 
            price: `₪${price}` 
          };
          const existingIndex = (catalog.combinedServices || []).findIndex(s => s.id === serviceObj.id);
          if (!catalog.combinedServices) catalog.combinedServices = [];
          if (existingIndex > -1) {
            catalog.combinedServices[existingIndex] = serviceObj;
          } else {
            catalog.combinedServices.push(serviceObj);
          }
        }

        saveServicesToDisk(tId);
      }

      saveDbToDisk();

      return res.json({ 
        success: true, 
        ...stylistServices[targetStaffId]
      });
    } catch (err) {
      console.error("Error creating/updating service:", err);
      return res.status(500).json({ error: "כשל בשמירת השירות" });
    }
  });

  // 6. DELETE /api/services/:category/:id: Delete a service from catalog
  app.delete("/api/services/:category/:id", (req, res) => {
    try {
      const { category, id } = req.params;
      const staffId = (req.query.staffId as string) || "matan";
      const isSuperAdmin = req.query.isSuperAdmin === "true";
      
      // If isGlobalEditActive is true, write to all stylists' catalogs to delete globally in real-time
      const isGlobalEditActive = req.query.isGlobalEditActive === "true";
      const targetStaffIds = isGlobalEditActive
        ? staffList.map(s => s.id)
        : [staffId];

      for (const tId of targetStaffIds) {
        const catalog = stylistServices[tId];
        if (catalog) {
          if (category === "male") {
            catalog.maleServices = catalog.maleServices.filter(s => s.id !== id);
          } else if (category === "female") {
            catalog.femaleServiceTypesList = catalog.femaleServiceTypesList.filter(s => s.id !== id);
          } else if (category === "combined") {
            catalog.combinedServices = (catalog.combinedServices || []).filter(s => s.id !== id);
          }
          saveServicesToDisk(tId);
        }
      }

      saveDbToDisk();

      return res.json({ 
        success: true, 
        ...stylistServices[staffId]
      });
    } catch (err) {
      console.error("Error deleting service:", err);
      return res.status(500).json({ error: "כשל במחיקת השירות" });
    }
  });

  // 7. POST /api/services/delete-category: Delete a whole category
  app.post("/api/services/delete-category", (req, res) => {
    try {
      const { staffId, category, isSuperAdmin } = req.body;
      const targetStaffId = staffId || "matan";
      
      // If isGlobalEditActive is true, write to all stylists' catalogs to delete category globally in real-time
      const isGlobalEditActive = req.body.isGlobalEditActive === true || req.body.isGlobalEditActive === "true";
      const targetStaffIds = isGlobalEditActive
        ? staffList.map(s => s.id)
        : [targetStaffId];

      for (const tId of targetStaffIds) {
        const catalog = stylistServices[tId];
        if (catalog) {
          if (category === "male" || category === "men") {
            if (!catalog.categories) catalog.categories = { male: false, female: true, combined: true };
            catalog.categories.male = false;
            catalog.maleServices = [];
          } else if (category === "female" || category === "women") {
            if (!catalog.categories) catalog.categories = { male: true, female: false, combined: true };
            catalog.categories.female = false;
            catalog.femaleServiceTypesList = [];
          } else if (category === "combined") {
            if (!catalog.categories) catalog.categories = { male: true, female: true, combined: false };
            catalog.categories.combined = false;
            if (!catalog.combinedServices) catalog.combinedServices = [];
            catalog.combinedServices = [];
          }
          saveServicesToDisk(tId);
        }
      }

      saveDbToDisk();

      return res.json({ success: true, ...stylistServices[targetStaffId] });
    } catch (err) {
      console.error("Error deleting category:", err);
      return res.status(500).json({ error: "שגיאה במחיקת קטגוריה" });
    }
  });

  // Serve static assets in production, otherwise hook Vite HMR
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Backend Server Core] running on http://localhost:${PORT}`);
  });
}

startServer();
