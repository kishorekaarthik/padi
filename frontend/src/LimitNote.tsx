import type { LimitKind } from "./api";

/** In English, for visitors such as the judges. The learner hears Padi say it in Tamil. */
export const LIMIT_TEXT: Record<LimitKind, string> = {
  limitToday: "Padi has reached today's limit to protect a student project's credits. Please try again tomorrow.",
  limitHour: "Padi has an hourly limit for each visitor to protect a student project's credits. Please try again in an hour.",
};

export function LimitNote({ kind }: { kind: LimitKind }) {
  return <p className="limit-note" role="status" lang="en">{LIMIT_TEXT[kind]}</p>;
}
