# Color Safari app — project brief

Prepared December 2, 2026 from the website/design planning chat.

## Status and first instruction

This is a planning handoff, not a record of completed app infrastructure. The app project is now at `/Volumes/LaCie/COLOR-SAFARI-APP` on LaCie (moved from `/Users/charliesafari/Documents/ChatGPT/Color Safari APP construction`). Its chat is titled **Start a new app build**. The user has already supplied that chat with a basic roadmap introduction.

**Confirmed December 3, 2026: staged delivery, browser-first, native mobile considered later.** Before selecting the full app architecture, prototype tablet stylus drawing and phone/computer tap-to-fill using a few sample pages. Evaluate responsiveness, pressure support, palm rejection, erasing, and basic material textures. Explain observed limitations and distinguish hardware tests still pending before committing to the architecture.

First milestone: **one book that a user can own, color, save, reopen, and print.**

## Current checkpoint - December 3, 2026

- The app project has moved to `/Volumes/LaCie/COLOR-SAFARI-APP` on LaCie.
- GitHub remote: `https://github.com/Charlie-Safari/Color-safari-app.git`. The local `main` branch has an initial commit and tracks `origin/main`.
- The user reports the initial push and Vercel connection are set up and has selected `colorsafari.app` as the app domain. No new live deployment or DNS check was requested for this step.
- The approved signup design is saved in `design/onboarding/`. The app now reads the dedicated Color Safari Supabase configuration for existing-user email/password login. The username signup endpoint and private artwork migrations support cross-device accounts.
- Everyone starts with the first two coloring pages of every book in Draw. Jungle hide-and-seek and Toucan by the stream are the first two owned images. Guests can open Explore from the entrance. Book purchases show Coming soon.
- Draw includes seven palettes, six illustrated tools including Eraser and Watercolor, and a giraffe confirmation for clearing the current page. Undo reverses the last stroke, fill, or eraser action on that page and becomes available again after another edit. Its art-studio preview displays the finished coloring in a gilded frame. Artists can add an optional title and tags before posting, or print, download, and email the artwork. New posts appear in the age-filtered Home feed, and editable drafts reopen from Profile → Gallery → In progress on a second device after sign-in.
- Selecting the name on Profile or a Home post opens the signed-in artist’s page. Statistics, Accolades, Trading Cards, Owned Books, Owned Pages and Personal Creations each expand separately. A card can be enlarged. Full books and individual starter pages have independent counts. Purchase previews show Coming soon.
- Profile settings lets each artist create a six-digit unlock code once. Personal Creations on the artist page then opens saved blank canvas drawings and named Create previews. Draw and Gallery keep their existing private access. Sharing profiles or unlocking other artists’ work is outside this step.
- Profile includes collectible Trading Cards. Marking one drawing finished earns Disco Giraffe #0001 permanently for that account.
- The three catalog illustrations use invisible fill boundaries aligned with the original artwork. Each page’s black-and-white boundary PNG closes gaps for tap-to-fill while the original line art is used for drawing, printing, and export.
- The drawing studio groups color, brushes, modes and supported guides beside the artwork on desktop and below it on portrait tablets. A labeled palette menu starts with the color grid and spectrum, with Basic paints, 33 colors, the 88-key piano, Oil pastels, Mixing slab and Hex color also available. Phones show one tool group at a time. Artists can hide the portrait drawer while keeping Save progress and Post within reach. The canvas toolbar groups Undo, zoom, fit, full screen and Clean page. In both studio views, artists can pinch to zoom and move two fingers together to pan. On a computer, the + and − controls zoom around the center, the mouse wheel zooms toward the pointer, and holding Space while dragging pans the page. Full-screen drawing keeps the current medium and mode, with a quick color spectrum and all seven palettes available under Palettes in the collapsible tool menu.
- Both sample pages offer independent full-color and color-by-number guides. Guides start off, and the artist can use any color or medium with them enabled. Drafts and posts contain the user’s coloring only.
- Local runtime: `npm run dev` serves sign-in at `/` and the separate drawing experiment at `/lab/`. `npm run build` prepares static output for the existing Vercel workflow.

