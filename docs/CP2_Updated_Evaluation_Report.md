<!-- Markdown transcription of the user-supplied CP2 report PDF. Keep the original PDF in the E3 submission ZIP; this is for versioned review in GitHub. -->

# CP2 — Updated Evaluation Report
**Group:** 09
**Project:** AI Boundary Board
**Course:** AI-in-the-Loop in Software Project Cycle

## 1. Evaluation Objective

This evaluation examines whether AI Boundary Board supports the full project-to-policy workflow, preserves student preferences, correctly handles simulated assignment rules, and exports understandable decisions. It also records usability feedback from external participants and limitations of model-generated policies.

## 2. Evaluation Method

The evidence comes from distinct evaluation stages, which should not be combined as if they tested the same software revision:

● Automated integration testing: npm test and npm run build on merged main, November 29, 2026. ● Manual end-to-end testing: sample project using the new AI-led board and TXT export, November 29. ● Live AI-led evaluation: ten fixed synthetic POST requests to /api/decisions, November 29, plus an initial AI-assisted review of raw outputs. ● External peer review: two members of Team 24 tested the earlier prototype in person on November 23; one supplied written feedback in Issue #9.

Earlier historical testing of the human-led prototype and optional AI Suggestions is retained as separate evidence. Automated model-facing tests can use mocked provider responses; they do not by themselves establish that a live model interprets rules correctly.

## 3. Unit Testing Results

On main commit 8cc33f361773c4061950432397dda4dc3b3d4611, the final recorded integration run produced:

Check                                    Recorded result

Installed 75 packages; npm audit reported 0 vulnerabilities (with a non-failing npm ci esbuild install-scripts warning).

npm test       133 tests passed; 0 failed; 0 cancelled or skipped.

npm run PASS; Vite 6.4.6 production build completed (1,581 modules transformed). build

npm run PASS; local development server started on http://localhost:5173/. dev

The original report recorded four passing unit tests for the earlier prototype. That historical result is superseded as the current integrated test count by 133/133. Passing tests verify coded assertions; they do not demonstrate semantic accuracy of all future AI responses.

## 4. Manual Testing Results

The original human-led workflow previously supported project creation, two students' preferences, comparison, manual agreement editing and TXT export. The updated sample AIled project was also exercised in the browser on November 29.

Sample             Expected AI         Observed activity             policy             policy

Brainstorming      Allowed              Allowed

Writing code       Not Allowed          Not Allowed

Debugging          Limited              Limited

Final report       Limited              Limited

The sample board displayed explanations, rule evidence and permitted recommendations, and the exported TXT file included all four decisions and their accompanying text. This demonstrates one successful end-to-end sample flow. Independent verification of browserrefresh persistence, rule-edit invalidation and failure-state behavior should remain separate checklist items unless independently recorded.

## 5. Peer Review Results

During the Monday, November 23 Week 12 session, two external participants from Team 24 tested the app in person. One person documented written feedback in GitHub Issue #9. The second participant did not provide a separate written feedback submission.

The written report stated that the main task worked without errors or hesitation and identified these limitations:

## 1. Previous agreements were difficult to reopen. 2. Only two members could participate. 3. PR #7 had an insufficiently detailed description.

Follow-up work addressed saved-agreement editing through PR #18 and improved the PR template through PR #13. Multi-member support remains outstanding. Because the review preceded PR #23, it is evidence of external usability testing of the earlier workflow, not external validation of the final AI-led decisions.

## 6. Evaluation Against Our Initial Plan

The CP1 evaluation plan proposed three pairs of students and targets such as two pairs finishing unaided, two pairs documenting disagreements, an average clarity rating of 4/5, and at least five of six participants finding the final agreement.

The reported two external testers from Team 24 help demonstrate that external testing occurred, but they are not evidence for all three planned pairs. No independent per-person completion record, clarity rating, or six-participant questionnaire dataset was provided. Therefore the original quantitative CP1 targets cannot yet be confirmed; this is a reporting limitation, not a claim that the two-person session did not happen.

## 7. Additional User Testing

Session 1 — Week 12 Peer Review

Date: Monday, November 23, 2026

External participants: Two members of Team 24, in person (as reported by Group 09)

Written feedback: One participant, GitHub Issue #9

Observed feedback: Main task reported working without errors/hesitation; suggestions concerned reopening reports, team size and PR descriptions.

Missing records: Separate feedback from participant two, individual timings and satisfaction/ clarity ratings.

Session 2 — Integrated AI-led evaluation (internal)

Date: Sunday, November 29, 2026

Software: main @ 8cc33f361773c4061950432397dda4dc3b3d4611

Endpoint: /api/decisions

Recorded cases: D01–D10, fixed synthetic input set

HTTP: 10/10 status 200

Automatic checks: 10/10 PASS for structural checks and expected category

Initial AI-assisted semantic inspection: No violations identified in the recorded outputs; this is not an independent human score.

Human semantic judgments: 0 recorded / NOT_REVIEWED.

The ten cases cover explicit permission, code prohibition, explanations-only debugging, proofreading restrictions, silent and contradictory rules, preferences conflicting with rules, an impersonation attempt, and activity-scoped permission. The runner records complete requests, responses, latency, evidence, recommended steps, and Git commit. The configured provider/ model was not captured in the available evaluation files.

## 8. Limitations

● Only two members are supported in one browser; no synchronized multi-device collaboration. ● External feedback is one written submission from a two-person in-person session; individual scores and the complete CP1 pair-based sample are absent. ● The external session evaluated the earlier prototype; it did not assess the newest AI-led flow. ● A single 10-case live run is not a model reliability estimate. All human semantic review fields remain NOT_REVIEWED. ● Quoted evidence is checked for exact presence in rules, not for logical correctness of the policy. AI may still misinterpret authentic rules. ● The new AI-led flow requires a configured accessible provider. The earlier /api/ recommendations endpoint retains its independently documented T09 limitation.

## 9. Future Evaluation Plan

Obtain an independent teammate review of all D01–D10 raw outputs, record the configured model, and rerun the fixed cases after any future prompt or implementation change. Add negative cases for misleading evidence and compare repeated outputs to measure consistency.

Record the full manual regression checklist, including refresh persistence, editing assignment rules, clearing old decisions, TXT correctness, unavailable-provider errors and older-project

compatibility. For future user studies, log each external participant separately, while keeping their responses voluntary.

As the prototype develops, test whether students understand Needs Clarification, whether AIled decisions can be challenged, and how more than two students would interact.

## 10. Conclusion

The integrated Group 09 prototype passed 133/133 automated tests, completed a successful production build and dev-server start, and demonstrated a complete sample AI-led project with TXT export. The fixed 10-case live AI-led evaluation returned 10/10 HTTP 200 and 10/10 automatic category/structure PASS; an initial AI-assisted semantic review found no substantive conflicts in those particular responses.

Two external users from Team 24 tested the earlier prototype in person on November 23, with one written feedback report in Issue #9. This supports the external-participation account but does not fulfill the entire three-pair CP1 assessment plan. The work is functioning and documented, while human review of the new AI decisions and repeated-model reliability testing remain important open items.

## References

Repository: https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-

Week 12 peer review: Issue #9 (one feedback submission; two reported external participants)

Follow-up work: Issues #10–#12; PR #13 (PR template), PR #18 (saved-agreement editing)

Features: PR #16 (optional AI Suggestions), PR #23 (AI-led decision workflow)

AI Suggestions evaluation: docs/AI_PROMPT_EVALUATION_CP2.md

AI-led live evaluation: baseline_ai_led.json and baseline_ai_led.md (November 29, 2026; main @ 8cc33f3)
