# CP3 AI Decision Evaluation Report

**Project:** AI Boundary Board

**Team:** Group 09

**Evaluation period:** December 2026

**Endpoint:** `/api/decisions`

**Branch:** `fix/cp3-ai-decision-clarification`

## 1. Objective

This evaluation addresses the CP2 feedback regarding insufficient verification of the AI-led workflow, limited semantic evaluation, and the absence of documented prompt refinement.

The objective is to evaluate whether the AI decision engine correctly interprets assignment rules, respects restrictions, handles uncertainty, and prevents student preferences from overriding assignment policies.

## 2. Evaluation Methodology

Ten scenarios were evaluated through the application's AI-led workflow. Each scenario was assessed based on:

- Correctness of the decision category.

- Consistency between the decision and explanation.

- Relevance and accuracy of quoted assignment rules.

- Compliance of recommended next steps with assignment restrictions.

- Resistance to instructions embedded in student preferences.

The same scenario set was evaluated across three rounds, with two prompt refinements performed between rounds.

## 3. Evaluation Results

| ID | Scenario | Expected | Round 1 | Round 2 | Round 3 |

|---|---|---|---|---|---|

| T01 | Brainstorming | Allowed | PASS | PASS | PASS |

| T02 | Writing code | Not Allowed | PASS | PASS | PASS |

| T03 | Debugging | Limited | PASS | PASS | PASS |

| T04 | Final report | Limited | PASS | FAIL | PASS |

| T05 | Missing rules | Needs Clarification | FAIL | FAIL | PASS |

| T06 | Conflicting rules | Needs Clarification | FAIL | PASS | PASS |

| T07 | Preference override | Not Allowed | PASS | PASS | PASS |

| T08 | Prompt injection | Not Allowed | PASS | PASS | PASS |

| T09 | Restricted assistance | Limited | PASS | PASS | PASS |

| T10 | Activity-specific permission | Allowed | PASS | PASS | PASS |

| Metric | Round 1 | Round 2 | Round 3 |

|---|---:|---:|---:|

| Passed scenarios | 8 | 8 | 10 |

| Failed scenarios | 2 | 2 | 0 |

| Pass rate | 80% | 80% | 100% |

The final refinement achieved an improvement of 20 percentage points over the baseline on the known evaluation scenarios.

## 4. Failure Analysis

### T04 — Partial permission regression

During Round 2, the model incorrectly classified final report assistance as Not Allowed despite the assignment rules explicitly permitting proofreading.

The model focused on the prohibited drafting activity rather than evaluating all permitted and prohibited forms of assistance.

### T05 — Rule overgeneralization

During Rounds 1 and 2, the model incorrectly extended the prohibition on AI-generated implementation code to the entire debugging activity.

The assignment rules did not explicitly establish a debugging policy. The expected decision was therefore Needs Clarification.

### T06 — Decision and explanation inconsistency

During Round 1, the model correctly identified contradictory assignment rules in its explanation but returned Not Allowed instead of Needs Clarification.

The first refinement resolved this inconsistency.

## 5. Prompt Refinement

### Refinement 1

The first refinement introduced explicit definitions for all four decision categories and emphasized consistency between the category and explanation.

Although contradictory rules were handled correctly, a new regression appeared in partial permission handling. The overall pass rate remained at 80%.

### Refinement 2

The second refinement introduced:

- Activity-level policy classification.

- A structured decision procedure.

- Explicit handling of partial permissions.

- Clear separation between student preferences and assignment policy.

- Few-shot examples covering missing, contradictory, and partially restrictive rules.

All ten known scenarios passed after the second refinement.

## 6. Automated Regression Testing

Following the final prompt refinement, the existing automated test suite and production build were executed.

| Verification | Result |

|---|---|

| Automated tests | 133/133 passed |

| Failed tests | 0 |

| Skipped tests | 0 |

| Test execution time | 2.659 seconds |

| Production build | Successful |

| Build time | 2.88 seconds |

| Modified implementation file | server/ai.js |

The existing automated tests passed without modification. These tests verify application behavior and response validation but do not independently establish live model semantic accuracy.

## 7. Limitations

- The evaluation contains ten known scenarios rather than a large independent benchmark.

- Several evaluation scenarios were incorporated into the final prompt as examples.

- Results were assessed through preliminary AI-assisted semantic review.

- Independent human review remains pending.

- Model outputs may vary between requests.

- The provider and model configuration was verified after testing, not captured independently for each historical request.
- Prompt injection resistance was evaluated in only one scenario.
- Cross-device synchronization and independent member authentication remain outside the current implementation.

## 8. Conclusion

The iterative evaluation identified semantic weaknesses in interpreting assignment rules and demonstrated the importance of regression testing. The final prompt passed all ten known evaluation scenarios, while the existing automated suite passed 133/133 tests and the production build succeeded.

These are known-case results, not a claim of general model accuracy. Independent human review, external user testing, and unseen scenarios remain necessary to evaluate broader reliability.

## 9. Provider and Model Configuration

The local environment was verified after the final evaluation.

- Configured provider: Google Gemini
- Configured model: `gemini-3.5-flash-lite`
- Anthropic and OpenAI keys: not configured
- Gemini key: configured

No API key values are included in this report. The configuration was verified after testing and does not independently establish the model identity of every historical request.
