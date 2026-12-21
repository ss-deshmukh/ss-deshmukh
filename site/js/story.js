// The story, shared by every page: boot, scroll (or swipe on touch screens), captions, rail, corner label and debug parameters.
// A page calls start() with its own scene table and shapes.

import { N } from './shapes/kit.js';

const root = document.documentElement;
const q = new URLSearchParams(location.search);
const num = (k) => (q.has(k) && q.get(k) !== '' && Number.isFinite(+q.get(k)) ? +q.get(k) : null);
const AT = num('at'), FIXED_T = num('t');
const reduced = q.get('reduce') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) root.classList.add('reduce');
const swipe = matchMedia('(pointer: coarse)').matches;   // touch screens move one chapter per swipe instead of scrolling
const fmt = (n) => n.toLocaleString('en-US');
let SCENES, SHAPES, LAST;

export function start({ scenes, shapes }) {
  SCENES = scenes; SHAPES = shapes; LAST = SCENES.length - 1;
  console.log(`${fmt(N)} dots, one draw call, zero libraries.`);
  if (!root.classList.contains('nogl')) boot().catch((err) => { console.error(err); fallback(); });
}

const PACE = 4.2;        // how quickly a swipe settles on the next chapter; higher is faster
const SWIPE_PX = 40;     // shortest drag that counts as a swipe
const COUNT_MS = 2400;   // how long the finale count takes to reach N

// WebGL failed or was lost: reload and try again. After two failed reloads in a row,
// send the visitor to the plain CV page rather than show a half-working story.
const RETRY = 'dots-retry';
// the browser would restore the scroll before the layout is final, so the story restores its own place
const PLACE = `dots-place:${location.pathname}`;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
function fallback() {
  const tries = +(sessionStorage.getItem(RETRY) || 0);
  if (tries < 2) { sessionStorage.setItem(RETRY, String(tries + 1)); location.reload(); return; }
  sessionStorage.removeItem(RETRY);
  location.replace(document.querySelector('.facts-open')?.href || '/cv/');
}

