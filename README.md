# Color Safari app

Active folder: `/Volumes/LaCie/COLOR-SAFARI-APP`. GitHub: `Charlie-Safari/Color-safari-app`. App domain selected by the user: `colorsafari.app`.

Development proceeds in small steps. See `AGENTS.md`, `PROJECT_BRIEF.md`, and `ROADMAP.md`.

## Run locally

1. Use Node 22 or newer and run `npm ci --no-bin-links`. Disabling executable shims avoids needing symlinks on the external drive.
2. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env.local`, using `.env.example` for the names.
3. Run `npm run dev` and open http://localhost:5173. The drawing lab is at http://localhost:5173/lab/.

`npm run check` checks JavaScript syntax. `npm run build` writes the static app to `dist/`. Set the same two variables in Vercel before building there. If both values are absent, the app displays a disabled login form. Browser sign-in requires localhost or HTTPS.

## Sign-in

Existing Color Safari Supabase users can log in with email and password. The app checks the identity with Supabase, remembers the session in the browser, and signs out of the current browser. A fresh login plays the skippable pencil intro before opening Home. A restored session goes directly to Home. The bottom navigation switches among Home, Explore, Draw, Read, and Profile. Home is ready for future posts and Profile contains sign-out.

**Create an account** starts with age entry. The tiers are Kinder (0–6), Explorer (7–12), Adventurer (13–17), and Seeker (18+). The exact age stays on the page. Adventurer and Seeker signup sends email, password, username, username color, and the self-reported signup tier to Supabase. Use server-managed facts for future access rules.

Kinder and Explorer can choose a nickname and username color in the local flow, then continue to guest Home. The app clears the form without sending those details to Supabase. Adventurer and Seeker also reach Home after submitting signup and see an email confirmation reminder until they sign in. The **User agreement** link shows **Coming soon** and the OK checkbox acknowledges that screen.

Adventurer signup shows the parent or guardian email and permission checkbox before opening the account email field. The prompt checks email format and discards the parent address on continue. Live verifiable consent and commerce are later steps. A looping disco giraffe plays during signup and confirmation waits over 250 ms, with a still frame for reduced motion.

Enable email signup and **Confirm email** in Supabase. Set the auth Site URL to `https://www.colorsafari.app/`. Add the exact local or preview origin to **Redirect URLs** when testing the confirmation link there. A confirmation link opened in the browser that requested it can log in automatically. In another browser, confirm the address and log in with the account’s email and password.

Before public signup, configure custom SMTP in Supabase and verify delivery to an address outside the project team. The deployed login screen still shows the signup placeholder until these changes reach Vercel.

## Existing coloring prototype

Browser-first experiment, created December 3, 2026. Native mobile remains a later option. This lab is not the full app architecture or a released book. The evaluation below refers to the lab, not to real onboarding or authentication.

The server listens on port 5173 on local network interfaces so a tablet on the same trusted network can use `http://<computer-LAN-IP>:5173` while it runs. Localhost on the tablet refers to the tablet, not this computer. Plain LAN HTTP is not a secure context; use an HTTPS preview for final browser compatibility testing, particularly coalesced events. Nothing is deployed by this project.

## Included

- Three synthetic sample pages: garden, patterned turtle, mountains.
- Phone/computer tap or click fills using explicit vector regions; keyboard region buttons provide an alternate fill control.
- Explicit stylus-only mode, plus a mouse drawing test. Phone/computer default to fill; mouse freehand is a diagnostic mode.
- Pressure changes brush width when the browser identifies a pen. Fixed width for mouse input. Coalesced pointer samples are used when available, with a regular-event fallback.
- Pen, grainy pencil/crayon, translucent wash. These are basic visual approximations, not physical material simulations.
- Stroke erasing below intact outlines; in fill mode, erasing clears only the selected region's fill. Undo/redo, including a reversible page clear.
- Per-page browser-local editable strokes/fills, restored on reload; PNG export and a Letter-size print window. Undo history resets on reload/page switch.

## Evaluation recorded December 3, 2026

