const $ = id => document.getElementById(id);
const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* ---------- Orbyte: place planets, preview the path, launch ---------- */
const Orbyte = {
  start: { x: 50, y: 80 }, speed: 260, pull: 210, ballR: 13, goalR: 30,
  levels: [
    { goal: [440, 400], rocks: [], planets: [[170, 260, 46]] },
    { goal: [500, 330], rocks: [[300, 120, 36]], planets: [[150, 250, 46], [430, 460, 38]] },
    { goal: [90, 420], rocks: [], planets: [[260, 260, 56]] },
  ],
  // Same model as the Unity version: force = strength / distance², inside a pull radius.
  simulate(level, planets) {
    const dt = 1 / 60, pts = [], [gx, gy] = level.goal;
    let { x, y } = this.start, vx = this.speed, vy = 0, end = 'lost';
    for (let i = 0; i < 480; i++) {
      for (const [px, py, r] of planets) {
        const dx = px - x, dy = py - y, d = Math.hypot(dx, dy);
        if (d < this.pull) {
          const a = r * 95000 / (d * d);
          vx += a * dx / d * dt; vy += a * dy / d * dt;
        }
      }
      x += vx * dt; y += vy * dt;
      pts.push([x, y]);
      if (Math.hypot(gx - x, gy - y) < this.goalR) { end = 'won'; break; }
      if ([...planets, ...level.rocks].some(([a, b, r]) => Math.hypot(a - x, b - y) < r + this.ballR)) { end = 'hit'; break; }
      if (x < -60 || x > 680 || y < -60 || y > 580) break;
    }
    return { pts, end };
  },
  allowed(level, planets, i, x, y) {
    const r = planets[i][2], far = (a, b, d) => Math.hypot(a - x, b - y) >= d;
    return x >= r && x <= 600 - r && y >= r && y <= 520 - r
      && far(this.start.x, this.start.y, r + 22)
      && far(...level.goal, r + 44)
      && level.rocks.every(k => far(k[0], k[1], r + k[2]))
      && planets.every((p, j) => j === i || far(p[0], p[1], r + p[2]));
  },
};
{
  const svg = $('space'), msg = $('orbitMsg'), launch = $('launch');
  let n = 0, planets, flying = 0;
  const level = () => Orbyte.levels[n];

  $('stars').innerHTML = Array.from({ length: 70 }, (_, i) => {
    const x = (i * 197.3) % 1300 - 620, y = (i * 113.7) % 550 - 60;
    return `<circle cx="${x}" cy="${y}" r="${1 + i % 3 * .6}" fill="#fff" opacity="${.25 + i % 4 * .12}"/>`;
  }).filter((s, i) => (i * 197.3) % 1300 - 620 > -20).join('');

  const ballAt = (x, y) => { $('ball').setAttribute('cx', x); $('ball').setAttribute('cy', y); };
  const preview = () => $('path').setAttribute('points',
    [[Orbyte.start.x, Orbyte.start.y], ...Orbyte.simulate(level(), planets).pts].map(p => p.map(v => v.toFixed(1)).join()).join(' '));
  const place = i => {
    $('planets').children[i].setAttribute('transform', `translate(${planets[i][0]} ${planets[i][1]})`);
  };
  const reset = () => {
    cancelAnimationFrame(flying); flying = 0;
    ballAt(Orbyte.start.x, Orbyte.start.y);
    launch.textContent = 'Launch';
  };
  const move = (i, x, y) => {
    if (flying) reset();
    if (!Orbyte.allowed(level(), planets, i, x, y)) return;
    planets[i][0] = x; planets[i][1] = y;
    place(i); preview();
  };

  function load() {
    planets = level().planets.map(p => [...p]);
    const [gx, gy] = level().goal;
    $('goal').innerHTML = `<circle cx="${gx}" cy="${gy}" r="30" fill="#ffe57f" opacity=".18"/><circle cx="${gx}" cy="${gy}" r="30" fill="none" stroke="#ffe57f" stroke-width="7" stroke-linecap="round" stroke-dasharray="15 8.56"/>`;
    $('rocks').innerHTML = level().rocks.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#rock)"/><circle cx="${x + r * .25}" cy="${y + r * .1}" r="${r * .22}" fill="#2d273d"/><circle cx="${x - r * .35}" cy="${y + r * .4}" r="${r * .14}" fill="#2d273d"/>`).join('');
    $('planets').innerHTML = planets.map(([, , r], i) =>
      `<g class="planet" tabindex="0" role="button" aria-label="Planet ${i + 1}. Move with the arrow keys."><circle class="halo" r="${r + 16}" fill="#fff" fill-opacity=".05" stroke="#fff" stroke-opacity=".3" stroke-width="2" stroke-dasharray="3 7"/><circle r="${r}" fill="url(#g${i})"/><ellipse cx="${-r * .2}" cy="${r * .3}" rx="${r * .24}" ry="${r * .15}" fill="#221e2e" opacity=".14"/><ellipse cx="${r * .35}" cy="${-r * .2}" rx="${r * .16}" ry="${r * .12}" fill="#221e2e" opacity=".14"/></g>`).join('');
    planets.forEach((_, i) => place(i));
    reset(); preview();
  }

  const at = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  let drag = null;
  $('planets').addEventListener('pointerdown', e => {
    const g = e.target.closest('.planet');
    if (!g) return;
    const i = [...g.parentNode.children].indexOf(g), p = at(e);
    drag = { i, dx: planets[i][0] - p.x, dy: planets[i][1] - p.y };
    g.setPointerCapture(e.pointerId);
  });
  $('planets').addEventListener('pointermove', e => {
    if (!drag) return;
    const p = at(e);
    move(drag.i, p.x + drag.dx, p.y + drag.dy);
  });
  for (const t of ['pointerup', 'pointercancel']) $('planets').addEventListener(t, () => drag = null);
  $('planets').addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = [...$('planets').children].indexOf(e.target.closest('.planet')), s = e.shiftKey ? 20 : 5;
    move(i, planets[i][0] + d[0] * s, planets[i][1] + d[1] * s);
  });

  launch.onclick = () => {
    if (flying) return reset();
    const { pts, end } = Orbyte.simulate(level(), planets), t0 = performance.now();
    launch.textContent = 'Reset ball';
    msg.textContent = 'In flight…';
    const frame = t => {
      const i = Math.min(pts.length - 1, Math.max(0, Math.floor((t - t0) / 1000 * 60)));
      ballAt(...pts[i]);
      if (i < pts.length - 1) { flying = requestAnimationFrame(frame); return; }
      msg.textContent = {
        won: `You made it. Level ${n + 1} of ${Orbyte.levels.length} cleared.`,
        hit: 'It crashed. Move a planet and try again.',
        lost: 'Lost in space. Move a planet and try again.',
      }[end];
      if (end !== 'won') reset();
    };
    flying = requestAnimationFrame(frame);
  };
  $('next').onclick = () => {
    n = (n + 1) % Orbyte.levels.length;
    load();
    msg.textContent = `Level ${n + 1} of ${Orbyte.levels.length}. ${planets.length > 1 ? 'Drag both planets.' : 'Drag the planet.'}`;
  };
  load();
}

