// S17 · chat header, message history, pixel emoticons and the "窗口抖动" toast.
import {
  C, CHAT, FONT_NUM, FONT_UI, bevel, fillRect, groove, hLine, rgba, strokeRect,
  text, vLine,
} from './palette.js';
import {drawAvatar} from './avatars.js';
import {
  bubbleEnter, heartsState, qOf, toastState, typingDot, uiJolt,
} from './time.js';
import {withJolt} from './chrome.js';

const FRIEND = Object.freeze({
  name: '海鸥阿青',
  kind: 'gull',
  status: '在线',
});

const BUBBLES = Object.freeze([
  {side: 'friend', row: 0, w: 172, text: '在吗？', time: '21:03', at: -1, avatar: true},
  {side: 'friend', row: 1, w: 312, text: '给你看个好东西 ↓', time: '21:04', at: -1, avatar: true, gif: true},
  {side: 'mine', row: 1, w: 252, text: '在骑了在骑了', time: '21:04', at: -1},
  {side: 'friend', row: 2, w: 328, text: '哈哈哈 骑得真稳', time: '21:05', at: 2.0, avatar: true, smile: true},
  {side: 'mine', row: 2, w: 226, text: '骑得不错！', time: '21:06', at: 6.0},
  {side: 'friend', row: 3, w: 302, text: '别抖了，看路！', time: '21:05', at: 5.0, avatar: true},
]);

const ROW_Y = Object.freeze([238, 284, 330, 376]);
const BUBBLE_H = 38;

function pixelHeart(g, x, y, s, color, ink = C.riderInk) {
  // 7x6 pixel heart
  const u = s / 7;
  const rows = [
    [1, 1, 0, 0, 0, 1, 1],
    [1, 1, 1, 0, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1, 1, 0],
    [0, 0, 1, 1, 1, 0, 0],
  ];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      if (rows[r][c]) fillRect(g, x + c * u, y + r * u, u + 0.2, u + 0.2, ink);
    }
  }
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < rows[r].length; c++) {
      if (rows[r][c] && !(r === 0 && c === 0) && !(r === 5 && c === 3)) {
        fillRect(g, x + c * u + u * 0.18, y + r * u + u * 0.18, u * 0.64, u * 0.64, color);
      }
    }
  }
}

function pixelSmiley(g, x, y, s, opts = {}) {
  const {kind = 'laugh', wink = false} = opts;
  const u = s / 8;
  const bg = kind === 'laugh' ? '#F6D44E' : '#F6E27A';
  fillRect(g, x + u, y, s - u * 2, s, C.riderInk);
  fillRect(g, x, y + u, s, s - u * 2, C.riderInk);
  fillRect(g, x + u, y + u, s - u * 2, s - u * 2, bg);
  fillRect(g, x + u * 2, y + u * 2, u * 4, u, rgba('#FFFFFF', 0.3));
  if (kind === 'laugh') {
    fillRect(g, x + u * 2, y + u * 2.6, u * 1.2, u * 1.4, C.riderInk);
    fillRect(g, x + u * 4.8, y + u * 2.6, u * 1.2, u * 1.4, C.riderInk);
    fillRect(g, x + u * 2, y + u * 3.0, u * 0.5, u * 0.5, '#FFFFFF');
    fillRect(g, x + u * 4.8, y + u * 3.0, u * 0.5, u * 0.5, '#FFFFFF');
    fillRect(g, x + u * 2, y + u * 5.0, u * 4, u * 0.7, C.riderInk);
    fillRect(g, x + u * 2.4, y + u * 5.4, u * 3.2, u * 0.8, '#D84A4A');
    fillRect(g, x + u * 2.4, y + u * 5.8, u * 3.2, u * 0.35, '#F4A0A0');
  } else {
    fillRect(g, x + u * 2.2, y + u * 3.0, u * 0.8, u * 1.2, C.riderInk);
    fillRect(g, x + u * 5.0, y + u * 3.0, u * 0.8, u * 1.2, C.riderInk);
    fillRect(g, x + u * 2.6, y + u * 5.1, u * 2.8, u * 0.6, C.riderInk);
  }
  if (wink) fillRect(g, x + u * 2.2, y + u * 3.4, u * 1.2, u * 0.4, C.riderInk);
}

