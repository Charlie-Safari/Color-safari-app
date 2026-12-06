# Color Safari app — project instructions

## Current workspace and working pace

- Active app folder: `/Volumes/LaCie/COLOR-SAFARI-APP` on LaCie. Keep the drive connected while working.
- Follow the user's workflow: Codex -> Visual Studio Code -> GitHub -> Vercel.
- The user wants a deliberate coding project, one small, reviewable step at a time. State the bounded step, complete it, explain what changed, and leave room for the user to steer the next step. Do not turn a single request into a full app build.
- The existing `prototype/` is an early input experiment, not the selected production architecture. Its existence does not override the user's requested pace.
- App domain selected by the user: `colorsafari.app`. The existing public storefront remains separate.
- Current bounded step: review the easel, username and password account setup, and giraffe transition into Home. Username accounts are browser-local for this review. Explore already has a sample book with two free pages.

## Read first

Read `PROJECT_BRIEF.md` and `ROADMAP.md` at the start of substantive work. They carry the planning context from the Color Safari website chat. Do not assume a new conversation has the entire earlier transcript.

Confirmed December 3, 2026: take a staged approach, **browser-first, with native mobile considered later**. The earlier drawing/fill prototype remains an experiment; actual tablet pressure, palm behavior, and sustained responsiveness still need evaluation before committing to the full architecture. The latest requested build order begins with signup/login screens, followed in separate steps by the pencil/logo intro and home/navigation. Do not create or upgrade external accounts merely because they appear on the roadmap.

Newer user instructions and decisions take precedence over this snapshot. If the new chat has already resolved a question, follow that decision and update the documents rather than asking it again.

## Product boundaries

- Build the Color Safari companion app independently from the existing website at `/Users/charliesafari/coloring-book`.
- Preserve the website and its uncommitted design work. Reuse approved branding through an intentional copy/reference step.
- Serve all ages with Kinder, Explorer, Adventurer, and Seeker accounts. The local signup flow assigns a tier from age entry. Finish the parent-consent path before live signup collects personal information from children under 13. Define age-based access and protect it with server-managed data when those features are built. Separate account identity, profile artwork, book access, and administrator authority.
- Tablet: stylus/freehand coloring. Phone/computer: fill-based coloring. Printing, saved work, and a personal library are core requirements.
- First milestone: one book a user can own, color, save, reopen, and print.
- The owner needs an admin publishing dashboard, with permissions enforced beyond the interface.
- Keep supplies, points, plushies, and sponsorships deferred until the user explicitly brings them into scope. They remain coming soon.

## Design and content

- Make the app feel like an illustrated coloring-book world. Preserve the supplied rainbow `logo-2.png` and Charlie Safari concept. The requested later intro has the pencil-shaped letter sketch the logo quickly, then return to its place.
- Use the full color spectrum, paper textures, and meaningful word art. Avoid a dominant black/red scheme or generic business/pricing-card appearance.
- Keep controls and essential instructions readable on small screens and with assistive technology.
- The signup favorite-color slider sets the username color only. Apply each profile's own color wherever its username is rendered; never use this preference as an app theme.
- Preserve the nine-category taxonomy in the brief. Stories characters/titles are TBD.
- Do not fabricate released books, prices, availability, release dates, partner deals, or reward thresholds.

## Engineering and operations

- Connect Supabase early enough that accounts, ownership, private saves, and publishing permissions guide the data model.
- Use dedicated Color Safari infrastructure; do not attach unrelated product databases or credentials.
- Keep private artwork and purchased source assets protected. The planned Home feed shows shared coloring, with stars, following, and notifications. Use consent-based email requests in place of direct messaging. Implement sharing and email requests with deliberate adult/child boundaries.
- Use Supabase sessions to establish identity for shared data and ownership. Device accounts authenticate only a local browser profile. Settle server-side username accounts, recovery, consent, and abuse controls before enabling public shared signup.
- Keep the user agreement link marked Coming soon and its checkbox as a preview acknowledgement, not acceptance of finished legal terms.
- Avoid treating a shared printed code as secure proof of purchase. Verify what Amazon/KDP fulfillment and the selected app platforms permit.
- Prepare master artwork for both print PDF output and reliable interactive fill regions.
- Optional page Styles belong to owned single-page Draw/Print and author publishing. Full books default to original paperback artwork. For an enabled page, the author supplies five additional PDFs (Bubbly, Mosaic, Abstract, Advanced, Groovy); preserve the original and style-specific saves. Do not generate variants automatically or imply every page supports them.
- Evaluate the drawing engine early; do not hide unresolved stylus/material limitations behind a completed-looking interface.
- Recheck current official documentation before platform, payment, business, publishing, or paid-plan decisions. Existing research links are starting points, not approvals.
- Keep secrets out of source files and chat output. Do not deploy development/beta access as if it were verified paid access.
- Keep real-world account setup, filings, purchases, transfers, and publication distinct from local code/doc changes. A roadmap item is not evidence an action happened.

## Working with the user

- Act on authorized work and keep updates concise. Explain practical choices in plain language.
- For account/domain/business setup, guide one concrete screen or decision at a time and respect pauses.
- Keep verification proportional. Cosmetic edits do not need a test marathon; ownership, purchases, saving, and child/admin access do need meaningful checks before release.
- Keep these project documents current as the user settles decisions, distinguishing confirmed scope, proposals, and completed implementation.
- The user has now authorized beginning app development in small steps. This does not authorize a complete app build in one pass, paid services, legal formation, book publication, or partner outreach.
