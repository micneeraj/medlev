# Medlev · मेडलेव

**Your medicine. Your right to know.** आपकी दवा, आपका हक़।

Live: https://medlev.web.app

Your medicine was fine when you bought it. If its batch is flagged later, Medlev tells your family.

Medlev lets Indian families check the medicines at home against official CDSCO quality alerts, by voice, photo or typing, save them, and hear about it if a saved batch is flagged later. It is made for elderly parents and the children who look after them.

Medlev is built on DawaShield, my earlier project, which was entered in the Scaler x Wispr Flow and Google BuildHybridAI hackathons.

New in Medlev:

- A new name, mark and address, and a promise on the first screen.
- A check that cannot run says "Could not check", never "no alert".
- Every result names the source and the date the data was last updated.
- An unclear batch number has a "check the batch number again" step.
- Lettering chosen for each of the seven scripts.
- Two-way voice with Sarvam: a yes/no consent screen before the microphone, the batch read back aloud, and nothing checked until you confirm. The key stays in a Cloudflare Worker that only accepts the Medlev app, with per-phone and daily limits.
- The daily data download runs from a computer that can reach CDSCO, reports failure when it cannot, and a separate watchdog warns when the live data is more than 3 days old.

## The problem

CDSCO, India's drug regulator, and state drug labs publish lists of medicine batches that failed quality tests or were found to be spurious. They arrive weeks later, as tables and PDFs on government websites, in English, organised by batch number. The people who take the most medicines are the least likely to ever see them.

## How it works

1. Say the medicine name, type it, or photograph the strip (Hindi and English offline; Punjabi, Gujarati, Marathi, Kannada and Tamil online).
2. Confirm the batch number.
3. Plain code on the phone compares it with the official list and shows **RED** (an alert matches this batch), **AMBER** (please check) or **GREY** (no alert found for this batch, which does not prove the medicine is safe).
4. Save it. A daily job re-checks saved batches and can notify you and a family member.

## Architecture

```mermaid
flowchart LR
  CDSCO[(CDSCO portal and PDFs)] --> PC[Daily task on a PC in India<br/>download, validate, keep last good]
  PC -- push data --> GH[GitHub Actions<br/>test, build, deploy, re-check]
  GH --> HOST[Firebase Hosting]
  GH -- notification --> PHONE
  HOST --> PHONE[Phone web app<br/>offline copy and matching code]
  PHONE -- opt in: token, batch, company, expiry month --> FS[(Firestore)] --> GH
  WATCH[GitHub watchdog] -- reads data date --> HOST
```

Shared modules in `src/lib` handle scanning, voice, language and alerts; medicine is one module on top of them. AI (Sarvam for speech, Gemini for photos and explanations) may help read, listen and explain. **It never decides or changes a result**: that is [`src/lib/match.ts`](src/lib/match.ts). More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/PRIVACY.md](docs/PRIVACY.md).

## Data source

Only official CDSCO publications: the [NSQ / spurious alert portal](https://cdscoonline.gov.in/CDSCO/viewPublicNSQDrug) and the monthly [alert PDFs](https://cdsco.gov.in/opencms/opencms/en/Notifications/Alerts/). Alert months from October 2024. CDSCO's servers did not answer requests from GitHub or Cloudflare when tested in December 2026, which is why the download runs from a PC.

## Safety rules

- RED needs an exact match of batch and company (or medicine name when the record names no company).
- An unclear or look-alike batch number (O/0, I/1, B/8, S/5) is AMBER. Nothing is silently corrected.
- GREY always says no alert was found for this batch and that this does not prove the medicine is safe.
- If the check could not be done (no list, or a list more than 7 days old), it says so. It never shows GREY because of an error.
- It never tells anyone to start, stop, change or replace a medicine, and points to a doctor or chemist.
- Medlev keeps medicine photos and voice out of its logs and has no analytics. Sarvam and Google keep what is sent to them under their own terms, and the app says so before the microphone opens.

## Tests

```bash
npm install
npm test            # app tests
npm run test:data   # data pipeline tests (Python)
npm run eval        # evaluation, written to docs/EVAL.md
npm run eval:population
```

## Limits

- GREY is not proof of safety. Lists come late, most batches are never tested, and a counterfeit can copy a real batch number.
- Voice was tested with computer-made speech only, not with real people. A single spoken medicine name can be misheard, so you pick it from a list.
- Accuracy on real strip photos and on real speakers of the five regional languages has not been measured.
- Regional translations and new screen lines have not been checked by native speakers ([docs/language-review.md](docs/language-review.md)).
- Notifications with the app fully closed are not verified on a device for Medlev.
- The daily download needs the PC to be switched on at least once every few days.

## Setup

Node 24 and Python 3.12 with `pdfplumber`. Firebase project on the free plan (Hosting, Firestore, anonymous sign-in, App Check, Cloud Messaging, AI Logic). `VITE_RECAPTCHA_SITE_KEY` is the public App Check site key. Voice maintenance scripts read `SARVAM_API_KEY` from `.env.local` only. The daily task is `ops/daily-refresh.mjs`.

Built by Neeraj Kumar. MIT licence.

*Medlev does not replace a pharmacist, doctor or official advice.*
