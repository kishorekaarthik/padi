import { useEffect, useRef, useState } from "react";
import { chooseWords, getMeaning, getPhotoGuide, limitKind, problemKind, readPhoto, type ChosenWord, type LimitKind, type PhotoGuide, type Sign } from "./api";
import { CameraStep } from "./CameraStep";
import { AboutButton } from "./About";
import { AskAkka } from "./AskAkka";
import { Conductor, type Pose } from "./Conductor";
import { isFirstTime, markHeard, sayAgain } from "./firstTime";
import { AgainIcon, CameraIcon, NoIcon, NoInternetIcon, NoPhotoIcon, PictureIcon, SpeakerIcon, StepsMark, TickIcon, WaitIcon } from "./icons";
import { Lesson } from "./Lesson";
import "./lesson.css";
import "./learner.css";
import { around, cutOut, shrinkPhoto } from "./photo";
import { LimitNote } from "./LimitNote";
import { PhotoPreview } from "./PhotoPreview";
import { BoardInViewfinder, Scene } from "./scenery";
import { loadSampleSign, type SampleSign } from "./sampleSign";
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
export function Learner() {
  const recorder = useWordRecorder();
  const [stage, setStage] = useState<Stage>("start");
  const [guide, setGuide] = useState<PhotoGuide | null>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [closeUp, setCloseUp] = useState<Blob | null>(null); // only the sign, cut out of the photo
  const [sign, setSign] = useState<Sign | null>(null);
  const [saying, setSaying] = useState<Speech | null>(null);
  const [trouble, setTrouble] = useState<"camera" | "offline" | null>(null); // shown as a picture
  const [limit, setLimit] = useState<LimitKind | null>(null); // the Sarvam credits for now are used up
  const [lesson, setLesson] = useState<SignLesson | null>(null);
  const [sample, setSample] = useState<SampleSign | null>(null); // the drawn sign, once it is ready
  const [usingSample, setUsingSample] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false); // someone is reading about Padi in English
  const guideComing = useRef<Promise<PhotoGuide> | null>(null);
  const words = useRef<ChosenWord[]>([]);
  const coming = useRef<Promise<SignLesson> | null>(null);
  const meaning = useRef<Promise<Speech[]> | null>(null); // what the sign means, if they ask
  const visit = useRef(0); // goes up when the learner moves on, so older work stops

  /** Padi's lines for these screens. They are asked for once, or again if that failed. */
  function getGuide(): Promise<PhotoGuide> {
    guideComing.current ??= getPhotoGuide().then(
      (lines) => {
        setGuide(lines);
        return lines;
      },
      (error) => {
        guideComing.current = null;
        throw error;
      },
    );
    return guideComing.current;
  }

  async function loadGuide() {
    const lines = await getGuide();
    await prepareSounds(Object.values(lines).flat(), () => undefined);
    return lines;
  }

  useEffect(() => {
    loadGuide().catch(() => undefined); // tried again at the first tap
    loadSampleSign().then(setSample, () => undefined); // without it, the button is not shown
    return () => {
      visit.current += 1;
      hush();
    };
  }, []);

  const waiting = ["start", "camera", "looking", "retry", "offer", "after"].includes(stage) && !lesson && !aboutOpen;
  let reminder = guide?.take_photo ?? NOTHING;
  if (stage === "offer" && guide) reminder = guide.offer;
  if (stage === "looking" && guide) reminder = guide.looking; // a slow answer from Document AI
  if (stage === "retry" && guide) reminder = trouble === "offline" ? guide.offline : guide.other;
  if (limit && guide) reminder = guide[LIMIT_LINE[limit]];
  useReminder(waiting, saying === null, reminder, setSaying);
  useScreenOn(stage, saying);

  /** Returns false if it was cut off or could not be played. */
  const speak = (speeches: Speech[]) => say(speeches, setSaying).catch(() => false);

  /** Says one of her own lines. On a slow start it waits for them, instead of staying silent. */
  async function speakLine(name: keyof PhotoGuide): Promise<boolean> {
    const mine = visit.current;
    const lines = await getGuide().catch(() => null);
    return lines !== null && visit.current === mine && speak(lines[name]);
  }

  /** Stops whatever Padi was doing. Returns a check for whether this is still the latest step. */
  function moveOn(next: Stage): () => boolean {
    hush();
    setSaying(null);
    setTrouble(null);
    setLimit(null);
    setStage(next);
    const mine = ++visit.current;
    return () => visit.current === mine;
  }

  /** Padi says kindly that it is enough for now. The camera button stays, for later. */
  function rest(kind: LimitKind) {
    forget();
    moveOn("start");
    setLimit(kind);
    void speakLine(LIMIT_LINE[kind]);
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

  function openAbout(open: boolean) {
    if (open) {
      hush();
      setSaying(null);
    }
    setAboutOpen(open);
  }

  function cameraFailed() {
    moveOn("start");
    setTrouble("camera");
    void speakLine("other");
  }

  /** For visitors without a Tamil sign. After this, it goes the same way as a photo. */
  async function trySample(ready: SampleSign) {
    const current = moveOn("looking");
    forget();
    setUsingSample(true);
    setPhoto(ready.picture);
    if (isFirstTime("aiVoice") && (await speakLine("ai_voice"))) markHeard("aiVoice");
    if (current()) await readIt(ready.picture, ready);
  }

  /** Our sample sign is already known, so nothing is sent to be read or checked. */
  async function readIt(taken: Blob, known?: SampleSign) {
    const current = moveOn("looking");
    setPhoto(taken);
    const looking = speakLine("looking");
    let found: Sign;
    try {
      found = known?.sign ?? (await readPhoto(taken));
    } catch (error) {
      await looking;
      if (!current()) return;
      const stopped = limitKind(error);
      if (stopped) return rest(stopped);
      const kind = problemKind(error);
      if (kind === "badPhoto") return askForAnother();
      hush(); // she may be repeating "please wait"
      setTrouble(kind === "offline" ? "offline" : null);
      setStage("retry");
      return void speakLine(kind === "offline" ? "offline" : "other");
    }
    if (!current()) return;
    if (found.lines.length === 0 && !found.danger) {
      await looking;
      return current() ? askForAnother() : undefined;
    }

    // The words are checked and the lesson is loaded while Padi reads the sign aloud.
    // A danger sign is not for practising, so it gets no lesson.
    let chosen = Promise.resolve(known?.chosen ?? []);
    if (!known && !found.danger) chosen = chooseWords(found.words).catch(() => []);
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
    if (found.lines.length > 0) await speakLine("sign_says");
    // Each line starts as soon as its own sound is here, so a slow connection matters less.
    // If a limit stops one, the rest are still tried: a danger warning needs no credits.
    let stopped: LimitKind | null = null;
    for (const line of found.say) {
      const missing = await prepareSounds([line], () => undefined).then(() => null, limitKind);
      if (!current()) return;
      stopped ??= missing;
      if (!missing) await speak([line]);
    }
    if (!current()) return;
    if (stopped && !found.danger) return rest(stopped);
    const enough = (await chosen).length >= FEWEST_WORDS;
    if (!current()) return;
    setStage(enough ? "offer" : "after");
    setLimit(stopped);
    if (found.danger) return; // the warning is the last thing they should hear
    if (found.can_explain && sayAgain("askMeaning", TIMES_TO_EXPLAIN_BUTTON)) await speakLine("ask_meaning");
    if (!current()) return; // they have already tapped something
    void speakLine(enough ? "offer" : "no_lesson");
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
    void speakLine("no_words");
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
      const stopped = limitKind(error);
      if (stopped) return rest(stopped);
      const offline = problemKind(error) === "offline";
      setTrouble(offline ? "offline" : null);
      setStage("offer");
      void speakLine(offline ? "offline" : "other");
    }
  }

  function no() {
    moveOn("after");
    void speakLine("no_lesson"); // the reminder then says how to take another photo
  }

  /** Lets go of the photo and everything made from it. */
  function forget() {
    dropPictures(lesson);
    coming.current?.then(dropPictures, () => undefined);
    coming.current = null;
    meaning.current = null;
    words.current = [];
    setLesson(null);
    setUsingSample(false);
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
        pictures={lesson.pictures}
        also={lesson.also}
        lastWords={guide?.goodbye_buttons}
        showTips={usingSample}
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
        {stage === "start" && <AboutButton onOpen={openAbout} />}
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
        {limit && <LimitNote kind={limit} />}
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
            <button className={limit ? "main-button" : "main-button pulse"} aria-label="Take a photo" onClick={() => void openCamera()}><CameraIcon /></button>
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
        {stage === "start" && sample && !limit && (
          <button className="try-sample" lang="en" onClick={() => void trySample(sample)}>
            <PhotoPreview photo={sample.picture} />
            Try a sample sign
          </button>
        )}
      </div>
    </main>
  );
}

const NOTHING: Speech[] = [];
const LIMIT_LINE = { limitToday: "limit_today", limitHour: "limit_hour" } as const;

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
