import React, { useState } from 'react';
import { MAX_OBJECTION, MAX_REVIEWS, reasons, validChallenge } from './challenge.js';
import { CATEGORIES } from './logic.js';
import './challenge.css';

const label = category => CATEGORIES.find(c => c.id === category)?.label ?? 'Needs clarification';

export default function Challenge({ result, members, shared, disabled, pending, onSubmit }) {
  const [reason, setReason] = useState('');
  const [objection, setObjection] = useState('');
  const [seat, setSeat] = useState(0);
  const [open, setOpen] = useState(false);
  const history = result.history ?? [];
  const previous = history.at(-1)?.previous;
  const remaining = MAX_REVIEWS - history.length;
  const challenge = { reason, objection, ...(!shared && { seat }) };
  const valid = validChallenge(challenge);

  return <div className="challenge">
    {previous && <>
      <p role="status">{previous.category === result.category
        ? 'Reviewed · Category unchanged'
        : `Reviewed · Changed from ${label(previous.category)} to ${label(result.category)}`}</p>
      <details>
        <summary>Decision history · Current version {history.length + 1}</summary>
        {history.map((entry, index) => <div key={index} className="review-version">
          <strong>Version {index + 1} · {label(entry.previous.category)}</strong>
          <p>{entry.previous.explanation}</p>
          {entry.previous.evidence && <blockquote>{entry.previous.evidence}</blockquote>}
          {entry.previous.recommendations.map(step => <p key={step}>• {step}</p>)}
          <p><strong>{members[entry.seat]} · {entry.reason}</strong></p>
          <p>{entry.objection}</p>
        </div>)}
      </details>
    </>}
    {result.category === 'needs_clarification' && <p>Ask your instructor before relying on this interpretation.</p>}
    {pending && <p role="status">Checking the decision against the rules…</p>}
    {remaining <= 0 ? <p>Both reviews used. Ask your instructor if you still disagree.</p> :
      <details open={open} onToggle={event => setOpen(event.currentTarget.open)}>
        <summary>Challenge decision · {remaining} remaining</summary>
        {open && <form onSubmit={event => {
          event.preventDefault();
          if (!disabled && valid) onSubmit(challenge);
        }}>
          {!shared && <label>Challenged by
            <select value={seat} onChange={event => setSeat(Number(event.target.value))}>
              {members.map((name, i) => <option key={i} value={i}>{name}</option>)}
            </select>
          </label>}
          <label>Reason for review
            <select required value={reason} onChange={event => setReason(event.target.value)}>
              <option value="">Choose a reason</option>
              {reasons.map(item => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label>What should the AI reconsider?
            <textarea required rows={3} maxLength={MAX_OBJECTION} value={objection}
              onChange={event => setObjection(event.target.value)}
              placeholder="Point to a rule or explain what the decision missed." />
          </label>
          <p>The AI provider receives your objection and current decision with the original inputs.
            Both members can see completed reviews. Editing rules or relevant answers resets this history.</p>
          <div className="challenge-buttons">
            <button type="button" className="outline-btn" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" disabled={disabled || !valid} className="primary-btn">Request re-evaluation</button>
          </div>
        </form>}
      </details>}
  </div>;
}
