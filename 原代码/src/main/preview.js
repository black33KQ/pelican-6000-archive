// F4 real-time browser preview.
//
// Reuses the production modules directly - no build step, no copy:
//   src/beat/timeline.js     beat / section / crossing state
//   src/world/*              long-scroll stage (per-plate clip, camera, gutters)
//   src/rig/*                solvePose -> PelicanPose v2
//   src/scenes/*             the 22 placeholder sections + registry + film entry
//
// The clock only CHOOSES t. Every pixel is still renderFilmFrame(ctx, t), i.e. the
// same pure function the Remotion renderer and the tools use.
//
// Debug API for automated checks (scripts/check-preview.mjs):
//   window.__F4_PREVIEW__ = {ready, setT, play, pause, toggle, setProfile, state}
import {
  FILM,
  FILM_FPS,
  FILM_FRAME_COUNT,
  computeFilmFrame,
  renderFilmFrame,
} from '../scenes/film.js';
import {SCENE_TABLE} from '../scenes/registry.js';
import {getTimelineState, tCross, TOTAL_DURATION} from '../beat/timeline.js';
import {GROUND_Y, VIEW_HEIGHT, VIEW_WIDTH, seamX} from '../kit/constants.js';
import {createAudioController} from '../audio/player.js';

const GOLD = '#C9A227';
const BRIGHT = '#FFD166';

// ---------------------------------------------------------------- error capture
const errors = [];
window.__F4_ERRORS__ = errors;
const recordError = (kind, message) => {
  const item = {kind, message: String(message), at: Date.now()};
  errors.push(item);
  const node = document.getElementById('rState');
  if (node) node.textContent = 'ERROR: ' + item.message.slice(0, 80);
};
window.addEventListener('error', (event) => recordError('error', event.message || event.error));
window.addEventListener('unhandledrejection', (event) => recordError('rejection', event.reason));
const originalConsoleError = console.error.bind(console);
console.error = (...args) => {
  recordError('console', args.join(' '));
  originalConsoleError(...args);
};

// ---------------------------------------------------------------- state
const clampT = (t) => Math.max(0, Math.min(TOTAL_DURATION, Number.isFinite(t) ? t : 0));
const state = {
  t: 0,
  playing: false,
  rate: 1,
  hud: true,
  seam: true,
  beat: false,
  probe: false,
  loop: true,
  audio: true,
  volume: 0.85,
};

const canvas = document.getElementById('screen');
const ctx = canvas.getContext('2d', {alpha: false});
const el = (id) => document.getElementById(id);

const ui = {
  play: el('play'),
  scrub: el('scrub'),
  tNow: el('tNow'),
  rate: el('rate'),
  prevCross: el('prevCross'),
  nextCross: el('nextCross'),
  crossings: el('crossings'),
  sections: el('sections'),
  visibleBody: el('visibleBody'),
  stSection: el('stSection'),
  stT: el('stT'),
  stBar: el('stBar'),
  rT: el('rT'),
  rBar: el('rBar'),
  rSection: el('rSection'),
  rLocalT: el('rLocalT'),
  rLocalBar: el('rLocalBar'),
  rCross: el('rCross'),
  rNext: el('rNext'),
  rWorldX: el('rWorldX'),
  rSpeed: el('rSpeed'),
  rCam: el('rCam'),
  rScene: el('rScene'),
  rState: el('rState'),
  tgAudio: el('tgAudio'),
  vol: el('vol'),
  audioBadge: el('audioBadge'),
};

// ---------------------------------------------------------------- live Web Audio
let audioCtrl = null;
let audioInitPromise = null;
let audioOpSeq = 0;

function setAudioBadge(msg) {
  if (ui.audioBadge) ui.audioBadge.textContent = msg;
}

async function ensureAudioController() {
  if (audioCtrl) return audioCtrl;
  if (!audioInitPromise) {
    setAudioBadge('引擎初始化中...');
    audioInitPromise = createAudioController({
      position: state.t,
      rate: state.rate,
      volume: state.volume,
      muted: !state.audio,
    })
      .then((ctrl) => {
        audioCtrl = ctrl;
        ctrl.subscribe((s) => {
          setAudioBadge(
            !state.audio
              ? '静音'
              : s.playing
                ? '同步播放中 · ' + s.sampleRate + ' Hz'
                : '就绪 (' + s.contextState + ')',
          );
        });
        setAudioBadge('就绪 (' + ctrl.context.sampleRate + ' Hz)');
        return ctrl;
      })
      .catch((err) => {
        audioInitPromise = null;
        setAudioBadge('未激活: ' + String(err?.message || err).slice(0, 32));
        return null;
      });
  }
  return audioInitPromise;
}

