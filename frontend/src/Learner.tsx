import { useEffect, useMemo, useRef, useState } from "react";
import { getMeaning, getPhotoGuide, limitKind, problemKind, readPhoto, type Attempt, type ChosenWord, type LessonWord, type LimitKind, type PhotoGuide, type Sign } from "./api";
import { CameraStep } from "./CameraStep";
import { AboutLink } from "./About";
import { AskAkka } from "./AskAkka";
import { Conductor, type Pose } from "./Conductor";
import { cameraPulses, warningsIn } from "./danger";
import { today } from "./day";
import { DemoButton, DemoNote } from "./Demo";
import { isFirstTime, markHeard, sayAgain } from "./firstTime";
import { AgainIcon, CameraIcon, MicIcon, NoIcon, NoInternetIcon, NoPhotoIcon, PictureIcon, SpeakerIcon, StepsMark, TickIcon, WaitIcon, WarningPicture } from "./icons";
import { chooseHelp, helpLanguage, type HelpLanguage } from "./helpLanguage";
import { HelpSwitch } from "./HelpSwitch";
import { Lesson } from "./Lesson";
import "./lesson.css";
import "./learner.css";
import { around, cutOut, enlarge, shrinkPhoto } from "./photo";
import { LimitNote } from "./LimitNote";
import { Marigolds } from "./Marigolds";
import { PhotoPreview } from "./PhotoPreview";
import {
  findSign, keepForLater, learnedWords, NOTHING_YET, readRight, readWrong, rememberSign, turnsOnSign, wordsToOffer,
  type Progress, type Turn,
} from "./progress";
import { beforeTheLines, readingSteps } from "./reading";
import { RecordButton } from "./RecordButton";
import { changeProgress, loadProgress } from "./saved";
import { BoardInViewfinder, Scene } from "./scenery";
import { loadLaterSign, loadSampleSign, type SampleSign } from "./sampleSign";
import { chooseForLesson, dropPictures, FEWEST_WORDS, practiceWords, prepareSignLesson, type SignLesson } from "./signLesson";
import { readTwice, withCare, withDoubt } from "./signFrame";
import { markTried } from "./sound";
import { SignLines } from "./SignLines";
import { SoundWave } from "./SoundWave";
import { hush, prepareSounds, say, type Speech } from "./speech";
import { mayPress, micLook } from "./theirTurn";
import { useReminder } from "./useReminder";
import { useScreenOn } from "./screenOn";
import { useSignTurn } from "./useSignTurn";
import { useWordRecorder } from "./useWordRecorder";
import { pointAt } from "./wayOut";

const TIMES_TO_EXPLAIN_BUTTON = 2; // more would be annoying
const MIC_WAIT_MS = 6000; // if the phone asks about the mic and nobody answers, Padi reads on

/** Our own drawn signs are for visitors. Nothing from them is saved as real progress. */
type Source = "photo" | "sample" | "demo";

type Stage =
  | "welcome" // words from last time: would you like to try them now?
  | "start" // the big camera button
  | "camera"
  | "looking" // Document AI is reading the photo
  | "retry" // no answer, so the same photo can be sent again
  | "reading" // Padi reads the sign aloud
  | "explaining" // they asked what the sign means
  | "offer" // would you like to try?
  | "getting ready" // yes, but the sounds are still loading
  | "after"; // no lesson: hear the sign again, or take another photo

/** Both are for the English panel on wide screens: its demo button, and when that can't be used. */
type Props = { demoAsked: number; onLesson: (open: boolean) => void };

/**
 * The whole visit for someone on their own: photo, hearing the sign, then a lesson.
 * No writing is needed to use it. The only words on screen are the ones on the sign.
 */
