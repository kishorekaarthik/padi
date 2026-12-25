/** Sends a recording to the backend and returns the text Saaras heard. */
export async function listen(recording: Blob): Promise<string> {
  const response = await fetch("/api/listen", {
    method: "POST",
    headers: { "Content-Type": recording.type },
    body: recording,
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.detail ?? "The Padi server is not answering.");
  return body.heard;
}
