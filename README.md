# Mamun's EduCare — University Admission Preparation Platform

A bilingual (Bengali primary & English) digital university admission coaching platform for HSC graduates in Bangladesh preparing for DU, CU, RU, JU, JnU, GST, and SUST admission examinations.

## Features

- **Bilingual Public Platform**: Bengali and English language toggle across navigation, course catalog, admission hub, notices, and instructor pages.
- **Course Catalog & Enrolment**: University/unit filters, HSC group eligibility matching, original vs. discounted BDT pricing, curriculum, exam summaries, and FAQs.
- **University Admission Hub & Live Countdowns**: Verified university admission unit circulars with source links, `lastVerifiedDate` tracking, and live `Asia/Dhaka` countdown timers.
- **Centralized Exams & Gated Study PDFs**: Direct exam/quiz links and course PDFs unlocked automatically after verified enrolment.
- **Hybrid Payment System**:
  - Manual **bKash / Nagad** TrxID submission with Admin verification queue and CSV export.
  - Server-side **SSLCOMMERZ** gateway adapter (`/api/payments/sslcommerz/*`) activated when merchant credentials are configured.
- **YouTube Lecture Hub**: Integrated with `https://www.youtube.com/@Mamun-h8e1b` via server-side YouTube Data API v3 sync and manual Admin video publishing.
- **Grounded AI Admission Assistant**: Powered by `@google/genai` on the backend (`POST /api/ai/chat`), strictly separating verified circular facts from general preparation guidance with configurable daily per-user limits.
- **Non-Technical Admin Console**: 10-module management dashboard with Role-Based Access Control (`super_admin` and `content_admin`).

## Environment Variables & Secrets

Configure these secrets in your deployment environment or AI Studio Secrets panel (see `.env.example`):

- `GEMINI_API_KEY`: Required for the AI Admission Assistant (`/api/ai/chat`).
- `APP_URL`: Public service URL for gateway callbacks.
- `YOUTUBE_API_KEY` *(optional)*: Enables live automatic syncing from `@Mamun-h8e1b`.
- `YOUTUBE_CHANNEL_HANDLE` *(optional, defaults to `Mamun-h8e1b`)*
- `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWD`, `SSLCOMMERZ_IS_SANDBOX` *(optional)*: Activates live SSLCOMMERZ checkout alongside manual bKash/Nagad.
- `AAMARPAY_STORE_ID`, `AAMARPAY_SIGNATURE_KEY` *(optional)*: Gateway readiness variables.

## Local Development

```bash
npm install
npm run dev
```

The Express + Vite development server listens on port `3000`.

## Production Build & Start

```bash
npm run build
npm start
```

## First-Time Admin Setup

1. Sign in via **Sign In** with the bootstrapped Super Admin Google account (`turjotoufik@gmail.com`).
2. Open **Admin Console** (`/admin`): the starter catalog (categories, courses, universities, admission units, countdowns, exams, notices, and AI knowledge documents) will initialize automatically into Firestore on first sign-in.
3. Visit **Materials & Settings** in the Admin Console to update active support phone, WhatsApp, bKash, Nagad numbers, and instructor details.
4. Visit **AI & Gmail Admins** to add any Google / Gmail address as an `Admin` or `Super Admin` so your team can sign in with Google and manage courses, payments, and notices independently.
