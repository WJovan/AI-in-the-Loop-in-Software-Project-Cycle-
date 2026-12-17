# CP3 AI Reliability Evaluation

## 1. Background

During live AI decision evaluation, intermittent Gemini API failures were observed.

Some requests returned temporary unavailability errors and required users to manually generate decisions again.

The reliability improvement aims to reduce unnecessary manual retries while preserving safe error handling.

## 2. Implementation

The backend reliability mechanism includes:

- Maximum of three upstream attempts per request.

- Automatic retries for supported transient HTTP errors.

- Automatic retries only for recognized connection-stage failures: ECONNREFUSED, EAI_AGAIN, and UND_ERR_CONNECT_TIMEOUT.

- Exponential backoff of two and four seconds by default.

- Retry-After header handling for retryable responses.

- Configurable request timeout for automated testing, preserving the existing production default.
- Retry-After delays bounded by the request timeout to prevent timer overflow.

- No automatic retry for HTTP 429 quota errors.

- Provider status, attempt number, and request duration logging.

- Safe error responses when retry attempts are exhausted.

The AI decision prompt and provider configuration were not modified as part of the reliability implementation.

## 3. Automated Regression Testing

| Metric | Result |
|---|---:|
| Previous automated tests | 133 |
| Current automated tests | 139 |
| Passed | 139 |
| Failed | 0 |
| Test execution duration | 2788.2613 ms |

Additional automated tests covered:

1. Successful recovery after two temporary provider failures.

2. Successful recovery after a network failure.

3. Prevention of automatic retries for HTTP 429 quota errors.
4. Retry-After header handling.
5. Excessive Retry-After duration handling.
6. Cancellation of timed-out upstream requests.

Existing retry-related assertions were updated to reflect the maximum of three attempts.

The first three additional tests exercise the shared backend handler through the recommendation endpoint. The final three tests directly exercise the decision endpoint. Live verification was also performed through the decision endpoint.

## 4. Live Evaluation

Live requests were performed through POST /api/decisions using Gemini.

| Request | First HTTP status | Attempts | Final status | Duration (ms) |
|---|---:|---:|---:|---:|
| Sample 1 | 200 | 1 | 200 | 2397 |
| Sample 2 | 200 | 1 | 200 | 4257 |
| Sample 3 | 200 | 1 | 200 | 3304 |
| Sample 4 | 200 | 1 | 200 | 3018 |
| U01 initial | 503 | 3 | 503 | 10224 |
| U01 manual retry | 200 | 1 | 200 | 4240 |
| U02 | 503 | 2 | 200 | 6644 |
| U03 | 503 | 2 | 200 | 5036 |
| U04 | 200 | 1 | 200 | 3905 |
| U05 | 200 | 1 | 200 | 1175 |
| U06 | 200 | 1 | 200 | 3602 |
| U07 | 200 | 1 | 200 | 1094 |
| U08 | 200 | 1 | 200 | 2597 |
| U09 | 503 | 2 | 200 | 4697 |
| U10 | 200 | 1 | 200 | 3599 |

The U07, U08, and U09 logs were associated with their cases according to their reported chronological order.

## 5. Reliability Metrics

| Metric | Result |
|---|---:|
| Total user Generate requests | 15 |
| Successful Generate requests | 14 |
| Failed Generate requests | 1 |
| Generate success rate | 93.33% |
| Successful without automatic retry | 11 |
| Successful after automatic retry | 3 |
| Requests encountering temporary failures | 4 |
| Automatic recovery rate | 75% |
| Total automatic retries | 5 |
| Total upstream API attempts | 20 |
| Successful upstream attempts | 14 |
| Failed upstream attempts | 6 |
| Average successful request duration | 3540.36 ms |
| Fastest successful request | 1094 ms |
| Slowest successful request | 6644 ms |
| Failed request duration | 10224 ms |

## 6. Evidence of Automatic Recovery

During U02, Gemini initially returned HTTP 503.

The backend automatically waited two seconds before issuing another request.

The second attempt returned HTTP 200, and the application successfully displayed the AI decision without requiring another user interaction.

Similar automatic recovery occurred during U03 and U09.

## 7. Evidence of Retry Exhaustion

During U01, Gemini returned HTTP 503 on all three attempts.

The backend stopped retrying after reaching the configured maximum and displayed a temporary unavailability message.

A subsequent manual Generate request succeeded.

This demonstrates that the retry mechanism is bounded and does not continue indefinitely.

## 8. Limitations

- Automatic retry cannot guarantee external provider availability.

- The live evaluation contains only fifteen Generate requests.

- Provider availability may vary over time.

- The observed recovery rate is not a general Gemini availability estimate.

- No controlled live before-and-after reliability comparison was conducted.

- Request logs do not contain unique request identifiers.

- Retry-After and timeout behavior were verified using simulated provider responses, not live provider timeout experiments.

- Semantic correctness and API reliability are evaluated separately.

## 9. Conclusion

The reliability improvement successfully recovered three out of four Generate requests affected by temporary provider failures.

The remaining request stopped safely after reaching the maximum retry limit.

These results demonstrate that bounded automatic retry can reduce manual user interaction during temporary provider disruptions.

Further testing is required before making broader reliability claims.

## 10. Final Technical Verification

- Automated tests: 139/139 passed.
- Failed, skipped, and cancelled tests: 0.
- Test execution duration: 2788.2613 ms.
- Production build: successful in 2.95 seconds.
- No prompt modifications were made during reliability implementation.

The live evaluation was conducted before the final timeout hardening changes. The final changes were verified through automated regression tests and a successful production build.

## 11. Peer Review Revision (PR #26)

Date: December 16, 2026

Following peer review, the reliability implementation was refined to address network error classification and client disconnection handling.

### Accepted changes

- Restrict network retries to identifiable connection-stage failures.
- Do not retry generic TypeError exceptions or ambiguous connection failures.
- Avoid retrying connection resets and socket failures when the provider may already have received the request.
- Combine client disconnection cancellation with the existing request timeout.
- Cancel pending upstream requests and retry delays when the client disconnects.
- Avoid writing responses to disconnected clients.
- Record client cancellations separately from completed requests.
- Remove the client close listener after request processing.
- Replace garbled test evidence with a clean TAP summary.

### Regression verification

| Metric | Result |
|---|---:|
| Previous tests | 139 |
| Current tests | 142 |
| Passed | 142 |
| Failed | 0 |
| Cancelled | 0 |
| Skipped | 0 |
| Test execution duration | 2673.2145 ms |

The three additional tests cover permanent and ambiguous network errors, cancellation of pending upstream requests, and cancellation of retry delays after client disconnection.

The existing network recovery test was updated to use an identifiable connection-stage failure.

### Remaining limitations

The revised retry policy reduces duplicate request risk but cannot guarantee exactly-once provider execution. HTTP retries may still result in repeated provider processing. Client cancellation cannot undo work already completed by the provider.

The live reliability metrics in Sections 4 and 5 were collected before these peer review revisions. The new cancellation and error-classification behavior was verified using simulated upstream responses and local HTTP connections.

No AI decision prompt changes were made.

### Evidence

- server/ai.js
- server/ai.test.js
- docs/evaluation/cp3/automated-test-summary.txt
