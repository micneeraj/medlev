// The only sentence the Worker will speak: the batch number read back, one character at a time.
const LINE = {
  hi: (b) => `बैच नंबर है: ${b}. पत्ते से मिलाइए। सही हो तो "सही है, जाँचिए" दबाइए।`,
  en: (b) => `The batch number is: ${b}. Check it on the strip. If it is right, press Confirm and check.`,
  pa: (b) => `ਬੈਚ ਨੰਬਰ ਹੈ: ${b}. ਪੱਤੇ ਨਾਲ ਮਿਲਾਓ। ਸਹੀ ਹੋਵੇ ਤਾਂ ਪੱਕਾ ਕਰਨ ਵਾਲਾ ਬਟਨ ਦਬਾਓ।`,
  gu: (b) => `બેચ નંબર છે: ${b}. પત્તા સાથે સરખાવો. સાચો હોય તો પુષ્ટિનું બટન દબાવો.`,
  mr: (b) => `बॅच नंबर आहे: ${b}. पत्त्याशी जुळवून पाहा. बरोबर असल्यास खात्रीचे बटण दाबा.`,
  kn: (b) => `ಬ್ಯಾಚ್ ಸಂಖ್ಯೆ: ${b}. ಪಟ್ಟಿಯೊಂದಿಗೆ ಹೋಲಿಸಿ. ಸರಿಯಾಗಿದ್ದರೆ ದೃಢೀಕರಿಸುವ ಬಟನ್ ಒತ್ತಿ.`,
  ta: (b) => `தொகுதி எண்: ${b}. அட்டையுடன் ஒப்பிடுங்கள். சரியாக இருந்தால் உறுதி செய்யும் பொத்தானை அழுத்துங்கள்.`,
};

/** Returns null for anything that is not shaped like a batch number. */
export function readbackText(lang, batch) {
  if (!LINE[lang] || typeof batch !== "string" || !/^[A-Z0-9][A-Z0-9/\- .]{1,19}$/.test(batch) || !/\d/.test(batch)) return null;
  const spaced = [...batch.replace(/[ .]/g, "")].join(", ");
  return LINE[lang](spaced);
}
