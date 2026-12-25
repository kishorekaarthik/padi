/** Calls to Padi's backend. */
import type { Speech } from "./speech";

export type WordStart = { parts: string[]; say: Speech[]; load: Speech[] };

export type Attempt = {
  heard: string;
  misses: number;
  not_heard: number;
  outcome: "try again" | "read" | "hard" | "check mic";
  say: Speech[];
};

async function call<T>(address: string, options?: RequestInit): Promise<T> {
  const response = await fetch(address, options);
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    const detail = body?.detail;
    throw new Error(typeof detail === "string" ? detail : "The Padi server is not answering.");
  }
  return body;
}

const send = (clip: Blob): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": clip.type },
  body: clip,
});

/** For the recording test page: just the text Saaras heard. */
export async function listen(clip: Blob): Promise<string> {
  return (await call<{ heard: string }>("/api/listen", send(clip))).heard;
}

export function startWord(word: string, firstTime: boolean): Promise<WordStart> {
  const query = new URLSearchParams({ word, first_time: String(firstTime) });
  return call(`/api/word?${query}`);
}

/** Pass null for the clip if it was too short or too quiet to hold a word. */
export function tryWord(
  word: string,
  clip: Blob | null,
  misses: number,
  notHeard: number,
): Promise<Attempt> {
  const query = new URLSearchParams({
    word,
    misses: String(misses),
    not_heard: String(notHeard),
  });
  return call(`/api/attempt?${query}`, clip ? send(clip) : { method: "POST" });
}
