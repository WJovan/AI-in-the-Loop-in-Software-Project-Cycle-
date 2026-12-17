# CP3 Cross-Device Collaboration Integration Report

**Project:** AI Boundary Board

**Team:** Group 09

**Course checkpoint:** CP3, the third checkpoint of the course AI-in-the-Loop in Software Project Cycle (Fall 2026)

**Owner:** James

**Work period:** December 2026 (started 2026-12-17)

**Endpoints:** `/api/sessions`, `/api/sessions/join`, `/api/sessions/:id`

**Branch:** `feat/cross-device-synchronization`

**Status:** In progress (server side and client synchronization done; not yet used by the app's pages)

## 1. Objective

AI Boundary Board helps two students agree on how they may use AI in a group assignment. In an AI-led project, the members paste the assignment rules (what the assignment says about AI use). For each activity, such as brainstorming or debugging, each member chooses a preferred policy (AI Allowed, AI Limited or AI Not Allowed) and gives a reason; these are the member's preferences. An AI model then proposes a policy for each activity based on the rules, and this proposal is called an AI decision. Projects saved before this workflow existed keep the older human-led workflow, in which the members decide the policies themselves.

Today a project is stored only in one browser's `localStorage`, so both members take turns on the same device (see "Current limitations" in [README.md](../README.md)).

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
| `server/sessionHandler.js` (new) | HTTP routes under `/api/sessions`. Like the existing AI endpoint in `server/ai.js`, they refuse requests that a browser sends from another website (same-origin check) and accept changes only as JSON. |
| `vite.config.js` (changed) | Adds these routes to `npm run dev` and `npm run preview`. The AI endpoint setup is unchanged. |
| `src/sharedClient.js` (new) | Keeps one browser tab in sync with a shared project: it reads changes, saves this member's edits and reports a sync status. It does not depend on React. |
| `src/useSharedProject.js` (new) | A React hook that connects a page to `src/sharedClient.js`. |
| `server/sessions.test.js` (new) | 22 server tests, which `node --test` counts as 34 because one of them has 12 sub-cases. |
| `src/sharedClient.test.js` (new) | 21 tests in which several clients work against the real server routes. |
| `src/useSharedProject.test.js` (new) | 1 test of the hook under React StrictMode. |
| `DECISIONS.md` (changed) | Adds an entry that records the design decisions and the AI assistance for the server side. |
| `docs/CP3_CROSS_DEVICE_INTEGRATION.md` (new) | This report. |

No other existing file was changed, and no existing test was modified. The app's pages, such as `src/App.jsx`, do not use the new client yet. Section 5 describes what the tests cover.

## 3. Shared Project API

| Request | What it does |
|---|---|
| `POST /api/sessions` | Member A creates a shared project. The response contains the project's `sessionId`, A's token and the invite code. |
| `POST /api/sessions/join` | Member B joins with the invite code. The response contains the `sessionId` and B's token. |
| `GET /api/sessions/:id?since=<revision>` | `:id` is the `sessionId`. Returns the latest project, or 204 (no content) if nothing has changed since that revision. |
| `PATCH /api/sessions/:id` | Saves one change: a member's choice or reason for one activity, the assignment rules, or an added or removed activity. |

A *token* is a random secret that identifies one member. Every request after creating or joining must send it as `Authorization: Bearer <token>`; a token placed in the URL is not accepted. A *revision* is a number that increases each time the shared project changes, so a device can tell whether its copy is current. In URLs and in the code, a shared project is called a session (hence `/api/sessions` and `sessionId`); `server/sessions.js` stores each one as a room and calls member A seat 0 and member B seat 1.

## 4. Design Decisions

The task description (see Section 8) set the general approach: a REST API served by Vite middleware (request handlers that run inside the `npm run dev` and `npm run preview` servers, like the existing AI endpoint), polling, and storage in server memory. Claude Code then drafted a written plan with the details below, and James approved it on 2026-12-17, before any code was written; the plan is not stored in this repository. A few details were not part of that plan and were chosen during implementation: the numbers in the join limit (10 wrong codes, 10 minutes), the 2-minute limit after which an AI decision counts as stuck, and the client details listed at the end of "Client synchronization". James has not reviewed these yet.

### Getting updates

`src/sharedClient.js` asks the server for changes about once per second (polling) and sends the revision it already has; if nothing has changed, the server answers 204 without a body. The app's pages do not use the client yet.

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

### Permissions

Only member A can edit the assignment rules and the list of activities. Each member can edit only their own choice and reason; the server identifies the member from the token, not from data in the request. Each member sees the other member's answers as soon as they are saved. James made two of these choices on 2026-12-17: that only member A edits the assignment rules and activities, and that answers are visible immediately.

Not chosen: hiding answers until both members have answered. Answers would be more independent, but James preferred immediate visibility.

### Clearing AI decisions

The behavior matches the existing single-device workflow. Editing the assignment rules clears every decision, and editing a preference clears that activity's decision; README describes both. Removing an activity also removes both members' answers and its decision, as `removeActivity` in `src/App.jsx` does. A decision request still running for an affected activity is cancelled, and its result is ignored.

Not chosen: reusing the check in `src/DecisionBoard.jsx`, which ignores a late result if the project object changed while waiting. With polling, the project object is replaced whenever new data arrives, so that check would also throw away valid results.

### AI decision requests

One decision runs at a time per project, as on the existing decision board; while it runs, a request for another activity is refused with HTTP 409. If both members ask for the same activity with the same inputs, they share one request. A decision still running after 2 minutes is treated as stuck: the next request cancels it and starts a new one. If a decision fails, both members see the error and either one can try again. These server functions exist and are tested, but no HTTP route exposes them yet, so shared projects cannot call an AI provider.

Not chosen: letting each device call the existing `/api/decisions` endpoint. The result would reach only the device that asked, and two devices asking at once would duplicate the model call.

### Client synchronization

`src/sharedClient.js` follows these rules:

- An edit appears on screen at once and is kept as an unsaved edit until the server confirms it. A policy choice is saved at once. Typed text is saved after a typing pause, that is, 400 ms without typing in that field; typing in one field does not hold back the others. A reason and a policy entered for the same activity before saving are sent in one request.
- Changes are sent one at a time: the next one is sent only after the server has answered the previous one. Only one read runs at a time. A reply with an older revision than the one on screen is ignored, so a late reply never rolls the screen back. A read that finds no changes keeps the same project object, so the page does not redo its work on every poll.
- Each unsaved edit remembers the revision of the item it started from and is saved against that revision. If the item was changed elsewhere in the meantime, the server rejects the save with HTTP 409 (see "Saving changes"), even when the newer version has already reached this tab. The edit stays on screen and the status becomes conflict. The member then either keeps their own version, which is saved over the latest one, or takes the latest version. The conflict ends by itself if the latest version comes to match the edit.
- When a request fails, gets no answer within 15 seconds, or gets a server error, the status becomes offline and the edits stay on screen. The client reads again after 1 second, then 2 seconds, then every 5 seconds. Once a read succeeds, it saves the kept edits and skips any the server already has. If the reply to a save was lost, the client allows for the server already holding that value: finding it there is not treated as a conflict, and changing the answer back afterwards is still saved, even when a read that started before the failure arrives after it.
- When the server refuses an edit, for example text over a length limit, the edit stays on screen, the status becomes rejected and the error shows the server's message. The edit is sent again only after the member changes it.
- An unsaved edit for an activity that was removed on another device is dropped, and the client reports this to the page. No message appears when the member removed the activity themselves.
- Polling pauses while the page is hidden. The client reads at once when the page is shown again or when the browser reports that it is back online.
- Each tab stores its `sessionId`, seat and token in its own `sessionStorage`, apart from the single-device project in `localStorage`. A reloaded tab continues the shared project, and leaving removes the stored values.
- `flush()` sends pending edits at once, without waiting for a typing pause, and reports whether everything was saved. It returns false when something cannot be saved yet (offline, a conflict, a rejected edit or an expired project) or when the member leaves first. The pages are meant to call it before moving to another activity, leaving the project or exporting, so that a just-typed answer is saved at once, and to keep the member on the page and show the status when it returns false.
- The status given to the page is one of: idle (no shared project in this tab), connecting, saving, synced, offline, conflict, rejected, or expired (the project is gone or this tab is no longer a member).

These client details were added during implementation and have not yet been reviewed by James:

- the 15-second limit for each request;
- the choice between one's own and the latest version after a conflict;
- keeping an edit the server refuses on screen, with its own status (rejected);
- what `flush()` reports when something cannot be saved yet, and what the pages are meant to do then;
- not retrying activity changes automatically. Adding or removing an activity waits only for a change already being sent, not for a typing pause. If it fails, the member sees an error and the change is not sent again, because if the failed request did reach the server, sending it again could add the same activity twice.

Not chosen: saving every keystroke at once, which would send one request per character, or saving only when a field loses focus, which would keep unsaved text for longer.

## 5. Verification

The review by a separate AI agent took place on 2026-12-17. All other checks ran on 2026-12-18 on Windows 11 with Node 24.13.0 and npm 11.6.3. Automated tests use simulated data and never call an AI provider.

| Verification | Code tested | Result |
|---|---|---|
| Automated tests (`npm test`) | `main`, before shared projects | 142/142 passed |
| Production build (`npm run build`) | Same | Passed |
| Automated tests (`npm test`) | Server side | 176/176 passed, as counted by `node --test`; 34 come from `server/sessions.test.js` |
| Production build (`npm run build`) | Same | Passed; the process ended by itself, so loading the configuration left no timer running |
| Server smoke test | Same | Passed on both `npm run dev` and `npm run preview` |
| Mutation check, server | Same | All 8 deliberate faults were detected |
| Review by a separate AI agent | An earlier version of the client code, its tests and this report | Found problems that were then fixed, except the server's size limit; see Sections 6 and 8 |
| Automated tests (`npm test`) | Client synchronization: this change, on top of the server side | 198/198 passed; 22 come from the two client test files |
| Production build (`npm run build`) | Same | Passed |
| Mutation check, client | Same | All 31 deliberate faults were detected in the final run (see below) |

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

### Server smoke test

A temporary script, not stored in the repository, sent HTTP requests to a real `npm run dev` server and a real `npm run preview` server on the same computer (127.0.0.1), without a browser or AI calls. On both servers, creating a project returned 201 and joining returned 200; both members saving different answers for the same activity returned 200 and kept both answers; a poll with no changes returned 204; the app page returned 200; and the existing AI endpoint `/api/decisions` still answered, with 405 to a GET request because it accepts only POST.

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

The first version of this check had 10 faults and missed one: the code that starts polling repeated the check that allows only one read at a time, so removing the check in its main place changed nothing. The repeated check was removed. After the review described in Section 8, the check was extended to 28 faults. In its first run, one fault went undetected because a test moved the clock forward before the read it was checking had finished; the test was corrected. Three faults were then added for the late-read case described in Section 8. In the final run, the client tests failed in all 31 cases.

## 6. Limitations

### Not yet tested or reviewed

- The browser interface. The app's pages do not use shared projects yet.
- The client in a real browser. Its tests run in Node; network failures and timers are simulated, and the hook test uses a stand-in for the server.
- The 15-second request limit.
- Two separate devices, phones, or access over a local network.
- Calls to a live AI provider. None were made.
- Use by people outside the team.
- Review of the code by another team member.

### Design limitations

- Shared projects exist only in the memory of one Node process. Stopping `npm run dev` or `npm run preview` deletes every shared project. `npm run dev` also restarts itself, which deletes them too, whenever `vite.config.js`, a file it loads (`server/ai.js`, `server/sessions.js`, `server/sessionHandler.js` or `src/logic.js`) or an `.env` file changes.
- Assignment rules longer than about 5,400 Chinese characters cannot be saved, although the page allows 8,000 characters: the server refuses requests larger than 16 KB (16,384 bytes), and each Chinese character takes 3 bytes. The client keeps such text on screen and shows the server's message.
- Unsaved edits exist only in the tab's memory, so closing or reloading the tab before they are saved loses them.
- A save that reaches the server only after the client has stopped waiting for it (15 seconds) can still be applied. If the member has changed that answer back to its saved value in the meantime, the late save replaces the member's choice. This case is not tested.
- A tab's membership is stored only in its `sessionStorage`, which the browser clears when the tab is closed. Because an invite code works only once, member B cannot rejoin the same project after closing the tab, and member A can only create a new project.
- A shared project has exactly two members. Support for more members is tracked in [Issue #11](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/issues/11), "Support more than two students in a project".
- Intended for a trusted network and simulated assignment data. `npm run dev` listens on all network interfaces, so other computers on the same network can reach it, and access to a shared project depends only on the invite code and the member tokens.

## 7. Conclusion

In the checks described in Section 5, the server side and the client synchronization code behaved as designed. Two simulated members could create and join a shared project, save their own answers without overwriting each other and read the same project state, and AI decisions were cleared in the same situations as in the single-device workflow. The client kept unsaved edits through network failures, conflicting changes, refused edits and late replies. A review by a separate AI agent found that an earlier version of the client could overwrite a change made in another tab without reporting a conflict; this and the other problems it found were fixed and are covered by tests, except the server's size limit described in Section 6. The automated suite passed 198/198 tests, the production build succeeded, and in the final runs the mutation checks detected every deliberate fault.

These results come from automated tests and scripted requests on one computer. The app's pages do not use shared projects yet and no live AI call was made, so two students cannot yet collaborate from the browser.

## 8. AI Assistance

| Item | Record |
|---|---|
| Tool and model | Claude Code with Claude Opus 5.5 (`claude-opus-5-5`). |
| Starting material | A written task description prepared with the AI coding assistant Codex (model version not recorded). It is not stored in this repository; the next row summarizes it. Claude Code also read this repository's `README.md`, `CLAUDE.md`, `DECISIONS.md` and source code. |
| What was asked | Plan and build cross-device collaboration for AI-led projects: two members on different devices each enter their own preferences, and both get the same comparison, AI decisions and TXT export. The description set the approach (Vite middleware with a REST API, polling, and storage in server memory) and these requirements: keep single-device and older projects working; stop concurrent changes from overwriting each other; avoid outdated or duplicate AI requests; keep the existing AI decision format and checks; leave environment settings and API keys as they are; keep the changes modular and backward compatible; add regression tests, and change existing tests only with James's permission; follow the project's documentation and AI disclosure rules. |
| What it produced | The design in Section 4, the code and test files listed in Section 2, this report and the entry in `DECISIONS.md`. |
