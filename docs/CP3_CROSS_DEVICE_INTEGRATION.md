# CP3 Cross-Device Collaboration Integration Report

**Project:** AI Boundary Board

**Team:** Group 09

**Course checkpoint:** CP3, the third checkpoint of the course AI-in-the-Loop in Software Project Cycle (Fall 2026)

**Owner:** James

**Work period:** December 2026 (started 2026-12-17)

**Endpoints:** `/api/sessions`, `/api/sessions/join`, `/api/sessions/:id`, `/api/sessions/:id/decisions/:activityId`

**Branch:** `feat/cross-device-synchronization`

**Status:** Implemented and tested by James on two devices, including shared AI decisions with a live AI provider; awaiting approval of the pull request

## 1. Objective

AI Boundary Board helps two students agree on how they may use AI in a group assignment. In an AI-led project, the members paste the assignment rules (what the assignment says about AI use). For each activity, such as brainstorming or debugging, each member chooses a preferred policy (AI Allowed, AI Limited or AI Not Allowed) and gives a reason; these are the member's preferences. An AI model then proposes a policy for each activity based on the rules, and this proposal is called an AI decision. Projects saved before this workflow existed keep the older human-led workflow, in which the members decide the policies themselves.

Outside a shared project, a project is stored only in one browser's `localStorage`, so both members take turns on the same device (see "Current limitations" in [README.md](../README.md)).

The objective is to let each member use their own device in new AI-led projects:

1. Member A creates a shared project and receives an invite code.
2. Member B enters the code on another device and joins the same project.
3. Each member enters only their own preferences. Both see the same comparison of their answers and the same AI decisions, and both can export the same TXT summary.

Projects that stay on one device, the built-in sample project ("Try sample project") and older human-led projects must keep working as before.

This report explains what was built, why it was designed this way, which checks were actually run, and what has not been tested.

## 2. Scope

So far the work adds or changes these files:

| File | Purpose |
|---|---|
| `server/sessions.js` (new) | Keeps shared projects on the server and enforces the behavior described in Section 4. |
| `server/sessionHandler.js` (new) | HTTP routes under `/api/sessions`, including the one that asks for an AI decision. Like the existing AI endpoint in `server/ai.js`, they refuse requests that a browser sends from another website (same-origin check) and accept changes only as JSON. They also limit the size of each request (see "Request size" in Section 4). |
| `server/ai.js` (changed) | The provider calls, retries and output checks behind the AI endpoints moved into a function, `createAIService`, that shared projects also use. The endpoints `/api/decisions` and `/api/recommendations` behave as before, and their existing tests pass unchanged. |
| `vite.config.js` (changed) | Adds these routes to `npm run dev` and `npm run preview` and gives them the same AI provider settings as the existing AI endpoints, whose setup is unchanged. |
| `src/sharedClient.js` (new) | Keeps one browser tab in sync with a shared project: it reads changes, saves this member's edits and reports a sync status. It keeps unsaved edits, the step being shown and the activity being answered in the tab's storage, so that reloading the page loses none of them (see "Page reloads" in Section 4). It also asks for AI decisions and gets the latest project for the TXT export. It does not depend on React. |
| `src/useSharedProject.js` (new) | A React hook that connects a page to `src/sharedClient.js`. |
| `src/SessionPanel.jsx` (new) | The panel for starting or joining a shared project, the notices shown in a shared project (invite code, conflicts, connection problems, errors) and the names of the sync statuses. |
| `src/DecisionBoard.jsx` (changed) | The decision board on the Agreement page. In a shared project, it asks for decisions through the shared project, shows on both members' pages the decision being prepared and any failed decision, and says who has to enter missing assignment rules. Unchanged for projects on one device. |
| `src/App.jsx` (changed) | Shows the shared project when this tab has one and sends each change to the server; otherwise works as before. In a shared project, the Agreement page uses shared AI decisions and exports the TXT file from the latest version on the server. |
| `src/styles.css` (changed) | Styles for the new panel and notices. |
| `server/sessions.test.js` (new) | 22 server tests, which `node --test` counts as 34 because one of them has 12 sub-cases. |
| `src/sharedClient.test.js` (new) | 21 tests in which several clients work against the real server routes. |
| `src/useSharedProject.test.js` (new) | 1 test of the hook under React StrictMode. |
| `src/sharedProject.test.js` (new) | 5 tests in which copies of the app act as separate devices against the real server routes. |
| `src/sharedClientReload.test.js` (new) | 6 tests of keeping unsaved edits, the step and the activity when a page is reloaded, with clients working against the real server routes. |
| `src/sharedProjectReload.test.js` (new) | 4 tests in which copies of the app reload a page of a shared project and show the note about missing answers on the Compare page. |
| `server/aiService.test.js` (new) | 8 tests of `createAIService` with simulated provider responses, which `node --test` counts as 23 because two of them have 15 sub-cases in all. |
| `server/sharedDecisions.test.js` (new) | 8 tests of the decision route with the real store, counted as 27 because two of them have 19 sub-cases in all. |
| `src/sharedClientDecisions.test.js` (new) | 4 tests in which clients ask for AI decisions and prepare the export against the real server routes, counted as 8 because one of them has 4 sub-cases. |
| `src/sharedProjectDecisions.test.js` (new) | 2 tests in which copies of the app act as the two members on the Agreement page. |
| `server/sessionRequestSize.test.js` (new) | 4 tests of the request size limits over HTTP. |
| `src/sharedProjectRules.test.js` (new) | 2 tests of the note about missing assignment rules, in which copies of the app act as the two members. |
| `PROMPT_CARD.md`, `docs/AI_SYSTEM_PROMPT.md` (changed) | Describe how shared projects request, store and cancel AI decisions. The prompt and the output format are unchanged. |
| `DECISIONS.md` (changed) | Adds entries that record the design decisions and the AI assistance: one for the design and the server side, one for page reloads, one for shared AI decisions and the TXT export, one for the request size limit and James's test on two devices, and one for the note about missing assignment rules. |
| `docs/CP3_CROSS_DEVICE_INTEGRATION.md` (new) | This report. |

No other existing file was changed, and no existing test was modified. Section 5 describes what the tests cover.

## 3. Shared Project API

| Request | What it does |
|---|---|
| `POST /api/sessions` | Member A creates a shared project. The response contains the project's `sessionId`, A's token and the invite code. |
| `POST /api/sessions/join` | Member B joins with the invite code. The response contains the `sessionId` and B's token. |
| `GET /api/sessions/:id?since=<revision>` | `:id` is the `sessionId`. Returns the latest project, or 204 (no content) if nothing has changed since that revision. |
| `PATCH /api/sessions/:id` | Saves one change: a member's choice or reason for one activity, the assignment rules, or an added or removed activity. |
| `POST /api/sessions/:id/decisions/:activityId` | Either member asks for the AI decision of one activity. The server answers 202 (accepted) at once and prepares the decision itself; both members receive the result or the error through polling. |

A *token* is a random secret that identifies one member. Every request after creating or joining must send it as `Authorization: Bearer <token>`; a token placed in the URL is not accepted. A *revision* is a number that increases each time the shared project changes, so a device can tell whether its copy is current. In URLs and in the code, a shared project is called a session (hence `/api/sessions` and `sessionId`); `server/sessions.js` stores each one as a room and calls member A seat 0 and member B seat 1.

## 4. Design Decisions

