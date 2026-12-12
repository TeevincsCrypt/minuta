import json, re, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

VOICE = sys.argv[1] if len(sys.argv) > 1 else "af_heart"
BASE_SPEED = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
END = 244.0
SR = 24000

k = Kokoro("model.onnx", "voices.npz")
lines = json.load(open("script.json"))


def tts_text(s):
    s = s.replace("useminuta.netlify.app", "use minuta dot netlify dot app")
    return s.replace("MINUTA", "Minuta")


def phon(s):
    p = k.tokenizer.phonemize(tts_text(s), "en-us")
    return p.replace("mˈɪnuːɾə", "mɪnˈuːtə")  # mi-NOO-tuh


track = np.zeros(int((END + 1) * SR), dtype=np.float32)
timings = []
for i, (start, text) in enumerate(lines):
    slot = (lines[i + 1][0] if i + 1 < len(lines) else END) - start - 0.15
    speed = BASE_SPEED
    while True:
        audio, sr = k.create(phon(text), voice=VOICE, speed=speed, lang="en-us", is_phonemes=True)
        dur = len(audio) / sr
        if dur <= slot or speed >= 1.25:
            break
        speed = min(1.25, speed * (dur / slot) * 1.02)
    a = int(start * SR)
    track[a : a + len(audio)] += audio
    flag = "  OVER" if dur > slot else ""
    print(f"{start:7.2f} +{dur:5.2f}s (slot {slot:5.2f}) x{speed:.2f}{flag}  {text[:60]}")
    timings.append({"start": start, "end": round(start + dur, 3), "text": text})

sf.write(f"voice-{VOICE}.wav", track, SR)
json.dump(timings, open(f"timings-{VOICE}.json", "w"), indent=1)
