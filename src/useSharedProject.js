import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createSharedClient } from './sharedClient.js';

// Connects a component to this browser tab's shared project (see src/sharedClient.js).
// Returns the client's state plus the client itself for actions such as setPreference.
// Call it once per tab, for example in App, and pass the result down: each call creates its own
// client, with its own polling and unsaved edits. Polling stops when the component unmounts;
// edits already made are still saved.
// The options are used only on the first render; tests pass their own fetch, storage and timers.
export function useSharedProject(options) {
  const [client] = useState(() => createSharedClient(options));
  const state = useSyncExternalStore(client.subscribe, client.getState, client.getState);
  useEffect(() => {
    const doc = globalThis.document;
    const updateVisibility = () => client.setVisible(doc?.visibilityState !== 'hidden');
    const reconnect = () => { client.refresh(); };
    updateVisibility();
    doc?.addEventListener('visibilitychange', updateVisibility);
    globalThis.window?.addEventListener('online', reconnect);
    client.start();
    return () => {
      client.stop();
      doc?.removeEventListener('visibilitychange', updateVisibility);
      globalThis.window?.removeEventListener('online', reconnect);
    };
  }, [client]);
  return useMemo(() => ({ ...state, client }), [state, client]);
}
