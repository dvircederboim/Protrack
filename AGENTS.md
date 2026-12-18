# AGENTS.md · how to work on ProTrack

This file is for any AI coding tool (Claude, ChatGPT/Codex, others) and for people.
Read it fully before changing anything. Two tools work on this repo in parallel, so the
rules below matter.

## What ProTrack is
Hebrew (RTL) online-coaching app. A coach manages trainees (desktop CRM + phone);
each trainee gets a phone app (PWA) built around the coach's plan.
Live site: https://dvircederboim.github.io/Protrack/
More detail: `PRODUCT.md` (users and jobs), `DESIGN.md` (look and feel).

## Owner's rules (do not break)
1. **Sketch first.** Any visible change is shown as a sketch and approved by the owner
   before it is built into the app.
2. **Nothing goes live without the owner's approval.** Never merge to `main` on your own.
3. **Design:** dark theme, red `#E11D2E` and near-black, one consistent design line,
   no duplicate features. Follow `DESIGN.md`.
4. **Nutrition tracks calories and protein only** (no carbs or fat).
5. Stay a website / PWA. **Do not use Base44.** **Do not upgrade Firebase to the Blaze plan.**
6. **Don't invent data or sources.** If you don't know where something comes from, say so.
7. Muscle pictures from the MuscleMap *sample* may not ship (evaluation-only license).
8. All user-facing text is Hebrew. The owner writes in Hebrew; answer in Hebrew.

## How two tools work in parallel (branches and pull requests)
- `main` is what is live. **Every push to `main` deploys the site** (GitHub Actions →
  GitHub Pages, about a minute).
- Each tool works on its own branch, starting from the latest `main`:
  - Claude: `claude/<short-topic>`
  - ChatGPT / Codex: `gpt/<short-topic>`
- Before you start: `git fetch origin && git checkout -b <your-branch> origin/main`.
- When done: push the branch and open a **pull request** into `main`.
  The "Build check" action must pass. The owner merges after looking at it.
- **One area at a time.** Don't edit the same screen in both tools at the same moment.
  Say in the PR title which screen or area you touched.
- If your PR conflicts with `main`, update your branch from `main` and fix it; never
  force-push over `main`.

## Code map
- `index.html` – shell. `public/` – icons, fonts, exercise data, service worker.
- `src/store.js` – data: Firebase (Auth, Firestore, Storage) with a localStorage fallback.
  Collections per user: workouts, runs, weights, photos, meals, messages, measures.
  Settings live in `S.settings` and are saved with `store.meta()`.
  Coach → trainee data: `sendToTrainee(uid, name, data)` writes `users/{uid}/coach/{name}`;
  the trainee reads it in `loadFromCoach()` (plan, menu, chat, checkin, recipes).
- `src/main.js` – the whole app (vanilla JS, no framework):
  - `V` = views (one function per screen, returns HTML), `A` = actions,
    `IN` = handlers for `data-in` inputs.
  - Clicks: `data-act="name" data-arg="value"` calls `A.name(value)`.
  - Navigation: `go("view")` or `go("view:arg")`; `render()` redraws the page,
    `renderModal()` redraws the open sheet (`modal = {t:"type", ...}`).
  - **The file is built in layers.** Each feature is a block marked
    `/* ===== vNN: ... ===== */` near the end of the file. A later block wraps or
    replaces an earlier function, e.g. `const _vm22=V.menu; V.menu=function(){...}`.
    New blocks go **right before the line `store.bind(()=>S,`** and get the next number.
    When you change a screen, search for every block that touches it (`grep "V.home"`).
- `src/style.css` – all styles. Tokens in `:root` at the top; later blocks are
  marked `/* v22 */`, `/* v24 */` and override earlier ones.
- `worker/` – Cloudflare worker for push notifications (`push-worker.yml` deploys it).
- `firestore.rules`, `storage.rules` – security rules.
- `.claude/skills/` – design skills used by Claude (ui-ux-pro-max, apple-design notes).

## Build and check
```
npm ci
npm run build      # must finish with "built in …" and no errors
npm run dev        # local preview
```
Check the screen you changed on a phone width (390px) and on desktop (1440px),
in Hebrew RTL. No console errors.

## Design quick reference (see DESIGN.md)
- Dark ground with a soft red glow at the top; glass cards: 1.5px light border, radius 28px.
- Primary action: white pill with dark text. Red only marks state (current, alert, progress).
- Screen headers centered on phone; floating rounded tab bar.
- Big dial (`dial22(...)` in main.js) at the top of main screens.
- Every chart has a time axis; time runs right-to-left (newest on the left).
- Touch targets at least 44px; text at least 11px; respect reduced motion.

## One palette (enforced by the build)
The app uses one palette: the coach's brand colour plus neutral darks. Never hard-code red, pink,
orange, purple or blue in `src/style.css` or `src/main.js`. Use `var(--red)` (the brand), `var(--redt)`
(brand for small text), `var(--selected-bg|edge|fg)` and `color-mix(in oklab, var(--red) 20%, #0c0608)`
for tints and surfaces. `npm run build` runs `scripts/check-palette.mjs` and fails when a new
off-palette colour appears. A colour that is truly intentional (a logo, a status) is added with
`node scripts/check-palette.mjs --update` and explained in the pull request.
Before sending a visual change, test it with a non-red brand colour (for example yellow `#F2B705`):
every accent must follow it.