/* ---------- MemoryGrid: memorize, queue blocks, rebuild ---------- */
{
  const colors = [['pink', '#ff9eaa'], ['blue', '#8f9bd8'], ['mint', '#b5ead7'], ['yellow', '#ffe57f']];
  let level, size, target, placed, tray, queue, lives, score, combo, phase = 'demo', timer;

  const deal = () => {
    size = level < 4 ? 3 : 4;
    const count = Math.min(level + 2, Math.floor(size * size / 2));
    target = Array(size * size).fill(null);
    shuffle([...target.keys()]).slice(0, count).forEach((c, i) => target[c] = i < 3 ? i : Math.floor(Math.random() * Math.min(colors.length, 3 + Math.floor(level / 3))));
    placed = target.map(() => null);
    tray = shuffle(target.filter(v => v !== null));
    queue = [];
  };
  const block = (c, attrs) => `<button class="block" style="--c:${colors[c][1]}" ${attrs}></button>`;
  const say = t => $('mMsg').textContent = t;

  function draw() {
    const show = phase === 'show' || phase === 'demo';
    const cells = show || phase === 'over' ? target : placed;
    $('grid').style.setProperty('--n', size);
    $('grid').innerHTML = cells.map((v, i) => `<button data-i="${i}" ${phase === 'play' ? '' : 'disabled'} class="${v === null ? '' : 'on'}" ${v === null ? '' : `style="--c:${colors[v][1]}"`} aria-label="Row ${Math.floor(i / size) + 1}, column ${i % size + 1}: ${v === null ? 'empty' : colors[v][0]}"></button>`).join('');
    $('queue').innerHTML = phase === 'play' && queue.length
      ? queue.map((c, i) => block(c, `data-i="${i}" aria-label="Return ${colors[c][0]} block to the tray"`)).join('')
      : '<span>Queue</span>';
    $('tray').innerHTML = phase === 'play' ? tray.map((c, i) => block(c, `data-i="${i}" aria-label="Queue ${colors[c][0]} block"`)).join('') : '';
    $('tray').style.flexWrap = 'wrap';
    $('mLevel').textContent = `Level ${level}`;
    $('mScore').textContent = `${score} points`;
    $('mLives').textContent = `${lives} ${lives === 1 ? 'life' : 'lives'}`;
  }
  function begin() {
    clearTimeout(timer);
    deal(); phase = 'show'; lives = 5; draw();
    say('Memorize the pattern.');
    $('mStart').disabled = true;
    timer = setTimeout(() => {
      phase = 'play'; draw();
      say('Tap blocks to queue them, then tap the cells where they belong.');
    }, size > 3 ? 4000 : 3000);
  }
  // Redrawing replaces the buttons, so hand keyboard focus back to a sensible one.
  const refocus = (box, i) => { const b = $(box).querySelectorAll('button'); (b[Math.min(i, b.length - 1)] || $('grid').querySelector('button')).focus({ preventScroll: true }); };

  $('tray').onclick = e => {
    const b = e.target.closest('.block'); if (!b) return;
    queue.push(...tray.splice(+b.dataset.i, 1)); draw(); refocus('tray', +b.dataset.i);
  };
  $('queue').onclick = e => {
    const b = e.target.closest('.block'); if (!b) return;
    tray.push(...queue.splice(+b.dataset.i, 1)); draw(); refocus('queue', +b.dataset.i);
  };
  $('grid').onclick = e => {
    const b = e.target.closest('button');
    if (!b || phase !== 'play') return;
    const i = +b.dataset.i;
    if (placed[i] !== null) return;
    if (!queue.length) return say('Tap a block first to put it in the queue.');
    if (target[i] === queue[0]) {
      placed[i] = queue.shift();
      score += Math.round(10 * Math.min(5, 1.2 ** combo++));
      say(combo > 1 ? `Correct. Combo of ${combo}.` : 'Correct.');
      if (placed.every((v, k) => v === target[k])) {
        phase = 'won';
        say(`Level ${level} complete.`);
        $('mStart').textContent = 'Next level'; $('mStart').disabled = false;
      }
      draw();
    } else {
      combo = 0; lives--;
      say('Not there. Your combo is gone.');
      if (!lives) {
        phase = 'over';
        say(`Game over with ${score} points. This was the pattern.`);
        $('mStart').textContent = 'Play again'; $('mStart').disabled = false;
      }
      draw();
      if (phase === 'play') { const c = $('grid').children[i]; c.classList.add('bad'); setTimeout(() => c.classList.remove('bad'), 250); }
    }
    if (phase === 'play') refocus('grid', i); else $('mStart').focus({ preventScroll: true });
  };
  const fresh = () => { level = 1; score = 0; combo = 0; lives = 5; };
  $('mStart').onclick = () => {
    if (phase === 'won') level++; else fresh();
    begin();
  };
  fresh(); size = 3;
  target = [0, null, 1, null, 2, null, null, 3, null];
  draw(); say('Three seconds to look, five lives to rebuild it.');
}

