# MINUTA "Launching soon" teaser

`../social/minuta-teaser-coming-soon.mp4`: 41 s, 1920×1080, 30 fps, H.264 + AAC. Light scenes only; the soundtrack is original and synthesized by `synth.cjs`.

To re-render:

```sh
cd brand/teaser
python3 -m http.server 4020 &        # fonts load over http
node synth.cjs                        # writes music-dry.wav
ffmpeg -i music-dry.wav -af "aecho=0.8:0.6:90|170|260:0.32|0.22|0.14,highpass=f=35,lowpass=f=12000,loudnorm=I=-17:TP=-1.5:LRA=11" music.wav
node render.cjs                       # writes minuta-teaser.mp4 (Playwright + ffmpeg)
```

`teaser.html` holds the whole timeline: `window.render(t)` draws the frame for time `t` in seconds. Fonts: Plus Jakarta Sans, Geist and Geist Mono (SIL Open Font License).
