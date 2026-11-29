# Merge Day: Team Worksheet

## One session, all three of you together | about 60 minutes (plus \~15 minutes of steward prep) | one worksheet per team

**What this is.** A team session to get `main` clean and running before you submit CP2: every open pull request merged or closed, conflicts resolved together, and the prototype running from beginning to end on a fresh copy.

**What this is not.** It is not a sprint to add features. **Nothing new goes in today.** If someone finishes a feature during the session, it waits for the next pull request after merge day.

**When.** After the walking skeleton and **before you submit CP2** (Monday, November 23, end of day): by **28–29 November 2026 (actual recorded merges and follow-up checks)**. Leave time to fix what it uncovers. All three of you, in the same room or on one call with one shared screen.

**What you hand in (for CP2).**

1. The **merge plan entry in `DECISIONS.md`** (Part 0), with its **outcome** added at the end (Part 4)
2. This worksheet, saved in your repository as `docs/merge_day.md`

**How to use it.** One person types into this file while everyone talks; swap the typist at each part. ★ marks the parts to protect if time runs short. If you run out of time, write down what is left, and hand in what you have.



---



## Part 0 ★ | The steward's merge plan (before the session, \~15 min, the current code steward)

Write this as a new entry in `DECISIONS.md` **before** the session, so everyone can read it first.

**List every open branch and pull request:**

| **#** | **Branch / PR** | **What it does (one line)** | **Author** | **Ready? (yes / needs work / close it)** | **Touches the same files as…** |
| ----- | ---------------------- | --------------------------- | ---------- | ---------------------------------------- | ----------------------------- |
| 1 | `docs/week12-ai-guidelines` — PR #14 | Updates Week 12 AI usage guidelines | 黃金山 (`WJovan`) | Merged 28 Nov | Documentation / README |
| 2 | `docs/prompt-card` — PR #17 | Adds prompt card and agent guidance | 邱建錡 (`james-0520`) | Merged 28 Nov | Documentation |
| 3 | `feat/reopen-saved-agreement` — PR #18 | Saved-agreement editing and tests | 黃金山 (`WJovan`) | Merged 28 Nov | `src/App.jsx`, `src/logic.js`, tests |
| 4 | `docs/week12-pr-template` — PR #13 | PR template update | 黃金山 (`WJovan`) | Merged 28 Nov | `.github/` template |
| 5 | `docs/ai-decision-workflow` — PR #19 | Proposed AI-led workflow (documentation) | 黃金山 (`WJovan`) | Merged 28 Nov | `DECISIONS.md`, workflow doc |
| 6 | `kimi-jenson-test` — PR #1 | Early contributor/test change | 曾健倫 (`KimiJT`) | Closed without merge | `CONTRIBUTORS.md` |
| 7 | `dannyleecs14-lab3` — PR #3 | Older README update | `dannyleecs14-arch` | Closed without merge | `README.md` |
| 8 | `james-patch-2` — PR #15 | Earlier patch | 邱建錡 (`james-0520`) | Closed without merge, 24 Nov | Not recorded |
| 9 | `docs/readme-quickstart-cp2` — PR #20 | README setup and safe `.env` instructions | 黃金山 (`WJovan`) | Merged 29 Nov | `README.md`; PR #23 |
| 10 | `fix/ai-prompt-semantic-evaluation` — PR #21 | Prompt fixes and 12-case evaluation inputs | 黃金山 (`WJovan`) | Merged 29 Nov | `server/ai.js`; PR #23 |
| 11 | `docs/cp2-merge-day-decision-record` — PR #22 | Retrospective Merge Day outcomes | 黃金山 (`WJovan`) | Merged 29 Nov | `DECISIONS.md` |
| 12 | `feat/ai-decisions-and-recommendations` — PR #23 | AI-led decisions, recommendations, export and tests | 曾健倫 (`KimiJT`) | Merged 29 Nov | `README.md`, `server/ai.js`, app files |

**Merge order** (and why this order: for example "small and independent first", "the shared data model before the features that use it"):

1. PR #14, then PR #17: AI policy and prompt documentation (28 November).
2. PR #18: saved agreement code and tests (28 November).
3. PR #13, then PR #19: PR template and proposed-design documentation (28 November).
4. PR #20, then #21, then #22, then #23: README, refined prompt, Merge Day record, and AI-led feature (29 November). This is the **actual recorded sequence**, reconstructed after merging, not a claim of pre-session steward approval.

**Conflicts we expect** (which files, between which PRs):

