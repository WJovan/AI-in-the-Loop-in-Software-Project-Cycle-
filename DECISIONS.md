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

## CP3 - Cross-Device Shared Projects: Design and Server Side

- Date: 2026-12-17 to 2026-12-18
- Contributor: James
- AI tool/model: Claude Code with Claude Opus 5.5 (`claude-opus-5-5`); the task description was prepared with Codex (model version not recorded)
- Branch: `feat/cross-device-synchronization`
- Related PR: [#28](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/28)
- Report: `docs/CP3_CROSS_DEVICE_INTEGRATION.md`

### What we asked the AI to do

Plan and build cross-device collaboration for AI-led projects. Member A creates a shared project and member B joins it from another device; each member enters only their own preferences, and both see the same comparison, AI decisions and TXT export. The task description, which is not stored in this repository, set the approach: a REST API served by the existing Vite development and preview servers, polling for changes, and storage in server memory. It also required keeping single-device and older projects working, stopping concurrent changes from overwriting each other, avoiding outdated or duplicate AI requests, keeping the existing AI decision format, leaving environment settings and API keys unchanged, adding regression tests, and changing existing tests only with James's permission.

### What the AI produced

Claude Code drafted a written plan with the details below; the plan is not stored in this repository. This entry covers the design and the server side, which Claude Code then built: `server/sessions.js` keeps shared projects in memory, `server/sessionHandler.js` serves the `/api/sessions` routes, `vite.config.js` adds these routes to `npm run dev` and `npm run preview`, and `server/sessions.test.js` adds 22 tests. Claude Code also wrote the report and this entry, and ran the automated tests, production build, smoke test and mutation check for the server side that the report describes.

### Human contribution and decisions

James set the approach and the requirements in the task description and approved Claude Code's plan on 2026-12-17, before any code was written. He decided that only member A edits the assignment rules and the list of activities, and that each member sees the other's answers as soon as they are saved. He also reviewed the report and asked for changes to it.

### Accepted decisions

- Devices ask the server for changes about once per second, and the server answers 204 when nothing has changed, so each member sees the other's changes without reloading.
- Shared projects are kept in the memory of the Node process that runs `npm run dev` or `npm run preview`. A project is deleted after 12 hours without requests, and at most 50 can be open at once.
- Member B joins once with an 8-character invite code that is valid for 1 hour. Each member is identified by a random token, of which the server stores only a SHA-256 hash. After 10 wrong codes from one network address, joining from that address is refused until 10 minutes after the first wrong code.
- Each request saves one change. The assignment rules and each member's answer for each activity have their own revision number, so a change based on an outdated version is rejected with HTTP 409 instead of overwriting a newer one.
- Only member A edits the assignment rules and activities, and each member edits only their own answers. The server identifies the member from the token, not from the request data.
- AI decisions are cleared in the same situations as in the single-device workflow, and one decision runs at a time per project, so outdated or duplicate requests are avoided. These server functions were tested before any HTTP route used them; the route was added with shared AI decisions (see the entry "CP3 - Cross-Device Shared Projects: AI Decisions and TXT Export").

### Rejected alternatives

- WebSockets or server-sent events: changes would arrive instantly, but they add more moving parts than a two-person tool needs.
- A database or files: projects would survive a restart, which classroom demos and tests do not need.
- User accounts and passwords: out of scope for this course project.
- Sending the whole project from each device: the last upload would erase the other member's answers.
- Hiding answers until both members have answered: answers would be more independent, but James preferred immediate visibility.
- Letting each device call the existing `/api/decisions` endpoint: only the device that asked would receive the result, and two devices asking at once would duplicate the model call.

### Gap between intention and output

- A few details were chosen during implementation rather than in the approved plan: the numbers in the join limit (10 wrong codes, 10 minutes) and the 2-minute limit after which an AI decision counts as stuck. James reviewed them on 2026-12-19.
- The server refuses requests larger than 16 KB, so assignment rules longer than about 5,400 Chinese characters cannot be saved, although the page allows 8,000 characters. This was found after the server side was built and was fixed later (see the entry "CP3 - Cross-Device Shared Projects: Request Size Limit and Test on Two Devices").
- Shared AI decisions could not be requested at this point, because no route exposed the server functions; the route was added later.
- All shared projects are lost when the server process stops or restarts.
- The checks used simulated data and scripted requests on one computer, and no live AI call was made at this point. A team member (GitHub: WJovan) later reviewed the pull request and requested changes, which the later entries address; approval of the pull request is pending.

### Evidence

- docs/CP3_CROSS_DEVICE_INTEGRATION.md
- server/sessions.js
- server/sessionHandler.js
- server/sessions.test.js
- vite.config.js

## CP3 - Cross-Device Shared Projects: Keeping Unsaved Edits, Step and Activity When a Page Reloads

- Date: 2026-12-18
- Contributor: James
- AI tool/model: Claude Code with Claude Opus 5.5 (`claude-opus-5-5`)
- Branch: `feat/cross-device-synchronization`
- Related PR: [#28](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/28)
- Report: `docs/CP3_CROSS_DEVICE_INTEGRATION.md`, section "Page reloads"

### What we asked the AI to do

James tested a shared project on two devices with `npm run dev`, with member B on an iPad mini, using a version of the app that also contained unfinished work on shared AI decisions. When B's Wi-Fi was turned off and on again, B's browser page reloaded and showed Project setup instead of the step of the app B had been working on (the app's menu has four steps: Project setup, Preferences, Compare and Agreement), and the answers B had given offline were gone. AI decisions could not be requested, and the page did not say why. James asked Claude Code why this happened. After Claude Code explained the causes and proposed changes, he asked it to make them as a correction to the shared-project pages, to be committed before the work on shared AI decisions.

### What the AI produced

Claude Code reproduced the problem on one computer, with a relay program standing in for B's Wi-Fi, and found three causes: Vite's development client reloads the page once the connection to the server returns; unsaved edits were kept only in the page's memory, and the current step and activity only in its React state; and the Agreement step, where AI decisions are requested, stays locked until both members have answered every activity, without any message saying so. It then changed `src/sharedClient.js` to keep unsaved edits in the tab's `sessionStorage` and send them after a reload, `src/App.jsx` to return a reloaded page to its step and activity and to show on the Compare page how many activities each member still has to answer, and `src/SessionPanel.jsx` to say in the offline notice what a reload keeps. It added `src/sharedClientReload.test.js` (6 tests) and `src/sharedProjectReload.test.js` (4 tests), updated the report, wrote this entry and ran the checks that the report lists for page reloads.

### Human contribution and decisions

James found the problem in his own test on two devices, described what he saw and asked for the fix after Claude Code explained the causes. He decided that the fix is committed before the work on shared AI decisions, and he reviewed the changes before they were committed.

### Accepted decisions

- Unsaved edits are kept in the tab's `sessionStorage` together with the project's `sessionId` and the member's seat. A reloaded page sends them after its first successful read, each against the revision it started from, so an item changed elsewhere in the meantime becomes a conflict instead of being overwritten.
- A value that was still being sent when the page reloaded is treated like a save whose reply was lost, so finding it on the server is not reported as a conflict.
- Kept edits are restored only for the same project and member and only if they are valid edits for that member. They are removed once saved, when the member leaves and when the project is no longer available.
- A reloaded page returns to the step it showed and to the position of the activity being answered. If the list of activities has become shorter than that position, the page shows the last activity.
- While answers are missing, the Compare page says that "View AI decisions" becomes available once both members have answered every activity, and how many activities each member still has to answer.

### Rejected alternatives

- Turning off the automatic reload of `npm run dev`: it would not prevent reloads by the member or the browser, and it would change the development server for the whole app.
- Keeping unsaved edits in `localStorage`: they would survive closing the tab, but a closed tab also loses the membership, so they could never be sent, and `localStorage` is shared by all tabs of a browser.

### Gap between intention and output

- Claude Code checked the changes with automated tests, a mutation check and a reload check in one browser on one computer. James later tested them on two devices (see the entry "CP3 - Cross-Device Shared Projects: Request Size Limit and Test on Two Devices").
- Closing the tab still loses unsaved edits, together with the membership.
- With `npm run dev`, the page still reloads itself when the connection returns; it now keeps the step, the activity and the unsaved edits.
- The page remembers the position of the activity being answered, not the activity itself, so removing an earlier activity moves the page to the following one.
- The wording of the new messages was chosen by Claude Code and reviewed by James.

### Evidence

- docs/CP3_CROSS_DEVICE_INTEGRATION.md
- src/sharedClient.js
- src/App.jsx
- src/SessionPanel.jsx
- src/sharedClientReload.test.js
- src/sharedProjectReload.test.js

## CP3 - Cross-Device Shared Projects: AI Decisions and TXT Export

- Date: 2026-12-18
- Contributor: James
- AI tool/model: Claude Code with Claude Opus 5.5 (`claude-opus-5-5`)
- Branch: `feat/cross-device-synchronization`
- Related PR: [#28](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/28)
- Report: `docs/CP3_CROSS_DEVICE_INTEGRATION.md`

### What we asked the AI to do

Make AI decisions and the TXT export work in shared projects, following the plan that James approved on 2026-12-17 (see the entry "CP3 - Cross-Device Shared Projects: Design and Server Side" above). Either member asks for an activity's AI decision, the server prepares it once from its own copy of the project, both members see the same result or error, and both can export the same TXT file. The request also required keeping the single-device decision board and the existing AI endpoints working as before, keeping the prompt and output format, leaving `server/ai.test.js` unchanged unless James agreed otherwise, and updating `PROMPT_CARD.md` and `docs/AI_SYSTEM_PROMPT.md` together.

### What the AI produced

Claude Code moved the provider calls, retries and output checks in `server/ai.js` into a new function, `createAIService`, which the existing endpoint handler now calls. It added the decision route to `server/sessionHandler.js`, with a small change to `startDecision` in `server/sessions.js`, and connected the route to the AI provider settings in `vite.config.js`. On the page side, it added `requestDecision` and `prepareExport` to `src/sharedClient.js`, a shared mode to `src/DecisionBoard.jsx`, and the export from the server's version to `src/App.jsx`. It wrote four test files (`server/aiService.test.js`, `server/sharedDecisions.test.js`, `src/sharedClientDecisions.test.js` and `src/sharedProjectDecisions.test.js`), updated `PROMPT_CARD.md`, `docs/AI_SYSTEM_PROMPT.md` and the report, and ran the checks that the report describes.

### Human contribution and decisions

James approved the plan for this work on 2026-12-17. The plan included answering a decision request at once and preparing the decision in the background, letting both members' requests for the same decision share one model call, discarding results for changed inputs, and the checks before the export. On 2026-12-18 he asked Claude Code to carry it out, and on 2026-12-19 he reviewed the details listed under "Gap between intention and output".

### Accepted decisions

- The server answers a decision request with HTTP 202 at once and prepares the decision in the background, so the decision does not depend on the connection of the member who asked. Both members receive the result or the error through polling.
- The server builds the model input from its own copy of the project, with the same fields as `/api/decisions`. A request names only the activity, so the decision always uses the answers saved on the server.
- Shared projects use the same provider code as `/api/decisions` through `createAIService`, so the prompt, output checks, retries and time limit are the same.
- A result is saved only if the activity's inputs are unchanged and the project still exists, and changed inputs cancel the running model call.
- The TXT export is written from the latest version on the server, after the member's pending edits are saved, and only when no decision is being prepared and every activity has one.

### Rejected alternatives

- Letting each device call `/api/decisions`: only the device that asked would receive the result, and two devices asking at once would duplicate the model call.
- Keeping the decision request open until the model answers: the decision would end if the member who asked lost the connection or closed the page.
- Exporting the project shown on screen: a page that has not yet received the other member's latest change would export an outdated version.

### Gap between intention and output

- Some details were chosen during implementation rather than in the approved plan; James reviewed them on 2026-12-19. A request for an activity that already has a decision starts nothing. Without an API key, the request is accepted and the "not configured" message appears on both members' pages as that activity's error; the plan expected an HTTP 503 reply. The page saves pending edits before asking for a decision. The server log marks every cancelled decision with the reason `project_changed`. A refused export shows its reason only briefly. A failed decision's error is hidden as soon as a member asks for that decision again.
- Moving the provider code into `createAIService` changed `server/ai.js`, a file maintained mainly by a team member (GitHub: WJovan). Its existing tests in `server/ai.test.js` passed without modification. This change was not yet part of the pull request when WJovan reviewed it.
- Claude Code removed the check that hides a failed decision's error during a new request, without giving a reason. It noticed this before the checks were finished, restored the check and added a page test for it.
- The mutation check, in which faults are added on purpose to confirm that the tests notice them, found that some faults made `npm test` wait forever instead of failing. Each test and subtest in the four new test files now has a time limit of at most 20 seconds, and the final mutation check detected all 27 faults without any other limit.
- The entry on the server side noted that shared AI decisions could not be requested yet; this change adds that route.
- The checks by Claude Code used simulated AI responses, scripted requests without an API key and a simulated browser page, all on one computer, without a live AI call. James later tested shared decisions on two devices with Gemini (see the entry "CP3 - Cross-Device Shared Projects: Request Size Limit and Test on Two Devices").

### Evidence

- docs/CP3_CROSS_DEVICE_INTEGRATION.md
- PROMPT_CARD.md
- docs/AI_SYSTEM_PROMPT.md
- server/ai.js
- server/sessions.js
- server/sessionHandler.js
- vite.config.js
- src/sharedClient.js
- src/DecisionBoard.jsx
- src/App.jsx
- server/aiService.test.js
- server/sharedDecisions.test.js
- src/sharedClientDecisions.test.js
- src/sharedProjectDecisions.test.js

## CP3 - Comparison filters and quick editing

- Date: 2026-12-20
- Tool: ChatGPT (Codex, GPT-6)
- Request: Filter activities, summarize agreement, distinguish category differences and jump to the selected activity for editing.
- Output: Compare UI in src/App.jsx, scoped styles in src/comparison.css and regression coverage in src/comparison.test.js.
- Design choice: Kim selected all four features. Rates use completed pairs across the project. Major means Allowed versus Not Allowed, while Moderate covers differences involving Limited. These labels describe categories only. Human review is pending.
- Gap: 280 tests and the production build passed in an isolated copy. A separate simulated two-client check covered live filter updates and edit permissions. No physical device study or user validation of the labels yet.

## CP3 - Cross-Device Shared Projects: Request Size Limit and Test on Two Devices

- Date: 2026-12-19
- Contributor: James
- AI tool/model: Claude Code with Claude Opus 5.5 (`claude-opus-5-5`)
- Branch: `feat/cross-device-synchronization`
- Related PR: [#28](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/28)
- Report: `docs/CP3_CROSS_DEVICE_INTEGRATION.md`, sections "Request size" and "Test on two devices"

### What we asked the AI to do

A team member (GitHub: WJovan) reviewed the pull request and asked for three things: a test of the cross-device feature on two physical devices, an answer on whether shared AI decisions and the TXT export would be finished before the final CP3 submission, and aligning the server's 16 KB request limit with the 8,000 characters that the page allows for the assignment rules. James asked Claude Code to check whether each point was valid and how to address it, without changing code. After Claude Code's answer, James tested the shared-project pages on two devices and reported that the checks Claude Code had listed all worked. He then asked Claude Code to record that test, to leave shared AI decisions and the TXT export as they were, since they were already built although not yet part of the version he had tested, to fix the size limit in the way it found suitable without special handling for Chinese text, and to update the statements in the report and in this file that said these points were not done.

### What the AI produced

Claude Code confirmed the size-limit point against the code: the server refused every request over 16 KB, while assignment rules of 8,000 characters can take about 24 KB in JSON when written in Chinese. It changed `server/sessionHandler.js` so that changes (`PATCH`) may be up to 64 KB while other requests keep the 16 KB limit, added `server/sessionRequestSize.test.js` (4 tests), recorded James's test on two devices in the report, updated the statements in the report and in this file that said these points were not done, and ran the checks listed in the report.

### Human contribution and decisions

James read the review, confirmed Claude Code's answer to it, ran the test on two devices and reported its results. He later repeated the test with the complete version, including shared AI decisions with Gemini (`gemini-3.5-flash-lite`), the TXT export, the note about missing assignment rules (see the entry "CP3 - Cross-Device Shared Projects: Note About Missing Assignment Rules") and the single-device workflow, and reported that every check passed. He also reviewed the implementation details listed in the earlier entries. Both tests used Chrome on Windows 11 and Chrome on an iPad, with `npm run dev`. He decided that shared AI decisions and the TXT export need no further change for the review, and that the size limit does not need special attention to Chinese text because the demo does not use long Chinese rules.

### Accepted decisions

- A change may be up to 64 KB. In JSON one character takes at most 6 bytes, so assignment rules of any 8,000 characters fit, and the store still limits the rules to 8,000 characters.
- Creating and joining a project and asking for an AI decision keep the 16 KB limit, because they send only short data.
- The existing test that refuses a request over 16 KB was left unchanged; it sends a request to create a project.

### Rejected alternatives

- One 64 KB limit for every request: only changes can be that large.
- Limiting the rules by their size in bytes on the page: the number of characters allowed would depend on the text.

### Gap between intention and output

- Both tests on two devices are recorded as James reported them. The model's raw responses were not recorded.
- Only Gemini with `gemini-3.5-flash-lite` was used in a live test.

### Evidence

- docs/CP3_CROSS_DEVICE_INTEGRATION.md
- server/sessionHandler.js
- server/sessionRequestSize.test.js

## CP3 - Assignment rules in Project setup (F1, #29)

- Date: 2026-12-20
- Tool: ChatGPT (Codex, GPT-6)
- Request: Explain the rules requirement early while allowing students to compare preferences without rules.
- Output: Updated src/App.jsx and src/styles.css with a counter, status and a warning on leaving setup. Added src/assignmentRules.test.js and the acknowledgement step in eight existing scenarios.
- Decision: Kim chose the flexible flow and approved the test updates. Only the project owner can change rules on shared projects. Existing assertions are preserved. Code review is pending.
- Gap: A nonblank field does not establish that a policy is clear. The build and 280 automated tests passed on the isolated change. Session 2 still needs to check whether students understand the warning without help.

## CP3 - Cross-Device Shared Projects: Note About Missing Assignment Rules

- Date: 2026-12-19
- Contributor: James
- AI tool/model: Claude Code with Claude Opus 5.5 (`claude-opus-5-5`)
- Branch: `feat/cross-device-synchronization`
- Related PR: [#28](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/28)
- Report: `docs/CP3_CROSS_DEVICE_INTEGRATION.md`, sections "Shared-project pages" and "Rules note tests"

### What we asked the AI to do

James answered every activity as both members of a shared project, but "Get AI decision" on the Agreement page still could not be used. He asked Claude Code to find out why, and then to add a suitable note without adding much explanatory text.

### What the AI produced

Claude Code reproduced the problem in a copy of the app without an API key. A shared project starts without assignment rules, only member A can enter them, and "Get AI decision" stays disabled while they are empty. The only sign was a short line on the Agreement page, which also told member B to enter the rules although member B cannot. The server log from James's test contained no decision request, which matched this cause. Claude Code then added one sentence for each member, shown on the Compare and Agreement pages while the rules are empty (`src/App.jsx`, `src/DecisionBoard.jsx`, a margin in `src/styles.css`), added `src/sharedProjectRules.test.js` (2 tests), and ran the checks listed in the report.

### Human contribution and decisions

James found the problem in his own test, asked for the cause, and asked for the note to stay short.

### Accepted decisions

- Member A reads "Enter the assignment rules in Project setup to request AI decisions." Member B reads that AI decisions can be requested once member A enters the rules in Project setup.
- The note appears on the Compare page as well, so the members learn about the missing rules before opening the Agreement page.
- Projects on one device keep their earlier note, and the existing Compare page note about missing answers is unchanged.

### Rejected alternatives

- Asking for the rules when a shared project is started: member A may not have the rules at hand yet, and the setup panel would change.

### Gap between intention and output

- Claude Code checked the note with automated tests and in one browser tab on one computer; James later checked it on two devices.

### Evidence

- docs/CP3_CROSS_DEVICE_INTEGRATION.md
- src/App.jsx
- src/DecisionBoard.jsx
- src/styles.css
- src/sharedProjectRules.test.js

## CP3 - User Testing Report

- Date: 2026-12-19
- Contributor: James
- AI tool/model: Claude Code with Claude Opus 5.5 (`claude-opus-5-5`)
- Branch: `docs/user-testing-1`
- Related PR: [#29](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/29)
- Report: `docs/CP3_USER_TESTING.md`

### What we asked the AI to do

We gave Claude Code the results of a user test held on 2026-12-19 with two students from outside the team, written in Chinese: the objectives, the participants, what the pair could and could not do without help, three findings and one limitation. We asked it to organize these results into a test report. On 2026-12-20 we added an estimated comparison with the same pair's earlier discussion without the app, three fewer exchanges and about 10% less collaboration time, and asked for it to be added to the report. We also answered Claude Code's questions about the test date, the version tested, the devices, the AI model, and how the comparison was obtained and should be read.

### What the AI produced

Claude Code organized these results into `docs/CP3_USER_TESTING.md`, laid out like the other CP3 reports. It compared the results with the four thresholds of the evaluation plan in `README.md`, numbered the problems and comments as findings F1 to F5, and listed limitations of the session that the results did not mention, such as the number of participants and the missing questionnaire. For F1, F2 and F5 it added how the tested version behaves, which it found by reading that version's code. For the comparison, it wrote the two readings we asked for: a more efficient discussion, or AI decisions replacing part of the discussion.

### Human contribution and decisions

We planned, ran and observed the session and supplied every result, finding and estimate in the report. In the current AI-led agreement workflow, members cannot directly edit AI decisions (F5). We left this limitation in place because there was too little time to change the workflow before the final presentation. We judged F1 to F4 minor and planned no changes for them. We also chose to report the comparison with both readings.

### Gap between intention and output

- The report is based on the results as we described them. No notes taken during the session, recordings or questionnaire answers were available to Claude Code.
- Claude Code matched our wording to the app's labels, for example "AI suggestion" to "Get AI decision".
- The descriptions of the app's behavior come from reading the code of the tested version after the session and were not checked with the participants.
- The comparison is an estimate from one pair, and the discussion without the app came first.

### Evidence

- docs/CP3_USER_TESTING.md

## CP3 - Export guidance (session 1, F2)

- Date: 2026-12-20
- Tool: ChatGPT (Codex, GPT-6)
- Request: Address the unclear disabled TXT export reported in #29 in a separate PR.
- Output: Codex added a live count, progress bar and missing activity names in src/DecisionBoard.jsx and render checks in src/exportProgress.test.js.
- Review: Proposed for human review. The count and export condition use the same rows to avoid stale progress. A clarification result still counts as a result, without implying approval.
- Gap: 280 automated tests and the production build passed in a temporary copy. Whether students can now export without help still needs session 2 observation.

## CP3 - Independent category review of U01–U10

- Date: 2026-12-23
- Human decision lead and reviewer: Kimi (KimiJT).
- AI assistance: ChatGPT (Codex) presented the cases one at a time, recorded Kimi’s classifications and reasons, compared them with the saved model categories and drafted the [Section 3.2.4 report](docs/CP3-3.2.4.md) and this entry.
- Request: Complete the independent review prepared in #35 and preserve the initial answers separately from the later assessment. The review took place in chat. Kimi knew the prior aggregate score, but the facilitator withheld individual model outputs and reference labels during classification.
- Decision: Keep [initial classifications](docs/evaluation/cp3/CP3-initial.csv) unchanged. Kimi accepted the model category for U04 after disclosure, rejected U06 and U08, and confirmed the seven matching cases together using the original reasons. Replacing U04 in the initial record would erase the distinction between initial agreement (7/10) and [subsequent acceptance](docs/evaluation/cp3/CP3-category-review.csv) (8/10).
- Verification: Matched all ten IDs, activities and recorded categories to the original evaluation CSV. Confirmed that all initial fields carry over to the assessment and recalculated both totals.
- Limits: This completes the category review described in the earlier worksheet record below. One internal reviewer assessed categories only. Neither rate measures model accuracy. External Session 2 remains separate and unconfirmed.

## CP3 - A2 review worksheet and Session 2 protocol

- Date: 2026-12-20
- Tool: ChatGPT (Codex, GPT-6)
- Request: Prepare the Session 2 protocol and replace provisional CP2 cases in PR #35 with the ten CP3 cases held out of prompt refinement.
- Output: docs/evaluation/A2-Evaluation.html and docs/CP3_USER_TESTING_SESSION_2.md. Session 2 covers seven tasks, help received, clarity and feedback. Earlier work corrected how the two clarity ratings are read.
- Decision: Use U01–U10 from docs/evaluation/cp3/unseen-case-details.md. Include the student statement for U06. Exclude reference labels, prior judgments, model categories and scores from the distributed HTML. The reviewer submits classifications and reasons before the facilitator supplies only ID and Actual from unseen-evaluation-results.csv for a separate category assessment.
- Verification: Matched all ten activities and IDs to the CSV and extracted the rules from the case details. Synthetic browser checks covered initial locking, exports, rejection of the full CSV, isolation from earlier review data, session notes and clarity ratings.
- Limitations: The published responses are summaries. Only category judgments can be assessed from the supplied data. Browser storage and the lock cannot enforce procedural blinding. Human review and Session 2 remain pending.

## CP3 - Final Documentation Handoff

- Date: 2026-12-21
- Human lead: 黃金山 (WJovan)
- AI tool/model: ChatGPT (GPT-6.2)
- Branch: docs/cp3-final-handoff
- Related PR: #36

### 1. What we asked the AI to do

Review the repository documentation after the final presentation and prepare a documentation-only CP3 handoff. Identify outdated instructions, summarize existing evaluation evidence, correct team member information, and preserve the distinction between verified results and pending evaluation activities.

### 2. What the AI produced

The AI reviewed the existing documentation and proposed PowerShell scripts to update:

- README.md: current project description, shared-project instructions, storage limitations, active team members, and CP3 evidence references.
- CLAUDE.md: current architecture, implementation boundaries, primary and legacy AI prompts, and shared-project handling.
- CONTRIBUTORS.md: active contributor identities and selected contributions supported by repository history.
- DECISIONS.md: documentation of this AI-assisted handoff.

The AI recommended retaining PROMPT_CARD.md because it already documents the primary AI-led workflow and shared-project integration.

### 3. What we accepted, modified, or rejected, and why

The human lead applied the documentation changes locally and inspected the resulting Git diffs.

The human lead corrected the mapping of the James and Kimi nicknames to their student IDs. The team member names were aligned with the final presentation poster.

Historical CP2 evidence and CP3 evaluation results were retained rather than replaced with newer smoke-test results.

The handoff was restricted to documentation. No new runtime features, prompt changes, or test modifications were included.

The contribution summary remains subject to teammate review.

### 4. Gap between intention and output

The initial AI-generated script used an incorrect Unicode character for one team member's name. A later draft also reversed two members' nicknames. These issues required correction.

One multiline replacement in CLAUDE.md did not apply as intended. The AI proposed a targeted regular-expression replacement and additional diff verification.

The second external user testing session and independent human evaluation were not confirmed at the time of drafting. Preparation materials were not presented as completed evaluation evidence.

Instructor confirmation regarding the three-member submission was still pending.

### Human decision and rationale

Prioritize accurate documentation and reproducible handoff over adding features after the final presentation.

Preserve the existing implementation and historical evidence. Do not report unverified evaluation outcomes or claim instructor approval that has not been received.

Final regression testing and non-author PR review are required before merging this documentation handoff.

### Final verification (2026-12-21)

- Automated regression tests: 282/282 passed.
- Failed, cancelled, skipped, and todo tests: 0.
- Test duration: 4892.246 ms.
- Production build: successful in 3.62 seconds.
- Git diff check: passed.
- Only documentation files were modified.
- No runtime prompts, application source code, or tests were changed.
- No additional live provider evaluation was performed.
- Non-author PR review remains pending.

## CP3 - Final Documentation Review Revision (PR #36)

- Date: 2026-12-23
- Human lead: WJovan
- Reviewer: james-0520
- AI tool/model: ChatGPT (GPT-6.2)
- Related PR: #36

### 1. What we asked the AI to do

Help address the peer review feedback on the final documentation.

### 2. What the AI produced

Suggested documentation changes to CONTRIBUTORS.md, README.md, and DECISIONS.md, including contribution references, Node.js requirements, and Windows troubleshooting instructions.

### 3. What we accepted, modified, or rejected

All six requested documentation changes were accepted. The human contributor applied the changes locally, inspected the Git diff, and ran automated tests and the production build.

### 4. Verification and remaining gaps

- Node.js version: v26.13.0.
- Automated tests: 282/282 passed, zero failures.
- Test duration: 3606.8077 ms.
- Production build: successful in 2.90 seconds.
- No application source code, runtime prompts, or test files were changed.
- No additional live AI evaluation was performed.
- The Windows troubleshooting workaround has not been independently verified on the affected Node.js version.
- Final peer approval and code steward verification remain pending.

## CP3 - Code steward verification for PR #36

- Date: 2026-12-23
- Designated code steward: Kimi (KimiJT). Author: Jovan (WJovan). Non-author reviewer: James (james-0520).
- Scope: [PR #36](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/36), [reviewed revision](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/commit/efb33ca781442f90064866885c915f86d68fa5a1) against [demonstrated main](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/commit/78356f2642aa83fca03bd5e2cd62f40b850f3538).
- Steward responsibilities: check the AI disclosure against the diff, confirm substantive non-author review and follow-up, verify the handoff claims, and record limits before merge.

### Review and decision

James [requested six corrections](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/36#pullrequestreview-6458561529). Jovan [responded](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/36#issuecomment-7961005458) and James [formally approved the revision](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/36#pullrequestreview-6473665445). This supersedes the earlier pending peer review status. CONTRIBUTORS.md attributes #16 to James, #23 to Kimi and #18 to Jovan. README.md specifies Node.js 22 or later and gives a PowerShell workaround for test file patterns. The handoff record identifies PR #36.

The PR disclosure describes the AI-assisted drafting and human corrections. The diff covers only README.md, CLAUDE.md, CONTRIBUTORS.md and DECISIONS.md. It preserves the demonstrated implementation, runtime prompts, tests and historical results. Keep the evidence from earlier evaluations separate from regression checks. Session 2 and the independent review worksheet document preparation only.

### Verification and limits

- At Kimi's request, ChatGPT (Codex) compared the documentation, review history and CP3 report, ran the checks below and drafted this record. The checks are tool-assisted and do not constitute a separate human approval.
- An isolated Linux workspace used source, tests, build files and the lockfile fetched at the reviewed revision and verified against GitHub blob IDs. Node.js v24.24.0 and npm 11.21.3. Dependency installation succeeded. Git diff whitespace check passed for the four documents. All 26 distinct relative file targets in the three handoff guides resolved.
- `npm test` passed 282/282 with zero failures, cancellations or skips (2.58 s). Parallel Vite instances reported port 24678 in use. A serial rerun with `node --test --test-concurrency=1 src/*.test.js server/*.test.js` passed 282/282 without that warning (12.94 s).
- `npm run build` passed in 1.85 s. The production preview showed the setup warning, preferences, comparison filters and incomplete export status. Two isolated Chromium contexts synchronized an assignment-rule edit on one host.
- No new live AI calls, physical-device tests or participant sessions were conducted. James reported a successful Windows test run. The affected Windows wildcard failure and workaround were not independently reproduced.

## CP3 - Code Steward and Peer Review Record

- Date recorded: 2026-12-23
- Human lead: WJovan
- AI tool/model: ChatGPT (GPT-6.2)

### Team arrangement

According to the human lead, Jovan and James agreed from the beginning of the project to review each other's pull requests and share code stewardship responsibilities.

Kimi was recorded as the initial code steward and later performed the final documentation steward verification for PR #36.

### Recorded review activity

| Member | CP2 review evidence | CP3 review evidence |
|---|---|---|
| Jovan | PR #16, #17 | PR #28, #29, #30, #31, #32, #35, #37 |
| James | PR #13, #14, #18, #19 | PR #25, #26, #27, #36 |
| Kimi | Initial code steward record | PR #36 code steward verification; PR #38 substantive documentation review |

### Substantive review and revision

James reviewed PR #26 and requested changes to retry classification, cancellation handling, and prompt documentation before approving the revised implementation.

Jovan reviewed PR #28 and requested changes involving physical-device verification, shared AI decisions, and request-size handling before approving the revised implementation.

Jovan also reviewed PR #35 and PR #37, requested documentation and evaluation corrections, and approved the subsequent revisions.

### AI assistance

ChatGPT assisted in auditing the repository documentation, comparing available pull request review records, and drafting this retrospective collaboration record.

The proposed documentation changes clarify team participation, contributor responsibilities, and the completed independent human evaluation.

### Limitations

The review activity is supported by GitHub records. This entry retrospectively documents the reported team arrangement and actual reviews.

Exact historical steward handoff dates were not recorded separately. No additional historical appointments or unperformed reviews are claimed.

### Verification (2026-12-23)

- Automated regression tests: 282/282 passed.
- Failed, cancelled, skipped, and todo tests: 0.
- Test duration: 5184.1861 ms.
- Production build: successful in 3.82 seconds.
- Git diff check: passed.
- Human contributor applied the documentation changes locally and inspected the resulting diff.
- Only README.md, CONTRIBUTORS.md, PROMPT_CARD.md, and DECISIONS.md were modified.
- No runtime prompts, application source code, or tests were changed.
- No additional live provider evaluation was performed.
- Non-author PR review remains pending.

### Peer review revision - PR #38

- Date: 2026-12-23
- Reviewer: Kimi (KimiJT)
- Review evidence: https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/38#pullrequestreview-6481911391

Kimi reviewed all four documentation files with Codex and confirmed that the reported evaluation scores and reviewer attributions were consistent with the supporting evidence.

Two README clarifications were requested: distinguish the prepared evaluation worksheet from the actual chat-based category review, and distinguish the available Session 2 protocol from completed participant results.

ChatGPT assisted in preparing the documentation revisions. The original evaluation scores and application implementation were preserved.

Final approval remains pending.

## CP3 — Session 2 demonstration and interview (PR #39)

- Recorded on 2026-12-24 for the 2026-12-23 session
- Interviewer and human lead — Kimi (KimiJT)
- AI assistance — OpenAI Codex (GPT-6)
- [PR #39 and review discussion](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/39)

### Request and output

Kimi asked Codex to turn anonymized game development interview notes into findings and observable follow-up tasks. Codex drafted the [Session 2 record](docs/CP3_USER_TESTING_SESSION_2.md) and updated the README to distinguish the completed interview from the original hands-on protocol.

### Human review and decision

Kimi confirmed that two friends outside Group 09 watched him complete the sample workflow. Jovan reviewed the distinction between observation and independent use and requested the session metadata, this decision record and verification results. Kimi supplied the date and authorized the documentation revision.

We retained five themes as reported views. The notes identified possible uses for final documentation and coding, placed greater value on interpreting rules than comparing preferences, distinguished visible assets such as sprites and 3D models from broader design work, and suggested AI could help with team updates and progress tracking. The proposed follow-up tasks remain untested.

### Gaps and limitations

The original write-up omitted the session date and external status. The exact demo build remains unknown. Neither observer operated the app, so we excluded the demonstration from unaided pair completion measures. No individual clarity scores or task timings were recorded. The combined notes cannot establish how many participants endorsed each theme. Familiarity with the interviewer may have influenced responses.

### Verification on 2026-12-24

Codex checked the application and test files from PR #39 revision `79cee74` with these documentation edits in an isolated Linux folder using Node.js 24.24.0 and npm 11.21.3. The offline npm cache was incomplete, so Codex reused installed dependencies after checking versions against the lockfile. The first test run failed one check because the local folder lacked the repository's `.env.example`. Codex restored that file from the same revision and verified its Git blob hash. No application files or tests were changed in the PR.

- `npm test` passed 282/282 in 2.94 seconds with no skipped, cancelled or pending tests. Three parallel Vite servers reported that port 24678 was in use.
- `node --test --test-concurrency=1 src/*.test.js server/*.test.js` passed 282/282 in 13.51 seconds without the port conflicts.
- `npm run build` succeeded in 1.91 seconds. `git diff --check` passed.
- These checks used mocked provider responses. They do not verify live AI output or establish independent usability.
