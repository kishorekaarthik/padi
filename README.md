# Padi (படி)

Padi means both "read" and "step" in Tamil. It is a voice first web app for adults who speak Tamil but read it slowly. They practise with words from signs in their own life, such as bus boards and shop names.

Built for the Sarvam Year End Hackathon, December 2026.

## Status

Early work in progress. Today the app teaches one word, சேலம், from start to end. Padi asks the learner to read it, Saaras listens, and plain Python code compares it with the printed word. After a second miss, Padi says the word slowly and in parts.

Modules for Document AI and Sarvam 105B are written, but the screen doesn't use them yet.

Next: a lesson made from a photo of a sign.

For testing, open `/#debug` to see what Saaras heard, or `/#test` to check a recording.

## Run it on your computer

You need Python, Node.js and a [Sarvam](https://www.sarvam.ai) API key. I use Python 3.14 and Node.js 24.

1. Copy `.env.example` to `.env` and add your key.
2. Start the backend (Windows PowerShell):

   ```powershell
   python -m venv .venv
   .venv\Scripts\python -m pip install -r requirements.txt
   .venv\Scripts\python -m uvicorn backend.main:app --port 8000
   ```

3. Start the frontend in a second terminal:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

4. Open http://127.0.0.1:5173.

Run the tests with `.venv\Scripts\python -m pytest`. To check the real Sarvam connections, which uses a few credits, run `.venv\Scripts\python scripts/smoke_test.py --photo path/to/sign.jpg`.

`scripts/evaluate_saaras.py` measures how many reading mistakes are caught and how many correct words are wrongly marked. Its notes explain the CSV it needs.

## Test results

Tested on one speaker (me), on 25 December 2026. I recorded 30 single words with the app's own recorder: 20 place names read correctly, and 10 read wrong on purpose.

| | Result | Target |
|---|---|---|
| Reading mistakes caught | 7 of 10 | At least 7 in 10 |
| Correct words wrongly marked | 1 of 20 | At most 2 in 10 |
| Middle time for a Saaras call | 0.29 seconds | |

What this does not show:

- Older people, slow readers and noisy places are not tested yet.
- Saaras sometimes hears a small mistake as the correct place name. When I said மதிரை, it heard மதுரை.
- Padi can't reliably tell ல, ள and ழ apart, so it does not claim to teach the difference. Words with these letters are still used, because most real signs have them.

## Privacy

Recordings and photos are sent to Sarvam to be turned into text. Padi's own server keeps them in memory only and never saves them.

## Credits

The sign lettering is [Baloo Thambi 2](https://github.com/EkType/Baloo2) by Ek Type, used under the [SIL Open Font License](frontend/src/fonts/OFL.txt). The icons and sign board design are our own.