The task description (see Section 8) set the general approach: a REST API served by Vite middleware (request handlers that run inside the `npm run dev` and `npm run preview` servers, like the existing AI endpoint), polling, and storage in server memory. Claude Code then drafted a written plan with the details below, and James approved it on 2026-12-17, before any code was written; the plan is not stored in this repository. A few details were not part of that plan and were chosen during implementation: the numbers in the join limit (10 wrong codes, 10 minutes), the 2-minute limit after which an AI decision counts as stuck, and the details that "AI decision requests", "TXT export", "Client synchronization" and "Shared-project pages" each list as added during implementation. James reviewed these on 2026-12-19. The handling of page reloads described in "Page reloads" was added after James tested the pages on two devices, and the limit described in "Request size" was changed after a team member reviewed the pull request for this work.

### Getting updates

`src/sharedClient.js` asks the server for changes about once per second (polling) and sends the revision it already has; if nothing has changed, the server answers 204 without a body. The pages show the other member's changes without reloading.

Not chosen: WebSockets or server-sent events. They deliver changes instantly but add more moving parts than a two-person tool needs.

### Storage

Shared projects are kept in the memory of the Node process that runs `npm run dev` or `npm run preview`. A project is deleted after 12 hours with no request from either member (each poll counts as a request), and at most 50 can be open at once. Expired projects are removed while requests are handled, so loading the Vite configuration, which also happens during `npm run build`, never starts a background timer.

Not chosen: a database or files. They would survive a restart but are not needed for classroom demos and tests (see Section 6).

### Joining

The invite code has 8 characters, shown as two groups of four (for example `ABCD-EFGH`); letter case, spaces and dashes are ignored when it is entered. It is valid for 1 hour and works once. The server stores only a SHA-256 hash of each token. Wrong invite codes are counted per IP address as the server sees it, so tabs and browsers on one computer that open the app through the same address (for example `localhost`) share one count. After 10 wrong codes, every join attempt from that address is refused with HTTP 429, even one with a correct code, until 10 minutes have passed since the first wrong code.

Not chosen: user accounts and passwords, which are out of scope for this course project.

### Saving changes

Each request saves one change, never the whole project, so changes to different items never overwrite each other. Besides the project's revision, the assignment rules and each member's answer for each activity have their own revision number. A change based on an outdated version of the same item, for example one sent from a second tab of the same member, is rejected with HTTP 409, and the response contains the latest value. Adding and removing activities have no revision check.

Not chosen: sending the whole project from each device. The last upload would erase the other member's answers.

### Request size

The server reads at most 64 KB (65,536 bytes) of a change (`PATCH`) and at most 16 KB (16,384 bytes) of any other request, and refuses larger requests with HTTP 413 before reading the rest. The page and `server/sessions.js` allow assignment rules of up to 8,000 characters, and the server still checks that number. In the JSON of a request, one character takes up to 6 bytes (a control character written as `\u0001`, for example), so 64 KB fits rules of any 8,000 characters. Creating and joining a project and asking for an AI decision send only short data and keep the 16 KB limit.

The server first refused every request over 16 KB. Assignment rules of 8,000 characters therefore fitted only when most characters took one or two bytes, and longer Chinese text, for example, could not be saved although the page allowed it. The review by a separate AI agent (see Section 5) had already noted this limit, but it was left unchanged at first. A team member (GitHub: WJovan) raised it again when reviewing the pull request, and James asked for the limits to be aligned.

Not chosen: one 64 KB limit for every request, because only changes can be that large; and limiting the rules by their size in bytes on the page, which would make the number of characters allowed depend on the text.

### Permissions

Only member A can edit the assignment rules and the list of activities. Each member can edit only their own choice and reason; the server identifies the member from the token, not from data in the request. Each member sees the other member's answers as soon as they are saved. James made two of these choices on 2026-12-17: that only member A edits the assignment rules and activities, and that answers are visible immediately.

Not chosen: hiding answers until both members have answered. Answers would be more independent, but James preferred immediate visibility.

### Clearing AI decisions

The behavior matches the existing single-device workflow. Editing the assignment rules clears every decision, and editing a preference clears that activity's decision; README describes both. Removing an activity also removes both members' answers and its decision, as `removeActivity` in `src/App.jsx` does. A decision request still running for an affected activity is cancelled, and its result is ignored.

Not chosen: reusing the check in `src/DecisionBoard.jsx`, which ignores a late result if the project object changed while waiting. With polling, the project object is replaced whenever new data arrives, so that check would also throw away valid results.

### AI decision requests

Either member asks for a decision with `POST /api/sessions/:id/decisions/:activityId`. The server checks that the assignment rules are not empty and that both members have chosen a policy for that activity, and answers HTTP 400 otherwise. It builds the model input from its own copy of the project: the rules, the activity's title and description, and both members' choices and reasons, without names, IDs or tokens. It then answers 202 (accepted) with the project, in which the activity is marked as being decided, and runs the decision in the background with the same provider code as `/api/decisions`: `createAIService` in `server/ai.js`, with the same prompt, output checks, retries and 60-second limit. Through polling, both members' pages show the decision being prepared and then its result or error.

One decision runs at a time per project, as on the existing decision board; while it runs, a request for another activity is refused with HTTP 409. If both members ask for the same activity with the same inputs, both requests are answered and share one model call. A result is saved only if the activity's inputs have not changed in the meantime and the project still exists. A decision still running after 2 minutes is treated as stuck: the next request cancels it and starts a new one. This is only a safety net, because the 60-second limit normally ends every decision sooner. If a decision fails, both members see the error on that activity and either one can try again.

These details were added during implementation and reviewed by James on 2026-12-19:

- A request for an activity that already has a decision starts nothing. A member whose page has not yet shown the result therefore cannot start a second model call.
- Without an API key, the request is still accepted. The message that AI suggestions are not configured then appears on both members' pages as that activity's error, instead of the request being refused with HTTP 503.
- The page saves the member's pending edits before asking, so the server decides from the latest answers. If they cannot be saved, for example during a conflict, the page says so and sends no request.
- The server logs the end of each decision as `[AI result]`, or as `[AI cancelled]` when it is cancelled, in addition to the `[AI]` and `[AI retry]` entries that `createAIService` writes for each attempt. The reason for a cancellation is always `project_changed`, also when a stuck decision is replaced or the project is deleted. The log entries contain neither the project ID nor tokens.

Not chosen: letting each device call the existing `/api/decisions` endpoint. The result would reach only the device that asked, and two devices asking at once would duplicate the model call.

Not chosen: keeping the request open until the model answers, as `/api/decisions` does. The decision belongs to both members, but it would end if the member who asked lost the connection or closed the page.

### TXT export

In a shared project, "Export .txt" does not use the project on screen. It first saves the member's pending edits, then reads the latest version from the server and writes the file from that version, with the same function as on one device (`getAgreementText` in `src/logic.js`). It refuses when pending edits cannot be saved or the latest version cannot be read, while an edit is still being saved, while a decision is being prepared, or while an activity has no decision. Two members who export the same revision therefore get identical files. The file contains neither the project ID nor tokens.

This detail was added during implementation and reviewed by James on 2026-12-19: when the export is refused, the reason appears only briefly, in a message at the bottom right of the screen.

Not chosen: exporting the project on screen. A page that has not yet received the other member's latest change, for example while offline, would export an outdated version.

### Client synchronization

`src/sharedClient.js` follows these rules:

