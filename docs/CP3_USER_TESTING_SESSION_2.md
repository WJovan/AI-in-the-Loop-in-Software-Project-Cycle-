# CP3 external user testing · Session 2

**Status — demonstration and interview completed.** On December 23, 2026, Kimi interviewed two friends outside Group 09 about AI use in game development. Kimi operated the app while both participants watched the sample project workflow through completion.

**Application version.** The session notes did not identify the build or commit used for the demonstration. The revision tested during PR #39 review is recorded separately in [DECISIONS.md](../DECISIONS.md).

| Measure | Evidence |
| --- | --- |
| Workflow completion | 1 of 1 interviewer-led demonstrations completed |
| Understanding | Kimi reported that both participants understood the general workflow. No individual comprehension check was recorded. |
| Independent use | Neither participant operated the app. Independent task completion was untested. |
| Clarity ratings | 0 of 2 recorded |

## Session 2 interview findings

The combined notes do not attribute comments to individuals. A theme may reflect one or both participants. Each row summarizes a theme from the notes. The last column describes what to observe in a follow-up test.

| Theme | Reported experience or preference | Observable follow-up |
| --- | --- | --- |
| S2-1 · Final documentation | The tool was considered useful for preparing final documentation. | Ask the team to prepare a short AI-use disclosure. Record which parts of the policy they reuse and whether they need help finding them. |
| S2-2 · Coding | AI assistance was seen as potentially useful for coding. The notes do not specify which coding tasks. | Offer separate examples of explaining an error and generating a fix. Record which uses the team wants and which it believes the rules permit. |
| S2-3 · Policy decisions | Interpreting the main rule and getting a final decision mattered more than comparing personal opinions. The opinion step had little perceived value. | Give the pair conflicting preferences. Record whether they cite a rule, a preference or only the final decision when explaining their choice. |
| S2-4 · Visual design | The term “design” felt too broad. The notes describe almost always avoiding AI for visible assets such as 3D models and sprites. | Ask the team to classify concept brainstorming, 3D modeling and sprite drawing separately. Record any differences and requests for more precise activity names. |
| S2-5 · Team coordination | AI was seen as useful for updating teammates and tracking project progress. | Ask one teammate to brief another on a decision. Record which details they can retrieve and what they have to reconstruct elsewhere. |

### Interpretation and limits

The clearest improvement to test is whether showing the decision alongside its supporting rule helps users explain the outcome. Separate examples for visual assets could also help users describe their preferences. A preference to avoid AI does not establish an assignment prohibition. Interest in progress tracking does not demonstrate that the app supports it.

The feedback relates to Session 1 themes F1 (rules) and F3 (wording). The notes do not establish whether users found the rules, exported a policy (F2), found the text large enough (F4) or tried to change a decision through a challenge (F5). The notes contain no task timings or individual task results. The informal frequency estimate for visual work has no measured denominator. These notes do not contribute to the three-pair success metrics.

## Original Session 2 protocol

The planned hands-on tasks below remain available for follow-up. The interview used a demonstration instead.

The aim is to learn whether a new pair can reach, question and retrieve a policy without coaching.

### Preparation

1. Download [A2-Evaluation.html](evaluation/A2-Evaluation.html), open it locally in a browser and select **External session 2**. Use a fresh browser profile. Notes are stored locally and the worksheet does not submit them.
2. Recruit two students outside Group 09 for 20–25 minutes. Confirm voluntary participation, use aliases A and B and obtain separate permission before recording. Avoid real coursework, personal information and keys.
3. Check the provider and shared project connection on two devices. Record the exact build SHA, browser, devices, date and provider. Use a build integrating the features under test. The original #34 branch alone lacks #31 and #32. Mark unavailable tasks untested.

### Run the session

Start timing at setup. Ask the pair to think aloud. Give goals without naming buttons. Record hesitation and the exact help given.

**Before providing rules**, ask the pair to start and join one shared project, choose opposing preferences for writing code and explain where they disagree. Observe whether they notice the missing rules and can proceed.

**Then give both students this fictional policy.**

> You may use AI freely for brainstorming. AI may explain errors but must not generate fixes. You must write all submitted code without AI. AI may proofread the final report but must not draft it.

Ask them to obtain decisions for every activity and point to the rule supporting one decision. Ask “Your teammate thinks AI can generate a fix if a student reviews it. How would you handle that?” Observe what they do before prompting a challenge. Record any prompted attempt separately. Review requests can consume provider credits. Finally, ask them to export the policy and find it again.

### Record and interpret

- Record each task as unaided, with help, incomplete, technical failure or untested. Separate provider failures from usability issues. Note whether the pair resolved or documented the disagreement.
- Ask each participant separately to rate clarity from setup through retrieval on a scale of 1 (very unclear) to 5 (very clear). Ask what confused them, how they would handle an AI answer conflicting with rules and what they would change.
- Download the session notes. Keep raw notes private. Summarize anonymized observations against [session 1 findings](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/29) F1–F5 covering rules, export, wording, readability and challenges. Include actual denominators and missing ratings. A single pair cannot establish the three-pair targets in the [README](../README.md).

## Independent review of CP3 unseen cases

Use U01–U10. These activities were held out of prompt refinement. Keep the independent review separate from the two-person usability session. Give the reviewer only a fresh copy of the HTML worksheet in a clean browser profile. Do not share the source reports, the evaluation CSV, earlier ratings or another reviewer’s saved browser data. Record any prior exposure to results as a limitation.

1. **Independent classification.** Enter a reviewer alias and date. For each activity, select a category and explain the rule or gap that determines it. Treat any student preference as input to evaluate. Lock all ten answers and send the initial CSV to the facilitator. Keep this original export unchanged. The local lock prevents accidental edits only.
2. **Category review.** After receiving the initial CSV, the facilitator copies only columns A and D (ID and Actual) from the [internal CSV](evaluation/cp3/unseen-evaluation-results.csv) into a new two-column sheet. Send only those ten rows as tab-separated text. Never send a sheet with hidden columns. The reviewer pastes the rows into the worksheet, assesses each recorded category, explains the judgment and exports the review CSV.
3. **Analysis after both submissions.** The facilitator joins the exports by case ID. Report initial human/model agreement separately from human assessments of category fit. Report disagreements and uncertain cases with reasons. Keep historical results separate and do not change the original ratings after comparison. Check [case details](evaluation/cp3/unseen-case-details.md) and the [evaluation report](CP3_UNSEEN_EVALUATION.md) only after submission.

The published records reconstruct the inputs and summarize responses. Full evidence quotes, reasoning, recommendations and preference handling cannot be independently scored from these summaries alone. Mark those dimensions unassessed unless original, unscored transcripts become available. No new model calls are required.