function miniPencil(g, x, y, s, alpha = 1) {
  g.save();
  g.globalAlpha *= alpha;
  fillRect(g, x, y + s * 0.55, s * 0.6, s * 0.28, C.iconFolder2);
  fillRect(g, x + s * 0.18, y + s * 0.36, s * 0.5, s * 0.28, '#F2C14E');
  fillRect(g, x + s * 0.34, y + s * 0.18, s * 0.34, s * 0.28, '#E8C978');
  fillRect(g, x + s * 0.62, y + s * 0.08, s * 0.18, s * 0.18, C.riderInk);
  g.restore();
}

function headerButton(g, x, y, w, h, label, icon, hot) {
  bevel(g, x, y, w, h, {face: hot ? '#F7E7B8' : C.face, bev: 2, raised: true});
  if (icon) icon(g, x + 6, y + 4, 16);
  text(g, label, x + 26, y + h - 8, {font: '11px ' + FONT_UI, fill: hot ? '#7A3A12' : C.ink});
  if (hot) strokeRect(g, x + 2, y + 2, w - 4, h - 4, rgba('#E87A5C', 0.75), 1);
}

export function drawChatHeader(g, localT, localX, q) {
  const y = CHAT.headerTop;
  const h = CHAT.headerBottom - y;
  const jolt = uiJolt(localT, localX);
  const grad = g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#EDEAE2');
  grad.addColorStop(0.7, '#DCD8CF');
  grad.addColorStop(1, '#D2CEC5');
  g.save();
  g.fillStyle = grad;
  g.fillRect(CHAT.x, y, CHAT.w, h);
  g.restore();
  groove(g, CHAT.x, y + h - 2, CHAT.w, 2);

  withJolt(g, {x: CHAT.x, y: y, w: CHAT.w, h: h}, jolt, (gg) => {
    drawAvatar(gg, FRIEND.kind, 286, 171, 34);
    fillRect(gg, 314, 199, 8, 8, C.statusGreen);
    fillRect(gg, 314, 199, 8, 2, rgba('#FFFFFF', 0.6));
    text(gg, FRIEND.name, 332, 190, {font: 'bold 21px ' + FONT_UI, fill: C.ink, tracking: 1});
    const dot = typingDot(q);
    text(gg, FRIEND.status + ' · 对方正在输入', 332, 207, {font: '12px ' + FONT_UI, fill: C.inkSoft});
    for (let i = 0; i < 3; i++) {
      fillRect(gg, 466 + i * 8, 202, 5, 5, i < dot ? C.inkSoft : rgba(C.inkSoft, 0.22));
    }
    miniPencil(gg, 432, 195, 12, 0.9);

    // right side actions
    headerButton(gg, 1230, 176, 64, 26, '语音', (x, yy, s) => {
      fillRect(gg, x + s * 0.1, yy + s * 0.28, s * 0.36, s * 0.3, C.inkSoft);
      fillRect(gg, x + s * 0.42, yy + s * 0.18, s * 0.16, s * 0.5, C.inkSoft);
      fillRect(gg, x + s * 0.64, yy + s * 0.3, s * 0.12, s * 0.24, C.inkSoft);
    }, false);
    headerButton(gg, 1302, 176, 64, 26, '视频', (x, yy, s) => {
      fillRect(gg, x + s * 0.08, yy + s * 0.2, s * 0.58, s * 0.5, C.inkSoft);
      fillRect(gg, x + s * 0.68, yy + s * 0.3, s * 0.24, s * 0.3, C.inkSoft);
      fillRect(gg, x + s * 0.2, yy + s * 0.34, s * 0.2, s * 0.18, '#DCE8EE');
    }, false);
    headerButton(gg, 1374, 176, 92, 26, '窗口抖动', (x, yy, s) => {
      fillRect(gg, x + s * 0.36, yy + s * 0.08, s * 0.24, s * 0.6, '#E8A020');
      fillRect(gg, x + s * 0.2, yy + s * 0.5, s * 0.2, s * 0.16, '#E8A020');
      fillRect(gg, x + s * 0.44, yy + s * 0.58, s * 0.3, s * 0.3, '#E8A020');
    }, localT >= 3.9 && localT < 4.8);
  });
}

