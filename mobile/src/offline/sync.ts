import { Image } from 'react-native';
import { getActivities } from '../api/activities';
import { getCurrentKidsReading, getKidsReadings } from '../api/kidsReadings';
import { bundleAge, downloadBundle, forgetBundle } from './bundle';
import { flushOutbox, forgetOutbox } from './outbox';
import { keepResults } from './results';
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
          await Promise.allSettled([downloadDays(owner), keepActivitiesAndKids()]);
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

/** The kept days, then the results of the ones the user answered (guests have none). */
async function downloadDays(owner: string): Promise<void> {
  await downloadBundle(owner);
  if (owner !== 'guest') await keepResults();
}

/**
 * Actividades and Niños are kept alongside the reading days. Their API calls
 * save their own copies; activity images are warmed in the system image cache
 * so they can show offline too.
 */
async function keepActivitiesAndKids(): Promise<void> {
  const [activities] = await Promise.allSettled([getActivities(), getCurrentKidsReading(), getKidsReadings(1)]);
  if (activities.status === 'fulfilled') {
    activities.value
      .map((a) => a.image_url)
      .filter((url): url is string => !!url)
      .forEach((url) => Image.prefetch(url).catch(() => undefined));
  }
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
        if ((await flushOutbox()) > 0) await downloadDays(currentOwner);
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
