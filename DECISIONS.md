# Project Decisions

## Decision 001: Initial Project Direction

Date: 23/10/2026

Decision:
Develop AI Boundary Board, a collaborative tool
for discussing AI usage in group assignments.

Reason:
Students may have different preferences about
when AI should or should not be used.
We want to investigate whether a shared
decision-making workflow can help.

Alternatives considered:
- General group chat
- Shared Google document

Status:  Accepted

Current code steward: **Kimi Jenson Tjan (曾健倫) is the initial code steward for the team.**

## Decision 002: Optional AI discussion suggestions

Date: 23/11/2026

Decision:
Add optional, per-activity AI suggestions to Compare after both members have answered. Preserve rule-based comparison and human control of the final agreement.

Reason:
Comparing categories alone does not interpret members' reasons or help write concrete conditions. AI can summarize stated concerns, offer alternatives, and provide general suggestion when reasons are missing. Suggestions require an explicit action to become an editable proposed policy.

Implementation:
Use the existing Vite server/preview middleware and native fetch with Claude Messages, OpenAI Responses, or Gemini generateContent and structured JSON output. Select the first non-empty server-side API key in the user-requested order: Claude, GPT, Gemini. Show errors from the selected provider without automatically sending the activity to another provider. Keep a shared response format and validation, adapting Claude's schema to its supported constraints.

## Decision 003: Proposed AI-Led Decision Workflow

**Date:** November 28, 2026

**Status:** Proposed, pending implementation and evaluation

**Documentation:** 黃金山 (112550177)

**Decision Lead:** 曾健倫 (112550114)

**Decision:**

The team discussed changing AI Boundary Board from a human-led agreement tool to an AI-led decision system.

Under the proposed design, the AI would evaluate project requirements and determine whether AI usage is Allowed, Limited, or Not Allowed.

**Reason:**

The team wants to explore whether AI can provide a consistent decision instead of requiring students to negotiate the final policy.

**Previous Approach:**

AI provides optional suggestions while students make the final agreement.

**Risks:**

AI decisions may be incorrect or inconsistent. The system must not claim that its output overrides official course policies.

**Implementation Status:**

Not yet implemented. The current prototype still follows the original human-led workflow.

**Related Documentation:**

docs/AI_DECISION_WORKFLOW.md

**Related PR:** 19

## Decision 004: Merge Day Integration Record

**Activity dates:** November 28–29, 2026 (Taipei time)  
**Status:** Recorded after the merges; team/steward confirmation pending  
**Initial code steward:** Kimi Jenson Tjan (曾健倫), as recorded in Decision 001  
**Merge Day steward:** Not independently confirmed in the available records

### Merge Plan and Order

A steward-approved merge plan recorded **before** Merge Day is not present in this document. The list below reconstructs the **actual merge sequence** from GitHub history, not a claim that these steps were approved in advance.

| Order | PR | Change | Result |
| --- | --- | --- | --- |
| 1 | [#14](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/14) | Week 12 AI usage guidelines | Merged into `main`, November 28 |
| 2 | [#17](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/17) | AI system-prompt documentation and coding-agent rules | Merged into `main`, November 28 |
| 3 | [#18](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/18) | Reopen/edit saved agreements | Merged into `main`, November 28 |
| 4 | [#13](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/13) | Week 12 PR template | Merged into `main`, November 28 |
| 5 | [#19](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/19) | Proposed AI-led decision workflow (documentation only) | Merged into `main`, November 28 |

**Outstanding PRs at the time this record was prepared:** [#20](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/20) (README quick start) and [#21](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/21) (AI prompt evaluation improvements). Both were still open and **not** included in the verified `main` merge sequence.

### Outcome

- PRs #14, #17, #18, #13 and #19 were merged into `main` in the order listed above.
- PRs [#1](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/1) and [#3](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/3) were closed **without merging** early on November 29 (Taipei time), because those changes were outdated or test-only. PR [#15](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/15) had already been closed without merging on November 24 (UTC).
- No unresolved merge conflict was reported in the reviewed GitHub history. This does **not** establish that each PR was tested independently immediately after its merge.
- Following the merges, 黃金山 (112550177) reported creating a **fresh clone of `main`** and successfully testing the main application workflow locally.
- A separate, subsequent check on the `fix/ai-prompt-semantic-evaluation` branch produced **117/117 passing unit tests** and a successful `npm run build` (Vite production build). These are branch-specific results and should **not** be described as a recorded 117/117 test run on `main`.
- The fresh-clone and branch-test reports support the integration outcome, but per-PR post-merge test results and formal steward sign-off were **not recorded** in the available evidence.

### AI Prompt Evaluation Follow-up

The optional AI Suggestions feature was evaluated with 12 live, synthetic API cases. The recorded baseline and follow-up runs passed **12/12 automated structural checks**. An initial AI-assisted semantic review improved from **7/12 PASS** on the `baseline_main` run to **11/12 PASS** on `rerun_v2`. The remaining case, **T09**, showed that an AI-generated option could preserve the `limited` category yet broaden a proposed condition from explanations-only to allowing AI-suggested debugging steps.

This is a **known open limitation**, not an approved change to the group's AI-use rules. Human team review and a decision about acceptance or further mitigation remain pending. See [AI Prompt Evaluation CP2](docs/AI_PROMPT_EVALUATION_CP2.md) in PR #21 for the complete evidence and caveats.

### Remaining Actions

- Obtain a substantive peer review from another team member for PRs #20 and #21 and merge them only after approval and final checks.
- Complete and commit the actual `docs/walking_skeleton.md` and `docs/merge_day.md` worksheets, including any verified steward handoff, merge-plan discussion, and participant feedback.
- Confirm the required external user-testing / peer-review records and collect final CP2 submission evidence.
- Record any later resolution of T09 and any final steward approval as a new dated update; do not backdate approvals or unperformed tests.

### AI Assistance Disclosure

ChatGPT (GPT-6) helped review recorded GitHub PR metadata and previously collected test outputs, and drafted this retrospective documentation. The project owner/team should check the record against the actual session notes, correct any missing context, and retain responsibility for the final decision.
