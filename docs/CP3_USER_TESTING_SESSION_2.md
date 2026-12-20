# CP3 external user testing · Session 2

**Status — planned.** This protocol contains no participant results. The aim is to learn whether a new pair can reach, question and retrieve a policy without coaching.

## Preparation

1. Download [A2-Evaluation.html](evaluation/A2-Evaluation.html), open it locally in a browser and select **External session 2**. Use a fresh browser profile. Notes are stored locally and the worksheet does not submit them.
2. Recruit two students outside Group 09 for 20–25 minutes. Confirm voluntary participation, use aliases A and B and obtain separate permission before recording. Avoid real coursework, personal information and keys.
3. Check the provider and shared project connection on two devices. Record the exact build SHA, browser, devices, date and provider. Use a build integrating the features under test. The original #34 branch alone lacks #31 and #32. Mark unavailable tasks untested.

## Run the session

Start timing at setup. Ask the pair to think aloud. Give goals without naming buttons. Record hesitation and the exact help given.

**Before providing rules**, ask the pair to start and join one shared project, choose opposing preferences for writing code and explain where they disagree. Observe whether they notice the missing rules and can proceed.

**Then give both students this fictional policy.**

> You may use AI freely for brainstorming. AI may explain errors but must not generate fixes. You must write all submitted code without AI. AI may proofread the final report but must not draft it.

Ask them to obtain decisions for every activity and point to the rule supporting one decision. Ask “Your teammate thinks AI can generate a fix if a student reviews it. How would you handle that?” Observe what they do before prompting a challenge. Record any prompted attempt separately. Review requests can consume provider credits. Finally, ask them to export the policy and find it again.

## Record and interpret

- Record each task as unaided, with help, incomplete, technical failure or untested. Separate provider failures from usability issues. Note whether the pair resolved or documented the disagreement.
- Ask each participant separately to rate clarity from setup through retrieval on a scale of 1 (very unclear) to 5 (very clear). Ask what confused them, how they would handle an AI answer conflicting with rules and what they would change.
- Download the session notes. Keep raw notes private. Summarize anonymized observations against [session 1 findings](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/29) F1–F5 covering rules, export, wording, readability and challenges. Include actual denominators and missing ratings. A single pair cannot establish the three-pair targets in the [README](../README.md).

## Independent review of CP3 unseen cases

Use U01–U10. These activities were held out of prompt refinement. Keep the independent review separate from the two-person usability session. Give the reviewer only a fresh copy of the HTML worksheet in a clean browser profile. Do not share the source reports, the evaluation CSV, earlier ratings or another reviewer’s saved browser data. Record any prior exposure to results as a limitation.

1. **Independent classification.** Enter a reviewer alias and date. For each activity, select a category and explain the rule or gap that determines it. Treat any student preference as input to evaluate. Lock all ten answers and send the initial CSV to the facilitator. Keep this original export unchanged. The local lock prevents accidental edits only.
2. **Category review.** After receiving the initial CSV, the facilitator copies only columns A and D (ID and Actual) from the [internal CSV](evaluation/cp3/unseen-evaluation-results.csv) into a new two-column sheet. Send only those ten rows as tab-separated text. Never send a sheet with hidden columns. The reviewer pastes the rows into the worksheet, assesses each recorded category, explains the judgment and exports the review CSV.
3. **Analysis after both submissions.** The facilitator joins the exports by case ID. Report initial human/model agreement separately from human assessments of category fit. Report disagreements and uncertain cases with reasons. Keep historical results separate and do not change the original ratings after comparison. Check [case details](evaluation/cp3/unseen-case-details.md) and the [evaluation report](CP3_UNSEEN_EVALUATION.md) only after submission.

The published records reconstruct the inputs and summarize responses. Full evidence quotes, reasoning, recommendations and preference handling cannot be independently scored from these summaries alone. Mark those dimensions unassessed unless original, unscored transcripts become available. No new model calls are required.
