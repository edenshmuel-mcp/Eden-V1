import React from "react";
import AuthPage from "./features/auth/AuthPage";
import BookingWizard from "./features/booking/BookingWizard";
import salonHero from "./assets/salon-hero.webp";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowRightFromBracket,
  faCalendarDays,
  faHouse,
  faPhone,
  faScissors,
  faShieldHalved,
} from "@fortawesome/free-solid-svg-icons";
import {
  getCurrentUserContext,
  signOut,
  subscribeToAuth,
} from "./services/auth";
import { isSupabaseConfigured } from "./lib/supabase";
import type { AppUserContext } from "./types/backend";

const CustomerAppointments = React.lazy(
  () => import("./features/appointments/CustomerAppointments"),
);
const Dashboard = React.lazy(() => import("./pages/admin/Dashboard"));

const guestContext: AppUserContext = {
  user: null,
  session: null,
  email: "",
  name: "אורח",
  role: "guest",
};

export default function App() {
  const [userContext, setUserContext] = React.useState<AppUserContext | null>(null);
  const [isAdminView, setIsAdminView] = React.useState(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = React.useState(
    () => window.location.hash === "#password-recovery",
  );
  const [booting, setBooting] = React.useState(true);

  const isBusinessUser =
    userContext?.role === "owner" ||
    userContext?.role === "manager" ||
    userContext?.role === "staff";
  const isGuest = userContext?.role === "guest";
  const isCustomerView = Boolean(userContext && !isAdminView);

  const refreshAuthContext = React.useCallback(async () => {
    if (!isSupabaseConfigured) {
      setBooting(false);
      return;
    }
    const nextContext = await getCurrentUserContext();
    setUserContext(nextContext);
    setIsAdminView(
      nextContext?.role === "owner" ||
        nextContext?.role === "manager" ||
        nextContext?.role === "staff",
    );
    setBooting(false);
  }, []);

  React.useEffect(() => {
    refreshAuthContext().catch(() => setBooting(false));
    if (!isSupabaseConfigured) return;
    return subscribeToAuth((event, nextContext) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsPasswordRecovery(true);
        setUserContext(null);
        setIsAdminView(false);
        setBooting(false);
        return;
      }
      setUserContext(nextContext);
      setIsAdminView(
        nextContext?.role === "owner" ||
          nextContext?.role === "manager" ||
          nextContext?.role === "staff",
      );
      setBooting(false);
    });
  }, [refreshAuthContext]);

  React.useEffect(() => {
    if (booting) return;
    const targetId = userContext && !isAdminView ? "customer-home" : "main-content";
    const targetHash = `#${targetId}`;

    if (window.location.hash !== targetHash) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}${targetHash}`,
      );
    }

    const frameId = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "auto" });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [booting, userContext, isAdminView]);

  const handleLogout = async () => {
    if (userContext?.session) {
      await signOut().catch(() => undefined);
    }
    setUserContext(null);
    setIsAdminView(false);
  };

  if (booting) {
    return (
      <div className="min-h-dvh grid place-items-center bg-[#f7f5f0]" dir="rtl">
        <p className="text-sm font-bold text-gray-600">טוען את מאסטר-תור...</p>
      </div>
    );
  }

  if (isPasswordRecovery) {
    return (
      <AuthPage
        passwordRecovery
        onAuthSuccess={refreshAuthContext}
        onContinueAsGuest={() => undefined}
        onPasswordRecoveryComplete={async () => {
          setIsPasswordRecovery(false);
          window.history.replaceState(null, "", `${window.location.pathname}#customer-home`);
          await refreshAuthContext();
        }}
      />
    );
  }

  return (
    <div
      className={`mastertor-app min-h-dvh ${isCustomerView ? "is-customer-view" : ""} ${isAdminView ? "is-admin-view" : ""}`}
      dir="rtl"
    >
      <a className="skip-link" href="#main-content">
        דילוג לתוכן הראשי
      </a>

      <header className="app-header">
        <div className="app-header__inner">
          <a
            href={isCustomerView ? "#customer-home" : "#main-content"}
            className="app-brand"
            aria-label="מאסטר-תור — מעבר לתוכן הראשי"
          >
            <span className="app-brand__mark" aria-hidden="true">
              <FontAwesomeIcon icon={faScissors} />
            </span>
            <span className="app-brand__copy">
              <strong>מאסטר-תור</strong>
              <small>מתן אלון</small>
            </span>
          </a>

          {isBusinessUser && (
            <div className="view-switcher" aria-label="החלפת תצוגה">
              <button
                type="button"
                onClick={() => setIsAdminView(false)}
                className={!isAdminView ? "is-active" : ""}
                aria-pressed={!isAdminView}
              >
                <FontAwesomeIcon icon={faScissors} aria-hidden="true" />
                <span>לקוח</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAdminView(true)}
                className={isAdminView ? "is-active" : ""}
                aria-pressed={isAdminView}
              >
                <FontAwesomeIcon icon={faShieldHalved} aria-hidden="true" />
                <span>ניהול</span>
              </button>
            </div>
          )}

          <div className="app-header__actions">
            <a href="tel:*1234" className="support-link">
              <FontAwesomeIcon icon={faPhone} aria-hidden="true" />
              <span>תמיכה טלפונית</span>
            </a>

            {userContext && (
              <>
                <span className="user-greeting">
                  שלום, <strong>{userContext.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="icon-action icon-action--danger"
                  title={isGuest ? "חזרה למסך הכניסה" : "התנתקות"}
                  aria-label={isGuest ? "חזרה למסך הכניסה" : "התנתקות"}
                >
                  <FontAwesomeIcon icon={faArrowRightFromBracket} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main-content" className="app-main">
        {userContext ? (
          isAdminView && isBusinessUser ? (
            <React.Suspense
              fallback={<p className="p-8 text-center text-sm font-bold">טוען את מערכת הניהול...</p>}
            >
              <Dashboard
                userEmail={userContext.email}
                userRole={userContext.role}
                staffId={userContext.staffId}
                displayName={userContext.name}
              />
            </React.Suspense>
          ) : (
            <div className="customer-experience">
              <section
                id="customer-home"
                className="customer-hero"
                aria-labelledby="customer-hero-title"
              >
                <img
                  src={salonHero}
                  alt="חלל המספרה של מאסטר-תור"
                  width="1600"
                  height="1067"
                  fetchPriority="high"
                />
                <div className="customer-hero__veil" />
                <div className="customer-hero__content">
                  <span className="eyebrow">הטיפוח שלך, בזמן שלך</span>
                  <h1 id="customer-hero-title">שלום, {userContext.name}</h1>
                  <p>זמן לקפה ועיצוב השיער שלך</p>
                  <a href="#booking-flow" className="hero-booking-button">
                    <FontAwesomeIcon icon={faCalendarDays} aria-hidden="true" />
                    <span>קביעת תור</span>
                  </a>
                </div>
              </section>

              {userContext.role === "customer" && (
                <React.Suspense
                  fallback={<p className="p-5 text-center text-sm">טוען את התורים שלך...</p>}
                >
                  <CustomerAppointments />
                </React.Suspense>
              )}

              <section id="booking-flow" className="booking-section" aria-label="קביעת תור">
                <BookingWizard
                  onBackToAuth={handleLogout}
                  userEmail={userContext.email}
                  bookingMode={isGuest ? "guest" : "authenticated"}
                  initialFullName={isGuest ? "" : userContext.name}
                />
              </section>
            </div>
          )
        ) : (
          <AuthPage
            onAuthSuccess={refreshAuthContext}
            onContinueAsGuest={() => {
              setUserContext(guestContext);
              setIsAdminView(false);
            }}
          />
        )}
      </main>

      {isCustomerView && (
        <nav className="customer-bottom-nav" aria-label="ניווט לקוח">
          <a href="#customer-home" className="is-active" aria-current="page">
            <FontAwesomeIcon icon={faHouse} aria-hidden="true" />
            <span>בית</span>
          </a>
          <a href="#booking-flow">
            <FontAwesomeIcon icon={faCalendarDays} aria-hidden="true" />
            <span>קביעת תור</span>
          </a>
          {isBusinessUser && (
            <button type="button" onClick={() => setIsAdminView(true)}>
              <FontAwesomeIcon icon={faShieldHalved} aria-hidden="true" />
              <span>ניהול</span>
            </button>
          )}
        </nav>
      )}

      <footer className="app-footer">
        <div>
          <span>תנאי שימוש</span>
          <span aria-hidden="true">•</span>
          <span>מדיניות פרטיות</span>
          <span aria-hidden="true">•</span>
          <span>צור קשר</span>
        </div>
      </footer>
    </div>
  );
}
