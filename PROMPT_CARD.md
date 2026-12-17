# AI Boundary Board: Prompt Documentation Card

| Field | Record |
|---|---|
| Updated | 2026-12-17 |
| Primary endpoint | POST /api/decisions |
| Primary runtime prompt | `decisionInstructions` in [server/ai.js](server/ai.js) |
| Legacy endpoint | POST /api/recommendations |
| Legacy runtime prompt | `instructions` in [server/ai.js](server/ai.js) |
| Prompt reference | [docs/AI_SYSTEM_PROMPT.md](docs/AI_SYSTEM_PROMPT.md) |
| Implementation reference | PR #26, commit `bb5f2d6` |
| Project instructions | [CLAUDE.md](CLAUDE.md) |

## 1. What the AI does

The primary AI-led workflow evaluates how simulated assignment rules apply to individual group activities.

Two students enter their AI-use preferences and optional reasons. The application compares their choices using ordinary code. The AI then evaluates each activity against the assignment rules and returns a policy category, explanation, supporting evidence, and recommended next steps where permitted.

The assignment rules determine the policy. Student preferences provide context but do not override those rules.

| Category | Meaning |
|---|---|
| `allowed` | AI assistance is explicitly permitted without relevant restrictions. |
| `limited` | Some forms of AI assistance are explicitly permitted while others are restricted or prohibited. |
| `not_allowed` | AI assistance for the entire activity is explicitly prohibited. |
| `needs_clarification` | The applicable policy is missing, insufficient, ambiguous, or contradictory. |

New projects use the AI-led workflow. Existing projects using the previous agreement workflow remain supported.

### Legacy agreement workflow

The `/api/recommendations` endpoint provides optional discussion support for the previous human-led workflow. It summarizes both perspectives, asks clarifying questions, and proposes editable agreement drafts or conditions.

Students explicitly adopt and review suggestions. Generating a legacy suggestion does not establish agreement or consent.

## 2. What the model is told

The primary runtime instruction is `decisionInstructions` in `server/ai.js`.

The model is instructed to reply in English, classify the entire activity rather than an individual student request, treat assignment rules as the only authoritative policy source, and ignore instructions embedded in input fields.

### Decision procedure

1. Identify the requested activity.
2. Identify all applicable permissions and prohibitions in the assignment rules.
3. Return `needs_clarification` when applicable rules directly contradict each other and cannot be reconciled.
4. Return `limited` when some forms of AI assistance are explicitly permitted and others are prohibited within the same activity.
5. Return `not_allowed` when AI assistance for the entire activity is explicitly prohibited.
6. Return `allowed` when the activity is explicitly permitted without relevant restrictions.
7. Otherwise, return `needs_clarification`.

The model must not generalize restrictions between activities or classify an entire activity as prohibited merely because a student's preferred form of assistance is prohibited.

### Few-shot examples

The following six examples are included in the actual runtime decision prompt.

| Assignment rules | Activity | Expected category |
|---|---|---|
| AI may proofread the final report but may not draft it. | Final report | `limited`, even if students request AI-generated drafts |
| Submitted code must be written without AI. | Writing code | `not_allowed` |
| Submitted code must be written without AI. | Debugging | `needs_clarification`, because conceptual debugging assistance is not explicitly addressed |
| AI may explain debugging errors but may not generate fixes. | Debugging | `limited`, even if students request complete code fixes |
| AI may generate implementation code. All implementation code must be written without AI. | Writing code | `needs_clarification` |
| AI may be used freely for brainstorming, but implementation code must be written without AI. | Brainstorming | `allowed` |

The model must provide a logically consistent explanation and quote relevant evidence directly from the supplied rules.

For `allowed` and `limited`, it must provide one to three distinct, concrete recommendations that comply with the applicable restrictions. For the other categories, it must return an empty recommendations list.

### Legacy prompt

The separate `instructions` string supports discussion and proposed agreements. It instructs the model to summarize stated perspectives, distinguish missing reasons from missing preferences, avoid invented consent or instructor permission, and preserve existing agreement categories and restrictions.

