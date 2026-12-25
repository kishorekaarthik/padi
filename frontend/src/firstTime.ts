/** Things Padi says only once, remembered in this browser. */
const SAVED_AS = { aiVoice: "padi-ai-voice-heard", noCards: "padi-no-cards-heard" };

type Once = keyof typeof SAVED_AS;

export const isFirstTime = (what: Once) => localStorage.getItem(SAVED_AS[what]) === null;
export const markHeard = (what: Once) => localStorage.setItem(SAVED_AS[what], "yes");
