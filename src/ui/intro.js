import { DURATION, ENTER_AT, shouldThin } from '../three/intro-timeline.js';
import { createChase } from '../three/butterfly-chase.js';

const READY_LIMIT = 3000;
const LEAVE_MS = 700;
const CHECK_AFTER = 3;
const REVEAL_LIMIT = 1000;

function remember() {
  try {
    sessionStorage.setItem('astha-intro', '1');
    sessionStorage.setItem('astha-visited', '1');
  } catch {
    /* storage blocked: the head script will not open the intro next time */
  }
}

/** No 3D: drop the overlay and give a first visit the usual loader instead. */
function skipIntro(root, env) {
  try {
    if (!env.reducedMotion && !sessionStorage.getItem('astha-visited')) root.classList.add('is-loading');
    sessionStorage.setItem('astha-intro', '1');
  } catch {
    /* storage blocked */
  }
  root.classList.remove('intro-open');
}

/**
 * Runs the home page intro. Resolves once the page behind it is revealed:
 * true if the overlay opened, even when it then timed out or failed before
 * drawing, false if this visit never opened it.
 */
export function runIntro({ env, scroll }) {
  const root = document.documentElement;
  const gate = document.querySelector('[data-intro-gate]');
  const canvas = document.getElementById('webgl');
  if (!gate || !root.classList.contains('intro-open')) return Promise.resolve(false);
  if (!env.webgl || !canvas) {
    skipIntro(root, env);
    return Promise.resolve(false);
  }

  root.classList.add('intro-started');
  const skip = gate.querySelector('[data-intro-skip]');
  const enter = gate.querySelector('[data-intro-enter]');
  const fly = gate.querySelector('[data-intro-fly]');
  const behind = document.querySelectorAll('.skip-link, .site-nav, main, .site-footer');
  behind.forEach((el) => (el.inert = true));
  scroll.lock();
  skip.focus({ preventScroll: true });

  return new Promise((resolve) => {
    const listeners = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: listeners.signal });
    const pointer = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    // Where a chasing butterfly flies to: above centre until the visitor moves.
    const cursor = { x: 0, y: 0.3 };
    const chase = createChase();
    let scene = null;
    let frame = 0;
    let last = 0;
    let time = env.reducedMotion ? DURATION : 0;
    let leaveStart = 0;
    let frames = 0;
    let checked = false;
    let done = false;
    let leaving = false;
    let timeout = 0;

    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      listeners.abort();
      try {
        scene?.dispose();
      } catch (err) {
        console.warn('Intro cleanup failed:', err);
      }
      remember();
      behind.forEach((el) => (el.inert = false));
      root.classList.remove('intro-open', 'intro-ready', 'intro-leaving');
      scroll.unlock();
      const main = document.getElementById('main');
      main?.setAttribute('tabindex', '-1');
      main?.focus({ preventScroll: true });
      // The head fallback has already passed: if the app never finishes starting, show the content.
      setTimeout(() => {
        if (!root.classList.contains('app-ready')) root.classList.add('reveal-fallback');
      }, REVEAL_LIMIT);
      resolve(true);
    };

    const leave = () => {
      if (leaving || done) return;
      leaving = true;
      if (!scene || env.reducedMotion) return finish();
      leaveStart = performance.now();
      root.classList.add('intro-leaving');
      setTimeout(finish, LEAVE_MS);
    };

    const showEnter = () => {
      if (!enter.hidden) return;
      enter.hidden = false;
      enter.focus({ preventScroll: true });
    };

    const draw = (dt) => {
      if (done) return;
      const gone = leaveStart ? Math.min(1, (performance.now() - leaveStart) / LEAVE_MS) : 0;
      scene.render({ time, dt, pointer, cursor, chase, leaving: gone });
    };

    /** Keeps the invisible button over the butterfly while it sits on the flower. */
    const placeFly = () => {
      if (done) return;
      const ready = !env.reducedMotion && !leaving && time >= ENTER_AT && chase.state === 'resting';
      fly.hidden = !ready;
      if (!ready) return;
      const { x, y } = scene.butterflyScreen();
      fly.style.transform = `translate(${x}px, ${y}px)`;
    };

    const slow = env.mobile || env.lowPower;
    const tick = (now) => {
      if (done) return;
      frame = requestAnimationFrame(tick);
      const elapsed = (now - last) / 1000;
      // Slow devices render at about 30 fps.
      if (slow && elapsed < 1 / 32) return;
      last = now;
      if (document.hidden) return;
      const dt = Math.max(0, Math.min(elapsed, 0.25));
      time += dt;
      chase.update(dt);
      frames += 1;
      if (!checked && time >= CHECK_AFTER) {
        checked = true;
        if (shouldThin(frames, time, slow)) scene.thin();
      }
      const k = 1 - Math.pow(0.01, dt);
      pointer.x += (target.x - pointer.x) * k;
      pointer.y += (target.y - pointer.y) * k;
      if (!leaving && time >= ENTER_AT) showEnter();
      try {
        draw(dt);
        placeFly();
      } catch (err) {
        console.warn('Intro stopped:', err);
        finish();
      }
    };

    // Mouse position steers directly; touch steers by dragging.
    let drag = null;
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    const aim = (e) => {
      cursor.x = (e.clientX / window.innerWidth) * 2 - 1;
      cursor.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    on(window, 'pointerdown', (e) => {
      aim(e);
      if (e.pointerType !== 'mouse') drag = { x: e.clientX, y: e.clientY };
    });
    on(window, 'pointermove', (e) => {
      if (env.reducedMotion) return;
      aim(e);
      // The view holds still during a chase, so the butterfly tracks the cursor.
      if (chase.state === 'following') return;
      if (e.pointerType === 'mouse') {
        target.x = (e.clientX / window.innerWidth) * 2 - 1;
        target.y = -((e.clientY / window.innerHeight) * 2 - 1);
      } else if (drag) {
        target.x = clamp(target.x - ((e.clientX - drag.x) / window.innerWidth) * 2);
        target.y = clamp(target.y + ((e.clientY - drag.y) / window.innerHeight) * 2);
        drag = { x: e.clientX, y: e.clientY };
      }
    });
    on(window, 'pointerup', () => (drag = null));
    on(window, 'pointercancel', () => (drag = null));
    on(window, 'keydown', (e) => {
      if (e.key === 'Escape') leave();
    });
    on(window, 'resize', () => {
      if (!scene) return;
      scene.resize();
      if (env.reducedMotion) draw(0);
    });
    on(canvas, 'webglcontextlost', finish);
    on(skip, 'click', leave);
    on(enter, 'click', leave);
    on(fly, 'click', () => {
      if (leaving || !chase.start()) return;
      // Hold the view where it is now.
      target.x = pointer.x;
      target.y = pointer.y;
      // The button hides during the flight, so keyboard focus moves to Enter.
      enter.focus({ preventScroll: true });
      fly.hidden = true;
    });

    // The ready limit only counts while the tab is visible, so a background tab keeps its intro.
    const limitReady = () => {
      clearTimeout(timeout);
      if (!done && !scene && !document.hidden) timeout = setTimeout(finish, READY_LIMIT);
    };
    on(document, 'visibilitychange', limitReady);
    limitReady();

    import('../three/scenes/intro.js')
      // After a skip or timeout the renderer belongs to the page scene: do not start.
      .then(({ createIntro }) => (done ? null : createIntro({ canvas, env })))
      .then((created) => {
        if (done) return created?.dispose();
        scene = created;
        clearTimeout(timeout);
        // The window may have changed size while shaders compiled.
        scene.resize();
        draw(0);
        root.classList.add('intro-ready');
        if (env.reducedMotion) {
          showEnter();
        } else {
          last = performance.now();
          frame = requestAnimationFrame(tick);
        }
      })
      .catch((err) => {
        console.warn('Intro disabled:', err);
        finish();
      });
  });
}
