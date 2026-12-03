# RDISTRO — Unslop design audit

Date: 3 December 2026. Scope: presentation and usability; no application changes applied.

Method: [Unslop](https://github.com/heydamir/unslop), created by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), licensed CC BY 4.0. Installed at `/Users/md.rafsan/.codex/skills/unslop`; available for automatic discovery on the next turn.

## Assessment

The admin release list needs focused polish rather than a wholesale replacement. Its workflow navigation, real artwork, restrained color, and distinct review/delivery columns already provide a useful operational foundation. The marketing page has more of Unslop’s template signals: gradient headline, terminal-style captions, floating metric cards, colored plan accents, and repeated very heavy headings.

The first work should address mobile usability and text readability. Changing the logo, font, or brand palette is a separate design decision, not a prerequisite for fixing those problems.

## Evidence and limits

Three live screenshots were captured in an isolated browser session:

- [Marketing, desktop](marketing-desktop.png), 1440 × 1000.
- [Admin releases, desktop](admin-releases-desktop.png), 1440 × 1000.
- [Admin releases, mobile](admin-releases-mobile.png), 390 × 844.

The admin session authenticated successfully. Captures show actual production state at that moment; their figures are not fixtures or business performance claims. Admin screenshots contain private catalog/account information and should remain internal.

Source inspection also covered dashboard chrome, pricing, illustrations, and the release builder. Those additional screens were not visually verified. Local source and the deployed site may differ. This is not an API, payment, migration, security, or submission-flow audit. Source pattern matches are supporting signals, not automatically defects.

## Findings

| Priority | Finding and evidence | Recommended change |
| --- | --- | --- |
| P1 | **Mobile header overflows.** At a 390px viewport the root scroll width is 435px; the Review queue button is visibly clipped. The search/button group is in `src/components/admin/shell.tsx:154–170`. | Give the search flex child `min-width: 0`; use a compact search trigger at narrow widths and keep the review action visible. Verify the actual overflowing element before applying the fix. Acceptance: root width equals viewport width at 390px. |
| P1 | **The mobile queue is buried below summary cards.** The first 844px of the screen contains navigation and four tall summary cards, with no release row or filter visible. The overview starts as a single-column grid at `src/app/(admin)/admin/releases/page.tsx:69`. | Use a compact two-column overview or a collapsible summary on mobile. Keep the two frequently used review filters close to the page title and make the first release reachable without scrolling through four summaries. Preserve the RDISTRO review default. |
| P1 | **Release title and review action are separated by a very wide table.** The live table is 1180px wide inside a 364px mobile scroll container; even desktop has a small table overflow. `src/app/(admin)/admin/releases/page.tsx:88` fixes its minimum width at 1180px; the provider table at line 131 uses 1040px. | Keep the desktop table, but provide a narrow-screen presentation that places artwork, title, status, and Review together. A compact stacked row is sufficient. Horizontal table scrolling is distinct from the header’s whole-page overflow. |
| P1 | **Operational text is undersized.** Live sidebar group headings render at 9px, and table headers at 10px. Owner/catalog/schedule details also use very small text. Sources: `src/components/admin/shell.tsx:68`; release list table starting at line 88 and provider table at line 131. | Use 12px for essential labels and secondary metadata, 13–14px for operational content, and sentence case where tracking currently substitutes for hierarchy. Keep catalog IDs copyable and avoid increasing every row indiscriminately. |
| P1 | **Public claims need reconciliation.** The homepage says “42+ stores”; feature copy says “150+ stores.” The hero promises 100% royalties while the Free plan includes “10% optional revenue share.” Sources: `src/app/(marketing)/page.tsx:64`; `src/lib/site.ts:39,53,85`. | Verify the actual store coverage and plan conditions, then qualify and align the copy. No replacement business figures should be invented. |
| P2 | **Radius tokens contradict component intent.** All named radius tokens are zero in `src/app/globals.css:43–49`, while dashboard cards are forcibly rounded to 1rem at line 151. Components still declare rounded variants. The captured marketing/admin controls and cards render square. | Decide whether square or rounded corners belong to the brand and encode that deliberately. Remove conflicting global overrides; define one control radius and one panel radius, retaining square corners if that is intentional. |
| P2 | **The marketing hero spreads emphasis across several competing elements.** Gradient headline, background grid, chart, purple sample covers, floating Spotify badge, and floating payout all compete. Sources: `src/app/(marketing)/page.tsx:48,57`; `src/components/site/illustrations.tsx:56`. | Let the release/chart preview carry the detail. Quiet the headline treatment and reduce floating overlays. In the captured screenshot the Spotify overlay obscures part of the stream total, so relocate it outside that number’s reading area. |
| P2 | **Illustrative metrics can be mistaken for performance claims.** The dashboard illustration hardcodes 1,284,410 streams and +32%, plus a payout and delivery-time badge. It is marked `aria-hidden`, but has no visible example label. Source: `src/components/site/illustrations.tsx:56,69,73,155`. | Mark it visibly as an example dashboard; give percentage comparisons a baseline or remove them. Treat the preview as sample product content, not evidence of real platform results. Verify any delivery-time promise independently. |
| P2 | **Marketing hierarchy relies heavily on decoration and weight.** Live major headings render at weight 800; source includes `~/features`, multicolor plan accents, colored shadows, and a static “most popular” badge. Sources: `src/app/(marketing)/page.tsx:57,102,104,136,180,218`; `src/components/site/pricing-cards.tsx:8,26,32`. | Establish hierarchy with size and spacing, using 500–600 weight for most headings. Keep terminal captions only if they are an intentional audience/brand choice. Use one plan accent; substantiate “most popular” or use an approved recommendation label. |
| P2 | **The logo loops continuously without an evident reduced-motion branch.** SVG SMIL animates height/y and opacity indefinitely. Source: `src/components/site/logo.tsx:35–52,60–100,142–159`. | Preserve the music-wave idea, but render a static version for reduced motion and consider a static navigation mark by default. A still screenshot cannot verify animation behavior; this finding is source-based. |
| P3 | **Builder controls use an isolated sizing scale.** Controls are 42px tall with 8.8px vertical padding, changing to 44px on mobile. Source: `src/components/dashboard/release-builder/builder.module.css:2,8,32`. | Standardize shared control tokens, preferably 40px or 44px as appropriate, while retaining adequate mobile targets and the compact layout. This is consistency work, not a claim that 42px controls are unusable. |
| P3 | **Dashboard surfaces have a separate decorative treatment.** Global dashboard cards receive a 16px radius and broad 55px shadow, plus a radial/grid background; dashboard chrome adds translucent blurred surfaces. Sources: `src/app/globals.css:150–160`; `src/components/dashboard/shell.tsx`. | Use quieter panel separation and shared surface tokens. Keep purposeful density differences between artist and admin views. This recommendation needs a rendered dashboard check before implementation. |

## Keep

- The two-stage review model and prominent RDISTRO / LabelGrid review shortcuts.
- Real release artwork, clear catalog identifiers, tabular totals, and separate review/delivery information.
- The product chart as the marketing page’s main visual; it is more relevant than unrelated decorative imagery.
- Per-track editors, credits, and “Copy from [first track]” in the builder (`step-credits.tsx:314–317`). Layout work must preserve those behaviors.
- Existing reduced-motion handling in `src/components/site/reveal.tsx`, and the caret/marquee CSS alternatives. Loading skeletons and progress feedback should not be removed merely because a search finds animation classes.

## Suggested direction — not applied

**Product:** Music distribution and royalty operations for independent artists and labels.

**Character:** Calm, exact, approachable.

**World:** Record catalogs and studio session sheets, with readable credits and precise identifiers.

**Moments:** Release artwork and a well-composed royalty/stream chart carry the rich color.

**Signature:** A compact release pipeline that makes the next review action immediately legible.

## Suggested implementation order

1. Fix mobile header overflow and queue access; preserve filters, data, and review logic.
2. Normalize text sizes, control dimensions, radii, and surface tokens across shared components.
3. Check the builder/editor at desktop and mobile widths before touching its layout.
4. Reconcile marketing claims, then simplify the hero, pricing accents, and decorative motion within an approved direction.

Recheck at 390px, tablet, and desktop widths with long titles, multiple artists, and long reviewer notes. Confirm keyboard focus and reduced-motion behavior. No redesign, app tests, deployment, or push was performed for this audit.

Supporting files: [render observations](render-observations.json), [source pattern inventory](source-signals.json). The inventory contains potential matches and must not be interpreted as a count of confirmed defects.
