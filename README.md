# Color Safari app

Active folder: `/Volumes/LaCie/COLOR-SAFARI-APP`. GitHub: `Charlie-Safari/Color-safari-app`. App domain selected by the user: `colorsafari.app`.

Development proceeds in small steps. See `AGENTS.md`, `PROJECT_BRIEF.md`, and `ROADMAP.md`.

## Run locally

1. Use Node 22 or newer and run `npm ci --no-bin-links`. Disabling executable shims avoids needing symlinks on the external drive.
2. Configure the dedicated Supabase project as described below.
3. Run `npm run dev` and open http://localhost:5173. The drawing lab is at http://localhost:5173/lab/.

`npm run check` checks JavaScript syntax. `npm run build` writes the static app to `dist/`. Vercel serves the built app and the signup function in `api/`. Browser sign-in and signup require localhost or HTTPS.

## Cross-device accounts and saves

1. Open the Color Safari Supabase project’s SQL Editor. Run the files in `supabase/migrations/` once each in filename order, using a fresh query for each. They set up account-private artwork and profiles, registration controls, and artwork titles and tags.
2. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for the browser, and `SUPABASE_SECRET_KEY` for the signup server. Use the same project for all three. Store the values in the ignored `.env.local` for development and in the Color Safari Vercel project's environment variables for deployment. Keep the secret server-side. Restart local development or redeploy Vercel after changing these values.
3. Open two independent browser profiles. Create a username in the first, color a page, press **Save progress**, and sign out after the save succeeds. In the other browser, log in with the same credentials and open **Profile → Continue coloring**. Edits, favorites and the animal avatar belong to the account. A separate artist should see only their own work.

The signup function registers a normalized username through Supabase Auth using an internal, non-deliverable login identifier. The user supplies a nickname and password. Keep email confirmation enabled for actual email identities. Login, saved artwork, and preferences use the authenticated artist’s identity. Cloud saves require a connection. The app downloads a smaller thumbnail for the gallery and fetches editable layers when a picture opens. If two devices edit the same revision, both versions are preserved.

For older browser-only username accounts, open the original browser and site and select **Connect my earlier account and artwork** on the login form, or sign into a server account and use the transfer form in **Profile settings**. Both paths check the old account password. The transfer keeps the original work and can be retried. Earlier artwork saved under a verified Supabase account is imported from the original browser on sign-in. Once transferred, sign in on another device to reopen it.

## Entrance and sign-in

**Get started** opens the easel age dial. Turn or scroll it or use the arrows. **Let’s go!** opens the username, password, confirmation, and acknowledgment form. After signup, the disco giraffe plays for seven seconds and Home opens signed in. Reduced motion uses a still giraffe for the same duration.

Supabase manages passwords and remembers the session in each browser. Sign out in Profile settings when using a shared device.

The tiers are Kinder (0–6), Explorer (7–12), Adventurer (13–17), and Seeker (18+). The account keeps the tier and clears the exact age. The **User agreement** link shows **Coming soon** and the checkbox acknowledges that screen.

Existing Color Safari Supabase users can select **Use email instead**. A verified email login plays the skippable pencil intro, and a restored session opens Home directly. Apple and Google remain preview options.

Username account recovery is a future step. Implement age-appropriate consent before features collect personal information from children.

For any future public email signup, configure custom SMTP in Supabase and verify confirmation delivery. Keep **Confirm email** enabled and set the auth Site URL to `https://www.colorsafari.app/`.

## Explore sample

Open **Preview 2 free pages** in Explore, or select a Jungle Safari page in **Draw**. The studio logo returns to Home. During the same session, selecting Draw from any tab reopens the last editable page and its coloring. Palette opens on the spectrum slider. Its icons also offer Basic, 33 colors, the 88-key color piano, Pastel shades as unwrapped oil pastel sticks, the mixing Slab, and Code. Code displays the current hex value and color chip. Palette and Brushes each fold closed. The Undo arrow sits above Palette and Clean page sits below Brushes. Basic includes black and white. Select Pencil, Paint, Water Color, Pen, or Crayon, and switch between Fill, Draw, and Highlight. In Fill mode, Eraser clears the tapped region’s fill. In Draw mode, it clears the color under your fingertip. In Highlight mode, each pass lifts 45% of the remaining opacity from the fill and freehand layers. **Clean page** clears the color from the current page after confirmation.

Pencil builds fine, crossed hatch marks. Paint leaves broad washes and visible bristles, Water Color builds translucent washes, Pen lays down even ink, and Crayon leaves patches of exposed paper between wax marks. Each medium carries its texture into Fill, Draw, and Highlight.

The full-screen button above the artwork’s top-right corner expands the current coloring page. The spectrum slider changes the drawing color. Open the circular-arrow menu and choose **Palettes** for all seven palettes, including the mixing slab and hex entry. Your selected palette, color, and mixed pigments carry between views.

On either free page, switch **Reference** on to see the full-color example directly on the page. Switch it off to resume your own coloring. **Color by number** shows matching numbers on the page and the palette. Select a numbered color to paint with the current medium. For a small shape, use **Pick number** and tap it to select its suggested color before painting. Both guides start off and can be switched independently. They stay out of saved and posted artwork.

Use the page arrows to move between the two editable pages. The next page opens a blurred placeholder with **Unlock full book** and **Back to page 2**. Unlock and the two book-format buttons show **Coming soon**. The preview serves only the free pages and public cover art.

**Save progress** beside Post saves the current page and keeps the studio open. The studio’s X closes immediately when every page matches its saved state. If any page has unsaved edits, the Save or Wipe prompt opens. Save keeps the edited pages in Profile → My artwork → In progress. Wipe discards unsaved changes. Both return to the Draw page picker.

**Post to Home feed** opens the framed art-studio preview. Add an optional title and tags, including suggestions for that page. Print, download, or email the finished page here or open **View artwork** from a completed gallery picture or a Home post. **Edit** shows **Coming soon**. Signed-in users can publish to their personal Home feed or reopen an editable save from **Profile → My artwork → In progress**. Posts and editable pages are saved privately on the server for that account.

Profile opens the most recent unfinished saved picture under **Continue coloring**. Artists can mark pictures finished themselves, move them back to In progress, or star them for Favorites. Posting to Home leaves completion up to the artist. The statistics count distinct finished pages, explored books, and starred pictures. Edit profile changes the display name and animal avatar across devices. The original username still works for login.

Unsaved artwork and undo history stay in the current session while switching pages. The cover and first page use the existing Color Safari jungle artwork. The second is a generated sample illustration. Physical stylus pressure, palm rejection, and sustained drawing performance still need testing on a tablet.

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
