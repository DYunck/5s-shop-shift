/* 5S Shop Shift: a small browser game that teaches the lean 5S method.
   Plain JavaScript, no build step. Each of the five S's is one playable stage. */
(() => {
  'use strict';

  // ---------- helpers ----------
  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rand = (min, max) => Math.random() * (max - min) + min;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const fmt = (ms) => (ms / 1000).toFixed(1) + 's';
  const starStr = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

  let cleanups = [];
  function clearScreen() { cleanups.forEach((f) => f()); cleanups = []; }
  function render(html) { clearScreen(); app.innerHTML = html; window.scrollTo(0, 0); }
  function every(fn, ms) { const id = setInterval(fn, ms); cleanups.push(() => clearInterval(id)); return id; }
  function after(fn, ms) { const id = setTimeout(fn, ms); cleanups.push(() => clearTimeout(id)); return id; }
  function onKey(fn) { document.addEventListener('keydown', fn); cleanups.push(() => document.removeEventListener('keydown', fn)); }

  let toastTimer;
  function toast(msg, kind = '', ms = 2200) {
    toastEl.textContent = msg;
    toastEl.className = 'toast show ' + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.className = 'toast'; }, ms);
  }

  // ---------- tiny sound ----------
  let soundOn = localStorage.getItem('5s-sound') !== 'off';
  let actx;
  function beep(freq = 600, dur = 0.08, type = 'sine', vol = 0.06) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(); const g = actx.createGain();
      o.type = type; o.frequency.value = freq; g.gain.value = vol;
      o.connect(g); g.connect(actx.destination);
      o.start(); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur); o.stop(actx.currentTime + dur);
    } catch (e) { /* audio not available */ }
  }
  const seq = (notes, step = 0.07, type = 'square', vol = 0.035) => notes.forEach((f, i) => setTimeout(() => f && beep(f, step * 1.1, type, vol), i * step * 1000));
  const sfx = {
    good: () => seq([988, 1319], 0.05),
    bad: () => seq([220, 165, 110], 0.07, 'sawtooth', 0.03),
    tick: () => beep(1568, 0.025, 'square', 0.02),
    coin: () => seq([988, 1319, 1319, 1319], 0.06),
    ready: () => beep(784, 0.12, 'square', 0.04),
    go: () => beep(1568, 0.25, 'square', 0.04),
    win: () => seq([523, 659, 784, 1047, 0, 784, 1047, 1047], 0.09),
    fanfare: () => seq([392, 523, 659, 784, 659, 784, 1047, 0, 1047, 1175, 1319, 1568], 0.1),
  };

  // ---------- pixel-art sprites ----------
  // Every emoji in the game is redrawn at 16x16 pixels and scaled up with crisp edges,
  // which gives the whole cabinet a chunky 8-bit sprite look.
  const EMOJI_RE = /(\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*\uFE0F?)/gu;
  const spriteCache = new Map();
  function sprite(ch) {
    if (spriteCache.has(ch)) return spriteCache.get(ch);
    let url = null;
    try {
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const g = c.getContext('2d');
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '14px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
      g.fillText(ch, 8, 9);
      const data = g.getImageData(0, 0, 16, 16).data;
      let any = false; for (let i = 3; i < data.length; i += 4) if (data[i] > 0) { any = true; break; }
      if (any) url = c.toDataURL();
    } catch (e) { url = null; }
    spriteCache.set(ch, url);
    return url;
  }
  function pxify(root) {
    if (!root) return;
    if (root.nodeType === 3) { pxText(root); return; }
    if (root.nodeType !== 1 || root.closest('input,textarea,script,style,.no-px')) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = []; let n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(pxText);
  }
  function pxText(node) {
    const t = node.nodeValue;
    if (!t || !node.parentNode) return;
    EMOJI_RE.lastIndex = 0;
    if (!EMOJI_RE.test(t)) return;
    if (node.parentNode.closest && node.parentNode.closest('input,textarea,.no-px')) return;
    const frag = document.createDocumentFragment();
    let last = 0; EMOJI_RE.lastIndex = 0; let m;
    while ((m = EMOJI_RE.exec(t))) {
      const url = sprite(m[0]);
      if (!url) continue;
      if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
      const img = document.createElement('img'); img.className = 'px'; img.src = url; img.alt = m[0]; img.draggable = false;
      frag.appendChild(img); last = m.index + m[0].length;
    }
    if (last === 0) return;
    if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
    node.parentNode.replaceChild(frag, node);
  }
  new MutationObserver((muts) => {
    muts.forEach((mu) => {
      if (mu.type === 'characterData') pxText(mu.target);
      else mu.addedNodes.forEach((nd) => pxify(nd));
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  pxify(document.body);

  function floaty(text, el) {
    if (!el || !el.getBoundingClientRect) return;
    const r = el.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'floaty'; f.textContent = text;
    f.style.left = (r.left + r.width / 2 - 20) + 'px'; f.style.top = (r.top) + 'px';
    document.body.appendChild(f); setTimeout(() => f.remove(), 900);
  }
  const pad = (n) => String(Math.max(0, Math.round(n))).padStart(6, '0');
  const soundBtn = document.getElementById('soundBtn');
  const paintSound = () => { soundBtn.textContent = soundOn ? '🔊' : '🔇'; };
  soundBtn.onclick = () => { soundOn = !soundOn; localStorage.setItem('5s-sound', soundOn ? 'on' : 'off'); paintSound(); };
  paintSound();

  // ---------- progress ----------
  let results = {};
  try { results = JSON.parse(localStorage.getItem('5s-results') || '{}'); } catch (e) { results = {}; }
  function saveResult(id, res) {
    const prev = results[id] || { stars: 0, points: 0 };
    results[id] = { stars: Math.max(prev.stars || 0, res.stars), points: Math.max(prev.points || 0, res.points || 0) };
    localStorage.setItem('5s-results', JSON.stringify(results));
    paintStars();
  }
  function totalStars() { return Object.values(results).reduce((s, r) => s + (r.stars || 0), 0); }
  function totalPoints() { return Object.values(results).reduce((s, r) => s + (r.points || 0), 0); }
  let hiscores = [];
  try { hiscores = JSON.parse(localStorage.getItem('5s-hiscores') || '[]'); } catch (e) { hiscores = []; }
  if (!hiscores.length) hiscores = [
    { n: 'SEN', s: 42000 }, { n: 'KAI', s: 35000 }, { n: 'ZEN', s: 28000 }, { n: 'LEN', s: 21000 }, { n: 'MUD', s: 9000 },
  ];
  const topScore = () => Math.max(totalPoints(), ...hiscores.map((h) => h.s));
  function paintStars() {
    document.getElementById('starTotal').textContent = '⭐' + totalStars() + '/15';
    document.getElementById('scoreTotal').textContent = '1UP ' + pad(totalPoints()) + '  HI ' + pad(topScore());
  }
  function hiTable(highlight = -1) {
    return `<table class="hiscores">${hiscores.slice(0, 5).map((h, i) =>
      `<tr class="${i === highlight ? 'me' : ''}"><td>${i + 1}${['ST', 'ND', 'RD', 'TH', 'TH'][i]}</td><td>${pad(h.s)}</td><td>${h.n}</td></tr>`).join('')}</table>`;
  }
  paintStars();

  // ---------- stage content ----------
  const STAGES = [
    {
      id: 'sort', n: 1, en: 'Sort', jp: 'Seiri (整理)', icon: '🗂️', color: 'var(--s1)',
      what: 'Go through everything in the work area and keep only what the job actually needs. Everything else gets a red tag and leaves.',
      why: 'Clutter hides the things you need, eats space, and creates safety hazards. You cannot organize a mess, so you shrink it first.',
      how: 'Your work order is to build a birdhouse. Items slide onto your bench one at a time. Keep what the job needs, and red-tag the rest. Use the buttons, or the ← and → keys.',
      takeaway: 'Sort is about deciding, not cleaning. Ask "Do I need this here, for this work, now?" Anything broken, out of date, duplicated, or unrelated gets a red tag.',
      atWork: 'Run a red-tag blitz: give a team 30 minutes and a roll of red tags. Tagged items go to a holding area for a week before they are disposed of, moved, or returned.',
      run: playSort,
    },
    {
      id: 'set', n: 2, en: 'Set in order', jp: 'Seiton (整頓)', icon: '📐', color: 'var(--s2)',
      what: 'Give every item a home that is labeled and easy to see, with the things you use most kept closest.',
      why: 'Time spent searching is pure waste. When everything has a place, anyone can find it, and everyone can see when something is missing.',
      how: 'First, find tools in the messy pile and see how long it takes. Then hang each tool on a shadow board in the right zone for how often it is used. Finally, find the same tools again.',
      takeaway: '"A place for everything, and everything in its place." Shadow boards, labels, and point-of-use storage cut search time and make missing items obvious at a glance.',
      atWork: 'Spaghetti-map a task: trace every step a person walks for one job. Move the most-used items to where the work happens.',
      run: playSet,
    },
    {
      id: 'shine', n: 3, en: 'Shine', jp: 'Seiso (清掃)', icon: '✨', color: 'var(--s3)',
      what: 'Clean the work area and equipment, and use the cleaning as an inspection.',
      why: 'Grime hides leaks, cracks, and loose parts. When you clean by hand, you find small problems before they turn into breakdowns or injuries.',
      how: 'Scrub the grimy machine by clicking or dragging over the dirt. When cleaning reveals a problem, click it to tag it for repair. One problem keeps making new mess until you find and tag its source.',
      takeaway: 'Cleaning is inspecting. A clean machine shows you its problems. And when the same mess keeps coming back, go after the source instead of cleaning forever.',
      atWork: 'Add a 5-minute shine to the end of each shift, with a short list of things to look for: leaks, wear, loose fasteners, damaged cords.',
      run: playShine,
    },
    {
      id: 'standard', n: 4, en: 'Standardize', jp: 'Seiketsu (清潔)', icon: '📋', color: 'var(--s4)',
      what: 'Turn the first three S\'s into clear, visual standards so every person and every shift does them the same way.',
      why: 'Without a standard, "clean and organized" means something different to everyone. A good standard makes normal and abnormal obvious in seconds.',
      how: 'First, choose the 4 strongest rules for your area\'s 5S standard. Then audit three workstations against the standard photo and click every difference you find.',
      takeaway: 'Good standards are specific and visual: outlines, color codes, labels, and photos of "done". Vague rules like "keep it tidy" cannot be checked, so they cannot be kept.',
      atWork: 'Post a photo of each area in its standard state right at the area. Audits then take seconds: compare what you see with the photo.',
      run: playStandard,
    },
    {
      id: 'sustain', n: 5, en: 'Sustain', jp: 'Shitsuke (躾)', icon: '🔁', color: 'var(--s5)',
      what: 'Make 5S a habit through routines, coaching, and leadership, so the gains last.',
      why: 'Every workplace drifts back toward mess. Rush orders, new people, and shortcuts pile up unless 5S is built into daily routines.',
      how: 'Keep the shop at a high 5S score for 8 weeks. Problems pop up around the floor, so click them to fix them. Use habits to stay ahead: a daily shine clears everything, and coaching the team means fewer problems appear.',
      takeaway: 'Firefighting alone loses. Habits and people do the heavy lifting: short daily routines, regular audits, and coaching make the system hold itself up.',
      atWork: 'Put 5S on the agenda of a daily huddle, rotate audit duty, and celebrate areas that hold the standard.',
      run: playSustain,
    },
  ];
  const stageById = (id) => STAGES.find((s) => s.id === id);

  // ---------- screens ----------
  function home() {
    const cards = STAGES.map((s) => {
      const r = results[s.id];
      return `<button class="stage-card" style="color:${s.color};border-color:${s.color}" data-id="${s.id}">
        <span class="ico">${s.icon}</span>
        <div class="num">${s.n}</div>
        <div class="nm">${s.en.toUpperCase()}</div>
        <div class="jp">${s.jp}</div>
        <div class="stars">${r ? starStr(r.stars) : ''}</div>
      </button>`;
    }).join('');
    const next = STAGES.find((s) => !results[s.id]) || STAGES[0];
    const allDone = STAGES.every((s) => results[s.id]);
    render(`
      <section class="hero">
        <div style="font-size:3.4rem">🧰</div>
        <h1>5S SHOP<br>SHIFT</h1>
        <div class="sub no-px">© 1986 LEAN MACHINE ARCADE</div>
        <p class="tag">You just took over the messiest workshop in town. Master the five S's of workplace organization, one stage at a time, and rack up a high score.</p>
        <div class="press blink">PRESS START</div>
        <div class="row" style="justify-content:center;margin-top:10px">
          <button class="btn big" id="startBtn">${Object.keys(results).length ? '▶ CONTINUE: STAGE ' + next.n : '▶ 1 PLAYER START'}</button>
          ${allDone ? '<button class="btn big good" id="certBtn">🏅 ENTER HIGH SCORE</button>' : ''}
        </div>
      </section>
      <div class="stage-map">${cards}</div>
      <div class="panel center" style="border-color:var(--magenta);margin-bottom:22px">
        <h2 style="color:var(--magenta)">HIGH SCORES</h2>
        ${hiTable()}
      </div>
      <div class="panel">
        <h2>What is 5S?</h2>
        <p>5S is a method for organizing a workplace so that work is safe, fast, and easy to see. It comes from Japanese manufacturing and is a foundation of lean. Each step builds on the one before it.</p>
        <div class="recap">${recapHtml()}</div>
        <p class="muted small">Play the stages in order for the full story, or jump to any stage from the map above. Your stars are saved in this browser.</p>
      </div>
    `);
    $('#startBtn').onclick = () => { sfx.coin(); intro(next.id); };
    if ($('#certBtn')) $('#certBtn').onclick = finale;
    $$('.stage-card').forEach((b) => { b.onclick = () => intro(b.dataset.id); });
  }

  function recapHtml() {
    const short = {
      sort: 'Keep what you need. Red-tag the rest.',
      set: 'A labeled home for everything, most-used closest.',
      shine: 'Clean, and inspect while you clean.',
      standard: 'Make the right way clear and visual.',
      sustain: 'Build habits so it lasts.',
    };
    return STAGES.map((s) => `<div style="border-color:${s.color}"><strong>${s.n}. ${s.en}</strong><br><span class="muted">${s.jp}</span><br>${short[s.id]}</div>`).join('');
  }

  function intro(id) {
    const s = stageById(id);
    render(`
      <div class="panel">
        <div class="row">
          <span class="s-badge" style="background:${s.color}">${s.n}</span>
          <div>
            <h1 style="margin:0">${s.icon} ${s.en}</h1>
            <div class="muted">${s.jp}</div>
          </div>
        </div>
        <div class="intro-grid">
          <div class="box"><h3>What it means</h3><p>${s.what}</p></div>
          <div class="box"><h3>Why it matters</h3><p>${s.why}</p></div>
        </div>
        <div class="box" style="border-color:${s.color}"><h3>How to play</h3><p>${s.how}</p></div>
        <div class="row" style="margin-top:16px">
          <button class="btn ghost" id="backBtn">◀ MAP</button>
          <span class="spacer"></span>
          <button class="btn big" id="goBtn" style="background:${s.color}">Start stage ${s.n}</button>
        </div>
      </div>
    `);
    $('#backBtn').onclick = home;
    $('#goBtn').onclick = () => getReady(s);
  }

  function getReady(s) {
    clearScreen();
    const ov = document.createElement('div');
    ov.className = 'ready';
    document.body.appendChild(ov);
    const steps = [`STAGE ${s.n}`, 'GET READY', '3', '2', '1', 'GO!'];
    let k = 0;
    const tickR = () => {
      if (k >= steps.length) { ov.remove(); s.run(s); return; }
      ov.innerHTML = `<div class="big">${steps[k]}</div><div class="sm">${k < 2 ? s.en.toUpperCase() + ' · ' + s.jp : ''}</div>`;
      (steps[k] === 'GO!' ? sfx.go : sfx.ready)();
      k++;
      setTimeout(tickR, k <= 2 ? 750 : 500);
    };
    tickR();
  }

  function debrief(s, res) {
    res.points = Math.max(0, Math.round(res.points || 0));
    saveResult(s.id, res);
    sfx.win();
    const idx = STAGES.indexOf(s);
    const nextS = STAGES[idx + 1];
    render(`
      <div class="panel center">
        <span class="s-badge" style="background:${s.color}">${s.n}</span>
        <h1 style="margin-top:14px">STAGE ${s.n} CLEAR!</h1>
        <div class="stars-big" style="color:#e0a800">${starStr(res.stars)}</div>
        <ul class="stat-list" style="max-width:460px;margin:14px auto;text-align:left">
          ${res.stats.map(([k, v]) => `<li><span>${k}</span><strong>${v}</strong></li>`).join('')}
          <li class="total"><span>SCORE</span><span>${pad(res.points)}</span></li>
        </ul>
        ${res.note ? `<p><em>${res.note}</em></p>` : ''}
      </div>
      <div class="intro-grid">
        <div class="box" style="border-color:${s.color}"><h3>Key takeaway</h3><p>${s.takeaway}</p></div>
        <div class="box"><h3>Try it at work</h3><p>${s.atWork}</p></div>
      </div>
      <div class="row">
        <button class="btn ghost" id="mapBtn">◀ MAP</button>
        <button class="btn ghost" id="againBtn">PLAY AGAIN</button>
        <span class="spacer"></span>
        ${nextS ? `<button class="btn big" id="nextBtn" style="background:${nextS.color}">Next: ${nextS.n}. ${nextS.en} ▶</button>`
                : '<button class="btn big good" id="nextBtn">🏅 Finish: enter high score</button>'}
      </div>
    `);
    $('#mapBtn').onclick = home;
    $('#againBtn').onclick = () => getReady(s);
    $('#nextBtn').onclick = () => (nextS ? intro(nextS.id) : finale());
  }

  function finale() {
    const total = totalStars();
    const rank = total >= 14 ? '5S Sensei' : total >= 11 ? '5S Champion' : total >= 7 ? '5S Practitioner' : '5S Apprentice';
    const date = new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    const pts = totalPoints();
    render(`
      <div class="panel center" style="border-color:var(--magenta);margin-bottom:20px">
        <h1 style="color:var(--magenta)">GAME COMPLETE</h1>
        <p>FINAL SCORE: <strong>${pad(pts)}</strong></p>
        <div id="hiArea"></div>
      </div>
      <div class="cert">
        <div style="font-size:3rem">🏅</div>
        <h1>Certificate of 5S</h1>
        <p>This certifies that</p>
        <input id="nameIn" placeholder="Type your name" maxlength="40" value="${(localStorage.getItem('5s-name') || '').replace(/"/g, '&quot;')}" />
        <p style="margin-top:14px">has completed <strong>5S Shop Shift</strong> and earned the rank of</p>
        <h2 style="font-size:2rem">${rank}</h2>
        <div class="stars-big" style="color:#e0a800">★ ${total} / 15</div>
        <div class="recap">${recapHtml()}</div>
        <p class="muted">${date}</p>
      </div>
      <div class="row no-print" style="margin-top:14px">
        <button class="btn ghost" id="mapBtn">◀ MAP</button>
        <span class="spacer"></span>
        <button class="btn ghost" id="resetBtn">Reset progress</button>
        <button class="btn" id="printBtn">🖨️ Print certificate</button>
      </div>
    `);
    $('#nameIn').oninput = (e) => localStorage.setItem('5s-name', e.target.value);
    sfx.fanfare();
    const hiArea = $('#hiArea');
    const qualifies = pts > 0 && (hiscores.length < 5 || pts > hiscores[Math.min(4, hiscores.length - 1)].s) && !localStorage.getItem('5s-entered-' + pts);
    if (qualifies) {
      hiArea.innerHTML = `<p class="blink" style="color:var(--yellow)">NEW HIGH SCORE!</p><p>ENTER YOUR INITIALS</p>
        <input class="initials" id="ini" maxlength="3" autocomplete="off" /> <button class="btn" id="iniBtn">OK</button>`;
      const save = () => {
        const n = ($('#ini').value || 'AAA').toUpperCase().replace(/[^A-Z0-9]/g, '').padEnd(3, 'A').slice(0, 3);
        hiscores.push({ n, s: pts }); hiscores.sort((a, b) => b.s - a.s); hiscores = hiscores.slice(0, 5);
        localStorage.setItem('5s-hiscores', JSON.stringify(hiscores));
        localStorage.setItem('5s-entered-' + pts, '1');
        sfx.coin();
        hiArea.innerHTML = hiTable(hiscores.findIndex((h) => h.n === n && h.s === pts));
        paintStars();
      };
      $('#iniBtn').onclick = save;
      $('#ini').addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
      $('#ini').focus();
    } else {
      hiArea.innerHTML = hiTable();
    }
    $('#mapBtn').onclick = home;
    $('#printBtn').onclick = () => window.print();
    $('#resetBtn').onclick = () => { results = {}; localStorage.removeItem('5s-results'); paintStars(); home(); }; // high scores are kept
  }

  document.getElementById('homeBtn').onclick = home;

  // =====================================================================
  // Stage 1: SORT
  // =====================================================================
  const SORT_ITEMS = [
    { e: '🔨', name: 'Hammer', keep: true, why: 'You need it to nail the birdhouse together.' },
    { e: '🪚', name: 'Hand saw', keep: true, why: 'You need it to cut the boards.' },
    { e: '📏', name: 'Ruler', keep: true, why: 'Every cut starts with a measurement.' },
    { e: '🪵', name: 'Wood boards', keep: true, why: 'The main material for the job.' },
    { e: '🔩', name: 'Screws', keep: true, why: 'They hold the roof on.' },
    { e: '🥽', name: 'Safety glasses', keep: true, why: 'Safety gear stays whenever you cut.' },
    { e: '🖌️', name: 'Paint brush', keep: true, why: 'Needed for the finishing coat.' },
    { e: '🧯', name: 'Fire extinguisher', keep: true, why: 'Required safety equipment always stays.' },
    { e: '☕', name: 'Cracked coffee mug', keep: false, why: 'Broken, and not part of the job.' },
    { e: '📅', name: 'Calendar from 2019', keep: false, why: 'Out of date. Nobody needs it here.' },
    { e: '📦', name: 'Empty boxes', keep: false, why: 'They take up space and hold nothing.' },
    { e: '🔨', name: 'Fourth spare hammer', keep: false, why: 'Extra duplicates belong in storage, not on the bench.' },
    { e: '🧦', name: 'Lost sock', keep: false, why: 'A personal item with no place on a workbench.' },
    { e: '🪫', name: 'Dead battery', keep: false, why: 'Broken or used-up items get red-tagged for disposal.' },
    { e: '🎄', name: 'Holiday decorations', keep: false, why: 'Seasonal items belong in storage, not at the workstation.' },
    { e: '📻', name: 'Broken radio', keep: false, why: 'Broken, and not part of the job.' },
  ];

  function playSort(s) {
    const items = shuffle(SORT_ITEMS);
    const LIMIT = 60000;
    let i = 0, correct = 0, redCount = 0, done = false;
    const start = performance.now();
    render(`
      <div class="hud">
        <span class="pill">🗂️ Sort</span>
        <span class="pill" id="count">1 / ${items.length}</span>
        <span class="pill" id="time">60s</span>
        <span class="pill" id="score">✔ 0</span>
      </div>
      <div class="panel workorder"><strong>📄 Work order #101:</strong> Build one wooden birdhouse. Cut, assemble, and paint. Keep only what this job needs.</div>
      <div class="sort-stage">
        <div class="bin keep"><h3>✅ Keep at the bench</h3><div class="items" id="keepBin"></div></div>
        <div class="item-card" id="card"></div>
        <div class="bin red"><h3>🏷️ Red-tag area</h3><div class="items" id="redBin"></div></div>
      </div>
      <div class="bench" id="bench" title="Items still cluttering the bench"></div>
      <p class="muted small center">Still on the bench: <span id="left"></span></p>
    `);
    const card = $('#card');
    function show() {
      const it = items[i];
      card.innerHTML = `<div class="pop"><div class="emo">${it.e}</div><div class="nm">${it.name}</div></div>
        <div class="row" style="justify-content:center">
          <button class="btn good" id="kBtn">✅ Keep <span class="kbd">←</span></button>
          <button class="btn bad" id="rBtn">🏷️ Red tag <span class="kbd">→</span></button>
        </div>`;
      $('#kBtn').onclick = () => decide(true);
      $('#rBtn').onclick = () => decide(false);
      $('#count').textContent = `${i + 1} / ${items.length}`;
      $('#bench').textContent = items.slice(i + 1).map((x) => x.e).join(' ');
      $('#left').textContent = items.length - i - 1;
    }
    function decide(keep) {
      if (done) return;
      const it = items[i];
      const ok = keep === it.keep;
      if (ok) { correct++; sfx.good(); floaty('+100', $('#card')); toast('✔ ' + it.why, 'good', 1800); }
      else { sfx.bad(); toast((it.keep ? '✘ You need that one. ' : '✘ That should be red-tagged. ') + it.why, 'bad', 2600); }
      if (!keep) redCount++;
      const span = document.createElement('span');
      span.textContent = it.e; span.title = it.name + (ok ? '' : ' (wrong pile)');
      if (!ok) span.style.opacity = '.45';
      (keep ? $('#keepBin') : $('#redBin')).appendChild(span);
      $('#score').textContent = '✔ ' + correct;
      i++;
      if (i >= items.length) finish(); else show();
    }
    function finish() {
      done = true;
      const t = performance.now() - start;
      const n = items.length;
      const stars = correct >= n - 1 ? 3 : correct >= n - 4 ? 2 : 1;
      const clutter = SORT_ITEMS.filter((x) => !x.keep).length;
      after(() => debrief(s, {
        stars,
        points: correct * 100 + Math.max(0, Math.round((LIMIT - t) / 1000)) * 10,
        stats: [
          ['Correct decisions', `${correct} / ${n}`],
          ['Items red-tagged', `${redCount}`],
          ['Bench space freed', `${Math.round((clutter / n) * 100)}%`],
          ['Time', fmt(t)],
        ],
        note: `Half of what was on the bench had nothing to do with the job. That is typical in a first red-tag sweep.`,
      }), 700);
    }
    onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') decide(true);
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') decide(false);
    });
    every(() => {
      if (done) return;
      const left = Math.max(0, LIMIT - (performance.now() - start));
      $('#time').textContent = Math.ceil(left / 1000) + 's';
      if (left <= 0) {
        // Time is up: anything left counts as undecided (wrong).
        toast('⏰ Time is up! Undecided items stay as clutter.', 'bad');
        finish();
      }
    }, 250);
    show();
  }

  // =====================================================================
  // Stage 2: SET IN ORDER
  // =====================================================================
  const TOOLS = [
    { e: '🔨', name: 'Hammer', freq: 'Used every few minutes', zone: 'reach' },
    { e: '📏', name: 'Ruler', freq: 'Used every few minutes', zone: 'reach' },
    { e: '🔩', name: 'Screws', freq: 'Used every few minutes', zone: 'reach' },
    { e: '🪛', name: 'Screwdriver', freq: 'Used every few minutes', zone: 'reach' },
    { e: '🪚', name: 'Hand saw', freq: 'Used a few times a day', zone: 'shelf' },
    { e: '🖌️', name: 'Paint brush', freq: 'Used a few times a day', zone: 'shelf' },
    { e: '🔦', name: 'Flashlight', freq: 'Used a few times a day', zone: 'shelf' },
    { e: '🧰', name: 'Spare parts kit', freq: 'Used once a month', zone: 'store' },
    { e: '📘', name: 'Machine manual', freq: 'Used once a month', zone: 'store' },
    { e: '🪜', name: 'Step ladder', freq: 'Used once a month', zone: 'store' },
  ];
  const ZONES = [
    { id: 'reach', title: '🖐️ Within arm\'s reach', hint: 'Shadow board above the bench, for tools used constantly.' },
    { id: 'shelf', title: '🗄️ Nearby shelf', hint: 'A few steps away, for tools used daily.' },
    { id: 'store', title: '📦 Storage cabinet', hint: 'Out of the way, for rarely used items.' },
  ];
  const DECOYS = ['📦', '🧦', '📄', '🥤', '🍕', '🔌', '🧻', '🗞️', '🧃', '🪫', '📎', '🧽', '🧷', '🪣', '🥫', '🧴', '📦', '📄', '🔌', '🧤', '🪢', '🗑️', '🧲', '📦', '🥡', '🧯', '📌', '🪤'];

  function playSet(s) {
    const fetchNames = shuffle(TOOLS).slice(0, 5);
    let beforeTime = 0, afterTime = 0, mistakes = 0;

    // Phase A: search the messy pile
    function phaseBefore() {
      render(`
        <div class="hud"><span class="pill">📐 Set in order</span><span class="pill">Part 1 of 3: Before</span><span class="pill" id="time">0.0s</span></div>
        <div class="panel"><div class="callout">Find the <span class="target" id="target"></span> <span class="muted small" id="prog"></span></div>
        <p class="muted small">The tools are somewhere in this pile. Click the one being called for.</p></div>
        <div class="mess" id="mess" style="margin-top:12px"></div>
      `);
      const mess = $('#mess');
      const all = shuffle([...TOOLS.map((t) => ({ ...t, tool: true })), ...DECOYS.map((e) => ({ e, tool: false }))]);
      all.forEach((it) => {
        const b = document.createElement('button');
        b.className = 'thing'; b.textContent = it.e;
        b.style.left = rand(1, 92) + '%'; b.style.top = rand(1, 86) + '%';
        b.style.transform = `rotate(${rand(-70, 70)}deg) scale(${rand(0.8, 1.2).toFixed(2)})`;
        b.dataset.name = it.tool ? it.name : '';
        b.style.zIndex = it.tool ? '2' : '1'; // tools may be partly covered, but never buried
        b.setAttribute('aria-label', it.tool ? it.name : 'junk');
        mess.appendChild(b);
      });
      runFetch(mess, '.thing', (ms) => { beforeTime = ms; phasePlace(); });
    }

    // shared fetch logic for before/after
    function runFetch(container, selector, done) {
      let k = 0; const t0 = performance.now();
      const setTarget = () => { $('#target').textContent = fetchNames[k].name; $('#prog').textContent = `(${k + 1} of ${fetchNames.length})`; };
      setTarget();
      every(() => { $('#time').textContent = fmt(performance.now() - t0); }, 100);
      container.addEventListener('click', (e) => {
        const el = e.target.closest(selector);
        if (!el || k >= fetchNames.length) return;
        if (el.dataset.name === fetchNames[k].name) {
          sfx.good(); floaty('GOT IT', el); k++;
          el.style.visibility = el.classList.contains('slot') ? '' : 'hidden';
          if (el.classList.contains('slot')) { el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 300); }
          if (k >= fetchNames.length) { const ms = performance.now() - t0; clearScreenTimersSoon(); toast('Found them all in ' + fmt(ms), 'good'); setTimeout(() => done(ms), 900); }
          else setTarget();
        } else {
          sfx.bad(); el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 300);
        }
      });
    }
    function clearScreenTimersSoon() { clearScreen(); }

    // Phase B: build the shadow board
    function phasePlace() {
      const placed = new Set();
      let selected = null;
      render(`
        <div class="hud"><span class="pill">📐 Set in order</span><span class="pill">Part 2 of 3: Give every tool a home</span><span class="pill" id="mist">Misplaced: 0</span></div>
        <div class="panel"><strong>Click a tool, then click the zone where it belongs.</strong> <span class="muted">The more often a tool is used, the closer it should live to the work.</span>
          <div class="tray" id="tray"></div></div>
        <div class="zones" id="zones"></div>
      `);
      const tray = $('#tray');
      const zonesEl = $('#zones');
      function paint() {
        tray.innerHTML = TOOLS.filter((t) => !placed.has(t.name)).map((t) =>
          `<button class="tool ${selected === t.name ? 'selected' : ''}" data-name="${t.name}"><span class="emo">${t.e}</span><span><strong>${t.name}</strong><span class="freq">${t.freq}</span></span></button>`).join('')
          || '<span class="muted">Every tool has a home. ✔</span>';
        zonesEl.innerHTML = ZONES.map((z) => `<div class="zone ${selected ? 'armed' : ''}" data-zone="${z.id}">
          <h3>${z.title}</h3><div class="hint">${z.hint}</div>
          <div class="slots">${TOOLS.filter((t) => t.zone === z.id).map((t) =>
            `<div class="slot ${placed.has(t.name) ? 'filled' : 'empty'}"><span class="emo">${t.e}</span>${placed.has(t.name) ? t.name : '?'}</div>`).join('')}</div>
        </div>`).join('');
      }
      tray.addEventListener('click', (e) => {
        const b = e.target.closest('.tool'); if (!b) return;
        selected = b.dataset.name; sfx.tick(); paint();
      });
      zonesEl.addEventListener('click', (e) => {
        const z = e.target.closest('.zone'); if (!z || !selected) return;
        const tool = TOOLS.find((t) => t.name === selected);
        if (tool.zone === z.dataset.zone) {
          placed.add(tool.name); selected = null; sfx.good();
          toast(`✔ ${tool.name} hung on its outline.`, 'good', 1200);
          paint();
          if (placed.size === TOOLS.length) after(phaseAfter, 900);
        } else {
          mistakes++; sfx.bad();
          $('#mist').textContent = 'Misplaced: ' + mistakes;
          const tip = tool.zone === 'reach' ? 'used constantly, so keep it within arm\'s reach.'
            : tool.zone === 'shelf' ? 'used daily: close by, but not cluttering the bench.'
            : 'rarely used, so store it out of the way.';
          toast(`✘ The ${tool.name.toLowerCase()} is ${tip}`, 'bad', 2600);
          z.classList.add('shake'); setTimeout(() => z.classList.remove('shake'), 300);
        }
      });
      paint();
    }

    // Phase C: fetch again from the organized board
    function phaseAfter() {
      render(`
        <div class="hud"><span class="pill">📐 Set in order</span><span class="pill">Part 3 of 3: After</span><span class="pill" id="time">0.0s</span></div>
        <div class="panel"><div class="callout">Find the <span class="target" id="target"></span> <span class="muted small" id="prog"></span></div>
        <p class="muted small">Same tools as before. This time everything has a labeled home.</p></div>
        <div class="zones" id="zones">${ZONES.map((z) => `<div class="zone" style="cursor:default"><h3>${z.title}</h3>
          <div class="slots">${TOOLS.filter((t) => t.zone === z.id).map((t) => `<div class="slot filled clickable" data-name="${t.name}"><span class="emo">${t.e}</span>${t.name}</div>`).join('')}</div></div>`).join('')}</div>
      `);
      runFetch($('#zones'), '.slot', (ms) => { afterTime = ms; finish(); });
    }

    function finish() {
      const faster = beforeTime > 0 ? Math.max(0, Math.round((1 - afterTime / beforeTime) * 100)) : 0;
      const stars = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
      render(`
        <div class="panel center">
          <h2>Before vs. after</h2>
          <div class="compare">
            <div class="box"><h3>Messy pile</h3><div class="big" style="color:var(--bad)">${fmt(beforeTime)}</div></div>
            <div class="box"><h3>Shadow board</h3><div class="big" style="color:var(--good)">${fmt(afterTime)}</div></div>
          </div>
          <p>${faster > 0 ? `You found the same five tools <strong>${faster}% faster</strong>. Now picture that saving on every search, by every person, every shift.` : 'You were quick both times! In a real shop, the messy pile also changes every day, while the shadow board stays the same for everyone.'}</p>
          <button class="btn big" id="cont" style="background:${s.color}">See results ▶</button>
        </div>
      `);
      $('#cont').onclick = () => debrief(s, {
        stars,
        points: Math.max(0, 10 - mistakes) * 100 + faster * 10,
        stats: [
          ['Search time before', fmt(beforeTime)],
          ['Search time after', fmt(afterTime)],
          ['Time saved', faster + '%'],
          ['Tools misplaced', String(mistakes)],
        ],
        note: 'Notice the empty outlines while you were building the board: on a shadow board, a missing tool is obvious at a glance.',
      });
    }

    phaseBefore();
  }

  // =====================================================================
  // Stage 3: SHINE
  // =====================================================================
  const PROBLEMS = [
    { e: '💧', name: 'Oil leak', leak: true, msg: 'Oil leak found at a hose fitting. It was making new mess the whole time!' },
    { e: '⚡', name: 'Frayed wire', msg: 'Frayed power cable found. That is a shock and fire hazard.' },
    { e: '🔩', name: 'Loose bolt', msg: 'Loose mounting bolt found. It would have shaken free under load.' },
    { e: '🩹', name: 'Cracked belt', msg: 'Cracked drive belt found. It would have snapped mid-job.' },
  ];

  function playShine(s) {
    const COLS = 8, ROWS = 5, N = COLS * ROWS;
    const dirt = Array.from({ length: N }, () => 3);
    const probAt = {};
    shuffle([...Array(N).keys()]).slice(0, PROBLEMS.length).forEach((idx, k) => { probAt[idx] = { ...PROBLEMS[k], found: false, tagged: false }; });
    const leakIdx = Number(Object.keys(probAt).find((k) => probAt[k].leak));
    const lastScrub = new Array(N).fill(0);
    let t0 = performance.now(), redirtied = 0, leakWarned = false, finished = false;

    render(`
      <div class="hud">
        <span class="pill">✨ Shine</span>
        <span class="pill" id="clean">Clean: 0%</span>
        <span class="pill" id="found">Problems tagged: 0 / ${PROBLEMS.length}</span>
        <span class="pill" id="time">0.0s</span>
      </div>
      <div class="panel"><strong>Scrub the machine:</strong> click or drag across the grime. When a problem appears, click it to tag it for repair. <span class="muted">(The machine is in there somewhere.)</span></div>
      <div class="shine-grid" id="grid" style="margin-top:12px">
        ${dirt.map((d, i) => `<div class="tile" data-i="${i}">${probAt[i] ? '' : (i % 5 === 2 ? '<span class="decor">⚙️</span>' : i % 7 === 4 ? '<span class="decor">🔘</span>' : '')}<span class="prob">${probAt[i] ? probAt[i].e : ''}</span><div class="grime"></div></div>`).join('')}
      </div>
      <p class="muted small center">Tip: some tiles need a few passes. Watch out: something is leaking.</p>
    `);
    const grid = $('#grid');
    const tiles = $$('.tile', grid);

    function paintTile(i) {
      const t = tiles[i];
      $('.grime', t).style.opacity = String([0, 0.6, 0.85, 1][dirt[i]]);
      const p = probAt[i];
      if (p) {
        t.classList.toggle('revealed', dirt[i] === 0 && !p.tagged);
        t.classList.toggle('tagged', p.tagged);
        if (p.tagged) $('.prob', t).textContent = '🏷️';
      }
    }
    function updateHud() {
      const cleanTiles = dirt.filter((d) => d === 0).length;
      $('#clean').textContent = 'Clean: ' + Math.round((cleanTiles / N) * 100) + '%';
      const tagged = Object.values(probAt).filter((p) => p.tagged).length;
      $('#found').textContent = `Problems tagged: ${tagged} / ${PROBLEMS.length}`;
      if (!finished && cleanTiles === N && tagged === PROBLEMS.length) finish();
    }
    function scrub(i) {
      const now = performance.now();
      if (dirt[i] > 0) {
        if (now - lastScrub[i] < 90) return;
        lastScrub[i] = now;
        dirt[i]--; sfx.tick();
        if (dirt[i] === 0 && probAt[i] && !probAt[i].found) {
          probAt[i].found = true; sfx.bad();
          toast('⚠️ ' + probAt[i].msg + ' Click it to tag it.', '', 2600);
        }
        paintTile(i); updateHud();
      }
    }
    function tag(i) {
      const p = probAt[i];
      if (p && dirt[i] === 0 && !p.tagged) {
        p.tagged = true; sfx.good(); floaty('+250', tiles[i]);
        toast(p.leak ? '🏷️ Leak tagged and fixed at the source. No more new mess!' : `🏷️ ${p.name} tagged for repair.`, 'good');
        paintTile(i); updateHud();
      }
    }
    let scrubbing = false;
    function tileAt(x, y) { const el = document.elementFromPoint(x, y); const t = el && el.closest('.tile'); return t && grid.contains(t) ? Number(t.dataset.i) : -1; }
    grid.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const i = tileAt(e.clientX, e.clientY); if (i < 0) return;
      if (probAt[i] && dirt[i] === 0) { tag(i); return; }
      scrubbing = true; scrub(i);
    });
    grid.addEventListener('pointermove', (e) => { if (!scrubbing) return; const i = tileAt(e.clientX, e.clientY); if (i >= 0) scrub(i); });
    const stop = () => { scrubbing = false; };
    window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop);
    cleanups.push(() => { window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); });

    // The leak keeps spreading grime to neighbors until it is tagged.
    every(() => {
      if (finished || probAt[leakIdx].tagged) return;
      const r = Math.floor(leakIdx / COLS), c = leakIdx % COLS;
      const neigh = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if ((dr || dc) && rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS) neigh.push(rr * COLS + cc);
      }
      const cleanNeigh = neigh.filter((n) => dirt[n] < 2 && !(probAt[n] && probAt[n].tagged));
      if (!cleanNeigh.length) return;
      const n = pick(cleanNeigh);
      dirt[n] = 2; redirtied++; paintTile(n); updateHud();
      if (!leakWarned && redirtied >= 2) { leakWarned = true; toast('🛢️ Fresh oil keeps appearing. Find the source of the leak!', 'bad', 2600); }
    }, 1800);
    every(() => { if (!finished) $('#time').textContent = fmt(performance.now() - t0); }, 100);

    tiles.forEach((_, i) => paintTile(i));

    function finish() {
      finished = true;
      const t = performance.now() - t0;
      const stars = t < 40000 ? 3 : t < 65000 ? 2 : 1;
      after(() => debrief(s, {
        stars,
        points: PROBLEMS.length * 250 + Math.max(0, Math.round((90000 - t) / 1000)) * 20,
        stats: [
          ['Hidden problems found', `${PROBLEMS.length} / ${PROBLEMS.length}`],
          ['Tiles the leak re-dirtied', String(redirtied)],
          ['Time', fmt(t)],
        ],
        note: 'Every one of those problems was invisible under the grime. Cleaning turned into an inspection, and you caught four breakdowns before they happened.',
      }), 900);
    }
  }

  // =====================================================================
  // Stage 4: STANDARDIZE
  // =====================================================================
  const STD_CARDS = [
    { text: 'Every tool has a painted outline on the shadow board.', good: true, why: 'Visual: a missing tool is obvious instantly.' },
    { text: 'Floor tape: yellow for walkways, red for the red-tag area.', good: true, why: 'Color codes mean the same thing to everyone.' },
    { text: 'Each shelf bin is labeled with its part name and max quantity.', good: true, why: 'Specific and checkable at a glance.' },
    { text: 'A 5-minute end-of-shift checklist, with a photo of "done".', good: true, why: 'Shows exactly what good looks like, every shift.' },
    { text: 'Keep the area tidy.', good: false, why: 'Too vague. Tidy to whom?' },
    { text: 'Clean when it looks dirty.', good: false, why: 'No schedule, so it depends on who is looking.' },
    { text: 'Put tools back where they belong.', good: false, why: 'Where is that? Without outlines or labels, nobody can check.' },
    { text: 'The supervisor decides what is good enough.', good: false, why: 'Depends on one person, not on a shared standard.' },
  ];
  const REF = ['🔨', '📏', '🪛', '🔩', '🧤', '🔦', '🧯', '🗑️', '📋'];
  const STATIONS = [
    { shift: 'Day shift', changes: { 2: '', 7: '📦' } },
    { shift: 'Swing shift', changes: { 0: '☕', 4: '', 8: '' } },
    { shift: 'Night shift', changes: { 1: '🔦', 5: '📏', 6: '🧦' } },
  ];

  function playStandard(s) {
    let pickedRight = 0, misclicks = 0, auditStart = 0, auditTime = 0;

    function partA() {
      const cards = shuffle(STD_CARDS);
      const chosen = new Set();
      render(`
        <div class="hud"><span class="pill">📋 Standardize</span><span class="pill">Part 1 of 2: Write the standard</span><span class="pill" id="cnt">0 / 4 chosen</span></div>
        <div class="panel"><strong>Pick the 4 rules that make the strongest 5S standard for this area.</strong>
          <span class="muted">A good standard is specific, visual, and easy for anyone to check.</span>
          <div class="cards" id="cards">${cards.map((c, i) => `<button class="std-card" data-i="${i}">${c.text}<span class="why"></span></button>`).join('')}</div>
          <div class="row"><span class="spacer"></span><button class="btn" id="submit" disabled>Publish standard</button></div>
        </div>
      `);
      const btns = $$('.std-card');
      let locked = false;
      $('#cards').addEventListener('click', (e) => {
        if (locked) return;
        const b = e.target.closest('.std-card'); if (!b) return;
        const i = Number(b.dataset.i);
        if (chosen.has(i)) chosen.delete(i); else if (chosen.size < 4) chosen.add(i);
        sfx.tick();
        btns.forEach((x) => x.classList.toggle('selected', chosen.has(Number(x.dataset.i))));
        $('#cnt').textContent = `${chosen.size} / 4 chosen`;
        $('#submit').disabled = chosen.size !== 4;
      });
      $('#submit').onclick = () => {
        if (locked) { partB(); return; }
        locked = true;
        pickedRight = [...chosen].filter((i) => cards[i].good).length;
        btns.forEach((b) => {
          const c = cards[Number(b.dataset.i)];
          b.classList.remove('selected');
          if (c.good) b.classList.add('right'); else if (chosen.has(Number(b.dataset.i))) b.classList.add('wrong');
          $('.why', b).textContent = (c.good ? '✔ ' : '✘ ') + c.why;
        });
        (pickedRight === 4 ? sfx.good : sfx.bad)();
        toast(pickedRight === 4 ? 'Perfect standard: specific and visual!' : `${pickedRight} of 4 were strong. The green cards show the strongest rules.`, pickedRight === 4 ? 'good' : '', 2600);
        $('#submit').textContent = 'Audit with it ▶';
      };
    }

    function partB() {
      let st = 0;
      auditStart = performance.now();
      function show() {
        const station = STATIONS[st];
        const cells = REF.map((e, i) => (i in station.changes ? station.changes[i] : e));
        const diffs = new Set(Object.keys(station.changes).map(Number));
        const found = new Set();
        render(`
          <div class="hud"><span class="pill">📋 Standardize</span><span class="pill">Part 2 of 2: Audit</span><span class="pill">Station ${st + 1} of ${STATIONS.length}: ${station.shift}</span>
            <span class="pill" id="left">Differences left: ${diffs.size}</span><span class="pill" id="time"></span></div>
          <div class="panel"><strong>Compare the station with the standard photo.</strong> Click every spot that is different: missing, wrong, or out of place.</div>
          <div class="audit">
            <div><h3>📸 Standard photo</h3><div class="board ref">${REF.map((e) => `<div class="cell">${e}</div>`).join('')}</div></div>
            <div><h3>🔍 ${station.shift}'s station</h3><div class="board" id="live">${cells.map((e, i) =>
              `<button class="cell" data-i="${i}">${e || `<span class="blank">${REF[i]}</span>`}</button>`).join('')}</div></div>
          </div>
        `);
        every(() => { $('#time').textContent = fmt(performance.now() - auditStart); }, 100);
        $('#live').addEventListener('click', (e) => {
          const c = e.target.closest('.cell'); if (!c) return;
          const i = Number(c.dataset.i);
          if (found.has(i)) return;
          if (diffs.has(i)) {
            found.add(i); c.classList.add('found'); sfx.good();
            $('#left').textContent = 'Differences left: ' + (diffs.size - found.size);
            if (found.size === diffs.size) {
              toast(`✔ ${station.shift} audited.`, 'good', 1200);
              st++;
              after(() => (st < STATIONS.length ? show() : finish()), 900);
            }
          } else {
            misclicks++; sfx.bad(); c.classList.add('miss'); setTimeout(() => c.classList.remove('miss'), 300);
          }
        });
      }
      show();
    }

    function finish() {
      auditTime = performance.now() - auditStart;
      const totalDiffs = STATIONS.reduce((n, x) => n + Object.keys(x.changes).length, 0);
      const pts = pickedRight + (misclicks === 0 ? 2 : misclicks <= 2 ? 1 : 0);
      const stars = pts >= 6 ? 3 : pts >= 4 ? 2 : 1;
      debrief(s, {
        stars,
        points: pickedRight * 250 + Math.max(0, 5 - misclicks) * 100 + Math.max(0, Math.round((60000 - auditTime) / 1000)) * 10,
        stats: [
          ['Strong rules chosen', `${pickedRight} / 4`],
          ['Deviations found', `${totalDiffs} / ${totalDiffs}`],
          ['Wrong clicks', String(misclicks)],
          ['Audit time (3 stations)', fmt(auditTime)],
        ],
        note: `You audited three stations in ${fmt(auditTime)}. Without a standard photo you would first have to argue about what "organized" means.`,
      });
    }

    partA();
  }

  // =====================================================================
  // Stage 5: SUSTAIN
  // =====================================================================
  const AREAS = ['🪚 Cutting station', '🔧 Tool board', '⚙️ Machine', '🚶 Walkway', '🗄️ Parts shelves', '📦 Shipping'];
  const PROB_TYPES = [
    { e: '📦', name: 'Clutter piling up', s: 'Sort' },
    { e: '❓', name: 'Tool not returned', s: 'Set in order' },
    { e: '💧', name: 'Spill or grime', s: 'Shine' },
    { e: '🏷️', name: 'Missing label', s: 'Standardize' },
  ];
  const WEEK_EVENTS = [
    'Week 1: the shop looks great after your first four S\'s. Can you keep it that way?',
    'Week 2: business as usual.',
    'Week 3: rush order! People take shortcuts.',
    'Week 4: a new hire joins and doesn\'t know the standard yet.',
    'Week 5: busy season continues.',
    'Week 6: the old habits are tempting.',
    'Week 7: a customer tour is coming next week.',
    'Week 8: last week. Finish strong!',
  ];

  function playSustain(s) {
    const WEEK_MS = 7000, WEEKS = 8, MAXP = 3;
    let score = 100, minScore = 100, sumScore = 0, samples = 0, fixed = 0, coached = 0, shines = 0;
    let shineReadyAt = 0, coachReadyAt = 0, nextSpawn = 0, over = false;
    const probs = AREAS.map(() => []);
    const t0 = performance.now();
    const SHINE_CD = 9000, COACH_CD = 5000, COACH_MAX = 3;

    render(`
      <div class="hud">
        <span class="pill">🔁 Sustain</span>
        <span class="pill" id="week">Week 1 / ${WEEKS}</span>
        <span class="pill" id="scoreTxt">5S score: 100</span>
        <div class="meter"><div id="bar" style="width:100%"></div></div>
      </div>
      <div class="panel" id="event">${WEEK_EVENTS[0]}</div>
      <div class="floor" id="floor">${AREAS.map((a, i) => `<div class="area" data-a="${i}"><h3>${a}</h3><div class="probs"></div></div>`).join('')}</div>
      <div class="habits">
        <button class="btn habit" id="shineBtn" style="background:var(--s3)">🧹 Daily 5-minute shine<br><span class="small">Clears every problem on the floor</span><span class="cd"></span></button>
        <button class="btn habit" id="coachBtn" style="background:var(--s4)">🎓 Coach the team (<span id="coachLeft">${COACH_MAX}</span> left)<br><span class="small">Fewer new problems from now on</span><span class="cd"></span></button>
      </div>
      <div class="legend" style="margin-top:10px">${PROB_TYPES.map((p) => `<span>${p.e} ${p.name} (${p.s})</span>`).join('')}</div>
    `);
    const areaEls = $$('.area');

    function paintArea(i) {
      const box = $('.probs', areaEls[i]);
      box.innerHTML = probs[i].map((p, k) => `<button class="probbtn" data-k="${k}" title="${p.name}">${p.e}</button>`).join('');
      areaEls[i].classList.toggle('hot', probs[i].length >= MAXP);
    }
    $('#floor').addEventListener('click', (e) => {
      const b = e.target.closest('.probbtn'); if (!b || over) return;
      const a = Number(b.closest('.area').dataset.a);
      floaty('+10', b);
      probs[a].splice(Number(b.dataset.k), 1);
      fixed++; score = Math.min(100, score + 1.5); sfx.good(); paintArea(a);
    });
    $('#shineBtn').onclick = () => {
      const now = performance.now(); if (over || now < shineReadyAt) return;
      let n = 0; probs.forEach((p, i) => { n += p.length; p.length = 0; paintArea(i); });
      fixed += n; shines++; shineReadyAt = now + SHINE_CD; score = Math.min(100, score + 3);
      sfx.win(); toast(`🧹 Daily shine cleared ${n} problem${n === 1 ? '' : 's'}.`, 'good', 1400);
    };
    $('#coachBtn').onclick = () => {
      const now = performance.now(); if (over || now < coachReadyAt || coached >= COACH_MAX) return;
      coached++; coachReadyAt = now + COACH_CD; sfx.good();
      $('#coachLeft').textContent = COACH_MAX - coached;
      toast('🎓 The team now spots and fixes small problems themselves.', 'good', 1800);
    };

    let lastWeek = 0;
    every(() => {
      if (over) return;
      const now = performance.now();
      const el = now - t0;
      const week = Math.min(WEEKS - 1, Math.floor(el / WEEK_MS));
      if (week !== lastWeek) { lastWeek = week; $('#event').textContent = WEEK_EVENTS[week]; sfx.tick(); }
      $('#week').textContent = `Week ${week + 1} / ${WEEKS}`;

      // Entropy: problems appear faster as weeks pass (and in weeks 3-4), slower with coaching.
      if (now >= nextSpawn) {
        const pressure = 1 + week * 0.13 + (week === 2 || week === 3 ? 0.35 : 0);
        const interval = (1250 / pressure) * Math.pow(1.35, coached);
        nextSpawn = now + interval * rand(0.7, 1.3);
        const open = probs.map((p, i) => i).filter((i) => probs[i].length < MAXP);
        if (open.length) { const a = pick(open); probs[a].push(pick(PROB_TYPES)); paintArea(a); }
      }

      const active = probs.reduce((n, p) => n + p.length, 0);
      score += active === 0 ? 0.25 : -0.07 * active;
      score = Math.max(0, Math.min(100, score));
      minScore = Math.min(minScore, score); sumScore += score; samples++;
      $('#scoreTxt').textContent = '5S score: ' + Math.round(score);
      const bar = $('#bar'); bar.style.width = score + '%';
      bar.style.background = score >= 70 ? 'var(--good)' : score >= 40 ? 'var(--s2)' : 'var(--bad)';

      const sb = $('#shineBtn'), cb = $('#coachBtn');
      sb.disabled = now < shineReadyAt;
      $('.cd', sb).style.width = (now < shineReadyAt ? (1 - (shineReadyAt - now) / SHINE_CD) * 100 : 100) + '%';
      cb.disabled = now < coachReadyAt || coached >= COACH_MAX;
      $('.cd', cb).style.width = (coached >= COACH_MAX ? 0 : now < coachReadyAt ? (1 - (coachReadyAt - now) / COACH_CD) * 100 : 100) + '%';

      if (score <= 0) end(false);
      else if (el >= WEEK_MS * WEEKS) end(true);
    }, 100);

    function end(survived) {
      over = true;
      const avg = samples ? sumScore / samples : 0;
      const stars = !survived ? 1 : avg >= 80 ? 3 : avg >= 60 ? 2 : 1;
      if (!survived) toast('📉 The shop slid back into chaos. Habits matter!', 'bad', 2600);
      after(() => debrief(s, {
        stars,
        points: Math.round(avg) * 30 + fixed * 10 + (survived ? 500 : 0),
        stats: [
          ['Weeks sustained', survived ? `${WEEKS} / ${WEEKS}` : `${lastWeek + 1} / ${WEEKS}`],
          ['Average 5S score', String(Math.round(avg))],
          ['Lowest 5S score', String(Math.round(minScore))],
          ['Problems fixed', String(fixed)],
          ['Daily shines held', String(shines)],
          ['Team coaching sessions', `${coached} / ${COACH_MAX}`],
        ],
        note: coached < COACH_MAX
          ? 'Tip: coaching early pays off all game long. Fewer problems appear, so you spend less time firefighting.'
          : 'Coaching the team early made the floor quieter for the rest of the game. That is sustain in action.',
      }), 1200);
    }
  }

  home();
})();
