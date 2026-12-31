import './style.css';
import { CONFIG } from './core/config.js';
import { applyMove, clampSensitivity, cm360, degPerCountFromCm360, evaluateCalibration, scaleFromMatch, sensitivityToSlider, sliderToSensitivity } from './core/aim.js';
import { loadSettings, saveSettings } from './core/settings.js';
import { createFlick, shoot, summarize } from './core/flick.js';
import { score } from './core/score.js';
import { begin, createRun, elapsed, pause, secondsLeft, startCountdown, stop, tick } from './core/run.js';
import { lockPointer } from './game/input.js';
import { createRoom } from './game/room.js';
import { createDebug } from './ui/debug.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const room = createRoom(canvas);
const debug = createDebug($('debug'));
const settings = loadSettings(localStorage);
const profile = () => settings.profiles[settings.device];
const save = () => saveSettings(localStorage, settings);

const view = { yaw: 0, pitch: 0 };
const run = createRun();
const info = { raw: null, totalX: 0, totalY: 0, degPerCount: 0, yaw: 0, pitch: 0 };
// 'free' (practice), 'flick' (a run), 'measure' (marking a 360) or 'check' (testing the result).
let mode = 'free';
let measure = null;
let trialSensitivity = 0;
let shownSecond = 0;
let game = null;
let runRaw = true;
const screenShape = () => ({ fov: settings.fov, aspect: window.innerWidth / window.innerHeight });
// What the HUD shows now, so the page is only touched when a number changes.
const hud = { time: -1, score: -1, combo: -1 };

const sensitivity = () => (mode === 'check' ? trialSensitivity : profile().degPerCount);

function show(screen) {
  for (const id of ['home', 'paused', 'dialog']) $(id).hidden = id !== screen;
  $('crosshair').hidden = screen !== null;
  $('hud').hidden = screen !== null || mode !== 'flick';
  if (screen !== null) $('hint').hidden = $('countdown').hidden = true;
}

function notice(text) {
  for (const element of document.querySelectorAll('.notice')) {
    element.textContent = text;
    element.hidden = !text;
  }
}

function hint(text) {
  $('hint').textContent = text;
  $('hint').hidden = !text;
}

function dialog(title, text, actions) {
  $('dialog-title').textContent = title;
  $('dialog-text').textContent = text;
  $('dialog-actions').replaceChildren(
    ...actions.map(([label, action], i) => {
      const button = document.createElement('button');
      button.textContent = label;
      if (i === 0) button.className = 'primary';
      button.onclick = action;
      return button;
    }),
  );
  show('dialog');
}

/** Locks the pointer and calls ready() only if the browser allowed it. */
async function lock(ready) {
  document.activeElement?.blur();
  const held = document.pointerLockElement === canvas;
  const result = held ? { locked: true, raw: info.raw } : await lockPointer(canvas);
  if (!result.locked) return notice('The browser did not lock the pointer. Wait a second, then try again.');
  info.raw = result.raw;
  runRaw &&= result.raw;
  notice(result.raw ? '' : 'Raw input is not available here, so mouse acceleration is on.');
  show(null);
  ready();
}

function enterRoom() {
  mode = 'free';
  room.show('practice');
  view.yaw = view.pitch = 0;
  info.totalX = info.totalY = 0;
  lock(() => {
    startClock();
    hint('Esc to pause');
  });
}

/** Starts or resumes with the 3-second countdown. */
function startClock(duration) {
  if (duration === undefined) startCountdown(run, performance.now());
  else begin(run, performance.now(), duration);
  shownSecond = 0;
}

// ---- Flicking ----

function startFlick() {
  lock(() => {
    mode = 'flick';
    view.yaw = view.pitch = 0;
    runRaw = info.raw;
    game = createFlick(crypto.getRandomValues(new Uint32Array(1))[0], view, screenShape());
    room.show('flick');
    room.placeTargets(game.targets);
    startClock(settings.length * 1000);
    hint('');
    show(null);
    updateHud(performance.now());
  });
}

