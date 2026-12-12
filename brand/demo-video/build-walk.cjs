const fs = require('fs');
const { execFileSync } = require('child_process');
const T = JSON.parse(fs.readFileSync('rec/timeline.json'));
const speeds = T.marks.filter((m) => m.speed).sort((a, b) => a.ts - b.ts);
const speedAt = (t) => { let s = 1; for (const m of speeds) if (m.ts <= t) s = m.speed; return s; };
// Output time for a source interval, integrating 1/speed over its pieces
function outDur(a, b) {
  const cuts = [a, ...speeds.map((m) => m.ts).filter((t) => t > a && t < b), b];
  let d = 0; for (let i = 0; i < cuts.length - 1; i++) d += (cuts[i + 1] - cuts[i]) / speedAt(cuts[i]); return d;
}
const F = T.frames;
let list = '', total = 0;
const chapters = [];
for (let i = 0; i < F.length; i++) {
  const a = F[i].ts, b = i + 1 < F.length ? F[i + 1].ts : T.tEnd;
  const d = outDur(a, b);
  list += `file '${F[i].file}'\nduration ${d.toFixed(5)}\n`;
  total += d;
}
list += `file '${F[F.length - 1].file}'\n`;
for (const m of T.marks.filter((m) => m.chapter)) chapters.push([m.chapter, +outDur(F[0].ts, m.ts).toFixed(2)]);
fs.writeFileSync('rec/list.txt', list);
fs.writeFileSync('rec/chapters.json', JSON.stringify(chapters));
console.log('walkthrough length', total.toFixed(1), 's'); console.log(chapters.map((c) => c.join(' @ ')).join('\n'));
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', 'rec/list.txt', '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', 'walk.mp4'], { stdio: 'inherit' });
