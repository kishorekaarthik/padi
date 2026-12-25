import { CameraIcon, NoPhotoIcon, PictureIcon, WaitIcon } from "./icons";
import { TEXT } from "./helperText";

type Props = { reading: boolean; problem: string; onPhoto: (file: File) => void };

/** The warning, then a photo from the camera or from the phone. */
export function PhotoStep({ reading, problem, onPhoto }: Props) {
  if (reading) {
    return (
      <section className="waiting" role="status">
        <WaitIcon />
        <p>{TEXT.reading}</p>
      </section>
    );
  }
  const input = (fromCamera: boolean) => (
    <input
      type="file"
      accept="image/*"
      capture={fromCamera ? "environment" : undefined}
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = ""; // so the same photo can be chosen again
        if (file) onPhoto(file);
      }}
    />
  );
  return (
    <>
      <h1>{TEXT.photoTitle}</h1>
      {/* A problem takes the hint's place, so the buttons never cover it. */}
      {problem ? <p className="problem" role="alert">{problem}</p> : <p>{TEXT.photoHint}</p>}
      <section className="warning">
        <h2>
          <NoPhotoIcon />
          {TEXT.warningTitle}
        </h2>
        <ul>
          {TEXT.warnings.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <footer>
        <label className="big-button">
          <CameraIcon />
          {TEXT.take}
          {input(true)}
        </label>
        <label className="big-button quiet">
          <PictureIcon />
          {TEXT.choose}
          {input(false)}
        </label>
      </footer>
    </>
  );
}
