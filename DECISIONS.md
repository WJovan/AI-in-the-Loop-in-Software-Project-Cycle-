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

## Decision 005: CP2 final integration and evidence status

**Date:** November 29, 2026  
**Status:** Recorded implementation and testing outcome; team/steward verification pending  
**Active members for CP2:** 黃金山 (112550177), 曾健倫 (112550114), 邱建錡 (112550132), as represented in the submitted worksheets. The original four-person team template is not evidence of instructor approval for a smaller team.

**Implementation outcome:** The AI-led decision workflow proposed on November 28 in Decision 003 was implemented by 曾健倫 through [PR #23](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/23), merged November 29. New projects use assignment rules and two students' preferences to generate simulated per-activity policies, quoted evidence, and permitted recommendations via `/api/decisions`. The result may also be `needs_clarification` when rules are missing, ambiguous, or contradictory. Previously saved human-led projects retain their earlier workflow.

**Final merge sequence:** [PR #20](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/20) (safe README setup), [PR #21](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/21) (legacy AI Suggestions prompt and 12-case fixtures), [PR #22](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/22) (Merge Day retrospective) and PR #23 were merged on November 29. Post-merge code inspection showed that the legacy prompt was preserved alongside the new endpoint and the safe `.env` instructions remained in README.

**Recorded final integration checks:** On `main` commit `8cc33f361773c4061950432397dda4dc3b3d4611`, an updated local checkout successfully ran `npm ci` (0 reported audit vulnerabilities), `npm test` (**133/133 PASS**), `npm run build` (PASS), and `npm run dev` (Vite started). The new sample project displayed four rule-consistent AI decisions and successfully exported TXT. These are final integrated results, **not** independent test outcomes after every individual merge and **not** proof of a brand-new clone on November 29.

**Live AI-led evaluation:** Ten fixed synthetic requests D01–D10 to `/api/decisions` each returned HTTP 200 and passed automated format/category checks (10/10). An AI-assisted preliminary review found no obvious policy-rule violations in the ten recorded outputs; all `human_semantic_judgment` fields remain `NOT_REVIEWED`. [Raw requests and outputs](docs/evaluation/baseline_ai_led.json) and [automatic report](docs/evaluation/baseline_ai_led.md) are versioned. One successful run does not establish repeated-run reliability. The historical T09 failure on the **different** `/api/recommendations` endpoint remains separately documented.

**External user testing evidence:** Two external participants from Team 24 reportedly tried the earlier prototype **in person on Monday, November 23, 2026**. Only one supplied a written feedback report ([GitHub Issue #9](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/issues/9)), which describes a working main task, three issues, and one strength. The second participant did not provide separate written feedback; there was no recording, per-person timing or questionnaire. The session predates the new AI-led implementation.

**Verified individual review activity:** 黃金山 (`WJovan`) submitted GitHub **APPROVED** reviews with substantive text on [PR #16](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/16) (November 25; AI Suggestions and fallback behavior) and [PR #17](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/17) (November 28; asked for live prompt-case and before/after evidence). These are **two actual review approvals performed by this member**, separate from Kimi or James approving PRs authored by 黃金山. The repository record supplied so far does not conclusively identify whether these reviews occurred during a formally assigned code-steward rotation; the team should add any real steward handoff record if it exists. PRs #18 (saved-agreement implementation) and #21 (runtime AI prompt changes) are two merged implementation-related PRs by 黃金山, but the course instructor should determine whether prompt-only runtime changes qualify as a second “real code” PR. PR #20 is README documentation, not a code-feature PR.

**Collaboration and remaining evidence gaps:** The Walking Skeleton and Merge Day worksheets are now proposed in this final CP2 documentation PR. The Walking Skeleton notes do not establish a contemporaneous dedicated skeleton PR or a substantive steward comment during its session. The pre-session steward merge plan timestamp, code-steward rotation for every individual, and per-PR post-merge testing are not fully independently documented. Kimi's approval of another person's PR is useful review evidence for that PR, but should not be counted as an approval *performed by its author*. The syllabus lists individual minima (two merged code PRs, two substantive steward approvals, one recorded steward term); an instructor exception for a team of three has not been confirmed.

**Follow-up:** Obtain teammate sign-off on the retrospective worksheets and AI semantic outputs where possible. Reconcile the original individual-contribution minima with the three-member team through the course staff instead of presuming a waiver. Future project work should separately test stability of model decisions, especially evidence that is quoted correctly but interpreted incorrectly.

**AI-use disclosure:** ChatGPT (GPT-6) helped collate this dated evidence and draft the documentation. All acceptance decisions, missing session records and independent human reviews remain the team's responsibility.


## CP3 — AI Decision Prompt Refinement

**Date:** December 2026
**Contributor:** 黃金山
**AI assistance:** ChatGPT
**Branch:** `fix/cp3-ai-decision-clarification`

### Context

CP2 feedback identified insufficient semantic verification and prompt refinement for the main AI-led workflow.

### AI assistance

ChatGPT assisted with designing ten evaluation scenarios, reviewing live AI responses, identifying semantic failures, proposing two prompt refinements, and preparing evaluation documentation.

### Human contribution

The contributor executed the live evaluation scenarios, applied the prompt changes locally, inspected application outputs, and executed automated tests and the production build.

### Evaluation results

- Baseline: 8/10 scenarios passed.
- First refinement: 8/10 scenarios passed.
- Final refinement: 10/10 scenarios passed.
- Automated regression tests: 133/133 passed.
- Production build: successful.

### Accepted decisions

The final prompt uses activity-level policy classification, a structured decision procedure, explicit partial-permission handling, and few-shot examples.

### Rejected alternatives

The first refinement was superseded because it introduced a regression in final report policy classification.

Further prompt changes were deferred after all ten known scenarios passed to avoid unnecessary changes before final submission.

### Limitations

The evaluation used known scenarios, including examples incorporated into the final prompt. The results do not establish general model accuracy. Independent human review and external user testing remain pending.

### Evidence

- `docs/CP3_AI_DECISION_EVALUATION.md`
- `docs/AI_SYSTEM_PROMPT.md`
- `PROMPT_CARD.md`
- `server/ai.js`

## CP3 - AI Reliability Improvement and Unseen Evaluation

- Date: 2026-12-16
- Human contributor: 黃金山
- Branch: fix/cp3-ai-reliability
- AI assistance: ChatGPT

### Problem

Intermittent Gemini API failures required repeated manual generation during live evaluation.

### Accepted Changes

- Maximum of three upstream attempts.
- Exponential retry backoff.
- Automatic recovery from transient HTTP errors and network failures.
- Retry-After handling with bounded waiting.
- Request timeout and cancellation verification.
- Backend reliability logging.
- Six additional automated regression tests.

### Rejected Approaches

- Unlimited automatic retries.
- Automatic retries for quota errors.
- Further prompt modification after unseen evaluation.
- Treating successful generation as proof of semantic correctness.

### Verification

- Automated regression tests: 139/139 passed.
- Production build: successful.
- Known-case semantic evaluation: 10/10 passed.
- Unseen semantic evaluation: 9/10 passed.
- Live Generate success rate: 14/15.
- Automatic recovery: 3/4 disrupted requests.

### Human Review and AI Assistance

ChatGPT assisted with implementation suggestions, test design, failure analysis, and documentation.

The human contributor executed the application, performed live evaluation, inspected generated decisions, collected terminal logs, and ran regression tests.

### Remaining Limitations

- Internal evaluation with a limited number of scenarios.
- Independent human review and peer approval remain pending.
- Ambiguous policy boundaries remain a semantic limitation.
- Automatic retry cannot guarantee provider availability.
- Final timeout hardening was verified through automated tests rather than additional live experiments.

### Evidence

- docs/CP3_AI_DECISION_EVALUATION.md
- docs/CP3_UNSEEN_EVALUATION.md
- docs/CP3_AI_RELIABILITY.md
- docs/evaluation/cp3/unseen-evaluation-results.csv
- docs/evaluation/cp3/live-reliability-results.txt
- docs/evaluation/cp3/automated-test-summary.txt

## CP3 - Prompt Card Rewrite (PR #26)

- Date: 2026-12-17
- Contributor: 黃金山
- AI tool/model: ChatGPT (GPT-6.2)
- Related PR: #26
- Implementation reference: bb5f2d6

### What we asked the AI to do

Rewrite PROMPT_CARD.md according to the latest peer review feedback.
Make the AI-led decision workflow the primary subject, preserve the
legacy agreement workflow separately, and align the documentation
with the current backend, frontend, and recorded evaluation evidence.

### What the AI produced

ChatGPT inspected repository source files and evaluation records,
then drafted a complete replacement for PROMPT_CARD.md using the
eight-section structure requested by the reviewer.

The draft covers the runtime decision procedure, six few-shot
examples, input and output contracts, DecisionBoard behavior,
retry and cancellation handling, evaluation evidence, limitations,
and maintenance instructions.

### Human contribution and decisions

The contributor applied the documentation rewrite locally and
checked the resulting section structure, encoding, Git diff,
and working tree status.

A full rewrite was selected instead of another appended section
because the previous organization no longer reflected the primary
AI-led workflow.

No runtime code, prompts, test cases, or evaluation results were
changed.

### Gap between intention and output

The initial AI-generated draft described the legacy missing-reason
handling ambiguously. A subsequent source comparison identified
that the questions list is emptied when both reasons are missing.
The documentation was corrected accordingly.

Repeated discussion of the U10 failure was also reduced.

The documentation does not introduce new live evaluation results
or claim independent human validation. Final peer approval of
this documentation revision remains pending.

### Evidence

- PROMPT_CARD.md
- server/ai.js
- src/DecisionBoard.jsx
- src/App.jsx
- docs/CP3_AI_DECISION_EVALUATION.md
- docs/CP3_UNSEEN_EVALUATION.md
- docs/CP3_AI_RELIABILITY.md
