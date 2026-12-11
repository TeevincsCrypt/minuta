// Renders the MINUTA social assets (X/Twitter profile picture and header) with Playwright.
// Usage: node brand/social/render.cjs   → writes PNGs next to this file.
const { chromium } = require("playwright");
const path = require("path");

const HAND = "M70 87V64.5a3.5 3.5 0 0 1 7 0V81a3.5 3.5 0 0 1 7 0a3.5 3.5 0 0 1 7 0a3.5 3.5 0 0 1 7 0V98q0 7.5-7.5 7.5H81q-5 0-9-3.5L58.5 88.5q-3-3.5-.5-7q3-3.2 6.5-.5Z";
const DOTS = [[40, 46.5], [55, 46.5], [70, 46.5], [85, 46.5], [40, 61.5], [55, 61.5], [85, 61.5], [40, 78]];
let maskId = 0;
function mark(size, color) {
  const id = `m${maskId++}`;
  return `<svg width="${size}" height="${size}" viewBox="20 14 92 92" fill="${color}">
    <mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="140" height="130">
      <rect width="140" height="130" fill="#fff"/>
      <path d="${HAND}" fill="#000" stroke="#000" stroke-width="5" stroke-linejoin="round"/>
      <rect x="54" y="19" width="5" height="8" fill="#000"/><rect x="83.5" y="19" width="5" height="8" fill="#000"/>
    </mask>
    <g mask="url(#${id})">
      <rect x="34.5" y="23.2" width="61.6" height="67" rx="6.5" fill="none" stroke="${color}" stroke-width="4.6"/>
      <rect x="32.2" y="35.8" width="66" height="4.6"/>
      ${DOTS.map(([x, y]) => `<rect x="${x}" y="${y}" width="7" height="7" rx="1.6"/>`).join("")}
    </g>
    <rect x="48" y="15" width="6" height="16.5" rx="3"/><rect x="77.5" y="15" width="6" height="16.5" rx="3"/>
    <path d="${HAND}"/>
  </svg>`;
}

const base = `
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=block" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; }
  body { font-family: "Plus Jakarta Sans", sans-serif; -webkit-font-smoothing: antialiased; }
  .clay {
    background:
      radial-gradient(120% 90% at 28% 18%, rgb(255 255 255 / 0.5), transparent 42%),
      radial-gradient(90% 90% at 80% 95%, rgb(40 0 80 / 0.35), transparent 60%),
      linear-gradient(150deg, #9b4ae0 0%, #6d10b5 45%, #4a027d 100%);
    box-shadow: inset 0 -14px 30px rgb(30 0 60 / 0.35), inset 0 10px 20px rgb(255 255 255 / 0.25), 0 40px 70px -24px rgb(74 2 125 / 0.6);
  }
  .clay-soft {
    background: radial-gradient(120% 90% at 28% 18%, rgb(255 255 255 / 0.85), transparent 45%), linear-gradient(150deg, #f3e6ff 0%, #dcc0f7 60%, #c49ef0 100%);
    box-shadow: inset 0 -6px 14px rgb(92 4 152 / 0.18), inset 0 6px 12px rgb(255 255 255 / 0.6), 0 24px 40px -18px rgb(92 4 152 / 0.45);
  }
</style>`;

// Profile picture: shown as a circle, so the mark sits well inside the circle's safe area.
const profile = `${base}
<body style="width:800px;height:800px">
  <div class="clay" style="width:800px;height:800px;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 -40px 80px rgb(30 0 60 / 0.35), inset 0 30px 60px rgb(255 255 255 / 0.22)">
    <div style="filter:drop-shadow(0 14px 22px rgb(40 0 80 / 0.4));margin-top:8px">${mark(440, "#ffffff")}</div>
  </div>
</body>`;

const sparkle = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 100 100" style="filter:drop-shadow(0 18px 24px rgb(92 4 152 / 0.35))">
  <defs>
    <linearGradient id="sf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d8b4fe"/><stop offset="0.55" stop-color="#a855f7"/><stop offset="1" stop-color="#6d10b5"/></linearGradient>
    <radialGradient id="ss" cx="0.35" cy="0.3" r="0.4"><stop offset="0" stop-color="#fff" stop-opacity="0.8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  </defs>
  <path d="M50 4C54 34 66 46 96 50C66 54 54 66 50 96C46 66 34 54 4 50C34 46 46 34 50 4Z" fill="url(#sf)" stroke="url(#sf)" stroke-width="6" stroke-linejoin="round"/>
  <path d="M50 4C54 34 66 46 96 50C66 54 54 66 50 96C46 66 34 54 4 50C34 46 46 34 50 4Z" fill="url(#ss)"/>
