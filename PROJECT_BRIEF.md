# Color Safari app — project brief

Prepared December 2, 2026 from the website/design planning chat.

## Status and first instruction

This is a planning handoff, not a record of completed app infrastructure. The new app project is at `/Users/charliesafari/Documents/ChatGPT/Color Safari APP construction`. Its chat is titled **Start a new app build**. The user has already supplied that chat with a basic roadmap introduction.

**Confirmed December 3, 2026: staged delivery, browser-first, native mobile considered later.** Before selecting the full app architecture, prototype tablet stylus drawing and phone/computer tap-to-fill using a few sample pages. Evaluate responsiveness, pressure support, palm rejection, erasing, and basic material textures. Explain observed limitations and distinguish hardware tests still pending before committing to the architecture.

First milestone: **one book that a user can own, color, save, reopen, and print.**

## Product purpose

Color Safari joins physical coloring books with a digital coloring library and art studio. Buying a physical book through Amazon is intended to unlock its corresponding digital edition. Users should also be able to purchase digital books/designs directly, without buying a physical copy.

The app is a separate project from the existing Color Safari marketing website. The website remains the public storefront and will eventually direct visitors to books and the app.

## User-confirmed requirements

### Accounts, age ranges, and library

- Use Supabase for signup/login and the app's data.
- Serve all ages, with **adult-managed child profiles**. The user explicitly chose this account model.
- Users select an age range. Exact age bands and difficulty controls remain to be designed.
- Users have a library of the books they can access.
- Users can open a coloring book and flip through its pages.
- The business owner needs an administrator account/dashboard to upload drawings, organize pages and books, and update/publish the catalog.

### Device experiences

| Device | Intended behavior |
| --- | --- |
| Tablet | Freehand drawing with a compatible smart pencil/stylus. Target media include pencil, pen, crayon, and watercolor. |
| Phone | Tap regions to fill with color and material effects; no freehand drawing studio. |
| Computer | Click-to-fill, like the phone experience. |

Users should be able to erase and recolor. Saving, reopening, and preserving a user's work are part of the first milestone. Pressure sensitivity, palm rejection, multiple saved versions, offline support, and cross-device conflict handling need technical evaluation and release-scope decisions; they are not completed features.

### Purchases and printing

- A physical Amazon purchase should grant access to the matching digital book. The exact proof-of-purchase/redemption process remains unresolved.
- Users can buy digital designs/books from their phone and print at home.
- Purchased pages should be printable from the app using device printing, with a printable-file path where needed. Do not promise compatibility with every printer.
- Final book artwork must support both professional book PDF production and the app. A print PDF alone does not define the enclosed regions needed for reliable tap-to-fill.

### Community

- Users eventually can publicly share their drawings and join a coloring-fan social club.
- Design the adult/child account boundary from the beginning. Recommended defaults are private artwork, adult approval for child sharing, minimal public profile information, and no direct messaging in the first community release.
- Exact social features, moderation operations, and launch timing are open. Public sharing requires appropriate moderation/reporting/blocking and a review of applicable child-privacy and platform requirements before release.

### Later commercial features — deliberately deferred

- A supplies store selling crayons, pencils, markers, and related art materials.
- Points earned from eligible purchases and completed drawings, redeemable toward supplies or rewards.
- A substantial plushie reward after a qualifying completion threshold; the customer pays disclosed shipping and handling.
- Potential future sponsorship/product-placement partnerships with brands such as Crayola.

The user explicitly wants these to remain **coming soon until there is recognized profit and brand recognition**. Do not implement them as part of the initial app or promise partnerships, reward stock, values, or fulfillment.

**Safari Stars** and a sticker-filled **Safari Passport** were assistant-proposed names/design ideas, not confirmed final branding. The reward threshold, whether it counts books or drawings, paper-photo eligibility/review, point values, and redemption economics are all undecided. An earlier idea mentioned 40 completed books; the later user requirement left the count open.

## Catalog and creative direction

The current website has nine categories, in this order:

1. **Stories** — different plots with recurring characters; characters and titles are TBD. Character selection should eventually reveal that character's books.
2. **Animals** — wildlife exploration. The website has a continent atlas and an animal dropdown, including Colorado mountain animals, California coastal wildlife, and Louisiana swamp wildlife.
3. **Puzzles** — retain this existing category.
4. **Places** — landmarks and landscapes; the website uses an atlas.
5. **Holidays** — celebrations throughout the year; the website has a calendar opening to the visitor's local month.
6. **Spiritual** — Taoism, Christianity, Islam, Buddhism, Jainism, Shinto, Judaism, Zoroastrianism, Hinduism, Sacred Geometry, and Yantras.
7. **Heritage** — a region's people, places, traditions, and natural history. A book can sample different heritages or explore one region. Inspirations include Day of the Dead, Diwali, the Taj Mahal, and Colorado dinosaur fossils. Specific depictions need research rather than cultural stereotypes.
8. **Adventures** — advanced, densely illustrated jungle scenes whose central activity is finding Charlie Safari.
9. **Party** — electronic-music-inspired designs, Black Light, and Groovy psychedelic art. **Afterglow** is a working replacement name for the EDM collection. UV-reactive printing/felt finishes are exploratory, not confirmed production capabilities.

