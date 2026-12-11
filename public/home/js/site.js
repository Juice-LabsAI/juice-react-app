(() => {
  'use strict';
  const doc = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const inOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const EASE = 'cubic-bezier(.2,.7,.1,1)';
  let vw = innerWidth, vh = innerHeight;
  const STICKY_TOP = 76;
  const cache = new WeakMap();
  const sv = (el, name, val) => { let m = cache.get(el); if (!m) cache.set(el, m = {}); if (m[name] !== val) { m[name] = val; el.style.setProperty(name, val); } };
  const ARROW = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h10M9 4l4 4-4 4"/></svg>';

  /* ---------- smooth scroll and anchors ---------- */
  let lenis = null;
  if (!reduce && fine && typeof window.Lenis === 'function') {
    try { lenis = new window.Lenis({ lerp: 0.1 }); window.__lenis = lenis; } catch (e) { lenis = null; }
  }
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href').slice(1);
    const t = id && document.getElementById(id);
    if (!t) return;
    e.preventDefault();
    const isAnchor = false;
    if (lenis) lenis.scrollTo(t, { offset: isAnchor ? 0 : -76 });
    else window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - (isAnchor ? 0 : 76), behavior: reduce ? 'auto' : 'smooth' });
    const f = t;
    if (!f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1');
    f.focus({ preventScroll: true });
  }));

  /* ---------- hero title ----------
     2026-12-10: the per-letter width/weight morph read as jittery (the line grew while it played), so each
     word now slides up from behind a mask, one after another, then the subhead and buttons fade up. */
  const title = $('.hero__title');
  let wCount = 0;
  $$('.line', title).forEach(line => {
    const words = line.textContent.trim().split(/\s+/); line.textContent = '';
    words.forEach((w, k) => {
      const m = document.createElement('span'), s = document.createElement('span');
      m.className = 'w'; s.textContent = w; s.style.setProperty('--i', wCount++);
      m.appendChild(s); line.appendChild(m);
      if (k < words.length - 1) line.appendChild(document.createTextNode(' '));
    });
  });
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(r => setTimeout(r, 1500))]).then(() => {
    if (reduce) { doc.classList.add('ready', 'settled'); return; }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      doc.classList.add('ready');
      setTimeout(() => doc.classList.add('settled'), 1100 + wCount * 80);
    }));
  });
  fontsReady.then(() => { relayout(); });

  /* HERO (2026-12-10, rebuilt from the Figma frame): static markup, no script. The three steps
     are content slots in index.html (data-slot="signal|insight|content"). */


  /* =====================================================================
     JOURNEY (was "version C"; versions A and B were removed on 2026-12-10): one full-width canvas, the step
     header on top and the step pills as column headers. Same story as B: signals stream out of their sources, gather into a stack
     per source, each stack opens its insight, then each insight puts out one image. Six of each.
     The grid gives the final (Images) places; everything before that is a transform toward them.
     ===================================================================== */
  const vC = (() => {
    const JC = $('#signals-c');
    if (!JC) return { layout() {}, frame() {} };
    const track = $('.j__track', JC), stk = $('.j__sticky', JC), stage = $('.jc__stage', JC);
    const chaps = $$('.chap', JC), phs = $$('.jc__ph', JC);
    const cv = $('.jc__lines', JC), ctx = cv.getContext('2d');
    const src = $('.jc__src', JC), groups = $$('.jc__g', JC), COL = groups.map(g => g.dataset.c);
    const lisBy = groups.map(g => $$('li', g)), ixWrap = $('.jc__ixs', JC), ixs = $$('.jc__ix', JC), ims = $$('.jc__im', JC), imWrap = $('.jc__ims', JC);
    const NG = groups.length;
    const cnt = new Array(NG).fill(0), ROT = [-6, 4, -3, 7, -5, 3, -8, 5, -2, 6, -4, 2, -7, 4, -5];
    const cards = $$('.jc__sigs .vb', JC).map((el, n) => {
      const g = +el.dataset.r, lis = lisBy[g], key = $('.vb__h b', el).textContent.toLowerCase().split(/[ .]/)[0];
      const li = lis.find(l => $('b', l).textContent.toLowerCase().includes(key)) || lis[(n * 3) % lis.length];
      return { el, g, li, k: cnt[g]++, tilt: ROT[n % ROT.length], h: 0, ax: 0, ay: 0, x: 0, y: 0, cx: 0, cy: 0, rot: 0, born: 0, life: 0, px: 0, py: 0, ps: 0, pa: 0 };
    });
    const holdP = (hold) => {
      const span = track.offsetHeight - stk.offsetHeight, hp = Math.min(span * .2, .8 * innerHeight), s0 = Math.max(1, span - hp);
      const px = STICKY_TOP - track.getBoundingClientRect().top;
      return clamp(px <= hold * s0 ? px / s0 : px <= hold * s0 + hp ? hold : (px - hp) / s0);
    };
    const gapOf = (ax, ay, aw, ah, bx, by, bw, bh) => Math.max(bx - (ax + aw), ax - (bx + bw), by - (ay + ah), ay - (by + bh));
    let L = null, last = 0, clock = 0, nextSpawn = 0, chap = -1, live = [];

    function layout1() {
      const W = stage.clientWidth, H = stage.clientHeight;
      [...ixs, ...ims].forEach(el => sv(el, 'transform', 'none'));
      if (!W || !H || innerWidth < 900) { L = null; [...ixs, ...ims].forEach(el => sv(el, 'opacity', '')); return; }
      // the sources' type steps down until all six groups fit the column with a little air between them
      let f = clamp(W * .0085, 9.5, 11.5);
      for (let k = 0; k < 8; k++) {
        sv(src, '--sf', f.toFixed(2) + 'px'); sv(src, '--lh', f < 9.5 ? '1.22' : '1.3');
        const need = groups.reduce((a, g) => a + g.offsetHeight, 0) + (NG - 1) * f * 1.1;
        if (need <= src.clientHeight || f <= 8) break;
        f = Math.max(8, f * src.clientHeight / need - .05);
      }
      // one type size for all six insights, stepped down until every one fits its card
      let fs = clamp(W * .0135, 14, 20);
      for (let k = 0; k < 12; k++) {
        sv(ixWrap, '--fs', fs.toFixed(2) + 'px');
        if (ixs.every(el => el.scrollHeight <= el.clientHeight + 1) || fs <= 11) break;
        fs = Math.max(11, fs * .94);
      }
      const sr = stage.getBoundingClientRect(), rel = r => ({ x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height });
      const IX = ixs.map(el => rel(el.getBoundingClientRect())), IM = ims.map(el => rel(el.getBoundingClientRect()));
      const GR = groups.map(el => rel(el.getBoundingClientRect())), imR = rel(imWrap.getBoundingClientRect());
      const srcR = Math.max(...$$('li b, li span', src).map(e => e.getBoundingClientRect().right)) - sr.left;
      const cw = clamp(W * .15, 190, 240);
      cards.forEach(c => sv(c.el, '--cw', cw.toFixed(0) + 'px'));
      cards.forEach(c => { c.h = c.el.offsetHeight; });
      // each source's signals gather into a small stack at the left of its insight's place
      const cs = Math.min(150, IX[0].w * .42) / cw;
      cards.forEach(c => {
        const r = c.li.getBoundingClientRect(), m = cnt[c.g], I = IX[c.g];
        const sp = c.li.lastElementChild.getBoundingClientRect();
        c.ax = sp.right - sr.left + 4; c.ay = r.top - sr.top + r.height / 2;
        c.cx = I.x + 14 + c.k * 7; c.cy = I.y + I.h / 2 - c.h * cs / 2 - (c.k - (m - 1) / 2) * 5;
        c.rot = (c.k - (m - 1) / 2) * 4;
      });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const fx0 = IX[0].x, fy0 = IX[0].y, fx1 = W - 20, fy1 = H - 20;
      const maxLive = clamp(Math.floor((fx1 - fx0) * (fy1 - fy0) / (cw * (cards[0].h || 80) * 2.6)), 3, 7);
      L = { W, H, IX, IM, GR, imR, srcR, cw, cs, fx0, fy0, fx1, fy1, maxLive };
      live = []; cards.forEach(c => sv(c.el, 'opacity', '0'));
      [3.6, 2.4, 1.2, 4.8, .2, 3].slice(0, maxLive - 1).forEach(age => spawn(age, true));
      nextSpawn = clock + 1;
    }

    // a signal streams out of its source into a free spot of the open canvas, stays a few seconds, then fades
    function spawn(age, quiet) {
      const free = cards.filter(c => !live.includes(c));
      if (!free.length || !L) return;
      const c = free[(Math.random() * free.length) | 0], { fx0, fx1, fy0, fy1, cw } = L;
      let best = null, bestD = -1e9;
      for (let k = 0; k < 28; k++) {
        const x = fx0 + Math.random() * Math.max(1, fx1 - fx0 - cw), y = fy0 + Math.random() * Math.max(1, fy1 - fy0 - c.h);
        let d = 1e9;
        for (const o of live) d = Math.min(d, gapOf(x, y, cw, c.h, o.x, o.y, cw, o.h));
        if (d > bestD) { bestD = d; best = [x, y]; }
      }
      if (bestD < -c.h * .35) return;
      c.x = best[0]; c.y = best[1]; c.born = clock - age; c.life = 8 + Math.random() * 3;
      live.push(c);
      if (quiet) return;
      c.li.classList.add('ping'); setTimeout(() => c.li.classList.remove('ping'), 1400);
    }

    // version A's dashed row arrow, growing with p, bending to its end
    function arrow(xa, ya, xb, yb, p) {
      if (p <= 0 || xb - xa < 8) return;
      const xe = lerp(xa, xb, p), ye = lerp(ya, yb, ease(p)), mx = (xa + xe) / 2, a = 4;
      ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(xa, ya); ctx.bezierCurveTo(mx, ya, mx, ye, xe - a, ye); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(xe, ye); ctx.lineTo(xe - a * 1.5, ye - a); ctx.lineTo(xe - a * 1.5, ye + a); ctx.closePath(); ctx.fill();
    }

    function draw(P, t) {
      const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
      const ch = P < .2 ? 0 : P < .56 ? 1 : 2;
      if (ch !== chap) {
        chap = ch;
        chaps.forEach((c, i) => c.classList.toggle('is-on', i === ch));
        phs.forEach((p, i) => { p.classList.toggle('on', i === ch); p.classList.toggle('done', i < ch); });
      }
      const { IX, IM, GR, cs } = L;
      if (P < .16 && !reduce) {
        clock += dt;
        live = live.filter(c => clock - c.born < c.life);
        if (clock >= nextSpawn) { if (live.length < L.maxLive) spawn(0); nextSpawn = clock + 1.4 + Math.random() * 1.1; }
      }
      const K = groups.map((_, g) => ease(clamp((P - .17 - g * .01) / .08)));
      const E = ixs.map((_, g) => ease(clamp((P - .27 - g * .02) / .06)));
      const M = ims.map((_, g) => ease(clamp((P - .58 - g * .02) / .06)));
      cards.forEach(c => {
        let x = c.ax, y = c.ay - c.h * .15 / 2, s = .15, o = 0, m = 0, r = 0, th = 0;
        if (live.includes(c)) {
          const a = clock - c.born, u = ease(clamp(a / 1.6)), out = 1 - clamp((a - (c.life - 1)) / 1);
          x = lerp(x, c.x, u); y = lerp(y, c.y, u); s = lerp(.15, 1, u); r = c.tilt * .6 * u;
          o = ease(clamp(u * 2.2)) * out; th = u * out; m = clamp((a - 1.6) / .8);
        }
        const k = K[c.g], e = E[c.g];
        x = lerp(x, c.cx, k); y = lerp(y, c.cy, k); s = lerp(s, cs, k); r = lerp(r, c.rot, k);
        // the insight opens over its stack and the stack folds into it
        o = lerp(o, 1, k) * (1 - e); m = lerp(m, 1, k);
        c.px = x; c.py = y; c.ps = s; c.pa = th * (1 - k) * .55;
        sv(c.el, 'opacity', o.toFixed(3));
        sv(c.el, '--m', m.toFixed(3));
        sv(c.el, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(4)})`);
      });
      ixs.forEach((el, g) => {
        const e = E[g];
        sv(el, 'opacity', ease(clamp(e * 2.2)).toFixed(3));
        sv(el, 'transform', e >= 1 ? 'none' : `translateX(14px) scale(${lerp(.3, 1, e).toFixed(4)})`);
      });
      ims.forEach((el, g) => {
        const m = M[g], I = IX[g], T = IM[g];
        const dx = I.x + I.w - (T.x + T.w / 2), dy = I.y + I.h / 2 - (T.y + T.h / 2);
        sv(el, 'opacity', (flyF > 0 ? 0 : ease(clamp(m * 2))).toFixed(3));
        sv(el, 'transform', m >= 1 ? 'none' : `translate(${(dx * (1 - m)).toFixed(1)}px,${(dy * (1 - m)).toFixed(1)}px) scale(${lerp(.25, 1, m).toFixed(4)})`);
      });
      ctx.clearRect(0, 0, L.W, L.H);
      // while a signal is out, a faint thread runs back to its source (version A)
      ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
      for (const c of cards) {
        if (c.pa < .01) continue;
        const xa = c.ax, ya = c.ay, xb = c.px, yb = c.py + c.h * c.ps / 2, mx = (xa + xb) / 2;
        ctx.globalAlpha = c.pa; ctx.strokeStyle = COL[c.g];
        ctx.beginPath(); ctx.moveTo(xa, ya); ctx.bezierCurveTo(mx, ya, mx, yb, xb, yb); ctx.stroke();
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      // version A's row arrows: source group > its insight once it opens, insight > its image's row once it lands
      ctx.strokeStyle = ctx.fillStyle = 'rgba(20,20,20,.42)'; ctx.globalAlpha = 1 - flyF;
      for (let g = 0; g < NG; g++) {
        const I = IX[g], yi = I.y + I.h / 2, Gr = GR[g], T = IM[g];
        arrow(L.srcR + 10, clamp(yi, Gr.y + 10, Gr.y + Gr.h - 10), I.x - 8, yi, ease(clamp((P - .31 - g * .02) / .05)));
        arrow(I.x + I.w + 8, yi, L.imR.x - 8, clamp(yi, T.y + 16, T.y + T.h - 16), ease(clamp((P - .64 - g * .02) / .04)));
      }
      ctx.globalAlpha = 1;
    }


    /* ---- Scale for version C: version B's Scale, copied, sized for six insights (6 × 8 × 4 × 3 = 576) ---- */
    const SC = $('#scale-c');
    const trackS = SC && $('.j__track', SC), stickyS = SC && $('.j__sticky', SC), stageS = SC && $('.j__stage', SC);
    const tcv = SC && $('.sb__tiles', SC), tctx = tcv && tcv.getContext('2d'), countS = SC && $('.stage__count', SC);
    const eqS = SC ? $$('.eq-line span', SC) : [], detS = SC && $('.scale__detail', SC);
    const NI = ims.length;
    const DETAILS_C = [
      'Six creatives, one for each signal.',
      'Eight formats: story ad, carousel, banner, creator brief, hook script, UGC video, product page, packaging.',
      'Four languages: English, Español, Français, 日本語.',
      'Three audiences: students, new parents, office workers.',
      'Every piece is scored and checked against your brand rules before it goes out.'
    ];
    // 2026-12-10: the mizzle demo brand (content-plan/HANDOVER.md). The first six tiles are the Signals C images
    // themselves; the extras are 720x900 (4:5) crops in /home/assets/mizzle/global/scale/ (content-plan HANDOVER order), ordered so no two neighbours share a colour.
    // Scale's first six are the fly-in copies (4:5 versions), so the tall, wide and square ads stay whole in its 4:5 tiles
    const SIX = $$('.fly img', JC.parentElement).map(el => el.getAttribute('src'));
    const EXTRA = ['c1-story-ad', 'c2-carousel', 'pillar-performance-ad', 's-col-navy-stat', 's-g-col-red-bus', 'pillar-social-reel',
      'c4-ugc-video', 's-g-col-teal-bathroom', 's-g-col-green-garden', 's-g-es-cafe', 's-g-col-taxi-yellow', 's-g-col-mono-rain',
      's-packaging-carton', 's-qa-desk-lotion-mistake', 's-g-col-fuchsia-wedding', 's-g-col-coral-review', 's-hook-script', 's-g-col-sage-notes',
      's-col-kraft-postit', 's-g-student-campus', 's-g-pt-bus-shelter', 's-g-silver-terracotta', 's-g-office-6pm', 's-g-parent-dad',
      's-g-fr-boulevard', 's-g-ja-umbrella', 'hero-story-finished', 'c3-creator-brief', 's-g-col-night-promenade', 's-qa-ditch-the-seven-steps'];
    const ALL = SIX.concat(EXTRA.map(f => '/home/assets/mizzle/global/scale/' + f + '.jpg'));
    const GLYPH = ['Aa', 'Ñ', 'Ç', 'あ'], AUD = ['#F5C24C', '#B49CF6', '#F08A5D'];
    const BIG = [], SMALL = [];
    function prerender(img, w, name) {
      const h = Math.round(w * 1.25), c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d');
      x.beginPath(); if (x.roundRect) x.roundRect(0, 0, w, h, w * .08); else x.rect(0, 0, w, h); x.clip();
      const sy0 = 0, sw0 = img.naturalWidth, sh0 = img.naturalHeight - sy0;
      let sw = sw0, sh = sw0 * 1.25;
      if (sh > sh0) { sh = sh0; sw = sh0 / 1.25; }
      x.drawImage(img, (sw0 - sw) / 2, sy0 + (sh0 - sh) * .3, sw, sh, 0, 0, w, h);
      return c;
    }
    if (SC) ALL.forEach((f, i) => {
      const img = new Image(); img.decoding = 'async';
      img.onload = () => { BIG[i] = prerender(img, 360, f); SMALL[i] = prerender(img, 72, f); };
      img.src = f;
    });
    // extra tiles pick their image by a hash of their index, so the grid reads mixed, with no stripes at any column count
    const imgFor = i => (i < NI ? i : NI + Math.floor((Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1) * (ALL.length - NI)));
    let TW = 0, TH = 0, n = NI, GL = null, step = 0, detT = 0, shown = -1, lastCount = -1, flyF = 0;
    const st = [];
    const fam = () => getComputedStyle(document.body).fontFamily;
    function grid(c) {
      const pw = TW * .92, ph = TH * .88;
      let best = null;
      for (let cols = 1; cols <= c; cols++) {
        const rows = Math.ceil(c / cols), cw = Math.min(pw / cols, ph / (rows * 1.25));
        if (!best || cw > best.cw) best = { cols, rows, cw };
      }
      best.ch = best.cw * 1.25; best.gx = (TW - best.cols * best.cw) / 2; best.gy = (TH - best.rows * best.ch) / 2;
      return best;
    }
    const slot = (i, G) => { const pad = Math.max(.6, G.cw * .05); return { x: G.gx + (i % G.cols) * G.cw + pad, y: G.gy + Math.floor(i / G.cols) * G.ch + pad, w: G.cw - pad * 2 }; };
    function layout2() {
      if (!SC) return;
      const r = stageS.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      TW = r.width; TH = r.height;
      tcv.width = Math.max(1, Math.round(TW * dpr)); tcv.height = Math.max(1, Math.round(TH * dpr));
      tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lastCount = -1;
      for (let i = 0; i < NI; i++) st[i] = null;
    }
    function drawTile(i, s) {
      const w = s.w, h = w * 1.25, x = s.x, y = s.y, k = imgFor(i);
      const srcI = (w > 60 ? BIG[k] : SMALL[k]) || null;
      tctx.globalAlpha = s.a;
      if (srcI) tctx.drawImage(srcI, x, y, w, h); else { tctx.fillStyle = '#E3E1DD'; tctx.fillRect(x, y, w, h); }
      if (n > NI * 8 + 1 && w > 14) {
        const rr = w * .14, bx = x + w * .1 + rr, by = y + w * .1 + rr;
        tctx.fillStyle = '#fff'; tctx.beginPath(); tctx.arc(bx, by, rr, 0, 6.283); tctx.fill();
        if (w > 26) { tctx.fillStyle = '#141414'; tctx.font = `600 ${Math.round(rr * 1.05)}px system-ui, sans-serif`; tctx.textAlign = 'center'; tctx.textBaseline = 'middle'; tctx.fillText(GLYPH[Math.floor(i / (NI * 8)) % 4], bx, by + rr * .05); tctx.textAlign = 'left'; tctx.textBaseline = 'alphabetic'; }
      }
      if (n > NI * 32 + 1) { tctx.fillStyle = AUD[Math.floor(i / (NI * 32)) % 3]; tctx.fillRect(x + w * .1, y + h * .88, w * .5, Math.max(1.5, h * .05)); }
      tctx.globalAlpha = 1;
    }
    function frame2(P) {
      if (!TW) layout2();
      if (!TW || !TH) return;
      const s = P < .2 ? 0 : P < .42 ? 1 : P < .64 ? 2 : P < .86 ? 3 : 4;
      if (s !== step) {
        step = s;
        eqS.forEach((sp, i) => sp.classList.toggle('on', i <= s));
        countS.classList.remove('bump'); void countS.offsetWidth; countS.classList.add('bump');
        detS.classList.add('swap'); clearTimeout(detT);
        detT = setTimeout(() => { detS.textContent = DETAILS_C[s]; detS.classList.remove('swap'); }, 200);
      }
      const MAX = NI * 96, target = s === 0 ? NI : s === 1 ? NI * 8 : s === 2 ? NI * 32 : MAX;
      n += (target - n) * (reduce ? 1 : .07);
      const count = Math.max(NI, Math.min(MAX, Math.round(n)));
      if (count !== lastCount) { GL = grid(count); lastCount = count; }
      if (count !== shown) { shown = count; countS.innerHTML = `<b>${fmt(count)}</b> pieces`; }
      // the total in the line lights up the moment the pill reaches it
      eqS[eqS.length - 1].classList.toggle('on', s >= 4 || count >= MAX);
      tctx.clearRect(0, 0, TW, TH);
      const k = reduce ? 1 : .14;
      for (let i = 0; i < count; i++) {
        const tg = slot(i, GL);
        let q = st[i];
        if (!q) {
          // the six landed images sit in place; every other tile spins out of the image of its insight
          const o = i < NI ? null : st[i % NI];
          q = st[i] = o ? { x: o.x, y: o.y, w: o.w * .5, a: 0 } : { x: tg.x, y: tg.y, w: tg.w, a: 1 };
        }
        q.x += (tg.x - q.x) * k; q.y += (tg.y - q.y) * k; q.w += (tg.w - q.w) * k; q.a += (1 - q.a) * k;
        if (i < NI && flyF < 1) continue;
        drawTile(i, q);
      }
      for (let i = count; i < st.length; i++) {
        const q = st[i]; if (!q) continue;
        q.a *= .75; if (q.a < .02) st[i] = null; else drawTile(i, q);
      }
    }

    /* ---- the hand-off: the six images fly from the canvas into Scale (version B's flight) ---- */
    const flyers = $$('.fly img', JC.parentElement);
    function fly() {
      if (!SC) return;
      const rB = track.getBoundingClientRect(), rS = trackS.getBoundingClientRect();
      const d1 = rB.bottom - (STICKY_TOP + stk.offsetHeight), d2 = rS.top - STICKY_TOP;
      flyF = d1 > 0 ? 0 : d2 < 0 ? 1 : clamp(-d1 / Math.max(1, -d1 + d2));
      const on = flyF > 0 && flyF < 1 && L && TW;
      flyers.forEach((im, g) => {
        if (!on) { sv(im, 'opacity', '0'); return; }
        const a = ims[g].getBoundingClientRect(), sr = stageS.getBoundingClientRect(), tg = slot(g, grid(NI));
        const e = inOut(flyF), lift = Math.sin(Math.PI * flyF) * -40;
        const x = lerp(a.left, sr.left + tg.x, e), y = lerp(a.top, sr.top + tg.y, e) + lift;
        const w = lerp(a.width, tg.w, e), h = lerp(a.height, tg.w * 1.25, e);
        sv(im, 'opacity', '1');
        sv(im, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`);
        sv(im, 'width', w.toFixed(1) + 'px'); sv(im, 'height', h.toFixed(1) + 'px');
      });
    }


    function layout() { layout1(); layout2(); }
    function frame(t) {
      if (!JC.offsetParent) return;
      fly();
      const r = track.getBoundingClientRect();
      if (L && r.top < innerHeight && r.bottom > 0) draw(holdP(.45), t);
      if (!SC) return;
      const r2 = trackS.getBoundingClientRect();
      if (r2.top < innerHeight && r2.bottom > 0) frame2(clamp((STICKY_TOP - r2.top) / Math.max(1, trackS.offsetHeight - stickyS.offsetHeight)));
    }
    return { layout, frame };
  })();

  /* ---------- layout ---------- */
  function relayout() { vC.layout(); }
  relayout();

  /* ---------- hero background: tinted dot field (2026-12-10, option F from mocks/hero-bg/) ----------
     A faint dot grid in .hero__bg, behind the hero's content. Four soft colour pools (lilac, mango, mint, sky)
     drift slowly near the edges and tint the dots they pass over; a pointer carries a fifth, deep-lilac pool.
     Dots under the headline, subhead and buttons are faded out so the copy stays clean.
     Canvas, ~30 fps, paused when the hero is off screen or the tab is hidden; reduced motion = one still frame;
     touch screens get the ambient drift only. */
  (() => {
    const hero = $('#top'), layer = hero && $('.hero__bg', hero), copy = hero && $('.hero__copy', hero);
    if (!layer || !copy) return;
    const DEEP = [124, 92, 226], INK = [20, 20, 20];
    const POOLS = [[180, 156, 246], [245, 194, 76], [143, 214, 189], [142, 197, 244]];
    const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
    const mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
    const cv = document.createElement('canvas'), cx = cv.getContext('2d');
    let W = 0, H = 0, C = null, stacked = false;
    function measure() {
      const h = hero.getBoundingClientRect(), r = copy.getBoundingClientRect();
      W = h.width; H = h.height; stacked = innerWidth < 1024;
      C = { cx: r.left - h.left + r.width / 2, cy: r.top - h.top + r.height / 2, w: r.width, h: r.height };
      const d = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(W * d); cv.height = Math.round(H * d); cx.setTransform(d, 0, 0, d, 0, 0);
    }
    const P = { x: 0, y: 0, t: -1e9, on: false };
    let fx = 0, fy = 0;
    const at = e => { const h = hero.getBoundingClientRect(); P.x = e.clientX - h.left; P.y = e.clientY - h.top; P.t = performance.now(); P.on = true; };
    if (fine) {
      hero.addEventListener('pointermove', at, { passive: true });
      hero.addEventListener('pointerleave', () => { P.on = false; });
    }
    const live = () => P.on && performance.now() - P.t < 2500;

    function frame(t) {
      const sp = stacked ? 20 : 24, R = Math.max(W, H) * (stacked ? .42 : .3), Rp = stacked ? 110 : 170;
      const B = [
        [W * (.16 + .12 * Math.sin(t * .00011)), H * (.76 + .12 * Math.cos(t * .00013))],
        [W * (.86 + .08 * Math.sin(t * .00009 + 2)), H * (.82 + .1 * Math.sin(t * .00012))],
        [W * (.84 + .1 * Math.cos(t * .0001 + 1)), H * (.14 + .1 * Math.sin(t * .00014))],
        [W * (.1 + .08 * Math.cos(t * .00012 + 3)), H * (.22 + .1 * Math.cos(t * .0001))]
      ];
      const p = live();
      if (p) { fx += (P.x - fx) * .14; fy += (P.y - fy) * .14; }
      cx.clearRect(0, 0, W, H);
      for (let y = sp / 2; y < H; y += sp) for (let x = sp / 2; x < W; x += sp) {
        let sw = 0, r0 = 0, g0 = 0, b0 = 0;
        for (let i = 0; i < 4; i++) {
          const d = Math.hypot(x - B[i][0], y - B[i][1]);
          if (d < R) { const w = (1 - d / R) ** 2, c = POOLS[i]; sw += w; r0 += c[0] * w; g0 += c[1] * w; b0 += c[2] * w; }
        }
        if (p) {
          const d = Math.hypot(x - fx, y - fy);
          if (d < Rp) { const w = (1 - d / Rp) ** 2 * 1.4; sw += w; r0 += DEEP[0] * w; g0 += DEEP[1] * w; b0 += DEEP[2] * w; }
        }
        const k = Math.min(1, sw), c = sw ? mix(INK, [r0 / sw, g0 / sw, b0 / sw], Math.min(1, k * 2.2)) : INK;
        cx.fillStyle = rgba(c, .06 + k * .5); cx.beginPath(); cx.arc(x, y, 1 + k * .8, 0, 6.2832); cx.fill();
      }
      // fade the dots under the copy (a soft ellipse cut out of the canvas)
      const ry = C.h * .62 + 28, rx = C.w * .58 + 36;
      cx.save(); cx.globalCompositeOperation = 'destination-out'; cx.translate(C.cx, C.cy); cx.scale(rx / ry, 1);
      const g = cx.createRadialGradient(0, 0, 0, 0, 0, ry);
      g.addColorStop(0, 'rgba(0,0,0,.7)'); g.addColorStop(.65, 'rgba(0,0,0,.49)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, ry, 0, 6.2832); cx.fill(); cx.restore();
    }

    let visible = true, raf = 0, last = 0, started = false;
    const loop = () => {
      if (raf || reduce || !started || !visible || document.hidden) return;
      const tick = now => { raf = 0; if (!visible || document.hidden) return; if (now - last > 30) { last = now; frame(now); } raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
    };
    new IntersectionObserver(es => { visible = es[0].isIntersecting; loop(); }).observe(hero);
    document.addEventListener('visibilitychange', loop);
    let rt;
    new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (!started) return; measure(); if (reduce) frame(0); }, 120); }).observe(hero);
    // start once fonts and the hero's entrance have settled, so the copy is measured where it ends up
    fontsReady.then(() => setTimeout(() => {
      layer.appendChild(cv); measure(); started = true;
      frame(reduce ? 0 : performance.now()); requestAnimationFrame(() => layer.classList.add('is-on'));
      loop();
    }, reduce ? 0 : 1400));
  })();

  /* ---------- hero examples: seven Signal → Insight → Content trios (2026-12-10) ----------
     The first trio is in the HTML. Every 4.9 s the three cards flip in turn, left to right, to the next one
     (the segment under the row fills as the clock; its animationend moves on). Search queries type themselves in. Hover or keyboard focus pauses,
     so does scrolling the hero off screen; a dot jumps to that trio. Reduced motion: no autoplay, the dots
     still switch (instantly). Seven sectors, seven invented brands (mizzle is the beauty one), global audience. */
  (() => {
    const row = $('.hero .hx'), dotsEl = $('.hero .hx__dots');
    if (!row || !dotsEl) return;
    const sig = $('.hx__sig', row), ins = $('.hx__ins', row), con = $('.hx__con', row);
    const tag = $('.hx__tag', sig), meta = $('.hx__time', sig), qIc = $('.hx__q svg', sig), qTx = $('.hx__q span', sig);
    const insP = $('p', ins), img = $('img', con);
    const IC = {
      search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
      reddit: '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
      weather: '<path d="M7 16a4.5 4.5 0 1 1 .9-8.9A5.5 5.5 0 0 1 18.5 9 3.5 3.5 0 0 1 17 16"/><path d="m9 19-1 2M13 19l-1 2M17 19l-1 2"/>',
      comment: '<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3 20.5l1.4-4.9A8.5 8.5 0 1 1 21 11.5z"/>',
      forum: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17.5" cy="9" r="2.4"/><path d="M16 14a5 5 0 0 1 5.5 5"/>',
      trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
      qa: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.4"/><path d="M12 17h.01"/>'
    };
    const G = '/home/assets/hero/';
    const T = [
      { src: 'Search', c: 'var(--lilac)', ic: 'search', meta: '11:48 pm', q: 'high protein dinner delivered after 11pm',
        ins: 'Late shifts eat dinner at midnight. <b>They want real food, not fast food.</b>',
        img: '1-food.jpg', alt: "Night Bowl ad: a woman sets down a steaming grain bowl in a night kitchen, city lights behind; hook 'real dinner. after midnight.'" },
      { src: 'Reddit', c: 'var(--coral)', ic: 'reddit', meta: 'r/curlyhair', q: 'tried 5 serums this year. every one is greasy by lunch',
        ins: 'Nobody needs another serum. <b>They’re tired of trying them.</b>',
        img: '2-beauty.jpg', alt: "mizzle carousel card: four crossed-out serum bottles and Rain Check on terracotta; hook 'serum #5 is the last one you’ll try.'" },
      { src: 'Weather', c: 'var(--sky)', ic: 'weather', meta: 'Seattle', q: '14 days of rain in the forecast. again.',
        ins: 'Grey weeks sell sunshine. <b>Pitch the escape on the rainy days.</b>',
        img: '3-travel.jpg', alt: "Wayfare ad: a woman in a yellow raincoat walks out of a turquoise sea; hook '14 days of rain? 4 hours to sun.'" },
      { src: 'Comments', c: 'var(--rose)', ic: 'comment', meta: 'on a reel', q: 'why am i always wide awake at 3am',
        ins: 'They’ve heard every sleep tip. <b>They want 3am to feel quieter.</b>',
        img: '4-wellness.jpg', alt: "Calmwave ad: a man asleep in a soft headband in a dusky mauve bedroom; hook '3am, but calmer.'" },
      { src: 'Forum', c: 'var(--mint)', ic: 'forum', meta: 'money forum', q: 'just found 9 subscriptions i forgot i pay for',
        ins: 'People don’t leak money on big things. <b>They leak it on small ones.</b>',
        img: '5-finance.jpg', alt: "Pocketwise ad on mint: a phone listing subscriptions, three crossed off; hook 'found: $47 a month.'" },
      { src: 'Trends', c: 'var(--mango)', ic: 'trend', meta: 'this summer', q: '“EV road trip charging stops”, up 3× since June',
        ins: 'Range isn’t the worry any more. <b>The stops are.</b>',
        img: '6-automotive.jpg', alt: "Kestrel Motors ad: a driver with a coffee beside an electric car charging on a sunset coast; hook '480 km. one coffee stop.'" },
      { src: 'Q&A', c: '#D9D5F7', ic: 'qa', meta: 'product page', q: 'is this ok for a 12 year old dog with a sensitive tummy?',
        ins: 'Owners don’t shop for dog food. <b>They shop for their dog’s age.</b>',
        img: '7-pet-care.jpg', alt: "Pebble Paws ad on cherry red: a grey-muzzled golden retriever beside a bowl and a bag of food; hook 'made for year 12.'" }
    ];
    const N = T.length;
    let cur = 0, busy = false, typing = 0;

    // typing: the query is laid out in full from the start (the untyped rest is transparent), so the card
    // never changes size; characters move from the ghost into the typed part, a caret blinks between them
    function ghost(text) { clearTimeout(typing); qTx.innerHTML = '<span class="hx__typed"></span><i class="hx__caret" aria-hidden="true"></i><span class="hx__ghost"></span>'; qTx.lastChild.textContent = text; }
    function typeIn() {
      const typed = $('.hx__typed', qTx), rest = $('.hx__ghost', qTx), caret = $('.hx__caret', qTx);
      if (!typed || !rest) return;
      const step = () => {
        const g = rest.textContent;
        if (!g) { typing = setTimeout(() => caret.remove(), 900); return; }
        typed.textContent += g[0]; rest.textContent = g.slice(1);
        typing = setTimeout(step, g[0] === ' ' ? 55 : 28 + Math.random() * 34);
      };
      step();
    }

    // the dots: one per trio; the current one is a pill that fills as the clock
    dotsEl.innerHTML = T.map((t, i) => `<button class="hx__dot" type="button" aria-label="Example ${i + 1} of ${N}: ${t.src}"${i ? '' : ' aria-current="true"'}></button>`).join('');
    const dots = $$('.hx__dot', dotsEl);

    const fill = {
      sig: t => { tag.textContent = t.src; tag.style.background = t.c; meta.textContent = t.meta; qIc.innerHTML = IC[t.ic];
        if (t.ic === 'search' && !reduce) ghost(t.q); else qTx.textContent = t.q; },
      ins: t => { insP.innerHTML = t.ins; },
      con: t => { img.src = G + t.img; img.alt = t.alt; }
    };
    const P = 'perspective(1100px) ';
    const flip = (el, swap, delay) => new Promise(res => {
      const a = el.animate([{ transform: P + 'rotateY(0deg)' }, { transform: P + 'rotateY(90deg)' }],
        { duration: 210, delay, easing: 'cubic-bezier(.55,0,.8,.2)', fill: 'forwards' });
      a.onfinish = () => {
        swap();
        const b = el.animate([{ transform: P + 'rotateY(-90deg)' }, { transform: P + 'rotateY(0deg)' }],
          { duration: 390, easing: 'cubic-bezier(.16,1,.3,1)' });
        a.cancel(); b.onfinish = res;
      };
    });
    const preload = i => { const im = new Image(); im.src = G + T[i].img; return im.decode ? im.decode().catch(() => {}) : Promise.resolve(); };

    async function go(n) {
      if (busy || n === cur) return;
      busy = true; clearTimeout(typing);
      const t = T[n];
      dots.forEach((d, i) => i === n ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
      await preload(n);
      if (reduce) { fill.sig(t); fill.ins(t); fill.con(t); }
      else await Promise.all([flip(sig, () => fill.sig(t), 0), flip(ins, () => fill.ins(t), 130), flip(con, () => fill.con(t), 260)]);
      cur = n; busy = false;
      if (t.ic === 'search' && !reduce) typeIn();
      preload((n + 1) % N);
    }
    dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
    // the current dash's fill animation is the clock; if a flip is still running when it ends, move on right after
    const next = () => busy ? setTimeout(next, 120) : go((cur + 1) % N);
    dotsEl.addEventListener('animationend', e => { if (e.target.getAttribute('aria-current') === 'true') next(); });

    // pause: hover (real pointers only), KEYBOARD focus inside the row or the dots, hero off screen.
    // (2026-12-11: a mouse click used to leave focus on the dot and pause the carousel for good.)
    const why = new Set();
    const set = (k, on) => { on ? why.add(k) : why.delete(k); dotsEl.classList.toggle('is-paused', why.size > 0); };
    if (window.matchMedia('(hover:hover)').matches) {
      [row, dotsEl].forEach(el => { el.addEventListener('pointerenter', () => set('hover', true)); el.addEventListener('pointerleave', () => set('hover', false)); });
    }
    const kbFocus = e => { try { return e.target.matches(':focus-visible'); } catch (_) { return false; } };
    [row, dotsEl].forEach(el => { el.addEventListener('focusin', e => set('focus', kbFocus(e))); el.addEventListener('focusout', () => set('focus', false)); });
    new IntersectionObserver(es => set('off', !es[0].isIntersecting)).observe(row);
    // don't start the clock until the hero's own entrance has played
    set('intro', true);
    const startClock = () => {
      // the first trio (Search) types in as its card arrives, then the clock starts
      if (!reduce && T[0].ic === 'search') { ghost(T[0].q); setTimeout(typeIn, 900); }
      setTimeout(() => set('intro', false), reduce ? 0 : 2200);
    };
    if (doc.classList.contains('ready')) startClock(); else new MutationObserver((m, o) => { if (doc.classList.contains('ready')) { o.disconnect(); startClock(); } }).observe(doc, { attributes: true, attributeFilter: ['class'] });
    preload(1);
  })();

  /* ---------- nav ---------- */
  const menuLinks = $$('.menu a'), hero = $('.hero'), sysEl = $('#system');
  const prEl = $('#pricing');
  let navOn = null;

  /* ---------- main loop ---------- */
  const jcEl = $('#signals-c'), scEl = $('#scale-c'), mkEl = $('#pillars');
  function loop(t) {
    if (lenis) lenis.raf(t);
    vC.frame(t);
    const mid = vh * .5, inside = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.top < mid && r.bottom > mid; };
    // nothing is lit on the hero; each item lights only while its own section crosses the middle of the screen
    let on = '';
    if (inside(jcEl)) on = 'signals';
    else if (inside(scEl)) on = 'scale';
    else if (inside(mkEl)) on = 'make';
    else if (inside(sysEl)) on = 'system';
    else if (inside(prEl)) on = 'pricing';
    if (on !== navOn) { navOn = on; menuLinks.forEach(a => a.classList.toggle('on', a.dataset.s === on)); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* ---------- 4. What we make: content, creators, commerce ----------
     Desktop: the section pins and scroll steps through the three pillars.
     Narrow screens: all three are open and stacked, each with its own preview,
     and each preview plays its entrance when it scrolls into view. */
  (() => {
    const sec = $('#pillars');
    if (!sec) return;
    const pin = $(':scope > .in', sec), stage = $('.pstage', sec);
    const items = $$('.pitem', sec), panels = $$('.pp', sec);
    const btns = items.map(i => $('.pitem__btn', i));
    const KEYS = items.map(i => i.dataset.p);
    const N = KEYS.length;
    const narrow = window.matchMedia('(max-width:900px)');
    let cur = null, playing = false;

    /* commerce: count the uplift up and tick the rows in, ringing the tags on the page as their rows land */
    const pm = $('.pp--commerce', sec), num = $('.up__n', pm), rows = $$('.up__rows li', pm), rings = $$('.pdp__ring', pm);
    let timers = [], raf = 0;
    function resetUplift() {
      timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
      rows.forEach(r => r.classList.toggle('on', false)); rings.forEach(r => r.classList.toggle('lit', false));
      num.textContent = '0';
    }
    function runUplift() {
      resetUplift();
      if (reduce) { num.textContent = '40'; rows.forEach(r => r.classList.add('on')); rings.forEach(r => r.classList.add('lit')); return; }
      const t0 = performance.now(), D = 1500;
      const count = t => { const k = clamp((t - t0) / D); num.textContent = Math.round(40 * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(count); };
      raf = requestAnimationFrame(count);
      rows.forEach((r, i) => timers.push(setTimeout(() => {
        r.classList.add('on');
        rings.forEach(g => { if (+g.dataset.row === i) g.classList.add('lit'); });
      }, 350 + i * 170)));
    }

    /* desktop: one pillar open at a time, chosen by scroll */
    function set(k) {
      if (k === cur) return;
      const was = cur;
      cur = k;
      items.forEach((i, n) => {
        const on = KEYS[n] === k;
        i.classList.toggle('is-on', on);
        btns[n].setAttribute('aria-expanded', on);
      });
      panels.forEach(p => { const on = p.dataset.p === k; p.classList.toggle('is-on', on); p.setAttribute('aria-hidden', !on); });
      if (k === 'commerce' && was !== 'commerce') runUplift();
      else if (k !== 'commerce') resetUplift();
    }

    // scroll distance while pinned, and the scroll position where pillar n starts
    const span = () => sec.offsetHeight - pin.offsetHeight;
    const pinTop = () => sec.getBoundingClientRect().top + scrollY - STICKY_TOP;
    function goTo(n) {
      const y = pinTop() + span() * (n + .06) / N;
      if (lenis) lenis.scrollTo(y, { duration: 1.1 });
      else scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    }
    btns.forEach((b, n) => {
      b.addEventListener('click', () => { if (!narrow.matches) goTo(n); });
      b.addEventListener('keydown', e => {
        if (narrow.matches) return;
        const to = e.key === 'ArrowDown' ? n + 1 : e.key === 'ArrowUp' ? n - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? N - 1 : null;
        if (to === null) return;
        e.preventDefault();
        const t = (to + N) % N;
        btns[t].focus(); goTo(t);
      });
    });

    function tick() {
      if (!narrow.matches) {
        const r = sec.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) {
          const p = clamp((STICKY_TOP - r.top) / Math.max(1, span()));
          const n = Math.min(N - 1, Math.floor(p * N));
          set(KEYS[n]);
          items.forEach((it, m) => sv(it, '--p', (m === n ? clamp(p * N - n) : 0).toFixed(3)));
        }
      }
      requestAnimationFrame(tick);
    }

    /* narrow: every preview lives in its own item; each plays once when seen */
    const seen = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting || !narrow.matches) return;
      const p = e.target;
      if (!p.classList.contains('is-on')) { p.classList.add('is-on'); if (p === pm) runUplift(); }
    }), { threshold: .35 });

    function layout() {
      if (narrow.matches) {
        items.forEach((it, n) => {
          $('.pitem__in', it).appendChild(panels[n]);
          btns[n].setAttribute('aria-expanded', 'true'); btns[n].disabled = true;
        });
        panels.forEach(p => { p.classList.toggle('is-on', false); p.removeAttribute('aria-hidden'); seen.observe(p); });
        resetUplift(); cur = null;
      } else {
        panels.forEach(p => { seen.unobserve(p); stage.appendChild(p); });
        btns.forEach(b => { b.disabled = false; });
        cur = null; set(KEYS[0]);
      }
    }

    // load the video still once the section is close
    new IntersectionObserver((es, o) => {
      if (!es[0].isIntersecting) return;
      $$('img[data-src]', sec).forEach(im => { if (im.dataset.src) im.src = im.dataset.src; im.removeAttribute('data-src'); });
      o.disconnect();
    }, { rootMargin: '600px 0px' }).observe(sec);

    narrow.addEventListener('change', layout);
    layout();
    requestAnimationFrame(tick);
  })();

  /* ---------- 5–7: reveals, pricing switch, FAQ ---------- */
  (() => {
    // trust + pricing play their entrance once, when they come into view
    const rv = $$('[data-reveal]');
    if (reduce || !('IntersectionObserver' in window)) rv.forEach(e => e.classList.add('seen'));
    else {
      const io = new IntersectionObserver(es => es.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); }
      }), { rootMargin: '0px 0px -22% 0px' });
      rv.forEach(e => io.observe(e));
    }

    // pricing: monthly / annual (radiogroup, arrow keys switch)
    const bill = $('.bill');
    if (bill) {
      const btns = $$('button', bill);
      const fit = () => {
        const b = btns.find(x => x.getAttribute('aria-checked') === 'true');
        sv(bill, '--w', b.offsetWidth + 'px'); sv(bill, '--x', b.offsetLeft + 'px');
      };
      const choose = (b, focus) => {
        btns.forEach(x => { const on = x === b; x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; });
        if (focus) b.focus();
        fit();
        const k = b.dataset.b;
        $$('.plan__v').forEach(v => {
          v.textContent = v.dataset[k];
          v.classList.toggle('flip', false); void v.offsetWidth; v.classList.toggle('flip', !reduce);
        });
        $$('.plan__bill[data-m]').forEach(p => { p.textContent = p.dataset[k]; });
      };
      btns.forEach(b => {
        b.addEventListener('click', () => choose(b));
        b.addEventListener('keydown', e => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
          e.preventDefault();
          choose(btns[(btns.indexOf(b) + 1) % btns.length], true);
        });
      });
      fit();
      requestAnimationFrame(() => bill.classList.add('ready'));
      if (document.fonts) document.fonts.ready.then(fit);
      addEventListener('resize', fit);
    }

    // FAQ: one open at a time, first open by default (as on juicelabs.ai)
    const qs = $$('.q');
    const qb = qs.map(q => $('.q__btn', q));
    qs.forEach((q, i) => {
      qb[i].addEventListener('click', () => {
        const open = !q.classList.contains('is-on');
        qs.forEach((x, j) => { const on = x === q && open; x.classList.toggle('is-on', on); qb[j].setAttribute('aria-expanded', on); });
      });
      qb[i].addEventListener('keydown', e => {
        const to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? qs.length - 1 : null;
        if (to === null) return;
        e.preventDefault();
        qb[(to + qs.length) % qs.length].focus();
      });
    });
  })();

  let rT = 0, lastW = vw, lastH = vh;
  addEventListener('resize', () => {
    clearTimeout(rT);
    rT = setTimeout(() => {
      vw = innerWidth; vh = innerHeight;
      if (vw === lastW && Math.abs(vh - lastH) < 120) return;
      lastW = vw; lastH = vh;
      relayout();
    }, 140);
  });
  if (reduce) $$('animateMotion').forEach(m => m.remove());
})();