function drawBubble(g, spec, localT) {
  const enter = bubbleEnter(localT, spec.at);
  if (enter.alpha <= 0.001) return;
  const y = ROW_Y[spec.row];
  const isMine = spec.side === 'mine';
  const right = 1444;
  const left = right - spec.w;
  const x = isMine ? left : 320;
  const cx = isMine ? right : 320;

  g.save();
  g.globalAlpha *= enter.alpha;
  g.translate(0, enter.dy);
  g.translate(cx, y);
  g.scale(enter.scale, enter.scale);
  g.translate(-cx, -y);

  // avatar
  if (spec.avatar) {
    drawAvatar(g, FRIEND.kind, 290, y + 7, 24, {selected: false});
  }
  if (isMine) {
    drawAvatar(g, 'pelican', 1452, y + 7, 24, {selected: false});
  }

  // tail
  if (isMine) {
    fillRect(g, right, y + 13, 6, 10, C.bubbleMineEdge);
    fillRect(g, right + 1, y + 15, 5, 6, C.bubbleMine);
  } else {
    fillRect(g, 314, y + 13, 6, 10, C.bubbleFriendEdge);
    fillRect(g, 313, y + 15, 6, 6, C.bubbleFriend);
  }

  // body
  const edge = isMine ? C.bubbleMineEdge : C.bubbleFriendEdge;
  const face = isMine ? C.bubbleMine : C.bubbleFriend;
  bevel(g, x, y, spec.w, BUBBLE_H, {
    face,
    hi: '#FFFFFF',
    lo: edge,
    deep: rgba(edge, 0.9),
    raised: true,
    bev: 2,
    outer: true,
  });
  const grad = g.createLinearGradient(0, y + 3, 0, y + BUBBLE_H - 3);
  grad.addColorStop(0, isMine ? '#FFF6D6' : '#E9F0F8');
  grad.addColorStop(1, face);
  g.save();
  g.fillStyle = grad;
  g.fillRect(x + 3, y + 3, spec.w - 6, BUBBLE_H - 6);
  g.restore();
  fillRect(g, x + 3, y + 3, spec.w - 6, 2, rgba('#FFFFFF', 0.6));

  const iconW = spec.smile ? 30 : spec.gif ? 36 : 0;
  text(g, spec.text, x + 10, y + 24, {font: '19px ' + FONT_UI, fill: C.ink});
  if (spec.smile) pixelSmiley(g, x + spec.w - 32, y + 7, 22, {kind: 'laugh'});
  if (spec.gif) {
    fillRect(g, x + spec.w - 34, y + 7, 24, 16, C.riderInk);
    fillRect(g, x + spec.w - 32, y + 9, 20, 12, C.iconGif);
    text(g, 'GIF', x + spec.w - 22, y + 19, {font: 'bold 9px ' + FONT_NUM, fill: '#FFFFFF', align: 'center'});
  }
  text(g, spec.time, x + spec.w - 8 - iconW, y + 34, {
    font: '9px ' + FONT_NUM,
    fill: rgba(C.inkSoft, 0.75),
    align: 'right',
  });
  g.restore();
}

