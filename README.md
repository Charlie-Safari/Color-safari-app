# Color Safari app

Active folder: `/Volumes/LaCie/COLOR-SAFARI-APP`. GitHub: `Charlie-Safari/Color-safari-app`. App domain selected by the user: `colorsafari.app`.

Development proceeds in small steps. See `AGENTS.md`, `PROJECT_BRIEF.md`, and `ROADMAP.md`.

## Run locally

1. Use Node 22 or newer and run `npm ci --no-bin-links`. Disabling executable shims avoids needing symlinks on the external drive.
2. Configure the dedicated Supabase project as described below.
3. Run `npm run dev` and open http://localhost:5173. The drawing lab is at http://localhost:5173/lab/.

`npm run check` checks JavaScript syntax. `npm run build` writes the static app to `dist/`. Vercel serves the built app and the signup and account functions in `api/`. Browser sign-in and signup require localhost or HTTPS.

## Public notices and local agreement review

The app and book site publish the [Privacy Policy](https://www.colorsafari.app/privacy) and [User Agreement](https://www.colorsafari.app/user-agreement). Keep the app’s `app/privacy.html`, `app/user-agreement.html` and `app/legal.css` in sync with the corresponding files in the book site root. See the launch checklist in `ROADMAP.md`.

Run `npm run review:agreements` on this Mac and open [the review page](http://127.0.0.1:5185/legal-review/). The review server binds only to this computer and disables account APIs. The page has the three December 9 draft agreements, individual downloads, and private links to the source packet, research memorandum and implementation matrix. [Preview the signup screens](http://127.0.0.1:5185/) to see how age selects A or B.

- A is the grown-ups’ agreement. B includes the parent terms and a shortcut to the kid-sized summary. C covers membership and purchases. The example checkboxes in the text cannot record consent.
- In normal development, localhost also shows the drafts when the review files are present. Signed-in artists can open the reader from Profile settings. Adult accounts can preview C from the purchase placeholder. The regular development server still uses its configured account backend.
- The versioned text and PDFs live only in `legal-review/v0.5/` on LaCie. Git and Vercel ignore that folder. The public signup link opens the published agreement in a new tab. A fresh clone needs the private review folder copied separately to preview the drafts.
- Direct notice to parents, verified parental permission, versioned acceptance records and checkout remain separate work. The review page is not a compliance sign-off.

## Cross-device accounts and saves

1. Open the Color Safari Supabase project’s SQL Editor. Run the files in `supabase/migrations/` once each in filename order, using a fresh query for each. They set up account-private artwork and profiles, registration controls, artwork titles and tags, trading cards, one-time recovery codes, collection follows, named Create previews, Personal Creations codes and the Exchange ledger with weekly rewards.
2. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for the browser, and `SUPABASE_SECRET_KEY` for the signup and account functions. Use the same project for all three. Store the values in the ignored `.env.local` for development and in the Color Safari Vercel project's environment variables for deployment. Keep the secret server-side. Restart local development or redeploy Vercel after changing these values.
3. Open two independent browser profiles. Create a username in the first, color a page, press **Save progress**, and sign out after the save succeeds. In the other browser, log in with the same credentials and open **Profile → Continue coloring**. Edits, favorites and the animal avatar belong to the account. A separate artist’s library stays private. Their Home feed includes artwork that others explicitly post.

The signup function registers a normalized username through Supabase Auth using an internal, non-deliverable login identifier. The user supplies a nickname and password. Keep email confirmation enabled for actual email identities. Login, saved artwork, and preferences use the authenticated artist’s identity. Cloud saves require a connection. The app downloads a smaller thumbnail for the gallery and fetches editable layers when a picture opens. If two devices edit the same revision, both versions are preserved.

For older browser-only username accounts, open the original browser and site and select **Connect my earlier account and artwork** on the login form, or sign into a server account and use the transfer form in **Profile settings**. Both paths check the old account password. The transfer keeps the original work and can be retried. Earlier artwork saved under a verified Supabase account is imported from the original browser on sign-in. Once transferred, sign in on another device to reopen it.

## Entrance and sign-in

**Get started** opens five illustrated age groups. Pick a group and confirm its name and age range with the detective giraffe. **Correct** opens the username, password, confirmation, and acknowledgment form. The disco giraffe appears while the app checks for a saved session and while a login is submitted. A verified returning artist goes straight to Home or the requested page. The entrance appears only if needed. A successful new signup gets a five-second welcome before Home opens. Both giraffe loading screens show “Almost there.” and play the same five-second arcade beat when the browser permits it. Profile → Settings → Sounds contains the only loading sound switch. It defaults to on and remembers the choice in this browser, including before sign-in. If local storage is blocked, the choice lasts for this visit. Reduced motion uses the original still image and stationary lighting. Session checks that take longer keep the loading screen open until they finish.

Supabase manages passwords and remembers the session in each browser. Sign out in Profile settings when using a shared device.

The tiers are Kinder (0–6), Explorer (7–12), Adventurer (13–17), Seeker (18–34), and Safari Guide (35+). Signup collects only the tier. Existing Seeker accounts keep their recorded tier because their original choice was 18+. Signup links to the **Privacy Policy** and **User Agreement**. The agreement checkbox does not verify a parent or record a versioned acceptance.

Existing Color Safari Supabase users can select **Use email instead**. A verified email login plays the skippable pencil intro, and a restored session opens Home directly. Apple and Google remain preview options.

### Profile settings and recovery

Apply `202612090001_account_recovery.sql` and then `202612090002_collection_follows.sql` after the earlier migrations, before publishing this version. The first enables one-time username recovery. The second keeps each artist’s collection follows private. A Git push alone does not run these files.

- **Username accounts** can use **Profile → Settings → Create recovery code** while signed in. Keep the code and original username somewhere private. The server stores only a digest. Use **Forgot password?** with that username and code. Password changes invalidate the code, and creating a new code replaces the previous one. A failed reset can reserve the code for up to two minutes. Without a previously created code there is no self-service reset for a forgotten username-account password.
- **Existing email accounts** can choose **Use email instead → Forgot password?**. Open the link in the same browser that requested it. Check that Supabase Auth allows the app’s exact origin with a trailing slash as a redirect and verify email delivery on the intended domain before launch.
- **Change password**, **Create recovery code** and **Delete account** all require a signed-in account and the current password. Deletion also requires explicit confirmation. Deleting the Auth user removes their online artwork, preferences, trading cards, recovery code and collection follows. Copies exported or kept in an earlier browser archive remain on that device.
- **Help & contact** includes drawing, saving and account tips. Contact directs support and privacy requests to colorsafari@protonmail.com.

Implement age-appropriate consent before features collect personal information from children.

For any future public email signup, configure custom SMTP in Supabase and verify confirmation delivery. Keep **Confirm email** enabled and set the auth Site URL to `https://www.colorsafari.app/`.

## Direct coloring links

Use these public links as Pin destinations. Each opens a fresh page for guests and signed-in artists.

- [Jungle hide-and-seek](https://colorsafari.app/?color=jungle-hide-and-seek)
- [Toucan by the stream](https://colorsafari.app/?color=toucan-by-the-stream)
- [Afghan Women](https://colorsafari.app/?color=afghan-women)

Direct links use a unique `slug` in `app/coloring-pages.js` and only open pages available through `ownedPages`. Keep slugs stable when reordering or renaming artwork. Guests can choose **Save progress**, log in or create an account in the same tab, and continue with their drawing. Until a save succeeds, guest edits live in memory and closing or reloading the tab loses them.

## Artist pages and Personal Creations

Select the artist’s name in Profile or on a Home post. Your own name opens your artist page. Another artist’s name shows their shared posts. Private artwork, uploads, and editing layers remain owner-only. Your artist page shows statistics, earned accolades, a trading card carousel with enlargement, and separate counts for books and pages. The two starter pages count as owned pages. Book visits never grant ownership. Jungle Safari opens a purchase preview until a real listing exists.

Create a six-digit code in **Profile → Settings → Personal Creations**. Open the artist page and enter it in **Personal Creations** to view saved blank canvas drawings and named Create previews. Leaving the page, closing the section or signing out locks the section again. This extra prompt applies to that section alone. The signed-in artist retains the usual access through Draw and My artwork. There is no cross-account access by code.

Migration `202612090004_personal_creations.sql` enables code creation and verification. Codes are set once per account, stored as salted hashes, and separate from login and recovery. Five incorrect entries pause verification for 15 minutes. No reset flow is available yet. To pause new setups and unlocks while preserving codes, the database owner can run the following in Supabase. Set the value to `true` to resume.

```sql
update safari_private.creation_settings set enabled = false where singleton;
```

## Draw, Explore and Read

**Draw** opens with Current Projects. It shows up to three unfinished drawings, most recently edited first. A suspended drawing can be resumed here during the visit. Signed-in artists can also open saved drafts from Profile. **Blank Canvas** starts a new white sheet in Draw mode. Each sheet saves independently. Fill follows closed outlines drawn on the sheet. A blank sheet has no page navigation, reference image or number guide.

**Available to Draw Now** groups immediately accessible pages by category. Everyone starts with the first two coloring pages of each book. **Explore → Create → Save to Draw** opens **Draw → User Creations**. Profile counts individual original drawings separately and counts only catalog entries marked `kind: 'book'` as books.

In `app/book-numbering.js`, `numberBookPages` keeps sheets in print order. Mark covers and other non-coloring sheets with `colorable: false` for a separate Roman sequence (I, II, III…). Only coloring pages (1, 2, 3…) count toward the book total, starter access and pricing. Pass `{ complete: false }` for a sample so its length never sets a full-book price.

**Explore** reserves space for future purchases. Explore uses a different two-column order for each signup tier. Guests and accounts without a recognized tier see the Kinder layout. Ages 13+ have all 23 categories, with Retro featured for Safari Guides. These three tiers can also open **Awareness and Support** to color Afghan Women. Donations and page rentals are pending. The previous upcoming collection prompts are retired. Saved collection follows remain in the database.

**Read** introduces ongoing stories. With no published episodes, the shelves show empty states. In `app/stories.js`, `setupStories` accepts episode metadata, favorite series IDs, owned episode IDs and an open handler. Favorites shows the next scheduled cover for each favorite before its most recent release. Trending sorts released episodes by date, owner count, difficulty or genre. Owned requires both a released episode and access. Account data, publication and a reader will be connected when stories launch.

## Drawing studio

The studio logo returns to Home. Select a project in Draw to resume it. On a phone, tap **Palette**, **Brushes** or **Guides** (where available) to switch tools. In portrait, tap the down arrow to hide them and any tab to reopen them. **Save progress** and **Post to Home feed** stay available while tools scroll.

**Palette** starts with a color grid and spectrum slider. The menu also offers Basic paints (including black and white), 33 colors, the 88-key piano, Oil pastels, Mixing slab and Hex color. Tap the current color to edit its hex code or use **Pick color** to sample the artwork.

Under **Brushes**, select Pencil, Paint, Watercolor, Pen, or Crayon, and switch between Fill, Draw, and Highlight. **Neon** draws a glowing line in the selected color in both regular and full-screen views. Unlock it from the studio or **Exchange → Brush packs**. In Fill mode, Eraser clears the tapped region’s fill. In Draw mode, it clears the color under your fingertip. In Highlight mode, each pass lifts 45% of the remaining opacity from the fill and freehand layers. **Clean page** clears the color from the current page after confirmation.

Pencil builds fine, crossed hatch marks. Paint leaves broad washes and visible bristles, Watercolor builds translucent washes, Pen lays down even ink, and Crayon leaves patches of exposed paper between wax marks. Each medium carries its texture into Fill, Draw, and Highlight.

The toolbar below the artwork holds Undo, zoom, Full screen and Clean page. Tap the zoom percentage to fit the whole page. In full screen, use the spectrum slider to change color. Open the tools menu with the up arrow and choose **Palettes** for all seven palettes, including the mixing slab and hex entry. Your selected palette, color, and mixed pigments carry between views.

In **Guides** on either Jungle Safari sample page, switch **Reference** on to see the full-color example directly on the page. Switch it off to resume your own coloring. **Color by number** shows matching numbers on the page and the palette. Select a numbered color to paint with the current medium. For a small shape, use **Pick number** and tap it to select its suggested color before painting. Both guides start off and can be switched independently. They stay out of saved and posted artwork.

Use the page arrows to move between the two editable pages. The next page opens a blurred placeholder with **Unlock full book** and **Back to page 2**. Unlock shows **Coming soon**. Keep unpublished and paid source files outside the public build.

Signed-in artists get an automatic draft after two seconds without edits. Home and switching away from the tab also request a save. Wait for **Saved** before closing the app. An interrupted connection can delay saving. Keep the tab open and use **Save progress** to retry. Guests can still choose when to sign in. **Save progress** beside Post saves the current page and keeps the studio open. The studio’s X closes immediately when every page matches its saved state. If any page has unsaved edits, the Save or Wipe prompt opens. Save keeps the edited pages in Profile → My artwork → In progress. Wipe discards unsaved changes. Closing returns to the page picker or the collection that opened the studio.

Open **Explore → Create** using the pencil tile. Abracadabra takes a typed idea straight to the loading screen and fixed diner sample without a charge. The photo option says Coming soon and cannot open a file picker. The development tracer and its model files stay out of the public build. The separate CS+ upload under Draw is for existing coloring pages.

**Post to Home feed** opens the framed preview for a coloring page, original drawing or personal upload. Signed-in artists can explicitly post the visible picture at any coloring percentage. Add an optional caption and tags before posting. Private saves and the editable drawing stay in the library. The 100% completion milestone is independent of posting.

Home shows artists ages 0–12 posts from their own age group and feed admins. Adventurer and Seeker viewers see published posts from all ages, including older accounts without a recorded age group. Safari Guides see Guide and feed-admin posts. Feed admins can see published posts across groups. The same audience applies when opening a post, reacting or using Color This. Published titles, captions and tags are final. Profile → Posts shows the author private like counts and lets them remove a post while keeping their drawing in Gallery. Profile → Notifications lists reactions to their published posts.

For this release, apply the pending migrations in filename order: `202612120006_community.sql`, `202612120007_animal_avatars.sql`, `202612120008_welcome_tour.sql`, then `202612120009_safari_guide.sql`. A Git push deploys app code separately from these Supabase changes. The community migration binds the existing verified logins Madeira, the-jellyfish and the-giraffe to their account IDs. Check its notices for any unmatched login before declaring those three active. Signup after the welcome migration makes an artist eligible for the one-time Safari reward of 15 regular tokens and 2 Royal Coins; ending the tutorial preserves eligibility.

Current Projects in Draw offers a Delete button with confirmation. This permanently removes the selected draft, including its editable progress. Posts and other pictures stay. The server rejects stale autosaves that try to recreate a deleted project. Production received `202612090011_delete_projects.sql` on December 9, 2026. Apply it once on a new database after `202612090010_feed_posts.sql`.

Profile opens the most recent unfinished saved picture under **Continue coloring**. Artists can mark pictures finished themselves, move them back to In progress, or star them for Favorites. Posting does not automatically mark the picture finished. The statistics count distinct finished pages, explored books, and starred pictures. Edit profile changes the display name and animal avatar across devices. The original username still works for login.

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

## Profile and Exchange

Apply `supabase/migrations/202612090005_exchange.sql` once after the Personal Creations migration on a new database. It credits existing registered users and future signups once each with 10 tokens. The shared signup event key prevents duplicate credits. Anonymous guests are excluded. Four ledger units equal one token. The private ledger applies each entry to the account balance in the same transaction. Account deletion removes the associated records.

Color Safari production received `202612090009_neon.sql` on December 9, 2026. Do not rerun it there. On a fresh database, apply it once after `202612090008_wild_cards.sql` for wallet purchases. The authenticated `safari_exchange_status()` returns the caller’s balances, plan, expiry and Neon ownership. A failed read shows Unavailable. The server checks the artist and available funds, then records the charge and grant together.

- `safari_buy_neon` unlocks Neon permanently for **15 regular tokens or 1 Royal Coin**. Repeat requests never charge an owner again.
- `safari_redeem_plus` spends **10 Royal Coins** for one month of CS+ without automatic renewal. It immediately credits **150 regular tokens and 1 Royal Coin**. An active plan prevents another redemption. The gold star and better wheel odds last through the membership term. Regular tokens still expire at the UTC month boundary.

USD checkout stays disabled. Explorer Basic ($1.99/month) previews 20 tokens per month and one creation each from text and photo per day. CS+ ($9.99/month) previews two of each per day, extended palettes and one printable greeting card PDF per month. The diner sample remains free. Coming soon entries under Exchange supplies and Explore → Puzzles are informational only. They have no checkout, ownership or studio actions.

Run `npm run test:pricing` for rates and allowances. Run `supabase/tests/exchange.sql`, `supabase/tests/wheel.sql` and `supabase/tests/neon.sql` only in a disposable local test database after all migrations. These fixtures roll back. Never run test fixtures on the live project.

On a new database, apply `202612090006_weekly_wheel.sql` once after the Exchange migration. This migration was applied to the Color Safari production database on December 9, 2026. The authenticated `safari_spin_wheel()` call accepts no arguments, locks the account and credits one prize per Monday–Sunday UTC week. Repeated requests return the credited result. Dismissing the celebration performs no wallet operation. The wheel rotates about the fixed paw. It shows a slim fifth wedge and four wider wedges when all rewards are available. Wedge sizes are decorative. The 1–5 token probabilities are 35%, 30%, 20%, 10%, 5% for Standard and Explorer Basic, reversed for active CS+ members. Cap prizes at 20 per UTC calendar month and reserve one token for each remaining Monday.

The first wallet read or entry in a new UTC month records a single expiration debit for any remaining regular tokens, including welcome credits. Royal Coins, saved artwork and existing page rentals are unaffected. The Jungle Safari samples and Afghan Women remain free. Future Royal Coin page purchases and contributions to causes are still display quotes.

### Black Light rentals and lifetime purchases

Explore → Black Light lists ten independent pages for Adventurer, Seeker and Safari Guide. Psychedelic Octopus Reef appears first. Rent any page for one regular token for one month from redemption, with no automatic renewal, or buy it for life for one Royal Coin. Buying during a rental leaves the original token charge intact. Draw lists both kinds of access. Owned Pages includes lifetime purchases. Reopening a draft and downloading the original PDF require active access. Saved art and downloaded files are retained. Neon is optional and sold separately.

New Black Light pages open in **Normal** mode with Inverted off. Color the white lines while the black areas stay black. Turn on **Inverted** in the header or full-screen tools to color the black areas while the white lines stay white. Fill follows connected lines. Draw, Highlight and Neon paint smaller sections. Undo, wash and coverage apply to the visible version. A draft keeps both versions and reopens the last saved view. The gallery, posts and artwork exports show that view. The original PDF stays unchanged.

The two existing draft PNGs each store one layer. The dimensions identify the visible artwork so older drawings reopen on the same surface. Original-size drafts color black spaces (now Inverted). Wide drafts store the spaces on the left and the lines on the right. Tall drafts store the lines on top (now Normal) and the spaces below, even if blank. The studio reads both at the original page dimensions. No schema change is needed.

On a fresh database, apply `supabase/migrations/202612130001_black_light.sql` after the December 12 migrations, then `202612130002_black_light_ownership.sql`. Apply only the second migration if rentals are already installed. Lifetime receipts use the PostgreSQL timestamp `infinity`. A unique index limits purchases to one per artist and page. Test `supabase/tests/black_light.sql` only on a disposable database. Deploy the API, server files, Vercel configuration and app together. Only the small WebP previews go in the static site. Keep the repository and `server/black-light/` originals private. The function uses the project's existing Supabase URL and publishable key, passing the signed-in artist's authorization to the RPCs. Check an eligible test account, insufficient balance, duplicate requests and expired access before public launch.

## Artist progress and private portraits

On December 9, 2026, the Color Safari production database received `202612090002_collection_follows.sql` and `202612090007_artist_progress.sql` together. Do not rerun them there. For a fresh database apply all migrations in filename order. Run the rollback fixture `supabase/tests/artist_progress.sql` only in a disposable test database. Run `npm test` for scoring and coverage tests. With Playwright available, set `CHROMIUM` to a local Chromium browser executable and run `node tests/coverage-browser.cjs` for the drawing checks.

The progress migration credits existing saved, finished and posted pages. Editable drafts recalculate coverage when opened. A flattened image cannot distinguish painted white from untouched paper, so its historical coverage stays unknown. Coverage is measured by the client. Keep the resulting levels cosmetic and independent of purchases, entitlements and redeemable rewards. Server records deduplicate milestones and limit access to the signed-in account. The private portrait is available to its creator in Edit profile. The artist page displays it only inside the code-gated Personal Creations section.

The score table in `app/levels.js` also supplies the How To guide. The current schedule awards 10 points for a first save, 15 for marking finished, 10 for posting and 100 for full coverage, each once per source page. The first reaction per post earns 2 points, and the first follow per collection earns 5. Each 100 points advances one level. At Level 100, prestige increases and the level returns to 1. Verified art spending earns 10 points per regular token. A 15-token Neon purchase earns 150 points. Royal Coin spending and token expiration earn none.

### Detective Disco Giraffe

Created with the built-in ImageGen tool using the app’s Disco Giraffe artwork as reference. The signup portrait is `app/assets/disco-detective.png`.

> Dress Color Safari’s Disco Giraffe as a retro British investigator. Keep the reference mascot’s lanky spotted neck, smirk, original giraffe head and chunky pixel art. Add a tweed deerstalker and shades, with one hoof holding a brass magnifying glass up to one eye. Waist-up, square portrait on a purple disco floor with pink and blue spotlights. No text, card frame or realism.

## Wild card rewards

The December 9, 2026 production update applied `202612090008_wild_cards.sql` and provisioned four campaigns privately. Do not rerun it on production. On a new database the migration creates an empty campaign table. Keep private campaign codes, their digests and the private production seed out of commits and client bundles. The public Safari welcome code appears in the new-artist tour. The fixture in `supabase/tests/wild_cards.sql` uses invented codes and should only run against a disposable local database with all migrations installed.

Profile settings and the 🃏 shortcut in Exchange use the same form. The browser submits only the access code. The authenticated database function normalizes capitalization and spaces and looks up a SHA-256 digest in a private table. Ten incorrect entries within five minutes pause further attempts until the window ends. Campaign and account row locks serialize simultaneous claims. Each success records a receipt, credits the token ledger and Royal Coin balance, and increments the campaign counter in one transaction. A deleted account does not restore a use. To pause a campaign, disable its existing row and preserve its receipt history.

Code grants follow the ordinary monthly expiration rules. Royal Coins carry over. A grant never consumes a wheel spin or earns artist points. These are promotional rewards. They do not demonstrate book ownership. Review outstanding promotional balances before enabling USD checkout.
