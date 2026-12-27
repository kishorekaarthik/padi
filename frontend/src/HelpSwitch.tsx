import type { HelpLanguage } from "./helpLanguage";

/** Tamil or English help. One letter each, so nobody has to read a word to use it. */
export function HelpSwitch({ language, onChange }: { language: HelpLanguage; onChange: (next: HelpLanguage) => void }) {
  const english = language === "en";
  return (
    <button
      className="help-switch"
      role="switch"
      aria-checked={english}
      aria-label="Help in English"
      onClick={() => onChange(english ? "ta" : "en")}
    >
      <span className={english ? "" : "on"} lang="ta">அ</span>
      <span className={english ? "on" : ""} lang="en">A</span>
    </button>
  );
}