- An edit appears on screen at once and is kept as an unsaved edit until the server confirms it. A policy choice is saved at once. Typed text is saved after a typing pause, that is, 400 ms without typing in that field; typing in one field does not hold back the others. A reason and a policy entered for the same activity before saving are sent in one request.
- Changes are sent one at a time: the next one is sent only after the server has answered the previous one. Only one read runs at a time. A reply with an older revision than the one on screen is ignored, so a late reply never rolls the screen back. A read that finds no changes keeps the same project object, so the page does not redo its work on every poll.
- Each unsaved edit remembers the revision of the item it started from and is saved against that revision. If the item was changed elsewhere in the meantime, the server rejects the save with HTTP 409 (see "Saving changes"), even when the newer version has already reached this tab. The edit stays on screen and the status becomes conflict. The member then either keeps their own version, which is saved over the latest one, or takes the latest version. The conflict ends by itself if the latest version comes to match the edit.
- When a request fails, gets no answer within 15 seconds, or gets a server error, the status becomes offline and the edits stay on screen. The client reads again after 1 second, then 2 seconds, then every 5 seconds. Once a read succeeds, it saves the kept edits and skips any the server already has. If the reply to a save was lost, the client allows for the server already holding that value: finding it there is not treated as a conflict, and changing the answer back afterwards is still saved, even when a read that started before the failure arrives after it.
- When the server refuses an edit, for example text over a length limit, the edit stays on screen, the status becomes rejected and the error shows the server's message. The edit is sent again only after the member changes it.
- An unsaved edit for an activity that was removed on another device is dropped, and the client reports this to the page. No message appears when the member removed the activity themselves.
- Polling pauses while the page is hidden. The client reads at once when the page is shown again or when the browser reports that it is back online.
- Each tab stores its `sessionId`, seat and token in its own `sessionStorage`, apart from the single-device project in `localStorage`, and also its unsaved edits (see "Page reloads"). A reloaded tab continues the shared project, and leaving removes the stored values.
- `flush()` sends pending edits at once, without waiting for a typing pause, and reports whether everything was saved. It returns false when something cannot be saved yet (offline, a conflict, a rejected edit or an expired project) or when the member leaves first. `hasUnsavedEdits()` tells whether any edit or activity change is still unconfirmed. The pages call `flush()` when the member opens another page and before leaving the project (see "Shared-project pages"); switching between activities on the Preferences page does not need it, because each answer is saved on its own.
- The status given to the page is one of: idle (no shared project in this tab), connecting, saving, synced, offline, conflict, rejected, or expired (the project is gone or this tab is no longer a member).

These client details were added during implementation and reviewed by James on 2026-12-19:

- the 15-second limit for each request;
- the choice between one's own and the latest version after a conflict;
- keeping an edit the server refuses on screen, with its own status (rejected);
- what `flush()` reports when something cannot be saved yet;
- not retrying activity changes automatically. Adding or removing an activity waits only for a change already being sent, not for a typing pause. If it fails, the member sees an error and the change is not sent again, because if the failed request did reach the server, sending it again could add the same activity twice.

Not chosen: saving every keystroke at once, which would send one request per character, or saving only when a field loses focus, which would keep unsaved text for longer.

### Shared-project pages

`src/App.jsx` and `src/SessionPanel.jsx` use the client as follows:

- "Work on two devices" in the top bar opens a panel for starting a shared project (project name, one's own name and the partner's name) or joining one with an invite code. The button is there whether or not a project is saved on this device. That project stays in `localStorage` and is not changed: while a shared project is open, the pages show the shared project instead, and every change goes to the server. Choosing a page in the menu closes the panel.
- Member A sees the invite code and the time it expires until member B joins. A "Copy code" button appears only where the browser lets the page use the clipboard: on `localhost`, but not on a plain `http://` address on a local network. If the code expires first, a notice says so.
- On the Preferences page, each member opens only their own answers; the other member's button is disabled and shows only how many activities they have answered. The last activity leads to Compare, because there is no second member to switch to. Member B sees the assignment rules and activities read-only, with a note that only member A can change them.
- The top bar shows the sync status with the member's own name, and "Leave shared project" in place of Reset. The footer says that the shared project is kept in the server's memory.
- Notices show the invite code, a conflict with buttons to keep one's own version or use the latest one, a lost connection, a project that is no longer available, and errors from the server. All of them except the invite notices say that an edit is not saved or needs a choice, so they stay at the top of the window while the member scrolls, for example down to the answer being typed.
- Leaving forgets the membership in this tab, and an invite code works only once, so the member cannot return to the project from this tab. Leave therefore first sends pending edits, then asks for confirmation, and warns when some edits are not saved, for example while offline. When the project is already gone, Leave does not ask.
- While answers are missing, the Compare page says that "View AI decisions" becomes available once both members have answered every activity, and how many activities each member still has to answer, for example "You have 1 activity left, and Jamie has 3 activities left." A reloaded page returns to the step and activity it showed before (see "Page reloads").
- While the assignment rules are empty, the Compare and Agreement pages show a note above the activities. Member A reads "Enter the assignment rules in Project setup to request AI decisions.", and member B reads that AI decisions can be requested once member A enters them, because only member A can. "Get AI decision" stays disabled until the rules are saved. James asked for this note after answering every activity on two devices and finding that "Get AI decision" could not be used: the rules were empty, and only a short line on the Agreement page said so.
- On the Agreement page, both members see the decision board. A decision asked for by either member shows "Evaluating…" on both pages, and the other decision buttons stay disabled until it ends. The result then appears on both pages. After a failure, both pages show the error, and either member can use "Get AI decision" again. "Export .txt" works as described in "TXT export".

These page details were added during implementation and reviewed by James on 2026-12-19:

- the confirmation before leaving, its warning about unsaved edits, and leaving without a question when the project is gone;
- keeping those notices at the top of the window while the page scrolls;
- hiding a failed decision's error as soon as the member asks for that decision again, before the server answers.

Not chosen: showing the other member's answers on the Preferences page as well. The Compare page already shows both members' answers side by side.

### Page reloads

In this section, a page is a page in the browser, and a step is one of the four steps in the app's menu (Project setup, Preferences, Compare and Agreement).

James tested a shared project on two devices on the same network with `npm run dev`, with member B on an iPad mini. The test used a version of the app that also contained unfinished work on shared AI decisions. When B's Wi-Fi was turned off and on again, B's page reloaded as soon as the connection returned. It then showed Project setup instead of the step B had been working on, and the answers B had given while offline were gone. James also reported that AI decisions could not be requested and that the page did not say why.

A reproduction on one computer (see "Reload check" in Section 5) showed these causes:

- The page that `npm run dev` serves includes Vite's development client, which reloads the page once it can reach the server again after losing the connection. A production build served by `npm run preview` does not include it, but a member can still reload the page, and a browser may reload a page by itself, for example a tab left in the background on a phone or tablet.
- Unsaved edits were kept only in the page's memory, and the current step and activity only in the page's React state, so a reload lost them.
- The Agreement step, where AI decisions are requested, opens only once both members have answered every activity. Because B's offline answers were lost, it stayed locked on both devices, and the Compare page did not say what was missing.

After Claude Code explained these causes and proposed the changes below, James asked for them to be made before shared AI decisions are added:

- `src/sharedClient.js` writes the member's unsaved edits to the tab's `sessionStorage` whenever they change, together with the project's `sessionId` and the member's seat. A reloaded page restores them only for the same project and member, ignores anything stored there that is not a valid edit for this member, and sends them after its first successful read, each against the revision it started from. The rules in "Saving changes" and "Client synchronization" therefore still apply: an edit for an item that was changed elsewhere in the meantime becomes a conflict instead of overwriting the newer version, and a value that was still being sent when the page reloaded is treated like a save whose reply was lost. Saved edits are removed from storage, and all of them are removed when the member leaves or the project is no longer available.
- `src/App.jsx` has the client store the step being shown and the position of the activity being answered in the tab's `sessionStorage` for this shared project, and a reloaded page returns to them. If the list of activities has become shorter than that position, for example because an activity was removed on another device, the page shows the last activity; this also applies without a reload.
- While answers are missing, the Compare page says how many activities each member still has to answer (see "Shared-project pages"). The offline notice adds that unsaved edits are also kept if the page reloads, but not if the tab is closed, and a reloaded page that cannot reach the server says that its unsaved edits are kept.

