# Color Safari app — phased roadmap

Prepared December 2, 2026. This is a proposed sequence, not a completed checklist or a commitment to dates, prices, or a particular framework.

## Immediate next decision

Confirmed December 3, 2026: **browser-first, with native mobile considered later**. Build a small local drawing/fill prototype before selecting the full app architecture. Evaluate responsiveness, pressure, palm rejection, erasing, and basic textures. Report limitations and pending real-device checks before architecture commitment. The first milestone remains one authorized book that can be colored, saved, reopened, and printed.

## Current small step - first-visit experience

- Review the logo entrance, five lion age-group buttons, username and password form, and five-second giraffe transition into signed-in Home. Usernames and saved artwork belong to the server account. Existing Supabase email sign-in is available under **Use email instead**. Username artists can generate a one-time recovery code in Profile settings. Existing email accounts can request a reset link. Password changes and confirmed account deletion require the current password. Help is available, with Contact marked Coming soon.

## Artist progress and help — December 9, 2026

The app now includes the Disco Giraffe age check, a private avatar maker, a private posting check for official pages, Home reactions and image sharing, and a How To button beside Profile settings with ten topics. Validate the changes on physical devices after publishing. The first version starts at Level 1 and awards prestige when the artist reaches Level 100, restarting at Level 1. Review the provisional scoring in `app/levels.js` before adding more ways to earn points. Avatar Shop remains a preview. Artists at all account tiers can post custom artwork at any stage. The final posting review checks official pages for at least 90% coloring. Verify that a second signed-in artist sees the published image, caption and tags, that drafts stay private, and that feed removal preserves the library copy. Current Projects supports confirmed draft deletion. Explore orders categories by age tier and marks empty categories Coming soon. Further moderation tools are planned.

## Home page links and Royal wheel

Home uses separate official-book and community-page actions. Jungle Safari’s two free sample pages link directly to their book. Protected page purchases become available when a paid catalog page, preview and original are published together. Community originals qualify for Color This after ten distinct reactions from other artists and their creator’s opt-in. Existing opted-in posts retain their qualification.
Safari Mist lets visitors tap or click a locked official page to see one small detail for two seconds. Each new tap replaces the previous spot. Free pages, current rentals, lifetime purchases and community artwork stay clear.
Official app exports carry the catalog seal. Photo Studio checks exact registered originals locally before upload. The live photo converter and two-Royal-Coin checkout are still previews.
The weekly wheel’s Royal Coin bonus uses four Monday-based weeks per cycle, with at most eight Royal Coins per cycle. The regular-token prize keeps its separate calendar-month rules.

## Weekly promotions

The Promotions button in Exchange opens a Coming soon window. Future weekly offers may include a Wild card with a remaining-use count or discounts on coloring books, tokens and Royal Coins. No promotions are published and prices stay unchanged.

## Wild card — December 9, 2026

Four fixed promotional campaigns are active in Supabase. The client adds redemption in Profile settings, a 🃏 shortcut from Exchange and guidance in How To. Review the large promotional grants before enabling USD checkout. Shared codes grant currency only.

A later proposal would give individual Amazon coloring books unique codes worth 150–500 points with most awards near 150. Confirm how each copy will receive a unique code, decide the currency and exact odds, and review the promotion before promising random rewards. The current release does not issue per-copy codes or run a draw.

## Drawing and discovery

Profile → Settings → Appearance applies a pastel or a photographic wallpaper throughout the app. The 11 pastels also color Construction Paper and Marble. The setting is saved in the current browser. Restore classic background returns to the default.

Profile → Settings → App version shows the running build and checks the published build. Updating opens matching JavaScript and CSS files after drawing saves finish. Test two deployments in the installed desktop and mobile apps to investigate the reported update lag.

Review Rainbow Ink in Draw before adding the Exchange purchase. The prototype is under Brushes and in full screen. It works with the current drawing brushes. Review the fades on paper and Black Light, then confirm before starting the purchase step.

Metallic Foil is an independent preview. Exchange lists it as Coming soon. The local Draw prototype lets artists fill regions with Gold, Copper or Silver Foil.

