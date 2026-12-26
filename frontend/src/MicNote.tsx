import type { MicReason } from "./api";

/** One short line in English, on the screen only. The learner sees the crossed-out mic picture and hears Padi. */
const WHAT_TO_DO: Record<MicReason, string> = {
  blocked: "Mic blocked. Allow it beside the web address.",
  phone: "Mic blocked. Allow it in the phone's settings.",
  unanswered: "Turn off buttons like Quick Ball, then try again.",
  noAccess: "This browser has no mic. Open Padi in Chrome.",
  busy: "Another app may be using the mic. Close it.",
  missing: "No microphone was found on this device.",
};

export function MicNote({ reason }: { reason: MicReason }) {
  return (
    <p className="limit-note mic-note" role="status" lang="en">
      {WHAT_TO_DO[reason]}
    </p>
  );
}
