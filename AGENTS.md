# Color Safari app — project instructions

## Read first

Read `PROJECT_BRIEF.md` and `ROADMAP.md` at the start of substantive work. They carry the planning context from the Color Safari website chat. Do not assume a new conversation has the entire earlier transcript.

Confirmed December 3, 2026: take a staged approach, **browser-first, with native mobile considered later**. First prototype tablet stylus drawing and phone/computer tap-to-fill on a few sample pages. Evaluate responsiveness, pressure, palm rejection, erasing, and basic material textures; explain browser limitations before committing to the full architecture. Do not create or upgrade external accounts merely because they appear on the roadmap.

Newer user instructions and decisions take precedence over this snapshot. If the new chat has already resolved a question, follow that decision and update the documents rather than asking it again.

## Product boundaries

- Build the Color Safari companion app independently from the existing website at `/Users/charliesafari/coloring-book`.
- Preserve the website and its uncommitted design work. Reuse approved branding through an intentional copy/reference step.
- Serve all ages with adult-managed child profiles. Separate account ownership, profile artwork, book access, and administrator authority.
- Tablet: stylus/freehand coloring. Phone/computer: fill-based coloring. Printing, saved work, and a personal library are core requirements.
- First milestone: one book a user can own, color, save, reopen, and print.
- The owner needs an admin publishing dashboard, with permissions enforced beyond the interface.
- Keep supplies, points, plushies, and sponsorships deferred until the user explicitly brings them into scope. They remain coming soon.

## Design and content

- Make the app feel like an illustrated coloring-book world. Preserve the rainbow logo and Charlie Safari concept.
- Use the full color spectrum, paper textures, and meaningful word art. Avoid a dominant black/red scheme or generic business/pricing-card appearance.
- Keep controls and essential instructions readable on small screens and with assistive technology.
- Preserve the nine-category taxonomy in the brief. Stories characters/titles are TBD.
- Do not fabricate released books, prices, availability, release dates, partner deals, or reward thresholds.

## Engineering and operations

- Connect Supabase early enough that accounts, ownership, private saves, and publishing permissions guide the data model.
- Use dedicated Color Safari infrastructure; do not attach unrelated product databases or credentials.
- Keep private artwork and purchased source assets protected. Public gallery sharing is an explicit action with an adult/child boundary.
- Avoid treating a shared printed code as secure proof of purchase. Verify what Amazon/KDP fulfillment and the selected app platforms permit.
- Prepare master artwork for both print PDF output and reliable interactive fill regions.
- Evaluate the drawing engine early; do not hide unresolved stylus/material limitations behind a completed-looking interface.
- Recheck current official documentation before platform, payment, business, publishing, or paid-plan decisions. Existing research links are starting points, not approvals.
- Keep secrets out of source files and chat output. Do not deploy development/beta access as if it were verified paid access.
- Keep real-world account setup, filings, purchases, transfers, and publication distinct from local code/doc changes. A roadmap item is not evidence an action happened.

## Working with the user

- Act on authorized work and keep updates concise. Explain practical choices in plain language.
- For account/domain/business setup, guide one concrete screen or decision at a time and respect pauses.
- Keep verification proportional. Cosmetic edits do not need a test marathon; ownership, purchases, saving, and child/admin access do need meaningful checks before release.
- Keep these project documents current as the user settles decisions, distinguishing confirmed scope, proposals, and completed implementation.
- This handoff authorizes context preparation. It does not itself authorize launching the full build, choosing a paid service, creating a legal entity, publishing books, or contacting potential partners.
