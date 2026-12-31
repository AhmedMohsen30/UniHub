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

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Build

1. Implement public profile and feed projections with only display fields. Store posts, replies, reactors, follows, bookmarks, hashtag indexes and social attachments separately from private learning content.
2. Support attributed posting, own edits and deletion, comments and replies, reactions, follow/unfollow, keyword and hashtag search, saved items and pagination. Make follow and save retries idempotent.
3. Build a bilingual feed and minimal public profile with navigation back to the selected post. Keep private data out of network responses as well as visible cards.
4. Restrict moderation, blocking and removal of other authors' content to Super Admin. Keep moderation events and remove blocked content from results consistently.

## Tests

- Test two authors, ownership, controlled moderation, repeated reactions and a rejected self-follow.
- Check feed, search, profile and bookmark payloads for GPA, marks, email, private notes and conversations.
- Verify social attachments cannot enter the library index even if attached to an academic-looking post.

## Not in this phase

Groups, direct messages, anonymous posting, community AI replies or multiple course feeds.

## Done when

- [ ] Two students can interact through the single feed and no private field crosses its API boundary.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P13 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P13: single community feed and moderation`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P13. Do not begin another phase.
