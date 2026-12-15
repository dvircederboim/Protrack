# DESIGN.md · ProTrack

> Current design (December 2026): **dark**, from the approved sketches
> (claude.ai artifacts "כל האפליקציה בטלפון" and "כל התוכנה במחשב").
> The light-theme notes further down are history; the tokens below win.

## World
Deep dark ground with a soft red glow at the top (#22070b → #0b0204). Glass cards
(light 1.5px border, radius 28px). Red #E11D2E marks state only; the main action is a
white pill with dark text. Hebrew RTL, font Heebo.

## Color tokens (src/style.css :root, dark)
- `--bg #0b0204` · `--card rgba(255,255,255,.045)` · `--field rgba(255,255,255,.06)`
- `--ink #F7F2F3` text · `--t2 #B9A7AA` secondary · `--t3 #8C7D80` tertiary
- `--line rgba(255,255,255,.09)` borders
- `--fill #fff` / `--onfill #16050a` for filled (selected) controls
- `--red #E11D2E` marks · `--redsoft rgba(225,29,46,.16)` tints · `--redline rgba(255,120,135,.35)`

## Patterns
- Phone: centered screen titles, round 46px icon buttons, floating rounded tab bar.
- A big dial (`dial22`) leads main screens; small week rings on Today.
- Charts: time axis at the bottom, newest on the left; soft red line, thin grid.
- Subtle glow only; no heavy outer shadows.

## Earlier light theme (history)
## World
Light, clean product UI. Red (#E11D2E) and near-black (#0B0B0C) on a light gray ground (#F4F4F5). White rounded cards. Hebrew RTL.

## Mode
Operate (both apps). Familiar patterns win; motion conveys state and feedback.

## Color tokens (src/style.css :root)
- `--bg #F4F4F5` ground · `--card #fff` · `--field #F4F4F5` inputs
- `--ink #0B0B0C` text and primary dark controls · `--t2 #66666E` secondary · `--t3 #A1A1AA` tertiary
- `--line #E7E7EA` borders
- `--red #E11D2E` primary action, current item, alerts · `--red2 #D0182A` pressed · `--redsoft #FDECEE` tints · `--redline #F7C9CE`
- Success green `#16A34A` with tint `#F0FDF4` / `#DCFCE7` (completed sets, "paid", "handled")
- Chat (WhatsApp-style): wallpaper `#EFEAE2`, own bubble `#FDE2E4`, other bubble `#fff`, read ticks `#53BDEB`

## Type
Heebo (self-hosted), weights 400/500/700/800. One family for everything. Numbers in workout steppers 28px/800.

## Shape and depth
Cards radius 18–24px, pills 999px, inputs 12px. Soft shadow `--sh`. Bottom sheets radius 24px.

## Components
Bottom nav (pill highlight on active), segmented tabs (black active pill), bottom sheets, cards, chips, big − / + steppers (54px), red primary button 56px, round chat button.

## Motion rules
- Feedback 100–150ms, state 150–300ms, sheets open with a 0.3s fade once (no replay on redraw), exit faster than entrance.
- Set done: green sweep across the row + drawn check (~0.45s).
- PR: one authored celebration (bouncy card, trophy wiggle, red/black confetti).
- Loading: skeleton shimmer, content fades up.
- Scroll ends: soft spring on the whole page as one piece (owner's explicit request), max 16px, edge haze while more content exists.
- Every animation has a `prefers-reduced-motion` path.