/* ---------- FluidSort: every bottle is a stack ---------- */
const Fluid = {
  cap: 4,
  colors: [['pink', '#f0718a'], ['blue', '#6f7fd0'], ['mint', '#7fd6b8'], ['plum', '#4a3f66']],
  // Pours all touching layers of the same color that fit. Returns how many moved.
  pour(b, from, to) {
    const a = b[from], z = b[to], c = a.at(-1);
    if (from === to || c === undefined || (z.length && z.at(-1) !== c)) return 0;
    let n = 0;
    while (a.at(-1) === c && z.length < this.cap) { z.push(a.pop()); n++; }
    return n;
  },
  done(b) { return b.every(s => !s.length || (s.length === this.cap && s.every(c => c === s[0]))); },
  solvable(start) {
    const seen = new Set(), todo = [start];
    while (todo.length && seen.size < 20000) {
      const b = todo.pop();
      if (this.done(b)) return true;
      const key = b.map(s => s.join('')).sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      for (let i = 0; i < b.length; i++) for (let j = 0; j < b.length; j++) {
        const c = b.map(s => [...s]);
        if (this.pour(c, i, j)) todo.push(c);
      }
    }
    return false;
  },
  create() {
    for (;;) {
      const all = shuffle(this.colors.flatMap((_, i) => Array(this.cap).fill(i)));
      const b = [...this.colors.map((_, i) => all.slice(i * this.cap, (i + 1) * this.cap)), [], []];
      if (!this.done(b) && this.solvable(b)) return b;
    }
  },
};
{
  let bottles, picked = null, history;
  const say = t => $('fMsg').textContent = t;
  const draw = () => {
    $('bottles').innerHTML = bottles.map((s, i) => `<button class="bottle ${picked === i ? 'up' : ''}" aria-pressed="${picked === i}" aria-label="Bottle ${i + 1}, bottom to top: ${s.map(c => Fluid.colors[c][0]).join(', ') || 'empty'}">${s.map(c => `<i style="--c:${Fluid.colors[c][1]}"></i>`).join('')}</button>`).join('');
    $('undo').disabled = !history.length;
  };
  const fresh = () => { bottles = Fluid.create(); history = []; picked = null; draw(); };
  $('bottles').onclick = e => {
    const el = e.target.closest('.bottle'); if (!el) return;
    const i = [...el.parentNode.children].indexOf(el);
    if (picked === null) {
      if (!bottles[i].length) return say('That bottle is empty. Pick one with liquid.');
      picked = i; say('Now tap where to pour.');
    } else {
      const before = bottles.map(s => [...s]), same = picked === i;
      if (Fluid.pour(bottles, picked, i)) {
        history.push(before);
        say(Fluid.done(bottles) ? `Sorted in ${history.length} pours.` : 'Poured.');
      } else say(same ? 'Tap a bottle, then tap where to pour.' : 'Only onto the same color, or into an empty bottle.');
      picked = null;
    }
    draw();
    $('bottles').children[i].focus({ preventScroll: true });
  };
  $('undo').onclick = () => { bottles = history.pop(); picked = null; draw(); say('Last pour undone.'); };
  $('fresh').onclick = () => { fresh(); say('Tap a bottle, then tap where to pour.'); };
  fresh();
}
