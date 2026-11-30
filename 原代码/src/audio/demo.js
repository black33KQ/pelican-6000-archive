// Live player page for the 177 s soundtrack. Same engine, same score, same
// scheduling function as the offline master. Debug surface for check-audio.mjs:
//   window.__AUDIO_CTRL__  controller
//   window.__AUDIO_READY__ true when the controller exists
//   window.__AUDIO_ERRORS__ console errors / exceptions
import {createAudioController} from './player.js';

const errors = [];
window.__AUDIO_ERRORS__ = errors;
window.addEventListener('error', (e) => errors.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
const originalError = console.error.bind(console);
console.error = (...args) => {
  errors.push(args.map(String).join(' '));
  originalError(...args);
};

const $ = (id) => document.getElementById(id);
const pad = (n, w = 2) => String(n).padStart(w, '0');
const fmt = (t) => {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + pad(Math.floor(s)) + '.' + pad(Math.round((s % 1) * 1000), 3);
};

const TITLES = {
  intro: '序章 · 同一辆自行车', S01: '撒哈拉岩画', S02: '埃及壁画', S03: '汉画像石拓片',
  S04: '唐代白描', S05: '宋代山水', S06: '清明上河图', S07: '玛雅抄本', S08: '莫卧儿细密画',
  S09: '八大山人写意', S10: '爪哇皮影戏', S11: '浮世绘', S12: '星月夜', S13: '呐喊',
  S14: '诺斯费拉图', S15: '示波器矢量图', S16: '8-bit像素游戏', S17: '早期聊天窗口',
  S18: '蒸汽波', S19: '竖屏短视频', S20: '代码美学', outro: '尾声 · 二十份答卷',
};

const ctrl = await createAudioController({position: 0, volume: 0.85});
window.__AUDIO_CTRL__ = ctrl;
window.__AUDIO_READY__ = true;
const score = ctrl.score;

$('scount').textContent = score.sections.length;
$('sevents').textContent = score.meta.events;
$('srate').textContent = ctrl.context.sampleRate + ' Hz';

// Section ticks on the strip.
const ticks = $('ticks');
for (const section of score.sections) {
  const tick = document.createElement('div');
  tick.className = 'tick' + (section.slot % 5 === 0 ? ' era' : '');
  tick.style.left = (section.start / score.duration * 100) + '%';
  tick.title = section.id + ' ' + TITLES[section.id];
  ticks.appendChild(tick);
}

// Analyser for the live waveform.
const analyser = ctrl.context.createAnalyser();
analyser.fftSize = 2048;
analyser.smoothingTimeConstant = 0.75;
let wiredEngine = null;
const canvas = $('wave');
const g = canvas.getContext('2d');
let phase = 0;

function draw() {
  // dispose() closes the AudioContext; stop the paint loop instead of touching
  // a dead analyser and raising InvalidStateError on every frame.
  if (ctrl.context.state === 'closed') return;
  const engine = ctrl.debug.engine;
  if (engine && engine !== wiredEngine) {
    try {
      engine.masterOut.connect(analyser);
      wiredEngine = engine;
    } catch {
      /* disconnected */
    }
  }
  const data = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(data);
  const w = canvas.width;
  const h = canvas.height;
  g.clearRect(0, 0, w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(201,162,39,.20)');
  grad.addColorStop(1, 'rgba(201,162,39,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(232,225,210,.82)';
  g.lineWidth = 1.4;
  g.beginPath();
  for (let i = 0; i < w; i++) {
    const sample = data[Math.floor((i / w) * data.length)];
    const y = h / 2 + sample * h * 2.4;
    if (i === 0) g.moveTo(i, y);
    else g.lineTo(i, y);
  }
  g.stroke();
  g.strokeStyle = 'rgba(201,162,39,.18)';
  g.beginPath();
  g.moveTo(0, h / 2);
  g.lineTo(w, h / 2);
  g.stroke();

  const state = ctrl.getState();
  const pct = state.position / score.duration * 100;
  $('cursor').style.left = 'calc(' + pct + '% - 1px)';
  $('pos').textContent = fmt(state.position);
  // Outro runs 165–177 s; the old formula produced index 22 after 173 s and
  // threw on score.sections[22]. Clamp to the real outro index.
  const idx = state.position < 5 ? 0 : state.position >= 165 ? 21 : Math.floor((state.position - 5) / 8) + 1;
  const section = score.sections[idx];
  $('era').textContent = TITLES[section.id];
  const bar = state.position < 1 ? 0 : Math.min(88, Math.floor((state.position - 1) / 2) + 1);
  const beat = state.position < 1 ? 3 + state.position / 0.5 : 1 + ((state.position - (1 + (bar - 1) * 2)) / 0.5);
  $('sub').textContent = 'bar ' + bar + ' · beat ' + beat.toFixed(2) + ' · localT ' + (state.position - section.start).toFixed(2) + ' s';
  $('sstate').textContent = state.contextState + (state.playing ? ' ▶' : ' ❚❚');
  $('slead').textContent = (state.scheduledUntil - state.position).toFixed(2) + ' s';
  $('play').textContent = state.playing ? '❚❚ PAUSE' : '▶ PLAY';
  $('play').classList.toggle('on', state.playing);
  $('serr').textContent = (window.__AUDIO_ERRORS__.length ? 'errors: ' + window.__AUDIO_ERRORS__.slice(-1)[0] : '');
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

$('play').onclick = async () => {
  if (ctrl.getState().playing) ctrl.pause();
  else await ctrl.start();
};
$('stop').onclick = () => ctrl.seek(0);
$('strip').onclick = (event) => {
  const rect = $('strip').getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  ctrl.seek(ratio * score.duration);
};
document.querySelectorAll('#rates button').forEach((button) => {
  button.onclick = () => {
    document.querySelectorAll('#rates button').forEach((b) => b.classList.remove('on'));
    button.classList.add('on');
    ctrl.setRate(Number(button.dataset.rate));
  };
});
$('mute').onclick = () => {
  const next = !ctrl.getState().muted;
  ctrl.setMuted(next);
  $('mute').classList.toggle('on', next);
  $('mute').textContent = next ? 'UNMUTE' : 'MUTE';
};
$('vol').oninput = (event) => ctrl.setVolume(Number(event.target.value));

window.addEventListener('keydown', async (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    if (ctrl.getState().playing) ctrl.pause();
    else await ctrl.start();
  } else if (event.code === 'ArrowLeft') {
    ctrl.seek(Math.max(0, ctrl.getPosition() - 5));
  } else if (event.code === 'ArrowRight') {
    ctrl.seek(Math.min(score.duration, ctrl.getPosition() + 5));
  } else if (/^Digit[1-8]$/.test(event.code)) {
    const n = Number(event.code.slice(5));
    ctrl.seek(n === 1 ? 5 : 5 + (n - 1) * 8);
  }
});