## Product purpose

Color Safari joins physical coloring books with a digital coloring library and art studio. Buying a physical book through Amazon is intended to unlock its corresponding digital edition. Users should also be able to purchase digital books/designs directly, without buying a physical copy.

The app is a separate project from the existing Color Safari marketing website. The website remains the public storefront and will eventually direct visitors to books and the app.

## User-confirmed requirements

### Accounts, age entry, and library

- Use the dedicated Supabase project for sign-in and private account data.
- The entrance has **Get started**, **Log in**, and **Explore as a guest**. Get started opens five illustrated age-group buttons. Detective Disco Giraffe repeats the tier name and age range so the artist can confirm or change it. Kinder and Explorer families first see an optional three-digit exit-code setup. The account form asks for a username, password, password confirmation, and an agreement checkbox. Public signup links to the **Privacy Policy** and **User Agreement**. The December 9 v0.5 agreements and supporting materials are for local review only. The disco giraffe dances during launch and sign-in. A new artist gets a five-second welcome after signup. Returning artists see Gary only while their session is being checked.
- Username and password sign-in restores the artist’s saved work across browsers. Supabase remembers existing email sessions until sign-out or expiration. **Use email instead** opens the existing email and password form with browser autofill hints. Apple and Google remain design options.
- All five tiers use the same username account form. Existing accounts start with their exit code off. In younger profiles, a grown-up can turn it on in Settings, or clear it by entering the current code. The code covers in-app exits. Device-wide confinement uses the device’s own controls. The welcome reads “Your safari adventure awaits.” A shared under-13 account needs appropriate consent before collecting personal information.
- Signup omits the earlier Your Color Safari / Come on in heading. Its username color picker has nine color families in light, standard and dark rows. The signup field and live sample use clear lettering on a contrasting background. Production profiles should retain this color and use it for that user's name throughout the app; it does not set a theme. The archived signup design demonstrates the color preference.
- Kinder and Explorer share an under-13 Home audience. Adventurer and Seeker can view all published posts. Safari Guides see Guide posts. Verified feed admins can view and share across groups.
- Users have a library of books they can access, can open a book, and can flip its pages.
- The owner needs an administrator account/dashboard to upload drawings, organize pages and books, and update/publish the catalog.

| Age | Account tier |
| --- | --- |
| 0–6 | Kinder |
| 7–12 | Explorer |
| 13–17 | Adventurer |
| 18–34 | Seeker |
| 35+ | Safari Guide |

When a future form asks for personal information from someone under 18, show a parent or guardian email field and permission checkbox at that point. The current username signup flow has no contact field. Use verifiable parental consent before live collection where required.

At each future under-18 card checkout, use this prompt before opening the payment provider's form. Apply the same point-of-entry pattern to a real name or delivery address where needed. Default to a payment method entered for that purchase. Revisit the checkout experience if Apple Pay or another wallet is added.

The five age-group illustrations follow a male lion and a female lion growing up together at the same age. The selected pair appears beside the detective giraffe during confirmation. The pixel-art disco giraffe leads into Home after signup. Reduced motion uses a still frame.

### Device experiences

Rainbow Ink is ready for local Draw review. Its color changes with stroke distance. It keeps the active brush texture and respects the Black Light mask in both modes. The planned 15 regular token purchase and My Art Supplies are separate steps after review. Stone, wood and beach sand are preview surfaces and are excluded from Rainbow Ink.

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
- A longer-term request includes ordering a paperback colored with the user's own artwork. This is a future personalized print/fulfillment feature, not an existing ordering flow or an assumed KDP capability. Production, pricing, ownership, and fulfillment need separate investigation.

### Artist portraits, progress and help

The animal avatar remains the profile picture. Edit profile opens a separate private portrait maker with a level display and a preview-only Avatar Shop. The artist page reveals the portrait inside Personal Creations after the owner enters the unlock code. Sharing an artwork sends only the exported image. Home shows artwork artists have chosen to publish to other signed-in accounts, with eight reaction choices including Like.

