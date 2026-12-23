// The moving pictures at the top of the two show cards on unpatched.studio.
//   unPatched History, "lost cart report" (picked 2026-12-22): a painted scene on the left, and on the right a report that types itself, with a stamp and a photo.
//   Claude & Co., "clocked in by the terminal" (picked 2026-12-02): the terminal types who is clocking in, then prints them onto the stage.
// Every frame is a pure function of time that repeats exactly, so each loop ends on its own first frame. The painted scenes are a small film without
// sound (images/lost-carts.mp4); the report beside them always goes by the film's own clock, so the two halves can't drift apart.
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
  // unPatched History: the lost cart report. Four Patches, four carts, 4.5 s each, then the next page slides up
  // =====================================================================================================
  const CASES = [ // the words on the report: change them here. Each "~" is a short wait while typing
    { when: '218 BC, Italy', who: 'Cicero Patch', why: ['Cause of loss:', 'startled donkey.'], photo: 'witness-cicero.webp' },
    { when: '1000 AD, Norway', who: 'Rutabaga Patch', why: ['Cause of loss:', 'took it on a boat.', '~~~~~~~~~~~~Once.'] },
    { when: '1324 AD, Mali', who: 'Tamarind Patch', why: ['Cause of loss:', 'joined a caravan', 'without him.'] },
    { when: '1518 AD, Strasbourg', who: 'Sauerkraut Patch', why: ['Cause of loss:', 'danced on.'], photo: 'witness-sauerkraut.webp' },
  ];
  const PAGE = 4.5, TURN = 0.3, UH_T = CASES.length * PAGE; // the same numbers stand in the film's own script
  const FILM_W = 610, FILM_H = 472, FILM_START = 0.2;       // the film begins 0.2 s into the first page, a calm moment
  const TYPE_FROM = 0.35, TYPE_SPEED = 34, PHOTO_AT = 2.35, STAMP_AT = 3.0;
  const RED = '#b3372a', PENCIL = '#2b2420';
  // How the card is divided: the scene gets the room the report doesn't need. Text never goes under 11 px, so on a phone the scene is trimmed at its sides. A scene wider than 1.83 times its height would cut off heads, so there the report grows instead.
  function uhLayout(W, H) {
    const small = H < 200, rw = Math.round(Math.max(clamp(W * 0.435, 150, 250), W - 1.83 * H)), pw = W - rw, k = Math.max(pw / FILM_W, H / FILM_H);
    const sw = pw / k, sh = H / k;
    return { small, rw, pw, k, sx: (FILM_W - sw) * 0.33, sy: (FILM_H - sh) * 0.96, sw, sh, pad: small ? 10 : 14 };
  }
  // The largest size up to px at which the text still fits in w
  function fit(ctx, text, weight, px, family, w) {
    ctx.font = weight + px + 'px ' + family;
    const need = ctx.measureText(text).width;
    if (need > w) ctx.font = weight + Math.floor(px * w / need * 10) / 10 + 'px ' + family;
  }
  function drawReport(ctx, L, x, H, i, t, dark, probe) { // page i of the report, t seconds after it landed
    const c = CASES[i], s = L.small, w = L.rw, inner = w - 2 * L.pad, x0 = x + L.pad;
    ctx.fillStyle = dark ? '#eaddbd' : '#f3e8cd'; ctx.fillRect(x, 0, w, H);
    const step = s ? 14.5 : 19.5, first = s ? 38 : 53; // where the first typed line stands
    ctx.fillStyle = 'rgba(120,90,50,.2)';
    for (let y = first + 4.5; y < H; y += step) ctx.fillRect(x + L.pad - 4, Math.round(y), w - 2 * L.pad + 8, 1);
    ctx.fillStyle = PENCIL; fit(ctx, 'LOST CART REPORT', '700 ', s ? 13.5 : 18, 'Bahnschrift, "DIN Alternate", "Segoe UI", "Helvetica Neue", Arial, sans-serif', inner);
    ctx.fillText('LOST CART REPORT', x0, s ? 18 : 27);
    ctx.fillStyle = RED; ctx.fillRect(x0, s ? 23 : 33.5, Math.min(inner, ctx.measureText('LOST CART REPORT').width), s ? 2 : 2.5);
    // the typed lines
    const lines = [[c.when, '', s ? 11 : 13, '#66553f'], [c.who, '700 ', s ? 12.5 : 15.5, PENCIL], ...c.why.map(v => [v, '', s ? 11 : 13, PENCIL])];
    let n = Math.floor((t - TYPE_FROM) * TYPE_SPEED), bottom = 0;
    lines.forEach(([raw, weight, px, colour], j) => {
      const text = raw.replace(/~/g, ''), y = first + step * (j + (j > 1 ? 1 : 0)); // an empty line before the cause
      bottom = y;
      if (n <= 0) return;
      fit(ctx, text, weight, px, MONO, inner - 6);
      const now = raw.slice(0, n).replace(/~/g, '');
      ctx.fillStyle = colour; ctx.fillText(now, x0, y);
      if (n < raw.length) ctx.fillRect(x0 + ctx.measureText(now).width + 1.5, y - px * 0.78, px * 0.5, px * 0.95);
      if (probe) probe.text.push({ now, x: x0, y, w: ctx.measureText(now).width, font: ctx.font });
      n -= raw.length;
    });
    // the witness photo, bottom right
    const free = H - bottom - (s ? 7 : 9), side = c.photo ? Math.min(free - (s ? 6 : 12), w * 0.40) : 0;
    if (c.photo) {
      const im = pic(c.photo), k = smooth((t - PHOTO_AT) / 0.22); // asked for early, so it is here in time
      if (k > 0) {
        const cx = x + w - L.pad - side / 2 + 2, cy = bottom + (s ? 7 : 9) + side / 2 + (1 - k) * (free + 20), b = side * 0.07;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(0.06);
        ctx.fillStyle = 'rgba(40,25,10,.22)'; ctx.fillRect(-side / 2 + 1.5, -side / 2 + 2.5, side, side);
        ctx.fillStyle = '#fdfaf2'; ctx.fillRect(-side / 2, -side / 2, side, side);
        if (ready(im)) ctx.drawImage(im, -side / 2 + b, -side / 2 + b, side - 2 * b, (side - 2 * b) * im.naturalHeight / im.naturalWidth);
        ctx.restore();
        if (probe) probe.photo = { x0: cx - side / 2, x1: cx + side / 2, y0: cy - side / 2, y1: cy + side / 2 };
      }
    }
    // the stamp
    const z = clamp((t - STAMP_AT) / 0.14, 0, 1);
    if (z > 0) {
      const room = w - 2 * L.pad - side - (side ? 8 : 0), size = Math.min(s ? 21 : 30, room / 3.4);
      const cx = x0 + (side ? room / 2 : inner / 2), cy = bottom + (H - bottom) * 0.52, scale = lerp(2.1, 1, z * z);
      ctx.save(); ctx.beginPath(); ctx.rect(x, 0, w, H); ctx.clip(); // it comes down onto the paper, never onto the scene
      ctx.translate(cx, cy); ctx.rotate(-0.14); ctx.scale(scale, scale); ctx.globalAlpha = lerp(0.2, 0.92, z);
      ctx.font = '900 ' + size + 'px "Arial Black", "Arial Bold", Gadget, sans-serif'; ctx.fillStyle = ctx.strokeStyle = RED; ctx.lineWidth = size * 0.13;
      const tw = ctx.measureText('LOST').width, bw = tw + size * 0.55, bh = size * 1.36;
      ctx.strokeRect(-bw / 2, -bh / 2, bw, bh); ctx.fillText('LOST', -tw / 2, size * 0.36);
      ctx.restore();
      if (probe) probe.stamp = { x0: cx - bw / 2, x1: cx + bw / 2, y0: cy - bh / 2, y1: cy + bh / 2 };
    }
  }
  function drawUH(st, time) {
    const { canvas, ctx, W, H } = st, t = mod(time, UH_T), i = Math.floor(t / PAGE), k = t - i * PAGE, L = uhLayout(W, H), film = st.film;
    const dark = document.documentElement.getAttribute('data-theme') === 'dark', probe = { t, page: i, text: [], layout: L };
    const live = filmClock(st) !== null, still = pic(Math.abs(t - STILL.uh) < 0.01 ? 'lost-cart-still.webp' : 'lost-cart-start.webp');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (live) ctx.drawImage(film, L.sx, L.sy, L.sw, L.sh, 0, 0, L.pw, H);
    else if (ready(still)) ctx.drawImage(still, L.sx, L.sy, L.sw, L.sh, 0, 0, L.pw, H);
    else { ctx.fillStyle = '#7d5a4a'; ctx.fillRect(0, 0, L.pw, H); } // until the picture arrives: the street's own brown
    drawReport(ctx, L, L.pw, H, i, k, dark, probe);
    const left = PAGE - k;
    if (left < TURN - 1e-6) { // the next page slides up, exactly as the film's next scene does
      const y = (FILM_H * (1 - smooth(1 - left / TURN)) - L.sy) * L.k;
      ctx.save(); ctx.beginPath(); ctx.rect(L.pw, Math.max(0, y), L.rw, H); ctx.clip(); ctx.translate(0, y);
      drawReport(ctx, L, L.pw, H, (i + 1) % CASES.length, -left, dark, null);
      ctx.restore();
      ctx.fillStyle = PENCIL; ctx.fillRect(L.pw, y - 3 * L.k, L.rw, 6 * L.k);
      probe.turn = y;
    }
    ctx.fillStyle = PENCIL; ctx.fillRect(L.pw - 1.5, 0, 3, H); // the line between the two halves
    probe.live = live; st.probe = probe;
  }
  // The film: fetched only when the card is near the screen and the page has finished loading; no film for people who turn motion off or save data
  function filmClock(st) { // the time of the film's picture that is showing, or null when a still picture stands in
    return fixed === null && !reduce.matches && !st.refused && st.film && st.filmAt !== undefined && st.film.readyState >= 2 ? mod(st.filmAt + FILM_START + 0.0005, UH_T) : null;
  }
  function startFilm(st) {
    if (st.film || reduce.matches || (navigator.connection && navigator.connection.saveData)) return;
    const v = st.film = document.createElement('video');
    v.muted = v.defaultMuted = v.playsInline = v.loop = true; v.preload = 'auto'; v.tabIndex = -1;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0'; // behind the canvas, which shows its pictures
    v.onerror = () => { st.refused = true; draw(st); }; // the film can't be fetched: the still stands in
    v.src = HERE + 'images/lost-carts.mp4';
    if (v.requestVideoFrameCallback) {
      const next = (now, meta) => { st.filmSeen = performance.now(); st.filmAt = meta.mediaTime; draw(st); v.requestVideoFrameCallback(next); };
      v.requestVideoFrameCallback(next);
    }
    st.filmSeen = performance.now(); // older browsers, and any that go quiet: tick() reads the film's clock instead
    st.canvas.parentNode.insertBefore(v, st.canvas);
    runFilm(st);
  }
  function runFilm(st) {
    if (!st.film) return;
    if (!st.visible || reduce.matches) { st.film.pause(); return; }
    const p = st.film.play();
    if (p) p.then(() => { st.refused = false; }, e => { if (e.name === 'NotAllowedError') { st.refused = true; draw(st); } }); // battery saving on a phone: the still stays
  }

  // =====================================================================================================
  // Claude & Co.: each staff member clocks in at the terminal, then gets printed onto the stage line by line
  // =====================================================================================================
  const STAFF = [ // names and jobs as in Projects/Claude Guide/staff.js
    ['fable', 'Fable 5.2', 'Chief Scientist'], ['opus', 'Opus 5.6', 'Senior Architect'], ['sonnet', 'Sonnet 5.6', 'Lead Builder'],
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
  const STILL = { uh: 3.6, cc: 2 }; // Cicero's report, stamped; Fable clocked in
  const stages = [];
  const reduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let clock = 0, last = null, fixed = null;
  function timeFor(st) {
    if (fixed !== null) return fixed;
    if (reduce.matches) return STILL[st.show];
    if (st.show !== 'uh') return clock;
    const f = filmClock(st);
    return f !== null ? f : st.refused || st.noFilm ? STILL.uh : FILM_START; // waiting for the film: its first picture, with a report still to be typed
  }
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
    if (window.IntersectionObserver) new IntersectionObserver(es => { st.visible = es[es.length - 1].isIntersecting; if (st.film) runFilm(st); }).observe(canvas);
    if (show === 'uh') {
      st.noFilm = !!(navigator.connection && navigator.connection.saveData);
      const near = () => { if (!window.IntersectionObserver) return startFilm(st);
        const o = new IntersectionObserver(es => { if (es[es.length - 1].isIntersecting) { o.disconnect(); startFilm(st); } }, { rootMargin: '500px' }); o.observe(canvas); };
      if (document.readyState === 'complete') near(); else window.addEventListener('load', near);
      st.wake = near;
    }
    stages.push(st);
    size();
    return st;
  }
  function tick(now) {
    if (last !== null) clock += Math.min((now - last) / 1000, 0.1); // after a hidden tab, carry on where it was
    last = now;
    if (fixed === null && !reduce.matches) for (const st of stages) if (st.visible) {
      if (st.show !== 'uh') draw(st);
      else if (st.film && !st.film.paused && performance.now() - st.filmSeen > 250 && st.film.currentTime !== st.filmAt) { st.filmAt = st.film.currentTime; draw(st); }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  if (window.MutationObserver) new MutationObserver(redrawAll).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (reduce.addEventListener) reduce.addEventListener('change', () => { for (const st of stages) if (st.show === 'uh') { if (st.film) runFilm(st); else if (!reduce.matches) st.wake(); } redrawAll(); });

  // For checks (check-motion.js): freeze every card at a time, draw one card at a time, or go back to playing
  window.CardMotion = {
    stages, PERIOD, STILL,
    setTime(t) { fixed = t; redrawAll(); },
    drawOne(i, t) { const st = stages[i], keep = fixed; fixed = t; draw(st); fixed = keep; return st.probe; },
    play() { fixed = null; },
    restart() { clock = 0; for (const st of stages) if (st.film) st.film.currentTime = 0; },
  };
  document.querySelectorAll('canvas[data-motion]').forEach(c => mount(c, c.getAttribute('data-motion')));

  // A second after the page has loaded, fetch the other staff pictures quietly, so nobody pops in late when the card
  // scrolls into view (on phones it starts below the screen). Skipped when motion is off: the still only needs Fable.
  const prefetch = () => setTimeout(() => { if (!reduce.matches) STAFF.forEach((s, i) => staffPic(i)); }, 1000);
  if (document.readyState === 'complete') prefetch(); else window.addEventListener('load', prefetch);
})();
