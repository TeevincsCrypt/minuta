// Original ambient soundtrack for the MINUTA teaser, synthesized from scratch.
const fs = require('fs');
const SR = 44100, DUR = 41, N = SR * DUR;
const L = new Float32Array(N), R = new Float32Array(N);
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const n = (s) => { const [, name, oct] = s.match(/^([A-G]b?)(\d)$/); return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, Bb: 10, Eb: 3, Ab: 8 }[name] + 12 * (+oct + 1); };
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const CUTS = [0, 3.6, 7.3, 12.2, 16.4, 21.6, 26.4, 31.4, 35.0, 41];
const CHORDS = [
  ['F3', 'A3', 'C4', 'E4', 'G4'], ['D3', 'F3', 'A3', 'C4', 'E4'], ['A2', 'E3', 'G3', 'C4', 'E4'], ['Bb2', 'F3', 'A3', 'D4', 'E4'],
  ['C3', 'G3', 'A3', 'D4', 'E4'], ['F3', 'A3', 'C4', 'E4', 'G4'], ['D3', 'F3', 'A3', 'C4', 'E4'], ['G2', 'F3', 'Bb3', 'D4', 'A4'], ['F2', 'C3', 'A3', 'E4', 'G4', 'C5'],
].map((c) => c.map(n));

function add(i, l, r) { if (i >= 0 && i < N) { L[i] += l; R[i] += r; } }

// Pad: detuned sines with soft harmonics, slow swells, crossfading between chords
CHORDS.forEach((chord, ci) => {
  const a = CUTS[ci] - 0.6, b = CUTS[ci + 1] + 1.4;
  chord.forEach((m, vi) => {
    const f = hz(m), pan = 0.5 + (vi - chord.length / 2) * 0.12;
    for (let i = Math.max(0, Math.floor(a * SR)); i < Math.min(N, b * SR); i++) {
      const t = i / SR, env = Math.min(1, (t - a) / 1.3) * Math.min(1, (b - t) / 1.6);
      if (env <= 0) continue;
      const lfo = 1 + 0.08 * Math.sin(2 * Math.PI * (0.13 + vi * 0.03) * t);
      const s = Math.sin(2 * Math.PI * f * t) + 0.6 * Math.sin(2 * Math.PI * f * 1.003 * t + 1) + 0.12 * Math.sin(2 * Math.PI * f * 2 * t) + 0.05 * Math.sin(2 * Math.PI * f * 3 * t);
      const v = 0.018 * env * lfo * s;
      add(i, v * (1 - pan) * 1.4, v * pan * 1.4);
    }
  });
  // Sub bass on the root
  const f = hz(chord[0] - 12);
  for (let i = Math.max(0, Math.floor(a * SR)); i < Math.min(N, b * SR); i++) {
    const t = i / SR, env = Math.min(1, (t - a) / 1.0) * Math.min(1, (b - t) / 1.2);
    if (env > 0) { const v = 0.05 * env * Math.sin(2 * Math.PI * f * t); add(i, v, v); }
  }
});

// Bell: a struck tone with an inharmonic partial
function bell(t0, m, vol = 0.06, pan = 0.5, decay = 2.2) {
  const f = hz(m);
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + decay * 2.5) * SR); i++) {
    const t = i / SR - t0, e = Math.exp(-t / (decay * 0.45)) * Math.min(1, t / 0.004);
    const s = Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2.756 * t) * Math.exp(-t * 3) + 0.2 * Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-t * 6);
    add(i, vol * e * s * (1 - pan) * 2, vol * e * s * pan * 2);
  }
}
CUTS.slice(1, 8).forEach((c, k) => { const ch = CHORDS[k + 1]; bell(c, ch[ch.length - 1] + 12, 0.045, 0.35 + 0.3 * (k % 2)); bell(c + 0.09, ch[ch.length - 2] + 12, 0.03, 0.6 - 0.2 * (k % 2)); });

// Arpeggio under the product scenes
for (let t = 16.4, k = 0; t < 31.3; t += 0.3, k++) {
  const ci = CUTS.findIndex((c, i) => t >= c && t < CUTS[i + 1]);
  const ch = CHORDS[ci]; const seq = [2, 3, 4, 3, 1, 3, 4, 2];
  const fade = Math.min(1, (t - 16.4) / 2) * Math.min(1, (31.3 - t) / 1.5);
  bell(t, ch[seq[k % 8] % ch.length] + 12, 0.016 * fade * (k % 2 ? 0.75 : 1), k % 2 ? 0.3 : 0.7, 0.9);
}

// Typing ticks while the transcript is typed
for (const [a, b] of [[17.1, 18.1], [18.3, 19.5]]) for (let t = a; t < b; t += 0.045 + rnd() * 0.035) {
  const s0 = Math.floor(t * SR); const vol = 0.05 + rnd() * 0.03;
  for (let j = 0; j < 260; j++) { const v = (rnd() * 2 - 1) * vol * Math.exp(-j / 40); add(s0 + j, v * 0.8, v); }
}

// Swell into the reveal: filtered noise with a rising cutoff
let lp = 0;
for (let i = Math.floor(32.6 * SR); i < 35.05 * SR; i++) {
  const t = i / SR, k = (t - 32.6) / 2.45, cut = 0.004 + 0.06 * k * k;
  lp += cut * ((rnd() * 2 - 1) - lp);
  const v = lp * 0.5 * k * k * (t > 34.95 ? (35.05 - t) / 0.1 : 1); add(i, v, v * 0.9);
}
// Reveal: soft low boom and a bright chord
for (let i = Math.floor(35 * SR); i < Math.min(N, 38.5 * SR); i++) { const t = i / SR - 35; const v = 0.16 * Math.exp(-t * 1.6) * Math.sin(2 * Math.PI * (52 + 30 * Math.exp(-t * 6)) * t); add(i, v, v); }
CHORDS[8].slice(2).forEach((m, k) => bell(35 + k * 0.05, m + 12, 0.04, 0.3 + k * 0.1, 3.2));

// Fade out and write 16-bit stereo WAV
let peak = 0; for (let i = 0; i < N; i++) { const t = i / SR; const g = Math.min(1, t / 0.3) * Math.min(1, (DUR - t) / 2.2); L[i] *= g; R[i] *= g; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round((L[i] / peak) * 0.9 * 32767), 44 + i * 4); buf.writeInt16LE(Math.round((R[i] / peak) * 0.9 * 32767), 46 + i * 4); }
fs.writeFileSync('music-dry.wav', buf);
console.log('peak', peak.toFixed(3));
