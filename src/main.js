import './style.css';
import { CONFIG } from './core/config.js';
import { applyMove, clampSensitivity, cm360, degPerCountFromCm360, evaluateCalibration, scaleFromMatch, sensitivityToSlider, sliderToSensitivity } from './core/aim.js';
import { loadSettings, saveSettings } from './core/settings.js';
import { MODES } from './core/modes.js';
import { moveCursor, pixelsPerUnit, unitsPerCount } from './core/flat.js';
import { begin, createRun, elapsed, pause, secondsLeft, startCountdown, stop, tick } from './core/run.js';
import { lockPointer } from './game/input.js';
import { createRoom } from './game/room.js';
import { createDebug } from './ui/debug.js';
import { drawChart } from './ui/chart.js';
import { drawCrosshair } from './ui/crosshair.js';
import { createSound } from './game/sound.js';
import { CROSSHAIR_RANGES, readLook } from './core/look.js';
import { compare, exportData, filterRuns, lengthsFor, makeRecord, movingAverage, parseImport } from './core/records.js';
import { isRankable, modeRank, overallRank, rankName, rankedLength } from './core/ranks.js';
import { streaks } from './core/streak.js';
import { addRun, loadRuns, replaceRuns } from './storage/runs.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const room = createRoom(canvas);
const sound = createSound();
const debug = createDebug($('debug'));
const settings = loadSettings(localStorage);
const profile = () => settings.profiles[settings.device];
const save = () => saveSettings(localStorage, settings);

// Holds both the 3D look angles and the 2D cursor; `flat` says which is in use.
const view = { flat: false, yaw: 0, pitch: 0, x: 0, y: 0 };
function resetView(flat = false) {
  view.flat = flat;
  view.yaw = view.pitch = 0;
  view.x = CONFIG.flat.centerX;
  view.y = CONFIG.flat.centerY;
}
let cursorStyle = '';
// The last 2D position drawn, so a still cursor builds no new strings each frame.
const drawn = { x: NaN, y: NaN };

/** The crosshair stays centered in 3D and follows the cursor in 2D. */
function drawCursor() {
  if (!view.flat && !cursorStyle) return;
  if (view.flat && view.x === drawn.x && view.y === drawn.y) return;
  drawn.x = view.x;
  drawn.y = view.y;
  let style = '';
  if (view.flat) {
    const unit = pixelsPerUnit(window.innerWidth, window.innerHeight);
    style = `translate(${(view.x - CONFIG.flat.centerX) * unit}px, ${(CONFIG.flat.centerY - view.y) * unit}px)`;
  }
  if (style !== cursorStyle) $('crosshair').style.transform = cursorStyle = style;
}
const run = createRun();
const info = { raw: null, totalX: 0, totalY: 0, degPerCount: 0, yaw: 0, pitch: 0 };
// 'free' (practice), 'run' (playing a mode), 'measure' (marking a 360) or 'check' (testing the result).
let mode = 'free';
let measure = null;
let trialSensitivity = 0;
let shownSecond = 0;
let game = null;
let runs = [];
// The mode being played. Kept apart from the home screen choice.
let playing = MODES.flick;
let runRaw = true;
const screenShape = () => ({ fov: settings.fov, aspect: window.innerWidth / window.innerHeight });
// What the HUD shows now, so the page is only touched when a number changes.
const hud = { time: -1, score: -1, combo: -1 };

const sensitivity = () => (mode === 'check' ? trialSensitivity : profile().degPerCount);

