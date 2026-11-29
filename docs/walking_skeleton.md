# Group 09 — CP2 Team Sessions

**Course:** AI-in-the-Loop in Software Project Cycle\
**Project:** AI Boundary Board\
**GitHub:**[ https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-)

# PART A — WALKING SKELETON WORKSHEET

# Walking Skeleton: Team Worksheet

## One session, all three of you together | about 75 minutes | one worksheet per team

**What this is.** A single working session where your team gets the thinnest possible version of your tool running from input to output, together. It does not need to be good. It needs to **run**, and all three of you need to have had your hands on it.

**What this is not.** It is not a list of things to finish. If you only complete Parts 1 to 4, that is a good session. Your teamwork during these 75 minutes matters more than how much code you end up with.

**When.** First of the two team sessions, before merge day and before you submit CP2: by **28 November 2026 (session recorded in the team notes)**. Pick a time when all three of you can be together, in the same room or on one call where you can share a screen.

**Already have something running?** Good. Part 2 has a route for you: you trace the path together, then build the next thin slice.

**What you hand in (for CP2).**

1. This worksheet, filled in and saved in your repo as docs/walking_skeleton.md
2. A link to the **merged pull request** from this session

*Companion pages: team_sessions_guide.md (what both team sessions are for) and merge_day_worksheet.md (the next session).*

**Before you start (5 minutes, everyone).** Each of you will build a piece, so make sure **everyone can clone the repo and run the project on their own machine**. You will also need **one shared screen** for connecting the pieces (Part 3b) and for the review (Part 4). API keys stay in environment variables. Never paste a key into the worksheet, the PR or a chat.



---



## How to use this worksheet

- **One person types** into this file while everyone talks. Swap the typist at each Part.
- Answers can be short. A sentence is fine.
- ★ marks the parts to protect if time runs short. Parts without a ★ can be shortened or skipped. Write "skipped, no time" and move on; that is a fine answer.
- If something blocks you, **do not hide it**. Write it in Part 5. A blocker found now is the point of this session.



---



## Part 1 ★ | Say what the tool does in one sentence (10 min)

Take turns: each person writes their own sentence **alone for 2 minutes**, then read all three aloud and agree on one.

> Our tool helps **[who]** to **[do what]** by **[how, in plain words]**.

| <br>                       | **Sentence**                                                                                                                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Person A — 黃金山 (112550177) | AI Boundary Board helps students compare their AI usage preferences, identify disagreements, and create a shared agreement through human discussion.                                                 |
| Person B — 曾健倫 (112550114) | AI Boundary Board provides an easier method to discuss each group member’s AI usage and preferences. It allows the group to come to a conclusion on what is the best method for the overall project. |
| Person C — 邱建錡 (112550132) | AI Boundary Board helps group members identify differences in their views and build a clear agreement through human discussion, with optional AI support.                                            |
| **Agreed sentence** | Not recorded verbatim in the session notes. Suggested current summary for team confirmation: AI Boundary Board helps students compare AI-use preferences and receive AI-generated policy decisions, supporting evidence, and activity suggestions based on simulated assignment rules. |

**Did all three sentences match?** Not exactly. All concerned AI-use boundaries, but members emphasized discussion, consensus, and optional AI support differently.

If they did not match, that is a useful finding. Write down the difference you had to settle:

