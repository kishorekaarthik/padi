import type { MicReason } from "./api";

/** In English, on the screen only. The learner sees the crossed-out mic picture and hears Padi. */
const WHAT_TO_DO: Record<MicReason, string> = {
  blocked: "It is blocked now. Tap the icon beside the web address, then Permissions, Microphone, Allow.",
  phone: "Your phone is blocking it for this browser. Allow it in the phone's Settings, under Apps.",
  unanswered: "If you saw no question, turn off floating buttons such as Quick Ball and try again.",
  noAccess: "This browser can't use the microphone. Open this page in Chrome.",
  busy: "Another app may be using it. Close that app and try again.",
  missing: "No microphone was found on this device.",
};

export function MicNote({ reason }: { reason: MicReason }) {
  return (
    <p className="limit-note" role="status" lang="en">
      Padi needs the microphone. Please allow it for this site in your browser, then tap the button.{" "}
      <small>{WHAT_TO_DO[reason]}</small>
    </p>
  );
}