Not chosen:

- Turning off the automatic reload of `npm run dev`. It would not prevent reloads by the member or the browser, and it would change the development server for the whole app.
- Keeping unsaved edits in `localStorage`, where they would also survive closing the tab. A closed tab loses the membership anyway (see "Client synchronization"), so such edits could never be sent, and `localStorage` is shared by all tabs of a browser, while each tab can belong to a different shared project or member.

James reviewed these changes, including the wording of the new messages, before they were committed.

## 5. Verification

The review by a separate AI agent and the browser check took place on 2026-12-17. The checks of the request size and of the note about missing assignment rules, and the test run of page reloads together with shared AI decisions, took place on 2026-12-19, and James reported his test on two devices and the live test of shared AI decisions on the same day. All other checks ran on 2026-12-18. The checks by Claude Code used Windows 11 with Node 24.13.0 and npm 11.6.3. Automated tests use simulated data and never call an AI provider.

| Verification | Code tested | Result |
|---|---|---|
| Automated tests (`npm test`) | `main`, before shared projects | 142/142 passed |
| Production build (`npm run build`) | Same | Passed |
| Automated tests (`npm test`) | Server side | 176/176 passed, as counted by `node --test`; 34 come from `server/sessions.test.js` |
| Production build (`npm run build`) | Same | Passed; the process ended by itself, so loading the configuration left no timer running |
| Server smoke test | Same | Passed on both `npm run dev` and `npm run preview` |
| Mutation check, server | Same | All 8 deliberate faults were detected |
| Review by a separate AI agent | An earlier version of the client code, its tests and this report | Found problems that were then fixed; the server's size limit was fixed later (see "Request size" in Section 4) |
| Automated tests (`npm test`) | Client synchronization | 198/198 passed; 22 come from the two client test files |
| Production build (`npm run build`) | Same | Passed |
| Mutation check, client | Same | All 31 deliberate faults were detected in the final run (see below) |
| Automated tests (`npm test`) | Shared-project pages | 203/203 passed in each of 3 runs; 5 come from `src/sharedProject.test.js`. An earlier run failed because of a test-setup problem that was then fixed (see "Page tests") |
| Production build (`npm run build`) | Same | Passed |
| Mutation check, pages | Same | All 22 deliberate faults were detected in the final run (see below) |
| Browser check | The shared-project pages before the notice change described below, with `npm run dev`, in up to three tabs of one browser | The pages worked as described below; one problem was found and fixed |
| Automated tests (`npm test`) | Page reloads (see "Page reloads" in Section 4) | 213/213 passed in each of 3 runs; 10 come from the two new test files |
| Production build (`npm run build`) | Same | Passed |
| Mutation check, page reloads | Same | All 25 deliberate faults were detected |
| Reload check | Same, with `npm run dev` and `npm run preview`, in two tabs of one browser, one of them behind a relay that stood in for its Wi-Fi | The pages worked as described below |
| Automated tests (`npm test`) | Shared AI decisions and TXT export, added to the pages before the page-reload changes | 263/263 passed in each of 3 runs; 60 come from the four new test files |
| Production build (`npm run build`) | Same | Passed |
| Server smoke test, AI decisions | Same, without an API key | Passed on both `npm run dev` and `npm run preview` |
| Mutation check, AI decisions | Same | All 27 deliberate faults were detected in the final run (see below) |
| Test on two devices | The shared-project pages with the changes for page reloads, before shared AI decisions and the TXT export were added | All six checks passed, as reported by James (see below) |
| Automated tests (`npm test`) | Page reloads and shared AI decisions together | 273/273 passed |
| Automated tests (`npm test`) | Request size (see "Request size" in Section 4) | 277/277 passed in each of 3 runs; 4 come from `server/sessionRequestSize.test.js` |
| Production build (`npm run build`) | Same | Passed |
| Mutation check, request size | Same | All 3 deliberate faults were detected |
| Automated tests (`npm test`) | Note about missing assignment rules (see "Shared-project pages" in Section 4) | 279/279 passed in each of 3 runs; 2 come from `src/sharedProjectRules.test.js` |
| Production build (`npm run build`) | Same | Passed |
| Mutation check, rules note | Same | All 5 deliberate faults were detected |
| Layout check | Same, with `npm run dev` in one browser tab acting as member B | The note appeared as described below |
| Live test of shared AI decisions | All of the above, with `npm run dev`, Chrome on Windows 11 and Chrome on an iPad, and Gemini | All checks passed, as reported by James (see below) |

### Server tests

The 22 server tests cover:

- Creating and joining: creating a project without the member's token appearing in the returned project data, rejecting invalid project details, joining once with an invite code, invite and project expiry, and the join limit.
- Access and changes: access only with a member's own token, both members answering at the same time, rejecting outdated changes with the latest value, permissions, rejecting invalid changes, and no new revision for an unchanged value.
- AI decisions: clearing decisions when the assignment rules or a preference changes or an activity is removed; one decision at a time, with duplicate requests shared; showing a failed decision to both members and allowing a retry; and releasing a decision stuck for more than 2 minutes.
- Limits: the number of open projects, tested with a lower limit.
- HTTP routes: creating, joining, polling and saving changes over HTTP; refusing unsafe or malformed requests; the join limit by client address; and passing requests for other addresses on to the rest of the server.

Two properties are not tested directly: that the server stores only token hashes, and that no background timer starts. The second was checked through the production build in the table above. The existing tests passed without modification.

### Client tests

The client tests run several clients against the real store and HTTP routes on a local port. Network failures are simulated, and so are the clients' timers, which move only when a test advances them. The hook test renders a component under React StrictMode, which runs effects twice in development, with a stand-in for the server. The tests cover:

- Joining and leaving: a second device joins with the invite code and both devices see the same project, without the token appearing in the state given to the page; a reloaded tab continues from `sessionStorage`; leaving forgets the project, and `flush()` returns false if edits were still waiting; a read still running when the member leaves does not delay the next project; a tab that is not a member, or whose project expired on the server, stops sending requests and reports why.
- Saving: both members answer the same activity at the same time and both answers are kept; typed text is saved once after the pause, together with a policy picked for the same activity; a policy is saved at once while the member is still typing another answer; changes are sent one at a time; only the creator can edit the assignment rules and activities; an edit the server refuses stays on screen and is sent again only after it changes.
- Network problems: edits made offline stay on screen and are saved after the latest version is read; reads are retried after 1, 2 and then every 5 seconds; a save whose reply was lost is neither sent twice nor reported as a conflict, and changing the answer back afterwards is saved, also when a read from before the lost save arrives late; a lost activity change is not sent again; a late reply with an older revision does not roll the screen back; and a poll without changes keeps the same project object, also while an edit is unsaved.
- Conflicts and removed activities: an edit based on a version that changed elsewhere becomes a conflict, also when the newer version arrives during the typing pause; both ways of resolving it work; the same text saved from two tabs is not a conflict, and a conflict ends once the latest version matches the edit; an edit for an activity removed on another device is dropped instead of being saved, and removing an activity oneself shows no error, also when a read arrives before the reply.
- Polling: it pauses while the page is hidden, also when the page is hidden during a read, and starts only one read when started twice; a read asked for during another read runs right after it. The hook test checks that only one read starts, that polling pauses while the page is hidden and a read starts at once when it is shown again, that the browser's online event triggers a read, and that polling stops after the component unmounts.

The 15-second request limit is not tested.

### Page tests