Official pages privately measure colored pixels, including painted white, while excluding printed lines and untouched paper. Custom pages do not track coloring percentages. Artists can mark a page finished at any percentage. Signed-in artists can post official pages at 90% or above, and their uploaded pages or blank-canvas drawings at any stage. Private uploads and editable layers stay in the artist’s account. Artists can change a post’s caption and tags or remove it from Home without affecting the saved picture. Fully coloring an official page earns one full level once per source page across drafts and posts. The provisional level schedule and the ten-topic How To guide use the same point values. Points stay separate from tokens and Royal Coins.

### Exchange and token pricing

The December 9 Exchange supports spending an existing balance on Neon and one month of CS+. USD checkout and recurring billing remain disabled. The provider and launch date remain open.

- Show a private account balance above Exchange on Profile. Each existing artist and each new signup gets 10 tokens once. Guest previews do not earn tokens. One-time packs cost $1.99 for 15 regular tokens or $10 for 100. Purple Royal Coins cost $1 each or $10 for 10.
- Wild card at the bottom of Profile settings accepts access codes. Exchange has a single 🃏 shortcut and How To explains where to redeem a participating Amazon book’s code. All current campaigns allow one redemption per registered account regardless of capitalization. The server enforces any global limit and reports uses remaining after a claim. No level points are credited.
- One free spin per registered artist resets Monday at 00:00 UTC. Award 1–5 regular tokens automatically, even if the artist closes the celebration. The base odds favor 1–3 for Standard and Explorer Basic, 3–5 for CS+. The monthly wheel limit is 20 tokens. Each available prize has one wedge. The narrow 5-token wedge is a visual choice, and the plan-specific odds remain unchanged.
- Purchased tokens and paid-plan credits never expire. Free promotional tokens, including welcome credits, Wild card grants and wheel prizes, expire at the start of each calendar month in UTC. Royal Coins and owned artwork carry over. Show both balances separately.
- Black Light for ages 13+ starts with Psychedelic Octopus Reef and nine more standalone pages. Each page costs one regular token for one month from unlock or one Royal Coin for lifetime ownership on that account. Rentals never renew automatically. Both options include unlimited drawing, PDF downloads and printing while active. Artists can keep and print downloaded PDFs after a rental expires. Neon is optional and sold separately.
- Every Black Light design includes an Inverted switch at no additional cost. Normal mode starts with the switch off. Artists color the white lines and the black areas stay black. With Inverted on, artists color the black spaces and the white lines stay white. Fill colors a connected line. Drawing tools can color part of a line. Both versions share one draft, each with its own colors and coverage.
- The original free pages stay free permanently. Include the first two coloring pages of each book and the basic palette for everyone. Number coloring pages 1, 2, 3… and all other sheets I, II, III… separately. Only coloring pages count toward book totals and prices. Future books cost one token per coloring page or 75% of that total for the whole book. Preserve exact quarter tokens. A PDF download does not establish digital ownership.
- Custom generation is a future feature. Standard accounts have no included daily generation. Explorer Basic and CS+ have daily included creations, and additional generations cost four tokens each. Sample diner previews always cost zero and consume no generation slots. Greeting cards cost 10 tokens. Awareness and Support will usually be free or reduced, with a specified dollar amount per rental for participating causes. Show the recipient, amount and retained share arrangement before checkout. No cause or rate has been selected. Special palette pricing remains open. Trading cards are earned only. Future experience and spending milestones remain undecided.
- Explorer Basic previews $1.99 a month for 20 tokens per month, one text creation and one photo creation daily. This membership is separate from the Explorer age tier.
- CS+ ($9.99/month preview) can be redeemed for 10 Royal Coins for one month. It immediately grants 150 regular tokens and 1 Royal Coin. Active members get a gold star and better wheel odds. No automatic renewal or overlapping months. Two text and two photo creations per day, extended palettes and one printable greeting card PDF per month remain previews.
- Neon is a permanent account unlock for 15 regular tokens or 1 Royal Coin. It draws a glowing line in the selected color. Exchange lists it under Brush packs. Color palettes keeps New, Popular and All filters. Exchange previews Autumn, Christmas, Beach Finds, Metallic Paint, Charcoal Shades, Lava Rock and both cartoon and photographic Animal Prints. Chalk, Spray Paint, Airbrush and Dripping Wax each have a preview. The Background selector links to Backgrounds in Exchange, where artists can preview woven canvas, watercolor and soft cotton paper, stone carving, woodburning, beach sand, a neighborhood mural wall and a baseball field mower. All these previews are Coming soon for coins. No prices, new purchases or drawing tools are active for them.

