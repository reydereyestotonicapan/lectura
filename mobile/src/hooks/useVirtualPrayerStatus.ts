import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { getVirtualPrayerStatus } from '../api/virtualPrayer';
import { PRAYER_POLL_INTERVAL_MS } from '../constants/virtualPrayer';

const ACTIVE_APP_STATE: AppStateStatus = 'active';

/**
 * Whether the regular virtual prayer is open, according to the server.
 * Queries on mount, when the app returns to the foreground and every
 * PRAYER_POLL_INTERVAL_MS while the app is active. `refresh` lets screens
 * re-query on focus. Keeps the last successful value if a query fails and
 * never runs two queries at the same time.
 */
export function useVirtualPrayerStatus() {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const pendingRequest = useRef<Promise<void> | null>(null);
  const isMounted = useRef<boolean>(true);

  const refresh = useCallback((): Promise<void> => {
    if (pendingRequest.current !== null) {
      return pendingRequest.current;
    }

    const request = Promise.resolve()
      .then(() => getVirtualPrayerStatus())
      .then((status) => {
        if (isMounted.current) {
          setIsOpen(status.is_open === true);
        }
      })
      .catch(() => {
        // Keep the last known value.
      })
      .finally(() => {
        pendingRequest.current = null;
      });

    pendingRequest.current = request;
    return request;
  }, []);

  useEffect(() => {
    isMounted.current = true;
    let pollTimer: ReturnType<typeof setInterval> | null = null;

    const stopPolling = (): void => {
      if (pollTimer !== null) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const startPolling = (): void => {
      stopPolling();
      pollTimer = setInterval(refresh, PRAYER_POLL_INTERVAL_MS);
    };

    refresh();
    if (AppState.currentState === ACTIVE_APP_STATE) {
      startPolling();
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === ACTIVE_APP_STATE) {
        refresh();
        startPolling();
      } else {
        stopPolling();
      }
    });

    return () => {
      isMounted.current = false;
      stopPolling();
      subscription.remove();
    };
  }, [refresh]);

  return { isOpen, refresh };
}

export default useVirtualPrayerStatus;
