import json, re

T = json.load(open("timings-af_heart.json"))
MAX = 50


def chunks(text):
    parts = [p.strip() for p in re.split(r"(?<=[.,:;])\s+", text) if p.strip()]
    out = []
    for p in parts:
        # merge short clauses into the previous chunk when they fit
        if out and len(out[-1]) + 1 + len(p) <= MAX and not out[-1].endswith("."):
            out[-1] += " " + p
            continue
        while len(p) > MAX:
            words, line = p.split(), ""
            target = len(p) / -(-len(p) // MAX)
            while words and len(line) + len(words[0]) + 1 <= max(target, 1) + 6:
                line = (line + " " + words.pop(0)).strip()
            out.append(line)
            p = " ".join(words)
        if p:
            out.append(p)
    return out


cues = []
for i, t in enumerate(T):
    nxt = T[i + 1]["start"] if i + 1 < len(T) else 244.0
    end = min(t["end"] + 0.35, nxt - 0.05)
    cs = chunks(t["text"])
    total = sum(len(c) for c in cs)
    a = t["start"]
    for c in cs:
        b = a + (end - t["start"]) * len(c) / total
        cues.append((a, b, c))
        a = b


def ts(s, sep):
    h, m = int(s // 3600), int(s % 3600 // 60)
    return f"{h:02d}:{m:02d}:{s % 60:06.3f}".replace(".", sep) if sep == "," else f"{h}:{m:02d}:{s % 60:05.2f}"


with open("minuta-pitch-demo.en.srt", "w") as f:
    for n, (a, b, c) in enumerate(cues, 1):
        f.write(f"{n}\n{ts(a, ',')} --> {ts(b, ',')}\n{c}\n\n")

INK = "&H1A2E1A1F"  # ink #1F1A2E, ~90% opaque box
with open("subs.ass", "w") as f:
    f.write(f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Plus Jakarta Sans,40,&H00FFFFFF,&H00FFFFFF,{INK},{INK},0,0,0,0,100,100,0,0,3,13,0,2,80,80,128,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""")
    for a, b, c in cues:
        f.write(f"Dialogue: 0,{ts(a, '.')},{ts(b, '.')},Sub,,0,0,0,,{{\\fad(120,120)}}{c}\n")

print(len(cues), "cues; longest", max(len(c) for *_, c in cues))
for a, b, c in cues[:12]:
    print(f"{a:6.2f}-{b:6.2f} {c}")
