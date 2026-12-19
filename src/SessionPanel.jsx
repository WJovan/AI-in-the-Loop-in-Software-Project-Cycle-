import React, { useState } from 'react';
import { ArrowRight, KeyRound, Link2, X } from 'lucide-react';

// The sync client's statuses (see src/sharedClient.js) as shown in the top bar.
export const SYNC_LABELS = {
  connecting: 'Connecting…',
  saving: 'Saving…',
  synced: 'Synced',
  offline: 'Offline · edits kept',
  conflict: 'Edit conflict',
  rejected: 'Not saved',
  expired: 'Shared project unavailable',
};

// Lets a member start a shared project that a partner joins from another device, or join one
// with an invite code. The project saved on this device (localStorage) is not touched.
export default function SessionPanel({ client, onCancel, onOpened }) {
  const [create, setCreate] = useState({ name: 'Programming Group Assignment', me: 'Student A', partner: 'Student B' });
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  async function open(kind, action) {
    if (busy) return;
    setBusy(kind);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message || 'Could not open the shared project.');
      setBusy('');
      return;
    }
    onOpened(kind);
  }

  const submitCreate = e => {
    e.preventDefault();
    const name = create.name.trim(), me = create.me.trim(), partner = create.partner.trim();
    if (!name || !me || !partner) return;
    open('create', () => client.create({ name, members: [me, partner] }));
  };
  const submitJoin = e => {
    e.preventDefault();
    if (!code.trim()) return;
    open('join', () => client.join(code.trim()));
  };

  return <section className="panel workspace-panel session-panel" aria-labelledby="session-title">
    <div className="agreement-heading">
      <div className="section-heading"><div className="eyebrow">TWO DEVICES</div><h2 id="session-title">Work on one project from two devices</h2><p>A shared project is kept on the server that runs this app, so each member sees the other's answers within a few seconds. Each member answers only for themselves, and only the member who starts the project can change the assignment rules and activities.</p></div>
      <button type="button" className="text-btn" onClick={onCancel}>Close <X size={15}/></button>
    </div>
    {error && <p className="session-error" role="alert">{error}</p>}
    <div className="session-grid">
      <form className="session-card" onSubmit={submitCreate}>
        <h3><Link2 size={17}/> Start a shared project</h3>
        <p>You will get a one-time invite code to give to your partner.</p>
        <label>Project name<input required maxLength={80} value={create.name} onChange={e => setCreate({ ...create, name: e.target.value })}/></label>
        <div className="two-col">
          <label>Your name<input required maxLength={40} value={create.me} onChange={e => setCreate({ ...create, me: e.target.value })}/></label>
          <label>Partner's name<input required maxLength={40} value={create.partner} onChange={e => setCreate({ ...create, partner: e.target.value })}/></label>
        </div>
        <button className="primary-btn" type="submit" disabled={!!busy}>{busy === 'create' ? 'Starting…' : 'Start shared project'} <ArrowRight size={17}/></button>
      </form>
      <form className="session-card" onSubmit={submitJoin}>
        <h3><KeyRound size={17}/> Join with a code</h3>
        <p>Enter the invite code your partner gave you. Each code works once and expires after one hour.</p>
        <label>Invite code<input required autoComplete="off" spellCheck={false} maxLength={20} placeholder="e.g. ABCD-EFGH" value={code} onChange={e => setCode(e.target.value.toUpperCase())}/></label>
        <button className="primary-btn" type="submit" disabled={!!busy}>{busy === 'join' ? 'Joining…' : 'Join shared project'} <ArrowRight size={17}/></button>
      </form>
    </div>
    <p className="session-note">The shared project is kept only in the memory of the server that runs this app. It is lost when that server stops, and it is removed after 12 hours without use. Use simulated data only.</p>
  </section>;
}

const activityOf = field => /^pref:[01]:(.+)$/.exec(field)?.[1];

// Notices for an open shared project: the invite code, edit conflicts, connection problems and errors.
export function SharedNotices({ shared }) {
  const { status, seat, snapshot, project, conflicts, error, client } = shared;
  const [copied, setCopied] = useState(false);
  if (!project) return null;
  const invite = snapshot?.invite;
  const partner = project.members[1];
  // The clipboard is available only on secure pages, such as localhost; not on a plain http LAN address.
  const canCopy = typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function';
  const copy = async () => {
    try { await navigator.clipboard.writeText(invite.code); setCopied(true); } catch { setCopied(false); }
  };
  const changed = field => field === 'rules' ? 'The assignment rules were'
    : `Your answer for “${project.activities.find(a => a.id === activityOf(field))?.title ?? 'an activity'}” was`;
  const inviteExpired = !invite && seat === 0 && Boolean(snapshot) && !snapshot.joined?.[1];
  const needsAttention = status === 'offline' || status === 'expired' || conflicts.length > 0 || Boolean(error);
  return <>
    {(invite || inviteExpired) && <div className="shared-notices">
      {invite && <div className="shared-notice"><div><strong>Invite code <code className="invite-code">{invite.code}</code></strong><p>Give this code to {partner}. It works once and expires at {new Date(invite.expiresAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}. It disappears once {partner} has joined.</p></div>{canCopy && <button type="button" className="outline-btn" onClick={copy}>{copied ? 'Copied' : 'Copy code'}</button>}</div>}
      {inviteExpired && <div className="shared-notice"><p>{partner} has not joined, and the invite code has expired. To invite {partner}, leave this shared project and start a new one.</p></div>}
    </div>}
    {/* These notices stay at the top of the window while the member scrolls, for example down to
        the answer being typed, because they say that an edit is not saved or needs a choice. */}
    {needsAttention && <div className="shared-notices shared-alerts">
      {status === 'offline' && <div className="shared-notice warn" role="status"><p>Cannot reach the server. Your edits stay on this page and are saved when the connection returns. They are also kept if the page reloads, but not if this tab is closed.</p></div>}
      {status === 'expired' && <div className="shared-notice warn" role="alert"><p>{error || 'This shared project is no longer available.'} Choose “Leave shared project” to continue on this device.</p></div>}
      {conflicts.map(field => <div className="shared-notice warn" key={field} role="alert"><p>{changed(field)} changed in another tab or on another device before your edit was saved. Keep your version, or use the latest one?</p><div className="notice-actions"><button type="button" className="outline-btn" onClick={() => client.resolveConflict(field, 'mine')}>Keep mine</button><button type="button" className="outline-btn" onClick={() => client.resolveConflict(field, 'latest')}>Use latest</button></div></div>)}
      {error && status !== 'expired' && <div className="shared-notice warn" role="alert"><p>{error}</p><button type="button" className="text-btn" onClick={() => client.clearError()}>Dismiss <X size={15}/></button></div>}
    </div>}
  </>;
}
