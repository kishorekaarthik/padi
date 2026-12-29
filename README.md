# Padi (படி)

**Most apps want you to need them more. Padi wants you to need her less.**

[![CI](https://github.com/kishorekaarthik/padi/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/kishorekaarthik/padi/actions/workflows/ci.yml)

**Try it: https://padi-tamil.onrender.com** (after a quiet time, the first visit can take about a minute)

Watch the demo (1 min 41 s): https://youtu.be/qAD19U7x9DY

Padi means both "read" and "step" in Tamil. It is a voice first web app for adults who speak Tamil but read it slowly. They practise with words from signs in their own life, such as bus boards and shop names.

![The sample lesson on a wide screen. Padi celebrates the word Kadalur with a garland on the board. English notes for visitors are on the left.](docs/screenshot.png)

*The sample lesson, after a word was read right. The sign is our own drawing.*

Built for the Sarvam Year End Hackathon, December 2026.

Track: Learn a New Skill. The New Year resolution: read the signs around you, one word at a time.

## Why not just use Google Lens?

Lens reads the sign for you today, and again tomorrow. Padi helps you read it yourself. When you know a word, she stops reading it. If you only need a sign read once, Lens is a good choice. Padi is for people who want to stop needing help.

## Try it in 2 minutes

1. Open [Padi](https://padi-tamil.onrender.com) and tap **"Try a sample sign"**. You don't need a photo. Turn your sound on.
2. Padi reads the sign aloud. When she offers a lesson, tap the **tick**. If the browser asks for the microphone, allow it.
3. Hold the orange **mic button**, read the word aloud, then let go. The three words are Selam (சேலம்), Kadalur (கடலூர்) and Madurai (மதுரை), in a mixed order.
4. On one word, say another town twice. You will hear slow help.
5. After the third word, tap **"Demo: see Padi on a later day"**. Padi acts as if you had already learned those words.
6. She reads Tiruchi (திருச்சி) herself, then goes quiet at the two words you know. Read one of them, and stay silent at the other. After 10 quiet seconds, she reads it for you.

Nothing from the sample lesson or the demo is saved.

## Which Sarvam products are used, and for what?

- **Document AI** (sarvam-vision-v1) reads the sign.
- **Token Factory** (gemma4, an open model) reads it too, as a second reader.
- **Saaras** (saaras:v4) turns your reading into text.
- **Bulbul** (bulbul:v4-flash) is Padi's voice.
- **Sarvam 105B** picks practice words.
- **Prism** (sarvam-prism, Decisions API) checks if a word from the photo looks spelt right before it is used in a lesson.

## How it works

The learner uses Padi alone. No button needs to be read, and Padi says aloud what to do next. If the phone blocks the mic or the camera, she explains that too, and offers another way to go on.

1. **Take a photo of a sign.** A frame on the camera screen shows where the sign should be, and only that part is sent. Document AI and gemma4 both read it, and Padi keeps the Tamil words that both saw. See "Two readers for each photo" below. It works best when the sign fills the frame. Otherwise Document AI often takes the whole photo for a picture (see "When Padi can't read a sign").
2. **Hear it.** Bulbul reads the whole sign aloud, and each line lights up. On a bus, she then says to ask the conductor. See "On the front of a bus" below.
3. **Get a warning, if it is a danger sign.** Padi says so before anything else, and gives no lesson. See "Danger signs" below.
4. **Try it.** For other signs, Padi offers a short lesson of up to 3 words from the sign, in a new order. The learner's own photo of the sign stays above each word from it.
5. **Read aloud.** Saaras listens, and plain Python code compares what it heard with the printed word. A language model never decides if the reading was right.
6. **Get help.** After a second miss, Padi says the word slowly and in parts, then moves on.

**No Tamil sign near you?** Tap "Try a sample sign" on the first screen. Padi reads our own drawn sign (சேலம், கடலூர், மதுரை) and gives the same lesson. All its sounds are built in, so only your recordings use credits.

On a wide screen, an English panel explains Padi, and her own lines get English subtitles. Words from a sign show their sound, such as சேலம் (Selam), but only after the learner has tried them. On a phone, a small "About" link on the first screen opens the [/about](https://padi-tamil.onrender.com/about/) page.

**Help in Tamil or English.** The small switch on the first screen, அ or A, changes the language of Padi's own lines, danger warnings included. Tamil is the default, and the choice is remembered in the browser. The signs, the lesson words, the slow parts and the reading check are always in Tamil. Padi teaches Tamil reading only.

## Padi reads less as you learn

- **A word is learned** when the learner reads it right on the first try on two different days. The start screen shows one marigold for each learned word.
- **Padi goes quiet at learned words.** On a new sign she reads everything else, points at a learned word and waits. She says that they know this word and should press the button to read it, and the mic pulses. After one miss or 10 quiet seconds, she reads it herself. She never says that it was wrong.
- **A learned word can go back to practice**, after it has been misread twice. Staying quiet doesn't count.
- **A sign that comes back** is recognised by its words. The learner is then offered one word more than they read right last time, as long as another word on the sign has passed the word checks. The words that passed the checks are not checked again, which saves credits.
- **After "no" to a lesson**, two of its words are offered the next time Padi opens.
- **Practice words** fill a lesson when there is room. Code finds words in our own checked list with letters the learner finds hard, and Sarvam 105B picks the most useful ones. Code rejects anything that isn't on the list.
- **Danger signs** always start with the warning, and never wait for the learner.

All of this is kept in the learner's own browser. If the browser blocks its storage, Padi works without it. The rules are in `frontend/src/progress.ts`.

**Demo for visitors:** after the sample lesson, tap "Demo: see Padi on a later day". Padi acts as if the words on the first sign had been learned. Nothing from the sample lesson or the demo is saved.

The first version needed a helper to check the words before each lesson. I changed that, because a learner can't look for a helper every time they see a sign.

## FAQ

### Who is Padi for?

Adults who speak Tamil and know some letters, but read slowly. They use it alone, so Padi says each step aloud. She doesn't teach reading from zero. No slow reader has tried her yet.

### Can Padi help me in English?

Yes. Tap the small switch on the first screen: அ is Tamil and A is English. Padi then says what to do, and her danger warnings, in English. She remembers your choice.

Only her help changes. The signs, the words you practise and the reading check stay in Tamil. If an English sound is missing, she says that line in Tamil.

### How is it different from Google Lens or ChatGPT?

Lens reads the sign for you today, and again tomorrow. Padi helps you read it yourself. When you know a word, she stops reading it. If you only need a sign read once, Lens is a good choice. Padi is for people who want to stop needing help.

ChatGPT can read a photo for you too. We haven't tested them side by side, so we don't say that Padi reads signs better.

### How does it adapt to each learner, and how can I see that quickly?

Padi remembers three things: the words you read right, the letters you seem to find hard, and the signs you have seen. So she stays quiet at learned words, asks for one word more when a sign comes back, and picks practice words with your hard letters.

To see it in 2 minutes, do the sample lesson and then tap "Demo: see Padi on a later day".

### When is a word learned, and what if I forget it?

A word is learned when you read it right on the first try on two different days. Each learned word is one marigold on the first screen.

If you misread it twice after that, it goes back to practice. Staying silent never counts against you.

### How does Padi read a sign?

The photo goes to two readers at the same time: Sarvam's Document AI, and gemma4 on Sarvam's Token Factory. Padi only reads aloud the words they agree on. If they don't agree on a word like "not", she reads nothing and says to ask someone.

If gemma4 fails or takes more than 4 seconds, Padi uses Document AI alone, as she did before we added gemma4. Then nothing double-checks the words.

On 21 photos of 11 real signs, with 157 Tamil words, Padi now gets 49 right and 1 wrong, and leaves 107 unread. Before, it was 38 right, 7 wrong and 112 unread. On the 9 photos we added last, she went from 22 right to 18. So the second reader makes Padi more careful, not much better at reading.

### How does 105B choose practice words, and what information does it get?

Code first finds up to 20 words with your hard letters in our own list of 213 words. Sarvam 105B picks the most useful ones. Code rejects any word that wasn't in those 20.

105B only gets those words and up to 6 hard letters. It doesn't get your photo, your voice or your progress. The hard letters are a guess, from words that were misread.

### Who decides if a reading is right?

Plain Python code. Saaras writes down what it heard, and the code compares that with the word on the sign. A language model never decides.

It isn't perfect. In our test of 30 recordings, it caught 7 of 10 mistakes and wrongly marked 1 of 20 correct words.

### Where is progress saved? Are photos or recordings kept, and what is sent to Sarvam?

Progress stays in your own browser: words, days, hard letters, and the words of signs you have seen. There is no account and no name.

Padi's server never saves photos or recordings. It does keep the computer voice's sound for single words, so they aren't paid for twice.

These are sent to Sarvam: photos, recordings, the text of the sign, and your hard letters. We can't promise how long Sarvam keeps them. Please don't photograph ID cards, bank papers or prescriptions.

### Can I rely on it for danger signs?

**No.** Padi can miss a danger sign. If she gives no warning, that doesn't mean the place is safe.

All 18 photos in our test got a warning, but they were 3 signs that we drew ourselves, in 6 versions each. On 28 December, photos of two danger signs shown on a phone screen both got a warning too. No danger sign has been tested on the street. She also gives false warnings: 2 of 6 photos of an ordinary bus stand got one.

### What doesn't work well yet?

- **Background voices.** When we mixed computer voices into our clips, Padi marked 60 of 80 correct words wrong. Now it is 6 of 80. For most of the others she says that she couldn't hear, so a loud place still gets in the way. The noise was mixed in, not recorded at a real place.
- **Distant, blurry or small signs.** Padi often can't read them. In our two far away photos, she read nothing from one, and one wrong word from the other.
- **Close sounds.** She can't reliably tell ல, ள and ழ apart, and can miss a small mistake.
- **The accuracy numbers come from one speaker:** the developer. They don't include older people or slow readers.
- **Real phones.** The camera and the mic were each tried on one phone, but not the whole flow.

### Why is the first load slow?

Padi runs on a free plan. The server goes to sleep after 15 quiet minutes, and the next visitor waits about a minute while it wakes up. After that it is fast.

### What if the mic or camera is blocked?

Padi says so aloud, shows a crossed-out picture and offers another way. Without a camera, you can choose a photo from the phone. Without a mic, you can still hear the sign.

To turn it on again, tap the icon beside the web address, allow the camera or microphone, and reload the page.

The same answers are on the website, at [/about](https://padi-tamil.onrender.com/about/).

## Status

Working and live. The steps above work in a laptop browser at phone size, for signs that Document AI can read. The camera has been tried on a real phone (Redmi 8A Dual), but this full flow has not yet, and nobody who reads slowly has tried it.

Three people tried Padi this week. They found it useful and the steps clear. The one question they had was why they shouldn't just use Google Lens, so the answer is now near the top. They asked not to be named or recorded, so this is only an informal test.

"Padi reads less as you learn" was tested in a laptop browser with pretend days. One run used real Sarvam calls, one real sign photo and a computer voice as the learner. No real person has used it over several days yet.

While developing, `/#lesson` goes straight to the sample sign's lesson, `/#lesson-debug` also shows what Saaras heard, `/#test` checks a recording and `/#record` makes test clips. To pretend it is another day, open `/?day=2026-12-27`. The built app doesn't contain these pages or the pretend day.

## When Padi can't read a sign

Document AI is made for documents. When a sign is only a part of the photo, it often tags the whole photo as a picture and writes a description, which can be invented. Padi handles this in three steps:

1. **All text is checked for danger words, also in a description.** If there is one, she warns at once.
2. **Without a warning, she looks once more.** The browser cuts out the picture, or its middle if it is nearly the whole photo, makes it larger and sends it again. This costs about another 0.5 credits. She doesn't do this if the two readers disagreed about a word like "not".
   If she can read something now, she first says that this is only how it looks to her, and to ask someone if it's right. No lesson is offered from those words.
3. **If that fails too, she never reads the description aloud on its own.** She says that she can't read the letters, not to go near if it could be a dangerous place, and to ask someone nearby.

## Two readers for each photo

Each photo goes to two readers at the same time: Document AI, and gemma4 on Sarvam's Token Factory. Code compares them (`backend/two_readers.py`), and Padi only reads aloud the Tamil words that **both** saw.

- **Hidden text counts, but never alone.** What Document AI writes about a picture may be invented. So a word from it is read only if gemma4 saw the same word.
- **Any danger word is enough.** For warnings, all text from both readers is checked, not only what they agree on.
- **"No", "not" and "banned" are special.** Without கூடாது, a "do not enter" sign says "enter". If the readers don't agree on such a word, nothing on the sign is read. Padi says that she can't make it out, and to ask someone.
- **A part of a sign is never passed off as the whole.** If either reader saw more, or Document AI only described the photo, she says afterwards that she couldn't make out some letters, and to ask someone. She can't know about words that both missed.
- **Lessons** only use words that both saw.
- **If gemma4 fails or takes over 4 seconds**, Padi goes on with Document AI alone, as before. `TWO_READERS=off` does the same for every photo.

First we compared saved answers for 21 photos of 11 real signs with the correct words, typed by hand: 157 Tamil words.

| Saved answers, read once | Right | Wrong | Invented | Not read |
|---|---|---|---|---|
| Document AI, as Padi worked before | 38 | 7 | 0 | 112 |
| gemma4 alone | 75 | 18 | 8 | 64 |
| Words that both saw, without the hidden text | 29 | 0 | 0 | 128 |
| Words that both saw, with the hidden text | 70 | 0 | 0 | 87 |
| gemma4, only on clear photos | 33 | 2 | 0 | 122 |

Then we built the fourth way and sent the same photos again, on 26 December 2026:

| New answers | Right | Wrong | Invented | Not read |
|---|---|---|---|---|
| Padi now | 49 | 1 | 0 | 107 |

- **This is only 11 signs, and we chose the rule on these same photos.** Expect worse on others.
- Both readers can make the same mistake. In the far away photo of sign 1, both saw வீட்டிரு for வீட்டிலிரு, and Padi read it aloud.
- The answers change from one try to the next. That is why the new run read fewer words than the saved answers.
- Two small rules were added after the new run, and its saved answers were put through the final code again. The table shows that result.
- **Time:** in 45 looks, gemma4 took 0.4 seconds in the middle and 2.1 at most. It always answered before Document AI (2.3 in the middle, 8.6 at most), so it made nobody wait longer.

## On the front of a bus

A wrong town could put someone on the wrong bus, so Padi has stricter rules there (`backend/bus.py`):

- She knows a bus front by the words போக்குவரத்துக் கழகம் (transport corporation), or when Document AI describes the front of a bus.
- She doesn't read the company's name or its town, such as விழுப்புரம் or மதுரை, because the bus may not go there. If that town is also on another board, she reads it.
- She reads the other boards and the route number, but never says which town the bus goes to. Then she says to ask the conductor before getting on.
- If she can't read the boards, she says so, and then to ask the conductor.
- Phone numbers and number plates are left out. Danger warnings still come first.

Tested on 4 small photos of real buses (265 to 532 pixels wide) with 17 town names. Before, Padi read none of them. With two readers she reads 4, none of them wrong, and says each time that some are missing. She doesn't know which towns she missed, so asking the conductor matters. No larger photo has been tried.

## Padi can misread a sign

Document AI can get a letter wrong, for example in a blurry or crowded photo. Padi would then read it aloud wrongly, and could teach the wrong spelling. A learner who can't read may not notice. We can't fully solve this. To lower the risk:

- Before a word is used in a lesson, sarvam-prism is asked if the spelling looks right.
- Bulbul also says the word twice and Saaras listens. If Saaras can't hear it reliably, or hears a form that Prism finds better spelt than the printed one, the word is left out. If Saaras always hears one harmless variation, Padi accepts that form too, for that word only.
- If fewer than 2 words pass, Padi only reads the sign aloud and gives no lesson.
- The learner's own photo of the sign is shown with the word, so they see the real letters too.

These checks are only for lessons. The sign is read aloud just as both readers saw it. The checks also miss some mistakes, as the results below show.

## When an answer takes too long

This is mostly for slow internet. In our test of 30 recordings, the middle time for a Saaras call was 0.29 seconds. We also saw a few waits of 7 to 11 seconds, but those were probably caused by our own test traffic, not by Saaras.

If no answer has come after 3.5 seconds, Padi asks once more at 4 seconds. If there is still no answer after 7.5 seconds, she says she couldn't hear, and it doesn't count as a miss. The page itself stops waiting after 8 seconds, for example on a slow connection. After 2 seconds, a thought bubble shows that Padi is thinking. A second try is paid for too.

## Danger signs

**If Padi gives no warning, that doesn't mean the place is safe.** She can only warn about words that one of the two readers finds and that are on our list.

If a sign has a word such as அபாயம் (danger), எச்சரிக்கை (warning), ஜாக்கிரதை or கவனம் (careful), மின்சாரம் (electricity), விஷம் (poison), தொடாதீர் (do not touch) or DANGER, Padi shows a large warning picture and warns the learner before she reads the sign:

- **Electricity, poison and "do not touch" signs:** "இது ஆபத்து, தொடாதீங்க, கிட்ட போகாதீங்க" (this is dangerous, don't touch it, don't go near). Padi also says this when it isn't clear what the danger is.
- **Dangerous places, such as deep water, a pit, railway tracks, dogs or a road bend:** "இது ஆபத்தான இடம், ஜாக்கிரதையா இருங்க" (this is a dangerous place, be careful).

No lesson can be made from a danger sign. Word lists in code decide all of this, not a language model. They can miss a danger sign that uses other words, or that both readers misread. "No entry" and roadworks signs are only read aloud, without a warning, unless they also have a danger word.

Tested on 26 December 2026 with 3 danger signs that we drew ourselves, each in 6 versions: sharp, blurry, dark, tilted, far away and partly cut.

| | Before | Now |
|---|---|---|
| Danger photos with a warning | 5 of 18 | 18 of 18 |
| Photos of an ordinary bus stand with a false warning | 0 of 6 | 2 of 6 |

- The word list was improved after we saw these 3 signs, so expect worse on others. On 28 December 2026, photos of two danger signs shown on a phone screen both got a warning too. They weren't tested on the street.
- The false warnings come from Document AI's descriptions of the street. One mentioned electric wires, and one a railway track that isn't there. Padi ignores wires only if they are described as background and nothing else means danger. That brought false warnings down from 4 to 2. When unsure, she still warns.

## What does this sign mean? (off by default)

We built a button that explains a sign in one everyday sentence, written by Sarvam 105B. **It is turned off, because some of its sentences are still wrong.** In our last run on ten new typed signs, 105B explained four, and two of those lost part of the meaning. For example, "do not travel on the footboard" of a bus became "do not go on the steps". A learner who can't read the sign can't notice such a mistake.

The code is still here, with these limits:

- Medicine, money and legal signs are never explained. Padi reads the exact text again and says to check with someone.
- Place names, shop names and bus boards get a fixed line, without asking 105B.
- Code rejects an answer that is too long, isn't in Tamil, isn't respectful, mostly repeats the sign, or has a number that isn't on the sign.
- sarvam-prism rejects an answer that seems to change the meaning. In a small test with typed signs, it rejected 16 of 19 wrong sentences and kept 21 of 21 good ones. We chose the limits on those same sentences, so expect worse on new signs.

To try it, put `SIGN_MEANINGS=on` in `.env` and restart the backend. To see the answers for the ten signs, run `.venv\Scripts\python scripts/evaluate_sign_meanings.py new`, which uses a few credits. The danger warnings don't depend on this setting.

## Run it on your computer

You need Python, Node.js and a [Sarvam](https://www.sarvam.ai) API key. I use Python 3.14 and Node.js 24.

1. Get the code:

   ```powershell
   git clone https://github.com/kishorekaarthik/padi.git
   cd padi
   ```

2. Copy `.env.example` to `.env` and add your key.
3. Start the backend (Windows PowerShell):

   ```powershell
   python -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt
   .venv\Scripts\python -m uvicorn backend.main:app --port 8000
   ```

4. Start the frontend in a second terminal, also in the `padi` folder:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

5. Open http://127.0.0.1:5173.

Run the backend tests with `.venv\Scripts\python -m pytest`, and the tests for what Padi remembers with `npm test` in the `frontend` folder. To check the real Sarvam connections, which uses a few credits, run `.venv\Scripts\python scripts/smoke_test.py --photo path/to/sign.jpg`.

`scripts/evaluate_saaras.py` measures how many reading mistakes are caught and how many correct words are wrongly marked. Its notes explain the CSV it needs.

### What runs on every push

GitHub Actions ([`ci.yml`](.github/workflows/ci.yml)) runs on `main`, on the backup branch `padi-learns`, and on pull requests to `main`:

- The backend tests, and the tests for what Padi remembers and shows.
- The type check and the build of the page.
- A Docker build. It starts the app and checks that `/api/health` and the page answer.
- A search for leaked API keys in all files and the whole Git history (`scripts/check_api_keys.py`).

What it doesn't cover: there is no Sarvam key in it, so no real Sarvam call is made. It can't show how well signs are read, how Padi sounds, or whether the camera and mic work on a phone. The results in this README come from separate tests that were run by hand.

## Put it online

The `Dockerfile` builds the page and the backend into one service. It used under 100 MB of memory in our tests, with a limit of 512 MB. To try it on your computer:

```powershell
docker build -t padi .
docker run --rm --env-file .env -p 10000:10000 padi
```

Then open http://localhost:10000. `/api/health` shows that the app is running, and makes no Sarvam calls.

On Render's free plan, the app sleeps after 15 quiet minutes, and the next visitor waits about a minute.

### Limits that protect the credits

Every paid Sarvam call is counted before it is made (`backend/credits.py`). When a limit would be passed, the call isn't made. Padi says so kindly, and a short English note shows on the screen.

| Setting | Default | What it does |
|---|---|---|
| `CREDITS_PER_DAY` | 100 | For the whole app, from midnight to midnight in India. 0 stops every paid call |
| `CREDITS_PER_VISITOR_HOUR` | 10 | For each internet address |
| `TWO_READERS` | on | `off` stops sending photos to gemma4. Padi then uses Document AI alone |
| `MAX_PHOTO_KB` | 2000 | Bigger photos are refused |
| `MAX_AUDIO_SECONDS` | 20 | Longer recordings are refused. For MP4 from Safari, only the file size is checked |
| `REDIS_URL` | empty | Render Key Value, where the day's total is kept. Without it, a restart starts the total at 0 |

One photo lesson used about 1.1 credits on 25 December: 3 words, with 2 tries each. A photo that has to be looked at twice adds 0.5. Since 26 December, gemma4 adds about 0.01 for each look. We count 0.05, to be safe. Measure it again with `scripts/estimate_lesson_cost.py`. The count is our own estimate from Sarvam's price list, not Sarvam's bill.

People on the same mobile network can share one address, so they can also share the hourly limit.

Padi's own lines and the sample lesson's sounds are in `backend/voice`, spoken by Bulbul. They cost nothing, so she can still speak when a limit is reached. After changing a line or a sample word, run `scripts/save_padi_voice.py`.

Her Tamil lines are in `backend/spoken_lines.py`, and the English ones in `backend/spoken_lines_en.py`. The browser always asks for a line by its Tamil text and only adds the language of the sound (`backend/help_voice.py`), so the language can't change what happens in a lesson. If an English sound is missing, the server sends the Tamil one, and the browser does the same if a sound doesn't load or play. The one spoken sentence without an English version is the meaning of a sign, which is off by default.

## Test results

Tested on one speaker (me), on 25 December 2026. I recorded 30 single words with the app's own recorder: 20 place names read correctly, and 10 read wrong on purpose.

| | Result | Target |
|---|---|---|
| Reading mistakes caught | 7 of 10 | At least 7 in 10 |
| Correct words wrongly marked | 1 of 20 | At most 2 in 10 |
| Middle time for a Saaras call | 0.29 seconds | |

What this does not show:

- Older people and slow readers are not tested yet. No clip was recorded in a real noisy place.
- Saaras sometimes hears a small mistake as the correct place name. When I said மதிரை, it heard மதுரை.
- Padi can't reliably tell ல, ள and ழ apart, so it does not claim to teach the difference. Words with these letters are still used, because most real signs have them.

### What if people talk nearby?

Tested on 26 and 27 December 2026 with the same 30 recordings. **The noise was mixed in, not recorded at a real place.** The voices were Bulbul, Padi's own computer voice, several at once. Saaras then writes down other words, such as படம் for கரூர். It never answered with nothing.

| Voices mixed in | Correct words marked wrong, before | After | Mistakes caught, before | After |
|---|---|---|---|---|
| None | 1 of 20 | 1 of 20 | 7 of 10 | 7 of 10 |
| Quieter than the reader (10 dB) | 5 of 20 | 3 of 20 | 9 of 10 | 8 of 10 |
| A little quieter (5 dB), new voices | 15 of 20 | 3 of 20 | 9 of 10 | 3 of 10 |
| As loud as the reader | 20 of 20 | 0 of 20 | 10 of 10 | 1 of 10 |
| As loud as the reader, new voices | 20 of 20 | 0 of 20 | 10 of 10 | 0 of 10 |

The browser measures how loud the background is, and Python decides. In a loud place, only a word close to the printed one counts as a mistake. Anything else is "couldn't hear": it never counts against the learner, and a learned word stays learned. After two of these in a row, Padi asks them to hold the phone close to their mouth.

- Padi doesn't hear better in noise. She accepted 20 of the 80 correct words both before and after. She only stops blaming the learner.
- In a loud place, most real mistakes now get "couldn't hear" too. As before, 2 of 40 were accepted as right.
- If the right word comes with other words, it isn't accepted, because someone nearby may have said it. The same word said twice is accepted.
- We chose the limits from the clips of 26 December. The rows with new voices were made afterwards, to check them.

### Can Padi spot a misspelt word?

Tested on 25 December 2026 with `scripts/evaluate_word_checks.py`. The misspelt words were made on purpose, and the voice was Bulbul, not a real speaker.

| Both checks together | Misspelt words let through | Correct words left out |
|---|---|---|
| First set: 20 correct, 10 misspelt | 5 of 10 | 0 of 20 |
| Second set: 40 correct, 40 misspelt | 9 of 40 | 0 of 40 |
| One real sign: 5 correct | | 0 of 5 |

So some misspelt words still get through. Prism gives each word a score from 0 to 1, and Padi leaves out words below 0.25. We chose that cutoff so that all 5 words on the one real sign we tested were kept. A higher cutoff catches more mistakes but would drop correct words from that sign. We will check it again with more photos.

## Privacy

Recordings and photos are sent to Sarvam to be turned into text. Each photo goes to Document AI and also to gemma4, an open model that runs on Sarvam's Token Factory. The text of a sign is also sent to Sarvam to be spoken and checked, and to be explained if that setting is on. Padi's own server keeps recordings, photos and whole lines of a sign in memory only and never saves them. It does keep the computer voice's audio of single words, so the same word isn't paid for twice. To count the hourly limit, it keeps each visitor's internet address in memory for up to an hour. The address is never saved or logged by Padi.

What the learner has learned stays in their own browser: words, days, hard letters, and the words of signs they have seen. The words of a shop sign can include the owner's name. There are no photos, no recordings and no learner's name. To pick practice words, the browser sends up to 6 hard letters to Padi's server and on to Sarvam. The server doesn't save them.

## Credits

The sign lettering is [Baloo Thambi 2](https://github.com/EkType/Baloo2) by Ek Type, used under the [SIL Open Font License](frontend/src/fonts/OFL.txt). The icons and sign board design are our own.
