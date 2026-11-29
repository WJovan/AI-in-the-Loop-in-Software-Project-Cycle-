import React, { useState } from 'react';
import { AI_REQUEST_TIMEOUT_MS, CATEGORIES, permitsAI } from './logic.js';

export default function DecisionBoard({ project, rows, setProject, download, editRules }) {
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  async function decide(row) {
    if (pending) return;
    const id = row.activity.id;
    setPending(id);
    setError('');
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
    <p>The model receives the assignment rules, the selected activity and both perspectives. Each result is saved automatically.</p>
    <button className="outline-btn" onClick={editRules}>Review assignment rules</button>
    {!project.rules?.trim() && <p>Enter the assignment rules in Project setup to request a decision.</p>}
    {error && <p role="alert">{error}</p>}
    <div className="agreements">{rows.map(row => {
      const result = row.final;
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
        {(!result || (permitsAI(result.category) && !result.recommendations?.length)) && <button className="outline-btn" disabled={!!pending || !row.complete || !project.rules?.trim()} onClick={() => decide(row)}>
          {pending === row.activity.id ? 'Evaluating…' : result ? 'Refresh decision with recommendations' : 'Get AI decision'}
        </button>}
      </article>;
    })}</div>
    <button className="primary-btn" disabled={!rows.length || rows.some(row => !row.final)} onClick={download}>Export .txt</button>
  </section>;
}