The page tests load `src/App.jsx` through Vite, as `src/App.test.js` does, and render it in a simulated browser page (Happy DOM). Copies of the app on that page stand in for separate devices or tabs; each has its own tab storage and talks to the real store and HTTP routes on a local port. Unlike the client tests, these tests use real timers with short intervals (polling every 25 ms, a 10 ms typing pause, retries after 25, 50 and 100 ms) and wait up to 5 seconds for each expected change. They cover:

- Two members: member A starts a shared project from the top bar while another project is saved on the device, and member B joins with the code typed in lower case; the code then disappears for A. B sees the rules and activities read-only, and the rules and an activity added by A reach B. Both members choose different policies for the same activity at the same moment; each page shows the member's own answer, and both Compare pages show both answers, B's reason and the same "Discuss" result without reloading. A cannot open B's answers. Leaving asks first and shows the device's project again, unchanged in `localStorage`, while B stays in the shared project.
- Conflict: an answer saved first from a second tab of the same member makes the other tab show a conflict notice that names the activity, and keeping one's own version saves it.
- Leaving: while offline, Leave warns that edits are not saved, and cancelling keeps the member and the edit; after reconnecting, the edit is saved and Leave asks without the warning. The test starts from the setup page, with no project saved on the device, and also closes the panel once.
- Reload and server restart: a reloaded page reopens the shared project from `sessionStorage`; after the server loses the project, the page says so and Leave returns to the device's project without asking. Choosing a page in the menu closes the panel.
- Invite expiry: when the server's clock passes the code's expiry before B joins, A's page replaces the code with a notice.

The page tests also passed in 5 consecutive runs on their own, without React warnings.

One earlier full run of `npm test` failed: `src/sharedProject.test.js` stopped with an error before any of its 5 tests finished. This file and `src/App.test.js` each start a Vite server, and `node --test` runs them at the same time. When `node_modules/.vite` holds no valid cache of prepared dependencies, as after `npm ci`, both servers rebuild the cache and move their result into that folder, and Windows refuses the second move (`EPERM`) if both finish at almost the same moment. Before the failed run, the cache had been written by a test run in a temporary copy of the project that shared the same `node_modules` folder. The page tests now keep their Vite cache in a folder of their own, `node_modules/.vite-shared-project-test`. A script that started two Vite servers with these settings at the same moment reproduced the error in 4 of 10 attempts with one shared cache folder and in none of 10 with separate folders. The error is rare in the suite itself: in a copy of the project, 30 runs of the suite or of these two files, started from an emptied or outdated cache without the separate folder, all passed. The three full runs in the table, the five runs above and the mutation check of the pages were made after this change.

### Page reload tests

`src/sharedClientReload.test.js` uses the same setup as the client tests. A reload is simulated by stopping one client and starting a new one with the same tab storage; the stopped client sends nothing more and no longer writes to that storage, like a page that has been replaced. The tests cover:

- answers and a reason given offline are kept through a reload while the server is still unreachable, and saved after the latest version is read once it answers again;
- a save that reached the server while its reply was still on its way when the page reloaded, after which the member had kept typing, is neither lost nor reported as a conflict;
- a kept edit of the assignment rules, which a second tab of the same member changed in the meantime, becomes a conflict instead of overwriting the other tab's text, and keeping one's own version then saves it;
- kept edits are restored only for the same project and member, and not when they contain the other member's answer, rules from member B, an unknown policy, an invalid revision or an invalid value;
- the stored step and activity belong to one shared project, and leaving removes them together with the kept edits and the membership;
- a project that the server no longer has removes the kept edits.

`src/sharedProjectReload.test.js` uses the same setup as the page tests, with a Vite cache folder of its own, `node_modules/.vite-shared-reload-test`, for the reason given above. A reload is simulated by removing one copy of the app and opening a new one with the same tab storage. The tests cover:

- Member B answers one activity online, then two more and a reason offline, and the page is reloaded while the server is still unreachable. The new page says that the unsaved edits are kept. Once the connection returns, B's page shows Preferences at the same activity with the answer and the reason, and A's Compare page shows all three answers. A's page also returns to Compare after a reload.
- On the Compare page, each member sees how many activities they and the partner still have to answer, with "1 activity" in the singular. Once every activity has both answers, the note is replaced by the text shown before the page-reload changes, "The model uses the assignment rules to decide each policy.", and "View AI decisions" and the Agreement step become available.
- When member A removes the last activity while member B is answering it, B's page moves to the new last activity, also after a reload.
- A project saved only on this device still shows "The model uses the assignment rules to decide each policy." on its Compare page while answers are missing.

The two files also passed in 3 consecutive runs on their own, without React warnings. No existing test was modified.

### AI decision tests

The four test files for shared AI decisions and the TXT export never call an AI provider. Most route, client and page tests use a simulated AI model whose calls wait until the test gives them an answer, so a test can change the project while a decision is running. The AI service tests and a few route tests use the real `createAIService` with simulated provider replies instead. The files cover:

- The AI service (`server/aiService.test.js`): the provider receives only the rules, the activity and both members' choices and reasons; invalid input or a missing API key is refused without a provider call; provider errors and invalid model output get the same messages as from `/api/decisions`; a caller that cancels stops a provider request, a wait before a retry, or a request not yet sent; the time limit, shortened in the test, applies even without a caller that can cancel; and the discussion suggestions run through the same service.
- The decision route (`server/sharedDecisions.test.js`), with the real store and HTTP routes on a local port: both members asking at the same moment share one model call and both read the result; a request for an activity that already has a decision starts no call; changing an answer cancels the running call, and the next request uses the new answer; a result that arrives after the rules changed is ignored; removing the activity, or the project being deleted after 12 hours without requests, cancels its call, while an answer for another activity does not; a failed decision is shown to both members, the other member can retry, and a `needs_clarification` result is stored; 14 kinds of invalid or unauthorized request are refused before any model call; a route set up without the AI service, which happens only in tests, answers 503; without an API key both members see the configuration error; with the real AI service and a simulated provider, invalid model output is refused and a valid result is stored; and an unexpected error in the AI service does not leave the decision pending. The server's log entries contain neither the project ID nor tokens.
- The client (`src/sharedClientDecisions.test.js`), with clients against the real routes: asking for a decision first saves a typed reason; nothing is sent before joining or for a removed activity; an edit in conflict must be resolved first; a lost connection is reported and recovers; a request the server refuses is not mistaken for a lost connection; the export is refused before every activity has a decision and while one is being prepared; both members get the same project and the same text at the same revision; a tab that has not yet received the other member's change cannot export the outdated version; and the export saves a typed edit first and reports a lost connection.
- The pages (`src/sharedProjectDecisions.test.js`), with two copies of the app as the two members on the Agreement page, set up as in "Page tests": both members ask for the same decision at the same moment, which makes one model call; both pages show "Evaluating…" with the other buttons disabled, then the same result; both members download identical TXT files without the project ID or tokens; a member who is offline cannot export after the other member changed an answer, and the cleared decision appears once the connection is back; a failed decision appears on both pages, its error disappears as soon as a member asks again, and changing an answer during that request cancels it. The pages never call the single-device endpoint `/api/decisions`.

Each test and subtest in these four files has a time limit (20 seconds for the page tests, 10 seconds for the others), so a fault that makes a request wait forever fails the test run instead of stopping it; see "Mutation check" below. The page tests for shared decisions also passed in 3 consecutive runs on their own, without React warnings.

### Rules note tests

