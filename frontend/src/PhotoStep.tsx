import { useEffect, useState } from "react";
import type { ProblemKind } from "./api";
import { CameraStep } from "./CameraStep";
import { Conductor } from "./Conductor";
import { CameraIcon, NoPhotoIcon, PictureIcon, WaitIcon } from "./icons";
import { useText } from "./language";
import { shrinkPhoto } from "./photo";

type Props = {
  reading: boolean;
  /** What went wrong, in words. */
  problem: string | null;
  /** The small photo waiting to be read, if there is one. */
  photo: Blob | null;
  onPhoto: (photo: Blob | null) => void;
  onProblem: (kind: ProblemKind | null) => void;
  onRead: () => void;
};

/** The warning, then a photo from the camera or from the phone, then a look at it. */
export function PhotoStep({ reading, problem, photo, onPhoto, onProblem, onRead }: Props) {
  const text = useText();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [shrinking, setShrinking] = useState(false);

  function openCamera() {
    onProblem(null);
    onPhoto(null);
    setCameraOpen(true);
  }

  function cameraProblem(kind: ProblemKind) {
    setCameraOpen(false);
    onProblem(kind);
  }

  async function choose(file: File) {
    onProblem(null);
    onPhoto(null);
    setShrinking(true);
    try {
      onPhoto(await shrinkPhoto(file));
    } catch {
      onProblem("badPhoto");
    } finally {
      setShrinking(false);
    }
  }

  if (cameraOpen) {
    return (
      <CameraStep
        onPhoto={(taken) => {
          setCameraOpen(false);
          onPhoto(taken);
        }}
        onProblem={cameraProblem}
        onBack={() => setCameraOpen(false)}
      />
    );
  }
  if (reading || shrinking) {
    return (
      <section className="waiting" role="status">
        <Conductor pose="speaking" />
        <WaitIcon />
        {reading && <p>{text.reading}</p>}
      </section>
    );
  }

  const gallery = (
    <label className="big-button quiet">
      <PictureIcon />
      {text.choose}
      <input
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // so the same photo can be chosen again
          if (file) void choose(file);
        }}
      />
    </label>
  );

  if (photo) {
    return (
      <>
        <h1>{text.checkTitle}</h1>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <PhotoPreview photo={photo} />
        <footer>
          <button className="big-button" onClick={onRead}>{text.usePhoto}</button>
          <button className="big-button quiet" onClick={openCamera}>
            <CameraIcon />
            {text.retake}
          </button>
          {gallery}
        </footer>
      </>
    );
  }

  return (
    <>
      <div className="title-with-guide">
        <h1>{text.photoTitle}</h1>
        <Conductor pose="speaking" />
      </div>
      {/* A problem takes the hint's place, so the buttons never cover it. */}
      {problem ? <p className="problem" role="alert">{problem}</p> : <p>{text.photoHint}</p>}
      <section className="warning">
        <h2>
          <NoPhotoIcon />
          {text.warningTitle}
        </h2>
        <ul>
          {text.warnings.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <footer>
        <button className="big-button" onClick={openCamera}>
          <CameraIcon />
          {text.take}
        </button>
        {gallery}
      </footer>
    </>
  );
}

/** Shows the small photo, and lets go of it when this screen closes. */
function PhotoPreview({ photo }: { photo: Blob }) {
  const [address, setAddress] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(photo);
    setAddress(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return address ? <img className="photo-preview" src={address} alt="" /> : null;
}