- Draw opens with the three most recent unfinished projects, then Blank Canvas and Upload your page. Color This holds shared outlines and My Pages keeps each titled original. Available to Draw Now groups catalog pages by category. Named diner samples have their own Create previews shelf. Original drawings save independently and use the artist’s lines for Fill. Everyone starts with the first two coloring pages of every book. Page 3 of Jungle Safari shows a blurred lock screen. Unlock shows **Coming soon**.
- Explore features **Afghan Women** under **Awareness and Support**. Upcoming categories have illustrated cards, including Mental Health, Fantasy, Under the Sea and Color Your Memories. Donations are deferred.
- Black Light (13+) has ten standalone designs in Easy, Intermediate and Most Difficult. The app and migrations support one token per design for one month from unlock or one Royal Coin per design for lifetime ownership. Verify private image delivery, PDF downloads and both types of wallet receipt in deployment before release.
- Stories is in Explore with the Favorites, Trending and Owned shelves. Scheduled covers appear first under Favorites. Trending supports date, owner count, difficulty and genre. Connect publication schedules, artist favorites, access records and the reader before releasing episodes.
- Games takes the former Read slot. Guess Express has username-titled open lobbies and a lock that hides the lobby and generates a five-character invite code. Matches run three rounds with two turns each, preset words, guess bubbles, and the existing Neon purchase. Random!! joins an open lobby at any difficulty. After a match, players can play again together or find another opponent. Round limits are 2:00 for Easy and Ultimate, 1:30 for Medium and Advanced, and 1:00 for Hard. A correct guess ends the round. Wipe clears the shared board and can be undone. The lobby difficulty selector records Easy, Medium, Hard, Advanced or Ultimate. The five prompt pools contain 2,132 entries, including 2,000 new prompts. Ultimate covers abstract ideas and sayings. The Hard drawer can open a private definition for every Hard prompt. Round guesses can show free text after a server-side language and contact filter. Blocked slurs produce sender-only feedback without a warning history. Apply the corresponding migrations before deploying the web updates. Fill It In!, Connect the Dots, Mix & Match, Color From Memory, Color Heist, Pass the Palette and Pick Three appear as coming soon. Mix & Match can inform the Mixing Slab upgrade. Pick Three’s rules are still open.
- Guess Express shared matchmaking and vocabulary-only bubbles are implemented for eligible accounts across all five age groups. Kinder and Explorer online play requires verified parental permission for live drawing shared with another player. Keep the release gate closed for those accounts until the verification flow and family notice cover it. Filtered free-text guesses still work when both players are 13 or older.
- Guess Express Hard uses a shorter, more drawable prompt pool and a drawer-only Definition beside the prompt. Each correct guess earns 2 points, 1 after revealing the first two letters of each word, or 0.5 after revealing the whole first word. Brushes and Rainbow Ink share a compact icon row in the game.
- Guess Express starts each drawing turn with Rainbow Ink. A drawer who owns Neon can turn on Black Light for both players. The switch preserves previous strokes and stays independent of Undo and Wipe. The switch appears with migration 202612190013.
- Games uses an open seat in the Game Room to show where a friend joins. The Puzzles entrance shows a single board. Beach Sand Tic-Tac-Toe will play against the computer.
- Games → Puzzles previews Word Search, Crossword, Jigsaw, Hangman, STONE STACKER and Tic-Tac-Toe. STONE STACKER highlights the Roman Stone and Chisel tools. Tic-Tac-Toe uses Beach Sand.
- Dino Dig is a Coming soon puzzle. Brush sediment off a fossil and identify a familiar dinosaur. Use the planned dinosaur bone coloring book to teach the same visual clues.
- Games → Learning previews Language, Math and Autism Awareness. Pair book activities with their digital counterparts. Start with Picture Words, sequencing, Color and Count, patterns, and scenes about communication and asking for support. The printed and digital examples can share coloring, counting and connect-the-dots steps.
- Explore separates Book Editions from Single Pages. Preserve the cover, artwork and order of each published printed edition in its app counterpart. Games → Puzzles will rotate through its puzzle library and can add new variants without changing published editions.
- Profile and Home post names now open the artist page with expandable statistics, accolades, a trading card carousel, book and page counts and a locked Personal Creations section. Account-specific codes are active in Supabase. The setting can be paused without deleting codes. Code resets, cross-account views and real book purchases remain future work.
- Profile now has an editable animal avatar and display name, Continue coloring, a gallery with In progress, Completed, and Favorites filters, creative statistics, and a settings drawer. Signed-in drafts autosave after a two-second pause. Artists mark their own pages finished. Statistics separate unique pages from books. The signed-in account's posts and drafts follow their account across devices. Cross-account posting and moderation are separate shared-data work.

