export const BOOKING_DATA = {
  men: {
    title: "גברים",
    services: [
      { id: "m1", name: "תספורת מבוגר", price: 100, duration: 30, tag: "גברים" },
      { id: "m2", name: "תספורת ילד", price: 80, duration: 25, tag: "ילדים" }
    ]
  },
  women: {
    title: "נשים",
    // שירותי ציפורניים וגבות כלליים לנשים (מתוך האפיון והתמונות)
    generalServices: [
      { id: "w_nail1", name: "ג'ל ידיים (בנייה ומילוי כולל עיצוב)", price: 120, duration: 60, tag: "ציפורניים" },
      { id: "w_nail2", name: "ג'ל רגליים (בנייה ומילוי כולל פדיקור)", price: 150, duration: 75, tag: "ציפורניים" },
      { id: "w_nail3", name: "הסרת ג'ל מקצועית ושמירה על הציפורן", price: 80, duration: 30, tag: "ציפורניים" },
      { id: "w_brow1", name: "עיצוב גבות בחוט או בשעווה", price: 60, duration: 20, tag: "גבות" }
    ],
    // שירותי שיער מותנים לפי סוג ואורך (מתוך האפיון הראשי)
    hairTypes: {
      straight: {
        title: "חלק",
        short: { id: "h1", name: "עיצוב שיער אישה - חלק קצר", price: 150, duration: 45 },
        medium: { id: "h2", name: "עיצוב שיער אישה - חלק עד הכתפיים", price: 180, duration: 50 },
        long: { id: "h3", name: "עיצוב שיער אישה - חלק ארוך", price: 200, duration: 60 }
      },
      curly: {
        title: "מתולתל",
        short: { id: "h4", name: "עיצוב שיער אישה - מתולתל קצר", price: 180, duration: 60 },
        medium: { id: "h5", name: "עיצוב שיער אישה - מתולתל עד הכתפיים", price: 210, duration: 75 },
        long: { id: "h6", name: "עיצוב שיער אישה - מתולתל ארוך", price: 250, duration: 90 }
      }
    }
  }
};
