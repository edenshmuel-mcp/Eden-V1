import React, { useState } from "react";
import StepStaff, { stylists } from "./steps/StepStaff";
import StepGender from "./steps/StepGender";
import StepService, { ServiceSelection } from "./steps/StepService";
import StepDateTime from "./steps/StepDateTime";
import StepDetails from "./steps/StepDetails";
import StepSuccess from "./steps/StepSuccess";
import FAQ from "./components/FAQ";
import { sendWhatsAppMessage } from "../../lib/api";

interface BookingWizardProps {
  onBackToAuth?: () => void;
  userEmail?: string;
  key?: string;
}

export default function BookingWizard({ onBackToAuth, userEmail }: BookingWizardProps) {
  // Wizard States
  const [step, setStep] = useState<number>(1);
  const [selectedStylist, setSelectedStylist] = useState<string>("matan");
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

  React.useEffect(() => {
    fetch("/api/staff")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setStylistsList(data);
        }
      })
      .catch((err) => console.error("Error fetching dynamic staff in BookingWizard:", err));
  }, []);

  React.useEffect(() => {
    fetch(`/api/services?staffId=${selectedStylist}`)
      .then((res) => res.json())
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
  const [fullName, setFullName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");

  // Loading & Error logs
  const [loading, setLoading] = useState<boolean>(false);
  const [bookingStatus, setBookingStatus] = useState<"idle" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Calculated info elements
  const currentStylistName = stylistsList.find(s => s.id === selectedStylist)?.name || 
    stylists.find(s => s.id === selectedStylist)?.name || "מתן אלון";
  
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
    setStep((prev) => prev + 1);
  };

  const handlePrev = () => {
    if (step > 1) {
      setStep((prev) => prev - 1);
    }
  };

  const handleSelectService = (service: ServiceSelection) => {
    setSelectedService(service);
  };

  const handleSelectTime = (time: string, waitlisted: boolean) => {
    setSelectedTime(time);
    setIsWaitlisted(waitlisted);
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

    const cleanPhone = phone.replace(/[^0-9]/g, "");
    const parsedPrice = selectedService ? parseInt(selectedService.price.replace(/[^0-9]/g, "")) || 100 : 100;
    const parsedDuration = selectedService ? parseInt(selectedService.duration.replace(/[^0-9]/g, "")) || 30 : 30;

    const appointmentBody = {
      fullName,
      phone: cleanPhone,
      email: userEmail || `${cleanPhone}@tori.co.il`,
      staffId: selectedStylist,
      serviceId: selectedService?.id || "custom",
      serviceName: getFullServiceDescription(),
      price: parsedPrice,
      duration: parsedDuration,
      date: date,
      time: selectedTime,
      isWaitlist: !!isWaitlisted
    };

    try {
      // 1. Send appointment payload to the backend
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(appointmentBody)
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({ error: "שגיאה בחיבור לשרת" }));
        setBookingStatus("error");
        setErrorMessage(errData.error || "נכשל ברישום התור במערכת");
        setLoading(false);
        return;
      }

      // 2. Prep message for WhatsApp and send
      const formattedDate = date ? date.split("-").reverse().join("/") : new Date().toLocaleDateString("he-IL");
      const fullServiceDescription = getFullServiceDescription();
      const cancellationLink = `https://tori.co.il/cancel?phone=${cleanPhone}`;
      
      const messageText = isWaitlisted
        ? `היי ${fullName}, נרשמת בהצלחה לרשימת ההמתנה למספרה של מתן אלון אצל ${currentStylistName} ⏳\n\n📅 בתאריך: ${formattedDate}\n⏰ בשעה: ${selectedTime}\n🛠️ השירות המוזמן: ${fullServiceDescription}\n\nלביטול הבקשה בכל עת:\n${cancellationLink}`
        : `היי ${fullName}, תורך נקבע בהצלחה למספרה של מתן אלון אצל ${currentStylistName}! 🎉\n\n📅 בתאריך: ${formattedDate}\n⏰ בשעה: ${selectedTime}\n🛠️ השירות המוזמן: ${fullServiceDescription}\n\nלביטול התור בכל עת:\n${cancellationLink}`;

      const isSent = await sendWhatsAppMessage(phone, messageText);
      // Even if WhatsApp API fails (e.g. green API keys not set / offline), we succeed because DB row was persisted successfully!
      setStep(6);
    } catch (err) {
      console.error("Booking submission error:", err);
      setBookingStatus("error");
      setErrorMessage("אירעה שגיאה בעיבוד ההזמנה וחיבור לשרת");
    } finally {
      setLoading(false);
    }
  };

  const handleFullReset = () => {
    setStep(1);
    setSelectedStylist("matan");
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
  };

  return (
    <div className="w-full max-w-2xl mx-auto p-4 sm:p-6" dir="rtl">
      
      {/* Dynamic Upper Progress bar (only hidden on successful confirmation screen) */}
      {step < 6 && (
        <div className="mb-8 bg-white rounded-2xl p-5 border border-[#e5e7eb]/85 shadow-xs">
          <div className="flex items-center justify-between">
            {/* Step 1 Indicator */}
            <div className={`flex flex-col items-center flex-1 relative ${getProgressState() >= 1 ? "text-brand-purple" : "text-gray-400"}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                getProgressState() >= 1 ? "bg-brand-purple text-white shadow-xs font-black" : "bg-gray-100 text-gray-500"
              }`}>
                1
              </div>
              <span className="text-[11px] sm:text-xs font-bold mt-2">1. שירות</span>
            </div>

            <div className={`h-0.5 flex-1 transition-all duration-300 ${getProgressState() >= 2 ? "bg-brand-purple" : "bg-gray-100"}`} />

            {/* Step 2 Indicator */}
            <div className={`flex flex-col items-center flex-1 relative ${getProgressState() >= 2 ? "text-brand-purple" : "text-gray-400"}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                getProgressState() >= 2 ? "bg-brand-purple text-white shadow-xs font-black" : "bg-gray-100 text-gray-500"
              }`}>
                2
              </div>
              <span className="text-[11px] sm:text-xs font-bold mt-2">2. תאריך ושעה</span>
            </div>

            <div className={`h-0.5 flex-1 transition-all duration-300 ${getProgressState() >= 3 ? "bg-brand-purple" : "bg-gray-100"}`} />

            {/* Step 3 Indicator */}
            <div className={`flex flex-col items-center flex-1 relative ${getProgressState() >= 3 ? "text-brand-purple" : "text-gray-400"}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-300 ${
                getProgressState() >= 3 ? "bg-brand-purple text-white shadow-xs font-black" : "bg-gray-100 text-gray-500"
              }`}>
                3
              </div>
              <span className="text-[11px] sm:text-xs font-bold mt-2">3. פרטים</span>
            </div>
          </div>
        </div>
      )}

      {/* Main card viewport wrapper */}
      <div className="bg-white rounded-3xl shadow-[0_15px_45px_rgba(124,58,237,0.06)] border border-[#e5e7eb]/85 overflow-hidden">
        
        {/* Colorful Gradient top banner accent */}
        <div className="bg-gradient-to-l from-brand-purple to-[#a78bfa] h-2.5 w-full" />

        <div className="p-6 sm:p-8">
          
          {/* Header Row title */}
          {step < 6 && (
            <div className="flex justify-between items-center pb-5 mb-6 border-b border-[#f3f4f6]">
              <div className="text-right">
                <span className="text-[10px] uppercase tracking-widest text-[#a78bfa] font-extrabold block">
                  שלב {step} מתוך 5
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-gray-950 mt-0.5">
                  {step === 1 && "בחירת מעצב שיער"}
                  {step === 2 && "בחירת מגדר / טיפול"}
                  {step === 3 && "התאמת שירות סלוני"}
                  {step === 4 && "קביעת מועד מבוקש"}
                  {step === 5 && "הזנת פרטים אישיים"}
                </h2>
              </div>
              {onBackToAuth && (
                <button
                  onClick={onBackToAuth}
                  className="text-xs font-bold text-brand-purple hover:text-brand-purple-hover bg-brand-purple/5 px-3 py-1.5 rounded-xl transition-all duration-200 cursor-pointer"
                >
                  התנתק
                </button>
              )}
            </div>
          )}

          {/* RENDERING SECTIONS */}

          {/* STEP 1: Staff */}
          {step === 1 && (
            <StepStaff
              selectedStylist={selectedStylist}
              onSelectStylist={setSelectedStylist}
              onNext={handleNext}
              stylistsList={stylistsList}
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
              onChangeDate={setDate}
              selectedTime={selectedTime}
              onSelectTime={handleSelectTime}
              isWaitlisted={isWaitlisted}
              onNext={handleNext}
              onPrev={handlePrev}
              currentStylistName={currentStylistName}
              currentServiceName={currentServiceName}
              currentServicePrice={currentServicePrice}
              selectedStylistId={selectedStylist}
              serviceDuration={selectedService ? (parseInt(selectedService.duration.replace(/[^0-9]/g, "")) || 30) : 30}
              stylistsList={stylistsList}
              onSelectStylist={setSelectedStylist}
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
            />
          )}

          {/* Persistent FAQ shown only for steps 1-5 */}
          {step < 6 && <FAQ />}

        </div>
      </div>
    </div>
  );
}