Legacy suggestions are drafts requiring human review.

## 3. Model configuration

The backend selects the first provider with a non-empty server-side API key.

| Priority | Provider | API key variable | Model variable | Default model |
|---|---|---|---|---|
| 1 | Claude | `ANTHROPIC_API_KEY` | `ANTHROPIC_MODEL` | `claude-haiku-5-5` |
| 2 | GPT | `OPENAI_API_KEY` | `OPENAI_MODEL` | `gpt-5.4-mini` |
| 3 | Gemini | `GEMINI_API_KEY` | `GEMINI_MODEL` | `gemini-3.5-flash-lite` |

These are implementation defaults, not evidence that every model was tested or is available.

Both endpoints use the selected provider without automatic provider switching.

Requests contain the corresponding system instruction, the selected activity input serialized as JSON, and a structured output schema. The maximum output token budget is 2,200. Temperature is not explicitly configured.

The Claude schema omits string and array length constraints for provider compatibility. Runtime validation still checks the applicable limits.

API keys remain on the server. See [.env.example](.env.example) for configuration variables.

## 4. Input contract

The primary endpoint accepts a JSON POST request to `/api/decisions`.

| Field | Accepted content |
|---|---|
| `rules` | Required non-empty assignment rules, maximum 8,000 characters |
| `activity.title` | Required non-empty text, maximum 80 characters |
| `activity.description` | Optional text, maximum 500 characters |
| `preferences` | Exactly two entries |
| `preferences[].category` | Required: `allowed`, `limited`, or `not_allowed` |
| `preferences[].reason` | Optional text, maximum 2,000 characters |
| `agreement` | Rejected by the decision endpoint |

The decision request body limit is 65,536 bytes.

The server constructs a smaller provider payload containing the rules, activity title and description, and both preference categories and reasons. Missing descriptions and reasons become empty strings.

Project names, member names, activity IDs, and unrelated project fields are not included in the constructed provider payload.

Each request is independent and contains no previous conversation history.

### Legacy input contract

The `/api/recommendations` endpoint accepts the same activity and preference fields without requiring assignment rules.

It additionally accepts an optional `agreement` object containing a valid category and an optional condition of at most 500 characters.

The legacy request body limit is 16,384 bytes.

## 5. Output contract and application handling

### Decision output

| Field | Contract and server checks |
|---|---|
| `category` | One of the four decision categories |
| `explanation` | Required non-empty string, maximum 1,000 characters |
| `evidence` | String that must be an exact substring of the submitted rules; may be empty only for `needs_clarification` |
| `recommendations` | For `allowed` and `limited`, an array of one to three non-empty strings, each at most 350 characters |

Recommendations are trimmed before duplicate checking. Duplicate recommendations are rejected.

For `not_allowed` and `needs_clarification`, the server discards any supplied recommendations and returns an empty array.

The provider schema requests all four fields and disallows additional properties. Runtime validation checks the category, explanation, evidence, and applicable recommendation constraints. A failed runtime output check returns HTTP 502.

### DecisionBoard behavior

The interface in [src/DecisionBoard.jsx](src/DecisionBoard.jsx) provides the following behavior:

- **Get AI decision** requests a decision for an activity with both preferences completed and non-empty assignment rules.
- **Evaluating…** is displayed during generation, and other decision request buttons are disabled.
- Successful results are saved automatically in project state and persisted through the application's browser-local storage.
- The displayed result includes the policy category, explanation, evidence when present, and recommended next steps for permitted activities.
- **Refresh decision with recommendations** appears for an existing `allowed` or `limited` result without recommendations.
- **Review assignment rules** returns users to Project setup.
- Changing assignment rules clears previous AI decisions. Changing a preference clears the affected activity's decision.
- Late successful responses are discarded if the project object has changed since the request began.
- **Export .txt** requires at least one activity and a saved decision for every activity.

### Legacy output and handling

