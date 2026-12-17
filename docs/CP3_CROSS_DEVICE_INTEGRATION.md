# CP3 Cross-Device Collaboration Integration Report

**Project:** AI Boundary Board

**Team:** Group 09

**Course checkpoint:** CP3, the third checkpoint of the course AI-in-the-Loop in Software Project Cycle (Fall 2026)

**Owner:** James

**Work period:** December 2026 (started 2026-12-17)

**Endpoints:** `/api/sessions`, `/api/sessions/join`, `/api/sessions/:id`

**Branch:** `feat/cross-device-synchronization`

**Status:** In progress (server side only; not yet used by the app's pages)

## 1. Objective

AI Boundary Board helps two students agree on how they may use AI in a group assignment. In an AI-led project, the members paste the assignment rules (what the assignment says about AI use). For each activity, such as brainstorming or debugging, each member chooses a preferred policy (AI Allowed, AI Limited or AI Not Allowed) and gives a reason; these are the member's preferences. An AI model then proposes a policy for each activity based on the rules, and this proposal is called an AI decision. Projects saved before this workflow existed keep the older human-led workflow, in which the members decide the policies themselves.

Today a project is stored only in one browser's `localStorage`, so both members take turns on the same device (see "Current limitations" in [README.md](../README.md)).

The objective is to let each member use their own device in new AI-led projects:

1. Member A creates a shared project and receives an invite code.
2. Member B enters the code on another device and joins the same project.
3. Each member enters only their own preferences. Both see the same comparison of their answers and the same AI decisions, and both can export the same TXT summary.

Projects that stay on one device, the built-in sample project ("Try sample project") and older human-led projects must keep working as before.

This report explains what was built, why it was designed this way, which checks were actually run, and what has not been tested.

## 2. Scope of This Change

| File | Purpose |
|---|---|
| `server/sessions.js` (new) | Keeps shared projects on the server and enforces the behavior described in Section 4. |
| `server/sessionHandler.js` (new) | HTTP routes under `/api/sessions`. Like the existing AI endpoint in `server/ai.js`, they refuse requests that a browser sends from another website (same-origin check) and accept changes only as JSON. |
| `vite.config.js` (changed) | Adds these routes to `npm run dev` and `npm run preview`. The AI endpoint setup is unchanged. |
| `server/sessions.test.js` (new) | 22 tests, which `node --test` counts as 34 because one of them has 12 sub-cases. Section 5 describes what they cover. |
| `DECISIONS.md` (changed) | Adds an entry that records the design decisions and the AI assistance for the server side. |
| `docs/CP3_CROSS_DEVICE_INTEGRATION.md` (new) | This report. |

No other existing file was changed, and no existing test was modified.

## 3. Shared Project API

| Request | What it does |
|---|---|
| `POST /api/sessions` | Member A creates a shared project. The response contains the project's `sessionId`, A's token and the invite code. |
| `POST /api/sessions/join` | Member B joins with the invite code. The response contains the `sessionId` and B's token. |
| `GET /api/sessions/:id?since=<revision>` | `:id` is the `sessionId`. Returns the latest project, or 204 (no content) if nothing has changed since that revision. |
| `PATCH /api/sessions/:id` | Saves one change: a member's choice or reason for one activity, the assignment rules, or an added or removed activity. |

A *token* is a random secret that identifies one member. Every request after creating or joining must send it as `Authorization: Bearer <token>`; a token placed in the URL is not accepted. A *revision* is a number that increases each time the shared project changes, so a device can tell whether its copy is current. In URLs and in the code, a shared project is called a session (hence `/api/sessions` and `sessionId`); `server/sessions.js` stores each one as a room and calls member A seat 0 and member B seat 1.

## 4. Design Decisions

The task description (see Section 8) set the general approach: a REST API served by Vite middleware (request handlers that run inside the `npm run dev` and `npm run preview` servers, like the existing AI endpoint), polling, and storage in server memory. The details below were drafted with Claude Code and approved by James on 2026-12-17, before the code was written.

### Getting updates

Devices are meant to ask the server for changes about once per second (polling). Only the server side exists so far: when a device sends the revision it already has and nothing has changed, the server answers 204 without a body.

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

## 5. Verification

All checks ran on 2026-12-18 on Windows 11 with Node 24.13.0 and npm 11.6.3. Automated tests use simulated data and never call an AI provider.

| Verification | Code tested | Result |
|---|---|---|
| Automated tests (`npm test`) | `main`, before this change | 142/142 passed |
| Production build (`npm run build`) | `main`, before this change | Passed |
| Automated tests (`npm test`) | This change | 176/176 passed, as counted by `node --test`; 34 come from the new test file |
| Production build (`npm run build`) | This change | Passed; the process ended by itself, so loading the configuration left no timer running |
| Server smoke test | This change | Passed on both `npm run dev` and `npm run preview` |
| Mutation check | This change | All 8 deliberate faults were detected |

### Automated tests

The 22 new tests cover:

- Creating and joining: creating a project without the member's token appearing in the returned project data, rejecting invalid project details, joining once with an invite code, invite and project expiry, and the join limit.
- Access and changes: access only with a member's own token, both members answering at the same time, rejecting outdated changes with the latest value, permissions, rejecting invalid changes, and no new revision for an unchanged value.
- AI decisions: clearing decisions when the assignment rules or a preference changes or an activity is removed; one decision at a time, with duplicate requests shared; showing a failed decision to both members and allowing a retry; and releasing a decision stuck for more than 2 minutes.
- Limits: the number of open projects, tested with a lower limit.
- HTTP routes: creating, joining, polling and saving changes over HTTP; refusing unsafe or malformed requests; the join limit by client address; and passing requests for other addresses on to the rest of the server.

Two properties are not tested directly: that the server stores only token hashes, and that no background timer starts. The second was checked through the production build in the table above. The existing tests passed without modification.

### Server smoke test

A temporary script, not stored in the repository, sent HTTP requests to a real `npm run dev` server and a real `npm run preview` server on the same computer (127.0.0.1), without a browser or AI calls. On both servers, creating a project returned 201 and joining returned 200; both members saving different answers for the same activity returned 200 and kept both answers; a poll with no changes returned 204; the app page returned 200; and the existing AI endpoint `/api/decisions` still answered, with 405 to a GET request because it accepts only POST.

### Mutation check

In a separate copy of the code, eight safeguards were removed one at a time to confirm that the new tests notice each one:

- the revision check that rejects outdated changes (see "Saving changes" in Section 4);
- clearing a decision when a preference changes;
- the check that only member A edits the assignment rules and activities;
- single use of invite codes;
- the join limit;
- ignoring outdated AI results;
- reading the token only from the header (the copy also accepted it from the URL);
- the same-origin check.

The new tests failed in all 8 cases.

## 6. Limitations

### Not yet tested or reviewed

- The browser interface. The app's pages do not use shared projects yet.
- Two separate devices, phones, or access over a local network.
- Calls to a live AI provider. None were made.
- Use by people outside the team.
- Review of the code by another team member.

### Design limitations

- Shared projects exist only in the memory of one Node process. Stopping `npm run dev` or `npm run preview` deletes every shared project. `npm run dev` also restarts itself, which deletes them too, whenever `vite.config.js`, a file it loads (`server/ai.js`, `server/sessions.js`, `server/sessionHandler.js` or `src/logic.js`) or an `.env` file changes.
- A shared project has exactly two members. Support for more members is tracked in [Issue #11](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/issues/11), "Support more than two students in a project".
- Intended for a trusted network and simulated assignment data. `npm run dev` listens on all network interfaces, so other computers on the same network can reach it, and access to a shared project depends only on the invite code and the member tokens.

## 7. Conclusion

In the checks described in Section 5, the server side of shared projects behaved as designed. Two simulated members could create and join a shared project, save their own answers without overwriting each other and read the same project state, and AI decisions were cleared in the same situations as in the single-device workflow. The automated suite passed 176/176 tests, the production build succeeded, and the smoke test showed that the new routes respond correctly in both the dev and preview servers while the existing AI endpoint still answers.

These results come from automated tests and scripted requests on one computer. The app's pages do not use shared projects yet and no live AI call was made, so this change alone does not let two students collaborate from the browser.

## 8. AI Assistance

| Item | Record |
|---|---|
| Tool and model | Claude Code with Claude Opus 5.5 (`claude-opus-5-5`). |
| Starting material | A written task description prepared with the AI coding assistant Codex (model version not recorded). It is not stored in this repository; the next row summarizes it. Claude Code also read this repository's `README.md`, `CLAUDE.md`, `DECISIONS.md` and source code. |
| What was asked | Plan and build cross-device collaboration for AI-led projects: two members on different devices each enter their own preferences, and both get the same comparison, AI decisions and TXT export. The description set the approach (Vite middleware with a REST API, polling, and storage in server memory) and these requirements: keep single-device and older projects working; stop concurrent changes from overwriting each other; avoid outdated or duplicate AI requests; keep the existing AI decision format and checks; leave environment settings and API keys as they are; keep the changes modular and backward compatible; add regression tests, and change existing tests only with James's permission; follow the project's documentation and AI disclosure rules. Only the server side has been built so far. |
| What it produced | The design in Section 4, the three new code files and the change to `vite.config.js` listed in Section 2, this report and the entry in `DECISIONS.md`. |
| Human review | Design: approved by James on 2026-12-17, before the code was written. Code: no review is recorded yet. |