function syncAudioPlay(playing) {
  const seq = ++audioOpSeq;
  if (!playing) {
    if (audioCtrl) audioCtrl.pause();
    return;
  }
  ensureAudioController().then(async (ctrl) => {
    if (!ctrl || seq !== audioOpSeq || !state.playing) return;
    ctrl.setRate(state.rate);
    ctrl.setVolume(state.volume);
    ctrl.setMuted(!state.audio);
    try {
      await ctrl.start(state.t);
      if (seq === audioOpSeq && state.playing && Math.abs(ctrl.getPosition() - state.t) > 0.04) {
        await ctrl.seek(state.t);
      }
    } catch {
      setAudioBadge('等待点击触发音轨');
    }
  });
}

function syncAudioSeek(t) {
  if (!audioCtrl) return;
  audioCtrl.seek(t).catch(() => {});
}

// ---------------------------------------------------------------- overlays
function drawSeamGuides(frame) {
  const scale = frame.camera.scale;
  ctx.save();
  ctx.font = '600 13px Consolas, monospace';
  ctx.textBaseline = 'alphabetic';
  for (let k = 1; k <= 21; k++) {
    const x = VIEW_WIDTH / 2 + (seamX(k) - frame.camera.cameraX) * scale;
    if (x < -40 || x > VIEW_WIDTH + 40) continue;
    const near = Math.abs(x - VIEW_WIDTH / 2) < 60;
    ctx.strokeStyle = near ? BRIGHT : GOLD;
    ctx.globalAlpha = near ? 0.95 : 0.5;
    ctx.lineWidth = near ? 2.4 : 1.4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, VIEW_HEIGHT - 52);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = near ? BRIGHT : GOLD;
    ctx.fillText('SEAM ' + String(k).padStart(2, '0'), x + 4, 66);
  }
  ctx.restore();
}

function drawBeatFlash(frame) {
  const pulse = frame.timeline.downbeatPulse;
  if (!(pulse > 0.01)) return;
  ctx.save();
  ctx.globalAlpha = 0.55 * pulse;
  ctx.strokeStyle = BRIGHT;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, VIEW_WIDTH - 10, VIEW_HEIGHT - 10);
  ctx.globalAlpha = 0.9 * pulse;
  ctx.font = '700 20px Consolas, monospace';
  ctx.fillStyle = BRIGHT;
  ctx.fillText('★ DOWNBEAT · bar ' + frame.timeline.bar + ' · beat ' + Math.floor(frame.timeline.beatInBar), 26, VIEW_HEIGHT - 70);
  ctx.restore();
}

// ---------------------------------------------------------------- render
let lastFrame = null;
function draw() {
  const profile = state.probe ? 'probe' : 'standard';
  const frame = renderFilmFrame(ctx, state.t, {
    showHud: state.hud,
    fps: FILM_FPS,
    frame: Math.round(state.t * FILM_FPS),
    totalFrames: FILM_FRAME_COUNT,
    profile,
  });
  if (state.seam) drawSeamGuides(frame);
  if (state.beat) drawBeatFlash(frame);
  lastFrame = frame;
  return frame;
}

function fmt(n, d) {
  return Number.isFinite(n) ? n.toFixed(d) : '—';
}