function fire(time) {
  if (mode !== 'flick') return;
  // Event timestamps decide whether the shot was inside the run.
  tick(run, time);
  if (run.state === 'running' && shoot(game, view, screenShape())) room.placeTargets(game.targets);
}

function updateHud(now) {
  const time = Math.ceil((run.duration - elapsed(run, now)) / 1000);
  const points = score(game.hits, game.shots);
  if (time !== hud.time) $('hud-time').textContent = hud.time = time;
  if (points !== hud.score) $('hud-score').textContent = hud.score = points;
  if (game.combo !== hud.combo) $('hud-combo').textContent = hud.combo = game.combo;
}

function finishFlick() {
  const result = {
    ...summarize(game, run.duration / 1000),
    device: settings.device,
    length: run.duration / 1000,
    rawInput: runRaw,
    sensitivity: profile().degPerCount,
    fov: settings.fov,
    configVersion: CONFIG.version,
  };
  stop(run);
  document.exitPointerLock();
  const perHit = result.timePerHit === null ? '-' : `${result.timePerHit.toFixed(2)} s`;
  dialog(
    `Score ${result.score.toLocaleString()}`,
    [
      `Flicking, ${result.length} s, ${result.device}`,
      `Hits ${result.hits} of ${result.shots}`,
      `Accuracy ${(result.accuracy * 100).toFixed(1)}%`,
      `Time per hit ${perHit}`,
      `Best combo ${result.bestCombo}`,
      ...(result.rawInput ? [] : ['Raw input was off for this run.']),
      '',
      result.observation,
    ].join('\n'),
    [['Again (R)', startFlick], ['Home', goHome]],
  );
}

function goHome() {
  stop(run);
  mode = 'free';
  room.show('practice');
  if (document.pointerLockElement) document.exitPointerLock();
  renderHome();
  show('home');
}

// ---- Match Roblox Rivals ----

function matchIntro() {
  if (!profile().roblox || !profile().percent) return notice('Enter your Roblox and Rivals sensitivity first.');
  notice('');
  const swipes = settings.device === 'trackpad' ? ' Several swipes are fine. A trackpad match is only approximate.' : '';
  dialog(
    'Match Roblox Rivals',
    `1. In Rivals, with Roblox at ${profile().roblox} and Rivals at ${profile().percent}%, turn exactly 360° and mark where your hand started and stopped.\n2. Here, repeat that same distance ${CONFIG.calibration.attempts} times. Press Space at the start mark, move to the stop mark, press Space again.\n\nMove at your normal aiming speed, because Rivals may have mouse acceleration on.${swipes}`,
    [['Start', startMeasuring], ['Cancel', goHome]],
  );
}

function startMeasuring() {
  mode = 'measure';
  measure = { attempts: [], counting: false, total: 0 };
  room.show('practice');
  view.yaw = view.pitch = 0;
  lock(measureHint);
}

function measureHint(problem = '') {
  const step = measure.counting ? 'Move to your stop mark, then press Space.' : 'Put your hand on the start mark, then press Space.';
  hint(`${problem}Attempt ${measure.attempts.length + 1} of ${CONFIG.calibration.attempts}\n${step}\nEsc to cancel`);
}

function measureKey() {
  if (!measure.counting) {
    measure.counting = true;
    measure.total = 0;
    return measureHint();
  }
  measure.counting = false;
  if (Math.abs(measure.total) < CONFIG.calibration.minCounts) return measureHint('Too little movement. Try that one again.\n');
  measure.attempts.push(measure.total);
  if (measure.attempts.length < CONFIG.calibration.attempts) return measureHint();
  const result = evaluateCalibration(measure.attempts);
  mode = 'free';
  document.exitPointerLock();
  const list = result.counts.map((c) => Math.round(c)).join(', ');
  const spread = `${(result.spread * 100).toFixed(1)}%`;
  const test = () => startCheck(clampSensitivity(result.degPerCount));
  dialog(
    result.consistent ? 'Measured' : 'These do not match well',
    `Counts: ${list}\nDifference: ${spread}${result.consistent ? '' : `, more than ${CONFIG.calibration.maxSpread * 100}%. Redoing them is better.`}`,
    result.consistent
      ? [['Test it', test], ['Redo', startMeasuring], ['Cancel', goHome]]
      : [['Redo', startMeasuring], ['Use the average anyway', test], ['Cancel', goHome]],
  );
}

