// Original soundtrack for the MINUTA pitch + walkthrough, timed to the edit.
const fs = require('fs');
const chapters = JSON.parse(fs.readFileSync('rec/chapters.json'));
const SR = 44100, X1 = 30.9, WALK = 204.27, X2 = X1 + WALK - 0.6, DUR = X2 + 9.5, N = Math.ceil(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const n = (s) => { const [, a, o] = s.match(/^([A-G]b?)(\d)$/); return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, Bb: 10 }[a] + 12 * (+o + 1); };
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const add = (i, l, r) => { if (i >= 0 && i < N) { L[i] += l; R[i] += r; } };
const C = {
  F: ['F3', 'A3', 'C4', 'E4', 'G4'], Dm: ['D3', 'F3', 'A3', 'C4', 'E4'], Am: ['A2', 'E3', 'G3', 'C4', 'E4'], Bb: ['Bb2', 'F3', 'A3', 'D4', 'E4'],
  C: ['C3', 'G3', 'A3', 'D4', 'E4'], Gm: ['G2', 'F3', 'Bb3', 'D4', 'A4'], Fend: ['F2', 'C3', 'A3', 'E4', 'G4', 'C5'],
};
for (const k in C) C[k] = C[k].map(n);
function pad(chord, a, b, vol) {
  chord.forEach((m, vi) => {
    const f = hz(m), pan = 0.5 + (vi - chord.length / 2) * 0.12;
    for (let i = Math.max(0, Math.floor(a * SR)); i < Math.min(N, b * SR); i++) {
      const t = i / SR, env = Math.min(1, (t - a) / 1.2) * Math.min(1, (b - t) / 1.4); if (env <= 0) continue;
      const s = Math.sin(2 * Math.PI * f * t) + 0.6 * Math.sin(2 * Math.PI * f * 1.003 * t + 1) + 0.12 * Math.sin(4 * Math.PI * f * t);
      const v = vol * env * (1 + 0.08 * Math.sin(2 * Math.PI * (0.13 + vi * 0.03) * t)) * s; add(i, v * (1 - pan) * 1.4, v * pan * 1.4);
    }
  });
  const f = hz(chord[0] - 12);
  for (let i = Math.max(0, Math.floor(a * SR)); i < Math.min(N, b * SR); i++) { const t = i / SR, env = Math.min(1, (t - a) / 1) * Math.min(1, (b - t) / 1.2); if (env > 0) { const v = vol * 2.6 * env * Math.sin(2 * Math.PI * f * t); add(i, v, v); } }
}
function bell(t0, m, vol, pan = 0.5, decay = 2) {
  const f = hz(m);
  for (let i = Math.floor(t0 * SR); i < Math.min(N, (t0 + decay * 2.5) * SR); i++) {
    const t = i / SR - t0, e = Math.exp(-t / (decay * 0.45)) * Math.min(1, t / 0.004);
    const s = Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2.756 * t) * Math.exp(-t * 3) + 0.2 * Math.sin(8 * Math.PI * f * t) * Math.exp(-t * 6);
    add(i, vol * e * s * (1 - pan) * 2, vol * e * s * pan * 2);
  }
}
// Pitch section: one chord per scene, chime on each cut
const P = [[0, 5.2, 'F'], [5.2, 10.4, 'Dm'], [10.4, 15.0, 'Bb'], [15.0, 23.8, 'C'], [23.8, 28.6, 'F'], [28.6, X1 + 0.4, 'Gm']];
P.forEach(([a, b, c], k) => { pad(C[c], a - 0.5, b + 1.2, 0.018); if (k) { bell(a, C[c][4] + 12, 0.04, 0.4); bell(a + 0.09, C[c][3] + 12, 0.025, 0.6); } });
for (let t = 15.0, k = 0; t < 28.4; t += 0.3, k++) { const c = P.find(([a, b]) => t >= a && t < b)[2]; const ch = C[c]; const fade = Math.min(1, (t - 15) / 2) * Math.min(1, (28.4 - t) / 1.2); bell(t, ch[[2, 3, 4, 3, 1, 3, 4, 2][k % 8]] + 12, 0.014 * fade, k % 2 ? 0.3 : 0.7, 0.9); }
// Swell into the demo
let lp = 0; for (let i = Math.floor(28.9 * SR); i < (X1 + 0.15) * SR; i++) { const t = i / SR, k = (t - 28.9) / (X1 + 0.15 - 28.9); lp += (0.004 + 0.05 * k * k) * ((rnd() * 2 - 1) - lp); const v = lp * 0.4 * k * k; add(i, v, v * 0.9); }
// Walkthrough bed: calm four-chord loop, sparse arpeggio, chime at each chapter
const LOOP = ['F', 'Dm', 'Bb', 'C'], CH = 4.8;
for (let a = X1, k = 0; a < X2 + 0.6; a += CH, k++) pad(C[LOOP[k % 4]], a - 0.4, Math.min(a + CH + 1.0, X2 + 1.5), 0.012);
for (let t = X1 + 2, k = 0; t < X2 - 1; t += 0.6, k++) { const c = LOOP[Math.floor((t - X1) / CH) % 4]; const fade = Math.min(1, (t - X1 - 2) / 4) * Math.min(1, (X2 - 1 - t) / 3); bell(t, C[c][[2, 4, 3, 1][k % 4]] + 12, 0.008 * fade, k % 2 ? 0.35 : 0.65, 1.1); }
chapters.filter(([name]) => name !== 'landing' && name !== 'end').forEach(([, at]) => { const t = X1 + at; const c = LOOP[Math.floor((t - X1) / CH) % 4]; bell(t, C[c][4] + 12, 0.03, 0.4, 2.4); bell(t + 0.1, C[c][2] + 24, 0.016, 0.6, 2); });
// Outro bloom
pad(C.Fend, X2 - 0.3, DUR + 1, 0.016);
for (let i = Math.floor(X2 * SR); i < Math.min(N, (X2 + 3.5) * SR); i++) { const t = i / SR - X2; const v = 0.12 * Math.exp(-t * 1.6) * Math.sin(2 * Math.PI * (52 + 30 * Math.exp(-t * 6)) * t); add(i, v, v); }
C.Fend.slice(2).forEach((m, k) => bell(X2 + k * 0.05, m + 12, 0.035, 0.3 + k * 0.1, 3));
// Fades, normalise, write WAV
let peak = 0; for (let i = 0; i < N; i++) { const t = i / SR, g = Math.min(1, t / 0.3) * Math.min(1, (DUR - t) / 2.5); L[i] *= g; R[i] *= g; peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round((L[i] / peak) * 0.9 * 32767), 44 + i * 4); buf.writeInt16LE(Math.round((R[i] / peak) * 0.9 * 32767), 46 + i * 4); }
fs.writeFileSync('music2-dry.wav', buf); console.log('duration', DUR.toFixed(2), 'X1', X1, 'X2', X2.toFixed(2));