`src/sharedProjectRules.test.js` uses the same setup as the page reload tests, with a Vite cache folder of its own, `node_modules/.vite-shared-rules-test`. Both members answer every activity of a shared project without assignment rules. On the Compare and Agreement pages, each member sees the note meant for them, the note for a project on one device does not appear, and every "Get AI decision" button is disabled. After member A types the rules in Project setup, the note disappears on both pages and member B's buttons become available. A second test checks that an AI-led project saved only on this device still shows its earlier note on the Agreement page, "Enter the assignment rules in Project setup to request a decision.", and no new note. The file also passed in 3 consecutive runs on its own, without React warnings.

In a copy of the working files without an `.env` file, served by Vite's development server on 127.0.0.1, one browser tab acted as member B of a shared project in which both members had answered every activity and the rules were empty. The note appeared above the comparison table and above the activities on the Agreement page. On the Agreement page it first touched the "Review assignment rules" button above it, so a margin was added; afterwards the layout was as intended.

### Request size tests

`server/sessionRequestSize.test.js` starts the real store and HTTP routes on a local port, as the server tests do. It checks that member A can save assignment rules of exactly 8,000 characters made of English letters, Chinese characters, quotation marks or control characters, the last being the longest in JSON, and read them back; that rules of 8,001 characters are still refused by the store; that a change over 64 KB and a request to create a project over 16 KB are refused with 413; and that the limit for changes can be set when the routes are created. The existing server tests, including the one that refuses a request over 16 KB, passed without modification.

### Browser check

This check took place on 2026-12-17, before shared AI decisions and the TXT export were added. The pages were used with `npm run dev` in a browser based on Chromium 156, in up to three tabs on one computer. Each tab keeps its own `sessionStorage`, so two tabs can act as the two members. The following worked as designed:

- Member A (Alex) started a shared project from the top bar. The invite code, its expiry time and "Copy code" appeared, and nothing was written to `localStorage`. Member B (Jamie) joined in another tab with the code typed in lower case, and A's code then disappeared.
- B saw the rules and activities read-only. The rules and the activity "Data analysis" added by A appeared on B's page within a few seconds.
- Both members chose different policies for "Writing code" at almost the same moment, and each page kept its own answer. Both Compare pages showed both answers, B's reason and "Discuss". When A later changed the answer and added a reason, B's Compare page showed the change without reloading. After both members had answered every activity, the Agreement page said that AI decisions are not available in shared projects.
- Reloading B's tab reopened the shared project. A third tab could not join with the used code and showed the server's message.
- The third tab was turned into a second tab of member B by copying B's `sessionStorage` into it, which is what the browser's "Duplicate tab" command does. Both tabs of B then typed a different reason for the same activity at almost the same moment. The tab that saved second showed the conflict notice, and "Use latest" replaced its text with the other tab's text. The same test with two tabs of member A and "Keep mine" saved the second tab's text, and the first tab showed it.
- Leave asked "Leave the shared project? You will not be able to open it again from this tab.", returned the tab to the setup page and cleared its `sessionStorage`. The other tab of the same member stayed in the project. `window.confirm` was replaced in the page by a stand-in that recorded the question and answered OK, so the browser's own dialog was not clicked.

One problem was found. In a tab 536 pixels wide, the conflict notice and the sync status were above the visible part of the page while the member typed the reason further down, so nothing on screen showed that the edit had not been saved. The notices that need attention now stay at the top of the window while the page scrolls (see "Shared-project pages" in Section 4). When the test was repeated, the notice and its buttons stayed visible above the answer being typed.

At a phone size (375 pixels wide, emulated in the same browser), the panel and the invite code fit the screen, but the top bar wraps "Leave shared project" onto three lines.

Not checked in this browser check: a lost connection (checked later; see "Reload check"), a project lost by the server, invite expiry, and clicking "Copy code", which would have replaced the contents of the computer's clipboard. Other browsers, real phones and two separate devices were not used in this check (see "Test on two devices").

### Reload check

A copy of the working tree without an `.env` file was served on 127.0.0.1, first by Vite's development server and then, as a production build, by Vite's preview server, both with the project's `vite.config.js`. Member A used a tab that opened the server directly. Member B used a second tab that reached the server through a relay, a small program on the same computer that passes the tab's traffic on to the server and stood in for B's Wi-Fi: stopping the relay cut B's connection, and starting it again restored it. Both tabs were in the browser used for the browser check.

Before the changes in "Page reloads", the same procedure with the development server, on the same version as James's test, showed what James had seen: B's page reloaded 47 ms after the connection returned. It showed Project setup, and of B's answers it showed only the one given online. A's Compare page still showed B's other answers as "Not selected", "View AI decisions" and the Agreement step stayed disabled, and nothing on the page said why.

With the changes and the development server:

- B answered one activity online. After the relay was stopped, B answered two more activities and typed a reason, and the status showed "Offline · edits kept".
- When the relay was started again, B's page reloaded by itself. It showed the same activity on the Preferences page with B's answer and reason, and the status became "Synced". A's Compare page showed all three of B's answers and the reason.
- A's Compare page said "“View AI decisions” becomes available once both members have answered every activity. You have 4 activities left, and Jamie has 1 activity left.", and the button and the Agreement step were disabled. At 768 × 1024 pixels, the size of an iPad mini held upright (emulated in the same browser), the note took two lines beside the button.
- Reloading B's page on the Compare page returned it to the Compare page.

The production build has no development client, so the page does not reload by itself. B answered two activities after the relay was stopped and then reloaded the page, and the browser showed its own error page because the page could not be loaded. After the relay was started again and the page was opened again in the same tab, it showed the same activity with B's answers, the status became "Synced", and A's Compare page showed the answers.

Not checked in this reload check: a second device and other browsers, which James's test covered later (see "Test on two devices"), and a reload in which the page loads but the server cannot be reached, which the page reload tests cover.

### Test on two devices

James used a version with the changes in "Page reloads" that did not yet include shared AI decisions and the TXT export, which had been built separately and were added afterwards. He used a shared project on two devices over a local network, one as member A and one as member B. On 2026-12-19 he reported that each of the following worked as described in Section 4:

- member A created a shared project and member B joined it with the invite code;
- each member answered on their own device, and each saw the other's answers;
- when both members changed the same item at the same time, a conflict appeared;
- member B answered while the device was offline, and the answers were kept and saved after the connection returned;
- member B could not change the assignment rules or the activities;
- the page showed that the project was no longer available once it had expired.

James used Chrome on Windows 11 and Chrome on an iPad, with the app served by `npm run dev` on the Windows computer. Shared AI decisions and the TXT export were not part of this test; see "Live test of shared AI decisions".

### Live test of shared AI decisions

On 2026-12-19 James tested the version this report describes, with every change in Section 4, on the same two devices and with `npm run dev`. The server called Gemini with the model `gemini-3.5-flash-lite`, which is also the default for Gemini in `server/ai.js`. He reported that each of the following worked:

- a decision asked for on one device showed "Evaluating…" and then the same result on the other device, without reloading, whichever member asked;
- changing an answer removed that activity's decision on both devices, and the decision could be asked for again;
- once every activity had a decision, both members exported TXT files with identical contents, and "Export .txt" could not be used while an activity had no decision;
- in a new shared project without assignment rules, each member saw the note meant for them on the Compare and Agreement pages, and after member A entered the rules, the note disappeared and "Get AI decision" became available;
- in an AI-led project saved on one device, a decision and the TXT export still worked.

The server log showed each shared decision ending with status 200 and being saved. The model's raw responses were not recorded.

### Server smoke test

A temporary script, not stored in the repository, sent HTTP requests to a real `npm run dev` server and a real `npm run preview` server on the same computer (127.0.0.1), without a browser or AI calls. On both servers, creating a project returned 201 and joining returned 200; both members saving different answers for the same activity returned 200 and kept both answers; a poll with no changes returned 204; the app page returned 200; and the existing AI endpoint `/api/decisions` still answered, with 405 to a GET request because it accepts only POST.

