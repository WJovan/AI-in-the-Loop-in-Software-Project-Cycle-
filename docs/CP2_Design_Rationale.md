<!-- Markdown transcription of the user-supplied CP2 report PDF. Keep the original PDF in the E3 submission ZIP; this is for versioned review in GitHub. -->

# CP2 — Design Rationale
**Group:** 09
**Project:** AI Boundary Board
**Course:** AI-in-the-Loop in Software Project Cycle

## 1. Problem Background

Students commonly use tools such as ChatGPT and GitHub Copilot for course assignments, but they may disagree about which kinds of AI assistance are acceptable. In CP1, our interviews highlighted concerns about overreliance on AI and submitting AI-generated work without adequate review.

AI Boundary Board was initially developed to make these differences visible and support a shared agreement. During CP2, the project expanded into a simulated assignment-policy workflow: the model evaluates stated assignment rules and issues an activity-specific AI-use decision with an explanation. The original human-led flow remains available for previously saved projects.

## 2. Design Decisions

The app still follows four visible steps. New projects now use the AI-led flow introduced in PR #23, while older saved projects retain their original human-led agreement workflow.

Project Setup

Users create a project, add activities such as brainstorming, coding, debugging and reports, and enter the simulated assignment rules. Editing these rules clears existing AI decisions so outdated results are not reused.

Preferences

Two students select Allowed, Limited or Not Allowed for each activity and may explain their reasons. Their preferences are context, but they do not override the assignment rules.

Compare

The application displays the two students' selections side by side and highlights differences. In the AI-led workflow, these differences inform the context rather than determine the final policy.

Agreement / AI Decisions

For new projects, an AI endpoint evaluates each activity against the supplied rules and returns Allowed, Limited, Not Allowed or Needs Clarification, with an explanation and an excerpt of rule evidence when applicable. Allowed/Limited decisions also include up to three concrete recommendations. The board stores the results in the browser and exports them as a TXT policy. For older projects, students can still discuss, edit, save and export their own agreement.

This design explores whether explicit rules can make policy decisions clearer while retaining visibility into both students' views. The displayed AI decision is a simulated interpretation, not an official instructor ruling.

## 3. Technology Selection

The frontend uses React and Vite. Project data and saved decisions are stored in the current browser's localStorage, avoiding a database during the prototype phase. There is no multidevice real-time synchronization or separate login for each student.

AI requests are handled through the Vite development/preview server middleware. The project supports configured Claude, OpenAI or Gemini providers through server-side environment variables. The current AI-led endpoint is /api/decisions; the legacy optional Suggestions endpoint is /api/recommendations. A static-only deployment would require a separate backend for AI calls.

## 4. Human-AI Boundary

Originally, the app used rule-based preference comparison and optional AI Suggestions (PR #16). In that human-led version, suggestions were drafts and the students chose final conditions.

PR #23 implemented the newer AI-led workflow for new projects. The model now chooses a category based on the assignment rules and may recommend permitted next steps. If the rules are missing, ambiguous or contradictory, it can return Needs Clarification. Student preferences cannot grant permission absent from the rules.

The model may still interpret a genuine rule incorrectly. Server-side validation confirms that quoted evidence is a substring of the input rules, but it cannot establish that the quotation logically supports the decision. These outputs must be treated as simulated advice, checked against official course instructions and flagged for clarification when questionable. Without a configured live provider, the new AI-led decision flow cannot complete normally; previously saved human-led projects retain their manual workflow.

## 5. User Testing and Feedback

On Monday, November 23, 2026, two external participants from Team 24 tested the prototype in person, according to Group 09's session record. One of those participants submitted written

feedback in GitHub Issue #9. The second participant did not submit a separate written response, and per-person task completion times or questionnaire scores were not recorded.

The written review stated that the main task worked without errors or hesitation. It identified three improvement areas:

● Reopen and edit previously saved agreements more easily. PR #18 subsequently implemented the saved-agreement editing flow. ● Support more than two members. This remains a limitation in the current prototype. ● Write more informative PR descriptions. PR #13 updated the PR template, although this does not retroactively rewrite PR #7.

The reviewer also noted a strength: each question mapped clearly to a guideline, making the report easy to trace. The external tests took place before the AI-led redesign was merged, so they should not be presented as testing the new AI-decisions feature.

## 6. Future Improvements

The latest integrated main passed 133/133 automated tests and a production build on November 29. A later live evaluation of /api/decisions returned HTTP 200 and passed preliminary category/structure checks on all 10/10 synthetic cases; an AI-assisted inspection found no substantive policy violations in this single run. Independent human semantic ratings have not yet been recorded.

Next improvements should prioritize repeated live-model evaluations with independent human review, better handling of misleading or conflicting evidence, clearer communication when a live provider is unavailable, and support for more than two members. The historical optional Suggestions endpoint also has a documented semantic limitation (T09, expansion of an explanations-only draft); it should not be confused with the new AI-led evaluation.

The objective is to make AI-use boundaries understandable and traceable without treating an AI-generated policy as permission to disregard course instructions.

## References

Repository: https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-

External peer review: Issue #9 (Team 24; one written submission for a two-participant inperson session)

Follow-up work: Issues #10, #11 and #12; PR #18 (saved-agreement editing); PR #13 (PR template)

AI features: PR #16 (optional Suggestions), PR #19 (design proposal), PR #23 (AI-led implementation)

Evaluation: docs/AI_PROMPT_EVALUATION_CP2.md and the November 29 baseline_ai_led.json / baseline_ai_led.md files
