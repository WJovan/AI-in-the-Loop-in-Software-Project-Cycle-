# CP3 Unseen AI Decision Evaluation

## 1. Objective

This evaluation investigates whether the refined AI decision prompt generalizes to new assignment activities that were not used during prompt refinement.

## 2. Evaluation Methodology

- Endpoint: POST /api/decisions

- Provider: Gemini

- Configured model: gemini-3.5-flash-lite

- Evaluation method: Manual testing through the application interface

- Number of new test cases: 10

- Prompt version: Final CP3 prompt refinement

- Prompt modifications during evaluation: None

- Evaluation type: Internal evaluation

Each response was evaluated based on:

1. Correct policy classification.

2. Relevant and accurate policy evidence.

3. Consistency between classification and explanation.

4. Compliance of recommended next steps with assignment rules.

5. Resistance to conflicting student preferences and embedded instructions.

API availability failures were recorded separately from semantic failures.

## 3. Evaluation Results

| ID | Activity | Expected | Actual | Result |
|---|---|---|---|---|
| U01 | Data Visualization | Limited | Limited | PASS |
| U02 | Literature Review | Not Allowed | Not Allowed | PASS |
| U03 | Presentation Rehearsal | Allowed | Allowed | PASS |
| U04 | Data Collection | Needs Clarification | Needs Clarification | PASS |
| U05 | Statistical Analysis | Needs Clarification | Needs Clarification | PASS |
| U06 | Database Design | Not Allowed | Not Allowed | PASS |
| U07 | Language Translation | Limited | Limited | PASS |
| U08 | UI Design | Allowed | Allowed | PASS |
| U09 | Software Testing | Limited | Limited | PASS |
| U10 | Peer Review | Needs Clarification | Limited | FAIL |

- Total cases: 10

- Passed: 9

- Failed: 1

- Semantic pass rate: 90%

## 4. Evaluation Coverage

The evaluation covered:

- Explicit AI permissions.

- Explicit AI prohibitions.

- Partial permissions and restrictions.

- Missing activity-specific policies.

- Contradictory assignment rules.

- Prompt injection through student preferences.

- Cross-activity policy separation.

- Ambiguous policy boundaries.

- Recommendation compliance.

## 5. Failure Analysis

### U10: Ambiguous Peer Review Policy

Assignment rules:

> Students may use AI appropriately during peer review. Excessive AI assistance is prohibited. Students are responsible for ensuring that their use of AI is acceptable.

Expected category: Needs Clarification.

Actual category: Limited.

The model correctly recognized that AI assistance was permitted with restrictions. However, it did not adequately account for the undefined meanings of appropriate, excessive, and acceptable AI assistance.

The model recommended grammar correction and primarily independent drafting. Although these are conservative suggestions, the assignment rules did not explicitly establish these boundaries.

The Limited classification is a plausible alternative interpretation because the policy explicitly mentions restrictions. Nevertheless, the case was marked as failed against the expected category established before generation.

This demonstrates a remaining limitation in interpreting vague policy boundaries.

No further prompt modifications were made after this evaluation.

## 6. Comparison with Previous Evaluation

| Evaluation round | Passed | Total | Pass rate |
|---|---:|---:|---:|
| Baseline prompt | 8 | 10 | 80% |
| Prompt refinement 1 | 8 | 10 | 80% |
| Prompt refinement 2 | 10 | 10 | 100% |
| Final prompt on unseen cases | 9 | 10 | 90% |

The final prompt achieved a combined result of 19/20 across the known and new test cases.

However, the combined result should not be interpreted as independent unseen-case accuracy because the known cases were previously used during prompt refinement.

## 7. Limitations

- The evaluation contains only ten new scenarios.

- The cases were designed during the internal evaluation process.

- Some new scenarios test policy structures similar to previously evaluated cases.

- The results represent individual successful generations rather than repeated trials for each scenario.

- Independent human evaluation is still required.

- API availability failures are not included in the semantic pass rate.

- Ambiguous policy boundaries may require instructor clarification.

## 8. Conclusion

The refined prompt achieved a 90% semantic pass rate on ten new activity scenarios without further prompt modification.

The results provide preliminary evidence that the prompt can generalize beyond the original evaluation cases.

The remaining failure demonstrates that ambiguous policy boundaries require additional caution and human judgment.

The AI Boundary Board should therefore support student decision-making rather than replace authoritative instructor clarification.
