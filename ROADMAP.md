# Color Safari app — phased roadmap

Prepared December 2, 2026. This is a proposed sequence, not a completed checklist or a commitment to dates, prices, or a particular framework.

## Immediate next decision

Confirmed December 3, 2026: **browser-first, with native mobile considered later**. Build a small local drawing/fill prototype before selecting the full app architecture. Evaluate responsiveness, pressure, palm rejection, erasing, and basic textures. Report limitations and pending real-device checks before architecture commitment. The first milestone remains one authorized book that can be colored, saved, reopened, and printed.

## Phase 1 — product outline and independent project

- Confirm the first release and target device/stylus platforms.
- Sketch adult signup, profile selection, age range, library, book viewer, studio, print flow, and owner publishing dashboard.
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

Outcome: a coloring experience worth building the rest of the product around. Avoid postponing all art-engine risk until the end of development.

December 3 prototype status: a dependency-free local browser experiment exists in `prototype/` (run `npm run dev`). It includes three synthetic samples, drawing/fill modes, basic material effects, erasing, undo/redo, device-local saving, PNG export, and a print window. Desktop UI checks covered fill, history, mouse strokes, page switching, restore status, and a visually inspected crayon fill. Actual tablet pressure, palm behavior, sustained responsiveness, and physical printing remain unverified. See `README.md` for the evaluation record and device trial. No full app framework, backend, account infrastructure, or deployment has been selected or created.

## Phase 3 — Supabase, accounts, library, and admin

- Connect dedicated Color Safari Supabase infrastructure.
- Build adult accounts and adult-managed child profiles, with profile-specific artwork/progress.
- Model books, ordered pages, access entitlements, artwork saves, and publishing status.
- Protect private files and records with appropriate access rules.
- Build the owner/admin workflow: upload, organize, preview, draft, publish, and update.
- Decide which offline and cross-device saving behaviors belong in the pilot.

Outcome: a user can sign in, access the correct content, and retain their own work; the owner can manage the catalog.

## Phase 4 — one book from ownership to printing

- Choose and prepare one actual pilot book.
- Add its cover, metadata, ordered pages, app art, and print-ready PDF through the admin dashboard.
- Give a pilot user access through an explicitly labeled development/beta grant until real purchase verification is ready.
- Open and flip through the book, color a page, save it, leave, return, and resume.
- Print a purchased/authorized page through the supported device printing flow or printable-file fallback.
- Define artwork versioning so continued coloring does not unexpectedly destroy saved work.

Outcome: **one book someone can own, color, save, reopen, and print.** A real paid customer journey additionally requires Phase 5's verified purchase handling.

## Phase 5 — business and commerce, alongside development

- Decide the legal business structure and applicable California registration steps.
- Arrange EIN where applicable, business banking, bookkeeping, and required tax/permit review.
- Establish company ownership/billing for GitHub, Vercel, Supabase, payment providers, and publishing accounts as appropriate.
- Plan the favored Vercel transfer; inspect current project ownership, domains, integrations, and billing before taking action.
- Use hosting plans suitable for commercial operations and appropriate production capacity. Upgrade only through a deliberate setup step, not automatically.
- Choose digital payment collection for the chosen web/native distribution and markets.
- Record access only after trusted server-side purchase validation; plan purchase restoration, refunds, and duplicate-event handling.
- Resolve secure Amazon physical-purchase verification and relevant platform rules before finalizing printed redemption instructions.

Outcome: a supported commercial access flow with correct business/account details. No particular entity type, checkout provider, fee, or redemption mechanism is chosen by this roadmap.

## Phase 6 — expand and produce the catalog

- After proving the first workflow, produce toward one complete book for each of the nine categories.
- Confirm every title's page count, trim, borders, cover, difficulty, print layout, and digital assets.
- Preserve editable/master artwork; generate final print PDFs and app-specific assets from those masters.
- Check home-print output and professional print requirements.
- Set up KDP publisher, banking, and tax details as appropriate; upload interiors/covers, inspect previews, order printed proofs, revise, and publish.
- Ensure the physical book's access promise matches the actual working digital entitlement flow.

Outcome: finished products and accurate listings, rather than placeholder catalog entries presented as released books.

## Phase 7 — website connection, launch, and community

- Connect the existing website to real book listings, Amazon destinations, app access, and support information.
- Establish appropriate privacy/terms/support material for the actual live features.
- Run a focused pilot with the intended devices and account types before taking a broad public launch.
- Link Pinterest and other social marketing pages to actual book/app destinations.
- Add a public coloring gallery/club when adult approval, moderation, reporting, and blocking are operational.
- Decide community features and child access deliberately. Do not introduce direct messaging by default.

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
