import React, { useState, useEffect } from "react";
import BookingWizard from "../../features/booking/BookingWizard";
import { 
  TrendingUp, Users, Calendar as CalendarIcon, Scissors, 
  Settings, Award, Sparkles, Check, Play, UserX, Crown, 
  Trash2, Send, Clock, Phone, Mail, AlertTriangle, HelpCircle,
  TrendingDown, CheckCircle2, ChevronLeft, ChevronRight, BarChart3,
  RefreshCw, UserPlus, Shield, Menu, X, SlidersHorizontal, Eye
} from "lucide-react";

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  isVip: boolean;
  createdAt: string;
  bookingsCount?: number;
  totalSpent?: string;
  lastVisit?: string;
}

export interface Appointment {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  staffId: string;
  staffName: string;
  serviceId: string;
  serviceName: string;
  price: number;
  duration: number;
  date: string;
  time: string;
  status: "pending" | "approved" | "completed";
  isWaitlist: boolean;
  warnDuplicity: boolean;
  createdAt: string;
}

export interface Staff {
  id: string;
  name: string;
  role: "admin" | "staff";
  accessCode: string;
}

interface Kpis {
  incomeMonth: string;
  approvalRate: string;
  appointmentsToday: number;
  newCustomersMonth: number;
}

interface DashboardProps {
  userEmail?: string;
  userRole?: string;
}