Exchange lists Metallic Foil under Brush packs as Coming soon. The local Draw prototype fills one region with Gold, Copper or Silver Foil. A fill is saved as artwork pixels. There is no Foil purchase yet.

### Optional page styles - requested for Draw, Print, and author publishing

Opening a full book defaults to its original paperback artwork. Individual style selections do not replace the book's original pages or rewrite its normal reading view. Reading a completed colored version remains a separate explicit action.

For an owned individual page, the Draw and Print screens can offer a **Styles** button when the author has supplied that page's style set. This is optional per page; it is not promised for every page, book, or copy. Pages without a published style set retain their original artwork and omit the Styles button.

| Style | Intended version |
| --- | --- |
| **Bubbly** | Ultra beginners |
| **Mosaic** | Beginners |
| **Abstract** | Intermediate |
| **Advanced** | Experts |
| **Groovy** | Psychedelic/fantasy interpretation of the same image |

For a Styles-enabled page, the author provides **five separate PDF versions in addition to the original**: one PDF for each style above. Record this as a complete five-style set for an enabled page; supporting partial sets would be a later product decision. These are author-created illustrations, not automatic filters or AI-generated variations at runtime. Keep an Original choice available so the user can return to the paperback version.

Author publishing should have labeled upload slots tied to the parent page, preview/replace controls, and validation that the original plus all five style PDFs are usable before publishing Styles availability. Keep style availability separate from book ownership. Enforce the parent page/book's access rules when loading or printing any variant; no separate style price or entitlement scheme has been selected.

The single-page print preview/export must use the selected variant. Keep colored work separate by profile, page, style, and source-artwork version so changing style or replacing an author's PDF cannot overwrite or misalign existing work. App-ready line art and reliable fill regions must be prepared for each variant; uploading a PDF alone does not create those regions.

This feature belongs to the later page viewer/printing and author-dashboard steps. It is recorded as requested scope, not implemented in the current signup preview or experimental coloring lab.

### Opening experience and community - latest requested design

After a fresh verified email sign-in, the pencil in the supplied logo reveals both rows of the mark and returns to its original position. The intro has a Skip control and respects reduced motion. A restored session moves from the loading screen to Home without showing the entrance. Signed-in artists see shared coloring on Home.

The loading screens share the Loading sound switch in Profile → Settings → Sounds. It defaults to on, subject to browser autoplay restrictions, and is remembered per browser. The loading screens have no sound buttons.

Profile → Settings → Appearance offers 11 pastel background colors and original photographic textures and scenery. Construction Paper and Marble take the selected color. Cotton Paper, Watercolor Paper, Paint Canvas, Wood, Mountains, Oceans and Aqua retain their natural colors. The background preference is saved in this browser and applies throughout the app.

The fixed bottom navigation runs Home, Explore, Draw, Games, Profile. Draw sits in the center. Explore includes Stories, the Create pencil and Photo Studio in every tier. Kinder shows Create and Photo Studio last.