export function Learner({ demoAsked, onLesson }: Props) {
  const recorder = useWordRecorder();
  const signTurn = useSignTurn(recorder);
  const [progress, setProgress] = useState(loadProgress);
  const [offered, setOffered] = useState<ChosenWord[]>(() => wordsToOffer(progress)); // from last time
  const [stage, setStage] = useState<Stage>(offered.length > 0 ? "welcome" : "start");
  const [guide, setGuide] = useState<PhotoGuide | null>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [closeUp, setCloseUp] = useState<Blob | null>(null); // only the sign, cut out of the photo
  const [sign, setSign] = useState<Sign | null>(null);
  const [saying, setSaying] = useState<Speech | null>(null);
  const [trouble, setTrouble] = useState<"camera" | "offline" | "unread" | "unread bus" | null>(null); // the first two are shown as pictures
  const [limit, setLimit] = useState<LimitKind | null>(null); // the Sarvam credits for now are used up
  const [lesson, setLesson] = useState<SignLesson | null>(null);
  const [sample, setSample] = useState<SampleSign | null>(null); // the drawn sign, once it is ready
  const [later, setLater] = useState<SampleSign | null>(null); // the drawn sign for the demo
  const [source, setSource] = useState<Source>("photo");
  const [help, setHelp] = useState(helpLanguage);
  const guideComing = useRef<Promise<PhotoGuide> | null>(null);
  const words = useRef<ChosenWord[]>([]);
  const coming = useRef<Promise<SignLesson> | null>(null);
  const meaning = useRef<Promise<Speech[]> | null>(null); // what the sign means, if they ask
  const greeted = useRef(false);
  const demoOpened = useRef(0); // the last press of the panel's demo button that was answered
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
    const opened = visit.current;
    loadGuide().then(() => (visit.current === opened ? greet() : undefined), () => undefined); // tried again at the first tap
    loadSampleSign().then(setSample, () => undefined); // without it, the button is not shown
    return () => {
      visit.current += 1;
      hush();
    };
  }, []);

  useEffect(() => onLesson(lesson !== null), [lesson]);

  // The drawn signs may still be loading, so the demo opens once both are here.
  useEffect(() => {
    if (demoAsked === demoOpened.current) return;
    if (!sample) loadSampleSign().then(setSample, () => undefined);
    if (!later) loadLaterSign().then(setLater, () => undefined);
    if (!sample || !later) return;
    demoOpened.current = demoAsked;
    void openDemo(later);
  }, [demoAsked, sample !== null, later !== null]);

  const waiting = ["start", "camera", "looking", "retry", "welcome", "offer", "after"].includes(stage) && !lesson;
  const warnings = useMemo(() => (sign?.danger ? warningsIn(sign.say) : NOTHING), [sign]);
  let reminder = guide?.take_photo ?? NOTHING;
  if ((stage === "offer" || stage === "welcome") && guide) reminder = guide.offer;
  if (stage === "camera" && guide) reminder = guide.in_the_frame;
  if (trouble === "camera" && guide) reminder = guide.camera_blocked;
  if (trouble === "unread" && guide) reminder = guide.no_words;
  if (trouble === "unread bus" && guide) reminder = guide.unread_bus;
  if (stage === "looking" && guide) reminder = guide.looking; // a slow answer from Document AI
  if (stage === "retry" && guide) reminder = trouble === "offline" ? guide.offline : guide.other;
  if (limit && guide) reminder = guide[LIMIT_LINE[limit]];
  if (warnings.length > 0) reminder = warnings; // never "take a photo", beside a danger
  useReminder(waiting, saying === null, reminder, setSaying);
  useScreenOn(stage, saying, signTurn.turn);

  /** Returns false if it was cut off or could not be played. */
  const speak = (speeches: Speech[]) => say(speeches, setSaying).catch(() => false);

  /** Says one of her own lines. On a slow start it waits for them, instead of staying silent. */
  async function speakLine(name: keyof PhotoGuide): Promise<boolean> {
    const mine = visit.current;
    const lines = await getGuide().catch(() => null);
    return lines !== null && visit.current === mine && speak(lines[name]);
  }

  /** Phones only allow sound after a tap, so this can fail until they tap somewhere. */
  async function greet() {
    if (offered.length === 0 || greeted.current) return;
    if (await speakLine("welcome_back")) {
      greeted.current = true;
      await speakLine("offer");
    }
  }

  /** Padi says at once what to do on this screen, in the language they chose. */
  function changeHelp(language: HelpLanguage) {
    chooseHelp(language);
    setHelp(language);
    hush();
    setSaying(null);
    void speak(reminder);
    void loadGuide().catch(() => undefined); // the rest of her lines, before they are needed
  }

  /** Saves in this browser what they learned from a real sign. */
  function remember(change: (before: Progress) => Progress, from: Source = source) {
    if (from === "photo") setProgress(changeProgress(change));
  }

  /** Stops whatever Padi was doing. Returns a check for whether this is still the latest step. */
  function moveOn(next: Stage): () => boolean {
    hush();
    signTurn.clear();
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
    await speak(lines.in_the_frame);
  }

  function cameraFailed() {
    moveOn("start");
    setTrouble("camera");
    void speakLine("camera_blocked");
  }

  /** For visitors without a Tamil sign. After this, it goes the same way as a photo. */
  async function trySample(ready: SampleSign) {
    const current = moveOn("looking");
    forget();
    setPhoto(ready.picture);
    loadLaterSign().then(setLater, () => undefined); // without it, the demo is not offered
    if (isFirstTime("aiVoice") && (await speakLine("ai_voice"))) markHeard("aiVoice");
    if (current()) await readIt(ready.picture, "sample", ready);
  }

  /** As if it were a later day, and the words of the first sample sign were learned. */
  function tryDemo(ready: SampleSign) {
    forget();
    void readIt(ready.picture, "demo", ready);
  }

  /** From the English panel, where it can be the first thing a visitor opens. */
  async function openDemo(ready: SampleSign) {
    const current = moveOn("looking");
    forget();
    setPhoto(ready.picture);
    if (isFirstTime("aiVoice") && (await speakLine("ai_voice"))) markHeard("aiVoice");
    if (current()) tryDemo(ready);
  }

  /** What Padi knows about the learner. For the sample sign, she acts as on the first day. */
  function progressFor(from: Source): Progress {
    if (from === "photo") return loadProgress();
    if (from === "sample") return NOTHING_YET;
    const days = ["the first day", "the second day"];
    return (sample?.chosen ?? []).reduce(
      (before, word) => days.reduce((now, day) => readRight(now, word, true, day), before),
      NOTHING_YET,
    );
  }

  /** The learner reads one word of the sign. Returns true if it was right. Otherwise Padi reads it. */
  async function giveTurn(word: Turn, line: number | null, from: Source): Promise<boolean> {
    const mine = visit.current;
    signTurn.show(word, line);
    await speakLine(word.learned ? "you_know" : "show_word");
    if (visit.current !== mine) return false;
    const { result, heard } = await signTurn.wait();
    if (visit.current !== mine) return false;
    if (result !== "quiet") markTried(word.text);
    if (result === "wrong") remember((before) => readWrong(before, word, heard), from);
    if (result === "read") {
      remember((before) => readRight(before, word, true, today()), from);
      await speakLine("correct");
    }
    if (visit.current === mine) signTurn.clear();
    return result === "read";
  }

  /** They may press while Padi is still asking. Then she stops, so she isn't in the recording. */
  function startReading() {
    hush();
    setSaying(null);
    signTurn.press();
  }

  /** Our drawn signs are already known, so nothing is sent to be read or checked. */
  async function readIt(taken: Blob, from: Source = "photo", known?: SampleSign) {
    const current = moveOn("looking");
    setSource(from);
    setPhoto(taken);
    const looking = speakLine("looking");
    let found: Sign;
    let unsure = false; // read only at the second look
    try {
      if (known) found = known.sign;
      else ({ found, photo: taken, unsure } = await readTwice(taken, readPhoto, enlarge));
      if (unsure) found.say = withDoubt(found.say, (await getGuide()).not_sure);
      if (found.partial || found.bus) {
        const lines = await getGuide();
        found.say = withCare(found, lines.some_missing, lines.ask_conductor);
      }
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
      return current() ? askForAnother(found.bus) : undefined;
    }

    // The words are checked and the lesson is loaded while Padi reads the sign aloud.
    // A danger sign is not for practising, so it gets no lesson. Nor does text that may be wrong.
    const before = progressFor(from);
    let chosen = Promise.resolve(known?.chosen ?? []);
    if (!known && !found.danger && !unsure) chosen = chooseForLesson(before, found.words).catch(() => []);
    void chosen.then((good) => {
      if (!current() || good.length < FEWEST_WORDS) return;
      words.current = good;
      coming.current = prepareSignLesson(good, found, taken);
      coming.current.catch(() => (coming.current = null)); // tried again if they say yes
    });
    const turns = turnsOnSign(before, found); // none on a danger sign
    const steps = readingSteps(found.say, turns.map((turn) => turn.text));
    const sounds = steps.map((step) => step.speech);
    void prepareSounds(sounds, () => undefined).catch(() => undefined);
    // For a danger sign, she only warns and reads it again. No model is asked.
    if (found.can_explain) meaning.current = found.danger ? Promise.resolve(found.say) : prepareMeaning(found);
    const cut = await cutOut(taken, around(found.lines.map((line) => line.box))).catch(() => taken);
    await looking;
    if (!current()) return;
    hush();
    setCloseUp(cut);
    setSign({ ...found, say: sounds }); // the same sounds, if they want to hear it again
    setStage("reading");
    let micWorks: Promise<boolean> | null = null;
    if (turns.length > 0) {
      const open = recorder.open().then(() => true, () => false);
      micWorks = Promise.race([open, new Promise<boolean>((resolve) => setTimeout(() => resolve(false), MIC_WAIT_MS))]);
    }
    // Each line starts as soon as its own sound is here, so a slow connection matters less.
    // If a limit stops one, the rest are still tried: a danger warning needs no credits.
    let stopped: LimitKind | null = null;
    async function padiReads(speech: Speech) {
      const missing = await prepareSounds([speech], () => undefined).then(() => null, limitKind);
      if (!current()) return;
      stopped ??= missing;
      if (!missing) await speak([speech]);
    }
    // A danger warning comes before everything else, then whether she is unsure.
    const opening = beforeTheLines(sounds).length;
    for (const { speech } of steps.slice(0, opening)) await padiReads(speech);
    if (!current()) return;
    if (!found.danger && findSign(before, found.words)) await speakLine("seen_before");
    if (!current()) return;
    if (found.lines.length > 0 && !unsure) await speakLine("sign_says");
    let read = 0; // by the learner
    for (const { speech, yours } of steps.slice(opening)) {
      if (!current()) return;
      const turn = yours && !stopped ? turns.find((one) => one.text === speech.text) : undefined;
      if (turn && (await micWorks) && current() && (await giveTurn(turn, speech.part, from))) read += 1;
      else if (current()) await padiReads(speech);
    }
    if (!current()) return;
    if (stopped && !found.danger) return rest(stopped);
    const forLesson = await chosen;
    const enough = forLesson.length >= FEWEST_WORDS;
    remember((now) => rememberSign(now, found, read, forLesson), from);
    if (!current()) return;
    setStage(enough ? "offer" : "after");
    setLimit(stopped);
    if (found.danger) return; // no lesson, so there is nothing to offer
    if (found.can_explain && sayAgain("askMeaning", TIMES_TO_EXPLAIN_BUTTON)) await speakLine("ask_meaning");
    if (!current()) return; // they have already tapped something
    void speakLine(enough ? "offer" : read > 0 ? "read_well" : "no_lesson");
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

  function askForAnother(bus = false) {
    forget();
    moveOn("start");
    setTrouble(bus ? "unread bus" : "unread"); // it may be a danger sign, so nothing calls them to the camera
    void speakLine(bus ? "unread_bus" : "no_words");
  }

  async function hearAgain() {
    if (!sign) return;
    const back = stage;
    const current = moveOn("reading");
    await speak(sign.say);
    if (current()) setStage(back);
  }

  /** The mic can't be used, so there is no lesson. They can still hear the sign. */
  async function justHear() {
    if (!sign) return;
    dropPictures(lesson);
    coming.current = null;
    setLesson(null);
    const current = moveOn("reading");
    await speak(sign.say);
    if (current()) setStage("after");
  }

  /** Two words from last time come first, then one with letters they find hard. */
  async function prepareReturnLesson(): Promise<SignLesson> {
    const more = await practiceWords(progress, 1, offered.map((word) => word.text));
    return prepareSignLesson([...offered, ...more], null, null);
  }

  async function yes() {
    const back = stage;
    const current = moveOn("getting ready");
    const greeting = back === "welcome" && !greeted.current ? speakLine("welcome_back") : null;
    greeted.current = true;
    try {
      coming.current ??= back === "welcome" ? prepareReturnLesson() : prepareSignLesson(words.current, sign, photo);
      const ready = await coming.current;
      await greeting;
      if (!current()) return;
      setLesson(ready);
      setPhoto(null); // the lesson has its own small pictures, so free the memory
    } catch (error) {
      coming.current = null;
      if (!current()) return;
      const stopped = limitKind(error);
      if (stopped) return rest(stopped);
      const offline = problemKind(error) === "offline";
      setTrouble(offline ? "offline" : null);
      setStage(back);
      void speakLine(offline ? "offline" : "other");
    }
  }

  /** Their words are offered again the next time Padi opens. */
  function no() {
    const refused = stage === "welcome" ? offered : words.current;
    remember((before) => keepForLater(before, refused));
    moveOn(stage === "welcome" ? "start" : "after");
    setOffered([]);
    void speakLine("no_lesson"); // the reminder then says how to take another photo
  }

  /** After each try in a lesson that Padi could hear. */
  function onTry({ text }: LessonWord, { outcome, misses, heard }: Attempt, wrong: boolean) {
    const word = { text, also: lesson?.also[text] ?? null };
    if (wrong) remember((before) => readWrong(before, word, heard));
    else if (outcome === "read") remember((before) => readRight(before, word, misses === 0, today()));
  }

  /** Lets go of the photo and everything made from it. */
  function forget() {
    dropPictures(lesson);
    coming.current?.then(dropPictures, () => undefined);
    coming.current = null;
    meaning.current = null;
    words.current = [];
    setLesson(null);
    setSource("photo");
    setOffered([]);
    setPhoto(null);
    setCloseUp(null);
    setSign(null);
  }

  function leaveLesson() {
    forget();
    moveOn("start");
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
        showTips={source === "sample"}
        afterwards={source === "sample" && later && <DemoButton sign={later} onTry={() => tryDemo(later)} />}
        recorder={recorder}
        withoutMic={
          sign
            ? { picture: <SpeakerIcon />, lines: guide?.hear_only ?? NOTHING, go: () => void justHear() }
            : { picture: <CameraIcon />, lines: guide?.take_photo ?? NOTHING, go: leaveLesson }
        }
        onTry={onTry}
        onExit={leaveLesson}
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

  const { turn } = signTurn;
  const busy = ["looking", "reading", "explaining", "getting ready"].includes(stage);
  let pose: Pose = busy ? "speaking" : "button";
  if (turn || (saying && saying.part !== null)) pose = "tapping";
  if (turn && saying?.at_button) pose = "button"; // "press the button and read"
  if (turn && recorder.phase !== "idle") pose = "listening";
  if (turn && saying?.text === guide?.correct[0]?.text) pose = "happy";
  if (stage === "looking") pose = "listening";
  const maybeDanger = sign?.danger || trouble === "unread";
  if (maybeDanger && pose === "button") pose = "speaking"; // not at the camera
  const showingAsk = saying !== null && saying.text === guide?.ask_meaning[0]?.text;
  let button = showingAsk ? ".ask-akka" : undefined;
  if (trouble === "camera") button = pointAt(saying, guide?.camera_blocked ?? NOTHING);
  const shownPhoto = closeUp ?? photo;

  return (
    <main
      className="lesson"
      onClick={(event) => {
        // Before the first tap, the phone may have blocked her greeting.
        if (stage === "welcome" && !saying && !(event.target as Element).closest("button")) void greet();
      }}
    >
      <header className="top-bar">
        <span className="logo">
          <StepsMark />
        </span>
        <Marigolds count={learnedWords(source === "demo" ? progressFor("demo") : progress).length} />
        {(stage === "start" || stage === "welcome") && <HelpSwitch language={help} onChange={changeHelp} />}
        {stage === "start" && <AboutLink />}
      </header>
      <div className="scene">
        <Scene />
        {!shownPhoto && offered.length === 0 && <BoardInViewfinder />}
        {!shownPhoto && offered.length > 0 && (
          <div className="sign-view last-time">
            <SignLines lines={offered.map((word) => word.text)} lit={null} turn={null} />
          </div>
        )}
        {shownPhoto && (
          <div className="sign-view">
            {sign?.danger ? <WarningPicture /> : <PhotoPreview photo={shownPhoto} />}
            {sign && sign.lines.length > 0 && <SignLines lines={sign.lines.map((line) => line.text)} lit={saying?.part ?? null} turn={turn} danger={sign.danger} />}
          </div>
        )}
        <Conductor pose={pose} speaking={saying !== null} litPart={turn?.line ?? saying?.part} button={button} />
      </div>
      <div className="panel">
        {limit && <LimitNote kind={limit} />}
        {source === "demo" && <DemoNote />}
        {turn && (
          <div className="controls">
            {recorder.phase === "recording" && recorder.microphone.current && (
              <SoundWave microphone={recorder.microphone.current} />
            )}
            {/* Padi reads the word for them right away */}
            <button
              className={saying ? "hear-again on" : "hear-again"}
              disabled={turn.status !== "waiting" || recorder.phase !== "idle"}
              onClick={signTurn.giveUp}
            >
              <SpeakerIcon />
            </button>
            <RecordButton
              status={micLook(turn.status, recorder.phase)}
              disabled={!mayPress(turn.status)}
              onPress={startReading}
              onRelease={() => void signTurn.release()}
            >
              {turn.status === "checking" && !saying ? <WaitIcon /> : <MicIcon />}
            </RecordButton>
          </div>
        )}
        <div className="choices" hidden={turn !== null}>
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
          {stage === "welcome" && (
            <button className="hear-again" aria-label="Take a photo" onClick={() => void openCamera()}><CameraIcon /></button>
          )}
          {(stage === "offer" || stage === "welcome") && (
            <>
              <button className="main-button pulse" aria-label="Yes" onClick={() => void yes()}><TickIcon /></button>
              <button className="main-button plain" aria-label="No" onClick={no}><NoIcon /></button>
            </>
          )}
          {(stage === "start" || stage === "after") && (
            <button className={cameraPulses(maybeDanger, limit !== null || trouble === "camera") ? "main-button pulse" : "main-button"} aria-label="Take a photo" onClick={() => void openCamera()}><CameraIcon /></button>
          )}
          {stage === "retry" && photo && (
            <button className="main-button pulse" onClick={() => void readIt(photo)}><AgainIcon /></button>
          )}
          {(stage === "looking" || stage === "getting ready" || (stage === "explaining" && !saying)) && <span className="main-button checking"><WaitIcon /></span>}
          {(trouble === "camera" || trouble === "offline") && <span className="trouble">{trouble === "camera" ? <NoPhotoIcon /> : <NoInternetIcon />}</span>}
          {trouble === "camera" && (
            <label className="hear-again way-out" aria-label="Choose a photo from the phone">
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