/* ---------- Book a demo: the live site's popup (2026-12-10) ----------
   Every [data-demo] link opens juicelabs.ai's own waitlist popup (the React
   WaitlistPopup, same form and Supabase submission) by loading /book-a-demo?embed=1
   from the React app in a transparent full-screen iframe. The popup posts
   "juice:waitlist-closed" when it closes, and the iframe is removed.
   Only works where the React app serves /book-a-demo (juicelabs.ai and its
   Vercel previews); on the local v2 server (port 8765) the link just goes to /book-a-demo. */
(function () {
  if (location.port === '8765') return; // the local v2 server (python3 -m http.server 8765) has no /book-a-demo
  let frame = null, opener = null;
  function closeDemo() {
    if (!frame) return;
    frame.remove(); frame = null;
    document.documentElement.style.overflow = '';
    if (opener) opener.focus();
  }
  function openDemo(e) {
    e.preventDefault();
    if (frame) return;
    opener = e.currentTarget;
    frame = document.createElement('iframe');
    frame.src = '/book-a-demo?embed=1';
    frame.title = 'Book a demo';
    frame.setAttribute('style', 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:transparent;color-scheme:normal;opacity:0;transition:opacity .2s');
    frame.addEventListener('load', function () { if (frame) { frame.style.opacity = '1'; frame.focus(); } });
    document.documentElement.style.overflow = 'hidden';
    document.body.appendChild(frame);
  }
  window.addEventListener('message', function (e) {
    if (e.origin === location.origin && e.data === 'juice:waitlist-closed') closeDemo();
  });
  document.querySelectorAll('[data-demo]').forEach(function (a) { a.addEventListener('click', openDemo); });
})();

