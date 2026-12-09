# Color Safari app — phased roadmap

Prepared December 2, 2026. This is a proposed sequence, not a completed checklist or a commitment to dates, prices, or a particular framework.

## Immediate next decision

Confirmed December 3, 2026: **browser-first, with native mobile considered later**. Build a small local drawing/fill prototype before selecting the full app architecture. Evaluate responsiveness, pressure, palm rejection, erasing, and basic textures. Report limitations and pending real-device checks before architecture commitment. The first milestone remains one authorized book that can be colored, saved, reopened, and printed.

## Current small step - first-visit experience

- Review the logo entrance, easel age dial, username and password form, and seven-second giraffe transition into signed-in Home. Usernames and saved artwork belong to the server account. Existing Supabase email sign-in is available under **Use email instead**. Username artists can generate a one-time recovery code in Profile settings. Existing email accounts can request a reset link. Password changes and confirmed account deletion require the current password. Help is available, with Contact marked Coming soon.

## Explore book preview

- Explore and Draw open the full-screen Jungle Safari studio for the first two pages. The illustrated palette and tools support Fill, Draw, Highlight, Eraser, and a confirmed reset. Page 3 displays a blurred lock screen and a return to page 2. Purchase actions show **Coming soon**. Guests can enter from the free-preview link.
- Explore features **Afghan Women** as a single coloring page under **Awareness and Support**. The nine original storefront paths and Greeting Cards each offer a coloring prompt and an existing page to try. Signed-in artists can follow a collection for a release notice on Home. Draw lists all available free pages.
- Profile now has an editable animal avatar and display name, Continue coloring, a gallery with In progress, Completed, and Favorites filters, creative statistics, and a settings drawer. Signed-in drafts autosave after a two-second pause. Artists mark their own pages finished. Statistics separate unique pages from books. The signed-in account's posts and drafts follow their account across devices. Cross-account posting and moderation are separate shared-data work.

Before deploying the December 9 changes, apply the account recovery and collection follow migrations in filename order. Check email reset delivery and redirects separately.

## Agreement review — December 9, 2026

Version 0.5 is available for local review only. Use `npm run review:agreements` to read the adult, family and purchase drafts and open the supporting documents. Public signup remains unchanged. The draft reader collects no assent. Final text, the missing notices, the consent flow and any release require separate decisions.

## Signup and opening experience

- Review signup for Kinder (0–6), Explorer (7–12), Adventurer (13–17), and Seeker (18+). Each tier continues to Home with “Your safari adventure awaits” after creating a server account. Keep the user agreement marked Coming soon.
- Build the consent prompt where later features request under-18 personal information. Review registration limits and username recovery before public launch. Configure custom SMTP before public email signup.
- On fresh sign-in, play the pencil/logo intro and open Home. A restored session goes directly to Home.
- New accounts start with an empty Home feed and six bottom destinations. Create sits between Home and Explore. The preview plays the disco giraffe and shows a fixed retro diner page. Titles save privately under Read → User Creations with the diner_pages migration. Guest, Kinder and Explorer previews stay in memory for the visit. Tags, uploads, generation and coloring versions remain deferred. Public signup has separate work for the user agreement and the child-account model.

Requested later home/navigation: other people's posts; Profile avatar with Gallery/Stats/Follow dropdown emphasis of 70/15/15, stars instead of likes, favorite/follow star and consent-based email requests; Explore compass with new releases and full catalog; emphasized Draw easel for single pages; Read for owned full books, printing/drawing pages, reading the colored version, and later personalized paperback ordering. These requests are recorded, not built by this step. The first one-book milestone and the other deferred commerce features remain unchanged.

## Phase 1 — product outline and independent project

- Confirm the first release and target device/stylus platforms.
- Review the four account tiers and age entry. Sketch library, book viewer, studio, print flow, and owner publishing dashboard in separate small steps.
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
- Print an authorized page via the device print dialog. Prepare downloadable PDFs of each full book for the future Unlimited membership.
- Define artwork versioning so continued coloring does not unexpectedly destroy saved work.
- In a separate individual-page/Print step, show Styles only on owned pages with a published five-style set. Offer Original plus the five author-provided versions; print the selected version. Keep artwork saves separate per style and source-artwork version. Opening the full book still defaults to its paperback-original images.

Outcome: **one book someone can own, color, save, reopen, and print.** A real paid customer journey additionally requires Phase 5's verified purchase handling.

## Phase 5 — business and commerce, alongside development

First, prepare the customer-facing purchase controls alongside the catalog and membership screens. In the first pass, activating **Buy digital book**, **Buy paperback**, **Upgrade to Color Safari Pro**, or **Subscribe to Color Safari Unlimited** shows **Coming soon**. Keep free sample pages available. Connect live checkout and paid access in a later step, once the payment and business setup has been chosen.

For each under-18 card purchase, ask a parent or guardian for their email and permission before opening the checkout provider’s payment form. Apply the same point-of-entry prompt before requesting a real name or delivery address. Use a payment method entered for that purchase by default and revisit the experience if a wallet such as Apple Pay is added.

- Decide the legal business structure and applicable California registration steps.
- Arrange EIN where applicable, business banking, bookkeeping, and required tax/permit review.
- Establish company ownership/billing for GitHub, Vercel, Supabase, payment providers, and publishing accounts as appropriate.
- Plan the favored Vercel transfer; inspect current project ownership, domains, integrations, and billing before taking action.
- Use hosting plans suitable for commercial operations and appropriate production capacity. Upgrade only through a deliberate setup step, not automatically.
- Plan Color Safari Unlimited as a separate $9.99 monthly membership for the full published catalog. During the paid period, allow full book PDF downloads and printing without a catalog limit. Verify that catalog access ends when the paid period expires and that downloading a PDF never adds the book to the owned library. Individually purchased books remain available.
- Choose digital payment collection for the chosen web/native distribution and markets.
- Record access only after trusted server-side purchase validation; plan purchase restoration, refunds, and duplicate-event handling.
- Resolve secure Amazon physical-purchase verification and relevant platform rules before finalizing printed redemption instructions.

Outcome: a supported commercial access flow with correct business/account details. No particular entity type, checkout provider, fee, or redemption mechanism is chosen by this roadmap.

## Phase 6 — expand and produce the catalog

- After proving the first workflow, produce toward one complete book for each of the nine categories.
- Confirm every title's page count, trim, borders, cover, difficulty, print layout, and digital assets.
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

- Art-supply store and fulfillment.
- Purchase/completion points, redemption, and economic rules.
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