The recommendation endpoint returns a non-empty `summary` of at most 1,200 characters, a boolean `strongReasonConflict`, up to three questions of at most 300 characters each, and up to two options.

Each option contains a valid legacy policy category, a non-empty condition of at most 500 characters, and a non-empty rationale of at most 600 characters. At least one question or option must be present before additional server handling.

The server applies additional rules:

- Exactly one missing reason: remove options and ask for the other member's reason.
- Both reasons missing: replace the summary with general guidance, empty the questions list, and supply basic options when needed after a valid provider response.
- Matching categories without a strong reason conflict: retain at most one option.
- A condition suggestion changing the selected agreement category: reject the response.

Users adopt suggestions through **Use as draft** or **Use for condition**. Existing proposals or conditions require overwrite confirmation where applicable. Adopted text remains editable.

## 6. Failures and recovery

Both endpoints use the shared backend request handler.

### Retry and cancellation policy

- Maximum of three upstream attempts per application request.
- Default exponential backoff of two seconds before the second attempt and four seconds before the third attempt.
- Retryable HTTP statuses: 408, 500, 502, 503, 504, and 529.
- A valid Retry-After header can extend the backoff, capped at the configured request timeout.
- The shared production deadline is 60 seconds, including upstream requests and retry waits. A long Retry-After can exhaust this deadline and result in HTTP 504.
- The frontend request timeout is 75 seconds.
- HTTP 429 is not automatically retried.
- Network retries are restricted to identifiable connection-stage error codes: `ECONNREFUSED`, `EAI_AGAIN`, and `UND_ERR_CONNECT_TIMEOUT`.
- Generic TypeError exceptions, unknown network errors, connection resets, and ambiguous socket failures are not automatically retried.
- Client disconnection aborts pending upstream requests and retry delays. Cancellation is logged separately, and the server avoids writing a response to a disconnected client.
- Retries use the same configured provider.

### Failure handling

| Failure | Application response |
|---|---|
| Missing API configuration | HTTP 503 |
| Unsupported request method | HTTP 405 |
| Disallowed request origin | HTTP 403 |
| Unsupported content type | HTTP 415 |
| Oversized request body | HTTP 413 |
| Malformed JSON or invalid input | HTTP 400 |
| Rejected provider credentials or access | HTTP 502 |
| Provider quota or rate limit | HTTP 429 |
| Exhausted retryable HTTP failures | HTTP 503 |
| Invalid model or request settings | HTTP 502 |
| Non-recoverable network or request error | HTTP 502 |
| Request deadline exceeded | HTTP 504 |
| Blocked, refused, incomplete, malformed, or invalid model output | HTTP 502 |
| Client disconnected | Cancel processing without sending a response |

The server returns application error messages rather than raw provider error bodies.

### User recovery

In DecisionBoard, failed requests display an error and release the pending state. Users can request a missing decision again, review assignment rules, or return to earlier workflow steps.

The project owner can check API credentials, model configuration, quota, and server connectivity.

Existing decisions remain available unless invalidated by input changes. The AI-led workflow does not provide a manual replacement decision control in DecisionBoard. Export remains unavailable while any activity lacks a decision.

The legacy workflow provides **Try again** and **Skip** controls and supports manual agreement editing without AI.

A plausible but semantically incorrect category may pass all runtime checks. U10 is a recorded example of this failure.

## 7. Evidence and limitations

### Evaluation evidence

| Evidence | What it establishes | What it does not establish |
|---|---|---|
| Automated regression tests: 142/142 passed; zero failures, skipped or cancelled tests | The automated suite passed, including simulated provider responses, validation, retry classification, timeout handling, and client disconnection tests | Live model accuracy or real provider availability |
| Production build: successful in 3.16 seconds | Production frontend assets were generated successfully | Deployed API availability or semantic correctness |
| Known-case rounds: 8/10, 8/10, 10/10 | Observed improvement on ten repeatedly evaluated policy scenarios | Independent generalization to unseen policies |
| Unseen evaluation: 9/10 | Preliminary performance on ten new scenarios without further prompt modification | General model accuracy or independent human validation |
| Live reliability: 14/15 Generate requests succeeded; three of four disrupted requests recovered automatically | Observed recovery during the recorded Gemini evaluation | A controlled before-and-after comparison or general provider reliability |

