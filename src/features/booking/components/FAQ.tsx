import React, { useState } from "react";
import { Info, ChevronDown, ChevronUp } from "lucide-react";

interface FAQItem {
  question: string;
  answer: string;
}

const faqItems: FAQItem[] = [
  {
    question: "איך מבטלים או משנים תור שנקבע?",
    answer: "ניתן לבטל או לשנות את מועד התור בקלות עד 4 שעות מראש דרך שירות הלקוחות בווטסאפ או בטלפון המספרה ללא כל עלות."
  },
  {
    question: "כמה זמן לפני התור מומלץ להגיע?",
    answer: "מומלץ להגיע כ-5 עד 10 דקות לפני המועד שנקבע, כדי שתוכלו ליהנות מכוס קפה משובח או שתייה קלה וטיפול חופף ללא לחץ."
  },
  {
    question: "האם יש חניה מיועדת סמוך למספרה?",
    answer: "בהחלט. ישנה חניית אורחים מוסדרת ללא תשלום ממש בחזית המספרה ובכחול-לבן חופשי מסביב."
  }
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="booking-faq" dir="rtl">
      <div className="booking-faq__title">
        <Info aria-hidden="true" />
        <span>שאלות ותשובות נפוצות במספרה</span>
      </div>
      
      <div className="booking-faq__list">
        {faqItems.map((item, index) => {
          const isOpen = openIndex === index;
          return (
            <div 
              key={index} 
              className={isOpen ? "is-open" : ""}
            >
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : index)}
                aria-expanded={isOpen}
              >
                <span>{item.question}</span>
                {isOpen ? (
                  <ChevronUp aria-hidden="true" />
                ) : (
                  <ChevronDown aria-hidden="true" />
                )}
              </button>
              {isOpen && (
                <div className="booking-faq__answer">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
