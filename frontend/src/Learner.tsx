import { useEffect, useRef, useState } from "react";
import { chooseWords, getMeaning, getPhotoGuide, problemKind, readPhoto, type ChosenWord, type PhotoGuide, type Sign } from "./api";
import { CameraStep } from "./CameraStep";
import { AskAkka } from "./AskAkka";
import { Conductor, type Pose } from "./Conductor";
import { isFirstTime, markHeard, sayAgain } from "./firstTime";
import { AgainIcon, CameraIcon, GearIcon, NoIcon, NoInternetIcon, NoPhotoIcon, PictureIcon, SpeakerIcon, StepsMark, TickIcon, WaitIcon } from "./icons";
import { Lesson } from "./Lesson";
import "./lesson.css";
import "./learner.css";
import { around, cutOut, shrinkPhoto } from "./photo";
import { PhotoPreview } from "./PhotoPreview";
import { BoardInViewfinder, Scene } from "./scenery";
import { dropPictures, prepareSignLesson, type SignLesson } from "./signLesson";
import { hush, prepareSounds, say, type Speech } from "./speech";
import { useReminder } from "./useReminder";
import { useScreenOn } from "./screenOn";
import { useWordRecorder } from "./useWordRecorder";

const TIMES_TO_EXPLAIN_BUTTON = 2; // more would be annoying
const FEWEST_WORDS = 2; // with fewer, Padi only reads the sign aloud

type Stage =
  | "start" // the big camera button
  | "camera"
  | "looking" // Document AI is reading the photo
  | "retry" // no answer, so the same photo can be sent again
  | "reading" // Padi reads the sign aloud
  | "explaining" // they asked what the sign means
  | "offer" // would you like to try?
  | "getting ready" // yes, but the sounds are still loading
  | "after"; // no lesson: hear the sign again, or take another photo

/**
 * The whole visit for someone on their own: photo, hearing the sign, then a lesson.
 * No writing is needed to use it. The only words on screen are the ones on the sign.
 */
