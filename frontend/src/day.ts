/** Today on the learner's phone, such as "2026-12-25". */
export function today(): string {
  // Only while developing: open /?day=2026-12-27 to pretend it is another day. DEV is false in
  // the built app, so the build leaves this out completely.
  if (import.meta.env.DEV) {
    const pretend = new URLSearchParams(window.location.search).get("day");
    if (pretend && /^\d{4}-\d\d-\d\d$/.test(pretend)) return pretend;
  }
  return dayOf(new Date());
}

/** In the phone's own time, so a new day starts at the learner's midnight. */
export const dayOf = (time: Date): string =>
  [time.getFullYear(), time.getMonth() + 1, time.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