export function drawMessages(g, localT, localX, q) {
  const y = CHAT.messageTop;
  const h = CHAT.messageBottom - y;
  fillRect(g, CHAT.x, y, CHAT.w, h, C.paper);
  const grad = g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#F1EEE5');
  grad.addColorStop(0.35, C.paper);
  grad.addColorStop(1, '#FBF9F2');
  g.save();
  g.fillStyle = grad;
  g.fillRect(g, CHAT.x + 1, y + 1, CHAT.w - 2, h - 2);
  g.restore();
  // fine dotted paper
  for (let yy = y + 10; yy < y + h - 4; yy += 24) {
    for (let xx = CHAT.x + 10; xx < 1476; xx += 24) {
      fillRect(g, xx, yy, 1, 1, rgba(C.paperDot, 0.55));
    }
  }
  // inner shadow under the header
  fillRect(g, CHAT.x, y, CHAT.w, 3, rgba('#8A8478', 0.18));
  // vertical scrollbar
  bevel(g, 1484, y + 4, 14, h - 8, {face: '#E2DFD7', bev: 1, raised: false});
  bevel(g, 1486, y + 18, 10, 58, {face: '#D6D3CA', bev: 1, raised: true});
  for (let i = 0; i < 3; i++) fillRect(g, 1489, y + 32 + i * 6, 6, 2, C.bevelLo);

  // time divider
  text(g, '—— 21:03 ——', 750, y + 16, {font: '11px ' + FONT_UI, fill: C.dim, align: 'center'});

  const jolt = uiJolt(localT, localX);
  withJolt(g, {x: CHAT.x, y: y, w: 1480, h: h}, jolt, (gg) => {
    for (const spec of BUBBLES) drawBubble(gg, spec, localT);
    drawHearts(gg, localT);
  });
}

function drawHearts(g, localT) {
  const state = heartsState(localT);
  if (state.alpha <= 0.01) return;
  for (let i = 0; i < 3; i++) {
    const k = Math.max(0, Math.min(1, state.k - i * 0.08));
    const x = 640 + i * 34 + Math.sin(k * 7 + i) * 8;
    const y = 344 - k * 42 + i * 7;
    g.save();
    g.globalAlpha *= state.alpha * (1 - k * 0.3);
    pixelHeart(g, x, y, 16 + i * 2, i === 1 ? C.accentPink : '#E86F8A', C.riderInk);
    g.restore();
  }
}

/** Floating system toast, drawn above the media viewer but under the rider. */
export function drawToast(g, localT) {
  const s = toastState(localT);
  if (!s.visible || s.alpha <= 0.01) return;
  const x = 1010 + s.dx;
  const y = 512 + s.dy;
  const w = 470;
  const h = 42;
  g.save();
  g.globalAlpha *= s.alpha;
  // drop shadow, stepped
  fillRect(g, x + 4, y + 4, w, h, rgba('#0A1524', 0.35));
  // body
  const grad = g.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#FFF9D2');
  grad.addColorStop(0.5, C.toastA);
  grad.addColorStop(1, C.toastB);
  g.fillStyle = grad;
  g.fillRect(x, y, w, h);
  strokeRect(g, x, y, w, h, C.toastEdge, 2);
  fillRect(g, x + 2, y + 2, w - 4, 1, '#FFFFFF');
  fillRect(g, x + 2, y + h - 3, w - 4, 1, rgba('#8A5A00', 0.35));
  // bolt icon
  fillRect(g, x + 12, y + 8, 18, 24, C.riderInk);
  fillRect(g, x + 16, y + 10, 10, 12, '#F2C14E');
  fillRect(g, x + 12, y + 20, 12, 5, '#F2C14E');
  fillRect(g, x + 18, y + 24, 8, 8, '#F2C14E');
  text(g, '海鸥阿青 送来了窗口抖动', x + 40, y + 27, {
    font: 'bold 17px ' + FONT_UI,
    fill: '#4A3200',
    tracking: 0.5,
  });
  text(g, '整扇窗都在抖，只有路没抖', x + 40, y + 38, {
    font: '10px ' + FONT_UI,
    fill: '#7A5A10',
  });
  // dismiss x
  g.strokeStyle = '#7A5A10';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(x + w - 22, y + 12);
  g.lineTo(x + w - 12, y + 22);
  g.moveTo(x + w - 12, y + 12);
  g.lineTo(x + w - 22, y + 22);
  g.stroke();
  g.restore();
}
