import Challenge from './Challenge.jsx';
import { reviewInput, reviewedDecision } from './challenge.js';
import React, { useEffect, useRef, useState } from 'react';
import './decisionBatch.css';
import { stopBatch } from './decisionBatch.js';
import { AI_REQUEST_TIMEOUT_MS, CATEGORIES, permitsAI } from './logic.js';

// requestDecision, pendingId and errors are passed only for a shared project (see src/App.jsx). The
// server then prepares each decision and keeps, for both members, the results, the activity being
// decided (pendingId) and the latest failed decision of each activity (errors). rulesNote replaces
// the note about missing assignment rules, since only member A can enter them.
export default function DecisionBoard({ project, rows, setProject, download, editRules, requestDecision, pendingId, errors, rulesNote, batch, revision }) {
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [localErrors, setLocalErrors] = useState({});
  const [running, setRunning] = useState(false);
  const [sending, setSending] = useState(false);
  const run = useRef(null);
  const shared = typeof requestDecision === 'function';
  const busy = pending || pendingId;
  const failures = shared ? errors : localErrors;
  const missing = rows.filter(row => !row.final);
  const eligible = missing.filter(row => row.complete);
  const retry = eligible.filter(row => failures?.[row.activity.id]);
  const completed = rows.length - missing.length;
  const canExport = rows.length > 0 && missing.length === 0;
  const locked = !!busy || sending || running || !!batch;
  const currentTitle = rows.find(row => row.activity.id === busy)?.activity.title;

  // Local generation belongs to this board. Agreement updates keep the same input references.
  useEffect(() => () => {
    run.current?.controller.abort();
    run.current = null;
  }, [project.rules, project.activities, project.preferences]);

  async function sendShared(id, command, review) {
    setSending(true);
    setError('');
    if (id) setPending(id);
    try {
      const result = await requestDecision(id, command, review);
      if (!result.ok) setError(result.error);
    } catch {
      setError('Could not reach the shared project. Check the connection and try again.');
    } finally {
      setSending(false);
      setPending('');
    }
  }

  async function generateLocal(items, isBatch, challenge) {
    const token = { controller: new AbortController(), stopping: false };
    run.current = token;
    setRunning(isBatch);
    setError('');
    let failedId;
    try {
      for (const row of items) {
        if (token.controller.signal.aborted || token.stopping) break;
        const id = row.activity.id;
        failedId = id;
        setPending(id);
        setLocalErrors(previous => ({ ...previous, [id]: '' }));
        const response = await fetch('/api/decisions', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rules: project.rules, activity: row.activity, preferences: [row.a, row.b],
            ...(challenge && { review: reviewInput(row.final, challenge) }) }),
          signal: AbortSignal.any([token.controller.signal, AbortSignal.timeout(AI_REQUEST_TIMEOUT_MS + 15000)]),
        });
        const data = await response.json();
        if (token.controller.signal.aborted) break;
        if (!response.ok) {
          setLocalErrors(previous => ({ ...previous, [id]: data.error || 'Decision failed. Please retry.' }));
          if (stopBatch(response.status, data)) break;
          continue;
        }
        // Keep earlier results from this run, but never write into a changed or replaced project.
        setProject(current => current?.activities === project.activities &&
          current.preferences === project.preferences && current.rules === project.rules &&
          (!challenge || current.agreement[id] === row.final) && (!isBatch || !current.agreement[id])
          ? { ...current, agreement: { ...current.agreement, [id]: challenge ? reviewedDecision(row.final, challenge, data) : data } } : current);
      }
    } catch {
      if (!token.controller.signal.aborted) {
        const message = 'Generation stopped. Check your connection and try again.';
        setLocalErrors(previous => ({ ...previous, [failedId]: message }));
      }
    } finally {
      run.current = null;
      setPending('');
      setRunning(false);
    }
  }

  function start(items, action) {
    if (locked || !items.length || !project.rules?.trim()) return;
    const count = items.length;
    const scope = shared
      ? 'Both members can stop this run. It continues if you leave.'
      : 'Leaving this page stops the queue.';
    if (!window.confirm(`Generate ${count} AI decision${count === 1 ? '' : 's'}? This can use ${count} provider request${count === 1 ? '' : 's'} plus any automatic retries. ${scope}`)) return;
    if (shared) sendShared(null, { action, revision });
    else generateLocal(items, true);
  }

  function stop() {
    if (shared) sendShared(null, { action: 'stop', batchId: batch.id });
    else {
      if (run.current) run.current.stopping = true;
      setRunning(false);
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
    <div className="decision-actions">
      {running || batch ? <button className="outline-btn" disabled={sending} onClick={stop}>Stop after current activity</button>
        : <>
          <button className="primary-btn" disabled={locked || !eligible.length || !project.rules?.trim()}
            onClick={() => start(eligible, 'all')}>Generate all decisions</button>
          {retry.length > 0 && <button className="outline-btn" disabled={locked || !project.rules?.trim()}
            onClick={() => start(retry, 'retry')}>Retry failed decisions ({retry.length})</button>}
        </>}
      <p role="status">{currentTitle ? `${completed} of ${rows.length} complete · Evaluating ${currentTitle}…`
        : canExport ? 'All decisions are ready for review.'
        : `${completed} of ${rows.length} complete · ${retry.length} failed · ${eligible.length - retry.length} waiting`}</p>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="agreements">{rows.map(row => {
      const result = row.final;
      // A failed decision stays on the card until a new request for that activity starts.
      const failed = busy !== row.activity.id && failures?.[row.activity.id];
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
        {result && <Challenge key={result.history?.length ?? 0} result={result} members={project.members}
          shared={shared} pending={busy === row.activity.id} disabled={locked || !row.complete || !project.rules?.trim()}
          onSubmit={challenge => shared
            ? sendShared(row.activity.id, undefined, { challenge, revision })
            : generateLocal([row], false, challenge)} />}
        {failed && <p role="alert">{failed}</p>}
        {(!result || (permitsAI(result.category) && !result.recommendations?.length)) && <button className="outline-btn" disabled={locked || !row.complete || !project.rules?.trim()} onClick={() => shared ? sendShared(row.activity.id) : generateLocal([row], false)}>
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
          : canExport ? (locked ? 'Wait for the current request before exporting.' : 'Ready to export.')
          : `To export, get AI decisions for ${missing.map(row => row.activity.title).join(', ')}.`}</p>
      </div>
      <button className="primary-btn" aria-describedby="export-status" disabled={!canExport || locked} onClick={download}>Export .txt</button>
    </div>
  </section>;
}
