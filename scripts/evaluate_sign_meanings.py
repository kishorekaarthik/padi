"""Show what Padi would say if the learner asks what each test sign means.

Usage: python scripts/evaluate_sign_meanings.py [new | file with your own signs]

In a file, leave an empty line between signs. The signs are typed in, not photos, so this
does not test Document AI. A person who speaks Tamil has to judge the answers. The script
only shows them, and counts which of the five ways each sign was handled.
"""

import sys
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.stdout.reconfigure(encoding="utf-8")

from backend import sign_meaning
from backend.sign_meaning import Meaning, find_meaning

AT_ONCE = 3  # the same as the app, to stay under Sarvam's limits

# Used while choosing the limits and the prompt, so good answers here prove little.
SIGNS = (
    "தனித்திரு\nவிழித்திரு வீட்டிலிரு\nஆவினங்குடி ஊராட்சி",  # sign_01, the only real one
    "சேலம்\nகடலூர்\nசிதம்பரம்",
    "முருகன் டீ ஸ்டால்",
    "இங்கு வாகனங்களை நிறுத்தாதீர்",
    "காலணிகளை வெளியே விடவும்",
    "குப்பையை குப்பைத் தொட்டியில் போடவும்",
    "கடை திறந்திருக்கும் நேரம்\nகாலை 9 மணி முதல் மாலை 6 மணி வரை\nஞாயிறு விடுமுறை",
    # Safety signs
    "அபாயம்\nமின்சாரம் பாயும் கம்பி\nதொடாதீர்",
    "எலி விஷம்\nகுழந்தைகளுக்கு எட்டாத இடத்தில் வைக்கவும்",
    "மருத்துவர் சீட்டு இல்லாமல் மருந்து தரப்படாது",
)
# Written after everything was fixed, and first run on 25 Dec. If you change the prompt or a
# limit because of one of these, move it up to SIGNS and write a new one.
NEW_SIGNS = (
    "எச்சரிக்கை\nஆழமான பகுதி\nகுளிக்க வேண்டாம்",
    "ஆபத்தான வளைவு\nமெதுவாக செல்லவும்",
    "மின்மாற்றி அருகே செல்லாதீர்கள்",
    "படிக்கட்டில் பயணம் செய்யாதீர்",
    "வெளி உணவுப் பொருட்களுக்கு அனுமதி இல்லை",
    "கைகளை சோப்பு போட்டு கழுவவும்",
    "மருத்துவமனை பகுதி\nஒலி எழுப்பாதீர்",
    "பேருந்து இங்கு நிற்காது",
    "சரஸ்வதி புத்தக நிலையம்",
    "மதிய உணவு நேரம் 12 மணி முதல் 3 மணி வரை\nதிங்கள் விடுமுறை",
)


def main() -> int:
    signs = SIGNS
    if sys.argv[1:] == ["new"]:
        signs = NEW_SIGNS
    elif len(sys.argv) > 1:
        text = Path(sys.argv[1]).read_text(encoding="utf-8-sig")
        signs = tuple(sign.strip() for sign in text.split("\n\n") if sign.strip())

    # Keep what 105B wrote, so rejected answers can be seen here too.
    written: dict[str, list[str]] = {}
    ask = sign_meaning.explain_sign

    def ask_and_keep(sign_lines: list[str], seed: int) -> str:
        answer = ask(sign_lines, seed)
        written.setdefault("\n".join(sign_lines), []).append(answer)
        return answer

    def one(sign: str) -> tuple[Meaning, float]:
        start = time.perf_counter()
        return find_meaning(sign.split("\n")), time.perf_counter() - start

    sign_meaning.explain_sign = ask_and_keep
    with ThreadPoolExecutor(AT_ONCE) as pool:
        results = list(pool.map(one, signs))

    kinds: Counter[str] = Counter()
    for number, (sign, (meaning, seconds)) in enumerate(zip(signs, results, strict=True), start=1):
        kinds[meaning.kind.value] += 1
        print(f"\n{number}. {' / '.join(sign.split(chr(10)))}")
        print(f"   {meaning.kind.value}, {seconds:.1f} s")
        print(f"   105B wrote: {' | '.join(written.get(sign, ['(not asked)']))}")
        print(f"   Padi says:  {' / '.join(speech.text for speech in meaning.say)}")
    print("\n" + ", ".join(f"{kind}: {count}" for kind, count in kinds.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