These provide the app's starting taxonomy. Reusing every website navigation interaction in the app is not an automatic requirement. The eventual catalog goal is one finished book per category, after proving the first book's workflow.

## Visual identity and existing assets

The user wants an immersive, creative coloring-book world, inspired by the theatrical richness of Rainforest Cafe. They strongly dislike generic business dashboards/pricing-card aesthetics and a dominant black-and-red palette.

- Preserve the chosen rainbow Color Safari bubble-letter logo, with the pencil-shaped letter l.
- Use a light papyrus/paper setting and a broad spectrum of colors.
- Lettering can use animal-print letters with bold dark outlines, imperfect crayon, white letters on gold-star stickers, flower centers, leaves, quilted/woven fabric, and rainbow Party lettering.
- Reserve plush lettering for the future plush/rewards offering.
- Keep functional instructions legible and concise. Avoid turning every paragraph into elaborate display art.
- Charlie Safari is the recurring explorer: a large safari hat, long curls, vest with Colorado patch, bracelets, and a friendly cub. He hides in the books.

Reference project: `/Users/charliesafari/coloring-book`.

Useful reference files there:

- `assets/color-safari-logo.png` — selected logo.
- `assets/charlie-concept.png` — supplied character concept.
- `assets/intro-pencil-word-art.png` — accepted colored-pencil introduction.
- `assets/papyrus-texture.png` — paper texture.
- `assets/word-art.js` and `assets/word-art.css` — the website's reusable illustrated SVG lettering.
- `assets/jungle-world-lineart.png` and `assets/jungle-world-colored-v2.png` — website concept artwork.

Existing artwork is concept/reference material; do not describe it as a completed, released coloring book. Check the website working tree before copying assets: some recent design changes are uncommitted. Preserve that work.

Older first-book planning recorded 8.5 × 11 inches, 15 simple designs, and identical black borders. Treat this as a previous preference to reconfirm for the first actual title, not a universal specification for every category.

## Infrastructure and business decisions

- A separate app repository and project are intended; names and remote setup are not yet finalized.
- A dedicated Color Safari Supabase project is proposed. Do not reuse an unrelated product's database.
- Vercel would host the browser app/admin and relevant web services. Native mobile distribution requires additional mobile build/publishing infrastructure.
- The user favors transferring Vercel projects into a business team. No transfer is authorized as already completed by this document.
- Business organization ownership/billing is preferred over unnecessary duplicate personal accounts. Exact GitHub, Vercel, and Supabase ownership remains to be configured.
- California business formation, entity choice, EIN, banking, payment-provider onboarding, and KDP account setup are pending business work, not completed facts.
- Paid service plans should follow business/production needs and applicable terms; do not purchase upgrades automatically.

## Questions to resolve

1. Browser-first is confirmed; native mobile may follow. Which tablet/stylus platforms are essential initially, and does the prototype meet their drawing needs?
2. Which category and book will be the first complete pilot? Its characters, title, and finished artwork are not decided.
3. How will a physical Amazon purchase be verified, and what does the publishing/fulfillment method actually support?
4. What digital-purchase/payment flow is permitted for the chosen distribution platforms and markets?
5. How are family book access, age recommendations, and eventual public sharing defined?
6. What offline behavior and cross-device saving belong in the first release?

## Research pointers, not guarantees

Recheck current documentation when implementing; previous research is not approval for a particular business model.

- Apple app review and digital-content rules: https://developer.apple.com/app-store/review/guidelines/
- Google Play payments: https://support.google.com/googleplay/android-developer/answer/9858738
- Supabase Auth: https://supabase.com/docs/guides/auth
- Supabase storage access: https://supabase.com/docs/guides/storage/security/access-control
- Vercel project transfers: https://vercel.com/docs/projects/transferring-projects
- Supabase transfers: https://supabase.com/docs/guides/platform/project-transfer
- KDP account setup: https://kdp.amazon.com/en_US/help/topic/G200620010
- KDP proofs: https://kdp.amazon.com/en_US/help/topic/GVEG4YA9G2T7N6DR

A shared code inside every printed book could be copied online. Do not assume KDP provides a unique secret per physical copy or automatic proof of each customer's purchase. Resolve both fulfillment and app-store policy before printing an unlock promise.
