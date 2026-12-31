const DAY = 24 * 60 * 60 * 1000;

/** The calendar date on this device's clock, as YYYY-MM-DD. */
export function dayKey(date) {
  const two = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

// Calendar dates are counted in UTC, where every day is 24 hours, so daylight saving cannot matter.
const dayNumber = (key) => Date.parse(`${key}T00:00:00Z`) / DAY;

/**
 * `run.day` is the local date when it was played, so travelling later does not move it.
 * Runs saved before that was recorded use the current time zone.
 */
export function streaks(runs, now) {
  const days = [...new Set(runs.map((run) => dayNumber(run.day ?? dayKey(new Date(run.date)))))].sort((a, b) => a - b);
  let best = 0;
  let length = 0;
  for (let i = 0; i < days.length; i++) {
    length = i && days[i] - days[i - 1] === 1 ? length + 1 : 1;
    best = Math.max(best, length);
  }
  // Still alive if the last run was today or yesterday (or "tomorrow", after flying west).
  const alive = days.length && dayNumber(dayKey(now)) - days.at(-1) <= 1;
  return { current: alive ? length : 0, best };
}
