import React, { useState } from 'react';
import { AI_REQUEST_TIMEOUT_MS, CATEGORIES, permitsAI } from './logic.js';

// requestDecision, pendingId and errors are passed only for a shared project (see src/App.jsx). The
// server then prepares each decision and keeps, for both members, the results, the activity being
// decided (pendingId) and the latest failed decision of each activity (errors). rulesNote replaces
// the note about missing assignment rules, since only member A can enter them.
export default function DecisionBoard({ project, rows, setProject, download, editRules, requestDecision, pendingId, errors, rulesNote }) {
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const shared = typeof requestDecision === 'function';
  // The activity being decided: asked for on this page or, in a shared project, by either member.
  const busy = pending || (shared && pendingId) || '';
  const missing = rows.filter(row => !row.final);
  const completed = rows.length - missing.length;
  const canExport = rows.length > 0 && missing.length === 0;

  async function decide(row) {
    if (busy) return;
    const id = row.activity.id;
    setPending(id);
    setError('');
    if (shared) {
      const result = await requestDecision(id);
      if (!result.ok) setError(result.error);
      setPending('');
      return;
    }
    try {
      const response = await fetch('/api/decisions', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rules: project.rules, activity: row.activity, preferences: [row.a, row.b] }),
        signal: AbortSignal.timeout(AI_REQUEST_TIMEOUT_MS + 15000),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Decision failed. Please retry.');
      // Discard late replies after inputs change or another project is loaded.
      setProject(current => current === project
        ? { ...current, agreement: { ...current.agreement, [id]: data } } : current);
    } catch (err) {
      setError(err.message || 'Could not retrieve a decision. Please retry.');
    } finally {
      setPending('');
    }
  }
  return <section className="panel workspace-panel">
    <h2>AI policy decisions</h2>
    {shared
      ? <p>The model receives the assignment rules, the selected activity and both perspectives. Each result is saved in the shared project, so both members see the same decisions.</p>
      : <p>The model receives the assignment rules, the selected activity and both perspectives. Each result is saved automatically.</p>}
    <button className="outline-btn" onClick={editRules}>Review assignment rules</button>
    {!project.rules?.trim() && (rulesNote
      ? <div className="shared-notices rules-note"><div className="shared-notice"><span>{rulesNote}</span></div></div>
      : <p>Enter the assignment rules in Project setup to request a decision.</p>)}
    {error && <p role="alert">{error}</p>}
    <div className="agreements">{rows.map(row => {
      const result = row.final;
      // A failed decision stays on the card until a new request for that activity starts.
      const failed = !result && busy !== row.activity.id && errors?.[row.activity.id];
      return <article className="agreement-card" key={row.activity.id}>
        <h3>{row.activity.title}</h3>
        {result ? <>
          <strong>{CATEGORIES.find(c => c.id === result.category)?.label || 'Needs clarification'}</strong>
          <p>{result.explanation}</p>{result.evidence && <blockquote>{result.evidence}</blockquote>}
          {permitsAI(result.category) && result.recommendations?.length > 0 && <div>
            <h4>Recommended next steps</h4>
            <ul>{result.recommendations.map(step => <li key={step}>{step}</li>)}</ul>
          </div>}
        </> : null}
        {failed && <p role="alert">{failed}</p>}
        {(!result || (permitsAI(result.category) && !result.recommendations?.length)) && <button className="outline-btn" disabled={!!busy || !row.complete || !project.rules?.trim()} onClick={() => decide(row)}>
          {busy === row.activity.id ? 'Evaluating…' : result ? 'Refresh decision with recommendations' : 'Get AI decision'}
        </button>}
      </article>;
    })}</div>
    <div className="panel-footer">
      <div id="export-status" role="status" aria-atomic="true" style={{ overflowWrap: 'anywhere' }}>
        {rows.length > 0 && <>
          <strong>{completed} of {rows.length} AI decisions complete</strong>
          <progress aria-label="AI decisions completed" value={completed} max={rows.length}
            style={{ display: 'block', width: '100%', margin: '6px 0', accentColor: '#6759d6' }} />
        </>}
        <p>{!rows.length ? 'Add an activity in Project setup to start.'
          : canExport ? 'Ready to export.'
          : `To export, get AI decisions for ${missing.map(row => row.activity.title).join(', ')}.`}</p>
      </div>
      <button className="primary-btn" aria-describedby="export-status" disabled={!canExport} onClick={download}>Export .txt</button>
    </div>
  </section>;
}