export default function Dashboard({ userEmail, userRole }: DashboardProps = {}) {
  const [authorizedUser, setAuthorizedUser] = useState<Staff | null>(null);
  const [passcode, setPasscode] = useState("");
  const [passcodeError, setPasscodeError] = useState("");
  const [isEditModeActive, setIsEditModeActive] = useState(false);

  const [activeTab, setActiveTab] = useState<"overview" | "calendar" | "customers" | "services" | "staff" | "reports" | "settings">("overview");
  const [liveClientPreview, setLiveClientPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [kpis, setKpis] = useState<Kpis>({
    incomeMonth: "₪0",
    approvalRate: "0%",
    appointmentsToday: 0,
    newCustomersMonth: 0
  });
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [staffHours, setStaffHours] = useState<Record<string, any>>({});
  
  // Local interaction states
  const [searchTerm, setSearchTerm] = useState("");
  const [customerFilter, setCustomerFilter] = useState<"all" | "new" | "vip" | "duplicate">("all");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Sidebar controls
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [weekOffset, setWeekOffset] = useState(0);

  const getWeekDays = () => {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 is Sunday
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - dayOfWeek + (weekOffset * 7));

    const days = [];
    const dayNames = ["ראשון", "שני", "שלישי", "רביעי", "חמישי"];
    for (let i = 0; i < 5; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const dayVal = String(d.getDate()).padStart(2, "0");
      const dateStr = `${year}-${month}-${dayVal}`; // YYYY-MM-DD
      
      const formattedDate = `${dayVal}/${month}/${year}`; // DD/MM/YYYY
      days.push({
        name: `יום ${dayNames[i]}`,
        dateStr,
        formattedDate,
        rawDate: d
      });
    }
    return days;
  };

  // Services State Engine
  const [maleServices, setMaleServices] = useState<any[]>([]);
  const [femaleServiceTypesList, setFemaleServiceTypesList] = useState<any[]>([]);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [editingService, setEditingService] = useState<any | null>(null);
  const [serviceForm, setServiceForm] = useState({
    category: "male" as "male" | "female",
    id: "",
    name: "",
    price: "",
    duration: "",
    desc: ""
  });
  const [serviceError, setServiceError] = useState("");
  const [serviceSuccess, setServiceSuccess] = useState("");

  // Manual appointment form states (for Calendar manual add)
  const [showAddForm, setShowAddForm] = useState(false);
  const [newAppForm, setNewAppForm] = useState({
    fullName: "",
    phone: "",
    staffId: "matan",
    serviceId: "m1",
    serviceName: "תספורת מבוגר",
    price: 100,
    duration: 30,
    date: new Date().toISOString().split("T")[0],
    time: "10:00",
    isDummy: false
  });
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  // Staff Filter
  const [selectedStaffFilter, setSelectedStaffFilter] = useState<string>("all");

  // New User creation form inside System Settings (Owner exclusive)
  const [newUserForm, setNewUserForm] = useState({ name: "", role: "staff" as "admin" | "staff", accessCode: "" });
  const [userFormError, setUserFormError] = useState("");
  const [userFormSuccess, setUserFormSuccess] = useState("");
  const [userFormLoading, setUserFormLoading] = useState(false);

  // Multi-stage staff creation wizard states
  const [addStaffStep, setAddStaffStep] = useState<number>(1);
  const [wizardMaleServices, setWizardMaleServices] = useState<any[]>([]);
  const [wizardFemaleServices, setWizardFemaleServices] = useState<any[]>([]);
  const [wizardCategories, setWizardCategories] = useState({ male: true, female: true, combined: true });
  const [showWizardCustomModal, setShowWizardCustomModal] = useState(false);
  const [wizardCustomService, setWizardCustomService] = useState({
    category: "male" as "male" | "female",
    name: "",
    price: "",
    duration: "",
    desc: ""
  });

  // Stylist service catalog view scoping states
  const [selectedServicesStaffId, setSelectedServicesStaffId] = useState<string>("matan");
  const [serviceCategories, setServiceCategories] = useState({ male: true, female: true, combined: true });

  // Staff editing states (for SUPER_ADMIN)
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editingStaffForm, setEditingStaffForm] = useState({ name: "", role: "staff", accessCode: "" });
  const [staffError, setStaffError] = useState("");
  const [staffSuccess, setStaffSuccess] = useState("");

  // Custom confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {}
  });

  const requestConfirmation = (title: string, message: string, onConfirm: () => void | Promise<void>) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm: async () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        await onConfirm();
      }
    });
  };

  const handleStartEditStaff = (member: any) => {
    setEditingStaffId(member.id);
    setEditingStaffForm({
      name: member.name,
      role: member.role || "staff",
      accessCode: member.accessCode
    });
    setStaffError("");
    setStaffSuccess("");
  };

  const handleCancelEditStaff = () => {
    setEditingStaffId(null);
    setStaffError("");
    setStaffSuccess("");
  };

  const handleSaveStaffUpdate = async (id: string) => {
    if (!editingStaffForm.name || !editingStaffForm.accessCode) {
      setStaffError("נא למלא את כל שדות החובה.");
      return;
    }

    const currentUser = authorizedUser;
    if (currentUser?.role === 'SUPER_ADMIN') {
      const incomingUpdatedStaffData = staff.map(s => s.id === id ? { ...s, ...editingStaffForm } : s);
      // Absolute Master Save Override
      if (currentUser?.role === 'SUPER_ADMIN' && isEditModeActive) {
        // Completely bypass regular staff/stylist encapsulation filters
        // Direct write/overwrite to the absolute Master Root Database Array state
        setMasterServicesData(maleServices);
        setMasterStaffData(incomingUpdatedStaffData);
        // Force immediate local storage persistence sync if applicable
        localStorage.setItem('app_master_services', JSON.stringify(maleServices));
      } else if (currentUser?.role === 'SUPER_ADMIN') {
        // Overwrite the root database state array completely and force real-time broadcast to all views
        setMasterServicesArray(maleServices); // Keep services as is
        setMasterStaffArray(incomingUpdatedStaffData);
      }

      try {
        await fetch("/api/admin/staff/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id,
            ...editingStaffForm,
            isSuperAdmin: true
          })
        });
        setStaffSuccess("פרטי העובד עודכנו בהצלחה!");
        setEditingStaffId(null);
        setTimeout(() => setStaffSuccess(""), 3000);
      } catch (err) {
        console.error("Error committing SUPER_ADMIN staff update:", err);
      }
      return;
    }

    try {
      const res = await fetch("/api/admin/staff/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          ...editingStaffForm
        })
      });
      if (res.ok) {
        setStaffSuccess("פרטי העובד עודכנו בהצלחה!");
        setEditingStaffId(null);
        await fetchDashboardData();
        setTimeout(() => setStaffSuccess(""), 3000);
      } else {
        const errData = await res.json();
        setStaffError(errData.error || "כשל בעדכון פרטי העובד.");
      }
    } catch (err) {
      console.error("Error updating staff member:", err);
      setStaffError("שגיאת שרת ברגע השמירה.");
    }
  };

  const handleDeleteStaffMember = async (id: string, name: string) => {
    requestConfirmation(
      "מחיקת עובד",
      `האם אתה בטוח שברצונך למחוק לחלוטין את העובד ${name}? הפעולה תמחק את שעות הפעילות והקטלוג שלו.`,
      async () => {
        const currentUser = authorizedUser;
        if (currentUser?.role === 'SUPER_ADMIN') {
          const incomingUpdatedStaffData = staff.filter(s => s.id !== id);
          // Absolute Master Save Override
          if (currentUser?.role === 'SUPER_ADMIN' && isEditModeActive) {
            // Completely bypass regular staff/stylist encapsulation filters
            // Direct write/overwrite to the absolute Master Root Database Array state
            setMasterServicesData(maleServices);
            setMasterStaffData(incomingUpdatedStaffData);
            // Force immediate local storage persistence sync if applicable
            localStorage.setItem('app_master_services', JSON.stringify(maleServices));
          } else if (currentUser?.role === 'SUPER_ADMIN') {
            // Overwrite the root database state array completely and force real-time broadcast to all views
            setMasterServicesArray(maleServices); // Keep services as is
            setMasterStaffArray(incomingUpdatedStaffData);
          }

          try {
            await fetch(`/api/admin/staff/${id}?isSuperAdmin=true`, {
              method: "DELETE"
            });
            setStaffSuccess(`העובד ${name} נמחק בהצלחה מהמערכת.`);
            setTimeout(() => setStaffSuccess(""), 3000);
          } catch (err) {
            console.error("Error committing SUPER_ADMIN staff deletion:", err);
          }
          return;
        }

        try {
          const res = await fetch(`/api/admin/staff/${id}`, {
            method: "DELETE"
          });
          if (res.ok) {
            setStaffSuccess(`העובד ${name} נמחק בהצלחה מהמערכת.`);
            await fetchDashboardData();
            setTimeout(() => setStaffSuccess(""), 3000);
          } else {
            const errData = await res.json();
            setStaffError(errData.error || "כשל במחיקת העובד.");
          }
        } catch (err) {
          console.error("Error deleting staff member:", err);
          setStaffError("שגיאת שרת ברגע המחיקה.");
        }
      }
    );
  };

  // Column Visibility for Customers Tab
  const [visibleColumns, setVisibleColumns] = useState({
    phone: true,
    email: true,
    visits: true,
    totalSpent: true,
    lastVisit: true,
    vip: true
  });
  const [showColumnDropdown, setShowColumnDropdown] = useState(false);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/dashboard");
      if (!res.ok) throw new Error("פקודת שרת להפקת נתונים נכשלה");
      const data = await res.json();
      setKpis(data.kpis);
      setAppointments(data.appointments || []);
      setCustomers(data.customers || []);
      setStaff(data.staff || []);
      setStaffHours(data.staffHours || {});

      // Load services dynamically for the selected stylist
      const servicesRes = await fetch(`/api/services?staffId=${selectedServicesStaffId}`);
      if (servicesRes.ok) {
        const servicesData = await servicesRes.json();
        setMaleServices(servicesData.maleServices || []);
        setFemaleServiceTypesList(servicesData.femaleServiceTypesList || []);
        setServiceCategories(servicesData.categories || { male: true, female: true, combined: true });
      }
    } catch (err: any) {
      console.error(err);
      setError("כשל באחזור נתונים מהשרת. אנא ודא שהשרת רץ ונסה שנית.");
    } finally {
      setLoading(false);
    }
  };

  const [selectedHoursStaffId, setSelectedHoursStaffId] = useState<string>("");

  const handleSaveStaffHours = async (staffId: string, hours: any[]) => {
    const currentUser = authorizedUser;
    if (currentUser?.role === 'SUPER_ADMIN' && isEditModeActive) {
      setStaffHours(prev => ({
        ...prev,
        [staffId]: hours
      }));
      localStorage.setItem('app_master_staff_hours', JSON.stringify({ ...staffHours, [staffId]: hours }));
    }

    try {
      const res = await fetch("/api/admin/staff/hours", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId, hours })
      });
      if (res.ok) {
        setStaffHours(prev => ({
          ...prev,
          [staffId]: hours
        }));
      }
    } catch (err) {
      console.error("Error saving staff hours:", err);
    }
  };

  useEffect(() => {
    if (userEmail && (userRole === "admin" || userRole === "staff" || userRole === "SUPER_ADMIN" || userEmail.toLowerCase() === "eden.shmuel@gmail.com")) {
      const emailLower = userEmail.toLowerCase();
      const staffIdPart = emailLower.split("@")[0];

      if (userRole === "SUPER_ADMIN" || emailLower === "eden.shmuel@gmail.com" || staffIdPart === "super_master" || staffIdPart === "eden") {
        setAuthorizedUser({
          id: "super_master",
          name: "עדן (מנהל מערכת ראשי)",
          role: "SUPER_ADMIN" as any,
          accessCode: "150588"
        });
      } else if (staffIdPart === "matan" || emailLower.includes("admin")) {
        setAuthorizedUser({
          id: "matan",
          name: "מתן אלון",
          role: "admin",
          accessCode: "123654"
        });
      } else if (staffIdPart === "naor" || emailLower.includes("staff")) {
        setAuthorizedUser({
          id: "naor",
          name: "נאור עזרן",
          role: "staff",
          accessCode: "987456"
        });
      } else {
        // Authenticate new staff profiles dynamically by matching their IDs directly in live memory
        fetch("/api/staff")
          .then(res => res.json())
          .then(data => {
            if (Array.isArray(data)) {
              const matched = data.find(s => s.id === staffIdPart);
              if (matched) {
                setAuthorizedUser(matched);
              } else {
                setAuthorizedUser({
                  id: staffIdPart,
                  name: staffIdPart,
                  role: userRole as "admin" | "staff",
                  accessCode: ""
                });
              }
            }
          })
          .catch(err => {
            console.error("Error dynamically authorizing new user:", err);
            setAuthorizedUser({
              id: staffIdPart,
              name: staffIdPart,
              role: userRole as "admin" | "staff",
              accessCode: ""
            });
          });
      }
    }
  }, [userEmail, userRole]);

  useEffect(() => {
    if (authorizedUser) {
      if (authorizedUser.role === "SUPER_ADMIN") {
        setSelectedServicesStaffId("matan");
      } else {
        setSelectedServicesStaffId(authorizedUser.id);
      }
    }
  }, [authorizedUser]);

  const setMasterServicesArray = (incomingUpdatedData: any[], category?: "male" | "female") => {
    const targetCat = category || serviceForm.category;
    if (targetCat === "male") {
      setMaleServices(incomingUpdatedData);
    } else if (targetCat === "female") {
      setFemaleServiceTypesList(incomingUpdatedData);
    }
  };

  const setMasterStaffArray = (incomingUpdatedStaffData: Staff[]) => {
    setStaff(incomingUpdatedStaffData);
  };

  const setMasterServicesData = (incomingUpdatedPayload: any[]) => {
    if (Array.isArray(incomingUpdatedPayload)) {
      if (incomingUpdatedPayload.length === 0) {
        setMaleServices([]);
        setFemaleServiceTypesList([]);
      } else {
        const first = incomingUpdatedPayload[0];
        if (first.priceBase !== undefined || first.durationBase !== undefined) {
          setFemaleServiceTypesList(incomingUpdatedPayload);
        } else {
          setMaleServices(incomingUpdatedPayload);
        }
      }
    }
  };

  const setMasterStaffData = (incomingUpdatedStaffPayload: Staff[]) => {
    setStaff(incomingUpdatedStaffPayload);
  };

  useEffect(() => {
    fetchDashboardData();
  }, [selectedServicesStaffId]);

  const handleOpenAddService = (category: "male" | "female") => {
    setEditingService(null);
    setServiceForm({
      category,
      id: "",
      name: "",
      price: "",
      duration: "",
      desc: ""
    });
    setServiceError("");
    setServiceSuccess("");
    setShowServiceModal(true);
  };

  const handleOpenEditService = (service: any, category: "male" | "female") => {
    setEditingService(service);
    setServiceForm({
      category,
      id: service.id,
      name: service.name,
      price: String(service.price || service.priceBase || "").replace(/[^0-9]/g, ""),
      duration: String(service.duration || service.durationBase || "").replace(/[^0-9]/g, ""),
      desc: service.desc || service.description || ""
    });
    setServiceError("");
    setServiceSuccess("");
    setShowServiceModal(true);
  };

  const handleServiceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServiceError("");
    setServiceSuccess("");

    if (!serviceForm.name || !serviceForm.price || !serviceForm.duration) {
      setServiceError("נא למלא את כל שדות השירות.");
      return;
    }

    const currentUser = authorizedUser;
    if (currentUser?.role === "SUPER_ADMIN") {
      const serviceId = serviceForm.id || (serviceForm.category === "male" ? `m_${Date.now()}` : `ft_${Date.now()}`);
      const newService = serviceForm.category === "male"
        ? {
            id: serviceId,
            name: serviceForm.name,
            price: serviceForm.price,
            duration: serviceForm.duration,
            desc: serviceForm.desc || "מחיר קבוע לכל סוגי השיער"
          }
        : {
            id: serviceId,
            name: serviceForm.name,
            priceBase: Number(serviceForm.price),
            durationBase: Number(serviceForm.duration),
            desc: serviceForm.desc || ""
          };

      let incomingUpdatedData;
      if (serviceForm.category === "male") {
        incomingUpdatedData = [...maleServices];
        const idx = incomingUpdatedData.findIndex(s => s.id === serviceId);
        if (idx > -1) {
          incomingUpdatedData[idx] = newService;
        } else {
          incomingUpdatedData.push(newService);
        }
      } else {
        incomingUpdatedData = [...femaleServiceTypesList];
        const idx = incomingUpdatedData.findIndex(s => s.id === serviceId);
        if (idx > -1) {
          incomingUpdatedData[idx] = newService;
        } else {
          incomingUpdatedData.push(newService);
        }
      }

      // Absolute Master Save Override
      if (currentUser?.role === 'SUPER_ADMIN' && isEditModeActive) {
        // Completely bypass regular staff/stylist encapsulation filters
        // Direct write/overwrite to the absolute Master Root Database Array state
        setMasterServicesData(incomingUpdatedData);
        setMasterStaffData(staff);
        // Force immediate local storage persistence sync if applicable
        localStorage.setItem('app_master_services', JSON.stringify(incomingUpdatedData));
      } else if (currentUser?.role === 'SUPER_ADMIN') {
        // Overwrite the root database state array completely and force real-time broadcast to all views
        setMasterServicesArray(incomingUpdatedData);
        setMasterStaffArray(staff);
      }

      try {
        await fetch("/api/services", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...serviceForm,
            id: serviceId,
            staffId: selectedServicesStaffId,
            isSuperAdmin: true,
            isGlobalEditActive: isEditModeActive
          })
        });
        setServiceSuccess("השירות נשמר בהצלחה!");
        await fetchDashboardData();
        setTimeout(() => {
          setShowServiceModal(false);
          setServiceSuccess("");
          setEditingService(null);
        }, 1000);
      } catch (err) {
        console.error("Error committing SUPER_ADMIN service write:", err);
      }
      return;
    }

    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...serviceForm,
          staffId: selectedServicesStaffId,
          isSuperAdmin: authorizedUser?.role === "SUPER_ADMIN"
        })
      });

      if (!res.ok) {
        const errJson = await res.json();
        setServiceError(errJson.error || "נכשל בשמירת השירות במערכת.");
        return;
      }

      setServiceSuccess("השירות נשמר בהצלחה!");
      await fetchDashboardData();
      
      setTimeout(() => {
        setShowServiceModal(false);
        setServiceSuccess("");
        setEditingService(null);
      }, 1000);
    } catch (err) {
      console.error("Error saving service:", err);
      setServiceError("שגיאת תקשורת עם השרת.");
    }
  };

  const handleDeleteService = async (category: "male" | "female", id: string) => {
    requestConfirmation(
      "מחיקת שירות",
      "האם אתה בטוח שברצונך למחוק שירות זה?",
      async () => {
        const currentUser = authorizedUser;
        if (currentUser?.role === "SUPER_ADMIN") {
          let incomingUpdatedData;
          if (category === "male") {
            incomingUpdatedData = maleServices.filter(s => s.id !== id);
          } else {
            incomingUpdatedData = femaleServiceTypesList.filter(s => s.id !== id);
          }

          // Absolute Master Save Override
          if (currentUser?.role === 'SUPER_ADMIN' && isEditModeActive) {
            // Completely bypass regular staff/stylist encapsulation filters
            // Direct write/overwrite to the absolute Master Root Database Array state
            setMasterServicesData(incomingUpdatedData);
            setMasterStaffData(staff);
            // Force immediate local storage persistence sync if applicable
            localStorage.setItem('app_master_services', JSON.stringify(incomingUpdatedData));
          } else if (currentUser?.role === 'SUPER_ADMIN') {
            // Overwrite the root database state array completely and force real-time broadcast to all views
            setMasterServicesArray(incomingUpdatedData, category);
            setMasterStaffArray(staff);
          }

          try {
            await fetch(`/api/services/${category}/${id}?staffId=${selectedServicesStaffId}&isSuperAdmin=true&isGlobalEditActive=${isEditModeActive}`, {
              method: "DELETE"
            });
            await fetchDashboardData();
          } catch (err) {
            console.error("Error committing SUPER_ADMIN service deletion:", err);
          }
          return;
        }

        try {
          const isSuper = authorizedUser?.role === "SUPER_ADMIN";
          const res = await fetch(`/api/services/${category}/${id}?staffId=${selectedServicesStaffId}${isSuper ? "&isSuperAdmin=true" : ""}`, {
            method: "DELETE"
          });
          if (res.ok) {
            await fetchDashboardData();
          } else {
            try {
              alert("נכשל במחיקת השירות");
            } catch (e) {}
          }
        } catch (err) {
          console.error("Error deleting service:", err);
        }
      }
    );
  };

  const handleDeleteCategory = async (category: "male" | "female") => {
    const categoryName = category === "male" ? "גברים" : "נשים";
    requestConfirmation(
      "מחיקת קטגוריה",
      `האם אתה בטוח שברצונך למחוק לחלוטין את כל קטגוריית ${categoryName} עבור עובד זה?`,
      async () => {
        const currentUser = authorizedUser;
        if (currentUser?.role === "SUPER_ADMIN") {
          // Absolute Master Save Override
          if (currentUser?.role === 'SUPER_ADMIN' && isEditModeActive) {
            // Completely bypass regular staff/stylist encapsulation filters
            // Direct write/overwrite to the absolute Master Root Database Array state
            setMasterServicesData([]);
            setMasterStaffData(staff);
            // Force immediate local storage persistence sync if applicable
            localStorage.setItem('app_master_services', JSON.stringify([]));
          } else if (currentUser?.role === 'SUPER_ADMIN') {
            // Overwrite the root database state array completely and force real-time broadcast to all views
            setMasterServicesArray([], category);
            setMasterStaffArray(staff);
          }
          setServiceCategories(prev => ({
            ...prev,
            [category]: false
          }));

          try {
            await fetch("/api/services/delete-category", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                staffId: selectedServicesStaffId,
                category,
                isSuperAdmin: true,
                isGlobalEditActive: isEditModeActive
              })
            });
            await fetchDashboardData();
            setServiceSuccess(`הקטגוריה ${categoryName} נמחקה בהצלחה!`);
            setTimeout(() => setServiceSuccess(""), 3000);
          } catch (err) {
            console.error("Error committing SUPER_ADMIN category deletion:", err);
          }
          return;
        }

        try {
          const res = await fetch("/api/services/delete-category", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              staffId: selectedServicesStaffId,
              category,
              isSuperAdmin: authorizedUser?.role === "SUPER_ADMIN"
            })
          });
          if (res.ok) {
            setServiceSuccess(`הקטגוריה ${categoryName} נמחקה בהצלחה!`);
            setTimeout(() => setServiceSuccess(""), 3000);
            await fetchDashboardData();
          } else {
            try {
              alert("כשל במחיקת הקטגוריה");
            } catch (e) {}
          }
        } catch (err) {
          console.error("Error deleting category:", err);
        }
      }
    );
  };

  const handleToggleVip = async (customerId: string) => {
    setActionLoading(`vip-${customerId}`);
    try {
      const res = await fetch(`/api/admin/customers/${customerId}/toggle-vip`, {
        method: "POST"
      });
      if (res.ok) {
        await fetchDashboardData();
      }
    } catch (err) {
      console.error("Error toggling VIP status:", err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleChangeStatus = async (appId: string, nextStatus: "approved" | "completed" | "pending") => {
    setActionLoading(`status-${appId}`);
    try {
      const res = await fetch(`/api/appointments/${appId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus })
      });
      if (res.ok) {
        await fetchDashboardData();
      }
    } catch (err) {
      console.error("Error changing status:", err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleManualAppSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");
    
    if (!newAppForm.fullName || !newAppForm.phone || !newAppForm.date || !newAppForm.time) {
      setFormError("נא למלא את כל שדות התור.");
      return;
    }

    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAppForm)
      });

      if (!res.ok) {
        const errJson = await res.json();
        setFormError(errJson.error || "נכשל ברישום התור הידני במערכת.");
        return;
      }

      setFormSuccess("התור נוסף בהצלחה ליומן!");
      setNewAppForm({
        fullName: "",
        phone: "",
        staffId: authorizedUser?.role === "staff" ? "naor" : "matan",
        serviceId: "m1",
        serviceName: "תספורת מבוגר",
        price: 100,
        duration: 30,
        date: new Date().toISOString().split("T")[0],
        time: "10:00",
        isDummy: false
      });
      
      await fetchDashboardData();
      setTimeout(() => {
        setShowAddForm(false);
        setFormSuccess("");
      }, 1500);

    } catch (err) {
      console.error("Error creating manual booking:", err);
      setFormError("שגיאת שרת ברגע הרישום.");
    }
  };

  const handleKeyPress = (num: string) => {
    setPasscodeError("");
    if (passcode.length < 6) {
      const val = passcode + num;
      setPasscode(val);
      
      if (val.length === 6) {
        if (String(val).trim() === "150588") {
          const superAdminProfile: Staff = {
            id: "super_master",
            name: "עדן (מנהל מערכת ראשי)",
            role: "SUPER_ADMIN" as any,
            accessCode: "150588"
          };
          setAuthorizedUser(superAdminProfile);
          setActiveTab("overview");
          setNewAppForm(prev => ({ ...prev, staffId: "matan" }));
          setPasscode("");
          return;
        } else {
          const matched = staff.find(s => s.accessCode === val);
          if (matched) {
            setAuthorizedUser(matched);
            setActiveTab("overview");
            setNewAppForm(prev => ({ ...prev, staffId: matched.id }));
            setPasscode("");
          } else {
            setPasscodeError("קוד גישה שגוי. נסה שנית.");
            setTimeout(() => {
              setPasscode("");
            }, 600);
          }
        }
      }
    }
  };

  const handleBackspace = () => {
    setPasscode(passcode.slice(0, -1));
  };

  // ---------------- SECURITY FILTRATION FOR THE AUTHENTICATED STAFF ----------------
  const filteredAppointments = authorizedUser?.role === "staff"
    ? appointments.filter(a => a.staffId === authorizedUser.id)
    : appointments;

  // Filter appointments for KPI calculations based on selected staff member
  const kpiFilteredAppointments = authorizedUser?.role === "staff"
    ? appointments.filter(a => a.staffId === authorizedUser.id)
    : selectedStaffFilter === "all"
      ? appointments
      : appointments.filter(a => a.staffId === selectedStaffFilter);

  // Filter and Search clients
  const filteredCustomers = customers.filter(c => {
    const matchesSearch = c.fullName.includes(searchTerm) || c.phone.includes(searchTerm) || (c.email && c.email.includes(searchTerm));
    
    // Check if customer has any double-booking flag across any appointment
    const clientAppointments = filteredAppointments.filter(a => a.customerPhone === c.phone);
    const hasDuplicate = clientAppointments.some(a => a.warnDuplicity);

    if (customerFilter === "vip") return matchesSearch && c.isVip;
    if (customerFilter === "new") {
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      return matchesSearch && new Date(c.createdAt) > oneWeekAgo;
    }
    if (customerFilter === "duplicate") {
      return matchesSearch && hasDuplicate;
    }
    return matchesSearch;
  });

  // Calculate day performance for Calendar view
  const todayStr = new Date().toISOString().split("T")[0];
  const todayAppointments = filteredAppointments.filter(a => a.date === todayStr);

  // Dynamic KPI Overrides - computes and re-filters the Monthly Revenue, Approval Rate, and Appointment Counts cards instantly
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  
  const completedAppsThisMonth = kpiFilteredAppointments.filter(app => {
    const appDate = new Date(app.date);
    return (
      app.status === "completed" &&
      appDate.getMonth() === currentMonth &&
      appDate.getFullYear() === currentYear
    );
  });
  
  const staffIncomeMonth = completedAppsThisMonth.reduce((sum, app) => sum + app.price, 0);
  const approvedOrCompleted = kpiFilteredAppointments.filter(app => app.status === "approved" || app.status === "completed");
  const staffApprovalPercentage = kpiFilteredAppointments.length > 0 
    ? Math.round((approvedOrCompleted.length / kpiFilteredAppointments.length) * 100) 
    : 100;
  
  const staffAppointmentsTodayCount = kpiFilteredAppointments.filter(a => a.date === todayStr).length;
  const staffUniqueCustomersCount = new Set(
    kpiFilteredAppointments
      .filter(app => {
        const appDate = new Date(app.date);
        return appDate.getMonth() === currentMonth && appDate.getFullYear() === currentYear;
      })
      .map(app => app.customerId)
  ).size;

  const displayKpis = {
    incomeMonth: `₪${staffIncomeMonth}`,
    approvalRate: `${staffApprovalPercentage}%`,
    appointmentsToday: staffAppointmentsTodayCount,
    newCustomersMonth: staffUniqueCustomersCount
  };

  const parseTimeToMinutes = (timeStr: string): number => {
    const parts = timeStr.split(":");
    const hours = parseInt(parts[0], 10) || 0;
    const minutes = parseInt(parts[1], 10) || 0;
    return hours * 60 + minutes;
  };

  const handleDeleteAppointment = async (appId: string) => {
    requestConfirmation(
      "ביטול תור במערכת",
      "האם אתה בטוח שברצונך לבטל/למחוק תור זה?",
      async () => {
        try {
          const res = await fetch(`/api/appointments/${appId}`, {
            method: "DELETE"
          });
          if (res.ok) {
            await fetchDashboardData();
          } else {
            alert("נכשל בביטול התור");
          }
        } catch (err) {
          console.error("Error deleting appointment:", err);
        }
      }
    );
  };

  const handleEmptySlotClick = (dateStr: string, timeStr: string) => {
    setNewAppForm(prev => ({
      ...prev,
      date: dateStr,
      time: timeStr,
      isDummy: false,
      fullName: "",
      phone: ""
    }));
    setFormError("");
    setFormSuccess("");
    setShowAddForm(true);
  };

  const getSlotStatus = (dayStr: string, timeSlot: string) => {
    const slotMinutes = parseTimeToMinutes(timeSlot);
    const dayApps = [...filteredAppointments].filter(app => app.date === dayStr && !app.isWaitlist);

    // Starting exactly in this slot window [slotMinutes, slotMinutes + 30)
    const startingApp = dayApps.find(app => {
      if (app.time === timeSlot) return true;
      const appMinutes = parseTimeToMinutes(app.time);
      return appMinutes >= slotMinutes && appMinutes < slotMinutes + 30;
    });

    if (startingApp) {
      return { type: "start" as const, app: startingApp };
    }

    // Occupied (started earlier and still in progress)
    const activeApp = dayApps.find(app => {
      const appStart = parseTimeToMinutes(app.time);
      const appEnd = appStart + app.duration;
      return slotMinutes > appStart && slotMinutes < appEnd;
    });

    if (activeApp) {
      return { type: "occupied" as const, app: activeApp };
    }

    return { type: "empty" as const };
  };

  // Passcode entrance keypad screen
  if (!authorizedUser) {
    return (
      <div className="flex-1 flex flex-col justify-center items-center py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-[#FAF9F6] to-[#F3F1EB] text-right" dir="rtl">
        <div className="w-full max-w-md space-y-8">
          
          <div className="text-center space-y-3">
            <div className="inline-flex items-center justify-center p-3.5 bg-brand-purple/10 text-brand-purple rounded-2xl mb-2 animate-bounce-short">
              <Shield className="w-8 h-8" />
            </div>
            <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">כניסת צוות "מאסטר-תור"</h2>
            <p className="text-xs text-gray-500 max-w-xs mx-auto leading-relaxed">
              הזן את קוד הגישה האישי בן 6 הספרות כדי לפתוח את לוח הבקרה של אדמין.
            </p>
          </div>

          <div className="bg-white rounded-3xl shadow-[0_10px_30px_rgba(124,58,237,0.06)] border border-gray-150 p-8 space-y-6">
            
            {/* Dots Display */}
            <div className="flex justify-center gap-4 flex-row-reverse" dir="ltr">
              {[0, 1, 2, 3, 4, 5].map((index) => {
                const filled = passcode.length > index;
                return (
                  <div
                    key={index}
                    className={`w-4 h-4 rounded-full border transition-all duration-150 ${
                      passcodeError 
                        ? "bg-rose-500 border-rose-500 animate-bounce" 
                        : filled 
                          ? "bg-brand-purple border-brand-purple scale-110" 
                          : "border-gray-300 bg-gray-50"
                    }`}
                  />
                );
              })}
            </div>

            {passcodeError && (
              <p className="text-rose-600 text-xs text-center font-bold animate-pulse">{passcodeError}</p>
            )}

            {/* Tactile Keypad */}
            <div className="grid grid-cols-3 gap-4" dir="ltr">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleKeyPress(num)}
                  className="h-14 w-14 mx-auto bg-gray-50 hover:bg-brand-purple/10 text-gray-800 hover:text-brand-purple rounded-full text-lg font-black flex items-center justify-center border border-gray-200/80 cursor-pointer transition-all active:scale-95"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPasscode("")}
                className="h-14 w-14 mx-auto bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-full text-xs font-bold flex items-center justify-center border border-rose-100 cursor-pointer transition-all active:scale-95"
              >
                איפוס
              </button>
              <button
                type="button"
                onClick={() => handleKeyPress("0")}
                className="h-14 w-14 mx-auto bg-gray-50 hover:bg-brand-purple/10 text-gray-800 hover:text-brand-purple rounded-full text-lg font-black flex items-center justify-center border border-gray-200/80 cursor-pointer transition-all active:scale-95"
              >
                0
              </button>
              <button
                type="button"
                onClick={handleBackspace}
                className="h-14 w-14 mx-auto bg-gray-50 hover:bg-gray-100 text-gray-600 rounded-full text-sm font-bold flex items-center justify-center border border-gray-200 cursor-pointer transition-all active:scale-95"
              >
                ←
              </button>
            </div>

            {/* Quick Helper Links */}
            <div className="pt-4 border-t border-gray-100 flex flex-row justify-between text-[11px] text-gray-400 font-medium">
              <button
                type="button"
                onClick={() => { setPasscode("123654"); handleKeyPress(""); }}
                className="hover:text-brand-purple transition-colors cursor-pointer"
              >
                קוד מנהל (מתן) • 123654
              </button>
              <button
                type="button"
                onClick={() => { setPasscode("987456"); handleKeyPress(""); }}
                className="hover:text-brand-purple transition-colors cursor-pointer"
              >
                קוד ספר (נאור) • 987456
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 text-right relative" dir="rtl">
      
      {/* Top Header Control Bar */}
      <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-2xl border border-gray-150 shadow-[0_5px_15px_rgba(0,0,0,0.01)] flex-row">
        <div className="text-right flex items-center gap-2.5">
          <div className="p-2 bg-brand-purple/10 text-brand-purple rounded-xl flex items-center justify-center">
            <Scissors className="w-4 h-4" />
          </div>
          <span className="text-sm font-black text-gray-900">לוח בקרה "מאסטר-תור"</span>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        
        {/* Dynamic Right Sidebar Navigation Panel */}
        <aside className={`w-full ${isSidebarOpen ? "lg:w-72" : "lg:w-20"} lg:sticky lg:top-6 lg:h-fit shrink-0 transition-all duration-300`}>
          <div className="bg-white border border-gray-150 rounded-3xl p-5 shadow-[0_5px_15px_rgba(0,0,0,0.01)] flex flex-col justify-between h-full min-h-[520px] transition-all">
            
            {isSidebarOpen ? (
              <div className="space-y-6">
                
                {/* Salon Profile Identity header */}
                <div className="border-b border-gray-100 pb-5">
                  <div className="flex flex-row items-center justify-start gap-3 mb-3 text-right">
                    <div className="p-2.5 bg-brand-purple/10 text-brand-purple rounded-xl flex items-center justify-center">
                      <Scissors className="w-5 h-5" />
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] font-bold text-brand-purple uppercase tracking-widest block">ניהול סלון</span>
                      <span className="text-base font-black text-gray-900">מאסטר-תור אדמין</span>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 p-3.5 rounded-2xl border border-gray-150/85 mt-4 text-right">
                    <span className="text-[10px] text-gray-400 font-semibold block">שלום,</span>
                    <span className="text-sm font-black text-gray-900 block mt-0.5">{authorizedUser.name} 👋</span>
                    <span className="inline-block px-2 py-0.5 mt-1.5 bg-brand-purple/10 text-brand-purple rounded text-[9px] font-bold">
                      {authorizedUser.role === "SUPER_ADMIN" ? "מנהל מערכת ראשי" : authorizedUser.role === "admin" ? "מנהל מערכת" : "ספר צוות"}
                    </span>
                  </div>
                </div>

                {/* Navigation Menu Links (Expanded Permissions for Staff) */}
                <nav className="space-y-1.5">
                  {/* Hamburger Toggle Button at the top section of the sidebar stack, directly above the first nav link */}
                  <div className="flex justify-end mb-3">
                    <button
                      onClick={() => setIsSidebarOpen(false)}
                      className="p-2.5 text-gray-500 hover:text-brand-purple hover:bg-brand-purple/10 rounded-xl transition-all cursor-pointer flex items-center justify-center border border-gray-100 shadow-3xs"
                      title="מזער תפריט"
                    >
                      <Menu className="w-5 h-5 stroke-[2.5]" />
                    </button>
                  </div>

                  <button
                    onClick={() => setActiveTab("overview")}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold text-right transition-all duration-200 flex flex-row items-center justify-start gap-3 cursor-pointer ${
                      activeTab === "overview" ? "bg-brand-purple text-white shadow-xs scale-[1.01]" : "text-gray-500 hover:text-gray-950 hover:bg-gray-50"
                    }`}
                  >
                    <Sparkles className="w-4 h-4 animate-pulse" />
                    <span>ראשי (מבט על)</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("calendar")}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold text-right transition-all duration-200 flex flex-row items-center justify-start gap-3 cursor-pointer ${
                      activeTab === "calendar" ? "bg-brand-purple text-white shadow-xs scale-[1.01]" : "text-gray-500 hover:text-gray-950 hover:bg-gray-50"
                    }`}
                  >
                    <CalendarIcon className="w-4 h-4" />
                    <span>יומן תורים שבועי</span>
                  </button>

                  {/* Extended Node - Visible to Admin and Naor (Staff) */}
                  <button
                    onClick={() => setActiveTab("services")}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold text-right transition-all duration-200 flex flex-row items-center justify-start gap-3 cursor-pointer ${
                      activeTab === "services" ? "bg-brand-purple text-white shadow-xs scale-[1.01]" : "text-gray-500 hover:text-gray-950 hover:bg-gray-50"
                    }`}
                  >
                    <Scissors className="w-4 h-4" />
                    <span>שירותים ותעריפים</span>
                  </button>

                  {(authorizedUser.role === "admin" || authorizedUser.role === "SUPER_ADMIN") && (
                    <>
                      <button
                        onClick={() => setActiveTab("customers")}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold text-right transition-all duration-200 flex flex-row items-center justify-start gap-3 cursor-pointer relative ${
                          activeTab === "customers" ? "bg-brand-purple text-white shadow-xs scale-[1.01]" : "text-gray-500 hover:text-gray-950 hover:bg-gray-50"
                        }`}
                      >
                        <Users className="w-4 h-4" />
                        <span>לקוחות פעילים</span>
                        {customers.some(c => filteredAppointments.filter(a => a.customerPhone === c.phone).some(a => a.warnDuplicity)) && (
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 absolute left-4 top-1/2 -translate-y-1/2"></span>
                        )}
                      </button>

                      <button
                        onClick={() => setActiveTab("staff")}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold text-right transition-all duration-200 flex flex-row items-center justify-start gap-3 cursor-pointer ${
                          activeTab === "staff" ? "bg-brand-purple text-white shadow-xs scale-[1.01]" : "text-gray-500 hover:text-gray-950 hover:bg-gray-50"
                        }`}
                      >
                        <Shield className="w-4 h-4" />
                        <span>ספרים וצוות</span>
                      </button>

                      <button
                        onClick={() => setActiveTab("reports")}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold text-right transition-all duration-200 flex flex-row items-center justify-start gap-3 cursor-pointer ${
                          activeTab === "reports" ? "bg-brand-purple text-white shadow-xs scale-[1.01]" : "text-gray-500 hover:text-gray-950 hover:bg-gray-50"
                        }`}
                      >
                        <BarChart3 className="w-4 h-4" />
                        <span>דוחות ואנליטיקה</span>
                      </button>

                      <button
                        onClick={() => setActiveTab("settings")}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold text-right transition-all duration-200 flex flex-row items-center justify-start gap-3 cursor-pointer ${
                          activeTab === "settings" ? "bg-brand-purple text-white shadow-xs scale-[1.01]" : "text-gray-500 hover:text-gray-950 hover:bg-gray-50"
                        }`}
                      >
                        <Settings className="w-4 h-4" />
                        <span>הגדרות מערכת</span>
                      </button>
                    </>
                  )}
                </nav>
              </div>
            ) : (
              // Collapsed state inside the Sidebar panel container
              <div className="space-y-6 flex flex-col items-center">
                
                {/* Toggle trigger perfectly pinned in the upper boundary space of the right sidebar column tracking path */}
                <div className="flex justify-center w-full pb-3 border-b border-gray-100">
                  <button
                    onClick={() => setIsSidebarOpen(true)}
                    className="p-2.5 text-gray-500 hover:text-brand-purple hover:bg-brand-purple/10 rounded-xl transition-all cursor-pointer flex items-center justify-center border border-gray-100 shadow-3xs"
                    title="פתח תפריט"
                  >
                    <Menu className="w-5 h-5 stroke-[2.5]" />
                  </button>
                </div>

                {/* Collapsed Nav Icons */}
                <nav className="space-y-4 flex flex-col items-center w-full">
                  <button
                    onClick={() => setActiveTab("overview")}
                    className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer ${
                      activeTab === "overview" ? "bg-brand-purple text-white shadow-xs scale-105" : "text-gray-400 hover:text-gray-950 hover:bg-gray-50"
                    }`}
                    title="ראשי (מבט על)"
                  >
                    <Sparkles className="w-5 h-5" />
                  </button>

                  <button
                    onClick={() => setActiveTab("calendar")}
                    className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer ${
                      activeTab === "calendar" ? "bg-brand-purple text-white shadow-xs scale-105" : "text-gray-400 hover:text-gray-950 hover:bg-gray-50"
                    }`}
                    title="יומן תורים שבועי"
                  >
                    <CalendarIcon className="w-5 h-5" />
                  </button>

                  <button
                    onClick={() => setActiveTab("services")}
                    className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer ${
                      activeTab === "services" ? "bg-brand-purple text-white shadow-xs scale-105" : "text-gray-400 hover:text-gray-950 hover:bg-gray-50"
                    }`}
                    title="שירותים ותעריפים"
                  >
                    <Scissors className="w-5 h-5" />
                  </button>

                  {(authorizedUser.role === "admin" || authorizedUser.role === "SUPER_ADMIN") && (
                    <>
                      <button
                        onClick={() => setActiveTab("customers")}
                        className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer relative ${
                          activeTab === "customers" ? "bg-brand-purple text-white shadow-xs scale-105" : "text-gray-400 hover:text-gray-950 hover:bg-gray-50"
                        }`}
                        title="לקוחות פעילים"
                      >
                        <Users className="w-5 h-5" />
                        {customers.some(c => filteredAppointments.filter(a => a.customerPhone === c.phone).some(a => a.warnDuplicity)) && (
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 absolute left-1 top-1"></span>
                        )}
                      </button>

                      <button
                        onClick={() => setActiveTab("staff")}
                        className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer ${
                          activeTab === "staff" ? "bg-brand-purple text-white shadow-xs scale-105" : "text-gray-400 hover:text-gray-950 hover:bg-gray-50"
                        }`}
                        title="ספרים וצוות"
                      >
                        <Shield className="w-5 h-5" />
                      </button>

                      <button
                        onClick={() => setActiveTab("reports")}
                        className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer ${
                          activeTab === "reports" ? "bg-brand-purple text-white shadow-xs scale-105" : "text-gray-400 hover:text-gray-950 hover:bg-gray-50"
                        }`}
                        title="דוחות ואנליטיקה"
                      >
                        <BarChart3 className="w-5 h-5" />
                      </button>

                      <button
                        onClick={() => setActiveTab("settings")}
                        className={`p-2.5 rounded-xl transition-all duration-200 flex items-center justify-center cursor-pointer ${
                          activeTab === "settings" ? "bg-brand-purple text-white shadow-xs scale-105" : "text-gray-400 hover:text-gray-950 hover:bg-gray-50"
                        }`}
                        title="הגדרות מערכת"
                      >
                        <Settings className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </nav>
              </div>
            )}

            {/* Screen Lock bottom button */}
            <div className="pt-4 border-t border-gray-100 mt-6">
              {isSidebarOpen ? (
                <button
                  onClick={() => { setAuthorizedUser(null); setIsEditModeActive(false); }}
                  className="w-full py-2.5 px-4 bg-gray-50 hover:bg-rose-50 text-gray-500 hover:text-rose-600 border border-gray-200 hover:border-rose-100 rounded-xl text-xs font-bold flex items-center gap-2 justify-center cursor-pointer transition-all duration-200"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>נעילת מסך אדמין</span>
                </button>
              ) : (
                <button
                  onClick={() => { setAuthorizedUser(null); setIsEditModeActive(false); }}
                  className="w-full p-2.5 bg-gray-50 hover:bg-rose-50 text-gray-500 hover:text-rose-600 border border-gray-200 hover:border-rose-100 rounded-xl flex items-center justify-center cursor-pointer transition-all duration-200"
                  title="נעילת מסך אדמין"
                >
                  <Shield className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Main Viewport Content Block */}
        <div className="flex-1 space-y-6 w-full">

        {/* Header welcome banner */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-3xl border border-gray-100 shadow-[0_5px_15px_rgba(0,0,0,0.01)]">
          <div>
            <span className="text-[10px] uppercase font-bold text-brand-purple tracking-widest block">ניהול מתוחכם</span>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
              שלום, {authorizedUser.name} 👋
            </h1>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              {authorizedUser.role === "admin" 
                ? 'מעקב ביצועים מלא, בקרת כפל תורים (⚠️), ניהול לקוחות VIP וסטטוס תורים בזמן אמת.'
                : 'מעקב פגישות אישיות, יומן זמינות שבועי וניהול תורים.'}
            </p>
          </div>

          <div className="flex gap-2 mr-auto md:mr-0 self-end md:self-center">
            {(authorizedUser.role === "admin" || authorizedUser.role === "SUPER_ADMIN") && (
              <button 
                id="toggle-live-preview-btn"
                onClick={() => setLiveClientPreview(!liveClientPreview)}
                className={`px-4 py-2.5 border rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all duration-300 ${
                  liveClientPreview 
                    ? "bg-brand-purple text-white border-brand-purple hover:bg-brand-purple/95" 
                    : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{liveClientPreview ? "סגור תצוגה מקדימה" : "תצוגה מקדימה ללקוח (Wizard)"}</span>
              </button>
            )}

            {authorizedUser.role === "SUPER_ADMIN" && (
              <button
                id="toggle-global-edit-mode-btn"
                onClick={() => setIsEditModeActive(!isEditModeActive)}
                className={`px-4 py-2.5 border rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all duration-300 shadow-md ${
                  isEditModeActive
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 animate-pulse ring-2 ring-emerald-300"
                    : "bg-white hover:bg-gray-50 text-gray-700 border-gray-200"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{isEditModeActive ? "מצב עריכה פעיל 🟢" : "מצב עריכה גלובלי"}</span>
              </button>
            )}

            <button 
              onClick={fetchDashboardData}
              className="px-4 py-2.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 flex items-center gap-2 cursor-pointer transition-all duration-300"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-brand-purple" : ""}`} />
              <span>רענון נתונים</span>
            </button>
          </div>
        </div>

        {liveClientPreview ? (
          <div id="live-client-preview-card" className="bg-white border border-brand-purple/20 rounded-3xl p-6 shadow-md space-y-4 animate-fade-in text-right" dir="rtl">
            <div className="flex justify-between items-center pb-4 border-b border-gray-100 flex-row">
              <div className="flex flex-row items-center gap-2">
                <Sparkles className="w-5 h-5 text-brand-purple animate-pulse" />
                <h3 className="font-extrabold text-[#111827] text-base">תצוגה מקדימה חיה של ממשק הלקוחות (Booking Wizard)</h3>
              </div>
              <button 
                onClick={() => setLiveClientPreview(false)}
                className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold border border-rose-200 cursor-pointer transition-colors"
              >
                סגור תצוגה מקדימה ✕
              </button>
            </div>
            <p className="text-xs text-gray-500 leading-relaxed">
              מצב זה מאפשר לך לבדוק את תהליך ההזמנה של הלקוחות שלך בזמן אמת, כולל שירותים, תעריפים וצוות הספרים שהגדרת. כל פעולה כאן תתבצע מול השרת החי בדיוק כפי שהלקוח יחווה אותה.
            </p>
            <div className="border border-gray-100 rounded-2xl p-4 bg-gray-50/50">
              <BookingWizard userEmail={userEmail} key={`wizard-${liveClientPreview}-${maleServices.length}-${femaleServiceTypesList.length}-${staff.length}`} />
            </div>
          </div>
        ) : (
          <>

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-100 rounded-2xl flex flex-row items-start gap-3 text-rose-800 text-xs text-right animate-pulse">
            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0" />
            <div>
              <span className="font-bold">שגיאת התחברות לשרת</span>
              <p className="mt-0.5 font-light">{error}</p>
            </div>
          </div>
        )}

        {/* Stylist Filter Dropdown */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4 bg-white p-4 rounded-3xl border border-gray-150 shadow-[0_5px_15px_rgba(0,0,0,0.01)]" dir="rtl">
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold text-brand-purple tracking-widest block">סינון מדדי ביצועים</span>
            <span className="text-xs text-gray-500 mt-0.5 block">סנן את ה-KPIs וההכנסות החודשיות לפי ספר פעיל במערכת</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-650">בחר ספר:</span>
            <select
              value={selectedStaffFilter}
              onChange={(e) => setSelectedStaffFilter(e.target.value)}
              className="px-3.5 py-2 bg-[#FAF9F6] border border-gray-200 rounded-xl text-xs font-extrabold text-gray-700 outline-none cursor-pointer transition-colors focus:border-brand-purple"
            >
              <option value="all">👥 כל הצוות (הכל)</option>
              {staff.map(member => (
                <option key={member.id} value={member.id}>💇‍♂️ {member.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Dynamic KPI Cards Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          
          {/* KPI 1: Monthly Income */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs hover:shadow-xs transition-shadow duration-350">
            <div className="flex flex-row items-center justify-between">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                {authorizedUser.role === "admin" ? "הכנסה חודשית (הושלם)" : "ההכנסה שלך החודש"}
              </span>
              <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-2xl font-black text-gray-950 font-mono tracking-tight">{loading ? "---" : displayKpis.incomeMonth}</h3>
              <p className="text-[10px] text-emerald-600 font-medium mt-1">אחזקה שוטפת של הספרה</p>
            </div>
          </div>

          {/* KPI 2: Approval Rate */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs hover:shadow-xs transition-shadow duration-350">
            <div className="flex flex-row items-center justify-between">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">אחוז אישור תורים</span>
              <div className="p-2 bg-brand-purple/10 text-brand-purple rounded-lg">
                <Award className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-2xl font-black text-gray-950 font-mono tracking-tight">{loading ? "---" : displayKpis.approvalRate}</h3>
              <p className="text-[10px] text-gray-400 font-medium mt-1">מתוך סך התזמונים הכללי</p>
            </div>
          </div>

          {/* KPI 3: Today's appointments Count */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs hover:shadow-xs transition-shadow duration-350">
            <div className="flex flex-row items-center justify-between">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                {authorizedUser.role === "admin" ? "תורים מתוזמנים להיום" : "התורים שלך להיום"}
              </span>
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                <CalendarIcon className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-2xl font-black text-gray-950 font-mono tracking-tight">{loading ? "---" : displayKpis.appointmentsToday}</h3>
              <p className="text-[10px] text-blue-500 font-medium mt-1">נתון משתנה דינמי</p>
            </div>
          </div>

          {/* KPI 4: New customers month */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs hover:shadow-xs transition-shadow duration-350">
            <div className="flex flex-row items-center justify-between">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                {authorizedUser.role === "admin" ? "לקוחות חדשים החודש" : "לקוחות שטיפלת החודש"}
              </span>
              <div className="p-2 bg-pink-50 text-pink-600 rounded-lg">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-4">
              <h3 className="text-2xl font-black text-gray-950 font-mono tracking-tight">{loading ? "---" : displayKpis.newCustomersMonth}</h3>
              <p className="text-[10px] text-pink-500 font-medium mt-1">קצב גידול ממוצע רבעוני</p>
            </div>
          </div>

        </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="w-10 h-10 border-4 border-brand-purple border-t-transparent rounded-full animate-spin" />
          <span className="text-sm font-medium text-gray-500">מבצע קריאת נתונים מאובטחת מהשרת...</span>
        </div>
      ) : (
        <div className="space-y-6 animate-fade-in">
          
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Today's Appointments View (Left - 8 cols) */}
              <div className="lg:col-span-8 bg-white border border-gray-100 rounded-3xl p-6 shadow-2xs">
                <div className="flex justify-between items-center border-b border-gray-100 pb-4 mb-4 flex-row">
                  <h3 className="font-bold text-base text-gray-900 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-brand-purple" />
                    תורים מתוכננים להיום ({todayAppointments.length})
                  </h3>
                  <span className="text-[10px] text-gray-400 font-medium">הזמנות קהל יעד</span>
                </div>

                {todayAppointments.length === 0 ? (
                  <div className="text-right py-16 space-y-2">
                    <p className="text-lg font-bold text-gray-800">אין תורים נוספים להיום. נתראה מחר! ☕</p>
                    <p className="text-xs text-gray-400">היומן להיום נקי לחלוטין. תוכל להוסיף תור ידני בטאב יומן תורים שבועי.</p>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {todayAppointments.map((app) => (
                      <div 
                        key={app.id} 
                        className={`p-4 rounded-2xl border transition-all duration-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 ${
                          app.warnDuplicity 
                            ? "bg-rose-50/50 border-rose-100 hover:bg-rose-100/30" 
                            : app.status === "completed"
                              ? "bg-gray-50/70 border-gray-200"
                              : "bg-white border-gray-150 hover:border-gray-300"
                        }`}
                      >
                        <div className="flex flex-row items-start gap-3.5 w-full sm:w-auto text-right">
                          <div className={`p-2.5 rounded-xl font-black font-mono text-sm leading-none flex flex-col items-center justify-center h-11 w-11 shrink-0 ${
                            app.status === "completed" 
                              ? "bg-gray-200 text-gray-650"
                              : "bg-brand-purple/10 text-brand-purple"
                          }`}>
                            <span>{app.time}</span>
                          </div>
                          
                          <div className="text-right space-y-0.5">
                            <div className="flex flex-row items-center gap-1.5 justify-start">
                              <span className="font-bold text-sm text-gray-900">{app.customerName}</span>
                              {app.warnDuplicity && (
                                <span className="px-1.5 py-0.5 bg-rose-100 text-rose-800 text-[9px] font-bold rounded-md flex items-center gap-0.5" title="מזוהה כפל תורים ביום זה ללקוח">
                                  <AlertTriangle className="w-3 h-3 text-rose-600" />
                                  <span>כפל תורים ⚠️</span>
                                </span>
                              )}
                              {customers.find(c => c.phone === app.customerPhone)?.isVip && (
                                <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-500/10" />
                              )}
                            </div>
                            <p className="text-xs text-gray-500 text-right">{app.serviceName} • עם <strong>{app.staffName}</strong></p>
                            <p className="text-[10px] text-gray-400 font-mono flex flex-row items-center gap-1 justify-start text-right">
                              <span>{app.customerPhone}</span>
                              <span>•</span>
                              <span>₪{app.price} ({app.duration} דק׳)</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex gap-2 items-center mr-auto sm:mr-0">
                          {app.isWaitlist && (
                            <span className="px-2 py-1 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[10px] font-bold">
                              ברשימת המתנה ⏳
                            </span>
                          )}

                           {app.status === "pending" && (
                            <>
                              <button 
                                onClick={() => handleChangeStatus(app.id, "approved")}
                                disabled={authorizedUser?.role === 'SUPER_ADMIN' && isEditModeActive ? false : (actionLoading !== null && authorizedUser?.role !== "SUPER_ADMIN")}
                                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-colors"
                              >
                                {actionLoading === `status-${app.id}` ? "מאשר..." : "אשר תור"}
                              </button>
                            </>
                          )}

                          {app.status === "approved" && (
                            <button
                              onClick={() => handleChangeStatus(app.id, "completed")}
                              disabled={authorizedUser?.role === 'SUPER_ADMIN' && isEditModeActive ? false : (actionLoading !== null && authorizedUser?.role !== "SUPER_ADMIN")}
                              className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-colors"
                            >
                              {actionLoading === `status-${app.id}` ? "מעבד..." : "הגדר כהושלם ✅"}
                            </button>
                          )}

                          {app.status === "completed" && (
                            <span className="text-gray-400 text-xs font-bold bg-gray-100 px-2 py-1 rounded-md">
                              הושלם 👍
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* New customers Feed (Right - 4 cols) */}
              <div className="lg:col-span-4 bg-white border border-gray-100 rounded-3xl p-6 shadow-2xs text-right">
                <div className="border-b border-gray-100 pb-4 mb-4">
                  <h3 className="font-bold text-base text-gray-900 flex flex-row items-center justify-start gap-2">
                    <UserPlus className="w-4 h-4 text-brand-purple" />
                    <span>מצטרפים חדשים לאחרונה</span>
                  </h3>
                </div>

                <div className="space-y-3.5">
                  {customers.slice(-5).reverse().map((c) => (
                    <div key={c.id} className="p-3 bg-gray-50/50 rounded-xl border border-gray-100/60 flex flex-row justify-between items-center text-right">
                      <div className="text-right">
                        <div className="flex items-center gap-1.5 justify-start">
                          <span className="font-bold text-xs text-brand-purple">{c.fullName}</span>
                          {c.isVip && <Crown className="w-3 h-3 text-amber-500 fill-amber-500" />}
                        </div>
                        <span className="text-[10px] text-gray-400 block text-right font-mono" dir="rtl">{c.phone}</span>
                      </div>
                      <span className="text-[9px] text-gray-400 text-right">נרשם: {new Date(c.createdAt).toLocaleDateString("he-IL")}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* TAB 2: WEEKLY CALENDAR & GRID */}
          {activeTab === "calendar" && (
            <div className="space-y-6">
              
              <div className="flex flex-col sm:flex-row justify-between items-center bg-gray-50 p-5 rounded-2xl border border-gray-200 gap-4 text-right">
                <div className="space-y-1">
                  <h3 className="font-extrabold text-[#111827] text-base">יומן לוח הזמנים השבועי</h3>
                  <p className="text-xs text-gray-500">תכנון פנימי שבועי (ראשון - חמישי), דאבל-בוקינגס מסומנים באדום.</p>
                </div>
                
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5 border border-gray-200 bg-white p-1 rounded-xl shadow-3xs" dir="rtl">
                    <button 
                      type="button"
                      onClick={() => setWeekOffset(prev => prev - 1)}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors"
                      title="שבוע שעבר"
                    >
                      <ChevronRight className="w-4 h-4 text-gray-600" />
                    </button>
                    <span className="text-xs font-extrabold text-brand-purple min-w-[110px] text-center font-mono">
                      {weekOffset === 0 ? "השבוע הנוכחי" : `שבוע ${weekOffset > 0 ? "+" : ""}${weekOffset}`}
                    </span>
                    <button 
                      type="button"
                      onClick={() => setWeekOffset(prev => prev + 1)}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer transition-colors"
                      title="שבוע הבא"
                    >
                      <ChevronLeft className="w-4 h-4 text-gray-600" />
                    </button>
                  </div>

                  <button 
                    onClick={() => setShowAddForm(!showAddForm)}
                    className="px-4 py-2 bg-brand-purple text-white hover:bg-brand-purple-hover rounded-xl text-xs font-bold cursor-pointer transition-all duration-300 shadow-sm flex flex-row items-center justify-start gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>קביעת תור ידני (ספר)</span>
                  </button>
                </div>
              </div>

              {/* Manual Add Appointment Modal Overlay */}
              {showAddForm && (
                <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[999]" dir="rtl">
                  <div className="bg-white rounded-3xl border border-gray-150 p-6 shadow-2xl max-w-xl w-full animate-scale-up text-right space-y-4">
                    <div className="flex justify-between items-center border-b pb-3">
                      <button
                        onClick={() => {
                          setShowAddForm(false);
                          setFormError("");
                          setFormSuccess("");
                        }}
                        className="text-gray-400 hover:text-gray-650 p-1 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                        title="סגור חלונית"
                      >
                        <X className="w-5 h-5" />
                      </button>
                      <h4 className="font-extrabold text-base text-brand-purple">קביעת תור ידני / חסימת זמן</h4>
                    </div>
                    
                    {formError && (
                      <div className="p-2.5 bg-rose-50 border border-rose-100 text-rose-800 text-xs rounded-xl text-center font-bold">
                        {formError}
                      </div>
                    )}
                    {formSuccess && (
                      <div className="p-2.5 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs rounded-xl text-center font-bold animate-pulse">
                        {formSuccess}
                      </div>
                    )}

                    <form onSubmit={handleManualAppSubmit} className="space-y-4">
                      {/* Toggle for Dummy Appointment (Errands/Breaks) */}
                      <div className="bg-brand-purple/5 border border-brand-purple/10 rounded-2xl p-3.5 flex items-center justify-between">
                        <div className="text-right">
                          <label className="text-xs font-black text-brand-purple cursor-pointer select-none block" htmlFor="isDummyToggle">
                            תור דמה (הפסקה / סידורים) ☕
                          </label>
                          <span className="text-[10px] text-gray-500 block">חסום שעות אלו ללקוחות (מציג כלא-זמין ביומן הציבורי)</span>
                        </div>
                        <input
                          id="isDummyToggle"
                          type="checkbox"
                          checked={newAppForm.isDummy}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            if (checked) {
                              setNewAppForm({
                                ...newAppForm,
                                isDummy: true,
                                fullName: "הפסקה / סידורים",
                                phone: "0500000000",
                                price: 0,
                                serviceId: "dummy",
                                serviceName: "חסימה (הפסקה / סידורים)",
                                duration: 30
                              });
                            } else {
                              setNewAppForm({
                                ...newAppForm,
                                isDummy: false,
                                fullName: "",
                                phone: "",
                                price: 100,
                                serviceId: "m1",
                                serviceName: "תספורת מבוגר",
                                duration: 30
                              });
                            }
                          }}
                          className="w-4 h-4 text-brand-purple border-gray-300 rounded focus:ring-brand-purple cursor-pointer accent-brand-purple"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-gray-500 block">איש צוות / ספר:</label>
                          <select 
                            value={newAppForm.staffId}
                            onChange={(e) => {
                              const s = e.target.value;
                              setNewAppForm({...newAppForm, staffId: s});
                            }}
                            className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:border-brand-purple outline-none"
                          >
                            {staff.map(member => (
                              <option key={member.id} value={member.id}>{member.name}</option>
                            ))}
                          </select>
                        </div>

                        {/* If isDummy, we show custom duration dropdown/input, otherwise show standard services dropdown */}
                        {newAppForm.isDummy ? (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-500 block">משך זמן החסימה (בדקות):</label>
                            <select
                              value={newAppForm.duration}
                              onChange={(e) => setNewAppForm({...newAppForm, duration: Number(e.target.value)})}
                              className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:border-brand-purple outline-none"
                            >
                              <option value={15}>15 דקות ⚡</option>
                              <option value={30}>30 דקות ☕</option>
                              <option value={45}>45 דקות 🍽️</option>
                              <option value={60}>60 דקות (שעה) 🕒</option>
                              <option value={90}>90 דקות (שעה וחצי)</option>
                              <option value={120}>120 דקות (שעתיים)</option>
                            </select>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-500 block">בחירת שירות מהקטלוג:</label>
                            <select 
                              value={newAppForm.serviceId}
                              onChange={(e) => {
                                const val = e.target.value;
                                let name = "תספורת מבוגר";
                                let p = 100;
                                let d = 30;
                                if (val === "m2") { name = "תספורת ילד"; p = 80; d = 25; }
                                if (val === "ft1") { name = "תספורת ועיצוב קצוות"; p = 180; d = 50; }
                                if (val === "ft3") { name = "פן פרימיום ועיצוב מלא"; p = 100; d = 40; }
                                setNewAppForm({...newAppForm, serviceId: val, serviceName: name, price: p, duration: d});
                              }}
                              className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:border-brand-purple outline-none"
                            >
                              <option value="m1">תספורת מבוגר גבר - ₪100</option>
                              <option value="m2">תספורת ילד גבר - ₪80</option>
                              <option value="ft1">תספורת ועיצוב קצוות - ₪180</option>
                              <option value="ft3">פן פרימיום - ₪100</option>
                            </select>
                          </div>
                        )}

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-gray-500 block">תאריך:</label>
                          <input 
                            type="date" 
                            required
                            value={newAppForm.date}
                            onChange={(e) => setNewAppForm({...newAppForm, date: e.target.value})}
                            className="w-full px-3 py-2 border rounded-xl text-xs focus:border-brand-purple outline-none"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-gray-500 block">שעה:</label>
                          <input 
                            type="text" 
                            required 
                            placeholder="HH:MM"
                            value={newAppForm.time}
                            onChange={(e) => setNewAppForm({...newAppForm, time: e.target.value})}
                            className="w-full px-3 py-2 border rounded-xl text-xs font-mono text-left focus:border-brand-purple outline-none"
                          />
                        </div>

                        {/* Customer details - only if NOT isDummy */}
                        {!newAppForm.isDummy && (
                          <>
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-gray-500 block">שם לקוח מלא:</label>
                              <input 
                                type="text" 
                                required 
                                placeholder="למשל: עדן מלול"
                                value={newAppForm.fullName}
                                onChange={(e) => setNewAppForm({...newAppForm, fullName: e.target.value})}
                                className="w-full px-3 py-2 border rounded-xl text-xs focus:border-brand-purple outline-none"
                              />
                            </div>
                            
                            <div className="space-y-1">
                              <label className="text-[10px] font-bold text-gray-500 block">מספר טלפון:</label>
                              <input 
                                type="tel" 
                                required 
                                placeholder="05xxxx"
                                value={newAppForm.phone}
                                onChange={(e) => setNewAppForm({...newAppForm, phone: e.target.value})}
                                className="w-full px-3 py-2 border rounded-xl text-xs text-left font-mono focus:border-brand-purple outline-none"
                              />
                            </div>
                          </>
                        )}
                      </div>

                      {/* Modal Action Buttons with prominent close trigger */}
                      <div className="flex justify-between items-center pt-4 border-t border-gray-100 gap-3">
                        <button 
                          type="submit"
                          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-sm"
                        >
                          {newAppForm.isDummy ? "בצע חסימת זמן 🔒" : "רישום תור ידני 📅"}
                        </button>
                        
                        <button 
                          type="button"
                          onClick={() => {
                            setShowAddForm(false);
                            setFormError("");
                            setFormSuccess("");
                          }}
                          className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold cursor-pointer transition-colors"
                        >
                          סגור
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Weekly Agenda Grid Display for calendar */}
              <div className="bg-white border border-gray-150 rounded-3xl p-6 shadow-2xs overflow-x-auto" dir="ltr">
                <div className="min-w-[800px] space-y-2">
                  
                  {/* Grid Header */}
                  <div className="grid grid-cols-6 border-b border-gray-200 pb-3 bg-gray-50/60 rounded-t-2xl">
                    <div className="col-span-1 text-center font-black text-xs text-gray-500 flex items-center justify-center py-2.5">
                      שעה / יום
                    </div>
                    {getWeekDays().map((day) => (
                      <div key={day.dateStr} className="col-span-1 text-center flex flex-col items-center justify-center py-2">
                        <span className="font-extrabold text-gray-900 text-xs">{day.name}</span>
                        <span className="font-mono text-[9px] text-brand-purple bg-brand-purple/5 px-2 py-0.5 rounded-full font-bold border border-brand-purple/10 mt-0.5">
                          {day.formattedDate}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Grid Body Rows */}
                  <div className="divide-y divide-gray-100">
                    {[
                      "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
                      "11:00", "11:30", "12:00", "12:30", "13:00", "13:30",
                      "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
                      "17:00", "17:30", "18:00", "18:30"
                    ].map((timeSlot) => {
                      return (
                        <div key={timeSlot} className="grid grid-cols-6 items-stretch group hover:bg-gray-50/30">
                          
                          {/* Time Axis Column */}
                          <div className="col-span-1 text-center flex items-center justify-center font-mono text-xs font-black text-brand-purple bg-brand-purple/[0.02] border-l border-gray-150 py-3 select-none">
                            {timeSlot}
                          </div>

                          {/* 5 Workdays Columns */}
                          {getWeekDays().map((day) => {
                            const status = getSlotStatus(day.dateStr, timeSlot);

                            if (status.type === "start") {
                              const app = status.app;
                              let cardBg = "bg-amber-50 border-amber-200 text-amber-950";
                              let badgeColor = "bg-amber-100 text-amber-950 border-amber-200";
                              let statusText = "ממתין ⏳";

                              if (app.isDummy) {
                                cardBg = "bg-slate-100 border-slate-300 text-slate-800";
                                badgeColor = "bg-slate-200 text-slate-900 border-slate-300";
                                statusText = "חסום ☕";
                              } else if (app.warnDuplicity) {
                                cardBg = "bg-rose-50 border-rose-200 text-rose-950";
                                badgeColor = "bg-rose-100 text-rose-950 border-rose-200";
                                statusText = "כפל תורים ⚠️";
                              } else if (app.status === "approved") {
                                cardBg = "bg-emerald-50 border-emerald-200 text-emerald-950";
                                badgeColor = "bg-emerald-100 text-emerald-950 border-emerald-250";
                                statusText = "מאושר";
                              } else if (app.status === "completed") {
                                cardBg = "bg-blue-50 border-blue-200 text-blue-950";
                                badgeColor = "bg-blue-100 text-blue-950 border-blue-250";
                                statusText = "הושלם";
                              }

                              return (
                                <div key={day.dateStr + timeSlot} className="col-span-1 p-1.5 border-l border-gray-100 flex flex-col justify-between min-h-[90px]">
                                  <div className={`p-2.5 rounded-xl border flex flex-col gap-1.5 text-right h-full shadow-3xs hover:shadow-2xs transition-all ${cardBg}`}>
                                    <div className="flex justify-between items-start gap-1">
                                      <button
                                        onClick={() => handleDeleteAppointment(app.id)}
                                        className="text-gray-400 hover:text-rose-600 transition-colors p-0.5 rounded cursor-pointer shrink-0"
                                        title="בטל / מחק תור"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                      
                                      <div className="space-y-0.5 flex-1 min-w-0">
                                        <div className="flex flex-row items-center justify-start gap-1">
                                          <h5 className="font-extrabold text-xs text-gray-900 truncate leading-none">
                                            {app.isDummy ? "חסימה / סידורים" : app.customerName}
                                          </h5>
                                          {app.warnDuplicity && (
                                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                          )}
                                        </div>
                                        <p className="text-[10px] opacity-85 font-semibold truncate leading-tight">
                                          {app.isDummy ? "זמן חסום ביומן" : app.serviceName}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex justify-between items-center pt-1.5 border-t border-current/10 text-[9px] font-medium mt-auto">
                                      <span className="opacity-85">ספר: <strong className="font-bold">{app.staffName}</strong></span>
                                      <span className="font-mono opacity-80">
                                        {app.isDummy ? `${app.duration} דק׳` : `₪${app.price} • ${app.duration} דק׳`}
                                      </span>
                                    </div>

                                    <div className="flex flex-wrap gap-1 justify-start items-center mt-1">
                                      {!app.isDummy && app.status === "pending" && (
                                        <button
                                          onClick={() => handleChangeStatus(app.id, "approved")}
                                          className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[9px] font-black cursor-pointer transition-colors shadow-2xs"
                                        >
                                          אשר
                                        </button>
                                      )}
                                      {!app.isDummy && app.status === "approved" && (
                                        <button
                                          onClick={() => handleChangeStatus(app.id, "completed")}
                                          className="px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-[9px] font-black cursor-pointer transition-colors shadow-2xs"
                                        >
                                          השלם ✅
                                        </button>
                                      )}
                                      <span className={`px-1.5 py-0.5 rounded border text-[8px] font-extrabold ${badgeColor}`}>
                                        {statusText}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              );
                            }

                            if (status.type === "occupied") {
                              const app = status.app;
                              let borderAccent = "border-amber-200 bg-amber-50/10 text-amber-600/80";
                              if (app.isDummy) borderAccent = "border-gray-200 bg-gray-50/20 text-gray-500/80";
                              else if (app.status === "approved") borderAccent = "border-emerald-200 bg-emerald-50/10 text-emerald-600/80";
                              else if (app.status === "completed") borderAccent = "border-blue-200 bg-blue-50/10 text-blue-600/80";

                              return (
                                <div key={day.dateStr + timeSlot} className="col-span-1 p-1.5 border-l border-gray-100 flex flex-col justify-center min-h-[90px]">
                                  <div className={`h-full border border-dashed rounded-xl flex items-center justify-center text-[10px] font-bold ${borderAccent}`}>
                                    <span>↕ המשך שירות</span>
                                  </div>
                                </div>
                              );
                            }

                            // Empty / Free slot
                            return (
                              <div key={day.dateStr + timeSlot} className="col-span-1 p-1.5 border-l border-gray-100 flex flex-col justify-stretch min-h-[90px]">
                                <button
                                  type="button"
                                  onClick={() => handleEmptySlotClick(day.dateStr, timeSlot)}
                                  className="w-full h-full border border-dashed border-gray-200 hover:border-brand-purple hover:bg-brand-purple/5 rounded-xl flex flex-col items-center justify-center text-gray-400 hover:text-brand-purple transition-all group/cell py-4 cursor-pointer gap-1"
                                >
                                  <UserPlus className="w-4 h-4 opacity-40 group-hover/cell:opacity-100 transition-opacity" />
                                  <span className="text-[10px] font-bold opacity-70 group-hover/cell:opacity-100 transition-opacity">+ קבע תור</span>
                                </button>
                              </div>
                            );
                          })}

                        </div>
                      );
                    })}
                  </div>

                </div>
              </div>

            </div>
          )}

          {/* TAB 3: CUSTOMERS PAGE */}
          {activeTab === "customers" && (
            <div className="space-y-6">
              
              {/* Header Search Filter component */}
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                <div className="flex flex-wrap gap-2 w-full md:w-auto">
                  <button 
                    onClick={() => setCustomerFilter("all")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all duration-300 ${
                      customerFilter === "all" ? "bg-brand-purple text-white shadow-xs" : "bg-white border hover:bg-gray-100 text-gray-650"
                    }`}
                  >
                    כל הלקוחות ({customers.length})
                  </button>
                  <button 
                    onClick={() => setCustomerFilter("vip")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all duration-300 ${
                      customerFilter === "vip" ? "bg-amber-500 text-white shadow-xs" : "bg-white border hover:bg-gray-100 text-gray-650"
                    }`}
                  >
                    לקוחות VIP 👑
                  </button>
                  <button 
                    onClick={() => setCustomerFilter("new")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all duration-300 ${
                      customerFilter === "new" ? "bg-pink-500 text-white shadow-xs" : "bg-white border hover:bg-gray-100 text-gray-650"
                    }`}
                  >
                    הצטרפו החודש 🆕
                  </button>
                  <button 
                    onClick={() => setCustomerFilter("duplicate")}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all duration-300 flex flex-row items-center justify-start gap-1 ${
                      customerFilter === "duplicate" ? "bg-rose-500 text-white shadow-xs" : "bg-white border hover:bg-gray-100 text-gray-650"
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>כפל תורים ⚠️</span>
                  </button>

                  {/* Column Visibility Selector Dropdown */}
                  <div className="relative inline-block text-left">
                    <button
                      onClick={() => setShowColumnDropdown(!showColumnDropdown)}
                      className="px-3.5 py-1.5 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-750 flex flex-row items-center justify-start gap-1.5 cursor-pointer transition-colors"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-brand-purple" />
                      <span>עמודות מוצגות</span>
                    </button>
                    {showColumnDropdown && (
                      <div className="absolute left-0 mt-2 w-48 bg-white border border-gray-150 rounded-2xl shadow-xl p-3.5 z-50 space-y-2.5 text-left">
                        <span className="text-[10px] font-bold text-gray-400 block pb-1 border-b">בחירת עמודות:</span>
                        <label className="flex flex-row items-center justify-start gap-2 cursor-pointer text-xs font-extrabold text-gray-700 select-none">
                          <input
                            type="checkbox"
                            checked={visibleColumns.phone}
                            onChange={(e) => setVisibleColumns({ ...visibleColumns, phone: e.target.checked })}
                            className="w-3.5 h-3.5 accent-brand-purple"
                          />
                          <span>טלפון</span>
                        </label>
                        <label className="flex flex-row items-center justify-start gap-2 cursor-pointer text-xs font-extrabold text-gray-700 select-none">
                          <input
                            type="checkbox"
                            checked={visibleColumns.email}
                            onChange={(e) => setVisibleColumns({ ...visibleColumns, email: e.target.checked })}
                            className="w-3.5 h-3.5 accent-brand-purple"
                          />
                          <span>אימייל</span>
                        </label>
                        <label className="flex flex-row items-center justify-start gap-2 cursor-pointer text-xs font-extrabold text-gray-700 select-none">
                          <input
                            type="checkbox"
                            checked={visibleColumns.visits}
                            onChange={(e) => setVisibleColumns({ ...visibleColumns, visits: e.target.checked })}
                            className="w-3.5 h-3.5 accent-brand-purple"
                          />
                          <span>ביקורים</span>
                        </label>
                        <label className="flex flex-row items-center justify-start gap-2 cursor-pointer text-xs font-extrabold text-gray-700 select-none">
                          <input
                            type="checkbox"
                            checked={visibleColumns.totalSpent}
                            onChange={(e) => setVisibleColumns({ ...visibleColumns, totalSpent: e.target.checked })}
                            className="w-3.5 h-3.5 accent-brand-purple"
                          />
                          <span>סך רכישות</span>
                        </label>
                        <label className="flex flex-row items-center justify-start gap-2 cursor-pointer text-xs font-extrabold text-gray-700 select-none">
                          <input
                            type="checkbox"
                            checked={visibleColumns.lastVisit}
                            onChange={(e) => setVisibleColumns({ ...visibleColumns, lastVisit: e.target.checked })}
                            className="w-3.5 h-3.5 accent-brand-purple"
                          />
                          <span>ביקור אחרון</span>
                        </label>
                        <label className="flex flex-row items-center justify-start gap-2 cursor-pointer text-xs font-extrabold text-gray-700 select-none">
                          <input
                            type="checkbox"
                            checked={visibleColumns.vip}
                            onChange={(e) => setVisibleColumns({ ...visibleColumns, vip: e.target.checked })}
                            className="w-3.5 h-3.5 accent-brand-purple"
                          />
                          <span>סיווג VIP</span>
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                <div className="w-full md:w-72">
                  <input 
                    type="text" 
                    placeholder="חיפוש לקוח לפי שם או מספר טלפון..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full px-4 py-2 border rounded-xl text-xs bg-white text-right outline-none focus:border-brand-purple"
                  />
                </div>
              </div>

              {/* Master Customers Table */}
              <div className="bg-white border border-gray-150 rounded-3xl p-6 shadow-2xs overflow-x-auto">
                <table className="w-full text-sm border-collapse text-right" dir="rtl">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="pb-3 text-right text-xs font-bold text-gray-400 uppercase tracking-widest">שם לקוח / סיווג</th>
                      {visibleColumns.phone && <th className="pb-3 text-right text-xs font-bold text-gray-400 uppercase tracking-widest">טלפון</th>}
                      {visibleColumns.email && <th className="pb-3 text-right text-xs font-bold text-gray-400 uppercase tracking-widest">אימייל</th>}
                      {visibleColumns.visits && <th className="pb-3 text-right text-xs font-bold text-gray-400 uppercase tracking-widest w-24">ביקורים</th>}
                      {visibleColumns.totalSpent && <th className="pb-3 text-right text-xs font-bold text-gray-400 uppercase tracking-widest w-32">סך רכישות</th>}
                      {visibleColumns.lastVisit && <th className="pb-3 text-right text-xs font-bold text-gray-400 uppercase tracking-widest w-28">ביקור אחרון</th>}
                      {visibleColumns.vip && <th className="pb-3 text-right text-xs font-bold text-gray-400 uppercase tracking-widest w-24">VIP</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={1 + (visibleColumns.phone ? 1 : 0) + (visibleColumns.email ? 1 : 0) + (visibleColumns.visits ? 1 : 0) + (visibleColumns.totalSpent ? 1 : 0) + (visibleColumns.lastVisit ? 1 : 0) + (visibleColumns.vip ? 1 : 0)} className="py-12 text-center text-gray-400 text-xs">
                          לא נמצאו לקוחות העונים לסינון שנבחר.
                        </td>
                      </tr>
                    ) : (
                      filteredCustomers.map((c) => {
                        const clientApps = appointments.filter(a => a.customerPhone === c.phone);
                        const hasDuplicate = clientApps.some(a => a.warnDuplicity);

                        return (
                          <tr 
                            key={c.id} 
                            className={`border-b border-gray-100 hover:bg-gray-50/50 transition-colors ${
                              hasDuplicate ? "bg-rose-50/50 hover:bg-rose-100/30" : ""
                            }`}
                          >
                            <td className="py-4">
                              <div className="flex items-center gap-2.5 justify-start">
                                <div className="text-right">
                                  <div className="flex flex-row items-center justify-start gap-1.5">
                                    <span className={`font-bold ${hasDuplicate ? "text-rose-900" : "text-gray-900"}`}>{c.fullName}</span>
                                    {c.isVip && <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-500/10" />}
                                    {hasDuplicate && (
                                      <span className="px-1.5 py-0.5 bg-rose-100 text-rose-800 text-[8px] font-bold rounded flex flex-row items-center justify-start gap-0.5">
                                        <AlertTriangle className="w-2.5 h-2.5 text-rose-600" />
                                        <span>כפל תורים ⚠️</span>
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[10px] text-gray-400 block">תאריך הרשמה: {new Date(c.createdAt).toLocaleDateString("he-IL")}</span>
                                </div>
                              </div>
                            </td>
                            {visibleColumns.phone && (
                              <td className="py-4 font-mono text-xs text-gray-655 text-right">
                                <a 
                                  href={`https://wa.me/${c.phone}`} 
                                  target="_blank" 
                                  rel="noreferrer"
                                  className="hover:text-emerald-600 hover:underline flex flex-row items-center justify-start gap-1.5"
                                >
                                  <Phone className="w-3.5 h-3.5 text-emerald-500" />
                                  <span>{c.phone}</span>
                                </a>
                              </td>
                            )}
                            {visibleColumns.email && <td className="py-4 font-mono text-xs text-gray-500 text-right">{c.email || "---"}</td>}
                            {visibleColumns.visits && <td className="py-4 text-xs font-bold text-gray-700 font-mono text-right">{c.bookingsCount ?? 0}</td>}
                            {visibleColumns.totalSpent && <td className="py-4 font-mono text-xs text-emerald-600 font-bold text-right">{c.totalSpent ?? "₪0"}</td>}
                            {visibleColumns.lastVisit && (
                              <td className="py-4 text-xs font-semibold text-gray-655 font-mono text-right">
                                {c.lastVisit ? c.lastVisit.split("-").reverse().join("/") : "אין ביקור"}
                              </td>
                            )}
                            {visibleColumns.vip && (
                              <td className="py-4 text-right">
                                <button
                                  onClick={() => handleToggleVip(c.id)}
                                  disabled={authorizedUser?.role === 'SUPER_ADMIN' && isEditModeActive ? false : (actionLoading !== null && authorizedUser?.role !== "SUPER_ADMIN")}
                                  className={`p-1.5 rounded-lg border transition-all duration-300 cursor-pointer ${
                                    c.isVip 
                                      ? "bg-amber-100 border-amber-200 text-amber-600" 
                                      : "bg-gray-50 border-gray-200 text-gray-400 hover:text-amber-500"
                                  }`}
                                >
                                  {actionLoading === `vip-${c.id}` ? (
                                    <div className="w-4 h-4 border-2 border-brand-purple border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <Crown className="w-4 h-4 fill-current" />
                                  )}
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

            </div>
          )}

          {/* TAB 4: PRICING & SERVICES VIEW */}
          {activeTab === "services" && (
            <div className="bg-white border border-gray-150 rounded-3xl p-6 shadow-2xs space-y-6">
              <div className="border-b pb-4 flex justify-between items-center gap-4">
                <div>
                  <h3 className="font-extrabold text-[#111827] text-base">ניהול קטלוג / תפריט שירותי יופי</h3>
                  <p className="text-xs text-gray-400">הפעלה, עריכה, הוספה ומחיקת שירותים בזמן אמת</p>
                </div>
                {(authorizedUser.role === "admin" || authorizedUser.role === "staff" || authorizedUser.role === "SUPER_ADMIN") && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleOpenAddService("male")}
                      className="px-3 py-1.5 bg-brand-purple hover:bg-brand-purple/90 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-xs flex flex-row items-center justify-start gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>שירות גברים +</span>
                    </button>
                    <button
                      onClick={() => handleOpenAddService("female")}
                      className="px-3 py-1.5 bg-brand-purple hover:bg-brand-purple/90 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-xs flex flex-row items-center justify-start gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>שירות נשים +</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Stylist Selector Filter (Owner/Admin only) */}
              {(authorizedUser?.role === "admin" || authorizedUser?.role === "SUPER_ADMIN") && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-brand-purple/[0.03] border border-brand-purple/10 rounded-2xl">
                  <div className="space-y-0.5 text-right">
                    <span className="text-xs font-black text-brand-purple block">ניהול קטלוגים מרובים (מצב מנהל)</span>
                    <span className="text-[10px] text-gray-500 block">בחר מעצב שיער כדי לצפות או לערוך את תעריפיו והשירותים שלו בלבד:</span>
                  </div>
                  <select
                    value={selectedServicesStaffId}
                    onChange={(e) => setSelectedServicesStaffId(e.target.value)}
                    className="px-3 py-2 border border-brand-purple/20 bg-white text-xs font-bold rounded-xl outline-none focus:border-brand-purple cursor-pointer text-right min-w-[200px]"
                  >
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        💇‍♂️ {s.name} ({s.role === "admin" ? "מנהל ראשי" : "ספר"})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Current Active Stylist Banner */}
              <div className="p-3 bg-gray-50 border border-gray-150 rounded-xl text-xs flex justify-between items-center flex-row">
                <span className="text-gray-500">הנך צופה בקטלוג של:</span>
                <strong className="text-brand-purple font-extrabold text-sm">
                  {staff.find(s => s.id === selectedServicesStaffId)?.name || selectedServicesStaffId}
                </strong>
              </div>

              {serviceSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl text-center">
                  {serviceSuccess}
                </div>
              )}

              {serviceError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl text-center">
                  {serviceError}
                </div>
              )}

              <div className="space-y-8">
                
                {/* Men Category */}
                <div className="space-y-3">
                  <h4 className="font-bold text-xs text-brand-purple uppercase bg-brand-purple/5 p-2 rounded-lg flex flex-row items-center justify-between gap-2">
                    <div className="flex flex-row items-center gap-2">
                      <Scissors className="w-4 h-4" />
                      <span>שירותי גברים ({maleServices.length})</span>
                    </div>
                    {serviceCategories.male !== false ? (
                      <button
                        onClick={() => handleDeleteCategory("male")}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[10px] font-bold rounded-lg cursor-pointer transition-all"
                      >
                        מחק קטגוריית גברים 🗑️
                      </button>
                    ) : (
                      <span className="text-[10px] text-rose-500 font-extrabold">(הקטגוריה נמחקה עבור עובד זה)</span>
                    )}
                  </h4>

                  {serviceCategories.male === false ? (
                    <div className="p-6 border border-dashed border-rose-200 bg-rose-50/20 rounded-2xl text-center text-xs text-rose-600 font-black flex flex-col items-center justify-center gap-2">
                      <span>קטגוריית גברים נמחקה עבור עובד זה! לקוחות לא ייראו שירותי גברים עבורו ביומן.</span>
                      <button
                        onClick={async () => {
                          try {
                            const res = await fetch("/api/services", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                staffId: selectedServicesStaffId,
                                category: "male",
                                name: "תספורת מבוגר",
                                price: "100",
                                duration: "30"
                              })
                            });
                            if (res.ok) {
                              setServiceSuccess("קטגוריית גברים שוחזרה בהצלחה!");
                              setTimeout(() => setServiceSuccess(""), 3000);
                              await fetchDashboardData();
                            }
                          } catch (err) {
                            console.error(err);
                          }
                        }}
                        className="px-3 py-1 bg-white border border-rose-300 hover:bg-rose-50 text-rose-600 text-[10px] font-bold rounded-lg cursor-pointer transition-all"
                      >
                        שחזר קטגוריית גברים 🔄
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {maleServices.map((s) => {
                        const descVal = s.desc || s.description || "מחיר קבוע לכל סוגי השיער";
                        return (
                          <div key={s.id} className="p-5 border border-gray-150 rounded-2xl bg-white flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-right hover:border-brand-purple/40 transition-all shadow-3xs w-full">
                            <div className="space-y-1.5 flex-1 min-w-0 w-full">
                              <span className="font-extrabold text-sm block text-gray-900 leading-snug">{s.name}</span>
                              <p className="text-xs text-gray-400 block leading-relaxed break-words">{descVal}</p>
                              <div className="flex flex-wrap items-center gap-2.5 pt-1 justify-start">
                                <span className="bg-brand-purple/5 text-brand-purple text-[11px] font-extrabold px-2 py-0.5 rounded-lg font-mono">
                                  ₪{s.price}
                                </span>
                                <span className="bg-gray-100 text-gray-600 text-[11px] font-extrabold px-2 py-0.5 rounded-lg font-mono">
                                  {s.duration} דק׳
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 justify-start shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-gray-100 w-full sm:w-auto">
                              {(authorizedUser.role === "admin" || authorizedUser.role === "staff" || authorizedUser.role === "SUPER_ADMIN") && (
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleOpenEditService(s, "male")}
                                    className="px-3 py-1.5 text-blue-600 hover:bg-blue-50 text-xs font-bold rounded-xl border border-blue-200 cursor-pointer transition-colors"
                                  >
                                    ערוך
                                  </button>
                                  <button
                                    onClick={() => handleDeleteService("male", s.id)}
                                    className="px-3 py-1.5 text-rose-600 hover:bg-rose-50 text-xs font-bold rounded-xl border border-rose-200 cursor-pointer transition-colors"
                                  >
                                    מחק
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Women Category */}
                <div className="space-y-3">
                  <h4 className="font-bold text-xs text-brand-purple uppercase bg-brand-purple/5 p-2 rounded-lg flex flex-row items-center justify-between gap-2">
                    <div className="flex flex-row items-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      <span>שירותי נשים ({femaleServiceTypesList.length})</span>
                    </div>
                    {serviceCategories.female !== false ? (
                      <button
                        onClick={() => handleDeleteCategory("female")}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-[10px] font-bold rounded-lg cursor-pointer transition-all"
                      >
                        מחק קטגוריית נשים 🗑️
                      </button>
                    ) : (
                      <span className="text-[10px] text-rose-500 font-extrabold">(הקטגוריה נמחקה עבור עובד זה)</span>
                    )}
                  </h4>

                  {serviceCategories.female === false ? (
                    <div className="p-6 border border-dashed border-rose-200 bg-rose-50/20 rounded-2xl text-center text-xs text-rose-600 font-black flex flex-col items-center justify-center gap-2">
                      <span>קטגוריית נשים נמחקה עבור עובד זה! לקוחות לא ייראו שירותי נשים עבורו ביומן.</span>
                      <button
                        onClick={async () => {
                          try {
                            const res = await fetch("/api/services", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                staffId: selectedServicesStaffId,
                                category: "female",
                                name: "תספורת ועיצוב קצוות",
                                price: "180",
                                duration: "50"
                              })
                            });
                            if (res.ok) {
                              setServiceSuccess("קטגוריית נשים שוחזרה בהצלחה!");
                              setTimeout(() => setServiceSuccess(""), 3000);
                              await fetchDashboardData();
                            }
                          } catch (err) {
                            console.error(err);
                          }
                        }}
                        className="px-3 py-1 bg-white border border-rose-300 hover:bg-rose-50 text-rose-600 text-[10px] font-bold rounded-lg cursor-pointer transition-all"
                      >
                        שחזר קטגוריית נשים 🔄
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {femaleServiceTypesList.map((s) => {
                        const descVal = s.desc || s.description || "אין תיאור נוסף";
                        return (
                          <div key={s.id} className="p-5 border border-gray-150 rounded-2xl bg-[#fafafa] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-right hover:border-brand-purple/40 transition-all shadow-3xs w-full">
                            <div className="space-y-1.5 flex-1 min-w-0 w-full">
                              <span className="font-extrabold text-sm block text-gray-900 leading-snug">{s.name}</span>
                              <p className="text-xs text-gray-400 block leading-relaxed break-words">{descVal}</p>
                              <div className="flex flex-wrap items-center gap-2.5 pt-1 justify-start">
                                <span className="bg-brand-purple/5 text-brand-purple text-[11px] font-extrabold px-2 py-0.5 rounded-lg font-mono">
                                  החל מ-₪{s.priceBase}
                                </span>
                                <span className="bg-gray-100 text-gray-600 text-[11px] font-extrabold px-2 py-0.5 rounded-lg font-mono">
                                  {s.durationBase} דק׳+
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 justify-start shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-gray-100 w-full sm:w-auto">
                              {(authorizedUser.role === "admin" || authorizedUser.role === "staff" || authorizedUser.role === "SUPER_ADMIN") && (
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleOpenEditService(s, "female")}
                                    className="px-3 py-1.5 text-blue-600 hover:bg-blue-50 text-xs font-bold rounded-xl border border-blue-200 cursor-pointer transition-colors"
                                  >
                                    ערוך
                                  </button>
                                  <button
                                    onClick={() => handleDeleteService("female", s.id)}
                                    className="px-3 py-1.5 text-rose-600 hover:bg-rose-50 text-xs font-bold rounded-xl border border-rose-200 cursor-pointer transition-colors"
                                  >
                                    מחק
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* TAB 5: STAFF & CREW */}
          {activeTab === "staff" && (
            <div className="bg-white border border-gray-150 rounded-3xl p-6 shadow-2xs space-y-4">
              <div className="border-b pb-4 mb-4 flex justify-between items-center">
                <h3 className="font-extrabold text-[#111827] text-base">צוות מעצבי השיער של הסלון</h3>
                <span className="text-xs text-gray-400">בקרת הרשאות וקוד גישה</span>
              </div>

              {staffError && (
                <div className="p-2.5 bg-rose-50 border border-rose-100 text-rose-800 text-xs rounded-xl text-center font-bold">
                  {staffError}
                </div>
              )}
              {staffSuccess && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs rounded-xl text-center font-bold animate-pulse">
                  {staffSuccess}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {staff.map((member) => {
                  const isEditing = editingStaffId === member.id;
                  return (
                    <div key={member.id} className="p-5 border rounded-2xl flex flex-col justify-between hover:border-brand-purple transition-all duration-300 bg-white shadow-2xs space-y-4">
                      {isEditing ? (
                        <div className="space-y-3 text-right" dir="rtl">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-500 block text-right">שם העובד:</label>
                            <input
                              type="text"
                              value={editingStaffForm.name}
                              onChange={(e) => setEditingStaffForm({ ...editingStaffForm, name: e.target.value })}
                              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-xl text-xs text-right outline-none focus:border-brand-purple"
                            />
                          </div>
                          
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-500 block text-right">תפקיד והרשאה:</label>
                            <select
                              value={editingStaffForm.role}
                              onChange={(e) => setEditingStaffForm({ ...editingStaffForm, role: e.target.value })}
                              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-xl text-xs text-right outline-none bg-white focus:border-brand-purple cursor-pointer font-bold"
                            >
                              <option value="staff">ספר צוות (סנדבוקס)</option>
                              <option value="admin">מנהל (גישה מלאה)</option>
                              <option value="SUPER_ADMIN">מנהל מערכת ראשי (SUPER_ADMIN)</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-gray-500 block text-right">קוד גישה סודי:</label>
                            <input
                              type="text"
                              value={editingStaffForm.accessCode}
                              onChange={(e) => setEditingStaffForm({ ...editingStaffForm, accessCode: e.target.value })}
                              className="w-full px-2.5 py-1.5 border border-gray-200 rounded-xl text-xs text-right font-mono outline-none focus:border-brand-purple"
                            />
                          </div>

                          <div className="flex justify-end gap-2 pt-2">
                            <button
                              onClick={() => handleCancelEditStaff()}
                              className="px-3 py-1.5 border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                            >
                              ביטול
                            </button>
                            <button
                              onClick={() => handleSaveStaffUpdate(member.id)}
                              className="px-3 py-1.5 bg-brand-purple hover:bg-brand-purple/95 text-white text-xs font-bold rounded-xl cursor-pointer transition-colors"
                            >
                              שמור 💾
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex justify-between items-start">
                            <div className="text-right">
                              <h4 className="font-bold text-base text-gray-900 flex flex-row items-center justify-start gap-1.5">
                                <span>{member.name}</span>
                                {member.role === "admin" && (
                                  <span className="px-1.5 py-0.5 bg-brand-purple/10 text-brand-purple text-[8px] font-bold rounded">
                                    מנהל ראשי
                                  </span>
                                )}
                                {member.role === "SUPER_ADMIN" && (
                                  <span className="px-1.5 py-0.5 bg-amber-500 text-white text-[8px] font-black rounded border border-amber-600">
                                    SUPER_ADMIN
                                  </span>
                                )}
                              </h4>
                              <p className="text-xs text-gray-400 mt-1">מזהה פנימי: {member.id}</p>
                            </div>
                            <Shield className="w-8 h-8 text-brand-purple/20" />
                          </div>

                          <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between text-xs">
                            <span className="text-gray-500">קוד גישה סודי ליומן אדמין:</span>
                            <strong className="font-mono text-brand-purple text-sm tracking-widest">{member.accessCode}</strong>
                          </div>

                          {authorizedUser?.role === "SUPER_ADMIN" && (
                            <div className="flex gap-2 justify-end pt-3 mt-3 border-t border-dashed border-gray-100">
                              <button
                                onClick={() => handleStartEditStaff(member)}
                                className="px-3 py-1.5 border border-blue-200 text-blue-600 hover:bg-blue-50 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                              >
                                ערוך פרטים 📝
                              </button>
                              {member.id !== "super_master" && member.id !== "matan" && (
                                <button
                                  onClick={() => handleDeleteStaffMember(member.id, member.name)}
                                  className="px-3 py-1.5 border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                                >
                                  מחק עובד 🗑️
                                </button>
                              )}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 6: REPORTS & CHARTS */}
          {activeTab === "reports" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              
              {/* Service Categories visual share and pie simulation */}
              <div className="bg-white border border-gray-150 rounded-3xl p-6 shadow-2xs text-right">
                <div className="border-b pb-4 mb-5">
                  <h4 className="font-extrabold text-[#111827] text-sm">פופולריות קטגוריות שירותים</h4>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span>תספורות ועיצוב גברים</span>
                      <span className="font-mono text-gray-500">65% (מבוסס יומן)</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2.5">
                      <div className="bg-brand-purple h-2.5 rounded-full" style={{ width: "65%" }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span>תספורת וקצוות נשים</span>
                      <span className="font-mono text-gray-500">20%</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2.5">
                      <div className="bg-pink-500 h-2.5 rounded-full" style={{ width: "20%" }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span>פן ועיצוב קלאסי</span>
                      <span className="font-mono text-gray-500">15%</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2.5">
                      <div className="bg-blue-500 h-2.5 rounded-full" style={{ width: "15%" }}></div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Performance per staff member */}
              <div className="bg-white border border-gray-150 rounded-3xl p-6 shadow-2xs text-right">
                <div className="border-b pb-4 mb-5">
                  <h4 className="font-extrabold text-[#111827] text-sm">נתח הזמנות ועבודה לפי ספר</h4>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span>מתן אלון (ממוצע חודשי)</span>
                      <span className="font-mono text-gray-500">75% (בעלים ומאסטר)</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2.5">
                      <div className="bg-brand-purple h-2.5 rounded-full" style={{ width: "75%" }}></div>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span>נאור עזרן (ספר שכיר)</span>
                      <span className="font-mono text-gray-500">25%</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2.5">
                      <div className="bg-amber-500 h-2.5 rounded-full" style={{ width: "25%" }}></div>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* TAB 7: SETTINGS */}
          {activeTab === "settings" && (
            <div className="bg-white border border-gray-150 rounded-3xl p-6 shadow-2xs text-right" dir="rtl">
              <div className="border-b pb-4 mb-5 flex justify-between items-center">
                <div>
                  <h3 className="font-extrabold text-[#111827] text-base">הגדרות מערכת "מאסטר-תור"</h3>
                  <p className="text-xs text-gray-400 mt-1">ניהול פרמטרים עסקיים, שעות פעילות וחיבורי API חיצוניים.</p>
                </div>
                <Settings className="w-5 h-5 text-brand-purple" />
              </div>

              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Dynamic Staff Working Hours Configurator */}
                  {(() => {
                    const targetHoursStaffId = selectedHoursStaffId || (authorizedUser?.role === "SUPER_ADMIN" ? "matan" : authorizedUser?.id) || "matan";
                    const defaultHours = [
                      { dayIndex: 0, dayName: "ראשון", enabled: true, startTime: "09:00", endTime: "18:00" },
                      { dayIndex: 1, dayName: "שני", enabled: true, startTime: "09:00", endTime: "18:00" },
                      { dayIndex: 2, dayName: "שלישי", enabled: true, startTime: "09:00", endTime: "18:00" },
                      { dayIndex: 3, dayName: "רביעי", enabled: true, startTime: "09:00", endTime: "18:00" },
                      { dayIndex: 4, dayName: "חמישי", enabled: true, startTime: "09:00", endTime: "18:00" },
                      { dayIndex: 5, dayName: "שישי", enabled: false, startTime: "09:00", endTime: "13:00" },
                      { dayIndex: 6, dayName: "שבת", enabled: false, startTime: "09:00", endTime: "18:00" }
                    ];
                    const activeHours = staffHours[targetHoursStaffId] || defaultHours;

                    const timeOptions = [];
                    for (let h = 7; h <= 22; h++) {
                      const hh = String(h).padStart(2, "0");
                      timeOptions.push(`${hh}:00`);
                      timeOptions.push(`${hh}:30`);
                    }

                    return (
                      <div className="p-5 border rounded-2xl bg-gray-50/30 text-right space-y-4">
                        <div className="flex justify-between items-center pb-2 border-b border-gray-200 gap-4">
                          <h4 className="font-bold text-xs text-brand-purple flex items-center gap-2">
                            <Clock className="w-4 h-4" />
                            <span>ניהול שעות פעילות אישיות</span>
                          </h4>
                          
                          {/* Shop Owner Overhead Dropdown */}
                          {(authorizedUser?.role === "admin" || authorizedUser?.role === "SUPER_ADMIN") && (
                            <select
                              value={targetHoursStaffId}
                              onChange={(e) => setSelectedHoursStaffId(e.target.value)}
                              className="px-2.5 py-1 border border-gray-250 rounded-xl text-xs outline-none bg-white font-semibold text-gray-700 cursor-pointer"
                            >
                              {staff.map(s => (
                                <option key={s.id} value={s.id}>{s.name} ({s.role === "admin" ? "מנהל" : "צוות"})</option>
                              ))}
                            </select>
                          )}
                        </div>

                        <div className="space-y-3">
                          {activeHours.map((day: any) => (
                            <div key={day.dayIndex} className="flex flex-wrap items-center justify-between text-xs gap-3 p-2 bg-white rounded-xl border border-gray-100">
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  id={`day-chk-${day.dayIndex}`}
                                  checked={day.enabled}
                                  onChange={(e) => {
                                    const updated = activeHours.map((h: any) => h.dayIndex === day.dayIndex ? { ...h, enabled: e.target.checked } : h);
                                    handleSaveStaffHours(targetHoursStaffId, updated);
                                  }}
                                  className="w-4 h-4 text-brand-purple rounded border-gray-300 focus:ring-brand-purple cursor-pointer"
                                />
                                <label htmlFor={`day-chk-${day.dayIndex}`} className="font-bold text-gray-800 cursor-pointer w-12 text-right">
                                  יום {day.dayName}
                                </label>
                              </div>

                              {day.enabled ? (
                                <div className="flex items-center gap-2">
                                  <span className="text-gray-400 text-[10px]">תחילת עבודה:</span>
                                  <select
                                    value={day.startTime || "09:00"}
                                    onChange={(e) => {
                                      const updated = activeHours.map((h: any) => h.dayIndex === day.dayIndex ? { ...h, startTime: e.target.value } : h);
                                      handleSaveStaffHours(targetHoursStaffId, updated);
                                    }}
                                    className="px-1.5 py-0.5 border border-gray-200 rounded-md text-[11px] bg-white text-gray-700 font-semibold cursor-pointer"
                                  >
                                    {timeOptions.map(t => <option key={t} value={t}>{t}</option>)}
                                  </select>

                                  <span className="text-gray-400 text-[10px] mr-2">סיום עבודה:</span>
                                  <select
                                    value={day.endTime || "18:00"}
                                    onChange={(e) => {
                                      const updated = activeHours.map((h: any) => h.dayIndex === day.dayIndex ? { ...h, endTime: e.target.value } : h);
                                      handleSaveStaffHours(targetHoursStaffId, updated);
                                    }}
                                    className="px-1.5 py-0.5 border border-gray-200 rounded-md text-[11px] bg-white text-gray-700 font-semibold cursor-pointer"
                                  >
                                    {timeOptions.map(t => <option key={t} value={t}>{t}</option>)}
                                  </select>
                                </div>
                              ) : (
                                <span className="text-rose-500 font-semibold text-[11px] bg-rose-50 px-2 py-0.5 rounded-lg">סגור ללא קבלת תורים</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* WhatsApp Connection */}
                  <div className="p-5 border rounded-2xl space-y-3 bg-gray-50/30">
                    <h4 className="font-bold text-xs text-emerald-600 flex flex-row items-center justify-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span>התראות WhatsApp</span>
                    </h4>
                    <div className="text-xs space-y-1 text-gray-655">
                      <p className="font-medium text-emerald-700">✓ חיבור API פעיל (Sandbox)</p>
                      <p className="text-[10px] text-gray-400 mt-1 leading-relaxed">
                        שליחת הודעת אישור אוטומטית בעת רישום תור ב-Booking Wizard והתראה על רשימות המתנה.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Staff Access Control Settings */}
                <div className="p-5 border border-gray-150 rounded-2xl space-y-4">
                  <h4 className="font-bold text-xs text-gray-900 flex flex-row items-center justify-start gap-2">
                    <Shield className="w-4 h-4 text-brand-purple" />
                    <span>בקרת הרשאות וקודים סודיים</span>
                  </h4>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    מערכת "מאסטר-תור" פועלת בשיטת כניסת צוות מאובטחת. כל עובד מקבל קוד גישה המגביל את פעילותו בהתאם לדרגתו:
                  </p>
                  <div className="space-y-2 text-xs">
                    {staff.map((member) => (
                      <div key={member.id} className="p-3 bg-white border border-gray-100 rounded-xl flex justify-between items-center">
                        <div className="text-right">
                          <span className="font-bold">{member.name} ({member.role === "admin" ? "מנהל ראשי" : "ספר צוות"})</span>
                          <span className="text-[10px] text-gray-400 block">
                            {member.role === "admin" ? "גישה מלאה לכל המסכים וה-KPIs במערכת" : "צפייה בתורים שלו בלבד, ללא גישה לקבצי לקוחות, תעריפים או דוחות"}
                          </span>
                        </div>
                        <span className="font-mono text-brand-purple font-bold">{(authorizedUser?.id === "matan" || authorizedUser?.role === "SUPER_ADMIN") ? member.accessCode : "••••••"}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Owner Exclusive: Staff User Creation & Management Form */}
                {(authorizedUser.id === "matan" || authorizedUser?.role === "SUPER_ADMIN") && (
                  <div className="p-6 border border-brand-purple/20 bg-brand-purple/[0.01] rounded-3xl space-y-5">
                    <div className="flex flex-row items-center justify-between pb-3 border-b border-brand-purple/10">
                      <div className="flex flex-row items-center gap-2">
                        <UserPlus className="w-5 h-5 text-brand-purple" />
                        <h4 className="font-extrabold text-sm text-gray-900">הקמת ספר/עובד חדש לצוות (אשף הגדרות רב-שלבי)</h4>
                      </div>
                      <span className="bg-brand-purple/10 text-brand-purple text-[10px] font-black px-2.5 py-1 rounded-full">
                        שלב {addStaffStep} מתוך 2
                      </span>
                    </div>

                    {userFormError && (
                      <div className="p-3 bg-rose-50 border border-rose-100 text-rose-800 text-xs rounded-xl text-center font-bold">
                        {userFormError}
                      </div>
                    )}
                    {userFormSuccess && (
                      <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs rounded-xl text-center font-bold animate-pulse">
                        {userFormSuccess}
                      </div>
                    )}

                    {addStaffStep === 1 ? (
                      <div className="space-y-4">
                        <p className="text-xs text-gray-500 leading-relaxed">
                          שלב 1: הזן את פרטי הזיהוי הבסיסיים של איש הצוות החדש, קבע את קוד הגישה האישי שלו למערכת ותפקידו.
                        </p>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div className="space-y-1 text-right">
                            <label className="text-[11px] font-black text-gray-700">שם הספר/העובד החדש:</label>
                            <input
                              type="text"
                              placeholder="למשל: יובל כהן"
                              value={newUserForm.name}
                              onChange={(e) => setNewUserForm({ ...newUserForm, name: e.target.value })}
                              className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:border-brand-purple outline-none text-right font-bold"
                            />
                          </div>

                          <div className="space-y-1 text-right">
                            <label className="text-[11px] font-black text-gray-700">תפקיד במערכת:</label>
                            <select
                              value={newUserForm.role}
                              onChange={(e) => setNewUserForm({ ...newUserForm, role: e.target.value as "admin" | "staff" })}
                              className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:border-brand-purple outline-none text-right font-bold"
                            >
                              <option value="staff">💇‍♂️ ספר שכיר / מעצב צוות (Staff)</option>
                              <option value="admin">🛡️ מנהל מערכת ראשי (Admin)</option>
                            </select>
                          </div>

                          <div className="space-y-1 text-right">
                            <label className="text-[11px] font-black text-gray-700">קוד גישה סודי (אישי לכניסה):</label>
                            <input
                              type="text"
                              placeholder="4-6 ספרות, למשל: 456123"
                              value={newUserForm.accessCode}
                              onChange={(e) => setNewUserForm({ ...newUserForm, accessCode: e.target.value.replace(/\D/g, "") })}
                              className="w-full px-3 py-2 border rounded-xl text-xs font-mono text-left bg-white focus:border-brand-purple outline-none font-bold"
                            />
                          </div>
                        </div>

                        <div className="text-left pt-2 border-t">
                          <button
                            type="button"
                            onClick={() => {
                              if (!newUserForm.name.trim() || !newUserForm.accessCode.trim()) {
                                setUserFormError("נא למלא את כל שדות העובד להמשך!");
                                return;
                              }
                              if (newUserForm.accessCode.trim().length < 4) {
                                setUserFormError("קוד הגישה חייב להיות לפחות 4 ספרות!");
                                return;
                              }
                              setUserFormError("");
                              
                              // Initialize Stage 2 dynamic service list templates if empty
                              if (wizardMaleServices.length === 0) {
                                setWizardMaleServices([
                                  { id: "m1", name: "תספורת גברים פרימיום", duration: "30", price: "100", enabled: true, desc: "כולל חפיפה ועיצוב קלאסי" },
                                  { id: "m2", name: "סידור ועיצוב זקן", duration: "15", price: "50", enabled: true, desc: "גילוח מותאם אישי במספריים ומכונה" },
                                  { id: "m3", name: "תספורת ילדים (עד גיל 12)", duration: "25", price: "80", enabled: true, desc: "עיצוב סבלני ונינוח לילדים" }
                                ]);
                              }
                              if (wizardFemaleServices.length === 0) {
                                setWizardFemaleServices([
                                  { id: "f1", name: "תספורת ועיצוב קצוות", duration: "50", price: "180", enabled: true, desc: "טיפול שיער קלאסי מותאם אישית" },
                                  { id: "f2", name: "צבע או גוונים מעוצבים", duration: "90", price: "250", enabled: true, desc: "גוונים בהתאמה לגוון עור פנים" },
                                  { id: "f3", name: "פן פרימיום ועיצוב מלא", duration: "40", price: "100", enabled: true, desc: "חפיפה ופן חלק או גלי לבחירה" }
                                ]);
                              }
                              setAddStaffStep(2);
                            }}
                            className="px-5 py-2.5 bg-brand-purple hover:bg-brand-purple/90 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-xs flex flex-row items-center justify-start gap-1.5"
                          >
                            <span>המשך לשלב 2: תפריט שירותים ומחירים</span>
                            <span>➔</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="space-y-1 text-right bg-brand-purple/5 p-4 rounded-2xl">
                          <span className="text-xs font-extrabold text-brand-purple block">הגדרת קטלוג שירותים עבור: {newUserForm.name}</span>
                          <span className="text-[10px] text-gray-500 block leading-relaxed">
                            בשלב זה תוכל לקבוע אילו קטגוריות ושירותים יהיו זמינים עבור עובד זה, לשנות את המחירים שלהם או משך הזמן, ואף להוסיף שירותים מותאמים אישית.
                          </span>
                        </div>

                        {/* Category active toggles */}
                        <div className="p-4 border rounded-2xl bg-white space-y-3">
                          <span className="text-xs font-bold text-gray-800 block text-right">קטגוריות מופעלות עבורו ביומן:</span>
                          <div className="flex flex-row flex-wrap gap-4 text-xs">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={wizardCategories.male}
                                onChange={(e) => setWizardCategories({ ...wizardCategories, male: e.target.checked })}
                                className="w-4 h-4 text-brand-purple rounded border-gray-300 focus:ring-brand-purple cursor-pointer"
                              />
                              <span className="font-bold text-gray-700">קטגוריית גברים פעילה</span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={wizardCategories.female}
                                onChange={(e) => setWizardCategories({ ...wizardCategories, female: e.target.checked })}
                                className="w-4 h-4 text-brand-purple rounded border-gray-300 focus:ring-brand-purple cursor-pointer"
                              />
                              <span className="font-bold text-gray-700">קטגוריית נשים פעילה</span>
                            </label>
                          </div>
                        </div>

                        {/* Male services editor */}
                        {wizardCategories.male && (
                          <div className="space-y-3">
                            <span className="text-xs font-black text-brand-purple block text-right">👨 שירותי גברים זמינים:</span>
                            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                              {wizardMaleServices.map((s, idx) => (
                                <div key={s.id || idx} className="p-3 bg-white border border-gray-150 rounded-xl flex flex-wrap items-center justify-between gap-3 text-right">
                                  <div className="flex items-center gap-2.5">
                                    <input
                                      type="checkbox"
                                      checked={s.enabled}
                                      onChange={(e) => {
                                        const updated = [...wizardMaleServices];
                                        updated[idx].enabled = e.target.checked;
                                        setWizardMaleServices(updated);
                                      }}
                                      className="w-4 h-4 text-brand-purple rounded border-gray-300 focus:ring-brand-purple cursor-pointer"
                                    />
                                    <span className="text-xs font-bold text-gray-800">{s.name}</span>
                                  </div>

                                  {s.enabled && (
                                    <div className="flex items-center gap-2 font-mono text-xs">
                                      <div className="flex items-center gap-1">
                                        <span className="text-gray-400 text-[10px]">מחיר:</span>
                                        <input
                                          type="text"
                                          value={s.price}
                                          onChange={(e) => {
                                            const updated = [...wizardMaleServices];
                                            updated[idx].price = e.target.value.replace(/\D/g, "");
                                            setWizardMaleServices(updated);
                                          }}
                                          className="w-14 px-1.5 py-0.5 border rounded bg-gray-50 text-center font-bold text-gray-700 focus:bg-white"
                                        />
                                        <span>₪</span>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <span className="text-gray-400 text-[10px] mr-1">זמן:</span>
                                        <input
                                          type="text"
                                          value={s.duration}
                                          onChange={(e) => {
                                            const updated = [...wizardMaleServices];
                                            updated[idx].duration = e.target.value.replace(/\D/g, "");
                                            setWizardMaleServices(updated);
                                          }}
                                          className="w-12 px-1.5 py-0.5 border rounded bg-gray-50 text-center font-bold text-gray-700 focus:bg-white"
                                        />
                                        <span>דק׳</span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Female services editor */}
                        {wizardCategories.female && (
                          <div className="space-y-3">
                            <span className="text-xs font-black text-brand-purple block text-right">👩 שירותי נשים זמינים:</span>
                            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                              {wizardFemaleServices.map((s, idx) => (
                                <div key={s.id || idx} className="p-3 bg-white border border-gray-150 rounded-xl flex flex-wrap items-center justify-between gap-3 text-right">
                                  <div className="flex items-center gap-2.5">
                                    <input
                                      type="checkbox"
                                      checked={s.enabled}
                                      onChange={(e) => {
                                        const updated = [...wizardFemaleServices];
                                        updated[idx].enabled = e.target.checked;
                                        setWizardFemaleServices(updated);
                                      }}
                                      className="w-4 h-4 text-brand-purple rounded border-gray-300 focus:ring-brand-purple cursor-pointer"
                                    />
                                    <span className="text-xs font-bold text-gray-800">{s.name}</span>
                                  </div>

                                  {s.enabled && (
                                    <div className="flex items-center gap-2 font-mono text-xs">
                                      <div className="flex items-center gap-1">
                                        <span className="text-gray-400 text-[10px]">מחיר:</span>
                                        <input
                                          type="text"
                                          value={s.price}
                                          onChange={(e) => {
                                            const updated = [...wizardFemaleServices];
                                            updated[idx].price = e.target.value.replace(/\D/g, "");
                                            setWizardFemaleServices(updated);
                                          }}
                                          className="w-14 px-1.5 py-0.5 border rounded bg-gray-50 text-center font-bold text-gray-700 focus:bg-white"
                                        />
                                        <span>₪</span>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <span className="text-gray-400 text-[10px] mr-1">זמן:</span>
                                        <input
                                          type="text"
                                          value={s.duration}
                                          onChange={(e) => {
                                            const updated = [...wizardFemaleServices];
                                            updated[idx].duration = e.target.value.replace(/\D/g, "");
                                            setWizardFemaleServices(updated);
                                          }}
                                          className="w-12 px-1.5 py-0.5 border rounded bg-gray-50 text-center font-bold text-gray-700 focus:bg-white"
                                        />
                                        <span>דק׳</span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Inline Custom Service Adding Form */}
                        <div className="p-4 border border-dashed rounded-2xl bg-gray-50/50 space-y-3">
                          <span className="text-xs font-bold text-gray-800 block text-right">➕ הוסף שירות מותאם אישית חדש לעובד זה:</span>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-right text-xs">
                            <div className="space-y-1">
                              <label className="text-[10px] text-gray-500">קטגוריה:</label>
                              <select
                                value={wizardCustomService.category}
                                onChange={(e) => setWizardCustomService({ ...wizardCustomService, category: e.target.value as "male" | "female" })}
                                className="w-full px-2 py-1.5 border rounded-lg bg-white"
                              >
                                <option value="male">גברים 👨</option>
                                <option value="female">נשים 👩</option>
                              </select>
                            </div>
                            <div className="space-y-1 sm:col-span-2">
                              <label className="text-[10px] text-gray-500">שם השירות:</label>
                              <input
                                type="text"
                                placeholder="למשל: תספורת פייד ייחודית"
                                value={wizardCustomService.name}
                                onChange={(e) => setWizardCustomService({ ...wizardCustomService, name: e.target.value })}
                                className="w-full px-2 py-1.5 border rounded-lg bg-white font-bold"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] text-gray-500">מחיר (₪):</label>
                              <input
                                type="text"
                                placeholder="120"
                                value={wizardCustomService.price}
                                onChange={(e) => setWizardCustomService({ ...wizardCustomService, price: e.target.value.replace(/\D/g, "") })}
                                className="w-full px-2 py-1.5 border rounded-lg bg-white text-center font-mono"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] text-gray-500">זמן (דקות):</label>
                              <input
                                type="text"
                                placeholder="35"
                                value={wizardCustomService.duration}
                                onChange={(e) => setWizardCustomService({ ...wizardCustomService, duration: e.target.value.replace(/\D/g, "") })}
                                className="w-full px-2 py-1.5 border rounded-lg bg-white text-center font-mono"
                              />
                            </div>
                            <div className="sm:col-span-4 text-left pt-2">
                              <button
                                type="button"
                                onClick={() => {
                                  if (!wizardCustomService.name.trim() || !wizardCustomService.price || !wizardCustomService.duration) {
                                    alert("נא למלא שם שירות, מחיר וזמן");
                                    return;
                                  }
                                  const newItem = {
                                    id: `custom_${Date.now()}`,
                                    name: wizardCustomService.name,
                                    price: wizardCustomService.price,
                                    duration: wizardCustomService.duration,
                                    enabled: true,
                                    desc: wizardCustomService.desc || "שירות מותאם אישית מיוחד"
                                  };
                                  if (wizardCustomService.category === "male") {
                                    setWizardMaleServices([...wizardMaleServices, newItem]);
                                  } else {
                                    setWizardFemaleServices([...wizardFemaleServices, newItem]);
                                  }
                                  // Reset inline form
                                  setWizardCustomService({
                                    category: "male",
                                    name: "",
                                    price: "",
                                    duration: "",
                                    desc: ""
                                  });
                                  setServiceSuccess("השירות המותאם אישית התווסף בהצלחה לרשימה הזמנית של העובד!");
                                  setTimeout(() => setServiceSuccess(""), 3000);
                                }}
                                className="px-3 py-1.5 bg-brand-purple hover:bg-brand-purple/90 text-white text-[11px] font-bold rounded-lg cursor-pointer"
                              >
                                הוסף שירות זה לרשימה 🎯
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex flex-row justify-between items-center pt-4 border-t gap-3">
                          <button
                            type="button"
                            onClick={() => setAddStaffStep(1)}
                            className="px-4 py-2 border border-gray-250 hover:bg-gray-100 text-gray-600 rounded-xl text-xs font-bold cursor-pointer"
                          >
                            ⬅️ חזור לשלב 1
                          </button>

                          <button
                            type="button"
                            disabled={authorizedUser?.role === 'SUPER_ADMIN' && isEditModeActive ? false : userFormLoading}
                            onClick={async () => {
                              try {
                                setUserFormLoading(true);
                                setUserFormError("");
                                setUserFormSuccess("");

                                // Filter active services and map fields correctly
                                const activeMale = wizardMaleServices
                                  .filter(s => s.enabled)
                                  .map(s => ({
                                    id: s.id,
                                    name: s.name,
                                    price: Number(s.price),
                                    duration: Number(s.duration),
                                    desc: s.desc || "מחיר קבוע לכל סוגי השיער"
                                  }));

                                const activeFemale = wizardFemaleServices
                                  .filter(s => s.enabled)
                                  .map(s => ({
                                    id: s.id,
                                    name: s.name,
                                    priceBase: Number(s.price),
                                    durationBase: Number(s.duration),
                                    desc: s.desc || "אין תיאור נוסף"
                                  }));

                                const payload = {
                                  name: newUserForm.name,
                                  role: newUserForm.role,
                                  accessCode: newUserForm.accessCode,
                                  services: {
                                    maleServices: activeMale,
                                    femaleServiceTypesList: activeFemale,
                                    combinedServices: [],
                                    categories: wizardCategories
                                  }
                                };

                                const response = await fetch("/api/admin/staff", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify(payload),
                                });
                                const data = await response.json();
                                if (!response.ok) {
                                  throw new Error(data.error || "שגיאה ביצירת העובד");
                                }
                                setUserFormSuccess(`העובד "${newUserForm.name}" נוסף למערכת בהצלחה עם הגדרת קטלוג מותאם אישית!`);
                                setNewUserForm({ name: "", role: "staff", accessCode: "" });
                                setAddStaffStep(1);
                                setWizardMaleServices([]);
                                setWizardFemaleServices([]);
                                await fetchDashboardData();
                              } catch (err: any) {
                                setUserFormError(err.message || "שגיאה בחיבור לשרת");
                              } finally {
                                setUserFormLoading(false);
                              }
                            }}
                            className="px-5 py-2.5 bg-brand-purple hover:bg-brand-purple-hover text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-sm disabled:opacity-50"
                          >
                            {userFormLoading ? "שומר נתונים..." : "שמור עובד והשלם הגדרה! 💾"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      )}
      </>
      )}

      {/* Interactive Service CRUD Management Configuration Modal */}
      {showServiceModal && (
        <div className="fixed inset-0 bg-[#000000]/40 backdrop-blur-xs flex items-center justify-center z-[9999] animate-fade-in p-4" dir="ltr">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full border border-gray-150 shadow-2xl space-y-5 text-right relative">
            <button
              onClick={() => setShowServiceModal(false)}
              className="absolute right-4 top-4 p-1.5 text-gray-400 hover:text-gray-755 hover:bg-gray-100 rounded-lg cursor-pointer transition-all"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="font-extrabold text-[#111827] text-lg">
                {editingService ? "עריכת שירות יופי" : "הוספת שירות יופי חדש"}
              </h3>
              <p className="text-xs text-gray-400">
                {serviceForm.category === "male" ? "קטגוריה: שירותי גברים" : "קטגוריה: שירותי נשים"}
              </p>
            </div>

            {serviceError && (
              <div className="p-2.5 bg-rose-50 border border-rose-100 text-rose-800 text-xs rounded-xl text-center">
                {serviceError}
              </div>
            )}
            {serviceSuccess && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-100 text-emerald-800 text-xs rounded-xl text-center">
                {serviceSuccess}
              </div>
            )}

            <form onSubmit={handleServiceSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-500 block">שם השירות:</label>
                <input 
                  type="text" 
                  required 
                  placeholder="למשל: תספורת ודירוג פרימיום"
                  value={serviceForm.name}
                  onChange={(e) => setServiceForm({...serviceForm, name: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs text-left outline-none focus:border-brand-purple"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 block">מחיר (₪):</label>
                  <input 
                    type="number" 
                    required 
                    placeholder="100"
                    value={serviceForm.price}
                    onChange={(e) => setServiceForm({...serviceForm, price: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs text-left outline-none focus:border-brand-purple"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-gray-500 block">משך זמן (דקות):</label>
                  <input 
                    type="number" 
                    required 
                    placeholder="30"
                    value={serviceForm.duration}
                    onChange={(e) => setServiceForm({...serviceForm, duration: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs text-left outline-none focus:border-brand-purple"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-gray-500 block">תיאור השירות (אופציונלי):</label>
                <textarea 
                  placeholder="פירוט חפיפה, מסכה, קצוות וכד׳"
                  value={serviceForm.desc}
                  rows={3}
                  onChange={(e) => setServiceForm({...serviceForm, desc: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs text-left outline-none focus:border-brand-purple resize-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button 
                  type="button"
                  onClick={() => setShowServiceModal(false)}
                  className="px-4 py-2 border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-bold rounded-xl cursor-pointer transition-colors"
                >
                  ביטול
                </button>
                <button 
                  type="submit"
                  className="px-4 py-2 bg-brand-purple hover:bg-brand-purple-hover text-white text-xs font-bold rounded-xl cursor-pointer transition-colors shadow-sm"
                >
                  {editingService ? "שמור שינויים" : "הוסף שירות"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 bg-[#000000]/40 backdrop-blur-xs flex items-center justify-center z-[99999] animate-fade-in p-4" dir="rtl">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full border border-gray-150 shadow-2xl space-y-5 text-right relative">
            <div className="flex items-center gap-3 border-b border-gray-100 pb-3">
              <div className="p-2 bg-rose-50 text-rose-500 rounded-xl">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-[#111827] text-base">
                {confirmModal.title}
              </h3>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              {confirmModal.message}
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl cursor-pointer transition-colors"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={confirmModal.onConfirm}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl cursor-pointer transition-colors shadow-sm"
              >
                אישור ומחיקה
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
      </div>
    </div>
  );
}
