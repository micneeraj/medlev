// Firebase app, App Check and Firebase AI Logic. Config reused from the spike.
import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from "firebase/app-check";
import { getAI, GoogleAIBackend } from "firebase/ai";

// Firebase web config (public by design).
export const firebaseConfig = {
  projectId: "medlev-family",
  appId: "1:368526048785:web:1f01304ded69aabd11fbb0",
  storageBucket: "medlev-family.firebasestorage.app",
  apiKey: "AIzaSyCL3uxApoYR0mqHRPOfSax57QUGonVt0XQ",
  authDomain: "medlev-family.firebaseapp.com",
  messagingSenderId: "368526048785",
};

export const app = initializeApp(firebaseConfig);

// App Check: Firebase AI Logic rejects requests without a valid token.
// localhost  -> debug provider (as in the spike). A fixed registered debug token
//               can be given in .env.local as VITE_APPCHECK_DEBUG_TOKEN; otherwise
//               Chrome prints a fresh token in the console to register.
// hosted     -> reCAPTCHA Enterprise (Fraud Defense) site key, VITE_RECAPTCHA_SITE_KEY.
const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
if (isLocal) {
  (self as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN =
    import.meta.env.VITE_APPCHECK_DEBUG_TOKEN || true;
}
const SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined;
export const appCheckReady = isLocal || !!SITE_KEY;
export let appCheck: AppCheck | null = null;
try {
  appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(SITE_KEY || "app-check-key-not-configured"),
    isTokenAutoRefreshEnabled: true,
  });
} catch (e) {
  console.warn("App Check not started", e);
}

export const ai = getAI(app, { backend: new GoogleAIBackend() });
export const CLOUD_MODEL = "gemini-3.5-flash-lite";
/** Speech-to-text only (recorded voice -> transcript). */
export const TRANSCRIBE_MODEL = "gemini-3.1-flash-lite";
