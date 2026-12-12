const { chromium } = require('playwright');
const { spawn } = require('child_process');
const FPS = 30;
async function seg(page, a, b, out) {
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < Math.round((b - a) * FPS); f++) { await page.evaluate((t) => window.render(t), a + f / FPS); const png = await page.screenshot({ type: 'png' }); if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r)); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
}
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  await p.goto('http://localhost:4021/pitch.html'); await p.waitForFunction(() => window.ready);
  await seg(p, 0, 31.5, 'pitch.mp4');
  await seg(p, 40, 49.5, 'outro.mp4');
  await b.close(); console.log('rendered');
})();
