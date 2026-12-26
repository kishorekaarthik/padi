import { useEffect, useRef, useState } from "react";
import { problemKind, type ProblemKind } from "./api";
import { closeCamera, openCamera, takePicture } from "./camera";
import { BackIcon, WaitIcon } from "./icons";
import { FrameOverlay } from "./FrameOverlay";

type Props = {
  onPhoto: (photo: Blob) => void;
  onProblem: (kind: ProblemKind) => void;
  onBack: () => void;
};

/** A live view from the back camera, with a frame for the sign and one large button. */
export function CameraStep({ onPhoto, onProblem, onBack }: Props) {
  const preview = useRef<HTMLVideoElement>(null);
  const camera = useRef<MediaStream | null>(null);
  const [live, setLive] = useState(false);
  const [size, setSize] = useState<[number, number] | null>(null); // changes if the phone is turned

  useEffect(() => {
    let left = false; // the learner went back before the camera opened
    openCamera().then(
      (stream) => {
        if (left) return closeCamera(stream);
        camera.current = stream;
        // Another app can take the camera away. The picture would then freeze.
        stream.getVideoTracks()[0].onended = () => onProblem("camera");
        if (preview.current) preview.current.srcObject = stream;
      },
      (error) => {
        if (!left) onProblem(problemKind(error));
      },
    );
    return () => {
      left = true;
      closeCamera(camera.current);
      camera.current = null;
    };
  }, []);

  async function capture() {
    if (!preview.current) return;
    setLive(false); // one tap, one photo
    try {
      const photo = takePicture(preview.current);
      closeCamera(camera.current); // the picture is already copied, so free the camera first
      onPhoto(await photo);
    } catch (error) {
      onProblem(problemKind(error));
    }
  }

  return (
    <section className="camera">
      <video
        ref={preview}
        autoPlay
        muted
        playsInline
        onPlaying={() => setLive(true)}
        onResize={({ currentTarget: video }) => setSize([video.videoWidth, video.videoHeight])}
      />
      {live && size && <FrameOverlay width={size[0]} height={size[1]} />}
      {!live && <WaitIcon />}
      <button className="camera-back" aria-label="பின்னாடி" onClick={onBack}><BackIcon /></button>
      <button
        className="shutter"
        aria-label="படம் எடுங்க"
        disabled={!live}
        onClick={() => void capture()}
      />
    </section>
  );
}