| Check | Evidence / status |
| --- | --- |
| Desktop click-to-fill | Exercised through the browser UI; undo enabled and local save reported. |
| Undo / redo | Both controls exercised; enabled/disabled state changed as expected. |
| Reload / reopen | Browser displayed “Restored from this browser” after reload. |
| Mouse freehand | Drag exercised; browser reported mouse samples and saved a stroke. Not a stylus test. |
| Erasing | Eraser action exercised; pixel-level recovery still requires manual visual comparison on the intended device. |
| Textured fill | Crayon fill visually inspected in the turtle's center region. Other materials need subjective device evaluation. |
| Responsive layout | Phone-width screenshot and desktop breakpoint inspected. Actual touch input not tested. |
| Responsiveness | Lightweight samples render interactively in desktop UI checks. No hardware latency or sustained tablet performance claim. |
| Pressure / palm rejection | Pending physical tablet and stylus tests. |
| PNG / printing | Implemented; download, print-dialog, physical size, and physical printer output need verification. |
| Syntax | `npm run check` passed. |

## Real-device trial before architecture commitment

Record device model, OS, browser version, stylus model, input mode, and whether served over HTTPS. Start with the tablet/stylus the owner actually intends to support. Repeat in another target browser/device where available.

1. In stylus mode, draw slow lines with light, medium, then firm pressure. Does width change predictably? Record the reported pen pressure range. A constant value is not proof of pressure support; mouse devices can report a synthetic value.
2. Rest a palm before touching the pen, during a stroke, and after lifting it. Check for stray marks, cancelled strokes, scrolling, or browser gestures. Ignored touch counts show filtering only. Palm contacts suppressed by the OS will not reach this counter.
3. Make fast curves, tiny loops, long diagonals, then draw continuously for two minutes. Note visible lag, gaps, jagged corners, and heat. The notebook timing is handler-to-render-callback time, not display presentation or end-to-end pen latency.
4. Try each material at thin and broad sizes. Evaluate overlapping strokes, edge softness, and whether the grain feels useful. Wash currently accumulates stamp opacity and can show overlap bands.
5. Erase across colored strokes and line art. Outlines should remain intact. Undo/redo; switch samples and return; reload and compare the restored artwork.
6. On a physical phone, tap small regions and recolor them. Try each texture. In fill mode, the eraser clears fill only; it does not remove freehand strokes.
7. Export PNG. Print at 100% / actual size on Letter paper, then check borders and dimensions. Verify the print dialog and printable-file fallback on target devices. Current raster is 850 × 1100 (100 pixels/inch at Letter size), a prototype output rather than production print quality.

Suggested acceptance for this prototype: pressure visibly responds on required pens; no stray palm marks or repeatable stroke interruptions in the trial; fast drawing feels usable to the owner; fills remain within their prepared regions; erase/undo/restore preserve the intended artwork. These are proposed trial criteria, not passed results.

## Limits and architecture gate

The W3C Pointer Events API provides pointer type and normalized pressure, but the actual browser/hardware stack determines delivered input. Non-pressure devices can provide a synthetic 0.5 while active. Coalesced input is optional and unavailable in some browsers; there is a fallback. Sources: [Pointer Events specification](https://www.w3.org/TR/pointerevents/), [pressure](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/pressure), [coalesced events](https://developer.mozilla.org/en-US/docs/Web/API/PointerEvent/getCoalescedEvents).

Touch filtering in stylus mode prevents finger drawing on the canvas. It cannot certify hardware palm rejection or prevent every system gesture. There is no pinch zoom/pan yet; scroll outside the paper. The browser cannot manufacture pressure data the device does not provide. If repeatable cancellation, palm interference, missing pressure, or unacceptable lag occurs on required hardware, investigate the input/rendering pipeline and compare a native drawing-engine spike before choosing the full architecture. If input is adequate but materials look weak, improve the renderer separately; weak sample textures alone do not establish that native is required.

Fill regions are authored paths; this is not automatic flood filling arbitrary uploaded PDFs or line drawings. The simple samples overlap in places intentionally; polished production artwork needs region and outline preparation. Rendering uses a fixed-size canvas, with incremental ink and animation-frame composition. History holds up to 30 snapshots; long sessions, large illustrations, and high-resolution output need separate memory/performance work.

Local storage is temporary device-local prototype persistence, subject to browser clearing and quota. The lab runs independently of Supabase sign-in. It has no ownership enforcement, cloud backup, cross-device sync, purchases, offline installation guarantees, or admin publishing yet. Do not use this as paid content access.

The first full milestone remains **one authorized book someone can own, color, save, reopen, and print**, including private saves and admin publishing. Prototype success does not complete that milestone.
