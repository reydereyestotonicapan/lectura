import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { subscribeToOutbox } from './outbox';
import { flushPending, syncOffline } from './sync';

function isOnline(state: NetInfoState): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

/**
 * Keeps the offline copy current: syncs on start (downloading again only when
 * the copy is old or was kept for someone else) and whenever the connection
 * comes back. `owner` is 'guest' or the signed-in user's id.
 */
export function useOfflineSync(owner: string): void {
  useEffect(() => {
    syncOffline({ owner });
  }, [owner]);

  useEffect(() => {
    let wasOnline = true;
    return NetInfo.addEventListener((state) => {
      const online = isOnline(state);
      if (online && !wasOnline) syncOffline({ force: true });
      wasOnline = online;
    });
  }, []);

  // The server may come back without the phone's connection changing.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') flushPending();
    });
    return () => sub.remove();
  }, []);
}

/** Whether the phone is offline, and how many changes wait to be sent. */
export function useConnectivity(): { isOffline: boolean; pendingCount: number } {
  const [isOffline, setIsOffline] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => NetInfo.addEventListener((state) => setIsOffline(!isOnline(state))), []);
  useEffect(() => subscribeToOutbox(setPendingCount), []);

  return { isOffline, pendingCount };
}