function startCheck(value) {
  trialSensitivity = value;
  mode = 'check';
  room.show('check');
  view.yaw = view.pitch = 0;
  lock(checkHint);
}

function checkHint() {
  hint('Start on the marker and move your marked distance. You should land back on it.\nStopped short: press ]   Went past: press [   (Shift for tiny steps)\nSpace resets the view. Enter saves. Esc for options.');
}

function checkDone() {
  mode = 'free';
  if (document.pointerLockElement) document.exitPointerLock();
  dialog('Save this sensitivity?', `${trialSensitivity.toFixed(5)} degrees per count, ${settings.device} profile.`, [
    ['Save', saveMatch],
    ['Keep testing', () => startCheck(trialSensitivity)],
    ['Discard', goHome],
  ]);
}

function saveMatch() {
  const current = profile();
  current.degPerCount = trialSensitivity;
  current.match = { degPerCount: trialSensitivity, roblox: current.roblox, percent: current.percent };
  save();
  goHome();
}

// ---- Input ----

document.addEventListener('mousemove', (event) => {
  if (document.pointerLockElement !== canvas || run.state === 'paused') return;
  const { movementX: dx, movementY: dy } = event;
  info.totalX += dx;
  info.totalY += dy;
  if (mode === 'measure' && measure.counting) measure.total += dx;
  applyMove(view, dx, dy, sensitivity());
});

document.addEventListener('mousedown', (event) => {
  if (event.button === 0 && document.pointerLockElement === canvas) fire(event.timeStamp);
});

document.addEventListener('keydown', (event) => {
  if (event.code === 'Backquote') return debug.toggle();
  if (event.code === 'KeyR' && mode === 'flick' && !event.repeat && !event.metaKey && !event.ctrlKey) return startFlick();
  if (document.pointerLockElement !== canvas) return;
  // Electron does not always release the pointer on Esc by itself.
  if (event.code === 'Escape') return document.exitPointerLock();
  if (event.code === 'KeyF' && !event.repeat) fire(event.timeStamp);
  if (mode === 'measure' && event.code === 'Space' && !event.repeat) measureKey();
  if (mode !== 'check') return;
  if (event.code === 'Space') view.yaw = view.pitch = 0;
  if (event.code === 'Enter') checkDone();
  if (event.code === 'BracketLeft' || event.code === 'BracketRight') {
    const step = event.shiftKey ? CONFIG.calibration.finestStep : CONFIG.calibration.fineStep;
    trialSensitivity = clampSensitivity(trialSensitivity * (event.code === 'BracketRight' ? 1 + step : 1 - step));
  }
});

/** Esc, or the window losing focus. */
function interrupted() {
  if (mode === 'measure') {
    mode = 'free';
    dialog('Stopped', 'The attempts so far were discarded.', [['Start over', startMeasuring], ['Cancel', goHome]]);
  } else if (mode === 'check') {
    checkDone();
  } else if (run.state !== 'idle') {
    pause(run, performance.now());
    // If time ran out at the same moment, the frame loop shows the results.
    if (run.state === 'paused') show('paused');
  }
}

document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement) interrupted();
});
window.addEventListener('blur', () => {
  if (document.pointerLockElement) document.exitPointerLock();
});

// ---- Home screen ----