</svg>`;

// Header: 1500x500. On X the profile picture overlaps the bottom-left corner, so that area stays empty.
const header = `${base}
<body style="width:1500px;height:500px;overflow:hidden">
<div style="position:relative;width:1500px;height:500px;overflow:hidden;
  background:
    radial-gradient(55% 70% at 88% 85%, rgb(155 74 224 / 0.28), transparent 70%),
    radial-gradient(45% 60% at 8% 10%, rgb(255 255 255 / 0.95), transparent 70%),
    linear-gradient(170deg, #fbf5ff, #efe2fb)">
  <svg style="position:absolute;inset:0" width="1500" height="500" viewBox="0 0 1500 500" fill="none">
    <path d="M-100 380 C 220 60, 760 10, 1060 180 S 1560 420, 1620 140" stroke="#fff" stroke-width="2.5"/>
    <path d="M-60 520 C 320 360, 640 470, 940 330 S 1360 80, 1600 40" stroke="#fff" stroke-width="2"/>
    <path d="M300 -40 C 220 140, 380 300, 260 560" stroke="#fff" stroke-width="1.5"/>
  </svg>

  <div style="position:absolute;left:96px;top:46px;transform:rotate(-12deg)">${sparkle(74)}</div>

  <div style="position:absolute;left:400px;top:84px;width:640px">
    <div style="display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 15px;border-radius:999px;background:#fff;border:1px solid #fff;box-shadow:0 1px 2px rgb(60 20 110 / 0.08);font-size:15px;font-weight:600;color:#5c0498">
      <span style="width:7px;height:7px;border-radius:50%;background:#8a3fd0"></span>The AI operating system for meetings
    </div>
    <div style="margin-top:22px;font-size:84px;line-height:0.98;font-weight:800;letter-spacing:-0.045em;color:#1d1530">
      Meetings end.<br>Accountability<br>doesn’t.
    </div>
  </div>

  <div class="clay-soft" style="position:absolute;left:1040px;top:72px;transform:rotate(-7deg);display:flex;align-items:center;gap:12px;border-radius:22px;padding:12px 22px 12px 12px">
    <span style="width:40px;height:40px;border-radius:50%;background:#18794e;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 -3px 6px rgb(0 0 0 / 0.2)">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
    </span>
    <span>
      <span style="display:block;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:rgb(92 4 152 / 0.7)">Fulfilled</span>
      <span style="display:block;font-size:16px;font-weight:700;color:#3a0761">Landing page shipped</span>
    </span>
  </div>

  <div style="position:absolute;left:1010px;top:188px;width:330px;transform:rotate(3deg);border-radius:26px;background:#fff;padding:20px 22px;box-shadow:0 30px 50px -24px rgb(60 20 110 / 0.45)">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <span style="border-radius:999px;background:#5c0498;color:#fff;font-size:10.5px;font-weight:800;letter-spacing:0.07em;padding:5px 11px">PROMISE DETECTED</span>
    </div>
    <div style="margin-top:12px;font-size:24px;line-height:1.18;font-weight:800;letter-spacing:-0.02em;color:#1d1530">
      “I’ll finish the <span style="text-decoration:underline dashed #8a3fd0;text-decoration-thickness:2px;text-underline-offset:6px">landing page</span> by <span style="text-decoration:underline dashed #8a3fd0;text-decoration-thickness:2px;text-underline-offset:6px">Wednesday</span>.”
    </div>
    <div style="margin-top:10px;font-size:13px;color:#776f8a">Sarah Chen · Website Redesign Sync</div>
  </div>

  <div class="clay" style="position:absolute;left:1290px;top:300px;width:230px;height:230px;border-radius:58px;transform:rotate(-8deg);display:flex;align-items:center;justify-content:center">
    <div style="filter:drop-shadow(0 6px 10px rgb(40 0 80 / 0.35))">${mark(150, "#ffffff")}</div>
  </div>

  <div style="position:absolute;left:1068px;top:398px;transform:rotate(4deg);display:flex;align-items:center;gap:8px;border-radius:999px;background:rgb(255 255 255 / 0.9);border:1px solid #fff;padding:9px 16px;font-size:14px;font-weight:700;color:#4b4360;box-shadow:0 18px 40px -16px rgb(60 20 110 / 0.3)">
    <span style="width:9px;height:9px;border-radius:50%;background:#b45309"></span>Deadline moved twice
  </div>
</div>
</body>`;

(async () => {
  const browser = await chromium.launch();
  const render = async (html, width, height, scale, file) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
    await page.setContent(html, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(__dirname, file) });
    await page.close();
  };
  await render(profile, 800, 800, 1, "minuta-x-profile-800.png");
  await render(header, 1500, 500, 1, "minuta-x-header-1500x500.png");
  await render(header, 1500, 500, 2, "minuta-x-header-3000x1000.png");
  await browser.close();
})();
