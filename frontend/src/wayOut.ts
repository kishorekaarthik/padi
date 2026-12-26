/** When the mic or the camera can't be used: what Kala akka points at while she explains it. */
import type { Speech } from "./speech";

/** First at the crossed-out picture, while she says what is wrong. Then at another way to go on. */
export const pointAt = (saying: Speech | null, whatIsWrong: Speech[]): string =>
  saying !== null && whatIsWrong[0]?.text === saying.text ? ".trouble" : ".way-out";