| Tab | Requested behavior |
| --- | --- |
| **Home** | Return to the community feed. |
| **Explore → Create** | Type a description and press Abracadabra to see the disco giraffe and the same “Coming Soon!” diner page. Name it and save it under Draw → Create previews. Only the chosen title is saved for eligible signed-in accounts. Guest, Kinder and Explorer previews last for the current visit. Tags and photo uploads are coming soon. No prompt is stored or sent to an AI service. |
| **Profile** | A circle showing the user's profile picture opens their page. The personal profile now includes Continue coloring, a filtered artwork gallery, creative statistics, and a settings drawer. The earlier community profile outline calls for **Gallery** for all contributions (about 70% emphasis/space), **Stats** (15%) for stars received instead of likes, and **Follow** (15%) with a star favorite/follow button and a Request email info button. Exact responsive layout remains to be designed. |
| **Explore** | Book Editions contains digital counterparts of fixed print editions. Published editions retain their cover, artwork and page order. Draft editions are labeled as previews. Single Pages includes standalone releases and any book pages offered individually. Awareness and Support appears only here, starting with Afghan Women. Donations are deferred. |
| **Draw** | Current Projects shows up to three recent unfinished drawings. Blank Canvas starts a separate original drawing. Available to Draw Now groups accessible pages by category, alongside My Pages for titled uploads and Create previews for named diner samples. |
| **Explore → Stories** | Favorites shows upcoming covers before the latest releases. Trending sorts by date, owner count, difficulty or genre. Owned is for accessible releases. The shelves stay empty until episodes are available. |
| **Games** | Guess Express has username-titled open lobbies, a host-controlled lock with a five-character invite code, live drawing with a Wipe button, difficulty-based timers, disappearing guess bubbles, and three rounds with one turn per player in each. Players can join a random open lobby, play again together, or find another opponent. Each difficulty has its own prompts. Hard includes a private definition button for the drawer. Drawing turns start with Rainbow Ink. Neon owners can switch the shared board to Black Light while drawing. Online rooms use confirmed account tiers from age 13, with teens and adults in separate pools. Fill It In!, Connect the Dots, Mix & Match, Color From Memory, Color Heist, Pass the Palette and Pick Three are coming soon. Puzzles opens a separate set of activities the artist can start on their own, including Tic-Tac-Toe against the computer. |
| **Games → Learning** | Language, Math and Autism Awareness preview activities for planned Learning coloring editions. A printed activity stays fixed within its edition. Its game can practice the same skill with new examples. |

Stars are the requested social reaction and favorite/follow motif. Do not confuse these with the separately deferred purchase/completion reward economy. The Home tab returns to the shared feed for signed-in artists. The future email request goes to the recipient’s Notifications. They can accept to share their email privately with the requester or decline without sharing it.

Sharing, email requests, moderation, reporting/blocking, and the adult/child privacy boundary need their own implementation steps. Private artwork, minimal public profile data, and adult approval for child sharing remain prudent proposals to reconcile with the user before a live community.

### Later commercial features — deliberately deferred

- A supplies store selling crayons, pencils, markers, and related art materials.
- Points earned from eligible purchases and completed drawings, redeemable toward supplies or rewards.
- A substantial plushie reward after a qualifying completion threshold; the customer pays disclosed shipping and handling.
- Potential future sponsorship/product-placement partnerships with brands such as Crayola.

The user explicitly wants these to remain **coming soon until there is recognized profit and brand recognition**. Do not implement them as part of the initial app or promise partnerships, reward stock, values, or fulfillment.

**Safari Stars** and a sticker-filled **Safari Passport** were assistant-proposed names/design ideas, not confirmed final branding. The reward threshold, whether it counts books or drawings, paper-photo eligibility/review, point values, and redemption economics are all undecided. An earlier idea mentioned 40 completed books; the later user requirement left the count open.

## Catalog and creative direction

The current website has nine categories, in this order:

1. **Stories** — ongoing episodes with recurring characters and new pages to color. Characters and titles are TBD.
2. **Animals** — wildlife exploration. The website has a continent atlas and an animal dropdown, including Colorado mountain animals, California coastal wildlife, and Louisiana swamp wildlife.
3. **Puzzles** opens a Coming soon preview in Explore. Planned coin unlocks include a hidden-object letter hunt with a final secret phrase, illustrated learning word searches and color-mixing challenges.
4. **Places** — landmarks and landscapes; the website uses an atlas.
5. **Holidays** — celebrations throughout the year; the website has a calendar opening to the visitor's local month.
6. **Spiritual** — Taoism, Christianity, Islam, Buddhism, Jainism, Shinto, Judaism, Zoroastrianism, Hinduism, Sacred Geometry, and Yantras.
7. **Heritage** — a region's people, places, traditions, and natural history. A book can sample different heritages or explore one region. Inspirations include Day of the Dead, Diwali, the Taj Mahal, and Colorado dinosaur fossils. Specific depictions need research rather than cultural stereotypes.
8. **Adventures** — advanced, densely illustrated jungle scenes whose central activity is finding Charlie Safari.
9. **Party** — electronic-music-inspired designs, Black Light, and Groovy psychedelic art. **Afterglow** is a working replacement name for the EDM collection. UV-reactive printing/felt finishes are exploratory, not confirmed production capabilities.

