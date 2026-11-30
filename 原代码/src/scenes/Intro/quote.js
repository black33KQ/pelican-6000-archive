// Intro · 两条引文与出处（活字压印入场）。
//
// 引文不是另立的字幕条：它们被排成书页上的引文段，在 1.0 s / 3.0 s 强拍上
// 像刚被活字压进纸里一样落定。文字本身就是版面的一部分。
import {COLOR, LAYOUT, TEXT, BEAT, SEED} from './palette.js';
import {TAU, clamp01, easeOutCubic, pulseAt, rgba} from './mathx.js';
import {dot, taperStroke, softBlob} from './ink.js';
import {letterpress} from './title.js';
import {hashUnit, hashSigned} from '../../kit/prng.js';

const INK = COLOR.ink;
const RED = COLOR.red;
const PAPER = COLOR.paper;

function pressOf(localT, beat) {
  return easeOutCubic(clamp01((localT - beat) / BEAT.press));
}

/** 落墨瞬间从字口溅出的几粒细墨（0.4 s 内消失）。 */
function inkSpecks(g, localT, beat, cx, baseline) {
  const u = (localT - beat) / 0.42;
  if (u < 0 || u > 1) return;
  const fade = (1 - u) * 0.5;
  for (let i = 0; i < 7; i++) {
    const a = -2.7 + i * 0.34 + hashSigned(SEED.type + '/ink', i, 1) * 0.2;
    const r = 2 + u * (5 + hashUnit(SEED.type + '/inkr', i, 2) * 9);
    dot(g,
      cx + Math.cos(a) * r + hashSigned(SEED.type + '/inkx', i, 3) * 4,
      baseline + Math.sin(a) * r * 0.6,
      0.45 + hashUnit(SEED.type + '/inkd', i, 4) * 0.8,
      INK.black, fade * (0.3 + 0.7 * hashUnit(SEED.type + '/inka', i, 5)));
  }
}

export function drawQuote(g, localT) {
  const p1 = pressOf(localT, BEAT.quote1);
  if (p1 > 0) {
    const Q = LAYOUT.quote1;
    // 落墨前 0.12 s 的一道极淡的压痕（纸被压下去的那条阴影）
    if (p1 < 0.98) {
      g.save();
      g.globalAlpha = 0.08 * (1 - p1);
      g.fillStyle = COLOR.ink.ghost;
      g.fillRect(Q.cx - 470, Q.baseline + 4, 940, 1.1);
      g.restore();
    }
    letterpress(g, TEXT.quote1, Q.cx, Q.baseline, {
      size: Q.size, weight: 500, tracking: Q.tracking, color: INK.black,
      alpha: 0.94 * p1, align: 'center', press: p1, squash: 0.2,
    });
    inkSpecks(g, localT, BEAT.quote1, Q.cx - 430, Q.baseline - 8);
  }

  const p2 = pressOf(localT, BEAT.quote2);
  if (p2 > 0) {
    const Q = LAYOUT.quote2;
    letterpress(g, TEXT.quote2, Q.cx, Q.baseline, {
      size: Q.size, weight: 500, tracking: Q.tracking, color: INK.black,
      alpha: 0.94 * p2, align: 'center', press: p2, squash: 0.2,
    });
    inkSpecks(g, localT, BEAT.quote2, Q.cx - 290, Q.baseline - 8);
    // 第二条落定时，头花中心的朱色再热一次
    const glow = pulseAt(localT, BEAT.quote2 + 0.02, 0.3);
    if (glow > 0) {
      softBlob(g, LAYOUT.headpiece.cx, LAYOUT.headpiece.cy, 26, 16, 0, RED.seal, 0.07 * glow);
    }
  }

  const ps = pressOf(localT, BEAT.source);
  if (ps > 0) {
    const S = LAYOUT.source;
    letterpress(g, TEXT.source, S.cx, S.baseline, {
      size: S.size, weight: 400, tracking: S.tracking, color: INK.faint,
      alpha: 0.86 * ps, align: 'center', press: ps, squash: 0.12,
    });
    // 出处两端的小短线
    g.save();
    g.globalAlpha = 0.24 * ps;
    g.strokeStyle = INK.faint;
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(S.cx - 196, S.baseline - 6);
    g.lineTo(S.cx - 182, S.baseline - 6);
    g.moveTo(S.cx + 182, S.baseline - 6);
    g.lineTo(S.cx + 196, S.baseline - 6);
    g.stroke();
    g.restore();
  }
  return 'quote';
}

export default drawQuote;
