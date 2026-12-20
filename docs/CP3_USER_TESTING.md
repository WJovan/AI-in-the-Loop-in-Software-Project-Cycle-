# CP3 User Testing Report

**Project:** AI Boundary Board

**Team:** Group 09

**Test lead:** James

**Test date:** 2026-12-19

**Version tested:** commit `e4a8343`, whose code is also in `main` from commit `045d32c`

**Devices:** one laptop or desktop computer for each participant, both working in the same shared project

**AI provider and model:** Google Gemini, `gemini-3.5-flash-lite`

**Status:** One session with one pair of participants from outside the team; no questionnaire was given

## 1. Objective

AI Boundary Board helps two students agree on how they may use AI in a group assignment. A project goes through four steps, listed in the app's sidebar:

1. **Project setup:** the activities to discuss, such as brainstorming or debugging, and the assignment rules, which is the text of what the assignment says about AI use.
2. **Preferences:** for each activity, each member chooses whether AI should be Allowed, Limited or Not Allowed, and may give a reason.
3. **Compare:** both members' choices side by side, with differing choices marked "Discuss".
4. **Agreement:** for each activity, an AI model decides a policy based on the assignment rules and both members' preferences. This result is called an AI decision. Once every activity has an AI decision, the members can download all of them as a text file with "Export .txt". The app has no step in which the members accept the AI decisions. In this report, the AI decisions and this file are the project's final agreement.

In a shared project, each member uses their own device. Member A starts the project and receives an invite code, and member B joins with that code. Each member answers only for themselves, and only member A can enter the assignment rules and the activities. [CP3_CROSS_DEVICE_INTEGRATION.md](CP3_CROSS_DEVICE_INTEGRATION.md) describes this feature.

This session tested whether students from outside the team can:

1. complete the main workflow, from Project setup to the exported file, without help;
2. understand their teammate's preferences;
3. find their final agreement;
4. work in one shared project from two devices;
5. request and read AI decisions.

The first three come from the success definition in the evaluation plan in [README.md](../README.md). The last two cover the shared projects added in CP3 and the AI decisions they now include.

## 2. Participants

Two students took part as one pair. This report refers to them as P1 and P2 and does not record their names.

- Both are friends of James and are not members of Group 09.
- Both study computer science.
- Both occasionally use AI in group assignments, and both tell their teammates how they used it.

The evaluation plan in README.md proposed at least six students working in three pairs. This session covers one pair.

## 3. Method

James acted as the facilitator. P1 and P2 each used their own laptop or desktop computer and went through one shared project together, from Project setup to the export. James watched them; his summary of the session says where they needed his explanation. A step counts as completed without help if neither participant needed an explanation from James to finish it.

Before using the app, the same pair first discussed their AI use in a group assignment without the app. James compared that discussion with the one in the app on two measures:

- **Exchanges:** an exchange is one discussion between the two participants about one activity, for example whether AI may be used to write code.
- **Collaboration time:** the time the two participants spent working together to reach their agreement.

James estimated both after observing the two discussions. He did not time the discussions or count the exchanges while they took place.

The evaluation plan also proposed a short questionnaire, and one of its thresholds is an average clarity rating of at least 4 out of 5. No questionnaire was given, because the participants had little time, so no clarity rating was collected.

The record of the session is James's summary of what happened, including his estimates. It contains no measured times, screen recordings or questionnaire answers, and it does not include the assignment rules, the activities or the AI decisions used in the session.

## 4. Evaluation Results

### Objectives

| Objective | Result |
|---|---|
| Complete the main workflow without help | Completed with one explanation. According to James, both participants understood what each button does without his explanation. The one explanation was about when "Export .txt" becomes available: only after every activity has an AI decision (see F2 in Section 5). |
| Understand the teammate's preferences | Not checked. The record does not say whether the participants understood each other's choices and reasons on the Compare page. |
| Find the final agreement | The pair reached the AI decisions on the Agreement page and exported the text file after the explanation above. Whether they could find the file again later was not checked. |
| Work in one shared project from two devices | Completed. No problem with starting, joining or answering in the shared project was reported. |
| Request and read AI decisions | Completed. The participants found out on the Agreement page that "Get AI decision" can be used only after the assignment rules are entered in Project setup (see F1 in Section 5). After that, they requested and read the AI decisions. |