> Potential overlap was identified between PR #20 and #23 in `README.md`, and between PR #21 and #23 in `server/ai.js`. GitHub allowed all four merges; no manual merge conflict was reported. After merging, the improved existing prompt still matched `docs/AI_SYSTEM_PROMPT.md` and the README retained the `.env` overwrite guard.

**What "done" means today** (one sentence: what must run end to end?):

> On an updated fresh-checkout of `main`, a new simulated project takes assignment rules and two students' preferences, displays AI-generated policy decisions with evidence and permitted recommendations, and exports a TXT policy; older browser-saved human-led projects continue to be supported. Automated tests and production build also pass. This was verified after all merges on 29 November, not between every PR.

**PRs we will close without merging, and why:**

PR #15 was closed without merging on 24 November (UTC). PRs #1 and #3 were closed without merging on 29 November (Taipei time; late 28 November UTC), because they were no longer needed or contained outdated/test-only work. These three PRs were not added to `main`. The plan above is a retrospective reconstruction; a timestamped steward plan created before the session has not been independently verified.

## Part 1 | Agree the plan (5 min)

Read the steward's plan together. Change the order if someone sees a problem. Then decide who **drives** (types) for each merge: rotate so at least three of you drive.

| **Merge #** | **Driver / PR Author** | **Reviewer** |
| ----------- | ---------------------- | ------------ |
| 1 — PR #14 | 黃金山 (WJovan) | 邱建錡 (James), as listed in the original notes |
| 2 — PR #17 | 邱建錡 (James) | 黃金山 (WJovan), as listed in the original notes |
| 3 — PR #18 | 黃金山 (WJovan) | 邱建錡 (James), as listed in the original notes |
| 4 — PR #13 | 黃金山 (WJovan) | 邱建錡 (James), as listed in the original notes |
| 5 — PR #19 | 黃金山 (WJovan) | 邱建錡 (James), as listed in the original notes |
| 6 — PR #20 | 黃金山 (WJovan) | 曾健倫 (Kimi) approved on GitHub |
| 7 — PR #21 | 黃金山 (WJovan) | 曾健倫 (Kimi) approved on GitHub |
| 8 — PR #22 | 黃金山 (WJovan) | Formal approval not recorded in the checked evidence |
| 9 — PR #23 | 曾健倫 (Kimi), author; merged by 黃金山 | 黃金山 submitted technical review comments; formal approval not recorded |


---



## Part 2 ★ | Merge one at a time (about 35 min)

For **each** pull request, in plan order:

1. **Update it with `main`** (`git pull origin main` on the branch, or "Update branch" on GitHub)
2. **Conflicts? Resolve them together.** Read both sides out loud. If an AI tool proposes a resolution, the driver explains what it keeps and what it drops **before** you accept it. If nobody can explain it, resolve that part by hand
3. **Run the tests and the app** on the branch
4. **Review and merge** (the reviewer on screen approves, with at least one real comment if they have one)
5. **Run the tests and the app again on `main`**. Only then go to the next one

| **#** | **PR** | **Conflicts? (where)** | **How we resolved them** | **Tests after merge** | **App runs on `main`?** |
| ----- | ------ | ---------------------- | ------------------------ | --------------------- | ------------------------- |
| 1 | PR #14 | No conflict reported | No resolution recorded | Not recorded individually | Not recorded individually |
| 2 | PR #17 | No conflict reported | No resolution recorded | Not recorded individually | Not recorded individually |
| 3 | PR #18 | No conflict reported | No resolution recorded | 117 tests were previously reported before this merge; no separate post-merge run recorded | Earlier human-led flow worked; not rechecked separately |
| 4 | PR #13 | No conflict reported | No resolution recorded | Not recorded individually | Not recorded individually |
| 5 | PR #19 | No conflict reported | No resolution recorded | Documentation-only; not recorded individually | Not recorded individually |
| 6 | PR #20 | No conflict reported | No resolution needed | Not recorded individually | Not recorded individually |
| 7 | PR #21 | No conflict reported | No resolution needed | Earlier prompt branch: 117/117 PASS and build PASS; no separate immediate `main` run | Not recorded individually |
| 8 | PR #22 | No conflict reported | No resolution needed | Documentation-only; not recorded individually | Not recorded individually |
| 9 | PR #23 | No conflict reported | No manual resolution needed; integrated after #20–#22 | **Final integrated `main` after all merges: 133/133 PASS; `npm run build` PASS** | **Yes — Vite ran, 4 sample decisions and TXT export verified; 10/10 live AI API checks PASS automatically** |

