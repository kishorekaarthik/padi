# Padi (படி)

Padi means both "read" and "step" in Tamil. It is a voice first web app for adults who speak Tamil but read it slowly. They practise with words from signs in their own life, such as bus boards and shop names.

Built for the Sarvam Year End Hackathon, December 2026.

## Status

Early work in progress. Today the app can record one word in the browser and show the text that Sarvam's Saaras model heard. The word checker, the word splitter and small modules for Bulbul, Document AI and Sarvam 105B are written, but the screen doesn't use them yet.

Next: one word from start to end, then a lesson made from a photo of a sign.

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

## Privacy

Recordings and photos are sent to Sarvam to be turned into text. Padi's own server keeps them in memory only and never saves them.