### Evaluation plan thresholds

The evaluation plan in README.md set four thresholds for a promising first evaluation.

| Threshold | Result |
|---|---|
| At least two of three pairs complete the main workflow without direct assistance | Not met. One pair was tested, and it needed one explanation. |
| At least two pairs identify and resolve or document their disagreements | Not measured. One pair was tested, and whether their choices differed was not recorded. |
| Average clarity rating of at least 4 out of 5 | Not measured. No questionnaire was given. |
| Participants can locate their final shared agreement | Partly shown. The pair exported the file after one explanation; finding it again later was not checked. |

### Comparison with the discussion without the app

According to James's estimate, the discussion in the app had, compared with the pair's earlier discussion without it:

- three fewer exchanges, that is, three fewer discussions about individual activities;
- about 10% less collaboration time.

The actual times and numbers of exchanges were not recorded. The result can be read in two ways, and the record does not show which one applies:

- **More efficient discussion:** the Compare page shows where the two members' choices differ, and the AI decisions give a policy for each activity, so the pair may have needed fewer discussions to reach an agreement.
- **Less discussion:** in the AI-led workflow, the model decides each policy instead of the students negotiating it (see F5 in Section 5), so AI decisions may have replaced some discussions the pair would otherwise have had. The evaluation plan in README.md expects pairs to use the app to compare their choices, discuss disagreements and record a final agreement, so this reading would mean the app reduces part of the discussion it is meant to support.

Which discussions did not take place in the app was not recorded. The order of the two discussions may also explain part of the difference (see Section 7).

## 5. Findings

Each finding below first states what happened in the session or what was raised there. For F1, F2 and F5, "In the app" then describes the behavior of the tested version, as found in its code at commit `e4a8343` after the session (`src/App.jsx`, `src/DecisionBoard.jsx` and `server/sessions.js`). F3 and F4 have no such part, because the text they refer to was not recorded.

| ID | Finding | Effect in the session |
|---|---|---|
| F1 | AI decisions need the assignment rules, which the participants noticed only on the Agreement page | The participants found the cause themselves. |
| F2 | "Export .txt" needs an AI decision for every activity, and the page does not say so | James had to explain it. |
| F3 | Some text is not clear enough | None recorded. |
| F4 | The text is too small | None recorded. |
| F5 | The current AI-led agreement workflow does not let members directly edit AI decisions | None recorded. |

### F1. AI decisions need the assignment rules

**In the session:** The participants reached the Agreement page before anyone had entered the assignment rules. There they found that "Get AI decision" can be used only after the rules are entered in Project setup.

**In the app:** The assignment rules field in Project setup is not marked as required. Its placeholder asks for the rules, and the sidebar says "Assignment rules first.", but Project setup does not say that "Get AI decision" needs them. "Get AI decision" stays disabled while the rules are empty. In a shared project, the Compare and Agreement pages show a note saying who has to enter the rules; the tested version already included this note. Whether the participants saw it on the Compare page was not recorded.

### F2. Exporting needs an AI decision for every activity

**In the session:** James had to explain that every activity needs an AI decision before the file can be exported.

**In the app:** Each activity has its own "Get AI decision" button, and "Export .txt" stays disabled while any activity has no AI decision. The page gives no reason for the disabled button. By comparison, the Agreement page of older projects, in which the members decide the policies themselves, says "Finish the final decisions to prepare your agreement." The missing reason is the most likely cause of the problem, but this was not checked with the participants.

### F3. Some text is not clear enough

**In the session:** This was raised during the session. Which text was meant was not recorded.

### F4. The text is too small

**In the session:** This was raised during the session. Which parts of the page were meant was not recorded. Both participants used laptop or desktop computers, so the comment does not refer to a phone screen.

### F5. Members cannot directly edit AI decisions

**In the session:** This was raised during the session.

