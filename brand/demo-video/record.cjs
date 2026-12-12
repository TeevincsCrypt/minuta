// Records the MINUTA walkthrough from the live demo: screencast frames + timestamps, a drawn cursor,
// burned-in captions, and "speed" markers used later to fast-forward AI wait times.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const B = process.env.BASE || 'https://useminuta.netlify.app';
const OUT = path.join(__dirname, 'rec');
const AUDIO = '/tmp/claude-0/s/534325606969/scratchpad/audio/speech48.wav';
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT + '/frames', { recursive: true });

const OVERLAY = () => {
  const css = `
  #__cur{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;transform:translate(-3px,-2px);filter:drop-shadow(0 3px 6px rgb(40 0 80/.35));transition:none}
  #__rip{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid rgb(92 4 152/.55);z-index:2147483646;pointer-events:none;opacity:0}
  #nl-badge-frame{display:none!important}
  #__cap{position:fixed;left:50%;bottom:30px;transform:translateX(-50%);z-index:2147483645;pointer-events:none;display:flex;align-items:center;gap:14px;white-space:nowrap;font-family:var(--font-jakarta),system-ui,sans-serif;background:rgb(255 255 255/.97);border:1px solid #e7def1;box-shadow:0 18px 40px -16px rgb(60 20 110/.45);padding:10px 22px 10px 10px;border-radius:999px;transition:opacity .35s}
  #__cap.nok{padding-left:22px}
  #__cap.top{bottom:auto;top:78px}
  #__cap .k{font:600 11px/1 var(--font-geist-mono),monospace;letter-spacing:.16em;text-transform:uppercase;color:#fff;background:#5c0498;padding:9px 12px;border-radius:999px}
  #__cap .t{font-weight:700;font-size:20px;letter-spacing:-.01em;color:#1b1126}
  #__cap .t .ff{color:#5c0498}`;
  const mount = () => {
    if (document.getElementById('__cur')) return;
    const st = document.createElement('style'); st.textContent = css; document.documentElement.appendChild(st);
    const c = document.createElement('div'); c.id = '__cur';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2.5l15.5 9.2-7 1.6-3.6 6.6z" fill="#1b1126" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const r = document.createElement('div'); r.id = '__rip';
    const cap = document.createElement('div'); cap.id = '__cap'; cap.style.opacity = 0;
    document.documentElement.append(c, r, cap);
    const pos = JSON.parse(sessionStorage.getItem('__pos') || '[800,450]');
    c.style.left = pos[0] + 'px'; c.style.top = pos[1] + 'px';
    window.addEventListener('mousemove', (e) => { c.style.left = e.clientX + 'px'; c.style.top = e.clientY + 'px'; sessionStorage.setItem('__pos', JSON.stringify([e.clientX, e.clientY])); }, true);
    window.addEventListener('mousedown', (e) => { r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; r.animate([{ opacity: 1, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(1.4)' }], { duration: 500, easing: 'ease-out' }); }, true);
    window.__cap = (k, t, where) => {
      sessionStorage.setItem('__capv', JSON.stringify([k, t, where]));
      if (!t) { cap.style.opacity = 0; return; }
      cap.className = (where === 'top' ? 'top ' : '') + (k ? '' : 'nok');
      cap.innerHTML = (k ? `<span class="k">${k}</span>` : '') + `<span class="t">${t}</span>`;
      cap.style.opacity = 1;
    };
    const saved = JSON.parse(sessionStorage.getItem('__capv') || 'null');
    if (saved) window.__cap(...saved);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
};

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${AUDIO}`, '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2, permissions: ['microphone'], colorScheme: 'light' });
  await ctx.addInitScript(OVERLAY);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  let n = 0;
  cdp.on('Page.screencastFrame', async (f) => {
    const file = `frames/${String(n++).padStart(6, '0')}.jpg`;
    fs.writeFileSync(path.join(OUT, file), Buffer.from(f.data, 'base64'));
    frames.push({ file, ts: f.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });

  const marks = [];
  const now = () => Date.now() / 1000;
  const speed = (s) => marks.push({ ts: now(), speed: s });
  const wait = (ms) => page.waitForTimeout(ms);
  const cap = async (k, t, where) => { await page.evaluate(([k, t, w]) => window.__cap && window.__cap(k, t, w), [k, t, where]).catch(() => {}); };
  let mouse = [800, 450];
  async function moveTo(target, { dx = 0, dy = 0, steps = 28 } = {}) {
    const loc = typeof target === 'string' ? page.locator(target).first() : target;
    await loc.waitFor({ state: 'visible', timeout: 60000 });
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    const x = b.x + b.width / 2 + dx, y = b.y + b.height / 2 + dy;
    for (let i = 1; i <= steps; i++) { const k = i / steps, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; await page.mouse.move(mouse[0] + (x - mouse[0]) * e, mouse[1] + (y - mouse[1]) * e); await wait(12); }
    mouse = [x, y];
  }
  async function click(target, opts) { await moveTo(target, opts); await wait(180); await page.mouse.down(); await wait(70); await page.mouse.up(); await wait(350); }
  async function scrollBy(dy, ms = 1400) { const steps = Math.round(ms / 16); for (let i = 0; i < steps; i++) { const k = (i + 0.5) / steps; await page.mouse.wheel(0, (dy / steps) * (Math.sin(Math.PI * k) * Math.PI / 2)); await wait(16); } await wait(200); }
  const scrollTop = () => page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  async function type(target, text, delay = 38) { await click(target); await page.keyboard.type(text, { delay }); }
  const chapter = (name) => { marks.push({ ts: now(), chapter: name }); console.log(`[${new Date().toISOString().slice(11, 19)}] ${name}`); };

  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  const t0 = now();
  try {
    // 1. Landing → demo
    chapter('landing');
    await page.goto(B + '/', { waitUntil: 'networkidle' });
    await wait(600);
    await cap('', 'useminuta.netlify.app: the demo is open to everyone, no sign-up');
    await wait(2200);
    await click(page.getByRole('button', { name: /Explore the demo/i }).first());
    await page.waitForURL(/\/app/, { timeout: 60000 });
    await page.waitForLoadState('networkidle');
    await cap('01 · Overview', 'A private demo workspace: six real meetings, already analysed');
    await wait(1800);
    await moveTo(page.getByRole('link', { name: /Follow-through/ }));
    await wait(700);
    await moveTo(page.getByRole('link', { name: /Overdue/ }).first());
    await wait(700);
    await scrollBy(560, 1600);
    await cap('01 · Overview', 'Every day starts with what’s due, what’s overdue and what keeps coming back');
    await wait(2600);
    await scrollTop(); await wait(900);

    // 2. Meeting intelligence
    chapter('meeting');
    await click(page.getByRole('link', { name: /Open a meeting and read its transcript/ }));
    await page.waitForLoadState('networkidle'); await wait(800);
    await cap('02 · Meeting intelligence', 'AI summary, decisions and commitments, each backed by the exact words said');
    await wait(2200);
    await scrollBy(520, 1800); await wait(1600);
    await scrollBy(520, 1800); await wait(1600);
    await cap('02 · Meeting intelligence', 'Promises are highlighted right inside the transcript');
    await scrollBy(700, 2200); await wait(2000);
    await scrollBy(600, 2000); await wait(1400);

    // 3. Commitments
    chapter('commitments');
    await click(page.getByRole('link', { name: 'Commitments', exact: false }).first());
    await page.waitForLoadState('networkidle'); await wait(700);
    await cap('03 · Commitments', 'Every promise: owner, due date, source meeting and status');
    await wait(2200);
    await click(page.getByText('Finish the landing page redesign').first());
    await wait(1200);
    await cap('03 · Commitments', 'Its full history: the deadline has moved twice, across three meetings', 'top');
    const sheet = page.locator('[role="dialog"]').last();
    await wait(1800);
    await sheet.hover(); await page.mouse.wheel(0, 400); await wait(2200);
    await page.keyboard.press('Escape'); await wait(700);
    await click(page.getByRole('tab', { name: /Overdue/ }));
    await wait(900);
    await click(page.getByText('Deliver the final campaign assets').first());
    await wait(1000);
    await cap('03 · Commitments', 'Close the loop with evidence', 'top');
    const ev = page.locator('[role="dialog"] textarea, [role="dialog"] input[placeholder*="evidence" i]').first();
    await type(ev, 'Assets shared in #campaign on Thursday');
    await wait(400);
    await click(page.getByRole('button', { name: /Mark fulfilled/ }));
    await wait(1600);
    await page.keyboard.press('Escape'); await wait(600);
    await cap('', '');

    // 4. Add a meeting → analysis → review
    chapter('analyze');
    await page.goto(B + '/app/meetings/new?sample=1', { waitUntil: 'networkidle' });
    await wait(700);
    await cap('04 · Add a meeting', 'Paste a transcript, upload a file or recording, or record the call');
    await wait(2200);
    const sampleBtn = page.getByRole('button', { name: /Load sample follow-up/ });
    if (await sampleBtn.isVisible().catch(() => false)) { await click(sampleBtn); await wait(900); }
    await scrollBy(420, 1400); await wait(1400);
    await click(page.getByRole('button', { name: /Save & analyse/ }));
    await cap('04 · Add a meeting', 'Claude reads it through Netlify AI Gateway <span class="ff">· sped up</span>');
    speed(8);
    await page.waitForURL(/\/app\/meetings\/[0-9a-f-]{36}/, { timeout: 120000 });
    await page.getByRole('heading', { name: 'Review the AI analysis' }).waitFor({ timeout: 120000 });
    speed(1);
    await wait(1600);
    await cap('04 · Review', 'It links the new conversation to promises from earlier meetings', 'top');
    await moveTo(page.getByText('Updates to earlier commitments').first());
    await wait(1400);
    await scrollBy(380, 1600); await wait(2200);
    await scrollBy(420, 1600); await wait(1600);
    await cap('04 · Review', 'Nothing is saved until a person approves it', 'top');
    await scrollBy(700, 1800); await wait(1400);
    await click(page.getByRole('button', { name: /Apply to workspace/ }));
    await wait(2800);
    await cap('04 · Review', 'Applied: the landing page is done, the CRM deadline moved again', 'top');
    await scrollTop(); await wait(2600);

    // 5. Record a call
    chapter('record');
    await page.goto(B + '/app/meetings/new', { waitUntil: 'networkidle' });
    await wait(500);
    await click(page.getByRole('tab', { name: /Record call/ }));
    await cap('05 · Record a call', 'Record the call in your browser: microphone, plus the meeting tab in Chrome');
    await wait(2000);
    const tabBox = page.getByLabel(/Include audio from a browser tab/);
    if (await tabBox.count()) { await click(tabBox); }
    await click(page.getByLabel(/Everyone on the call knows/));
    await wait(500);
    await click(page.getByRole('button', { name: /Start recording/ }));
    await page.getByText('Recording', { exact: true }).waitFor({ timeout: 20000 });
    await wait(2500);
    await cap('05 · Record a call', 'The transcript builds every minute while you talk <span class="ff">· sped up</span>');
    speed(6);
    await page.waitForFunction(() => /1\/1 parts? transcribed/.test(document.body.innerText), null, { timeout: 150000 });
    speed(1);
    await wait(800);
    await cap('05 · Record a call', 'Real transcription, with speaker names');
    await wait(3600);
    await click(page.getByRole('button', { name: /End call/ }));
    await page.getByText('Call recorded').waitFor({ timeout: 90000 }).catch(() => {});
    await wait(2200);
    await cap('', '');

    // 6. AI Memory
    chapter('memory');
    await page.goto(B + '/app/memory', { waitUntil: 'networkidle' });
    await wait(600);
    await cap('06 · AI Memory', 'Ask anything about your meetings');
    await wait(1600);
    await click(page.getByRole('button', { name: 'What did we promise the client?' }));
    await cap('06 · AI Memory', 'Answers come only from your records <span class="ff">· sped up</span>');
    speed(4);
    await page.getByText('Searching your meeting history').waitFor({ timeout: 10000 }).catch(() => {});
    await page.getByText('Searching your meeting history').waitFor({ state: 'detached', timeout: 90000 }).catch(() => {});
    await wait(800);
    speed(1);
    await cap('06 · AI Memory', 'Every claim cites a numbered source you can open');
    await wait(3200);
    await scrollBy(300, 1200); await wait(2600);

    // 7. Graph
    chapter('graph');
    await click(page.getByRole('link', { name: 'Commitment Graph' }).first());
    await page.waitForLoadState('networkidle'); await wait(1200);
    await cap('07 · Commitment Graph', 'How people, meetings, decisions and promises connect');
    await wait(1600);
    const flow = page.locator('.react-flow__pane').first();
    await moveTo(flow);
    for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -120); await wait(140); }
    await wait(800);
    await page.mouse.down(); for (let i = 0; i < 30; i++) { await page.mouse.move(mouse[0] - i * 6, mouse[1] - i * 2); await wait(16); } await page.mouse.up();
    mouse = [mouse[0] - 180, mouse[1] - 60];
    await wait(1800);
    await click(page.getByRole('button', { name: 'Fit View' }));
    await wait(1600);

    // 8. Briefing
    chapter('briefing');
    await click(page.getByRole('link', { name: 'Overview' }).first());
    await page.goto(B + '/app/briefings/new', { waitUntil: 'networkidle' });
    await wait(600);
    await cap('08 · Briefings', 'Walk into the next meeting prepared');
    await type(page.locator('#bt'), 'Website redesign weekly');
    await click(page.getByRole('button', { name: /Sarah Chen/ }));
    await click(page.getByRole('button', { name: /Marcus Bell/ }));
    await click(page.getByRole('button', { name: /^Prepare briefing$/ }).last());
    await cap('08 · Briefings', 'Outstanding commitments, past decisions and a suggested agenda <span class="ff">· sped up</span>');
    speed(6);
    await page.waitForURL(/\/app\/briefings\/[0-9a-f-]{36}/, { timeout: 120000 });
    await page.waitForLoadState('networkidle');
    await wait(1500);
    speed(1);
    await cap('08 · Briefings', 'Every item links back to where it came from');
    await wait(2200);
    await scrollBy(500, 1800); await wait(1800);
    await scrollBy(500, 1800); await wait(1800);

    // 9. Reports
    chapter('reports');
    await click(page.getByRole('link', { name: 'Reports' }).first());
    await page.waitForLoadState('networkidle'); await wait(800);
    await cap('09 · Reports', 'Follow-through by person and project: observations, not verdicts');
    await wait(2400);
    await scrollBy(420, 1600); await wait(2400);
    await scrollTop(); await wait(1000);
    await click(page.getByRole('link', { name: 'Overview' }).first());
    await page.waitForLoadState('networkidle');
    await cap('', 'Your own workspace is one sign-up away');
    await wait(2600);
    chapter('end');
  } catch (e) {
    console.error('FAILED:', e.message);
    await page.screenshot({ path: path.join(OUT, 'failure.png') });
    process.exitCode = 1;
  } finally {
    await cdp.send('Page.stopScreencast').catch(() => {});
    await wait(300);
    fs.writeFileSync(path.join(OUT, 'timeline.json'), JSON.stringify({ t0, tEnd: now(), frames, marks }, null, 1));
    console.log(`frames=${frames.length} realtime=${(now() - t0).toFixed(1)}s`);
    await browser.close();
  }
})();
