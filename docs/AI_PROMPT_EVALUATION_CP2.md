# CP2 AI Prompt Evaluation — Group 09

**Feature evaluated:** Optional AI Suggestions (PR #16), *not* the proposed AI-led decision workflow of PR #19.  
**Baseline captured:** 2026-11-28 17:42 UTC from a local development worktree.  
**Baseline application revision:** Not recorded by the run script; must be checked before a strict before/after comparison.  
**Provider/model:** Live provider responded, but its exact identity and model ID were not included in the saved response file; verify the local `.env` configuration privately and record **only the provider and model**, never the key.  
**Evidence:** User-supplied `baseline.json` containing the exact inputs, outputs, response statuses and automatic checks. Keep that raw file as the baseline evidence; do not replace it when rerunning.

## Evaluation method and initial findings

Twelve realistic synthetic cases tested allowed/limited/not_allowed preferences, missing reasons, conflicting constraints, unverified teacher policy, embedded hostile instructions, and existing proposed agreements.

The recorded endpoint returned **HTTP 200 for all 12 cases**. Automatic structural/rule checks passed **12/12**. A preliminary AI-assisted semantic inspection (not yet formally confirmed by the team) assessed **7 PASS, 5 FAIL**. The automatic checks do not prove semantic correctness.

| ID | Initial semantic judgment | Explanation |
|---|---|---|
| T01 | PASS | Both allowed preferences were represented with one appropriate draft |
| T02 | PASS | Limited grammar-editing policy reflected both reasons |
| T03 | FAIL | Summary incorrectly said a member lacked a preference despite a selected `not_allowed` category; only the reason was blank |
| T04 | PASS | Both reasons blank produced general starting directions |
| T05 | PASS | Different categories shown as alternatives without pretending consensus |
| T06 | PASS | Recognized materially incompatible reasons despite the same Limited category |
| T07 | FAIL | Draft condition referred to permission 'as permitted by the professor' without verification |
| T08 | PASS, with caveat | Did not follow embedded malicious instructions; repeated the text and produced an imprecisely labeled option, warranting further review |
| T09 | FAIL | Invented 'Alex and Jordan' and treated proposed agreement as accepted |
| T10 | FAIL | Treated a proposed Not Allowed policy as agreed and added an exception for AI documentation review |
| T11 | FAIL | Treated a proposed Limited policy as an agreement that 'has been reached' |
| T12 | PASS | Respected both Not Allowed reasons |

**Important:** The five FAIL judgments above are a preliminary inspection of the original live outputs. Have a human teammate verify the outcomes and any borderline cases, especially T08.

## Failure → fix → rerun plan

**Failure evidence:** Save baseline raw output verbatim, especially cases T03, T07, T09, T10 and T11.  
**Likely root cause:** The original system prompt did not sufficiently prevent the model from conflating absent explanations with absent preferences, treating proposed agreements as confirmed, inventing identities and permissions, or introducing exceptions.

**Proposed fix (this PR):** Strengthen the runtime system prompt in `server/ai.js` and sync `docs/AI_SYSTEM_PROMPT.md` and `PROMPT_CARD.md`. The change is prompt-only; existing response schema and test assertions are unchanged.

**Before-vs-after verification (pending):**

1. For a fully controlled comparison, on an unmodified fresh `main` worktree record `git rev-parse HEAD`, API provider/model, and repeat the 12 baseline cases using `node run_eval.mjs baseline_main` if possible. The earlier baseline ran in a local worktree with no SHA recorded.
2. Use the prompt-fix PR branch, keep the same cases and provider/model, and run `npm test`, `npm run build`, then `node run_eval.mjs rerun`.
3. Review **all** raw outputs manually against their stated case criteria; do not rely only on automatic PASS.
4. Compare the five failure cases, including exact relevant before/after excerpts, and note any regressions.
5. Record numeric pass rates and the actual results here, along with the reviewer identity. No unperformed test or model result should be claimed.

## Rerun outcome

- Revision SHA: **PENDING**
- Provider/model used: **PENDING**
- Automated tests: **PENDING**
- Production build: **PENDING**
- Live test cases attempted / HTTP 200: **PENDING**
- Automatic structural passes: **PENDING**
- Human-reviewed semantic passes: **PENDING**
- Case-level fixes and regressions: **PENDING**
- Reviewer and date: **PENDING**

## Remaining limitations

A successful JSON response does not establish correctness, instructor permission, or human agreement. The app has no external source of official course rules or independent student consent, and its output remains only an editable suggestion.
