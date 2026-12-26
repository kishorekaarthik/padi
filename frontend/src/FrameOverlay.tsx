import { signFrame } from "./signFrame";

/**
 * A frame in the shape of a sign, over the camera picture. It is drawn in the camera's own
 * size and scaled the same way as the video, so it shows exactly what will be sent.
 */
export function FrameOverlay({ width, height }: { width: number; height: number }) {
  const [left, top, right, bottom] = signFrame(width, height);
  const [x, y, across, tall] = [left * width, top * height, (right - left) * width, (bottom - top) * height];
  const corner = across * 0.12;
  const line = across * 0.018;
  return (
    <svg className="sign-frame" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path className="outside" fillRule="evenodd" d={`M0 0H${width}V${height}H0ZM${x} ${y}v${tall}h${across}v${-tall}Z`} />
      <path
        className="corners"
        strokeWidth={line}
        d={`M${x} ${y + corner}v${-corner}h${corner}M${x + across - corner} ${y}h${corner}v${corner}M${x + across} ${y + tall - corner}v${corner}h${-corner}M${x + corner} ${y + tall}h${-corner}v${-corner}`}
      />
    </svg>
  );
}