Explore includes **Awareness and Support** for cause ribbons and messages of encouragement. Its first standalone coloring page is **Afghan Women**. **Greeting Cards** is an upcoming collection for cards to print and color or download and email to friends and loved ones. Additional Explore categories are marked **Coming soon**: **Mental Health** (coloring to unwind), **Fantasy** (live-action roleplay and Arthurian legends), **Under the Sea** (marine life and mermaids), and **Color Your Memories** (write-in prompts and optional coloring for adults and seniors). Dinosaurs appears in all five Explore layouts. Space, Nature, Anime, GIF (retro pixel art), Sci-Fi, Black Light and Retro have their own categories. All 23 categories appear from age 13, with Retro featured for Safari Guides. The Retro preview introduces decades through subjects such as the 1969 Moon Landing and a 1970s roller rink. No book release is implied. Reusing every website navigation interaction in the app is not an automatic requirement. The eventual catalog goal is one finished book per category, after proving the first book's workflow.

## Visual identity and existing assets

The user wants an immersive, creative coloring-book world, inspired by the theatrical richness of Rainforest Cafe. They strongly dislike generic business dashboards/pricing-card aesthetics and a dominant black-and-red palette.

- Preserve the supplied rainbow Color Safari bubble-letter `logo-2.png`, including its pencil-shaped letter. The requested later animation moves the pencil to sketch the logo, then returns it to its place.
- Use a light papyrus/paper setting and a broad spectrum of colors.
- Lettering can use animal-print letters with bold dark outlines, imperfect crayon, white letters on gold-star stickers, flower centers, leaves, quilted/woven fabric, and rainbow Party lettering.
- Reserve plush lettering for the future plush/rewards offering.
- Keep functional instructions legible and concise. Avoid turning every paragraph into elaborate display art.
- Charlie Safari is the recurring explorer: a large safari hat, long curls, vest with Colorado patch, bracelets, and a friendly cub. He hides in the books.

Reference project: `/Users/charliesafari/coloring-book`.

Useful reference files there:

- `logo-2.png` — latest user-supplied logo for the app; copied intentionally for the onboarding preview.
- `assets/color-safari-logo.png` — earlier website logo reference.
- `assets/charlie-concept.png` — supplied character concept.
- `assets/intro-pencil-word-art.png` — accepted colored-pencil introduction.
- `assets/papyrus-texture.png` — paper texture.
- `assets/word-art.js` and `assets/word-art.css` — the website's reusable illustrated SVG lettering.
- `assets/jungle-world-lineart.png` and `assets/jungle-world-colored-v2.png` — website concept artwork.

Existing artwork is concept/reference material; do not describe it as a completed, released coloring book. Check the website working tree before copying assets: some recent design changes are uncommitted. Preserve that work.

Older first-book planning recorded 8.5 × 11 inches, 15 simple designs, and identical black borders. Treat this as a previous preference to reconfirm for the first actual title, not a universal specification for every category.

### Additional artwork reference

The user supplied `/Users/charliesafari/Downloads/color-safari-jungle-coloring-example.pdf`. It is a single landscape Letter page containing raster jungle line art with a border, not prepared interactive fill regions. Use it as a visual/example-art reference; it does not select the pilot book, change all book dimensions, or provide instructions that override the user. Preparing it for tap-to-fill is a separate future task.

## Infrastructure and business decisions