**In the app:** This is a limitation of the current AI-led agreement workflow. The Agreement page shows the model's decision for each activity, but neither member can edit it or replace it with a policy they agree on.

Each member can change their own answer, which clears the decision for that activity. If member A changes the assignment rules, the app clears all decisions. Members can then request new decisions, but the model still determines each policy.

Decisions 003 and 005 in [DECISIONS.md](../DECISIONS.md) describe the proposal and implementation of this workflow. Older projects saved under the human-led workflow still let members choose and edit policies themselves.

## 6. Follow-up

James decided how to handle the findings:

- **F5:** Direct editing would require a change to the AI-led agreement workflow. There was too little time to make that change before the final presentation, so this limitation remains in CP3.
- **F1 to F4:** Judged minor. No change is planned.

No code was changed as a result of this session.

## 7. Limitations

### AI-led agreement workflow (F5)

Because members cannot directly edit AI decisions, the exported file records the model's policies even if the members would choose different ones. Completing the export does not establish that both members accepted those policies.

### Limits of the evaluation

- One pair of two participants was tested, while the evaluation plan proposed at least six students in three pairs.
- Both participants are friends of James and study computer science. They may be more familiar with web apps than other students and less critical of the app.
- James was the only observer, and he also led the development of the shared-project feature that was tested.
- No questionnaire was given, so there is no clarity rating. The two participants' results were not recorded separately.
- The comparison in Section 4 is James's estimate from one pair, not a measurement. The discussion without the app came first, so the pair had already discussed the topic once, which alone could make the second discussion shorter. Whether both discussions covered the same activities and assignment rules was not recorded.
- The report is based on James's summary of the session. Which text was unclear or too small, the assignment rules and activities used, and the AI decisions returned were not recorded, so the quality of the AI decisions in this session is not assessed.
- Only one AI model was used: Gemini with `gemini-3.5-flash-lite`.

## 8. Conclusion

On 2026-12-19, two computer science students from outside the team used AI Boundary Board in one shared project on two computers, with AI decisions from Gemini. They understood what each button does without explanation and completed the main workflow with one explanation from James, because the page does not say that every activity needs an AI decision before the file can be exported. They also noticed only on the Agreement page that AI decisions need the assignment rules. They said that some text is not clear enough or too small and that they could not directly edit AI decisions. Compared with their earlier discussion without the app, James estimated that the pair had three fewer discussions about individual activities and spent about 10% less time working together. This may mean that the app made the discussion more efficient, or that AI decisions replaced discussions the pair would otherwise have had. The order of the two discussions may also explain part of it.

With one pair, one explanation from the facilitator and no questionnaire, the session does not meet the thresholds of the evaluation plan in README.md. It gives qualitative evidence and estimates about the CP3 version from outside the team, not measured results. The current AI-led agreement workflow still prevents members from directly editing AI decisions (F5). No changes are planned for F1 to F4.

## 9. AI Assistance

| Item | Record |
|---|---|
| Tool and model | Claude Code with Claude Opus 5.5 (`claude-opus-5-5`). |
| Starting material | James's summary of the session, written in Chinese: the objectives, the participants, the results, the findings and the limitation. He later added two estimates comparing the pair's discussion with and without the app. He also answered Claude Code's questions about the test date, the version tested, the devices, the AI model, and how the two estimates were obtained and should be read. Claude Code read `README.md`, `DECISIONS.md`, the CP2 and CP3 reports in `docs/`, and `src/App.jsx`, `src/DecisionBoard.jsx` and `server/sessions.js` of the tested version. |
| What was asked | Write a suitable user testing report from James's summary, and later add the two estimates to it. |
| What it produced | This report, including the comparison with the thresholds of the evaluation plan, the two readings of the comparison with the discussion without the app, and the "In the app" descriptions in Section 5, and the entry "CP3 - User Testing Report" in `DECISIONS.md`. Claude Code matched the wording of James's summary to the app's labels: "AI suggestion" to "Get AI decision", "agreement" to the Agreement page, and "the policy in the first step" to the assignment rules in Project setup. |
