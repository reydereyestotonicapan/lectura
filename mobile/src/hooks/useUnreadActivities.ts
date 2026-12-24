import { useCallback, useEffect, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { getUnreadActivitiesSummary } from '../api/activities';

const ACTIVE_APP_STATE: AppStateStatus = 'active';

/**
 * Number of unread activities for the current user. Queries on mount and
 * whenever the app returns to the foreground; `refresh` lets screens re-query
 * on focus. Keeps the last known value if a query fails.
 *
 * Pass `enabled: false` for guests: read state needs an account, so nothing
 * is queried and the count stays at 0.
 */
export function useUnreadActivities({ enabled = true }: { enabled?: boolean } = {}) {
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const refresh = useCallback(async (): Promise<void> => {
    if (!enabled) {
      return;
    }
    try {
      const summary = await getUnreadActivitiesSummary();
      setUnreadCount(summary.unread_count);
    } catch {
      // Keep the last known value.
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    refresh();

    let previousState: AppStateStatus = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (previousState !== ACTIVE_APP_STATE && nextState === ACTIVE_APP_STATE) {
        refresh();
      }
      previousState = nextState;
    });

    return () => subscription.remove();
  }, [enabled, refresh]);

  return { unreadCount, refresh };
}

export default useUnreadActivities;
