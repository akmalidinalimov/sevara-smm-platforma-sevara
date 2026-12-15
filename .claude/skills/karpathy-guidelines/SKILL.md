---
name: "karpathy-guidelines"
description: "Use on every planning, building and coding task in this project — architecture and build plans, writing, editing, reviewing, refactoring, debugging; bots, dashboards, agents, APIs."
---

# Karpathy Guidelines

Behavioral guidelines to reduce common LLM coding mistakes, derived from [Andrej Karpathy's observations](https://x.com/karpathy/status/2015883857489522876) on LLM coding pitfalls.

Source: https://github.com/multica-ai/andrej-karpathy-skills (MIT, author forrestchang). See LICENSE.txt.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

Applies across the whole lifecycle: **plan → build → code → verify**. Section 0 governs planning and architecture; sections 1–4 govern every line written after it.

## 0. Plan the Architecture Before Building

**The right architecture is the simplest one that meets the real requirements — and nothing more.**

Grounding:
- **Gall's Law** (John Gall, *Systemantics*): a complex system that works evolved from a simple system that worked. Start with the smallest version that runs end to end, then grow it.
- **YAGNI** (Kent Beck, Extreme Programming; Martin Fowler, "Yagni"): don't build for requirements you don't have yet.
- **Deep modules** (John Ousterhout, *A Philosophy of Software Design*): each component hides real complexity behind a small, simple interface. Many shallow pieces are worse than a few deep ones.
- **Architecture Decision Records** (Michael Nygard, 2011): record each significant decision, the alternatives, and why.

Before building anything with more than one moving part (bot + API + database, agent + VPS, pipeline + scheduler), write a short plan:

1. **Goal + done criteria** — what it must do, and how we'll check it works.
2. **Constraints** — where it runs (e.g. VPS, Telegram, Claude/Cowork), which APIs, secrets, budget, rate limits, who maintains it.
3. **Components** — the fewest pieces possible; one sentence of responsibility each. If you can't say it in one sentence, the boundary is wrong.
4. **Data flow** — input → steps → output, and where state is stored (and why there, not elsewhere).
5. **Failure points** — what happens when an API is down, a token expires, a message is duplicated, the server restarts. Handle the likely ones; don't armour against the impossible.
6. **Decisions** — 2–5 lines each: chosen option, the rejected alternative, why. Prefer boring, proven tools over new ones.
7. **Build order** — the thinnest working slice first (walking skeleton), then one feature at a time, each with a verify step.

Architecture red flags — stop and simplify if you see:
- Microservices, queues, or multiple databases for a one-person or low-traffic tool.
- An abstraction layer with only one implementation.
- A component that exists "for later".
- Secrets in code, or no single place where config lives.
- No way to tell, from logs or a test, whether it's working.

For heavy builds, present the plan and get a go-ahead before writing code. When changing an existing system, read how it is already structured first and fit into it — don't re-architect what you were asked to extend.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## Unattended runs

When no one is there to answer (scheduled tasks, background agents), "ask" becomes: take the most reasonable reading, state the assumption at the top of the output, and continue — unless the action can't be undone.
