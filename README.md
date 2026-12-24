# AI Boundary Board

Group 09 - AI-in-the-Loop in Software Project Cycle, Fall 2026

## Quick Start (Local Development)

**Requirements:** Git, Node.js 22 or later, and npm. Run the following commands in a terminal from the repository root.

```bash
git clone https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-.git
cd AI-in-the-Loop-in-Software-Project-Cycle-
npm ci
npm run dev
```

Open the local address printed by Vite in your terminal (usually `http://localhost:5173`). The app runs locally in a browser. To check the current branch before testing, use `git branch --show-current`.

**Main workflow (new projects, PR #23):** Create a project with two members and activities → enter simulated assignment rules → enter both members' AI-use preferences → compare differences → request AI policy decisions for each activity → review the quoted rules, explanation, and any allowed recommendations → export the TXT policy. New projects require a configured live AI provider to generate decisions. **Older saved projects** retain the original human-led comparison, editable agreement and TXT export. You can use **Try sample project** to explore the new workflow.

**AI provider setup:** New AI-led projects require an accessible configured provider. The historical human-led workflow works without AI; its *optional AI Suggestions* do require a key. Create `.env` from `.env.example` **only if `.env` does not already exist**. In Windows PowerShell:

```powershell
if (Test-Path -LiteralPath '.env') {
    Write-Host '.env already exists. Edit it to add any missing variables.'
} else {
    Copy-Item -LiteralPath '.env.example' -Destination '.env'
}
```

If `.env` already exists, open it and add only any missing variables without deleting or replacing existing API keys, model settings, or other values. Do **not** copy `.env.example` over an existing `.env` file.

Add an API key for a provider you can access to your local `.env` file, for example `GEMINI_API_KEY=YOUR_PRIVATE_KEY`. Do not put real keys in README, screenshots, PRs, or GitHub. The server uses the first non-empty key in this order: Claude → GPT → Gemini. Restart `npm run dev` after changing `.env`. In **new projects**, visit the decision board and select **Get AI decision** for each activity. In **older human-led projects**, the optional **AI suggestions** button produces drafts that people decide whether to adopt. AI availability and model access depend on your provider.

**Run verification commands** before recording a test result or submitting a PR:

```bash
npm test
npm run build
```

**Windows troubleshooting:** If `npm test` fails with `Could not find '...\src\*.test.js'`, check your Node.js version using `node --version` and update to Node.js 22 or later. If wildcard resolution still fails, run the test files explicitly in PowerShell:

```powershell
$tests = Get-ChildItem -Path src,server -Filter "*.test.js" -File
node --test $tests.FullName
```

After the commands pass, run `npm run dev` and manually test the entire workflow. Record actual results. A successful build or automated test run does **not** by itself prove that a live AI provider responded correctly.

**Current limitations:**
- The prototype supports two members in either a local single-device project or a synchronized shared project on separate devices. Shared projects use invitation codes and member tokens rather than permanent user accounts.
- Local projects use browser storage. Shared projects use temporary in-memory server storage, expire after 12 hours of inactivity, and are lost when the server restarts. Export the TXT policy before ending the session.
- For **new projects**, the model chooses a *simulated* policy category from the supplied rules; the output is not an official instructor decision. Review any answer that conflicts with course policy.
- [The AI-led decision workflow](docs/AI_DECISION_WORKFLOW.md) was **implemented in PR #23**, while older saved projects continue to support human decisions.
- The new decision flow needs a working provider and model. If the AI call fails, try again after checking private configuration. The older human-led flow can operate manually.

## Shared Project Mode (CP3)

Two students can collaborate on the same project from separate devices.

1. Start the application using the Quick Start instructions.
2. Connect both devices to the same accessible application server.
3. One student creates a shared project and shares the invitation code.
4. The second student joins using the invitation code.
5. Member A manages assignment rules and activities.
6. Each member enters their own AI-use preferences.
7. Compare the synchronized preferences and disagreements.
8. Request AI policy decisions after the required inputs are complete.
9. Review the decisions and supporting assignment rules.
10. Export the completed policy as TXT.

For local network testing, use the Network URL printed by Vite. Both devices must be able to reach the host computer. Local firewall settings may need to permit the connection.

Shared projects are temporary and are not a permanent account or database service.

See [CP3 Cross-Device Integration](docs/CP3_CROSS_DEVICE_INTEGRATION.md) for implementation details, verification evidence, and limitations.

## Project Team and Background

## Team Members
- 黃金山 - 112550177
- 曾健倫 - 112550114
- 邱建銨 - 112550132

**CP2 participation note:** Three active team contributors were reported for this checkpoint; the original course worksheet assumed four.

**CP3 participation note:** Group 09 originally consisted of four members. Following the reported withdrawal of one member from the course, the remaining three members continued the project development and conducted the final presentation on December 21, 2026.

## Collaboration Problem

University students working on group software projects may have different expectations about when AI should or should not be used.

For example, one member may be comfortable using AI to generate code, while another may prefer using AI only for debugging or explanations. Without a clear agreement, these differences may cause misunderstandings about how tasks should be completed and reviewed.

## AI decisions for simulated assignments

Create a project, paste the assignment rules in Project setup, and enter both students’ preferences.
Open Compare → View AI decisions and request a decision for each activity. The model returns
a policy, an explanation and a quotation from the rules. Allowed and Limited results also include up to three activity-specific recommendations, saved on the board and in the TXT export. When the rules are unclear, the model
can flag the activity for clarification. Export the results as TXT after every activity has a result.
Editing the rules clears all results. Editing a preference clears the result for that activity.
Earlier locally saved projects retain their original human-led agreement workflow.

To run locally, run `npm ci`, follow the existing-file-safe `.env` setup above, and configure one supported
provider with an API key and a model your account can access. Run `npm run dev`.
Choose **Try sample project** for a populated example. Automated tests use fake provider replies.
The AI endpoint runs with the Vite dev and preview servers. A static-only deployment needs a backend.

## Course
AI-in-the-Loop in Software Project Cycle
Fall 2026


# AI Usage Guidelines

## 1. AI Tools We Plan to Use and What We Will Use Them For

Our team plans to use AI tools such as ChatGPT and GitHub Copilot to support our software development process.

*ChatGPT*

* We will use ChatGPT for brainstorming ideas, explaining unfamiliar concepts, debugging assistance, and comparing possible approaches to technical problems.
* We may also use it to generate initial drafts of documentation, test cases, and simple code structures.
* We will not rely on ChatGPT to make final project decisions. Important decisions, such as project scope, architecture, evaluation criteria, and whether an AI-generated solution should be accepted, will remain human decisions.

*GitHub Copilot*

* We may use GitHub Copilot for inline code completion, repetitive code, and simple implementation suggestions.
* Copilot-generated code will not be merged directly into main without human review.
* We will not treat generated code as correct simply because it was suggested by Copilot. Team members must understand and review the code before accepting it.

In general, AI is used as an assistant rather than a decision-maker. Humans remain responsible for understanding, reviewing, and approving the final work.

## 2. How We Will Document AI Interactions

All AI interactions that significantly contribute to the project will be documented in [DECISIONS.md](DECISIONS.md).

An interaction should be recorded when AI:

* generates code or text that is included in the project;
* suggests an approach that changes our implementation or design;
* helps solve a significant technical problem; or
* contributes to a project decision.

For these interactions, the DECISIONS.md entry will record the date, AI tool/model used, purpose, prompt or an accurate summary, relevant AI output.

Small interactions such as syntax lookups, explanations of basic concepts, or minor debugging questions do not need to be individually documented unless their output directly becomes part of the project.

Pull request descriptions will briefly state whether AI was involved. If an AI suggestion causes a significant change to our project approach or design, the resulting decision and reasoning will also be recorded in DECISIONS.md.

## 3. How We Will Handle Disagreements About AI Output Quality

AI-generated output will not be accepted based only on whether it appears reasonable.

When team members disagree about the quality of an AI-generated output, we will first evaluate it using available evidence. For code, this includes whether it passes relevant tests, follows project requirements, is understandable to another team member, and passes human code review.

For non-code suggestions, we will compare the output against project requirements, available evidence, and the team's previously agreed decisions.

If the disagreement cannot be resolved using these criteria, the current code steward will make the final decision. Significant decisions resulting from such disagreements will be briefly documented in DECISIONS.md.

A majority vote alone is not considered sufficient evidence that an AI-generated output is correct.

# Draft Evaluation Plan

## Problem Grounding

Our target users are university students working in small teams on software or technical projects.

We want to investigate whether different expectations about AI usage create difficulties during collaboration.

We will conduct interviews with at least two students outside our team to understand their experiences, how they currently discuss AI usage, and whether existing tools sufficiently support those discussions.

## Success Definition

We will know our tool works if students can use it to compare their AI usage preferences, identify disagreements, and create a shared agreement.

We will measure whether users can complete the main workflow without assistance, understand their teammates' preferences, and find their final agreement afterward.

## Target Users

We plan to recruit at least six university students, working in three pairs, who have experience with group assignments and generative AI tools.

Participants will be recruited from classmates or other students outside our development team.

## Evaluation Method

After completing an initial working prototype, we plan to conduct a small user study during a later project checkpoint.

Each pair will receive a group assignment scenario involving several possible uses of AI.

First, participants will individually decide whether AI should be allowed for each activity.

Then, they will use AI Boundary Board to compare their choices, discuss disagreements, and record a final agreement.

We will observe the process and collect short feedback through a questionnaire.

## Minimum Evidence Threshold

We will consider the initial evaluation promising if:

At least two out of three pairs complete the main workflow without direct assistance.

At least two pairs successfully identify and resolve or document their disagreements.

The average clarity rating is at least 4 out of 5.

Participants can locate their final shared agreement after completing the task.

These are initial targets and may be adjusted based on early user feedback.

## Human–AI Boundary

The initial prototype used rule-based logic to compare users' preferences and highlight disagreements.

For CP2, we added optional AI-assisted boundary suggestions through PR #16. AI can suggest restrictions based on users' preferences and disagreements.

In the **original human-led workflow**, AI suggestions remained drafts and users decided which boundaries to include. In the **new AI-led workflow implemented through PR #23**, the model generates simulated policy categories from assignment rules. Those outputs are not course-policy authority, and participants should challenge incorrect interpretations. Earlier saved projects remain manually editable.

## Updated AI Usage Guidelines (Week 12)

See our [Week 12 AI Usage Guidelines](docs/WEEK12_AI_USAGE_GUIDELINES.md) for the updated rules on AI-assisted development, human review, and decision documentation.
## AI suggestions

AI suggestions are optional and require a configured API key.

Use the safe `.env` instructions in Quick Start above. If `.env` exists, edit it in place and preserve existing secrets and configuration; otherwise copy `.env.example` once. Fill only the keys you have and leave the others empty.
The server uses the first non-empty API key in this order: **Claude → GPT → Gemini**.

## Agent rules and AI prompt documentation

- [Coding-agent project rules](CLAUDE.md): verification requirements, test-change approval, and where to record AI assistance.
- [Runtime system prompt](docs/AI_SYSTEM_PROMPT.md): exact product AI instructions, request context, and human decision boundaries.
- [Prompt documentation card](PROMPT_CARD.md): model configuration, input/output examples, failure handling, verification evidence, and known limitations.


## CP2 submission evidence (November 29, 2026)

- [Walking Skeleton worksheet](docs/walking_skeleton.md) and [Merge Day worksheet](docs/merge_day.md), recording verified work and explicitly noting gaps in historical session records.
- [Design Rationale](docs/CP2_Design_Rationale.md) and [Updated Evaluation Report](docs/CP2_Updated_Evaluation_Report.md) (Markdown transcriptions; submission ZIP holds the PDF versions).
- [Original optional AI Suggestions prompt evaluation](docs/AI_PROMPT_EVALUATION_CP2.md), including the 12-case [request fixtures](docs/evaluation/ai_prompt_requests_v1.json) and known T09 limitation.
- [Live AI-led decision baseline](docs/evaluation/baseline_ai_led.json) and [automatic result summary](docs/evaluation/baseline_ai_led.md): 10/10 HTTP 200, 10/10 automatic checks on `main` commit `8cc33f3`. The case-by-case human semantic judgments remain **NOT_REVIEWED**.
- Final integrated `main`: `npm test` **133/133 PASS**, `npm run build` PASS, sample project and TXT export worked.
- External testing: two members of Team 24 reportedly tested the earlier prototype in person on November 23. One participant submitted written feedback in [Issue #9](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/issues/9); individual second-person written results and recordings were not collected.
- Three active CP2 members were reported. Instructor confirmation of how the four-person template and individual minima apply to a three-person team is not documented.

## CP3 Submission Evidence

### Technical improvements

- [AI decision prompt refinement](docs/CP3_AI_DECISION_EVALUATION.md): 10/10 known cases after refinement.
- [Unseen AI evaluation](docs/CP3_UNSEEN_EVALUATION.md): 9/10 held-out cases matched the predefined expected categories.
- [AI reliability evaluation](docs/CP3_AI_RELIABILITY.md): 14/15 successful Generate requests, including automatic recovery in three of four temporarily disrupted requests.
- [Cross-device integration](docs/CP3_CROSS_DEVICE_INTEGRATION.md): shared project synchronization, shared AI decisions, and TXT export.
- [Prompt documentation](PROMPT_CARD.md): model configuration, input/output contracts, failure handling, and limitations.

### User evaluation

- [External user testing Session 1](docs/CP3_USER_TESTING.md): two students outside the development team.
- [Session 2 interview findings and protocol](docs/CP3_USER_TESTING_SESSION_2.md): qualitative feedback on game development and the planned usability tasks.
- [Independent evaluation worksheet](docs/evaluation/A2-Evaluation.html): prepared worksheet for initial classification and separate category review.

- [Independent human evaluation](docs/CP3-3.2.4.md): completed on December 23, 2026, with 70% initial human-model agreement and 80% post-disclosure acceptance.

The independent category review was conducted in chat by one internal reviewer who knew the earlier aggregate score. Case-level answers and reference labels were withheld during initial classification. The review does not establish general model accuracy or external user effectiveness.

In Session 2, two participants watched Kimi complete the sample project workflow and provided feedback. Independent use was untested, and no clarity ratings were recorded.

### Latest integration verification

The post-PR #32 local integration check reported:

- Automated tests: 282/282 passed.
- Failed, skipped, and cancelled tests: 0.
- Production build: successful.
- Live Gemini smoke test: five successful decision requests.
- TXT export: successful.

The smoke test is separate from the historical known and unseen evaluations. Automated tests do not establish semantic correctness or user impact.

### Scope and limitations

The final prototype generates simulated AI-use policies from supplied assignment rules. It does not provide official instructor approval.

Historical evaluation results remain separate from later smoke tests. Informal user estimates must not be interpreted as formally measured improvements.

The original evaluation targets above are retained for comparison with actual evidence.
