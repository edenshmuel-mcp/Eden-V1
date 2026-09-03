import React, { useState } from "react";
import StepStaff from "./steps/StepStaff";
import StepGender from "./steps/StepGender";
import StepService, { ServiceSelection } from "./steps/StepService";
import StepDateTime from "./steps/StepDateTime";
import StepDetails from "./steps/StepDetails";
import StepSuccess from "./steps/StepSuccess";
import FAQ from "./components/FAQ";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRightFromBracket } from "@fortawesome/free-solid-svg-icons";
import { Button } from "../../components/ui/button";
import { getBookingCatalog, getLegacyServicesForStaff } from "../../services/catalog";
import {
  appointmentStartFromLocal,
  createAppointment,
} from "../../services/appointments";
import { getPublicErrorMessage } from "../../services/errors";
import {
  MASTER_TOR_BRANCH_ID,
  MASTER_TOR_BUSINESS_ID,
} from "../../lib/constants";

interface BookingWizardProps {
  onBackToAuth?: () => void;
  onActivityChange?: (active: boolean) => void;
  userEmail?: string;
  bookingMode: "authenticated" | "guest";
  initialFullName?: string;
  key?: string;
}

export default function BookingWizard({
  onBackToAuth,
  onActivityChange,
  userEmail,
  bookingMode,
  initialFullName = "",
}: BookingWizardProps) {
  const hasMounted = React.useRef(false);
  // Wizard States
  const [step, setStep] = useState<number>(1);
  const [selectedStylist, setSelectedStylist] = useState<string>("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  
  // Service selections
  const [selectedService, setSelectedService] = useState<ServiceSelection | null>(null);
  
  // Specific parameters for women flow
  const [femaleServiceType, setFemaleServiceType] = useState<string>("");
  const [femaleHairType, setFemaleHairType] = useState<"straight" | "curly" | "">("");
  const [femaleHairLength, setFemaleHairLength] = useState<"short" | "medium" | "long" | "">("");

  // Stylist categories configuration state
  const [availableCategories, setAvailableCategories] = useState({ male: true, female: true, combined: true });

  // Dynamic Stylist state
  const [stylistsList, setStylistsList] = useState<any[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogDetails, setCatalogDetails] = useState<any | null>(null);
  const [createdAppointment, setCreatedAppointment] = useState<any | null>(null);

  React.useEffect(() => {
    getBookingCatalog()
      .then((catalog) => {
        setCatalogDetails(catalog);
        setStylistsList(
          catalog.staff.map((staff) => ({
            id: staff.id,
            name: staff.name,
            bio: staff.bio,
            avatarUrl: staff.avatarUrl,
            workingWeekdays: staff.workingWeekdays,
            serviceIds: catalog.staffServiceIds[staff.id] || [],
          })),
        );
      })
      .catch((err) => {
        console.error("Error fetching staff catalog:", err);
        setBookingStatus("error");
        setErrorMessage(getPublicErrorMessage(err, "לא הצלחנו לטעון את צוות המספרה."));
      })
      .finally(() => setCatalogLoading(false));
  }, []);

  React.useEffect(() => {
    if (stylistsList.length === 0) return;

    const selectableStylists = stylistsList;
    if (selectableStylists.some((stylist) => stylist.id === selectedStylist)) return;

    const fallbackStylist = selectableStylists[0];
    if (!fallbackStylist) return;

    setSelectedStylist(fallbackStylist.id);
    setGender("");
    setSelectedService(null);
    setFemaleServiceType("");
    setFemaleHairType("");
    setFemaleHairLength("");
    setDate("");
    setSelectedTime("");
    setIsWaitlisted(false);
  }, [stylistsList, selectedStylist]);

  React.useEffect(() => {
    if (!selectedStylist) return;
    getLegacyServicesForStaff(selectedStylist)
      .then((data) => {
        if (data.categories) {
          setAvailableCategories(data.categories);
        } else {
          setAvailableCategories({ male: true, female: true, combined: true });
        }
      })
      .catch((err) => console.error("Error fetching stylist categories:", err));
  }, [selectedStylist]);

  // Temporal slot states
  const [date, setDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [isWaitlisted, setIsWaitlisted] = useState<boolean>(false);

  // Client info
  const [fullName, setFullName] = useState<string>(initialFullName);
  const [phone, setPhone] = useState<string>("");

  // Loading & Error logs
  const [loading, setLoading] = useState<boolean>(false);
  const [bookingStatus, setBookingStatus] = useState<"idle" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");

  React.useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }

    const bookingSection = document.getElementById("booking-flow");
    if (!bookingSection) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stickyHeaderOffset = window.innerWidth <= 760 ? 80 : 92;
    const targetTop = bookingSection.getBoundingClientRect().top + window.scrollY - stickyHeaderOffset;
    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [step]);

  // Calculated info elements
  const currentStylistName =
    stylistsList.find((stylist) => stylist.id === selectedStylist)?.name || "איש הצוות";
  
  const currentServiceName = selectedService ? selectedService.name : "טיפול שיער מעוצב";
  const currentServicePrice = selectedService ? selectedService.price : "₪150";

  // Progress Bar Stepper Mapping:
  // 1. שירות (Wizard Step 1, 2, 3)
  // 2. תאריך ושעה (Wizard Step 4)
  // 3. פרטים (Wizard Step 5)
  const getProgressState = (): number => {
    if (step <= 3) return 1;
    if (step === 4) return 2;
    return 3;
  };

  const handleNext = () => {
    const canAdvance =
      (step === 1 && Boolean(selectedStylist)) ||
      (step === 2 && Boolean(gender)) ||
      (step === 3 && Boolean(selectedService)) ||
      (step === 4 && Boolean(date && selectedTime));

    if (!canAdvance) return;

    onActivityChange?.(true);
    setStep((prev) => Math.min(prev + 1, 5));
  };

  const handlePrev = () => {
    if (step > 1) {
      onActivityChange?.(true);
      setStep((prev) => prev - 1);
    }
  };

  const handleSelectStylist = (stylistId: string) => {
    if (stylistId === selectedStylist) return;

    setSelectedStylist(stylistId);
    setGender("");
    setSelectedService(null);
    setFemaleServiceType("");
    setFemaleHairType("");
    setFemaleHairLength("");
    setDate("");
    setSelectedTime("");
    setIsWaitlisted(false);
  };

  const handleSelectService = (service: ServiceSelection) => {
    setSelectedService(service);
    setDate("");
    setSelectedTime("");
    setIsWaitlisted(false);
  };

  const handleSelectTime = (time: string, waitlisted: boolean) => {
    setSelectedTime(time);
    setIsWaitlisted(waitlisted);
  };

  const handleChangeDate = (nextDate: string) => {
    setDate(nextDate);
    setSelectedTime("");
    setIsWaitlisted(false);
  };

  const getFullServiceDescription = () => {
    if (gender === "male") {
      const isKid = selectedService?.name?.includes("ילד");
      return isKid ? "תספורת גבר - ילד" : "תספורת גבר - מבוגר";
    } else {
      const hairTypeLabel = femaleHairType === "straight" ? "חלק" : "מתולתל";
      const hairLengthLabel = 
        femaleHairLength === "short" ? "קצר" : 
        femaleHairLength === "medium" ? "עד הכתפיים" : 
        femaleHairLength === "long" ? "ארוך" : "";
      
      return `עיצוב שיער אישה - ${hairTypeLabel} - ${hairLengthLabel}`;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !phone) {
      setBookingStatus("error");
      setErrorMessage("נא למלא את כל פרטי הלקוח");
      return;
    }

    setLoading(true);
    setBookingStatus("idle");

    try {
      if (!selectedService) throw new Error("invalid_service_options");
      const result = await createAppointment(
        {
          businessId: MASTER_TOR_BUSINESS_ID,
          branchId: MASTER_TOR_BRANCH_ID,
          staffId: selectedStylist,
          serviceId: selectedService.id,
          optionIds: selectedService.optionIds || [],
          startsAt: appointmentStartFromLocal(date, selectedTime),
          fullName,
          phone,
          email: userEmail || undefined,
        },
        bookingMode,
      ) as any;
      setCreatedAppointment({
        id: result.id,
        businessId: result.businessId || MASTER_TOR_BUSINESS_ID,
        branchId: result.branchId || MASTER_TOR_BRANCH_ID,
        staffId: result.staffId || selectedStylist,
        staffName: currentStylistName,
        serviceId: result.serviceId || selectedService.id,
        serviceName: selectedService.name,
        customerId: result.customerId || "",
        customerName: result.customerName || fullName,
        customerPhone: result.customerPhone || phone,
        customerEmail: userEmail || undefined,
        startsAt: result.startsAt,
        endsAt: result.endsAt,
        priceAgorot: result.priceAgorot,
        durationMinutes: result.durationMinutes,
        optionIds: selectedService.optionIds || [],
        status: result.status || "confirmed",
        source: bookingMode,
        createdAt: new Date().toISOString(),
      });
      setStep(6);
      onActivityChange?.(false);
    } catch (err) {
      console.error("Booking submission error:", err);
      setBookingStatus("error");
      setErrorMessage(getPublicErrorMessage(err, "אירעה שגיאה בשמירת התור."));
    } finally {
      setLoading(false);
    }
  };

  const handleFullReset = () => {
    setStep(1);
    setSelectedStylist(stylistsList[0]?.id || "");
    setGender("");
    setSelectedService(null);
    setFemaleServiceType("");
    setFemaleHairType("");
    setFemaleHairLength("");
    setDate("");
    setSelectedTime("");
    setIsWaitlisted(false);
    setFullName("");
    setPhone("");
    setBookingStatus("idle");
    setErrorMessage("");
    setCreatedAppointment(null);
    onActivityChange?.(false);
  };

  return (
    <div className={`booking-wizard booking-wizard--step-${step}`} dir="rtl">
      {step < 6 && (
        <div className="booking-progress" aria-label={`שלב ${step} מתוך 5`}>
          {[1, 2, 3].map((progressStep) => {
            const labels = ["1. שירות", "2. תאריך ושעה", "3. פרטים"];
            const isComplete = getProgressState() >= progressStep;
            const isCurrent = getProgressState() === progressStep;

            return (
              <div
                key={progressStep}
                className={`${isComplete ? "is-complete" : ""} ${isCurrent ? "is-current" : ""}`}
                aria-current={isCurrent ? "step" : undefined}
              >
                <span className="booking-progress__number">{progressStep}</span>
                <span>{labels[progressStep - 1]}</span>
              </div>
            );
          })}
        </div>
      )}

      {step < 5 && bookingStatus === "error" && errorMessage && (
        <div
          role="alert"
          className="mx-auto mb-5 max-w-3xl rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-sm font-semibold text-rose-700"
        >
          {errorMessage}
        </div>
      )}

      <div className="booking-screen">
        {step < 6 && (
          <header className="booking-screen__header">
            <div>
              <span className="eyebrow">שלב {step} מתוך 5</span>
              <h2>
                {step === 1 && "בחירת מעצב שיער"}
                {step === 2 && "בחירת מגדר / טיפול"}
                {step === 3 && "התאמת שירות סלוני"}
                {step === 4 && "קביעת מועד מבוקש"}
                {step === 5 && "הזנת פרטים אישיים"}
              </h2>
            </div>
            {onBackToAuth && (
              <Button
                type="button"
                onClick={() => {
                  onActivityChange?.(false);
                  onBackToAuth();
                }}
                variant="ghost"
                size="sm"
                className="booking-logout"
              >
                <FontAwesomeIcon icon={faArrowRightFromBracket} aria-hidden="true" />
                <span>התנתק</span>
              </Button>
            )}
          </header>
        )}

        <div className="booking-screen__body">

          {/* STEP 1: Staff */}
          {step === 1 && (
            <StepStaff
              selectedStylist={selectedStylist}
              onSelectStylist={handleSelectStylist}
              onNext={handleNext}
              stylistsList={stylistsList}
              loading={catalogLoading}
            />
          )}

          {/* STEP 2: Gender Selection */}
          {step === 2 && (
            <StepGender
              selectedGender={gender}
              onSelectGender={(g) => {
                setGender(g);
                // Reset service selection variables on gender change to maintain type safety
                setSelectedService(null);
                setFemaleServiceType("");
                setFemaleHairType("");
                setFemaleHairLength("");
              }}
              onNext={handleNext}
              onPrev={handlePrev}
              availableCategories={availableCategories}
            />
          )}

          {/* STEP 3: Services (Male or Female specialized layout) */}
          {step === 3 && (
            <StepService
              gender={gender}
              selectedServiceId={selectedService ? selectedService.id : ""}
              onSelectService={handleSelectService}
              femaleServiceType={femaleServiceType}
              onSelectFemaleServiceType={setFemaleServiceType}
              femaleHairType={femaleHairType}
              onSelectFemaleHairType={setFemaleHairType}
              femaleHairLength={femaleHairLength}
              onSelectFemaleHairLength={setFemaleHairLength}
              onNext={handleNext}
              onPrev={handlePrev}
              selectedStylistName={currentStylistName}
              selectedStylist={selectedStylist}
            />
          )}

          {/* STEP 4: Smart Scheduler date/times slots */}
          {step === 4 && (
            <StepDateTime
              date={date}
              onChangeDate={handleChangeDate}
              selectedTime={selectedTime}
              onSelectTime={handleSelectTime}
              isWaitlisted={isWaitlisted}
              onNext={handleNext}
              onPrev={handlePrev}
              currentStylistName={currentStylistName}
              currentServiceName={currentServiceName}
              currentServicePrice={currentServicePrice}
              selectedStylistId={selectedStylist}
              selectedServiceId={selectedService?.id || ""}
              selectedOptionIds={selectedService?.optionIds || []}
              stylistsList={stylistsList}
              onSelectStylist={handleSelectStylist}
            />
          )}

          {/* STEP 5: Personal Client parameters validation */}
          {step === 5 && (
            <StepDetails
              fullName={fullName}
              setFullName={setFullName}
              phone={phone}
              setPhone={setPhone}
              onSubmit={handleSubmit}
              onPrev={handlePrev}
              loading={loading}
              bookingStatus={bookingStatus}
              errorMessage={errorMessage}
              currentStylistName={currentStylistName}
              currentServiceName={currentServiceName}
              currentServicePrice={currentServicePrice}
              date={date}
              selectedTime={selectedTime}
              isWaitlisted={isWaitlisted}
            />
          )}

          {/* STEP 6: Success Confirmation */}
          {step === 6 && (
            <StepSuccess
              fullName={fullName}
              phone={phone}
              date={date}
              selectedTime={selectedTime}
              isWaitlisted={isWaitlisted}
              currentStylistName={currentStylistName}
              currentServiceName={currentServiceName}
              currentServicePrice={currentServicePrice}
              onReset={handleFullReset}
              appointment={createdAppointment}
              businessDetails={{
                businessName: catalogDetails?.business?.name || "מאסטר-תור",
                address: catalogDetails?.branch?.address || "",
                phone: catalogDetails?.branch?.phone || "",
              }}
            />
          )}

          {step < 6 && <FAQ />}
        </div>
      </div>
    </div>
  );
}