A second temporary script checked the AI decision route in the same way. It ran in a copy of the working files without the `.env` file, with no API key in the environment, so no AI provider could be called. On both servers, after member A saved the assignment rules and both members chose a policy for the same activity, member B's decision request returned 202 with that activity marked as being decided. The decision then ended with the message that AI suggestions are not configured, which member A's copy of the project showed as that activity's error, and no result was saved. A second request, from member A, also returned 202. A valid POST request to `/api/decisions` returned 503 (not configured), and the app page returned 200. The production build also passed in that copy.

### Mutation check

In a separate copy of the code, safeguards were removed one at a time to confirm that the tests notice each one.

Server (`server/sessions.js` and `server/sessionHandler.js`), checked with the server tests:

- the revision check that rejects outdated changes (see "Saving changes" in Section 4);
- clearing a decision when a preference changes;
- the check that only member A edits the assignment rules and activities;
- single use of invite codes;
- the join limit;
- ignoring outdated AI results;
- reading the token only from the header (the copy also accepted it from the URL);
- the same-origin check.

The server tests failed in all 8 cases.

Client (`src/sharedClient.js` and `src/useSharedProject.js`), checked with the client tests. Each of the 31 faults removed one of these safeguards:

- Saving (14): waiting for a typing pause; keeping one field's pause from holding back the others; saving an edit against the revision it started from; dropping an edit once a newly read version matches it; not sending an edit that matches the saved version; keeping an outdated edit as a conflict; recognizing a value this tab sent before a lost reply; keeping a change back to an earlier value after a lost reply; keeping such a change when a read from before the lost save arrives late, both when the read arrives and before sending (two faults); relying on a read that started after a lost reply, so that the save is not sent twice; keeping an edit the server refuses; sending one change at a time; saving the edits kept while offline once a read succeeds.
- Reading (8): ignoring replies with an older revision; reusing the project object when nothing changed; running one read at a time; running a read asked for during another read; retrying after 1, 2 and 5 seconds; not polling after a read that ends while the page is hidden; stopping the poll timer when the page is hidden; not letting a read for a project that was left delay the next one.
- Projects, members and activities (7): dropping edits for removed activities; no "removed on another device" message for one's own removal; refusing rule changes from member B before sending them; refusing activity changes from member B before sending them; treating a missing project as expired rather than as a network problem; treating a tab that is not a member the same way; `flush()` returning false when the member leaves with edits still waiting.
- The hook (2): stopping polling when the component unmounts; reading when the browser reports that it is back online.

The first version of this check had 10 faults and missed one: the code that starts polling repeated the check that allows only one read at a time, so removing the check in its main place changed nothing. The repeated check was removed. After the review by a separate AI agent (see the table above), the check was extended to 28 faults. In its first run, one fault went undetected because a test moved the clock forward before the read it was checking had finished; the test was corrected. Three faults were then added for a case found afterwards: a read that started before a lost save and arrives after it (see "Client synchronization" in Section 4). In the final run, the client tests failed in all 31 cases.

Pages (`src/App.jsx`, `src/SessionPanel.jsx` and `hasUnsavedEdits()` in `src/sharedClient.js`), checked with the page tests. Each of the 22 faults removed one of these safeguards:

- Saving to the shared project (4): sending answers, the assignment rules and new activities to the server instead of changing them only on this device (three faults); writing to `localStorage` only the project saved on this device, never the shared one.
- Members (6): member B cannot edit the rules and activities; the other member's answers cannot be opened; each page shows the member's own answers; no "Switch to second member" in a shared project; the top bar names the member using this tab; the member who starts the project is stored as member A.
- Leaving (5): asking before leaving; warning about unsaved edits; `hasUnsavedEdits()` reporting them; leaving without a question when the project is gone; forgetting the membership.
- Notices and navigation (7): showing the invite code; the notice when it expires; keeping one's own version after a conflict; naming the right activity in a conflict notice; the offline notice; the notice when the project is gone; the menu closing the panel.

The first run had 21 faults. All made the tests fail, but one (offering "Switch to second member") did so only after about two minutes, when the test process ran out of memory: a failed comparison of a page element made Node try to print the whole simulated page. The assertions were changed to compare true/false values instead, and that fault then failed the test in under a second. The fault for the invite-expiry notice was added together with its test. In the final run, the page tests failed in all 22 cases, each within 6 seconds.

Page reloads (`src/sharedClient.js`, `src/App.jsx` and `src/SessionPanel.jsx`), checked with the two page reload test files. Each of the 25 faults removed one of these safeguards:

- Keeping edits (4): writing unsaved edits to the tab's storage; restoring them when the page loads; sending them after the first read; keeping a value that was still being sent as possibly saved.
- Checking kept edits (7): restoring them only for the same project; only for the same member; rules only for member A; only the member's own answers; only known policies; only valid revisions; only valid values for a save whose reply may have been lost.
- Removing kept data (4): removing the kept edits when leaving; removing the stored step and activity when leaving; removing the kept edits when the project is no longer available; using the stored step and activity only for their own project.
- Pages (10): returning to the step; returning to the activity; storing them; moving to the last activity when the list has become shorter; showing the note about missing answers; counting this member's and the partner's answers rather than member A's and member B's; "1 activity" in the singular; no such note in a project saved only on this device; mentioning kept edits while a reloaded page cannot reach the server; the sentence about reloads in the offline notice.

The tests failed in all 25 cases, each within 9 seconds.

AI decisions and the TXT export (`server/ai.js`, `server/sessions.js`, `server/sessionHandler.js`, `src/sharedClient.js`, `src/DecisionBoard.jsx` and `src/App.jsx`), checked with the four new test files. Each of the 27 faults removed one of these safeguards:

- AI service (5): passing a caller's cancellation on to the provider request; reporting a cancelled call as cancelled instead of as an error; checking the input; sending the provider only the rules, the activity and both members' answers; the time limit for each request.
- Server (11): sharing one model call when both members ask for the same decision; cancelling a running decision when its inputs change, both in the store and in the call to the AI service (two faults); ignoring a result for changed inputs; starting nothing for an activity that already has a decision, both in the store and in the route (two faults); answering before the decision is finished; refusing requests when the route has no AI service; the same-origin check and accepting only JSON on the decision route (two faults); not leaving a decision pending after an unexpected error.
- Client (6): saving pending edits before asking for a decision and before exporting (two faults); showing the decision as being prepared as soon as the server answers; reading the latest version before exporting; refusing the export while a decision is being prepared, and while an activity has no decision (two faults).
- Pages (5): asking through the shared project instead of `/api/decisions`; showing a decision asked for by the other member; showing a failed decision; hiding its error as soon as a member asks again; exporting the version read from the server.

The first run set a 10-second limit for every test on the command line. All 27 faults were detected, but three of them (not passing the cancellation on, no time limit for the request, and answering only after the decision finished) only because tests reached that limit. Under `npm test`, which sets no limit, those tests would have waited forever instead of failing, so each test in the four new files got a limit of its own. Without the command-line limit, the fault that makes the server answer only after the decision finished still kept the run from ending: when a test with subtests reached its limit, its function went on and started its next subtest, which had no limit and waited forever. Each subtest now has its own limit as well. In the final run, without any limit on the command line, the tests failed in all 27 cases. The slowest case took 80 seconds, because a fault that makes requests wait forever is detected only when the tests reach their limits.

Request size (`server/sessionHandler.js`), checked with `server/sessionRequestSize.test.js`. The 3 faults were: the earlier 16 KB limit for changes; reading changes with the limit for other requests; and 64 KB for every request. The tests failed in all 3 cases.