async function boot() {
  const { createEngine } = await import('./engine.js');
  const canvas = document.getElementById('dots');
  let running = true;
  await Promise.all(Object.values(SHAPES).map((make) => make.load?.()));
  const engine = createEngine(canvas, { scenes: SCENES, shapes: SHAPES, debug: q.get('debug') === '1', onLost: () => { running = false; fallback(); } });
  if (!engine) return fallback();

  // switch layouts with transitions off, or every caption fades out on top of the others
  root.classList.add('gl', 'boot');
  if (swipe) {
    root.classList.add('swipe');
    document.querySelectorAll('[data-swipe]').forEach((el) => { el.textContent = el.dataset.swipe; });
  }
  void document.body.offsetHeight;
  root.classList.remove('boot');
  const sections = [...document.querySelectorAll('.scene')];
  const rail = [...document.querySelectorAll('.rail a')];
  const progressLine = document.querySelector('.progress');
  const hud = document.querySelector('.hud'), hudNoun = document.getElementById('hud-noun');
  const count = document.getElementById('count');
  const reveal = document.getElementById('reveal');
  const REVEAL = sections.indexOf(reveal);   // -1 on pages without the finale
  const R = REVEAL;
  sections.forEach((s) => [...s.querySelector('.caption').children].forEach((c, i) => c.style.setProperty('--i', i)));
  const hudCount = document.getElementById('hud-count');
  if (hudCount) hudCount.textContent = fmt(N);

  // scroll position <-> progress -------------------------------------------
  let centers = [];
  const measure = () => { centers = sections.map((s) => s.offsetTop + s.offsetHeight / 2); };
  measure();
  const progressAt = (y) => {
    if (y <= centers[0]) return 0;
    for (let k = 0; k < LAST; k++) if (y < centers[k + 1]) return k + (y - centers[k]) / (centers[k + 1] - centers[k]);
    return LAST;
  };
  const yAt = (p) => {
    const k = Math.min(Math.floor(p), LAST - 1), f = p - k;
    return centers[k] + (centers[k + 1] - centers[k]) * f;
  };
  let p = 0, speed = 0, goal = 0;   // speed and goal are only used when swiping
  const targetP = () => swipe ? goal : Math.min(Math.max(progressAt(scrollY + innerHeight / 2), 0), LAST);
  const goTo = (k, smooth = true) => {
    k = Math.min(Math.max(k, 0), LAST);
    if (swipe) {
      goal = k;
      if (!smooth || reduced) { p = k; speed = 0; }
      return;
    }
    scrollTo({ top: centers[k] - innerHeight / 2, behavior: smooth && !reduced ? 'smooth' : 'instant' });
  };

  if (AT !== null) {
    p = goal = Math.min(Math.max(AT, 0), LAST);
    scrollTo({ top: yAt(p) - innerHeight / 2, behavior: 'instant' });
  } else {
    const k = location.hash ? sections.findIndex((s) => '#' + s.id === location.hash) : -1;
    const nav = performance.getEntriesByType('navigation')[0]?.type;
    const saved = +(sessionStorage.getItem(PLACE) || 0);
    const back = saved > 0 && (nav === 'reload' || nav === 'back_forward');
    if (swipe) goTo(k > 0 ? k : back ? Math.round(saved) : 0, false);
    else if (k > 0) scrollTo({ top: centers[k] - innerHeight / 2, behavior: 'instant' });
    else if (back) scrollTo({ top: yAt(Math.min(saved, LAST)) - innerHeight / 2, behavior: 'instant' });
    p = targetP();
  }
  addEventListener('pagehide', () => sessionStorage.setItem(PLACE, String(targetP())));

  // opening: skip it when arriving part way down, when debugging, or with reduced motion
  const skipIntro = p > 0.2 || (AT !== null && num('intro') === null) || reduced;
  const INTRO = num('intro');   // debug: freeze the opening part way
  let intro = INTRO ?? (skipIntro ? 1 : 0);

  // pointer and click ripple -------------------------------------------------
  const pointer = [0, 0, 0], pTarget = [0, 0];
  let pStrength = 0, lastMove = -1e9;
  const pulse = [0, 0, -1];
  let pulseStart = -1;
  const interactive = !reduced;
  addEventListener('pointermove', (e) => {
    pTarget[0] = (e.clientX / innerWidth) * 2 - 1;
    pTarget[1] = 1 - (e.clientY / innerHeight) * 2;
    lastMove = performance.now();
  }, { passive: true });
  const still = () => { lastMove = -1e9; };
  document.addEventListener('pointerleave', still);
  addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') still(); });
  addEventListener('pointerdown', (e) => {
    if (!interactive || e.target.closest('a, button, input, label')) return;
    pulse[0] = (e.clientX / innerWidth) * 2 - 1;
    pulse[1] = 1 - (e.clientY / innerHeight) * 2;
    pulseStart = performance.now();
  });

  // navigation ---------------------------------------------------------------
  rail.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); goTo(k); }));
  document.querySelector('.wordmark[href^="#"]')?.addEventListener('click', (e) => { e.preventDefault(); goTo(0); });
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target.closest?.('input, textarea')) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const here = Math.round(targetP());
    goTo(here + (e.key === 'ArrowRight' ? 1 : -1));
  });
  document.querySelector('main').addEventListener('focusin', (e) => {
    const s = e.target.closest('.scene');
    if (s && !s.classList.contains('is-active')) goTo(sections.indexOf(s), false);
  });

  if (swipe) {
    // one finger, sideways only: left for the next chapter, right for the previous; panning a zoomed page is left alone
    let touch = null;
    addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      touch = e.touches.length === 1 && (window.visualViewport?.scale ?? 1) < 1.05 ? { x: t.clientX, y: t.clientY, at: e.timeStamp } : null;
    }, { passive: true });
    addEventListener('touchcancel', () => { touch = null; });
    addEventListener('touchend', (e) => {
      if (!touch) return;
      const t = e.changedTouches[0], dx = t.clientX - touch.x, dy = t.clientY - touch.y;
      if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy) && e.timeStamp - touch.at < 800) goTo(goal + (dx < 0 ? 1 : -1));
      touch = null;
    });
    addEventListener('hashchange', () => {
      const k = sections.findIndex((s) => '#' + s.id === location.hash);
      if (k >= 0) goTo(k);
    });
  }

  let lastW = innerWidth;
  addEventListener('resize', () => {
    engine.resize(innerWidth !== lastW);
    lastW = innerWidth;
    measure();
  });

  // frame loop ---------------------------------------------------------------
  let time = FIXED_T ?? (reduced ? 12 : 0);
  let last = performance.now(), first = true, raf = 0;
  const state = { p, time, intro, pointer, pulse, reduced };
  let activeK = -2, railK = -1, told = null, finale = null, fed = null, scrolled = null, shown = -1, progressShown = -1;

  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (FIXED_T === null && !reduced) time += dt;

    const target = targetP();
    if (swipe && !reduced) {
      // a critically damped spring, so a second swipe mid-move carries on smoothly
      const gap = p - target, push = (speed + PACE * gap) * dt, decay = Math.exp(-PACE * dt);
      speed = (speed - PACE * push) * decay;
      p = target + (gap + push) * decay;
    } else p = reduced || (first && AT !== null) ? target : p + (target - p) * (1 - Math.exp(-dt * 7));
    if (Math.abs(target - p) < 1e-4) p = target;
    if (!skipIntro && INTRO === null) intro = Math.min(intro + dt / 2.4, 1);

    // pointer
    const k = 1 - Math.exp(-dt * 10);
    pointer[0] += (pTarget[0] - pointer[0]) * k;
    pointer[1] += (pTarget[1] - pointer[1]) * k;
    const moving = interactive && now - lastMove < 2500;
    pStrength += ((moving ? 1 : 0) - pStrength) * (1 - Math.exp(-dt * 3));
    pointer[2] = pStrength;
    if (pulseStart >= 0) {
      pulse[2] = (now - pulseStart) / 1000;
      if (pulse[2] > 2) { pulse[2] = -1; pulseStart = -1; }
    }

    state.p = p; state.time = time; state.intro = intro;
    engine.render(state);
    if (first) { canvas.classList.add('ready'); first = false; sessionStorage.removeItem(RETRY); }
    updateDom();
    raf = requestAnimationFrame(frame);
  }

  function updateDom() {
    // active caption
    let a = -1;
    if (R >= 0 && p >= R - 0.45 && p < R + 0.32) a = REVEAL;
    else for (let k = 0; k <= LAST; k++) if (k !== REVEAL && Math.abs(p - k) < 0.32) a = k;
    if (a === 0 && intro < 1 && intro * 2.4 < 0.9) a = -1;   // the hero text waits for the opening
    if (a !== activeK) {
      sections.forEach((s, k) => s.classList.toggle('is-active', k === a));
      activeK = a;
    }
    const r = Math.min(Math.round(p), LAST);
    if (r !== railK) {
      rail.forEach((el, k) => (k === r ? el.setAttribute('aria-current', 'true') : el.removeAttribute('aria-current')));
      railK = r;
    }
    const pr = Math.round((p / LAST) * 1000);
    if (pr !== progressShown) { progressLine.style.transform = `scaleX(${pr / 1000})`; progressShown = pr; }
    if (R >= 0) finaleDom();
    const sc = p > 0.15;
    if (sc !== scrolled) { root.classList.toggle('scrolled', sc); scrolled = sc; }
  }

  // the finale
  // the count runs on its own clock once the reveal is reached, and starts over after scrolling well back
  let countFrom = null;
  function finaleDom() {
    const now = performance.now();
    if (countFrom === null && p >= R - 0.45) countFrom = now;
    else if (countFrom !== null && p < R - 1) countFrom = null;
    const u = countFrom === null ? 0 : reduced ? 1 : Math.min((now - countFrom) / COUNT_MS, 1);
    const c = Math.round(N * (1 - (1 - u) ** 3));
    if (c !== shown) { count.textContent = fmt(c); shown = c; }
    const t = p >= R - 0.1;
    if (t !== told) { reveal.classList.toggle('is-told', t); told = t; }
    const fd = c === N && (fed ? p >= R - 0.1 : p >= R - 0.05);
    if (fd !== fed) {
      hud.classList.toggle('fed', fd);
      hudNoun.textContent = fd ? 'people fed' : 'dots';
      hud.title = fd ? '' : `Why ${fmt(N)}? Keep scrolling.`;
      fed = fd;
    }
    const fin = p > R - 0.55 && p < R + 1.6;
    if (fin !== finale) { root.classList.toggle('finale', fin); finale = fin; }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (running) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  raf = requestAnimationFrame(frame);
}
