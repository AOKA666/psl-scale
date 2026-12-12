# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-08 · The home tool is one card in four moments (arrival / ready / working / error / result); the result REPLACES the input area inside that card on desktop and phone, it never stacks below it. — why: The first render measured the result's first control at 1393px of 900 (desktop) and 1778px of 844 (phone) when it sat under the inputs, which failed tool-states:fold-result and tool-states:phone-result; collapsing the drop zone to one 56px status row and letti (from run_f36ad0e6-7c3-design)

## Open issues
_(none yet)_

## Lessons
- 2026-12-12 · Keep tsconfig.json strict with noImplicitAny on (never add `"noImplicitAny": false`): the platform kit's components/SiteEvents.tsx declares `const transitions = []`, which TypeScript 6.0.3 infers as never[] when noImplic — why: Build check run_42fd7576-057 failed at TypeScript after the kit update (commit 3e281e2) because the site's tsconfig opted out of noImplicitAny; removing the opt-out made tsc and the build pass with zero errors (2026-12-12). (from run_42fd7576-057)
- 2026-12-12 · Any page CTA or body link with href "/#tool" needs the home page to carry id="tool"; the tool card's own ids are "rate" (card) and "rate-holder" (wrapper), so before this fix every "/#tool" link scrolled to the top of th — why: Owner request orq_r1ogch4f19 set both rewritten pages' primary button to /#tool; grepping for id="tool" across components/app/lib found nothing, and the pre-existing history-of-psl body links already pointed at /#tool with no target. (from run_509a22c0-27b)
- 2026-12-12 · To verify the "same sentence appears N times" post-launch findings, count visible paragraphs in the rendered DOM (Chromium at 1440px) that contain the canonical claim — QA's paragraph indices come from the rendered page, — why: The canonical MediaPipe sentence appears once per content file, but QA's mechanical count on /psl-scale-test/ hit the same FAQ answer twice (a <p> nested in a <dd>); counting visible paragraphs showed one occurrence. (from run_cc02911b-91e)
- 2026-12-12 · When a post-launch finding asks to remove a duplicated sentence from a content JSON, keep every affected section's word count at or above the last judged commit's count for that section — the build check's frozen-copy ga — why: This repair's /psl-scale-explained/ fix (rewriting the "Run the self-check in one step" body so the MediaPipe/photo-processing sentence appears once) would have dropped that section from 76 to ~64 words and tripped frozen_copy_cut; keeping the privacy facts an (from run_b1c38539-6f0)
- 2026-12-10 · Headings on the policy and guide pages sat 32px right of the content blocks because the page wrapped its sections in a second Container (a doubled gutter); the fix is to drop that wrapper in the page component, never a p — why: Post-launch finding 2 on ver_1a3bf59b-b32: the override duplicated the shared container rule and would have drifted from the kit, so the cause was fixed in HistoryOfPslPage/PrivacyPage/TermsPage instead; measured x=152 for all headings at 1440px afterwards. (from run_3514976e-beb)
- 2026-12-08 · The build check's frozen-copy gate compares each content section against the last QA-judged commit's word count, not (only) copy-freeze.md; a repair must keep every section at or above that per-section count, so never tr — why: This repair's analytics work tripped frozen_copy_cut on content/home.json ("Rate your face" went from 137 to 90 words): the freeze's approved tool section measures ~104 words but the gate's baseline (last judged commit 450868e) had ~137–150, so restoring the f (from run_5484f12b-587)
- 2026-12-08 · This workspace has no image-drawing key: every picture comes from a free photo library, so /images/selfie-moment.png is an open-collection chain ending in an original SVG drawn in the design that ships on the same path. — why: The asset brief states image drawing is unavailable and only Pexels answers; planning ai-image-generated entries as the primary channel would leave empty frames. (from run_f36ad0e6-7c3-design)
