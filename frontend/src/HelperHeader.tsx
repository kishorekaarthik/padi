import { ENGLISH } from "./helperText";
import { StepsMark } from "./icons";
import { switchLanguage, useText } from "./language";

/** Padi's name, the way back to a new photo, and the language switch. */
export function HelperHeader({ onOtherPhoto }: { onOtherPhoto?: () => void }) {
  const text = useText();
  return (
    <header>
      {/* Back to the learner's own start screen */}
      <button className="logo" lang="ta" onClick={() => window.location.reload()}>
        <StepsMark />
        படி
      </button>
      <span className="header-buttons">
        {onOtherPhoto && <button className="link" onClick={onOtherPhoto}>{text.otherPhoto}</button>}
        {/* Written in the other language, for the person who needs it */}
        <button className="language" lang={text === ENGLISH ? "ta" : "en"} onClick={switchLanguage}>
          {text === ENGLISH ? "தமிழ்" : "English"}
        </button>
      </span>
    </header>
  );
}
