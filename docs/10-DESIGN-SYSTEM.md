# 10 · UniHub visual implementation contract

## 1. Scope and precedence

Use the [twelve original images and inspectable layouts](design-references/README.md) as the visual targets. Open the relevant PNG at its native scale. Inspect the same-named HTML, [shared CSS](design-references/source/style.css) and page-specific inline styles for exact geometry. Use the supplied assets. Resolve visual ambiguity in favor of the PNG at the reference viewport.

[Product scope](01-PRODUCT.md), [business rules](02-RULES.md), [journeys and accessibility](03-UX.md), service contracts, phase boundaries and [acceptance tests](09-DELIVERY.md) remain authoritative. P1.5 owns common styling. Later prompts implement their own features using those components. A picture grants no new capability. In particular:

- Every widget, action and link needs a working implementation in scope. Hide unfinished navigation, search, reminders, metrics and study actions. Retain existing actions such as sign-out even where the picture omits them. Use real localized loading, empty, failure and unavailable states.
- Names, dates, ranks, marks, course or career examples, citations, user content and charts are synthetic. Use disposable fixtures for tests only. Keep normal data, permissions and state transitions. A missing or unsupported value stays missing or unsupported.
- The calculator requires an explicit choice. The example uses 30/40 earned and a 60-point final. The 85% target requires 55/60. Preserve all other cases. Never mix practice with official data. Keep confirmation previews exact and approval and publication separate.
- Keep true Arabic/English, keyboard access and contrast. Correct visual inconsistencies that conflict with these requirements and document the difference. Never render a mockup as a screen, import example HTML into React or hardcode a route to produce a screenshot.

## 2. Tokens and assets

Use local assets from [assets](design-references/assets/). During P1.5 copy or bundle the required files with their licenses in the existing web structure. No CDN, remote font or runtime dependency on the docs folder. The HTML uses aliases M for Manrope and A for IBM Plex Sans Arabic. Use the exact Latin variable file (200–800), Arabic 400/500/600/700 and Arial fallback in that order. Use Lucide line icons, 20 px by default with a 1.8 stroke, 18 px in actions and 15–17 px inline. Reuse the pictured paths or the corresponding Lucide components.

| Role | Light | Dark |
|---|---|---|
| Canvas / surface | #F6F8FB / #FFFFFF | #0C1525 / #142237 |
| Ink / action text | #12243C / #FFFFFF | #F0F5FA / #0C1525 |
| Primary / soft | #006D66 / #E1F5F0 | #60E3CE / #163D42 |
| Secondary text / divider | #5A6B81 / #DFE6EE | #A9BDD2 / #293D54 |
| Blue / violet / orange | #3868B2 / #7653BB / #AF5917 | #85B8FF / #C6ABFF / #FFC388 |
| Warning | #92400E | #FCD68C |

The secondary text and divider values above are the final CSS overrides in the artwork. Keep stronger borders or text where needed for input visibility or contrast. Status backgrounds use 10% foreground mixed into the surface. Include text or an accessible icon. Keep academic warnings distinct from reminders.

- Body 500 weight, line height 1.58, 16 px Arabic, 15 px English in the targets. Secondary text 14 px. Headings 32/21/18/16 px, bold. Hero title 36 px, mobile 25 px. Large metrics 29 px weight 800. Preserve native text resizing. Never space Arabic letters apart.
- Use logical inline alignment and isolate names, LTR grades, formulas, timers and course codes with `bdi` or equivalent. Keep the page shell independent of text direction. The PDF example retains its English direction, white paper and Georgia text in dark mode.
- Use the original [campus PNG](design-references/assets/campus.png) as decorative art. The desktop greeting is 222 px tall, radius 20 px, padding 25 × 34 px over a 110° #CBF7ED to #E5F8F3 gradient. Cover the left 53%, aligned left center, fading from 72% to the right edge. On mobile, use the lower 68% of a 242 px banner, full width and bottom aligned, fading upward. Keep title and action as live controls. Preserve text contrast when adapting the banner.

## 3. Shell and reusable components

