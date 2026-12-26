// What happens to voice and photos, in the person's own language, and the yes/no before the microphone.
// pa / gu / mr / kn / ta lines are machine-written: listed for a native check in docs/language-review.md.
import { Mic, Keyboard } from "lucide-react";
import { Button, Page } from "./ui";
import { GuideLine } from "./GuideLine";
import { SARVAM_FLAG } from "../lib/sarvam";
import type { AppLang } from "../lib/i18n";

type Line = Record<AppLang, string>;
export const pickLine = (l: Line, lang: AppLang): string => l[lang] ?? l.en;

const KEY = "ml-voice-consent";
/** A new version of the text asks again. */
const VERSION = SARVAM_FLAG ? "sarvam-2" : "1";
export const hasVoiceConsent = (): boolean => { try { return localStorage.getItem(KEY) === VERSION; } catch { return false; } };
export const giveVoiceConsent = () => { try { localStorage.setItem(KEY, VERSION); } catch { /* asks again next time */ } };

export const CONSENT_TITLE: Line = {
  hi: "बोलकर जाँचें?", en: "Use your voice?", pa: "ਬੋਲ ਕੇ ਜਾਂਚੀਏ?", gu: "બોલીને તપાસીએ?", mr: "बोलून तपासायचे?", kn: "ಮಾತನಾಡಿ ಪರಿಶೀಲಿಸೋಣವೇ?", ta: "பேசிச் சரிபார்க்கலாமா?",
};
export const VOICE_PRIVACY: Line = {
  hi: "आपकी आवाज़ शब्दों में बदलने के लिए Sarvam AI को भेजी जाती है। Sarvam इसे कुछ समय (आम तौर पर 30 दिन तक) रख सकता है। हमने अपने खाते में ट्रेनिंग बंद रखी है। फ़ोन का अपना या Google का आवाज़ साधन इस्तेमाल हो तो Google भी इसे रख सकता है, और उसके लोग इसे देख सकते हैं। लिखे हुए शब्द, जैसे दवा का नाम, दवा पहचानने के लिए Google Gemini को भी जाते हैं; उस मुफ़्त सेवा पर Google उन्हें रख और इस्तेमाल कर सकता है। Medlev आपकी आवाज़ सेव नहीं करता।",
  en: "Your voice is sent to Sarvam AI to turn it into words. Sarvam may keep it for a while (usually up to 30 days). Training is switched off for our account. If your phone's or Google's voice tool is used instead, Google may keep it and its reviewers may see it. The written words, such as a medicine name, also go to Google Gemini to find the medicine; on that free service Google may keep and use them. Medlev does not save your voice.",
  pa: "ਤੁਹਾਡੀ ਆਵਾਜ਼ ਸ਼ਬਦਾਂ ਵਿੱਚ ਬਦਲਣ ਲਈ Sarvam AI ਨੂੰ ਭੇਜੀ ਜਾਂਦੀ ਹੈ। Sarvam ਇਸਨੂੰ ਕੁਝ ਸਮਾਂ (ਆਮ ਤੌਰ 'ਤੇ 30 ਦਿਨ ਤੱਕ) ਰੱਖ ਸਕਦਾ ਹੈ। ਸਾਡੇ ਖਾਤੇ ਵਿੱਚ ਟ੍ਰੇਨਿੰਗ ਬੰਦ ਹੈ। ਜੇ ਫ਼ੋਨ ਜਾਂ Google ਦਾ ਆਵਾਜ਼ ਸਾਧਨ ਵਰਤਿਆ ਜਾਵੇ ਤਾਂ Google ਵੀ ਇਸਨੂੰ ਰੱਖ ਸਕਦਾ ਹੈ ਅਤੇ ਉਸਦੇ ਲੋਕ ਇਸਨੂੰ ਸੁਣ ਸਕਦੇ ਹਨ। ਲਿਖੇ ਸ਼ਬਦ, ਜਿਵੇਂ ਦਵਾਈ ਦਾ ਨਾਮ, ਦਵਾਈ ਪਛਾਣਨ ਲਈ Google Gemini ਨੂੰ ਵੀ ਜਾਂਦੇ ਹਨ; ਉਸ ਮੁਫ਼ਤ ਸੇਵਾ 'ਤੇ Google ਉਹਨਾਂ ਨੂੰ ਰੱਖ ਅਤੇ ਵਰਤ ਸਕਦਾ ਹੈ। Medlev ਤੁਹਾਡੀ ਆਵਾਜ਼ ਸੇਵ ਨਹੀਂ ਕਰਦਾ।",
  gu: "તમારો અવાજ શબ્દોમાં ફેરવવા Sarvam AI ને મોકલાય છે. Sarvam તેને થોડો સમય (સામાન્ય રીતે 30 દિવસ સુધી) રાખી શકે છે. અમારા ખાતામાં ટ્રેનિંગ બંધ છે. ફોન કે Google નું અવાજ સાધન વપરાય તો Google પણ તેને રાખી શકે અને તેના લોકો સાંભળી શકે. લખાયેલા શબ્દો, જેમ કે દવાનું નામ, દવા ઓળખવા Google Gemini ને પણ જાય છે; તે મફત સેવામાં Google તેને રાખી અને વાપરી શકે છે. Medlev તમારો અવાજ સાચવતું નથી.",
  mr: "तुमचा आवाज शब्दांत बदलण्यासाठी Sarvam AI कडे पाठवला जातो. Sarvam तो काही काळ (साधारण 30 दिवसांपर्यंत) ठेवू शकते. आमच्या खात्यात ट्रेनिंग बंद आहे. फोनचे किंवा Google चे आवाज साधन वापरले तर Google सुद्धा तो ठेवू शकते आणि त्यांचे लोक तो ऐकू शकतात. लिहिलेले शब्द, जसे औषधाचे नाव, औषध ओळखण्यासाठी Google Gemini कडेही जातात; त्या मोफत सेवेत Google ते ठेवू आणि वापरू शकते. Medlev तुमचा आवाज जतन करत नाही.",
  kn: "ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ಪದಗಳಾಗಿಸಲು Sarvam AI ಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. Sarvam ಅದನ್ನು ಸ್ವಲ್ಪ ಕಾಲ (ಸಾಮಾನ್ಯವಾಗಿ 30 ದಿನಗಳವರೆಗೆ) ಇಟ್ಟುಕೊಳ್ಳಬಹುದು. ನಮ್ಮ ಖಾತೆಯಲ್ಲಿ ತರಬೇತಿ ಆಫ್ ಆಗಿದೆ. ಫೋನ್ ಅಥವಾ Google ಧ್ವನಿ ಸಾಧನ ಬಳಸಿದರೆ Google ಕೂಡ ಅದನ್ನು ಇಟ್ಟುಕೊಳ್ಳಬಹುದು, ಅದರ ಜನರು ಕೇಳಬಹುದು. ಬರೆದ ಪದಗಳು, ಉದಾಹರಣೆಗೆ ಔಷಧದ ಹೆಸರು, ಔಷಧ ಗುರುತಿಸಲು Google Gemini ಗೂ ಹೋಗುತ್ತವೆ; ಆ ಉಚಿತ ಸೇವೆಯಲ್ಲಿ Google ಅವನ್ನು ಇಟ್ಟುಕೊಂಡು ಬಳಸಬಹುದು. Medlev ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ಉಳಿಸುವುದಿಲ್ಲ.",
  ta: "உங்கள் குரல் சொற்களாக மாற்ற Sarvam AI-க்கு அனுப்பப்படுகிறது. Sarvam அதைச் சிறிது காலம் (பொதுவாக 30 நாட்கள் வரை) வைத்திருக்கலாம். எங்கள் கணக்கில் பயிற்சி அணைக்கப்பட்டுள்ளது. போன் அல்லது Google குரல் கருவி பயன்பட்டால் Google-உம் அதை வைத்திருக்கலாம், அதன் ஆட்கள் கேட்கலாம். எழுதப்பட்ட சொற்கள், உதாரணமாக மருந்தின் பெயர், மருந்தைக் கண்டறிய Google Gemini-க்கும் செல்கின்றன; அந்த இலவசச் சேவையில் Google அவற்றை வைத்துப் பயன்படுத்தலாம். Medlev உங்கள் குரலைச் சேமிப்பதில்லை.",
};
export const PHOTO_PRIVACY: Line = {
  hi: "Medlev फ़ोटो सेव नहीं करता। इंटरनेट होने पर वही एक फ़ोटो पढ़ने के लिए Google Gemini को भेजी जाती है। मुफ़्त सेवा पर Google इसे रख सकता है और उसके लोग इसे देख सकते हैं, इसलिए सिर्फ़ दवा की फ़ोटो लें, पर्ची या नाम की नहीं।",
  en: "Medlev does not save photos. When online, that one photo is sent to Google Gemini to read the label. On this free service Google may keep it and its reviewers may see it, so photograph only the medicine, not a prescription or a name.",
  pa: "Medlev ਫ਼ੋਟੋ ਸੇਵ ਨਹੀਂ ਕਰਦਾ। ਇੰਟਰਨੈੱਟ ਹੋਣ 'ਤੇ ਉਹ ਫ਼ੋਟੋ ਪੜ੍ਹਨ ਲਈ Google Gemini ਨੂੰ ਭੇਜੀ ਜਾਂਦੀ ਹੈ। ਮੁਫ਼ਤ ਸੇਵਾ 'ਤੇ Google ਇਸਨੂੰ ਰੱਖ ਸਕਦਾ ਹੈ ਅਤੇ ਉਸਦੇ ਲੋਕ ਦੇਖ ਸਕਦੇ ਹਨ, ਇਸ ਲਈ ਸਿਰਫ਼ ਦਵਾਈ ਦੀ ਫ਼ੋਟੋ ਲਓ।",
  gu: "Medlev ફોટો સાચવતું નથી. ઇન્ટરનેટ હોય ત્યારે તે ફોટો વાંચવા Google Gemini ને મોકલાય છે. મફત સેવામાં Google તેને રાખી શકે અને તેના લોકો જોઈ શકે, તેથી ફક્ત દવાનો ફોટો લો.",
  mr: "Medlev फोटो जतन करत नाही. इंटरनेट असताना तो फोटो वाचण्यासाठी Google Gemini कडे पाठवला जातो. मोफत सेवेत Google तो ठेवू शकते आणि त्यांचे लोक पाहू शकतात, म्हणून फक्त औषधाचा फोटो घ्या.",
  kn: "Medlev ಫೋಟೋ ಉಳಿಸುವುದಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ಇದ್ದಾಗ ಆ ಫೋಟೋವನ್ನು ಓದಲು Google Gemini ಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ಉಚಿತ ಸೇವೆಯಲ್ಲಿ Google ಅದನ್ನು ಇಟ್ಟುಕೊಳ್ಳಬಹುದು ಮತ್ತು ಅದರ ಜನರು ನೋಡಬಹುದು, ಆದ್ದರಿಂದ ಔಷಧದ ಫೋಟೋ ಮಾತ್ರ ತೆಗೆಯಿರಿ.",
  ta: "Medlev புகைப்படத்தைச் சேமிப்பதில்லை. இணையம் இருக்கும்போது அந்தப் படம் படிக்க Google Gemini-க்கு அனுப்பப்படுகிறது. இலவசச் சேவையில் Google அதை வைத்திருக்கலாம், அதன் ஆட்கள் பார்க்கலாம்; எனவே மருந்தை மட்டும் படம் எடுங்கள்.",
};
export const NAME_UNCLEAR: Line = {
  hi: "नाम साफ़ नहीं सुनाई दिया। पत्ते की फ़ोटो लीजिए।", en: "I could not make out the name. Take a photo of the strip.",
  pa: "ਨਾਮ ਸਾਫ਼ ਨਹੀਂ ਸੁਣਿਆ। ਪੱਤੇ ਦੀ ਫ਼ੋਟੋ ਲਓ।", gu: "નામ સાફ સંભળાયું નહીં. પત્તાનો ફોટો લો.", mr: "नाव नीट ऐकू आले नाही. पत्त्याचा फोटो घ्या.",
  kn: "ಹೆಸರು ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ. ಪಟ್ಟಿಯ ಫೋಟೋ ತೆಗೆಯಿರಿ.", ta: "பெயர் தெளிவாகக் கேட்கவில்லை. அட்டையைப் படம் எடுங்கள்.",
};
export const PHOTO_UNCLEAR: Line = {
  hi: "फ़ोटो साफ़ नहीं पढ़ी गई। पास में किसी से पढ़वा लीजिए।", en: "The photo could not be read clearly. Please ask someone nearby to help you read it.",
  pa: "ਫ਼ੋਟੋ ਸਾਫ਼ ਨਹੀਂ ਪੜ੍ਹੀ ਗਈ। ਨੇੜੇ ਕਿਸੇ ਤੋਂ ਪੜ੍ਹਵਾ ਲਓ।", gu: "ફોટો સાફ વંચાયો નહીં. નજીકના કોઈ પાસે વંચાવો.", mr: "फोटो नीट वाचता आला नाही. जवळच्या कोणाकडून वाचून घ्या.",
  kn: "ಫೋಟೋ ಸ್ಪಷ್ಟವಾಗಿ ಓದಲಾಗಲಿಲ್ಲ. ಹತ್ತಿರದವರಿಂದ ಓದಿಸಿಕೊಳ್ಳಿ.", ta: "படத்தைத் தெளிவாகப் படிக்க முடியவில்லை. அருகில் உள்ள ஒருவரிடம் படிக்கச் சொல்லுங்கள்.",
};
const YES: Line = { hi: "हाँ, आवाज़ से जाँचें", en: "Yes, use my voice", pa: "ਹਾਂ, ਆਵਾਜ਼ ਨਾਲ ਜਾਂਚੋ", gu: "હા, બોલીશ", mr: "हो, आवाजाने तपासा", kn: "ಹೌದು, ಮಾತನಾಡುತ್ತೇನೆ", ta: "ஆம், பேசுகிறேன்" };
const NO: Line = { hi: "नहीं, टाइप करके जाँचें", en: "No, I will type", pa: "ਨਹੀਂ, ਲਿਖ ਕੇ ਜਾਂਚੋ", gu: "ના, લખીશ", mr: "नाही, टाइप करून तपासा", kn: "ಬೇಡ, ಟೈಪ್ ಮಾಡುತ್ತೇನೆ", ta: "வேண்டாம், தட்டச்சு செய்கிறேன்" };

export function VoiceConsent({ lang, onYes, onNo }: { lang: AppLang; onYes: () => void; onNo: () => void }) {
  return (
    <Page title={pickLine(CONSENT_TITLE, lang)}>
      <p className="border-t border-line pt-4 text-[20px] leading-relaxed text-ink" data-testid="voice-consent">{pickLine(VOICE_PRIVACY, lang)}</p>
      <GuideLine id="consent" className="mt-5" />
      <div className="mt-5 grid gap-3">
        <Button icon={<Mic size={22} />} onClick={onYes} data-testid="voice-consent-yes">{pickLine(YES, lang)}</Button>
        <Button variant="secondary" icon={<Keyboard size={22} />} onClick={onNo}>{pickLine(NO, lang)}</Button>
      </div>
    </Page>
  );
}