function updateReadouts(frame) {
  const t = frame.timeline;
  const hud = frame.hud;
  const barText = t.bar === 0 ? '弱起 bar 0 · beat ' + t.beatInBar.toFixed(1) : 'bar ' + t.bar + ' · beat ' + t.beatInBar.toFixed(2) + (t.isDownbeat ? ' ★' : '');
  ui.stSection.textContent = t.activeSection;
  ui.stT.textContent = fmt(t.t, 3);
  ui.stBar.textContent = barText;
  ui.rT.textContent = fmt(t.t, 3) + ' s · f' + Math.round(t.t * FILM_FPS) + ' / ' + FILM_FRAME_COUNT;
  ui.rBar.textContent = barText;
  ui.rSection.textContent = t.activeSection + ' · ' + hud.sceneTitle;
  ui.rLocalT.textContent = fmt(t.localT, 3) + ' s';
  ui.rLocalBar.textContent = String(t.localBar);
  ui.rCross.textContent = t.crossingIndex + ' / 21';
  ui.rNext.textContent = t.nextCrossing ? '→ ' + fmt(t.nextCrossing.t, 3) + ' s (seam ' + String(t.nextCrossing.index).padStart(2, '0') + ')' : '— (outro)';
  ui.rWorldX.textContent = fmt(hud.worldX, 1);
  ui.rSpeed.textContent = fmt(hud.speedRatio, 3) + '× · pedal ' + fmt(hud.pedalPhase, 3);
  ui.rCam.textContent = 'camX ' + fmt(hud.cameraX, 1) + ' · zoom ' + fmt(hud.zoom, 3);
  const scene = SCENE_TABLE[hud.slot];
  ui.rScene.textContent = scene ? scene.id + ' ' + scene.titleZh + ' / ' + scene.titleEn : '—';
  ui.rState.textContent = (state.playing ? 'playing' : 'paused') + (state.probe ? ' · probe overrides' : '');
  ui.tNow.textContent = fmt(t.t, 3);
  ui.scrub.value = String(t.t);
  ui.play.textContent = state.playing ? '❚❚ 暂停' : '▶ 播放';
  ui.play.setAttribute('aria-pressed', String(state.playing));

  // Crossing buttons: highlight the last crossed seam.
  const buttons = ui.crossings.children;
  for (let i = 0; i < buttons.length; i++) {
    buttons[i].classList.toggle('active', i + 1 === t.crossingIndex);
  }
  // Section list: highlight the active slot.
  const items = ui.sections.children;
  for (let i = 0; i < items.length; i++) {
    items[i].classList.toggle('active', i === hud.slot);
  }
  // Visible plates: live override values (proves groundYAt / quantizeFps / camera weights).
  const rows = [];
  frame.visiblePanels.forEach((panel, index) => {
    const c = panel.ctx;
    rows.push(
      '<tr' + (index % 2 ? ' class="odd"' : '') + '>' +
        '<td>' + String(panel.index).padStart(2, '0') + '</td>' +
        '<td>' + panel.scene.id + '</td>' +
        '<td>' + fmt(c.localX, 1) + '</td>' +
        '<td>' + fmt(c.groundY, 1) + '</td>' +
        '<td>' + (Math.abs(c.slopeAngle) < 1e-9 ? '0' : c.slopeAngle.toFixed(4)) + '</td>' +
        '<td>' + (c.quantizedLocalT === null ? '—' : (typeof c.quantizedLocalT === 'number' ? fmt(c.quantizedLocalT, 3) : '—')) + '</td>' +
        '<td>' + fmt(frame.camera.overrideWeight ?? 0, 2) + '</td>' +
        '</tr>',
    );
  });
  ui.visibleBody.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="7">无可见画幅</td></tr>';
}

// ---------------------------------------------------------------- controls
function setT(t, redraw = true) {
  state.t = clampT(t);
  syncAudioSeek(state.t);
  if (redraw) updateReadouts(draw());
}

function setPlaying(playing) {
  state.playing = Boolean(playing);
  syncAudioPlay(state.playing);
  updateReadouts(lastFrame ?? draw());
}

function seekCrossing(delta) {
  const t = state.t;
  if (delta > 0) {
    for (let k = 1; k <= 21; k++) {
      if (tCross(k) > t + 1e-4) return setT(tCross(k));
    }
    return setT(TOTAL_DURATION);
  }
  for (let k = 21; k >= 1; k--) {
    if (tCross(k) < t - 1e-4) return setT(tCross(k));
  }
  return setT(0);
}

function stepFrames(n) {
  setPlaying(false);
  setT(Math.round((state.t + n / FILM_FPS) * FILM_FPS) / FILM_FPS);
}

function syncToggle(id, key) {
  const input = el(id);
  input.addEventListener('change', () => {
    state[key] = input.checked;
    updateReadouts(draw());
  });
}

// ---------------------------------------------------------------- build UI
function buildCrossingButtons() {
  for (let k = 1; k <= 21; k++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(k).padStart(2, '0');
    button.title = '缝 ' + k + ' · t ' + tCross(k).toFixed(3) + ' s · ' + SCENE_TABLE[k - 1].id + ' → ' + SCENE_TABLE[k].id;
    button.addEventListener('click', () => {
      setPlaying(false);
      setT(tCross(k));
    });
    ui.crossings.appendChild(button);
  }
}

function buildSectionList() {
  SCENE_TABLE.forEach((scene, slot) => {
    const li = document.createElement('li');
    li.title = scene.id + ' · ' + scene.titleZh + ' · ' + scene.eraText;
    const start = slot === 0 ? 0 : tCross(slot);
    li.innerHTML =
      '<span>' + String(slot).padStart(2, '0') + '</span>' +
      '<span class="zh">' + scene.id + ' ' + scene.titleZh + '</span>' +
      '<span>' + start.toFixed(1) + 's</span>';
    li.addEventListener('click', () => {
      setPlaying(false);
      setT(start);
    });
    ui.sections.appendChild(li);
  });
}

