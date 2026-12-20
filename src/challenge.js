export const MAX_REVIEWS = 2;
export const MAX_OBJECTION = 1000;
export const reasons = [
  'Misinterpreted rule', 'Overlooked evidence', 'Contradictory reasoning',
  'Recommendation conflicts with rules', 'Ambiguous policy', 'Other',
];

export function validChallenge(value) {
  return reasons.includes(value?.reason) && typeof value.objection === 'string'
    && value.objection.trim().length > 0 && value.objection.length <= MAX_OBJECTION;
}

// Send only the current interpretation. Keep names and earlier objections in the project.
export function reviewInput(result, { reason, objection }) {
  const { category, explanation, evidence, recommendations = [] } = result;
  return { reason, objection: objection.trim(), previous: { category, explanation, evidence, recommendations } };
}

export function reviewedDecision(result, challenge, revised) {
  const entry = { ...reviewInput(result, challenge), seat: challenge.seat };
  return { ...revised, history: [...(result.history ?? []), entry] };
}
