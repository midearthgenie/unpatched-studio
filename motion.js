// The moving pictures at the top of the two show cards on unpatched.studio.
// Picked 2026-12-02 from three options per card (the drafts: ../drafts/motion-options.html and ../drafts/motion.js).
//   unPatched History, "there and back": a slow pan along the YouTube banner's timeline, 2560 BC to 2387 AD and back.
//   Claude & Co., "clocked in by the terminal": the terminal types who is clocking in, then prints them onto the stage.
// Every frame is a pure function of time that repeats exactly, so each loop ends on its own first frame.
// People who turn motion off on their device see a still picture, and nothing is drawn while a card is off screen.
// Each card is a <canvas class="motion" data-motion="uh"> (or "cc") inside its stage.
(function () {
  'use strict';
  const HERE = document.currentScript ? new URL('.', document.currentScript.src).href : './';
  const MONO = '"Cascadia Mono", Consolas, "SF Mono", Menlo, "Courier New", monospace';
  const INK = '#1d1a20';

  // ---------- maths ----------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const smooth = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const sine = k => 0.5 - 0.5 * Math.cos(Math.PI * clamp(k, 0, 1));
  const mod = (a, n) => ((a % n) + n) % n;
  function rng(seed) { // small seeded random numbers: the same seed always gives the same picture
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- pictures: each one is fetched the first time it is needed ----------
  const pics = {};
  function pic(file) {
    let im = pics[file];
    if (!im) { im = pics[file] = new Image(); im.onload = redrawAll; im.src = HERE + 'images/' + file; }
    return im;
  }
  const ready = im => im.complete && im.naturalWidth > 0;

  // ---------- shapes ----------
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  // A rounded box with a slightly hand-drawn edge (house style: never a perfect box). Same seed, same wobble, every frame.
  function wobblyBox(ctx, x, y, w, h, r, seed, amp) {
    const R = rng(seed), p1 = R() * 6.283, p2 = R() * 6.283;
    const a = w - 2 * r, b = h - 2 * r, arc = Math.PI * r / 2, per = 2 * (a + b) + 4 * arc;
    const k1 = Math.max(3, Math.round(per / 150)), k2 = Math.max(7, Math.round(per / 60)), n = Math.max(32, Math.round(per / 5));
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      let s = (i / n) * per, px, py, nx, ny, q;
      if (s < a) { px = x + r + s; py = y; nx = 0; ny = -1; }
      else if ((s -= a) < arc) { q = -Math.PI / 2 + s / r; nx = Math.cos(q); ny = Math.sin(q); px = x + w - r + r * nx; py = y + r + r * ny; }
      else if ((s -= arc) < b) { px = x + w; py = y + r + s; nx = 1; ny = 0; }
      else if ((s -= b) < arc) { q = s / r; nx = Math.cos(q); ny = Math.sin(q); px = x + w - r + r * nx; py = y + h - r + r * ny; }
      else if ((s -= arc) < a) { px = x + w - r - s; py = y + h; nx = 0; ny = 1; }
      else if ((s -= a) < arc) { q = Math.PI / 2 + s / r; nx = Math.cos(q); ny = Math.sin(q); px = x + r + r * nx; py = y + h - r + r * ny; }
      else if ((s -= arc) < b) { px = x; py = y + h - r - s; nx = -1; ny = 0; }
      else { s -= b; q = Math.PI + s / r; nx = Math.cos(q); ny = Math.sin(q); px = x + r + r * nx; py = y + r + r * ny; }
      const v = (i / n) * 6.283, o = amp * (0.6 * Math.sin(k1 * v + p1) + 0.4 * Math.sin(k2 * v + p2));
      if (i) ctx.lineTo(px + nx * o, py + ny * o); else ctx.moveTo(px + nx * o, py + ny * o);
    }
    ctx.closePath();
  }

  // ---------- code lines: the show's code look (rounded colour bars, as in the guide's coding scene) ----------
  const CODE = [['#e8875f', 26], ['#e2b84a', 20], ['#67c1d6', 20], ['#e38fb0', 12], ['rgba(244,239,228,.78)', 22]];
  const LINE_H = 11, LINES = 40; // one page = 40 lines of 11 units, scrolled once per loop
  const pages = {};
  function codePage(seed) {
    if (pages[seed]) return pages[seed];
    const R = rng(seed), page = [];
    const colour = () => { let r = R() * 100; for (const [c, w] of CODE) if ((r -= w) < 0) return c; return CODE[0][0]; };
    let indent = 0;
    for (let i = 0; i < LINES; i++) {
      if (R() < 0.13) { page.push(null); continue; } // a blank line
      const r = R();
      if (r < 0.22 && indent < 3) indent++; else if (r < 0.42 && indent > 0) indent--;
      const tokens = [], n = 1 + Math.floor(R() * 3.3);
      for (let k = 0; k < n; k++) tokens.push([10 + Math.round(R() * 44), colour()]);
      page.push({ indent, tokens });
    }
    return (pages[seed] = page);
  }
  function drawCode(ctx, x, y, w, h, seed, scroll, alpha) {
    if (w < 30) return;
    const page = codePage(seed), first = Math.floor(scroll / LINE_H), frac = scroll - first * LINE_H;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.globalAlpha = alpha;
    for (let r = 0; r * LINE_H - frac < h + LINE_H; r++) {
      const n = mod(first + r, LINES), ln = page[n], ly = y + 4 + r * LINE_H - frac;
      ctx.fillStyle = 'rgba(244,239,228,.22)';
      roundRect(ctx, x + 4, ly, n % 3 ? 7 : 10, 5, 2.5); ctx.fill(); // line numbers
      if (!ln) continue;
      let cx = x + 22 + ln.indent * 11;
      for (const [tw, c] of ln.tokens) {
        const bw = Math.min(tw, x + w - 8 - cx);
        if (bw < 4) break;
        ctx.fillStyle = c; roundRect(ctx, cx, ly, bw, 5, 2.5); ctx.fill();
        cx += tw + 5;
      }
    }
    ctx.restore();
  }
  // A screen: dark panel, three title-bar dots, a hand-drawn ink edge. inside(x, y, w, h) draws the content.
  function screen(ctx, x, y, w, h, seed, dark, inside) {
    wobblyBox(ctx, x, y, w, h, 12, seed, 0.6);
    ctx.fillStyle = dark ? '#141418' : '#25252e'; ctx.fill();
    ctx.save(); ctx.clip(); inside(x + 8, y + 22, w - 16, h - 27); ctx.restore();
    const dots = ['#e8875f', '#e2b84a', '#f4efe4'];
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + 15 + i * 12, y + 11.5, 3.3, 0, 6.283); ctx.fillStyle = dots[i]; ctx.fill(); }
    wobblyBox(ctx, x, y, w, h, 12, seed, 0.6);
    ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.stroke();
    if (dark) { ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke(); }
  }

  // =====================================================================================================
  // unPatched History: there and back along the YouTube banner's timeline
  // banner-strip.webp = rows 510-1050 of the approved banner v4 (the wordmark, every Patch and the year tags)
  // =====================================================================================================
  const UH_T = 64, HOLD = 2; // 30 s each way, with a 2 s rest at each end
  function thereAndBack(t) {
    const half = UH_T / 2, pan = half - HOLD;
    t = mod(t, UH_T);
    if (t < HOLD) return 0;
    if (t < half) return sine((t - HOLD) / pan);
    if (t < half + HOLD) return 1;
    return 1 - sine((t - half - HOLD) / pan);
  }
  function drawUH(st, t) {
    const { canvas, ctx, W, H } = st, band = pic('banner-strip.webp');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!ready(band)) return; // until the picture arrives, the card's own colours show
    const BW = band.naturalWidth, BH = band.naturalHeight;
    let sw = BH * W / H, sh = BH;
    if (sw > BW) { sw = BW; sh = BW * H / W; } // a very wide card: the whole strip, with a little less sky
    const sx = (BW - sw) * thereAndBack(t), sy = BH - sh;
    ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(band, sx, sy, sw, sh, 0, 0, W, H);
    st.probe = { sx, sy, sw, sh };
  }

  // =====================================================================================================
  // Claude & Co.: each staff member clocks in at the terminal, then gets printed onto the stage line by line
  // =====================================================================================================
  const STAFF = [ // names and jobs as in Projects/Claude Guide/staff.js
    ['fable', 'Fable 5.2', 'Chief Scientist'], ['opus', 'Opus 5.5', 'Senior Architect'], ['sonnet', 'Sonnet 5.5', 'Lead Builder'],
    ['haiku', 'Haiku 5.5', 'Runner'], ['librarian', 'The Librarian', 'Explore subagent'], ['planner', 'The Planner', 'Plan subagent'],
    ['generalist', 'The Generalist', 'General-purpose subagent'], ['clone', 'The Clone', 'Forked subagent'],
    ['helpdesk', 'The Help Desk', 'Claude Code Guide subagent'], ['crewboss', 'The Crew Boss', 'Agent teams & workflows'],
  ];
  const N = STAFF.length, SLOT = 4, CC_T = N * SLOT; // 4 s each, a 40 s loop
  const STAGE_H = 236, FEET_Y = 222;                // in units: the desktop stage is 236 px tall
  const K = 172 / 700;                              // staff art is 700 x 820; shoes at y 794, body centre x 330
  const CODE_SPEED = LINES * LINE_H / CC_T;         // one page of code per loop
  const staffPic = i => pic('staff-' + STAFF[mod(i, N)][0] + '.webp');

  function drawStaff(ctx, i, x, clipTop, clipBottom) {
    const im = staffPic(i);
    if (!ready(im)) return;
    ctx.save();
    ctx.beginPath(); ctx.rect(x - 130, clipTop, 260, clipBottom - clipTop); ctx.clip();
    ctx.translate(x, FEET_Y); // origin at the shoes
    ctx.drawImage(im, -330 * K, -794 * K, 700 * K, 820 * K);
    ctx.restore();
  }
  // The terminal's log: a typed command, then the name and job, for the last three to clock in.
  function consoleLog(ctx, t, x0, y0, w, h, u) {
    const slot = Math.floor(t / SLOT), k = t - slot * SLOT, size = Math.max(11, 9.5 / u), lh = size * 1.3;
    const shift = 3 * (1 - smooth(k / 0.25));
    let cursor = null;
    ctx.save(); ctx.beginPath(); ctx.rect(x0 - 4, y0, w + 4, h); ctx.clip();
    for (let e = slot - 2; e <= slot; e++) {
      const s = STAFF[mod(e, N)];
      const lines = [['$ clock-in', 'rgba(244,239,228,.6)', ''], ['✓ ' + s[1], '#f4efe4', '700 '], ['  ' + s[2], '#e2b84a', '']];
      for (let j = 0; j < 3; j++) {
        const row = 3 + (e - slot) * 3 + j + shift, y = y0 + h - 5 - (5 - row) * lh;
        if (y < y0 - 2 || y > y0 + h + lh) continue;
        let text = lines[j][0];
        if (e === slot) {
          if (j === 0) text = text.slice(0, Math.floor(clamp((k - 0.05) * 30, 0, text.length)));
          else if (k < 0.55) continue;
        }
        ctx.font = lines[j][2] + size + 'px ' + MONO; ctx.fillStyle = lines[j][1]; ctx.fillText(text, x0, y);
        if (e === slot) cursor = [x0 + ctx.measureText(text).width + 2, y];
      }
    }
    if (cursor && mod(t, 1) < 0.5) { ctx.fillStyle = '#e2b84a'; ctx.fillRect(cursor[0], cursor[1] - size * 0.8, size * 0.55, size * 0.95); }
    ctx.restore();
  }
  function scanline(ctx, x, y) {
    ctx.fillStyle = 'rgba(255,240,200,.22)'; ctx.fillRect(x - 86, y - 4, 172, 8);
    ctx.fillStyle = 'rgba(255,246,222,.9)'; ctx.fillRect(x - 80, y - 1, 160, 2);
  }
  function drawCC(st, time) {
    const { canvas, ctx, W, H } = st, u = H / STAGE_H, Wu = W / u;
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const t = mod(time, CC_T), slot = Math.floor(t / SLOT), k = t - slot * SLOT, probe = { staff: [] };
    // Clear, so the card's own background and its coral floor band (the stage's ::after) show through.
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(st.dpr * u, 0, 0, st.dpr * u, 0, 0);
    const textX = Math.round(Wu * 0.47);
    screen(ctx, 14, 10, Wu - 28, 118, 22, dark, (cx, cy, cw, ch) => {
      drawCode(ctx, cx, cy, textX - 14 - cx, ch, 60, t * CODE_SPEED, 0.38);
      consoleLog(ctx, t, textX, cy, cx + cw - textX, ch, u);
    });
    staffPic(slot + 1); // fetch the next one ahead of time
    const x = Math.round(Wu * 0.27), top = 40, bottom = FEET_Y + 8;
    let y1 = null; // how far down the picture has printed
    if (k >= 0.6 && k < 1.2) y1 = lerp(top, bottom, smooth((k - 0.6) / 0.6));
    else if (k >= 1.2 && k < 3.55) y1 = bottom;
    else if (k >= 3.55 && k < 3.95) y1 = lerp(bottom, top, smooth((k - 3.55) / 0.4));
    if (y1 !== null && y1 > top + 0.5) {
      drawStaff(ctx, slot, x, top - 6, y1);
      if (y1 < bottom) scanline(ctx, x, y1);
      probe.staff.push({ i: slot, x, printedTo: y1 });
    }
    st.probe = probe;
  }

  // =====================================================================================================
  // The clock: one shared clock, paused while the tab is hidden; still pictures for people who turn motion off
  // =====================================================================================================
  const DRAW = { uh: drawUH, cc: drawCC };
  const PERIOD = { uh: UH_T, cc: CC_T };
  const STILL = { uh: 17, cc: 2 }; // the wordmark with Cicero's lost cart; Fable clocked in
  const stages = [];
  const reduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let clock = 0, last = null, fixed = null;
  function timeFor(st) { return fixed !== null ? fixed : reduce.matches ? STILL[st.show] : clock; }
  function draw(st) { if (st.W > 0 && st.H > 0) DRAW[st.show](st, timeFor(st)); }
  function redrawAll() { for (const st of stages) draw(st); }
  function mount(canvas, show) {
    const ctx = DRAW[show] && canvas.getContext && canvas.getContext('2d');
    if (!ctx) return null;
    const st = { canvas, ctx, show, visible: true, dpr: 1, W: 0, H: 0 };
    const size = () => {
      const r = canvas.getBoundingClientRect();
      st.dpr = Math.min(window.devicePixelRatio || 1, 2); st.W = r.width; st.H = r.height;
      canvas.width = Math.max(1, Math.round(r.width * st.dpr)); canvas.height = Math.max(1, Math.round(r.height * st.dpr));
      draw(st);
    };
    if (window.ResizeObserver) new ResizeObserver(size).observe(canvas); else window.addEventListener('resize', size);
    if (window.IntersectionObserver) new IntersectionObserver(es => { st.visible = es[es.length - 1].isIntersecting; }).observe(canvas);
    stages.push(st);
    size();
    return st;
  }
  function tick(now) {
    if (last !== null) clock += Math.min((now - last) / 1000, 0.1); // after a hidden tab, carry on where it was
    last = now;
    if (fixed === null && !reduce.matches) for (const st of stages) if (st.visible) draw(st);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  if (window.MutationObserver) new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (reduce.addEventListener) reduce.addEventListener('change', redrawAll);

  // For checks (check-motion.js): freeze every card at a time, draw one card at a time, or go back to playing
  window.CardMotion = {
    stages, PERIOD, STILL,
    setTime(t) { fixed = t; redrawAll(); },
    drawOne(i, t) { const st = stages[i], keep = fixed; fixed = t; draw(st); fixed = keep; return st.probe; },
    play() { fixed = null; },
    restart() { clock = 0; },
  };
  document.querySelectorAll('canvas[data-motion]').forEach(c => mount(c, c.getAttribute('data-motion')));

  // A second after the page has loaded, fetch the other staff pictures quietly, so nobody pops in late when the card
  // scrolls into view (on phones it starts below the screen). Skipped when motion is off: the still only needs Fable.
  const prefetch = () => setTimeout(() => { if (!reduce.matches) STAFF.forEach((s, i) => staffPic(i)); }, 1000);
  if (document.readyState === 'complete') prefetch(); else window.addEventListener('load', prefetch);
})();
