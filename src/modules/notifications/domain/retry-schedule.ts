const MINUTE = 60;
/** Seconds to wait after each failed attempt: about a day and a half in total. */
export const RETRY_DELAYS = [30, 2 * MINUTE, 10 * MINUTE, 60 * MINUTE, 3 * 60 * MINUTE, 8 * 60 * MINUTE, 24 * 60 * MINUTE];

/** Undefined when it is time to give up. `attempts` counts the one that just failed. */
export const nextDelay = (attempts: number): number | undefined => RETRY_DELAYS[attempts - 1];