// ---------------------------------------------------------------- events
ui.play.addEventListener('click', () => setPlaying(!state.playing));
ui.scrub.addEventListener('input', () => {
  setPlaying(false);
  setT(Number(ui.scrub.value));
});
ui.prevCross.addEventListener('click', () => {
  setPlaying(false);
  seekCrossing(-1);
});
ui.nextCross.addEventListener('click', () => {
  setPlaying(false);
  seekCrossing(1);
});
ui.rate.addEventListener('change', () => {
  state.rate = Number(ui.rate.value) || 1;
  if (audioCtrl) audioCtrl.setRate(state.rate);
});
if (ui.tgAudio) {
  ui.tgAudio.addEventListener('change', () => {
    state.audio = ui.tgAudio.checked;
    if (audioCtrl) {
      audioCtrl.setMuted(!state.audio);
      setAudioBadge(state.audio ? (state.playing ? '同步播放中' : '就绪') : '静音');
    }
  });
}
if (ui.vol) {
  ui.vol.addEventListener('input', () => {
    state.volume = Number(ui.vol.value) || 0;
    if (audioCtrl) audioCtrl.setVolume(state.volume);
  });
}
syncToggle('tgHud', 'hud');
syncToggle('tgSeam', 'seam');
syncToggle('tgBeat', 'beat');
syncToggle('tgLoop', 'loop');
el('tgProbe').addEventListener('change', (event) => {
  state.probe = event.target.checked;
  updateReadouts(draw());
});

window.addEventListener('keydown', (event) => {
  const tag = (event.target && event.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (event.code === 'Space') {
    event.preventDefault();
    setPlaying(!state.playing);
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    stepFrames(event.shiftKey ? 60 : 1);
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    stepFrames(event.shiftKey ? -60 : -1);
  } else if (event.key === '[') {
    setPlaying(false);
    seekCrossing(-1);
  } else if (event.key === ']') {
    setPlaying(false);
    seekCrossing(1);
  } else if (event.key === 'Home') {
    setPlaying(false);
    setT(0);
  } else if (event.key === 'End') {
    setPlaying(false);
    setT(TOTAL_DURATION);
  }
});

// ---------------------------------------------------------------- clock
let lastTick = performance.now();
function tick(now) {
  const dt = Math.min(0.25, Math.max(0, (now - lastTick) / 1000));
  lastTick = now;
  if (state.playing) {
    let next = state.t + dt * state.rate;
    let wrapped = false;
    if (next >= TOTAL_DURATION) {
      if (state.loop) {
        next = next % TOTAL_DURATION;
        wrapped = true;
      } else {
        next = TOTAL_DURATION;
        setPlaying(false);
      }
    }
    state.t = next;
    if (wrapped) syncAudioSeek(next);
    updateReadouts(draw());
  }
  requestAnimationFrame(tick);
}

// ---------------------------------------------------------------- boot
buildCrossingButtons();
buildSectionList();

const params = new URLSearchParams(location.search);
if (params.has('t')) state.t = clampT(Number(params.get('t')));
if (params.get('hud') === '0') {
  state.hud = false;
  el('tgHud').checked = false;
}
if (params.get('seam') === '0') {
  state.seam = false;
  el('tgSeam').checked = false;
}
if (params.get('beat') === '1') {
  state.beat = true;
  el('tgBeat').checked = true;
}
if (params.get('probe') === '1') {
  state.probe = true;
  el('tgProbe').checked = true;
}
if (params.get('play') === '1') state.playing = true;

updateReadouts(draw());
requestAnimationFrame(tick);

window.__F4_PREVIEW__ = {
  version: 'f4-preview-v1',
  ready: true,
  film: FILM,
  fps: FILM_FPS,
  frames: FILM_FRAME_COUNT,
  setT: (t) => {
    setPlaying(false);
    setT(Number(t));
    return state.t;
  },
  play: () => setPlaying(true),
  pause: () => setPlaying(false),
  toggle: (name, value) => {
    if (!(name in state)) return null;
    state[name] = value === undefined ? !state[name] : Boolean(value);
    const map = {hud: 'tgHud', seam: 'tgSeam', beat: 'tgBeat', probe: 'tgProbe', loop: 'tgLoop'};
    if (map[name]) el(map[name]).checked = state[name];
    updateReadouts(draw());
    return state[name];
  },
  setProfile: (profile) => {
    state.probe = profile === 'probe';
    el('tgProbe').checked = state.probe;
    updateReadouts(draw());
    return profile;
  },
  seekCrossing: (k) => {
    setPlaying(false);
    setT(tCross(Math.max(1, Math.min(21, Number(k)))));
    return state.t;
  },
  stepFrames,
  state: () => ({...state, frame: Math.round(state.t * FILM_FPS)}),
  readout: () => {
    const frame = computeFilmFrame(state.t, {profile: state.probe ? 'probe' : 'standard'});
    return {
      t: frame.t,
      section: frame.timeline.activeSection,
      localT: frame.timeline.localT,
      localBar: frame.timeline.localBar,
      bar: frame.timeline.bar,
      beatInBar: frame.timeline.beatInBar,
      slot: frame.hud.slot,
      sceneId: frame.hud.sceneId,
      worldX: frame.hud.worldX,
      zoom: frame.hud.zoom,
      panels: frame.visiblePanels.length,
    };
  },
  errors,
};
