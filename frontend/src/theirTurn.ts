/** How the learner's turn at one word of a sign looks, and how long Padi waits. */

/** Enough to find the button and start. Then Padi reads the word herself. */
export const WAIT_MS = 10_000;

export type TurnStatus = "asking" | "waiting" | "checking";

/** They can press as soon as the word is theirs, also while Padi is still asking. */
export const mayPress = (status: TurnStatus): boolean => status !== "checking";

/** The mic button. It pulses the whole time that they can press it. */
export const micLook = (status: TurnStatus, recording: "idle" | "starting" | "recording"): string =>
  recording !== "idle" ? recording : mayPress(status) ? "pulse" : "checking";