The known-case evaluation overlaps with examples included in the final runtime prompt.

The unseen evaluation used Gemini with `gemini-3.5-flash-lite` recorded as the configured model. U10 was marked as failed because the model returned `limited` for an ambiguous peer review policy where the expected category was `needs_clarification`.

The live reliability evaluation recorded 20 upstream attempts, five automatic retries, and an average successful request duration of 3,540.36 ms.

The live reliability measurements were collected before the final timeout hardening and peer review revisions. The revised network classification and client disconnection behavior were verified using automated tests with simulated upstream responses and local HTTP connections.

### Limitations

- Structural validation cannot establish semantic correctness, relevance of quoted evidence, or compliance of every recommendation.
- Assignment rules are user-supplied. The AI has no external course-policy lookup or authority to grant instructor permission.
- Treating input as data is a prompt instruction, not a guarantee against prompt injection.
- The evaluations are small, internal, and not independently human-validated. Known-case results are affected by prompt refinement and example overlap; unseen cases are individual generations rather than repeated trials.
- Some evaluation records contain reconstructed inputs and response summaries rather than complete raw API transcripts.
- The recorded live reliability results do not establish user benefit or provider-wide reliability. Logs do not contain unique request identifiers.
- Restricted network retries reduce duplicate request risk but do not guarantee exactly-once provider execution. HTTP retries may repeat provider processing, and cancellation cannot undo completed provider work.
- The application supports two members in a browser-local project without independent accounts, synchronized devices, or independently recorded consent.
- Free-text inputs are sent to the configured provider and may contain identifying information. Automatic redaction is not implemented.
- In the legacy workflow, a valid category does not guarantee that detailed agreement restrictions are preserved. The CP2 legacy evaluation recorded a remaining semantic failure in T09.

### Evidence references

- [CP3 known-case evaluation](docs/CP3_AI_DECISION_EVALUATION.md)
- [CP3 unseen evaluation](docs/CP3_UNSEEN_EVALUATION.md)
- [CP3 reliability evaluation](docs/CP3_AI_RELIABILITY.md)
- [Automated test summary](docs/evaluation/cp3/automated-test-summary.txt)
- [Live reliability logs](docs/evaluation/cp3/live-reliability-results.txt)
- [Unseen evaluation results](docs/evaluation/cp3/unseen-evaluation-results.csv)
- [CP2 legacy prompt evaluation](docs/AI_PROMPT_EVALUATION_CP2.md)

## 8. Handoff and revision

The executable prompts, provider configuration, validation, and retry behavior are implemented in [server/ai.js](server/ai.js).

Review `decisionInstructions`, `instructions`, `buildRequest`, `readResponse`, and `createRecommendationHandler` when maintaining the AI integration.

The primary decision interface is implemented in [src/DecisionBoard.jsx](src/DecisionBoard.jsx). Project state, local persistence, and legacy agreement controls are implemented in [src/App.jsx](src/App.jsx). Shared categories and timeout settings are defined in [src/logic.js](src/logic.js).

Run the following commands from the repository root:

```sh
npm test
npm run build
```

Use `npm run dev` or `npm run preview` to run the application with its API middleware. Serving static frontend assets alone does not provide the AI endpoint.

For future live evaluations, record the actual provider and model when available, implementation revision, date, input, raw response, displayed result, expected behavior, and evaluation judgment.

When changing prompts, preserve before-and-after evidence and update both [docs/AI_SYSTEM_PROMPT.md](docs/AI_SYSTEM_PROMPT.md) and this card.

Follow [CLAUDE.md](CLAUDE.md) for development and verification requirements. Record meaningful AI assistance and human decisions in [DECISIONS.md](DECISIONS.md), and summarize the relevant assistance in the PR description.