export function Learner({ onHelper }: { onHelper: () => void }) {
  const recorder = useWordRecorder();
  const [stage, setStage] = useState<Stage>("start");
  const [guide, setGuide] = useState<PhotoGuide | null>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [closeUp, setCloseUp] = useState<Blob | null>(null); // only the sign, cut out of the photo
  const [sign, setSign] = useState<Sign | null>(null);
  const [saying, setSaying] = useState<Speech | null>(null);
  const [trouble, setTrouble] = useState<"camera" | "offline" | null>(null); // shown as a picture
  const [lesson, setLesson] = useState<SignLesson | null>(null);
  const words = useRef<ChosenWord[]>([]);
  const coming = useRef<Promise<SignLesson> | null>(null);
  const meaning = useRef<Promise<Speech[]> | null>(null); // what the sign means, if they ask
  const visit = useRef(0); // goes up when the learner moves on, so older work stops

  async function loadGuide() {
    const lines = await getPhotoGuide();
    setGuide(lines);
    await prepareSounds(Object.values(lines).flat(), () => undefined);
    return lines;
  }

  useEffect(() => {
    loadGuide().catch(() => undefined); // tried again at the first tap
    return () => {
      visit.current += 1;
      hush();
    };
  }, []);

  const waiting = ["start", "camera", "looking", "retry", "offer", "after"].includes(stage) && !lesson;
  let reminder = guide?.take_photo ?? NOTHING;
  if (stage === "offer" && guide) reminder = guide.offer;
  if (stage === "looking" && guide) reminder = guide.looking; // a slow answer from Document AI
  if (stage === "retry" && guide) reminder = trouble === "offline" ? guide.offline : guide.other;
  useReminder(waiting, saying === null, reminder, setSaying);
  useScreenOn(stage, saying);

  /** Returns false if it was cut off or could not be played. */
  const speak = (speeches: Speech[] | undefined) => say(speeches ?? [], setSaying).catch(() => false);

  /** Stops whatever Padi was doing. Returns a check for whether this is still the latest step. */
  function moveOn(next: Stage): () => boolean {
    hush();
    setSaying(null);
    setTrouble(null);
    setStage(next);
    const mine = ++visit.current;
    return () => visit.current === mine;
  }

  async function openCamera() {
    const current = moveOn("camera");
    forget();
    const lines = guide ?? (await loadGuide().catch(() => null));
    if (!lines) return;
    if (!current()) return;
    // Each of these is said once. If it was cut off, it is said again next time.
    if (isFirstTime("aiVoice")) {
      if (!(await speak(lines.ai_voice))) return;
      markHeard("aiVoice");
    }
    if (isFirstTime("noCards")) {
      if (!(await speak(lines.no_cards))) return;
      markHeard("noCards");
    }
    await speak(lines.take_photo);
  }

  function cameraFailed() {
    moveOn("start");
    setTrouble("camera");
    void speak(guide?.other);
  }

  async function readIt(taken: Blob) {
    const current = moveOn("looking");
    setPhoto(taken);
    const looking = speak(guide?.looking);
    let found: Sign;
    try {
      found = await readPhoto(taken);
    } catch (error) {
      await looking;
      if (!current()) return;
      const kind = problemKind(error);
      if (kind === "badPhoto") return askForAnother();
      hush(); // she may be repeating "please wait"
      setTrouble(kind === "offline" ? "offline" : null);
      setStage("retry");
      return void speak(kind === "offline" ? guide?.offline : guide?.other);
    }
    if (!current()) return;
    if (found.lines.length === 0 && !found.danger) {
      await looking;
      return current() ? askForAnother() : undefined;
    }

    // The words are checked and the lesson is loaded while Padi reads the sign aloud.
    // A danger sign is not for practising, so it gets no lesson.
    const chosen = found.danger ? Promise.resolve([]) : chooseWords(found.words).catch(() => []);
    void chosen.then((good) => {
      if (!current() || good.length < FEWEST_WORDS) return;
      words.current = good;
      coming.current = prepareSignLesson(good, found, taken);
      coming.current.catch(() => (coming.current = null)); // tried again if they say yes
    });
    void prepareSounds(found.say, () => undefined).catch(() => undefined);
    // For a danger sign, she only reads it and warns again. No model is asked.
    if (found.can_explain) meaning.current = found.danger ? Promise.resolve(found.say) : prepareMeaning(found);
    const cut = await cutOut(taken, around(found.lines.map((line) => line.box))).catch(() => taken);
    await looking;
    if (!current()) return;
    hush();
    setCloseUp(cut);
    setSign(found);
    setStage("reading");
    if (found.lines.length > 0) await speak(guide?.sign_says);
    // Each line starts as soon as its own sound is here, so a slow connection matters less.
    for (const line of found.say) {
      await prepareSounds([line], () => undefined).catch(() => undefined);
      if (!current()) return;
      await speak([line]);
    }
    const enough = (await chosen).length >= FEWEST_WORDS;
    if (!current()) return;
    setStage(enough ? "offer" : "after");
    if (found.danger) return; // the warning is the last thing they should hear
    if (found.can_explain && sayAgain("askMeaning", TIMES_TO_EXPLAIN_BUTTON)) await speak(guide?.ask_meaning);
    if (!current()) return; // they have already tapped something
    void speak(enough ? guide?.offer : guide?.no_lesson);
  }

  /** Never fails: without an answer, Padi reads the sign again, and the next tap tries again. */
  function prepareMeaning(found: Sign): Promise<Speech[]> {
    const work: Promise<Speech[]> = getMeaning(found)
      .then(async (speeches) => {
        await prepareSounds(speeches, () => undefined);
        return speeches;
      })
      .catch(() => {
        if (meaning.current === work) meaning.current = null; // not if there is a new photo by now
        return found.say;
      });
    return work;
  }

  async function explain() {
    if (!sign) return;
    const back = stage;
    const current = moveOn("explaining");
    meaning.current ??= prepareMeaning(sign);
    const speeches = await meaning.current;
    if (!current()) return;
    await speak(speeches);
    if (current()) setStage(back);
  }

  function askForAnother() {
    forget();
    moveOn("start");
    void speak(guide?.no_words);
  }

  async function hearAgain() {
    if (!sign) return;
    const back = stage;
    const current = moveOn("reading");
    await speak(sign.say);
    if (current()) setStage(back);
  }

  async function yes() {
    if (!sign || !photo) return;
    const current = moveOn("getting ready");
    try {
      coming.current ??= prepareSignLesson(words.current, sign, photo);
      const ready = await coming.current;
      if (!current()) return;
      setLesson(ready);
      setCloseUp(null);
      setPhoto(null); // the lesson has its own small pictures, so free the memory
    } catch (error) {
      coming.current = null;
      if (!current()) return;
      const offline = problemKind(error) === "offline";
      setTrouble(offline ? "offline" : null);
      setStage("offer");
      void speak(offline ? guide?.offline : guide?.other);
    }
  }

  function no() {
    moveOn("after");
    void speak(guide?.no_lesson); // the reminder then says how to take another photo
  }

  /** Lets go of the photo and everything made from it. */
  function forget() {
    dropPictures(lesson);
    coming.current?.then(dropPictures, () => undefined);
    coming.current = null;
    meaning.current = null;
    words.current = [];
    setLesson(null);
    setPhoto(null);
    setCloseUp(null);
    setSign(null);
  }

  async function choose(file: File) {
    const current = moveOn("looking");
    const small = await shrinkPhoto(file).catch(() => null);
    if (!current()) return;
    if (small) await readIt(small);
    else askForAnother();
  }

  if (lesson) {
    return (
      <Lesson
        plan={lesson.plan}
        // Nobody read these words aloud first, so Padi is gentle with all of them.
        unchecked={lesson.plan.words.map((word) => word.text)}
        pictures={lesson.pictures}
        also={lesson.also}
        lastWords={guide?.goodbye_buttons}
        recorder={recorder}
        onExit={() => {
          forget();
          moveOn("start");
        }}
      />
    );
  }
  if (stage === "camera") {
    return (
      <main className="lesson">
        <CameraStep onPhoto={(taken) => void readIt(taken)} onProblem={cameraFailed} onBack={() => moveOn("start")} />
      </main>
    );
  }

  const busy = ["looking", "reading", "explaining", "getting ready"].includes(stage);
  let pose: Pose = busy ? "speaking" : "button";
  if (saying && saying.part !== null) pose = "tapping";
  if (stage === "looking") pose = "listening";
  const showingAsk = saying !== null && saying.text === guide?.ask_meaning[0]?.text;

  return (
    <main className="lesson">
      <header className="top-bar">
        <span className="logo">
          <StepsMark />
        </span>
        {!busy && (
          <button className="helper-tools" onClick={onHelper}>
            <GearIcon />
          </button>
        )}
      </header>
      <div className="scene">
        <Scene />
        {!photo && <BoardInViewfinder />}
        {photo && (
          <div className="sign-view">
            <PhotoPreview photo={closeUp ?? photo} />
            {sign && <SignLines lines={sign.lines.map((line) => line.text)} lit={saying?.part ?? null} />}
          </div>
        )}
        <Conductor pose={pose} speaking={saying !== null} litPart={saying?.part} button={showingAsk ? ".ask-akka" : undefined} />
      </div>
      <div className="panel">
        <div className="choices">
          {["offer", "after", "reading", "explaining"].includes(stage) && sign && (
            <div className="about-sign">
              <button className={stage === "reading" ? "hear-again on" : "hear-again"} disabled={busy} onClick={() => void hearAgain()}>
                <SpeakerIcon />
              </button>
              {sign.can_explain && stage !== "reading" && (
                <button className={`hear-again${stage === "explaining" ? " on" : ""}${showingAsk ? " here" : ""}`} disabled={busy} onClick={() => void explain()}>
                  <AskAkka />
                </button>
              )}
            </div>
          )}
          {stage === "offer" && (
            <>
              <button className="main-button pulse" aria-label="Yes" onClick={() => void yes()}><TickIcon /></button>
              <button className="main-button plain" aria-label="No" onClick={no}><NoIcon /></button>
            </>
          )}
          {(stage === "start" || stage === "after") && (
            <button className="main-button pulse" aria-label="Take a photo" onClick={() => void openCamera()}><CameraIcon /></button>
          )}
          {stage === "retry" && photo && (
            <button className="main-button pulse" onClick={() => void readIt(photo)}><AgainIcon /></button>
          )}
          {(stage === "looking" || stage === "getting ready" || (stage === "explaining" && !saying)) && <span className="main-button checking"><WaitIcon /></span>}
          {trouble && <span className="trouble">{trouble === "camera" ? <NoPhotoIcon /> : <NoInternetIcon />}</span>}
          {trouble === "camera" && (
            <label className="hear-again" aria-label="Choose a photo from the phone">
              <PictureIcon />
              <input
                type="file"
                accept="image/*"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) void choose(file);
                }}
              />
            </label>
          )}
        </div>
      </div>
    </main>
  );
}

const NOTHING: Speech[] = [];

/** The Tamil on the sign, line by line. The line Padi is reading is lit. */
function SignLines({ lines, lit }: { lines: string[]; lit: number | null }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (lit !== null) list.current?.children[lit]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [lit]);
  return (
    <ol className="sign-lines" lang="ta" ref={list}>
      {lines.map((line, number) => (
        <li key={number} className={lit === number ? "lit" : ""}>{line}</li>
      ))}
    </ol>
  );
}