Rules note (`src/App.jsx` and `src/DecisionBoard.jsx`), checked with `src/sharedProjectRules.test.js`. The 5 faults were: no note; the same note for both members; the Agreement page ignoring the note; the note also in a project on one device; and no note on the Compare page. The tests failed in all 5 cases.

## 6. Limitations

### Not yet tested or reviewed

- The 15-second request limit.
- Shared AI decisions with providers other than Gemini, and with other Gemini models. Only `gemini-3.5-flash-lite` was used in a live test.
- Approval of the pull request by another team member. A team member (GitHub: WJovan) reviewed it and requested changes; Section 4 describes the changes made in response (see "Request size"), and Section 5 the test on two devices that was requested. The changes to `server/ai.js`, a file maintained mainly by WJovan, were not yet part of the pull request when WJovan reviewed it.

### Design limitations

- Shared projects exist only in the memory of one Node process. Stopping `npm run dev` or `npm run preview` deletes every shared project. `npm run dev` also restarts itself, which deletes them too, whenever `vite.config.js`, a file it loads (`server/ai.js`, `server/sessions.js`, `server/sessionHandler.js` or `src/logic.js`) or an `.env` file changes.
- Unsaved edits are kept in the tab's `sessionStorage`, so they survive a reload of the page but not closing the tab, which also loses the membership (see below).
- With `npm run dev`, a page that lost its connection to the server still reloads itself once the connection returns; it now keeps the step, the activity and the unsaved edits. `npm run preview` does not reload the page.
- The Preferences page remembers the position of the activity being answered, not the activity itself. If an activity before it is removed, for example on another device, the page shows the following activity instead, also after a reload.
- A save that reaches the server only after the client has stopped waiting for it (15 seconds) can still be applied. If the member has changed that answer back to its saved value in the meantime, the late save replaces the member's choice. This case is not tested.
- If the TXT export is refused, for example while a decision is being prepared, the reason appears only briefly, in a message at the bottom right of the screen.
- A tab's membership is stored only in its `sessionStorage`, which the browser clears when the tab is closed; choosing Leave removes it as well. Because an invite code works only once, member B cannot rejoin the same project after that, and member A can only create a new project.
- Member A cannot get a new invite code for the same project. If the code expires before member B joins, A has to start a new shared project.
- If adding an activity fails, for example while offline, the typed name is cleared and the error appears only briefly, in a message at the bottom right of the screen.
- On a phone-sized screen, the top bar wraps "Leave shared project" onto three lines.
- A shared project has exactly two members. Support for more members is tracked in [Issue #11](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/issues/11), "Support more than two students in a project".
- Intended for a trusted network and simulated assignment data. `npm run dev` listens on all network interfaces, so other computers on the same network can reach it, and access to a shared project depends only on the invite code and the member tokens.

## 7. Conclusion

In the checks described in Section 5, the server side and the client synchronization code behaved as designed. Two simulated members could create and join a shared project, save their own answers without overwriting each other and read the same project state, and AI decisions were cleared in the same situations as in the single-device workflow. The client kept unsaved edits through network failures, conflicting changes, refused edits and late replies. A review by a separate AI agent found that an earlier version of the client could overwrite a change made in another tab without reporting a conflict; this and the other problems it found were fixed and are covered by tests, and the server's size limit, which it also noted, was left unchanged at first and fixed later (see "Request size" in Section 4). In the page tests, two copies of the app acting as separate devices could start and join a shared project, answer at the same time and see both answers and the same comparison without reloading, while the project saved on each device stayed unchanged. Two tabs of a real browser acting as the two members could do the same; that check found a conflict notice outside the visible part of a scrolled page, which was fixed. With shared AI decisions, tested with a simulated AI model, two members asking for the same decision at the same moment caused one model call, and both pages showed the same result. A decision whose inputs changed was cancelled and never saved, a failed decision appeared on both pages and either member could ask again, and both members exported identical TXT files written from the server's latest version. On real `npm run dev` and `npm run preview` servers without an API key, the decision route accepted requests and stored the configuration error for both members. The automated suite passed 203/203 tests in each of three runs after a test-setup problem that had made one earlier run fail was fixed (see "Page tests" in Section 5), and 263/263 in each of three runs after shared AI decisions and the TXT export were added to the pages before the page-reload changes. The production build succeeded, and in the final runs the mutation checks detected every deliberate fault.

James then tested the pages on two devices, with an iPad mini as member B, using a version of the app that also contained unfinished work on shared AI decisions. After B's connection was lost and restored, B's page reloaded, returned to Project setup and lost the answers given offline, and nothing explained why AI decisions could not be requested. A reloaded page now keeps the member's unsaved edits, step and activity, and the Compare page says how many answers are missing before "View AI decisions" becomes available. With these changes the suite passed 213/213 tests in each of three runs, the build succeeded, the mutation check detected all 25 deliberate faults, and the reload check in one browser behaved as designed. James then repeated his test on two devices with these changes and reported that creating and joining a project, answering on each device, conflicts, answers given offline, member B's permissions and the expired-project page all worked.

After a team member's review, the server accepts changes of up to 64 KB, so assignment rules of the full 8,000 characters can always be saved. With these changes, the suite passed 277/277 tests in each of three runs, the build succeeded, and the mutation check of the size limits detected all 3 deliberate faults. After James found that "Get AI decision" could not be used because the rules were empty, both pages now say who has to enter them; the suite then passed 279/279 tests in each of three runs, and the mutation check detected all 5 deliberate faults.

Finally, James tested the complete version on two devices, Chrome on Windows 11 and Chrome on an iPad, with Gemini (`gemini-3.5-flash-lite`), and reported that both members saw the same AI decisions, a changed answer removed its decision on both devices, both exported identical TXT files, the note about missing assignment rules appeared as designed, and a project on one device still received decisions. Apart from his tests, these results come from automated tests, a simulated browser page, scripted requests and tabs of one browser, all on one computer.

## 8. AI Assistance

| Item | Record |
|---|---|
| Tool and model | Claude Code with Claude Opus 5.5 (`claude-opus-5-5`). |
| Starting material | A written task description prepared with the AI coding assistant Codex (model version not recorded). It is not stored in this repository; the next row summarizes it. Claude Code also read this repository's `README.md`, `CLAUDE.md`, `DECISIONS.md` and source code. |
| What was asked | Plan and build cross-device collaboration for AI-led projects: two members on different devices each enter their own preferences, and both get the same comparison, AI decisions and TXT export. The description set the approach (Vite middleware with a REST API, polling, and storage in server memory) and these requirements: keep single-device and older projects working; stop concurrent changes from overwriting each other; avoid outdated or duplicate AI requests; keep the existing AI decision format and checks; leave environment settings and API keys as they are; keep the changes modular and backward compatible; add regression tests, and change existing tests only with James's permission; follow the project's documentation and AI disclosure rules. The server side, the client synchronization, the shared-project pages, and shared AI decisions with the TXT export have been built. After testing the pages on two devices, James also asked Claude Code why member B's page lost its answers after the connection returned and why AI decisions could not be requested, and then to fix these problems before adding shared AI decisions (see "Page reloads" in Section 4). After a team member reviewed the pull request, James asked Claude Code to align the request size limit with the 8,000 characters allowed for the rules and to record his test on two devices. When "Get AI decision" could still not be used after both members had answered every activity, he asked Claude Code to find out why and then to add a short note about missing assignment rules. |
| What it produced | The design in Section 4, the code and test files listed in Section 2, this report and the entries in `DECISIONS.md`. It also ran the checks in Section 5. |
