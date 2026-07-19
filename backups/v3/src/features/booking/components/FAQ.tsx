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
    <div className="mt-8 pt-6 border-t border-gray-100 space-y-4 text-right" dir="rtl">
      <div className="flex items-center gap-2 justify-start mb-1">
        <Info className="w-4.5 h-4.5 text-brand-purple" />
        <span className="text-sm font-bold text-gray-800">שאלות ותשובות נפוצות במספרה</span>
      </div>
      
      <div className="space-y-2 max-w-full">
        {faqItems.map((item, index) => {
          const isOpen = openIndex === index;
          return (
            <div 
              key={index} 
              className="border border-gray-200/60 rounded-xl overflow-hidden bg-gray-50/50 hover:bg-white/40 transition-colors"
            >
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="w-full p-4 flex justify-between items-center text-right font-medium text-xs text-gray-800 hover:bg-white transition-all duration-200 cursor-pointer"
              >
                <span>{item.question}</span>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-brand-purple shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                )}
              </button>
              {isOpen && (
                <div className="p-4 bg-white border-t border-gray-100 text-xs text-gray-500 leading-relaxed">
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
