# AI-Led Decision Workflow

**Project:** AI Boundary Board  
**Group:** 09  
**Date:** November 28, 2026  
**Documentation:** 黃金山 (112550177)  
**Status:** Proposed Design Change

## 1. Background

The original AI Boundary Board allows two students to compare their preferences about AI usage and create a final agreement together.

AI suggestions are optional, and students make the final decision.

During our team discussion, we proposed changing this approach so that AI takes a more active role in determining whether AI usage should be allowed for a project.

## 2. Proposed Design

Instead of only comparing students' preferences, the application would use AI to evaluate project information and determine an AI usage policy.

The proposed workflow is:

1. Users enter their project information and requirements.
2. The application sends the relevant information to the AI model.
3. The AI evaluates the information and determines whether AI usage is Allowed, Limited, or Not Allowed.
4. The application displays the AI decision and its explanation.

Under this proposed design, the displayed policy is selected by AI rather than negotiated by the students.

## 3. Reason for the Change

The team wants to explore whether AI can provide a more consistent decision-making process.

In the original design, students might disagree about acceptable AI usage. The proposed approach would let AI evaluate the available information and provide a single decision.

However, the reliability and fairness of AI decisions still need to be evaluated.

## 4. Important Limitations

The AI decision would only represent the application's assessment. It cannot replace official course rules or permission from an instructor.

The AI must not invent project requirements or institutional policies. If there is insufficient information, the system should indicate that a reliable decision cannot be made.

Incorrect or unclear decisions remain a risk.

## 5. Expected Changes

The proposed design may require changes to:

- Project input forms.
- AI system prompt and response format.
- Agreement and decision display.
- User instructions and documentation.
- Evaluation criteria and prompt test cases.

The current implementation still uses the original workflow. This document records a proposed design change, not an implemented feature.

## 6. Evaluation Plan

The team should evaluate the new AI decision workflow using at least ten test cases.

Testing should include normal projects, incomplete descriptions, unclear requirements, and conflicting AI usage rules.

The team should also compare the AI decisions against clearly defined criteria and record any incorrect results.

## 7. Next Steps

The team will confirm the final scope of this change, assign implementation responsibilities, and evaluate whether the new approach can be completed and tested.

The implementation and evaluation results will be documented in separate pull requests.