function show(screen) {
  for (const id of ['home', 'progress', 'options', 'paused', 'dialog']) $(id).hidden = id !== screen;
  $('crosshair').hidden = screen !== null;
  $('hud').hidden = screen !== null || mode !== 'run';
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
  sound.unlock();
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
  resetView();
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

// ---- Runs ----

function startRun() {
  lock(() => {
    playing = MODES[settings.mode];
    mode = 'run';
    resetView(settings.dimension === '2d');
    runRaw = info.raw;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    // Reaction has no aiming, so the 2D cursor starts on the middle of its target.
    if (view.flat && playing === MODES.reaction) view.y = CONFIG.reaction.position.y;
    game = playing.create(seed, view, screenShape(), settings.attempts);
    room.show('run');
    placeTargets();
    startClock(playing.byAttempts ? 0 : settings.length * 1000);
    $('hud-label').textContent = playing.byAttempts ? 'Attempt' : 'Time';
    hud.time = hud.score = hud.combo = -1;
    hint('');
    show(null);
    updateHud(performance.now());
  });
}

const placeTargets = () => room.placeTargets(game.targets, playing.radius, playing === MODES.reaction && !game.go, view.flat);

/** Brings moving targets and tracking time up to a moment, using the view as it was until then. */
function advanceTo(time) {
  tick(run, time);
  if (run.state === 'running' || run.state === 'done') playing.advance?.(game, elapsed(run, time), view);
}

function fire(time) {
  if (mode !== 'run' || !playing.shoot) return;
  // Event timestamps decide whether the shot was inside the run.
  tick(run, time);
  if (run.state !== 'running') return;
  const { hits, shots } = game;
  const attempts = game.results?.length;
  playing.shoot(game, view, screenShape(), elapsed(run, time));
  if (game.results) {
    if (game.results.length > attempts) feedback(game.results.at(-1) !== null);
  } else if (game.shots > shots) feedback(game.hits > hits);
  placeTargets();
}

function feedback(hit) {
  const { volume, muted } = settings.look;
  sound.play(hit ? 'hit' : 'miss', muted ? 0 : volume);
}

function updateHud(now) {
  const time = playing.byAttempts
    ? `${Math.min(game.results.length + 1, game.attempts)}/${game.attempts}`
    : Math.ceil((run.duration - elapsed(run, now)) / 1000);
  const points = playing.score(game);
  const combo = playing.combo(game);
  if (time !== hud.time) $('hud-time').textContent = hud.time = time;
  if (points !== hud.score) $('hud-score').textContent = hud.score = points;
  if (combo !== hud.combo) $('hud-combo').textContent = hud.combo = combo;
}

/** One step of a run, once per frame. */
function stepRun(time) {
  if (run.state === 'running') {
    playing.advance?.(game, elapsed(run, time), view);
    playing.advanceOnFrame?.(game, elapsed(run, time));
  }
  if (run.state === 'done') playing.advance?.(game, run.duration, view);
  if (run.state === 'done' || playing.done?.(game)) return finishRun();
  if (run.state === 'idle') return;
  placeTargets();
  updateHud(time);
}

function finishRun() {
  const length = playing.byAttempts ? game.attempts : run.duration / 1000;
  const dimension = view.flat ? '2d' : '3d';
  const result = {
    dimension,
    ...playing.summarize(game, run.duration / 1000),
    mode: settings.mode,
    device: settings.device,
    length,
    rawInput: runRaw,
    sensitivity: profile().degPerCount,
    fov: settings.fov,
    configVersion: CONFIG.version,
  };
  stop(run);
  document.exitPointerLock();
  notice('');
  const record = makeRecord(result, crypto.randomUUID(), new Date().toISOString());
  const change = compare(runs, record);
  runs.push(record);
  addRun(record).catch(() => notice('This run could not be saved on this device.'));
  const standing = modeRank(runs, record, Date.now());
  const rankLines = isRankable(record)
    ? [rankText(standing)]
    : [record.length === rankedLength(record.mode) ? 'Not counted for rank: raw input was off.' : 'Not counted for rank at this length.'];
  const signed = (value) => `${value > 0 ? '+' : ''}${value.toLocaleString()}`;
  dialog(
    `Score ${result.score.toLocaleString()}`,
    [
      `${playing.name} ${dimension.toUpperCase()}, ${length} ${playing.byAttempts ? 'attempts' : 's'}, ${result.device}`,
      ...(change
        ? [`${signed(change.best)} against your best, ${signed(change.recent)} against ${change.count === 1 ? 'your last run' : `your last ${change.count} average`}`]
        : ['First saved run with these settings.']),
      ...rankLines,
      ...playing.lines(result),
      ...(result.rawInput ? [] : ['Raw input was off for this run.']),
      '',
      result.observation,
    ].join('\n'),
    [['Again (R)', startRun], ['Home', goHome]],
  );
}

function goHome() {
  stop(run);
  mode = 'free';
  room.show('practice');
  resetView();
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
  resetView();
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
  resetView();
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
  if (mode === 'run') {
    // Reaction is not about aim, so the view stays still.
    if (playing === MODES.reaction) return;
    advanceTo(event.timeStamp);
  }
  if (view.flat) {
    moveCursor(view, dx, dy, unitsPerCount(sensitivity(), settings.fov, window.innerWidth, window.innerHeight));
  } else applyMove(view, dx, dy, sensitivity());
});

