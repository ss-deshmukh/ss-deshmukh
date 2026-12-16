// Boot, scroll, captions, rail, corner label, facts sheet and debug parameters.

import { N } from './shapes/kit.js';
import { SCENES } from './scenes.js';

const root = document.documentElement;
const q = new URLSearchParams(location.search);
const num = (k) => (q.has(k) && q.get(k) !== '' && Number.isFinite(+q.get(k)) ? +q.get(k) : null);
const AT = num('at'), FIXED_T = num('t');
const reduced = q.get('reduce') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) root.classList.add('reduce');
const fmt = (n) => n.toLocaleString('en-US');
const LAST = SCENES.length - 1;

setupFacts();
console.log(`${fmt(N)} dots, one draw call, zero libraries. Say hello: s.s.deshmukh00@gmail.com`);

if (!root.classList.contains('nogl')) boot().catch((err) => { console.error(err); fallback(); });

function fallback() {
  root.classList.remove('gl');
  root.classList.add('nogl');
}

async function boot() {
  const { createEngine } = await import('./engine.js');
  const canvas = document.getElementById('dots');
  let running = true;
  const engine = createEngine(canvas, { debug: q.get('debug') === '1', onLost: () => { running = false; fallback(); } });
  if (!engine) return fallback();

  root.classList.add('gl');
  const sections = [...document.querySelectorAll('.scene')];
  const rail = [...document.querySelectorAll('.rail a')];
  const progressLine = document.querySelector('.progress');
  const hud = document.querySelector('.hud'), hudNoun = document.getElementById('hud-noun');
  const count = document.getElementById('count');
  const reveal = document.getElementById('reveal');
  const REVEAL = sections.indexOf(reveal);
  sections.forEach((s) => [...s.querySelector('.caption').children].forEach((c, i) => c.style.setProperty('--i', i)));
  document.getElementById('hud-count').textContent = fmt(N);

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
  const targetP = () => Math.min(Math.max(progressAt(scrollY + innerHeight / 2), 0), LAST);
  const goTo = (k, smooth = true) => {
    k = Math.min(Math.max(k, 0), LAST);
    scrollTo({ top: centers[k] - innerHeight / 2, behavior: smooth && !reduced ? 'smooth' : 'instant' });
  };

  let p;
  if (AT !== null) {
    p = Math.min(Math.max(AT, 0), LAST);
    scrollTo({ top: yAt(p) - innerHeight / 2, behavior: 'instant' });
  } else {
    const k = location.hash ? sections.findIndex((s) => '#' + s.id === location.hash) : -1;
    if (k > 0) scrollTo({ top: centers[k] - innerHeight / 2, behavior: 'instant' });
    p = targetP();
  }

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
    if (!interactive || e.target.closest('a, button, dialog, input, label')) return;
    pulse[0] = (e.clientX / innerWidth) * 2 - 1;
    pulse[1] = 1 - (e.clientY / innerHeight) * 2;
    pulseStart = performance.now();
  });

  // navigation ---------------------------------------------------------------
  rail.forEach((a, k) => a.addEventListener('click', (e) => { e.preventDefault(); goTo(k); }));
  document.querySelector('.wordmark').addEventListener('click', (e) => { e.preventDefault(); goTo(0); });
  addEventListener('keydown', (e) => {
    if (document.getElementById('facts').open || e.altKey || e.ctrlKey || e.metaKey) return;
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
    p = reduced || (first && AT !== null) ? target : p + (target - p) * (1 - Math.exp(-dt * 7));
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
    if (first) { canvas.classList.add('ready'); first = false; }
    updateDom();
    raf = requestAnimationFrame(frame);
  }

  function updateDom() {
    // active caption
    let a = -1;
    if (p >= 6.55 && p < 7.32) a = REVEAL;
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

    // the finale
    const c = Math.round(N * smooth(6.55, 6.95, p));
    if (c !== shown) { count.textContent = fmt(c); shown = c; }
    const t = p >= 6.9;
    if (t !== told) { reveal.classList.toggle('is-told', t); told = t; }
    const fd = fed ? p >= 6.9 : p >= 6.95;
    if (fd !== fed) {
      hud.classList.toggle('fed', fd);
      hudNoun.textContent = fd ? 'people fed' : 'dots';
      hud.title = fd ? '' : `Why ${fmt(N)}? Keep scrolling.`;
      fed = fd;
    }
    const fin = p > 6.45 && p < 8.6;
    if (fin !== finale) { root.classList.toggle('finale', fin); finale = fin; }
    const sc = p > 0.15;
    if (sc !== scrolled) { root.classList.toggle('scrolled', sc); scrolled = sc; }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (running) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  raf = requestAnimationFrame(frame);
}

function smooth(a, b, x) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

// the facts sheet ---------------------------------------------------------------
function setupFacts() {
  const dialog = document.getElementById('facts');
  if (!dialog) return;
  const head = dialog.querySelector('.facts-head');
  // scroll only the sheet, never the page behind it
  const jump = (target, behavior) => {
    const top = target ? target.getBoundingClientRect().top - dialog.getBoundingClientRect().top + dialog.scrollTop - head.offsetHeight - 8 : 0;
    dialog.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'instant' : behavior });
  };
  const open = (id) => {
    if (!dialog.open) dialog.showModal();
    jump(id && document.getElementById(id), 'instant');
  };
  document.querySelectorAll('[data-facts]').forEach((b) => b.addEventListener('click', () => open(b.dataset.facts)));
  dialog.querySelector('.facts-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  dialog.querySelectorAll('.facts-chips a').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    jump(document.getElementById(a.getAttribute('href').slice(1)), 'smooth');
  }));
  if (q.has('facts')) open(q.get('facts'));   // debug: open the sheet on load
}
