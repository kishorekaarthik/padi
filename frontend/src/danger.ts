/** What changes on the screen when a sign is dangerous. */
import type { Speech } from "./speech";

/** The warnings in what Padi says about a sign. They come first, and belong to no line of it. */
export const warningsIn = (say: Speech[]): Speech[] => say.filter((speech) => speech.part === null);

/** A pulsing camera button asks for another photo. Where there may be danger, or when it can't work, it must not. */
export const cameraPulses = (maybeDanger: boolean, cannotWork: boolean): boolean => !maybeDanger && !cannotWork;
