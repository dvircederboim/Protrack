# PRODUCT.md · ProTrack

## Product
ProTrack is an online-coaching platform in Hebrew (RTL). A personal trainer (coach) runs their trainees from one place; each trainee gets an app built around the coach's plan.

## Users and jobs
- **Trainee (primary, mobile):** opens the app mostly *during a workout* at the gym — sweaty hands, one-handed, glancing between sets, often with music playing. Jobs: start the day's workout, log weight and reps per set, rest with a timer, message the coach mid-workout, log meals, track weight and body measures.
- **Coach (desktop CRM + phone):** manages trainees. Jobs: see who needs attention, build workout plans and menus per trainee, chat with trainees (WhatsApp-like), request payments, send documents to sign, broadcast to all trainees.

## Platform
web (installable PWA; Android and iPhone via "Add to Home Screen"). No store apps for now.

## Stack
Vite + vanilla JS SPA (`src/main.js`, `src/style.css`), Firebase Auth + Firestore on the free Spark plan (no Cloud Functions), GitHub Pages hosting, a Cloudflare Worker (`worker/`) for rest-timer web push.

## Constraints (confirmed by the owner)
- Keep the existing design line: red and black on a light background. No duplicate features.
- Sketch first, build after approval.
- Do not invent content or data; ask when the source is unknown.
- Do not upgrade Firebase to Blaze. Billing of coaches is deferred.
- Coach issues usernames and passwords to trainees (no Google sign-in for trainees).

## Voice
Hebrew, warm and short, second person. Encouraging in wins ("כל הכבוד!"), plain in instructions.

## Accessibility
Large touch targets in the workout flow, `prefers-reduced-motion` respected, RTL everywhere.
