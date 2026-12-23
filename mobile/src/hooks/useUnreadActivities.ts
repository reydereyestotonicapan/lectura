import { useCallback, useEffect, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { getUnreadActivitiesSummary } from '../api/activities';

const ACTIVE_APP_STATE: AppStateStatus = 'active';

/**
 * Number of unread activities for the current user. Queries on mount and
 * whenever the app returns to the foreground; `refresh` lets screens re-query
 * on focus. Keeps the last known value if a query fails.
 */
export function useUnreadActivities() {
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const summary = await getUnreadActivitiesSummary();
      setUnreadCount(summary.unread_count);
    } catch {
      // Keep the last known value.
    }
  }, []);

  useEffect(() => {
    refresh();

    let previousState: AppStateStatus = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (previousState !== ACTIVE_APP_STATE && nextState === ACTIVE_APP_STATE) {
        refresh();
      }
      previousState = nextState;
    });

    return () => subscription.remove();
  }, [refresh]);

  return { unreadCount, refresh };
}

export default useUnreadActivities;
