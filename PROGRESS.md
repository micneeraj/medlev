# Medlev build progress (resume from here)

## Standing rules (from Neeraj, night of 25 Dec 2026)
- Do not wait for answers. If something needs him: skip, keep the feature hidden, continue, list it in the final report.
- Never spend money, exceed 80 Sarvam credits, make a repo public, delete anything outside C:\Medlev, or touch DawaShield (C:\DawaShield, its repos, Firebase project dawashield-hybrid-3023, live site).
- Sarvam key only from C:\Medlev\.env.local (never environment variables). Never print it.
- Commits: Neeraj Kumar, GitHub noreply email, no AI credit lines. Commit after each part that passes.
- Before every deploy print the target project; stop if it is the DawaShield one.
- Design: Hallmark + frontend-design + Oura guide. Order: safety wording/colours > ease for elders > approved cream look > skills.

## Facts
- Source: C:\DawaShield\voice at abeac34 (copied with git archive). Baseline: 530 tests, 20 data tests.
- Firebase project medlev-family, hosting site medlev (https://medlev.web.app), web app 1:368526048785:web:1f01304ded69aabd11fbb0
- App Check reCAPTCHA Enterprise site key 6LdDwlAuAAAAAOllmEHGbstROl-SA_A-bRVrUUXM; Gemini (AI Logic) provisioned
- Worker medlev-voice: https://medlev-voice.micneeraj.workers.dev (SARVAM_API_KEY secret set; voice code deployed)
- GitHub micneeraj/medlev (private); secret FIREBASE_SERVICE_ACCOUNT and variable VITE_RECAPTCHA_SITE_KEY set
- Sarvam credits used so far: about 9 of 80
- Voice plan: Cloudflare Worker hides the key; Sarvam listens/speaks; Gemini only interprets; matching code alone decides the colour.
  Limits: 3 min per conversation, 10 conversations per device per day, daily spend cap; consent before mic; no logging of audio/words.

## Done
- Rebrand, clips, safety states, false-GREY rule, 4,800 records, design fixes, two-way voice (live), deploy by GitHub Actions
- Daily task "Medlev daily CDSCO refresh" (ops/), watchdog, DawaShield safety fixes (authorised)

## Left
- Native-speaker check of regional lines; test with real people and a real phone (push notification)
