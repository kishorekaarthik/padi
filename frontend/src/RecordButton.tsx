import type { ReactNode } from "react";

type Props = {
  status: string;
  disabled?: boolean;
  onPress: () => void;
  onRelease: () => void;
  children: ReactNode;
};

/** A button to hold while speaking. */
export function RecordButton({ status, disabled, onPress, onRelease, children }: Props) {
  return (
    <button
      className={`main-button ${status}`}
      disabled={disabled ?? status === "checking"}
      onPointerDown={(event) => {
        // Keep getting events even if the finger slides off the button.
        event.currentTarget.setPointerCapture(event.pointerId);
        onPress();
      }}
      onPointerUp={onRelease}
      onPointerCancel={onRelease}
      onContextMenu={(event) => event.preventDefault()}
    >
      {children}
    </button>
  );
}
