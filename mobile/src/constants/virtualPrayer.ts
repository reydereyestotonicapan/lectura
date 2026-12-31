import { MILLISECONDS_PER_SECOND } from './time';

export const PRAYER_OPEN_ERROR_MESSAGE = 'No se pudo abrir la oración virtual';

export const VIRTUAL_PRAYER_LABEL = 'Oración virtual';
export const PRAYER_LIVE_ACCESSIBILITY_LABEL = 'Oración virtual, en vivo ahora';

export const PRAYER_POLL_INTERVAL_SECONDS = 60;
export const PRAYER_POLL_INTERVAL_MS = PRAYER_POLL_INTERVAL_SECONDS * MILLISECONDS_PER_SECOND;

export const LIVE_DOT_SIZE = 10;
export const LIVE_DOT_OFFSET = 4;
export const LIVE_DOT_BORDER_WIDTH = 1;
export const LIVE_PULSE_MAX_SCALE = 2.4;
export const LIVE_PULSE_START_OPACITY = 0.6;
export const LIVE_PULSE_DURATION_MS = 1200;

export const LIVE_INDICATOR_TEST_ID = 'live-indicator';
export const LIVE_DOT_TEST_ID = 'live-dot';
export const LIVE_PULSE_TEST_ID = 'live-dot-pulse';