> On 28 November, the team discussed the existing human-led design and a possible AI-led approach (documented in PR #19). The AI-led workflow was subsequently implemented through PR #23 and merged on 29 November. The exact wording agreed during the session was not recorded.

## Part 2 ★ | Draw the path and split the work (10 min)

**1. Draw the path (3 min).** On a whiteboard, paper or shared screen, draw the shortest path from **what the user gives the tool** to **what the tool gives back**. Three to five boxes is plenty.

[Project setup + assignment rules] -> [Two students enter AI preferences] -> [Compare] -> [AI policy decision + rule evidence + recommendations] -> [Export TXT]

*Current new-project path after PR #23 (29 November). At the 28 November session, the running path was still human-led: compare -> proposed agreement -> export.*

**2. Check where you are.** *Can we do our main task from start to finish today, on one machine, without faking anything?*

☐ **No (Route 1).** Decide the smallest piece of this path that would count as "it runs" (one example going through). Cut everything else. Today you build that.

☑ **Yes (Route 2).** Your skeleton already walks. First **trace it (about 5 min):** for each box, someone **who did not write it** opens the code and explains it in a minute. Mark any box only its author could explain, and anything still hard-coded or faked. Then choose **the next thin slice** to build today, the first of these that applies:

1. something on the path that is still **faked or hard-coded**
2. **the second person:** CP2 needs a prototype "two people can use together"; if only one user can use it, connect the second
3. **one failure state** for the AI call (a time-out or a broken reply), with a test that uses a fake model (Week 11)

**Our goal for today** (one example, going in as \_\_\_\_, coming out as \_\_\_\_; or, Route 2: the slice we chose):

> Check that a saved agreement can be reopened, edited, and exported again (Issue #10, PR #18). This was an already implemented slice reviewed during the 28 November session, not newly built then. A session-specific new skeleton slice has not been identified in the available notes. The AI-led implementation was completed later through PR #23 (merged 29 November). The latest *post-merge* `main` check recorded **133/133 automated tests passing** and a successful production build; these were not performed during the 28 November session.\
> **Session details:** Group 09, AI Boundary Board; online meeting, 28 November 2026; meeting time 22:00; current code steward 曾健倫.

**3. Split the building (with the hand-offs agreed).** Give each person, or each pair, **one building task**: usually one box, or one connection between boxes. Before anyone starts, agree **what each piece receives and returns** (for example "the model step receives the ticket text and returns {category, summary}"). This is what lets the pieces connect in Part 3.

| **Person or pair** | **Building task** | **Receives** | **Returns** | **Branch name** |
| ------------------ | -------------------- | ------------ | ----------- | --------------- |
| 黃金山 (112550177) | Verify reopening, editing and re-exporting a saved agreement (PR #18, built before the session) | Existing saved policies | Edited policy and exported TXT | `feat/reopen-saved-agreement` / PR #18 |
| 曾健倫 (112550114) | Discuss AI-led policy design during session; implement decisions and recommendations afterward | Simulated assignment rules, activity and two student preferences | Policy/clarification, rule evidence and activity-specific recommendations | `feat/ai-decisions-and-recommendations` / PR #23 (after session) |
| 邱建錡 (112550132) | Explain existing optional AI Suggestions implementation and its connection to the human-led flow | Activity and two preference selections | Optional suggestions for students to review, not final policies | `feat/AI-suggestion` / PR #16 (existing component) |

**Route 2 only: boxes only their author could explain** (these become a pairing or review task after today):

For the two reviewed components, no author-only explanation was identified. 黃金山 explained how James's AI Suggestions feature generates optional suggestions and requires user approval before applying them. 邱建錡 (James) explained how 黃金山's Edit Saved Agreement feature allows users to reopen saved agreements and update decisions. Cross-explanations for the other workflow components were not recorded.

**Things we are leaving out on purpose today:** The AI-led implementation was not part of the 28 November walking-skeleton session. PR #19 only documented the proposal; PR #23 implemented it afterward and was merged on 29 November.

## Part 3 ★ | Build your piece, then connect them together (30 min)

**3a. Build (20 min, separately).** Each person or pair builds their task on their own branch, using the hand-offs from Part 2. AI tools are fine, but **you must be able to explain what you keep**. Stuck for about five minutes? **Fake it at your edge:** return a hard-coded answer in the agreed format so the others are not blocked, and write down what you faked.

**3b. Connect (10 min, together, one shared screen).** Bring the pieces into one branch (skeleton), **one piece at a time, in path order**. For each piece:

1. **Someone who did not write it** reads it and says in one or two sentences what it does. The author corrects them if needed
2. Merge it into skeleton and **run the example through**
3. If the connection fails, fix it together: usually the hand-off format did not match

| **Piece** | **Built by** | **Explained by** | **Connected? (yes / with a fix / not yet)** | **What we had to fix at the connection** |
| --------- | ------------ | ---------------- | ------------------------------------------- | ---------------------------------------- |
| AI Suggestions (PR #16) | 邱建錡 (James) | 黃金山 | Yes — existing on `main` before this session | No integration fix recorded |
| Edit Saved Agreement (PR #18) | 黃金山 | 邱建錡 | Yes — merged into `main` on 28 November | No integration fix reported |
| AI decisions and recommendations (PR #23, after the session) | 曾健倫 (Kimi) | Independent cross-explanation not recorded | Yes — merged into `main` on 29 November, outside the walking-skeleton session | No merge conflict reported; independent live assessment completed afterward |

**Where did it first run end to end?** (a time, or "not yet")

The existing human-led prototype already ran end to end before the 28 November session (initial prototype PR #7). On 29 November, the merged AI-led workflow also ran using the sample project: brainstorming `allowed`, writing code `not_allowed`, debugging `limited`, and final report `limited`; the TXT export included those decisions, supporting rules and recommendations. This later run should not be presented as work performed during the session.

**Merge record:** PRs #14, #17, #18, #13 and #19 merged on 28 November. PRs #20, #21, #22 and #23 merged on 29 November, in that order.

**What did we fake or stub?** (it is fine to fake things; write them down so you do not forget)

> During the walking-skeleton session, tests of provider behavior used mocked responses; live AI features required private API configuration. PR #19 was documentation only. The proposed AI-led flow was **implemented later** in PR #23. After all merges, `main` passed 133/133 automated tests and a production build. A separate 10-case live `/api/decisions` evaluation recorded 10/10 HTTP 200 and automatic category/structure checks; **independent human semantic review is still pending**. No new session-specific stubs or fixes were recorded.



---



## Part 4 ★ | Open the pull request together (15 min)

1. Open **one pull request** from your skeleton branch to main (it keeps everyone's commits, so all three of you show in the history), using your PR template. Fill in **"What this PR does"** in your own words, with the **author reading it aloud**.
2. The **current code steward** reviews it **on screen with everyone watching**. The steward leaves at least one real comment: a question, a concern, or a specific suggestion. "Looks good" on its own does not count.
3. The author responds to the comment (answers it or changes the code).
4. The steward approves and merges.

If your team is changing stewards, the incoming steward approves this one as their first action. If you are unsure whose turn it is, check DECISIONS.md.

| <br>                             | <br>                                                                                                                                                                                                                                                                                   |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Link to the merged PR            | PR #18:[ https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/18](https://github.com/WJovan/AI-in-the-Loop-in-Software-Project-Cycle-/pull/18) — merged 28 November 2026 (work was implemented before the session; a separate skeleton PR has not been identified) |
| Steward who reviewed             | James (`james-0520`) is listed in the session notes as reviewer of PR #18; this is not evidence that he was the designated steward during the session.                                                                                                                                                                                                                                              |
| Steward's comment (copy it here) | No written review comment is recorded for PR #18; approval body is empty.                                                                                                                                                                                                              |
| How the author answered          | No written response recorded because no written comment was submitted.                                                                                                                                                                                                                 |

**Add one line to DECISIONS.md** about the biggest choice you made today (for example, what you cut, what you faked, or a hand-off format you agreed):

> The team discussed an AI-led decision flow as a future direction on 28 November (Decision 003 / PR #19). This was implemented and merged afterward as PR #23 on 29 November. **Testing evidence recorded later:** final `main` at commit `8cc33f3` passed 133/133 automated tests and `npm run build`; the sample project exported its policy TXT, and D01–D10 live API tests recorded 10/10 HTTP 200 and 10/10 automatic checks. These later checks do not retroactively establish that the walking-skeleton session completed a new merged skeleton PR.

## Part 5 | Team check (5 min)

Answer these together, honestly. Nobody is graded on how good the answers sound.

1. **What worked well in how we worked together today?**\
   The team discussed the workflow, reviewed changes from different members, and coordinated PRs that were merged into main.
2. **What was hard or awkward?** (for example: one person doing most of the typing, long silences, disagreeing about direction, tool problems)\
   Coordinating existing features and PR documentation was challenging. The group also considered a shift from human-led agreements toward AI-led decisions; that new flow was built and tested only after the 28 November session.
3. **Who had the least chance to contribute, and what would help next time?** (Route 2: was there a box only one person could explain? What will we do about it?)\
   Individual speaking/building time was not recorded, so the team cannot reliably name who contributed least. Next time, rotate the driver and reviewer and record a short cross-explanation for each member.
4. **What is the one thing we will do differently in the next team session** (merge day)?\
   After the final merge, run automated tests, the production build, the sample-project flow and TXT export on the actual `main` head; record the output and commit SHA. This was done on 29 November (`8cc33f3`, 133/133 tests, build PASS).
5. **Blockers we found** (technical or otherwise) and who will follow up:\
   Post-merge tests are now recorded (133/133 PASS, build PASS, 29 November). A **session-specific walking-skeleton PR**, substantive steward comment for PR #18, and full three-person cross-explanation remain unverified. The AI-led implementation is merged, but its 10 live decisions have not received independent human semantic sign-off. **Follow-up:** team/steward to confirm session-specific records and review the live results.

## Quick checklist (for you, not for grading)

☐ All three of us were present for the session\
☐ All three of us built a piece, and each piece was explained by someone who did not write it\
☐ We have one agreed sentence about what the tool does\
☐ The pieces connected and something ran from input to output (Route 2: the new slice works), even if some parts were faked\
☐ The PR was reviewed by the steward with at least one real comment, and merged\
☐ We saved this worksheet as `docs/walking_skeleton.md` and added a line to `DECISIONS.md`

If you could not tick all of these, that is okay. Write what happened in Part 5 and submit what you have.