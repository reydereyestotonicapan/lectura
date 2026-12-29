import { bundleAge, downloadBundle, forgetBundle } from './bundle';
import { flushOutbox, forgetOutbox } from './outbox';
import { clearOfflineStore } from './store';

const SIX_HOURS = 6 * 60 * 60 * 1000;
let running: Promise<void> | null = null;

let currentOwner = 'guest';

/**
 * Send queued changes, then refresh the kept days when they are old or belong
 * to someone else, when something was just sent, or when asked to.
 * Concurrent calls share one run. `owner` is 'guest' or the user id.
 */
export function syncOffline(options: { force?: boolean; owner?: string } = {}): Promise<void> {
  if (options.owner) currentOwner = options.owner;
  if (!running) {
    running = (async () => {
      try {
        const sent = await flushOutbox();
        const owner = currentOwner;
        if (options.force || sent > 0 || (await bundleAge(owner)) > SIX_HOURS) {
          await downloadBundle(owner);
        }
      } catch {
        // No connection: everything stays queued and kept for the next try.
      } finally {
        running = null;
      }
    })();
  }
  return running;
}

/**
 * Send what is queued, if anything (no request when the queue is empty), and
 * refresh the kept days only when something was sent. For app resume, where
 * nothing else should reload.
 */
export function flushPending(): Promise<void> {
  if (!running) {
    running = (async () => {
      try {
        if ((await flushOutbox()) > 0) await downloadBundle(currentOwner);
      } catch {
        // Still no connection: keep everything for the next try.
      } finally {
        running = null;
      }
    })();
  }
  return running;
}

/** Remove the kept days and anything queued (on sign-out). */
export async function clearOfflineData(): Promise<void> {
  forgetBundle();
  forgetOutbox();
  await clearOfflineStore();
}