**If something breaks on `main`:** stop merging. Fix it now (one small PR), or revert the last merge (`git revert -m 1 <merge commit>`) and write down why. Do not stack more merges on a broken `main`.



---



## Part 3 ★ | The fresh-clone test (10 min)

Someone who is **not** the steward:

1. Clones the repository into a **new folder** (`git clone <repo> merge_day_check`)
2. Follows **only the README** to install and run it
3. Does the **main task** of your tool from start to finish

| <br> | <br> |
| ------ | ----- |
| Who did it | 黃金山 (112550177) |
| Did the README work without help? (yes / partly / no) | Partly. The existing fresh-clone check folder was updated with `git pull --ff-only origin main`, then `npm ci`, `npm test`, `npm run build`, and `npm run dev` succeeded on commit `8cc33f3`. A completely new clone specifically on 29 November was not independently recorded. |
| What was missing from the README? | PR #20 improved the local setup and `.env` instructions. After PR #23, some wording still described the AI-led feature as only a proposal or assumed a human-led default; README needs a final wording update. |
| Did the main task work end to end? | Yes for the new sample project: four policy decisions (Allowed / Not Allowed / Limited / Limited) were displayed, and TXT export contained the expected evidence and recommendations. A separate 10-case live `/api/decisions` run produced 10/10 HTTP 200 and 10/10 automatic checks. Full existing-project compatibility and browser-refresh behavior were not independently documented. |
| Any API key or setup step that only one person knows? | New AI-led decisions require a configured provider API key and model in a private environment file. Do not expose keys. The earlier human-led flow can operate without a live AI decision request. |

Fix small README gaps now. Anything bigger becomes an issue.



---



## Part 4 ★ | Record the outcome (5 min)

**Add the outcome under the steward's merge plan in `DECISIONS.md`:**

**Outcome (November 29, 2026):**

PRs #14, #17, #18, #13, and #19 were merged into `main` on November 28, 2026. PRs #20, #21, #22, and #23 were subsequently merged into `main` on November 29, 2026. PRs #1 and #3 were closed without merging (November 29, Taipei time), and PR #15 had been closed without merging on November 24 (UTC).

No manual merge conflicts were reported. The post-merge integration check confirmed that the refined AI Suggestions prompt from PR #21 was preserved alongside PR #23's new `/api/decisions` endpoint, and the README retained PR #20's safe `.env` configuration instructions.

On `main` commit **`8cc33f361773c4061950432397dda4dc3b3d4611`**, `npm ci` succeeded with **0 reported vulnerabilities**, `npm test` passed **133/133 tests with 0 failures**, `npm run build` succeeded, and the Vite development server started. These are **final integrated tests after all merges**, not separate tests after each individual PR.

The new sample-project workflow displayed **four rule-consistent AI decisions** and successfully exported the policy TXT. In a separate live `/api/decisions` evaluation on the same commit, **10/10 requests received HTTP 200** and **10/10 passed automatic format/category checks**. An AI-assisted initial semantic inspection found no obvious policy violation, but **independent human semantic review is still pending** and these results should not be presented as confirmed human ratings.

The original Walking Skeleton review records and the pre-session steward merge-plan timestamp are still incomplete; the successful final merge does not by itself verify those earlier session requirements.

**Team check** (honestly, in a line each):

**1. What made merging harder than it needed to be?**

Coordinating feature and documentation PRs across shared files (`README.md` and `server/ai.js`) required extra care. Old test PRs also needed closing. No manual merge conflict was recorded.

**2. One habit we will change for Phase 3:**

We will keep PRs focused, resolve reviewer comments before merging, and record automated tests and a functional smoke test after **each** merge, not only after the last one.

**3. Could each of us run the prototype and do the main task without help? If not, who will practise with whom before CP2?**

黃金山 ran the final integration commands on the updated `main` checkout on 29 November: **133/133 tests PASS**, build PASS, Vite running, sample AI-led project decisions and TXT export PASS, and 10/10 automatic live API checks. Independent local runs by 曾健倫 and 邱建錡 on the merged head have not been recorded; the team can pair with them if required before submission.



---



## Quick checklist (for you, not for grading)

☐ The merge plan was in `DECISIONS.md` before the session started\
☐ All three of us were there\
☐ Every open PR was merged or closed with a reason\
☐ Tests and the app were run on `main` after each merge\
☐ Someone other than the steward ran the fresh-clone test\
☐ The outcome is written under the merge plan\
☐ This worksheet is saved as `docs/merge_day.md`