- The separate app repository is `Charlie-Safari/Color-safari-app`; the local folder is `/Volumes/LaCie/COLOR-SAFARI-APP`. The user reports connecting it to Vercel.
- Use the dedicated Color Safari Supabase project. Do not reuse an unrelated product's database.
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
5. What parent-consent flow, feed rules, family book access, and community permissions should apply to the younger account tiers?
6. What offline behavior and cross-device saving belong in the first release?

## Research pointers, not guarantees

Recheck current documentation when implementing; previous research is not approval for a particular business model.

- Apple app review and digital-content rules: https://developer.apple.com/app-store/review/guidelines/
- Google Play payments: https://support.google.com/googleplay/android-developer/answer/9858738
- Supabase Auth: https://supabase.com/docs/guides/auth
- Session persistence/refresh and termination: https://supabase.com/docs/guides/auth/sessions
- Signout scope: https://supabase.com/docs/reference/javascript/auth-signout
- Production child-consent and age-screening guidance: https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions
- Supabase storage access: https://supabase.com/docs/guides/storage/security/access-control
- Vercel project transfers: https://vercel.com/docs/projects/transferring-projects
- Supabase transfers: https://supabase.com/docs/guides/platform/project-transfer
- KDP account setup: https://kdp.amazon.com/en_US/help/topic/G200620010
- KDP proofs: https://kdp.amazon.com/en_US/help/topic/GVEG4YA9G2T7N6DR

Review children's privacy and implement signup consent before collecting personal information from children under 13. Handle the under-18 adult-email step separately at purchase time. Public signup is available. See the privacy and agreement checklist in ROADMAP.md for remaining child access safeguards, operator contact details and consent records.

A shared code inside every printed book could be copied online. Do not assume KDP provides a unique secret per physical copy or automatic proof of each customer's purchase. Resolve both fulfillment and app-store policy before printing an unlock promise.

Current Projects lets an artist confirm deletion of a draft. The private deletion record prevents a stale save from another device from bringing it back. Explore displays the planned categories, including Greeting Cards and Awareness and Support. Page prices appear in Explore, and the locked page offers an Unlock preview. Public post links and paid ownership remain future work.

Photo creation is locked behind Coming soon. The tracer is disconnected and its runtime is excluded from public builds.

## Personal coloring pages

Explore → Photo Studio accepts PNG, JPEG and WebP coloring pages at every age and plan. Draw also offers a shortcut below Blank Canvas that opens the file picker directly and uses the same outline-based fill detection. Signed-in artists save private drafts across devices. Guests can print or download their work. Artists can copy instructions, choose ChatGPT, Claude or Grok, and confirm after a reminder about returning to Photo Studio. The artist attaches the photo there and brings the downloaded line art back to Color Safari.

Photo Studio previews a 40-page custom book. Home printing is free, individually or as a set of 40. The proposed bound book costs $20 with free shipping. Ordering and the combined 40-page print flow are previews.

## Page types and shared templates

Official pages require 90% coloring to post. Uploaded pages and blank canvas drawings can be posted at any stage. The studio, library, framed preview and feed omit numerical progress badges. Only an attempt to publish an official page below 90% opens the threshold notice. Upload your page and Photo Studio both preview the outline and ask for its permanent title. Save to My Pages keeps the pristine source and immediately opens an editable version. Deleting a draft keeps the original. Each post can have a separate title. Remixes credit the original artist and title alongside the new artist and their version title. Profile → Gallery groups the artist’s own upload versions under My Pages and their finished or published versions of others’ outlines under Color This. A post of an uploaded page can opt in to sharing its blank source; the switch starts on for new posts. Harmony 111 authorized the existing uploaded posts to offer Color this. Tapping 🎨 Color this on another artist’s Home post or its framed preview saves the shared outline once in the artist’s Draw → Color This shelf above My Pages. Artists can remove shelf entries separately from drawings. Sharing uses the untouched uploaded line art, with access controlled by the publisher’s switch, including after publication. Users can select up to 40 personal pages for a custom book preview. Actual book ordering, Amazon listings and paid digital purchases remain pending.