| Element | Desktop target at 1480 × 960 CSS px |
|---|---|
| Fixed rail | Physical left, 224 px wide, #12243C in both themes. 16 px side insets. Brand row 80 px, mint 37 px U mark, 25 px wordmark. Account and settings at bottom. Allow scrolling on short screens. |
| Navigation | 46 px rows, 14 px gap, radius 10 px. Inactive #D4DFEC. Selected #20474F with #80F2DB ink and 3 px left #60E3CE indicator. Use the correct role and active route. |
| Header and main | Header 72 px, 38 px horizontal padding, 1 px bottom divider. Main starts after the rail with 28 px top and 38 px side padding. Content width 1180 px. Keep the physical rail edge stable when language changes. |
| Layout | Grid gap 20 px, stack 16 px, title gap 24 px. Dashboard uses four equal metrics then 1.32fr / 1fr. Grades use equal columns with 24 px gap. Reader uses 0.8fr chat / 1.2fr paper in RTL. |
| Surface | 1 px divider border, 18 px radius, 24 px padding, shadow 0 3px 7px #20315204. Follow inline values for compact lists and larger forms. |
| Controls | Buttons 44 px or compact 36 px tall, radius 10 px, 17 or 12 px side padding. Badges 13 px text with 4 × 11 px padding. Icon tiles 44 px with 13 px radius. Avatars 40 px. Progress tracks 7 px. |

Reuse shell, page header, card, field, action, status, tab, source link, metric and progress components as their phases introduce them. Share tokens across features. Use native semantic elements rather than copying the static divs. Keep focus visible, controls reachable and labels localized. Preserve real validation, disabled, busy and error behavior. Use the card spacing and type hierarchy for pages without exact artwork. Do not invent additional product requirements to complete a layout.

## 4. Responsive behavior

At 412 × 908 CSS px use the single-column targets 11 and 12. The desktop rail becomes a left-opening menu with an accessible toggle and focus return. The dashboard header is 69 px tall with 18 px side padding, the body uses 17 px padding and 15 px gaps, cards use 16 px padding. The assistant occupies a full-height sheet with a back action to the same reader page. At 360 × 740 preserve T11, all actions, focus and readable mixed text. Avoid horizontal page scroll. Use a scoped scroller or accessible list for a wide calendar, graph or table. At intermediate widths collapse columns before content clips.

## 5. Visual checks

Use [Playwright targets](../web/tests/design/targets.ts) and the project Chromium from the lockfile. The original PNGs use device pixels. Desktop is 1480 × 960 at 1.5× (2220 × 1440). Mobile is 412 × 908 at 3× (1236 × 2724). Keep default zoom and the reference language and theme. Windows font rasterization can differ elsewhere. Record browser, platform and any mismatch.

From the repository root after the documented web install and Chromium setup, run the offline check without the API or database.

```powershell
Remove-Item Env:UNIHUB_DESIGN_APP -ErrorAction SilentlyContinue
npm.cmd --prefix web test -- --config=playwright.design.config.ts
```

The offline suite renders only the twelve static layouts against their original PNGs. Run the regular web tests and the **actual application** checks separately using the isolated test database, environment and uv path documented in P01. The live suite reuses the normal API and Vite servers.

```powershell
npm.cmd --prefix web test
$env:UNIHUB_DESIGN_APP = "1"
try {
    npm.cmd --prefix web test -- --config=playwright.design.config.ts
} finally {
    Remove-Item Env:UNIHUB_DESIGN_APP
}
```

1. Add tests under `web/tests/design/*.visual.ts` alongside the feature. Use `test.use(screenFor("02-grades"))` within a describe block, for example. Drive the actual app from the test server through the existing account and data flows. Set a deterministic clock, locale and disposable fixture when needed. Wait for the relevant data, fonts and images. Do not suppress functional assertions.
2. For a fully equivalent state use `await expectDesign(page, "02-grades")` or the corresponding target. The helper checks origin for app tests, viewport, pixel ratio, language, theme, overflow and the full-page screenshot. Threshold and differing-pixel allowance are zero. Avoid masks, screenshot-only CSS, data substitutions in production code and snapshot updates. Inspect expected, actual and diff files for each failure. Fix the UI and rerun.
3. For a partial screen, a different content state or an unpictured route, attach real screenshots and assert matching regions, bounds, computed styles and interactions. Use the in-scope checks now. Add the full comparison when that state exists. Never count partial checks as full matches. Record discrepancies caused by unavailable modules, truthful data or accessibility explicitly.
4. Check each affected layout with both languages and themes, including 360 × 740. Keep disposable captures under ignored `web/test-results/`. Record the app route, target, fixture, checks and differences in the phase log. At P19 audit all twelve rows and identify any remaining visual gaps. A passing offline check alone cannot verify any app feature.
