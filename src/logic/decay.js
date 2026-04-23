/**
 * Computes a decay multiplier based on time since an event.
 * This is used to reduce the weight of time-sensitive factors like Bz or X over time.
 *
 * @param {string} eventTime - ISO 8601 timestamp of the event
 * @param {number} tau - Time constant for exponential decay (in hours, default: 24)
 * @param {number} peakOffset - Time (in hours) at which the signal is strongest (default: 24)
 * @param {number} cap - Maximum value for decay multiplier (default: 5.0)
 * @returns {number} Decay multiplier (0–cap)
 */
export function decay(eventTime, tau = 24, peakOffset = 24, cap = 5.0) {
  try {
    const now = Date.now();
    const tEvent = new Date(eventTime).getTime();

    if (isNaN(tEvent)) throw new Error("Invalid date");

    const hoursSince = Math.abs((now - tEvent) / 3600000); // ms to hours
    const centered = Math.abs(hoursSince - peakOffset);    // centered peak
    const decayFactor = Math.exp(-centered / tau);

    return Math.min(decayFactor, cap);
  } catch (e) {
    console.warn("⚠️ Invalid timestamp passed to decay():", eventTime, e.message);
    return 0;
  }
}

/**
 * Stateless exponential decay function.
 * Used for predicting future dropoff.
 *
 * @param {number} hoursAhead - Future offset in hours
 * @param {number} tau - Decay constant (in hours)
 * @returns {number} Decay factor (0–1)
 */
export function decaySimple(hoursAhead = 0, tau = 24) {
  return Math.exp(-hoursAhead / tau);
}