document.addEventListener('mousedown', (event) => {
  if (event.button === 0 && document.pointerLockElement === canvas) fire(event.timeStamp);
});

document.addEventListener('keydown', (event) => {
  if (event.code === 'Backquote') return debug.toggle();
  if (event.code === 'KeyR' && mode === 'run' && !event.repeat && !event.metaKey && !event.ctrlKey) return startRun();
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
    const wasPlaying = run.state === 'running';
    pause(run, performance.now());
    if (mode === 'run' && wasPlaying) {
      playing.advance?.(game, run.banked, view);
      playing.interrupt?.(game, run.banked);
    }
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
  for (const button of document.querySelectorAll('[data-attempts]')) {
    button.setAttribute('aria-pressed', Number(button.dataset.attempts) === settings.attempts);
  }
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.setAttribute('aria-pressed', button.dataset.mode === settings.mode);
  }
  for (const button of document.querySelectorAll('[data-dimension]')) {
    button.setAttribute('aria-pressed', button.dataset.dimension === settings.dimension);
  }
  const chosen = MODES[settings.mode];
  $('lengths').hidden = Boolean(chosen.byAttempts);
  $('attempts').hidden = !chosen.byAttempts;
  renderStanding();
  $('mode-help').textContent = `${chosen.help} R restarts, Esc pauses.`;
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
for (const [id, { name }] of Object.entries(MODES)) {
  const button = document.createElement('button');
  button.dataset.mode = id;
  button.textContent = name;
  button.onclick = () => {
    settings.mode = id;
    save();
    renderHome();
  };
  $('modes').append(button);
}
for (const button of document.querySelectorAll('[data-attempts]')) {
  button.onclick = () => {
    settings.attempts = Number(button.dataset.attempts);
    save();
    renderHome();
  };
}
for (const button of document.querySelectorAll('[data-dimension]')) {
  button.onclick = () => {
    settings.dimension = button.dataset.dimension;
    save();
    renderHome();
  };
}
$('play').onclick = startRun;
$('enter').onclick = enterRoom;
$('match').onclick = matchIntro;
$('resume').onclick = () => lock(() => {
  startClock();
  if (mode === 'free') hint('Esc to pause');
});
$('quit').onclick = goHome;
$('dialog-text').style.whiteSpace = 'pre-line';

// ---- Ranks and streak ----

const rankText = ({ place, needed }) =>
  place === null ? `Unranked: ${needed} more ${needed === 1 ? 'run' : 'runs'} to rank` : `Rank (beta): ${rankName(place)}`;

const overallText = ({ place, ranked, total }) =>
  place === null ? `Overall: ${ranked} of ${total} modes ranked` : `Overall (beta): ${rankName(place)}`;

function renderStanding() {
  const chosen = { device: settings.device, dimension: settings.dimension, mode: settings.mode };
  const now = Date.now();
  const { current, best } = streaks(runs, new Date(now));
  $('rank-note').textContent = MODES[settings.mode].byAttempts
    ? `Only ${CONFIG.ranks.attempts}-try runs count for ranks.`
    : `Only ${CONFIG.ranks.length} s runs count for ranks.`;
  $('standing').textContent = [
    rankText(modeRank(runs, chosen, now)),
    overallText(overallRank(runs, chosen, now)),
    `Daily streak: ${current} ${current === 1 ? 'day' : 'days'} (best ${best})`,
  ].join('\n');
}

// ---- Progress and data ----

loadRuns().then(
  (saved) => {
    // A run finished while loading is already in the list.
    const known = new Set(runs.map((r) => r.id));
    runs = [...saved.filter((r) => !known.has(r.id)), ...runs];
    renderStanding();
  },
  () => notice('Saved runs could not be read on this device.'),
);

function renderProgress() {
  const mode = $('p-mode').value;
  const shown = { device: $('p-device').value, dimension: $('p-dimension').value };
  $('p-ranks').textContent = [
    ...Object.entries(MODES).map(([id, { name }]) => {
      const { place, needed } = modeRank(runs, { ...shown, mode: id }, Date.now());
      return `${name}: ${place === null ? `unranked (${needed} to go)` : rankName(place)}`;
    }),
    overallText(overallRank(runs, shown, Date.now())),
  ].join('\n');
  const lengths = lengthsFor(mode);
  const previous = Number($('p-length').value);
  const length = lengths.includes(previous) ? previous : lengths[1];
  const unit = MODES[mode].byAttempts ? 'tries' : 's';
  $('p-length').replaceChildren(...lengths.map((value) => new Option(`${value} ${unit}`, value, false, value === length)));
  const chosen = filterRuns(runs, { device: $('p-device').value, dimension: $('p-dimension').value, mode, length });
  $('chart').style.display = $('p-legend').style.display = chosen.length ? '' : 'none';
  if (!chosen.length) return void ($('p-summary').textContent = 'No saved runs for this combination yet.');
  const scores = chosen.map((r) => r.score);
  const averages = movingAverage(scores);
  $('p-summary').textContent = `${chosen.length} ${chosen.length === 1 ? 'run' : 'runs'}. Best ${Math.max(...scores).toLocaleString()}, latest average ${Math.round(averages.at(-1)).toLocaleString()}.`;
  drawChart($('chart'), chosen, averages);
}

function openProgress() {
  notice('');
  $('p-device').value = settings.device;
  $('p-dimension').value = settings.dimension;
  $('p-mode').value = settings.mode;
  $('p-length').replaceChildren(new Option('', MODES[settings.mode].byAttempts ? settings.attempts : settings.length));
  renderProgress();
  show('progress');
}

$('p-mode').replaceChildren(...Object.entries(MODES).map(([id, { name }]) => new Option(name, id)));
for (const id of ['p-device', 'p-dimension', 'p-mode', 'p-length']) $(id).onchange = renderProgress;
$('open-progress').onclick = openProgress;
$('back').onclick = goHome;

$('export').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([exportData(runs, settings)], { type: 'application/json' }));
  link.download = `locked-in-${new Date().toLocaleDateString('en-CA')}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
$('import').onclick = () => $('import-file').click();
$('import-file').onchange = async () => {
  const file = $('import-file').files[0];
  $('import-file').value = '';
  if (!file) return;
  let data;
  try {
    data = parseImport(await file.text());
  } catch (error) {
    return notice(error.message);
  }
  notice('');
  dialog(
    'Replace your data?',
    `This removes the ${runs.length} runs and the settings on this device and puts in the ${data.runs.length} runs and settings from the file.`,
    [
      ['Cancel', openProgress],
      ['Replace', () => importData(data)],
    ],
  );
};

async function importData(data) {
  try {
    await replaceRuns(data.runs);
  } catch {
    openProgress();
    return notice('The import failed. Your data is unchanged.');
  }
  runs = data.runs;
  Object.assign(settings, data.settings);
  save();
  room.setFov(settings.fov);
  applyLook();
  renderHome();
  openProgress();
}

// ---- Settings ----

/** Puts the look settings into effect everywhere. */
function applyLook() {
  const { look } = settings;
  const root = document.documentElement;
  if (look.theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = look.theme;
  if (look.accent) root.style.setProperty('--accent', look.accent);
  else root.style.removeProperty('--accent');
  room.applyTheme(look);
  drawCrosshair($('crosshair'), look.crosshair);
  drawCrosshair($('preview-crosshair'), look.crosshair);
  $('preview-target').style.background = look.targetColor ?? 'var(--accent)';
  $('preview-target').classList.toggle('block', look.shape === 'block');
}

function renderOptions() {
  const { look } = settings;
  const css = getComputedStyle(document.documentElement);
  const themed = (name) => css.getPropertyValue(name).trim();
  for (const key of Object.keys(CROSSHAIR_RANGES)) {
    const value = look.crosshair[key];
    $(`c-${key}`).value = value;
    $(`c-${key}-value`).textContent = key === 'opacity' ? `${Math.round(value * 100)}%` : value;
  }
  // Only the controls that change the chosen style are usable.
  const { style } = look.crosshair;
  $('c-thickness').disabled = $('c-gap').disabled = style === 'dot';
  $('c-style').value = style;
  $('c-color').value = look.crosshair.color ?? themed('--text');
  $('o-shape').value = look.shape;
  $('o-accent').value = look.accent ?? themed('--accent');
  $('o-targetColor').value = look.targetColor ?? themed('--accent');
  $('o-theme').value = look.theme;
  $('o-volume').value = look.volume;
  $('o-volume-value').textContent = `${Math.round(look.volume * 100)}%`;
  $('o-muted').checked = look.muted;
}

/** Applies one change, checked the same way as loaded data. */
function changeLook(change) {
  change(settings.look);
  settings.look = readLook(settings.look);
  save();
  applyLook();
  renderOptions();
}

for (const [key, { min, max }] of Object.entries(CROSSHAIR_RANGES)) {
  Object.assign($(`c-${key}`), { min, max, step: key === 'opacity' ? 0.05 : 1 });
  $(`c-${key}`).oninput = () => changeLook((look) => (look.crosshair[key] = Number($(`c-${key}`).value)));
}
$('c-style').onchange = () => changeLook((look) => (look.crosshair.style = $('c-style').value));
$('c-color').oninput = () => changeLook((look) => (look.crosshair.color = $('c-color').value));
for (const key of ['shape', 'theme']) $(`o-${key}`).onchange = () => changeLook((look) => (look[key] = $(`o-${key}`).value));
for (const key of ['accent', 'targetColor']) $(`o-${key}`).oninput = () => changeLook((look) => (look[key] = $(`o-${key}`).value));
$('o-volume').oninput = () => changeLook((look) => (look.volume = Number($('o-volume').value)));
// Lets the chosen volume be heard once the slider is released.
$('o-volume').onchange = () => {
  sound.unlock();
  feedback(true);
};
$('o-muted').onchange = () => changeLook((look) => (look.muted = $('o-muted').checked));
$('reset-colors').onclick = () => changeLook((look) => (look.accent = look.targetColor = look.crosshair.color = null));
$('open-options').onclick = () => {
  notice('');
  renderOptions();
  show('options');
};
$('options-back').onclick = goHome;

// ---- Loop ----

window.addEventListener('resize', () => {
  drawn.x = NaN;
  room.resize();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyLook);
applyLook();
room.show('practice');
room.resize();
room.setFov(settings.fov);
renderHome();

function frame(now) {
  requestAnimationFrame(frame);
  const time = performance.now();
  tick(run, time);
  if (mode === 'run') stepRun(time);
  if (run.state === 'countdown' || run.state === 'running') {
    const second = secondsLeft(run, time);
    if (second !== shownSecond) {
      shownSecond = second;
      $('countdown').textContent = second;
    }
    $('countdown').hidden = run.state !== 'countdown';
  }
  info.degPerCount = sensitivity();
  info.yaw = view.flat ? view.x : view.yaw;
  info.pitch = view.flat ? view.y : view.pitch;
  debug.frame(now, info);
  drawCursor();
  room.render(view);
}
requestAnimationFrame(frame);