function renderHome() {
  const { degPerCount, dpi, roblox, percent, match } = profile();
  $('roblox').value = roblox ?? '';
  $('percent').value = percent ?? '';
  let status = 'Run Match Roblox Rivals once. After that, changing these updates your sensitivity.';
  if (match && roblox && percent) {
    const matched = Math.abs(degPerCount / scaleFromMatch(match, roblox, percent) - 1) < 1e-9;
    status = matched ? 'Matched to Rivals.' : 'Changed by hand. Re-enter a value above to match Rivals again.';
  }
  $('rivals-status').textContent = status;
  for (const button of document.querySelectorAll('[data-device]')) {
    button.setAttribute('aria-pressed', button.dataset.device === settings.device);
  }
  $('sens').value = sensitivityToSlider(degPerCount);
  $('sens-value').textContent = `${degPerCount.toFixed(4)}° per count`;
  $('dpi-row').hidden = settings.device !== 'mouse';
  $('dpi').value = dpi ?? '';
  $('cm').value = dpi ? cm360(degPerCount, dpi).toFixed(1) : '';
  $('cm').disabled = !dpi;
  for (const button of document.querySelectorAll('[data-length]')) {
    button.setAttribute('aria-pressed', Number(button.dataset.length) === settings.length);
  }
  $('fov').value = settings.fov;
  $('fov-value').textContent = `${settings.fov}°`;
}

for (const button of document.querySelectorAll('[data-device]')) {
  button.onclick = () => {
    settings.device = button.dataset.device;
    save();
    renderHome();
  };
}
for (const key of ['roblox', 'percent']) {
  $(key).onchange = () => {
    const current = profile();
    const value = Number($(key).value);
    current[key] = value > 0 ? value : null;
    if (current.match && current.roblox && current.percent) {
      current.degPerCount = scaleFromMatch(current.match, current.roblox, current.percent);
    }
    notice('');
    save();
    renderHome();
  };
}
$('sens').oninput = () => {
  profile().degPerCount = clampSensitivity(sliderToSensitivity(Number($('sens').value)));
  save();
  renderHome();
};
$('dpi').onchange = () => {
  const dpi = Number($('dpi').value);
  profile().dpi = dpi > 0 ? dpi : null;
  save();
  renderHome();
};
$('cm').onchange = () => {
  const cm = Number($('cm').value);
  if (cm > 0) profile().degPerCount = clampSensitivity(degPerCountFromCm360(cm, profile().dpi));
  save();
  renderHome();
};
$('fov').min = CONFIG.fov.min;
$('fov').max = CONFIG.fov.max;
$('fov').oninput = () => {
  settings.fov = Number($('fov').value);
  room.setFov(settings.fov);
  save();
  renderHome();
};
for (const button of document.querySelectorAll('[data-length]')) {
  button.onclick = () => {
    settings.length = Number(button.dataset.length);
    save();
    renderHome();
  };
}
$('play').onclick = startFlick;
$('enter').onclick = enterRoom;
$('match').onclick = matchIntro;
$('resume').onclick = () => lock(() => {
  startClock();
  if (mode === 'free') hint('Esc to pause');
});
$('quit').onclick = goHome;
$('dialog-text').style.whiteSpace = 'pre-line';

// ---- Loop ----

window.addEventListener('resize', () => room.resize());
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => room.applyTheme());
room.applyTheme();
room.show('practice');
room.resize();
room.setFov(settings.fov);
renderHome();

function frame(now) {
  requestAnimationFrame(frame);
  const time = performance.now();
  tick(run, time);
  if (run.state === 'done') finishFlick();
  if (mode === 'flick' && (run.state === 'countdown' || run.state === 'running')) updateHud(time);
  if (run.state === 'countdown' || run.state === 'running') {
    const second = secondsLeft(run, time);
    if (second !== shownSecond) {
      shownSecond = second;
      $('countdown').textContent = second;
    }
    $('countdown').hidden = run.state !== 'countdown';
  }
  info.degPerCount = sensitivity();
  info.yaw = view.yaw;
  info.pitch = view.pitch;
  debug.frame(now, info);
  room.render(view);
}
requestAnimationFrame(frame);