Collection follows and artist progress are active in the Color Safari production database. Check the account recovery migration, email reset delivery and redirects separately before relying on recovery.

## Privacy and agreement launch checklist — December 13, 2026

The [Privacy Policy](https://www.colorsafari.app/privacy) and [User Agreement](https://www.colorsafari.app/user-agreement) are public on colorsafari.app and colorsafari.shop. Color Safari LLC receives requests at colorsafari@protonmail.com. The private December 9 review packet is still available locally via `npm run review:agreements`.

- [ ] Address under-13 access now. The public app recommends guest coloring but still allows child accounts, uploads and posting. Restrict non-exempt collection until direct parent notice and verifiable consent work, including any separate permission required for sharing.
- [ ] Replace “Undisclosed, contact for details” with the approved business mailing address and phone number in both documents on both sites. Recheck the public family notice and every data-entry link.
- [ ] Test parent verification, access, correction, withdrawal and deletion. Establish and check retention limits, including inactive accounts, uploads, support messages, logs and backups.
- [ ] Record the agreement version and time of acceptance separately from parental permission. Review actual data practices and notices before expanding access or enabling checkout.

## Signup and opening experience

- Review signup for Kinder (0–6), Explorer (7–12), Adventurer (13–17), Seeker (18–34), and Safari Guide (35+). Each tier continues to Home with “Your safari adventure awaits” after creating a server account. Keep the private review packet separate from the published notices.
- Build the consent prompt where later features request under-18 personal information. Review registration limits and username recovery before public launch. Configure custom SMTP before public email signup.
- Show The disco giraffe from first paint through session verification. A restored session opens Home directly or follows a saved page link. Preserve the pencil/logo intro after fresh email sign-in and the five-second welcome after signup.
- New accounts start on the shared Home feed with five bottom destinations. Create and Photo Studio appear together in Explore. The preview plays the disco giraffe and shows a fixed retro diner page. Titles save privately under Draw → Create previews with the diner_pages migration. Guest, Kinder and Explorer previews stay in memory for the visit. Tags, uploads, generation and coloring versions remain deferred. See the privacy and agreement checklist above for the remaining child-account and consent work.

Later work includes favorite artists, consent-based email requests, full books and personalized paperback orders. The first one-book milestone remains unchanged.

## Phase 1 — product outline and independent project

- Confirm the first release and target device/stylus platforms.
- Review the five account tiers and age entry. Sketch library, book viewer, studio, print flow, and owner publishing dashboard in separate small steps.
- Choose the architecture and then scaffold the app.
- Establish a separate GitHub repository and an appropriate web deployment project. Preserve the existing website.
- Plan development and production configuration, account ownership, and secret handling.

Outcome: agreed architecture, a navigable frame, and a small first-release scope.

## Phase 2 — prove the coloring experience

- Use a few representative pages, including both simple enclosed shapes and more detailed line art.
- Prototype freehand tablet/stylus input and phone/computer fill input.
- Evaluate pencil/pen/crayon/watercolor rendering. Start with a small usable tool set, then improve realism.
- Establish zoom/pan, erase, undo/redo, and coloring beneath stable line art.
- Determine how original artwork supplies printable files, display assets, and fill regions.
- Plan optional author-supplied style variants with their own printable/display assets and fill regions; full-book opening continues to use paperback originals.

Outcome: a coloring experience worth building the rest of the product around. Avoid postponing all art-engine risk until the end of development.

December 3 prototype status: a dependency-free local browser experiment exists in `prototype/`, served at `/lab/` by `npm run dev` after the onboarding step. It includes three synthetic samples, drawing/fill modes, basic material effects, erasing, undo/redo, device-local saving, PNG export, and a print window. Desktop UI checks covered fill, history, mouse strokes, page switching, restore status, and a visually inspected crayon fill. Actual tablet pressure, palm behavior, sustained responsiveness, and physical printing remain unverified. See `README.md` for the evaluation record and device trial. No full app framework, backend, account infrastructure, or deployment has been selected or created.

## Phase 3 — Supabase, accounts, library, and admin

- Connect dedicated Color Safari Supabase infrastructure.
- Implement parent consent for Kinder and Explorer signup before collecting online contact information from children under 13. Build profile-specific artwork and progress.
- Model books, ordered pages, access entitlements, artwork saves, and publishing status.
- Protect private files and records with appropriate access rules.
- Build the owner/admin workflow: upload, organize, preview, draft, publish, and update.
- In a separate author-dashboard step, add optional per-page Styles upload sets: Bubbly (ultra beginners), Mosaic (beginners), Abstract (intermediate), Advanced (experts), and Groovy (psychedelic/fantasy). For a Styles-enabled page, validate the original plus all five uploaded PDFs before publishing availability. Keep variant assets linked to the page and protect them with its ownership rules.
- Decide which offline and cross-device saving behaviors belong in the pilot.

Outcome: a user can sign in, access the correct content, and retain their own work; the owner can manage the catalog.

## Phase 4 — one book from ownership to printing

- Choose and prepare one actual pilot book.
- Add its cover, metadata, ordered pages, app art, and print-ready PDF through the admin dashboard.
- Give a pilot user access through an explicitly labeled development/beta grant until real purchase verification is ready.
- Open and flip through the book, color a page, save it, leave, return, and resume.
- Print an authorized page via the device print dialog. Prepare downloadable PDFs for authorized books.
- Define artwork versioning so continued coloring does not unexpectedly destroy saved work.
- In a separate individual-page/Print step, show Styles only on owned pages with a published five-style set. Offer Original plus the five author-provided versions; print the selected version. Keep artwork saves separate per style and source-artwork version. Opening the full book still defaults to its paperback-original images.

Outcome: **one book someone can own, color, save, reopen, and print.** A real paid customer journey additionally requires Phase 5's verified purchase handling.

## Phase 5 — business and commerce, alongside development

Profile → Exchange keeps regular tokens and Royal Coins separate. The wheel resets Monday at 00:00 UTC. Purchased currency carries over. Unspent promotional tokens, including the 10-token welcome credit, expire at each UTC month boundary. Royal Coins carry over. The original free drawings remain free.

- Supabase production has the two wallet purchases from `202612090009_neon.sql`. Verify permanent Neon ownership (15 tokens or 1 Royal Coin) and one month of CS+ (10 Royal Coins) across devices. Check that repeat requests cannot double-charge.
- CS+ grants 150 regular tokens and 1 Royal Coin immediately. Verify the gold star and improved wheel odds expire after one month without automatic renewal. Explorer Basic previews 20 tokens monthly. See PROJECT_BRIEF.md for daily creation allowances.
- Keep USD checkout, recurring billing, generation, extended palettes and greeting card PDFs in preview.
- Exchange supplies and Explore → Puzzles have Coming soon entry points. Decide the first small build and coin prices separately before adding tools, playable pages or purchases. For Lava Rock, source regional rock colors before creating swatches. For the puzzle books, plan the letter-by-letter “All’s well that ends well” reveal, illustrated definition searches and a mixer-first lesson. Review paint mixing before implementing that lesson.

For each under-18 card purchase, ask a parent or guardian for their email and permission before opening the checkout provider’s payment form. Apply the same point-of-entry prompt before requesting a real name or delivery address. Use a payment method entered for that purchase by default and revisit the experience if a wallet such as Apple Pay is added.

- Decide the legal business structure and applicable California registration steps.
- Arrange EIN where applicable, business banking, bookkeeping, and required tax/permit review.
- Establish company ownership/billing for GitHub, Vercel, Supabase, payment providers, and publishing accounts as appropriate.
- Plan the favored Vercel transfer; inspect current project ownership, domains, integrations, and billing before taking action.
- Use hosting plans suitable for commercial operations and appropriate production capacity. Upgrade only through a deliberate setup step, not automatically.
- Review the 150-token CS+ allocation alongside the 100-token pack before accepting money. Define renewal timing, cancellations and refunds. Implement one-month rentals from redemption and lifetime Royal purchases separately from wallet expiration. Confirm cause names, per-token amounts and settlement records before offering contributions. Verify provider events and grant each paid pack or renewal exactly once on the server.
- Authorize each redemption and protect paid files on the server. Count successful custom generations, track daily allowances by medium and monthly card PDFs by billing period, and apply the matching charge and entitlement atomically. Keep purchases separate from downloads.
- Choose digital payment collection for the chosen web/native distribution and markets.
- Record access only after trusted server-side purchase validation; plan purchase restoration, refunds, and duplicate-event handling.
- Resolve secure Amazon physical-purchase verification and relevant platform rules before finalizing printed redemption instructions.

Outcome: a supported commercial access flow with correct business/account details. No particular entity type, checkout provider, fee, or redemption mechanism is chosen by this roadmap.

## Phase 6 — expand and produce the catalog

- After proving the first workflow, produce toward one complete book for each of the nine categories.
- Confirm every title's page count, trim, borders, cover, difficulty, print layout, and digital assets. Count and price only coloring pages (1, 2, 3…). Number all other sheets separately (I, II, III…).
- Prepare optional five-style PDF sets only for designated pages; do not make variant availability a promise for every book or copy.
- Preserve editable/master artwork; generate final print PDFs and app-specific assets from those masters.
- Check home-print output and professional print requirements.
- Set up KDP publisher, banking, and tax details as appropriate; upload interiors/covers, inspect previews, order printed proofs, revise, and publish.
- Ensure the physical book's access promise matches the actual working digital entitlement flow.
- Separately investigate the requested personalized colored-paperback ordering workflow; do not assume KDP supports automatic one-off fulfillment of each user's colored version.

Outcome: finished products and accurate listings, rather than placeholder catalog entries presented as released books.

## Phase 7 — website connection, launch, and community

- Connect the existing website to real book listings, Amazon destinations, app access, and support information.
- Establish appropriate privacy/terms/support material for the actual live features.
- Run a focused pilot with the intended devices and account types before taking a broad public launch.
- Link Pinterest and other social marketing pages to actual book/app destinations.
- Add a public coloring gallery/club when adult approval, moderation, reporting, and blocking are operational.
- Connect the feed, stars, and favorite/follow actions in small steps with moderation and child-access decisions. Allow people to request another user’s email through Notifications. Share it privately with the requester only if the recipient accepts.

Outcome: a working public product and an appropriately managed community. UX work begins in Phase 1; public social infrastructure can follow the core product.

## Phase 8 — intentionally later

The user explicitly postpones the following until recognized profit, demand, and brand recognition:

- Physical art-supply store and fulfillment.
- Decide how points from verified art spending can be redeemed for future supplies.
- Plushie eligibility, stock, and disclosed shipping/handling.
- Sponsors, product placement, and potential partnerships such as Crayola.

Keep them coming soon. Do not invent partner agreements or promise the earlier brainstorm of 40 completed books as a fixed reward rule.

## First milestone acceptance

- The intended account/profile can access one authorized book.
- Its ordered pages can be browsed.
- Tablet drawing and phone/computer fill follow the agreed pilot scope.
- The user can color, erase/undo, save, and resume after reopening.
- A page can be printed/exported at the intended size on supported devices.
- Another account cannot read that user's private work or unpublished admin content.
- The owner can manage that book through the publishing dashboard.
- Real payment/redemption work is clearly distinguished from beta access.

Keep checks focused on these user journeys and data boundaries. The user does not want a long test detour for cosmetic work.

## Photo tracer prototype

Photo creation is Coming soon. Revisit safeguards, device performance, temporary storage, metadata and fill quality before considering another tracer release.

## Personal coloring pages

Explore → Photo Studio accepts PNG, JPEG and WebP coloring pages at every age and plan. Draw also offers a shortcut below Blank Canvas that opens the file picker directly and uses the same outline-based fill detection. Signed-in artists save private drafts across devices. Guests can print or download their work. Artists can copy instructions, choose ChatGPT, Claude or Grok, and confirm after a reminder about returning to Photo Studio. The artist attaches the photo there and brings the downloaded line art back to Color Safari.

Photo Studio previews a 40-page custom book. Home printing is free, individually or as a set of 40. The proposed bound book costs $20 with free shipping. Ordering and the combined 40-page print flow are previews.
