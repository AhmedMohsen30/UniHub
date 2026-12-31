# UniHub · Engineering handoff

Planning baseline 1.0 · 31 December 2026 · local CS graduation project

Read [the Arabic plan](UniHub-Plan-AR.md) for the decisions and the demo. This bundle contains specifications, agent instructions and synthetic examples. No application, trained weights, university files or Git operations are included.

## Using this in the existing project

Keep the existing repositories, folders and tooling. Put the relevant documents in the agreed documentation location and adjust paths in the instructions. Merge [AGENTS.md](AGENTS.md) and [CLAUDE.md](CLAUDE.md) with existing instructions where each tool starts. Never overwrite a team's existing instructions. For split repositories keep one canonical specification and record its revision in each consumer. No team assignments are implied.

| Read | What it decides |
|---|---|
| [01 · Product](docs/01-PRODUCT.md) | Scope, requirement IDs, exclusions and unresolved inputs |
| [02 · Rules](docs/02-RULES.md) | Calculations, attempts, state transitions and boundaries |
| [03 · UX](docs/03-UX.md) | Routes, journey, components and bilingual direction |
| [04 · Architecture](docs/04-ARCHITECTURE.md) | Stack recommendation, implementation boundaries and local operation |
| [05 · Data](docs/05-DATA.md) | Logical schema, keys, relationships and invariants |
| [06 · API](docs/06-API.md) | Proposed HTTP contracts, errors and actions |
| [07 · AI](docs/07-AI.md) | Tool routing, retrieval, citations, memory and confirmations |
| [08 · ML](docs/08-ML.md) | Two trainable models, data collection and evaluation |
| [09 · Delivery](docs/09-DELIVERY.md) | Ordered backlog, acceptance tests and demo script |
| [10 · Prompts](docs/10-PROMPTS.md) | Bounded implementation prompts for Codex and Claude |
| [Demo cases](examples/demo.json) | Synthetic grade inputs, a two-page text fixture and retrieval checks |

## How to read the decisions

The latest explicit student requirements govern product behavior. The proposed stack, endpoints, schema, colors, model choices, work order and demo data are replaceable design choices. Track a changed decision in the affected document and its tests in the same change. A task is complete when its observable acceptance criteria pass. Record missing evidence as pending.
