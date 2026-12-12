# MINUTA pitch + walkthrough video

`../social/minuta-pitch-demo.mp4`: 4:04, 1920×1080, 30 fps. A 31-second pitch, a live walkthrough recorded from https://useminuta.netlify.app with real AI (only waiting time is sped up, and is labelled on screen), and an outro. The soundtrack is original (`synth2.cjs`).

Chapters: 0:00 Pitch · 0:31 Open the demo · 0:47 Meeting intelligence · 1:15 Commitments · 1:39 Add a meeting & review · 2:17 Record a call · 2:48 AI Memory · 3:02 Commitment Graph · 3:15 Briefings · 3:39 Reports · 3:55 Outro

To rebuild (fonts are in `../teaser/`; copy the `.woff2` files next to `pitch.html`):

```sh
node record.cjs          # drives the live demo, writes rec/ (frames, timeline, speed markers)
node build-walk.cjs      # applies the speed-ups, writes walk.mp4 and rec/chapters.json
python3 -m http.server 4021 & node render-pitch.cjs   # pitch.mp4 + outro.mp4
node synth2.cjs && ffmpeg -i music2-dry.wav -af "aecho=0.8:0.6:90|170|260:0.32|0.22|0.14,highpass=f=35,lowpass=f=12000,loudnorm=I=-18:TP=-1.5:LRA=11" music2.wav
ffmpeg -i pitch.mp4 -i walk.mp4 -i outro.mp4 -i music2.wav -filter_complex "[0:v]settb=AVTB,fps=30[a];[1:v]settb=AVTB,fps=30[b];[2:v]settb=AVTB,fps=30[c];[a][b]xfade=transition=fade:duration=0.6:offset=30.9[ab];[ab][c]xfade=transition=fade:duration=0.6:offset=<30.9+walk-0.6>,format=yuv420p[v]" -map "[v]" -map 3:a -c:v libx264 -crf 19 -c:a aac -b:a 192k -shortest -movflags +faststart minuta-pitch-demo.mp4
```
