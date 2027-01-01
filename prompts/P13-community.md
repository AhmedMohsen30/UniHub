# P13 - Single community feed and moderation

- **Model:** GPT-6.2 Sol (`gpt-6.2-sol`)
- **Reasoning:** High
- **Branch:** `p13-community`
- **Depends on:** P00
- **Milestone:** 2 · C06

Paste everything below the line into a new Codex thread.

---

Phase P13 of UniHub (C06). Deliver one attributed community feed without exposing academic data or feeding social files to the tutor. Follow `AGENTS.md` and applicable local instructions. Work only on P13. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P00.
- `docs/09-DELIVERY.md` — ticket C06 and the regression cases relevant to this phase.
- `docs/01-PRODUCT.md` — R10 and exclusions
- `docs/02-RULES.md` — E. Community
- `docs/05-DATA.md` — Social entities
- `docs/06-API.md` — Public projections
- `docs/PROGRESS.md` — check P1.5 before UI work, including on a branch based on P00. Inspect the P04 evidence boundary and P12 attachment and feedback contracts where available.

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [07](../docs/design-references/07-community.png), [11](../docs/design-references/11-mobile-dashboard.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the single feed, composer, attachments, comments, follows and saved posts. Collapse secondary panels on mobile. Use public fields only.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Implement public profile and feed projections with only display fields. Store posts, replies, reactors, follows, bookmarks, hashtag indexes and social attachments separately from private learning content.
2. Support attributed posting, own edits and deletion, comments and replies, reactions, follow/unfollow, keyword and hashtag search, saved items and pagination. Make follow and save retries idempotent.
3. Build a bilingual feed and minimal public profile with navigation back to the selected post. Keep private data out of network responses as well as visible cards.
4. Restrict moderation, blocking and removal of other authors' content to Super Admin. Keep moderation events and remove blocked content from results consistently.
5. Keep social storage, search and public responses separate from academic evidence, temporary question files and private feedback reports. Reuse the shared P1.5 components. If implementing out of order, record missing cross-module checks and complete independent feed work.

## Tests

- Test two authors, ownership, controlled moderation, repeated reactions and a rejected self-follow.
- Check feed, search, profile and bookmark payloads for GPA, marks, email, private notes and conversations.
- Verify social attachments cannot enter the library index even if attached to an academic-looking post.
- Put a unique synthetic fact only in a social attachment. Verify no academic search match, answer or citation (T05). Test blocked content and inspect both users' public responses for private task links, report excerpts and contact fields (T10).

## Not in this phase

Groups, direct messages, anonymous posting, community AI replies or multiple course feeds.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] Two students can interact through the single feed and no private field crosses its API boundary.
- [ ] Record which isolation checks ran against live services and which need repeating during integration.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P13 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P13: single community feed and moderation`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P13. Do not begin another phase.
