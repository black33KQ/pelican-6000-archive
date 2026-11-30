// S17 · 2003 desktop window chrome: outer frame, title bar, menu, toolbar,
// status bar and the little helper that jolts only the clipped contents.
import {
  C, FONT_NUM, FONT_TITLE, FONT_UI, INPUT, WIN, bevel, drawBirdLogo, fillRect,
  groove, hLine, iconBolt, iconCamera, iconFolder, iconGif, iconSmiley, rgba,
  strokeRect, text, vLine,
} from './palette.js';
import {messageCount, shakeButton, statusBlip, typingDot, uiJolt} from './time.js';

export const TITLE = '早期聊天窗口 - 飞鸟通';

/** Clip + translate a content group; the background bevels stay put. */
export function withJolt(g, rect, jolt, drawFn) {
  g.save();
  g.beginPath();
  g.rect(rect.x, rect.y, rect.w, rect.h);
  g.clip();
  g.translate(jolt.x || 0, jolt.y || 0);
  drawFn(g);
  g.restore();
}

export function drawWindowFrame(g) {
  // soft desktop shadow above the window
  fillRect(g, 0, 38, 1500, 8, rgba('#041A26', 0.42));
  fillRect(g, 0, 44, 1500, 2, rgba('#041A26', 0.6));

  // outer ink + face
  fillRect(g, WIN.x, WIN.y, WIN.w, WIN.h, C.outer);
  fillRect(g, WIN.x + 2, WIN.y + 2, WIN.w - 4, WIN.h - 4, C.face);
  fillRect(g, WIN.x + 2, WIN.y + 2, WIN.w - 4, 2, C.bevelHi);
  fillRect(g, WIN.x + 2, WIN.y + WIN.h - 4, WIN.w - 4, 2, C.bevelLo);

  // title bar gradient
  const tx = WIN.x + 2;
  const tw = WIN.w - 4;
  const grad = g.createLinearGradient(0, WIN.titleTop, 0, WIN.titleBottom);
  grad.addColorStop(0, C.titleA);
  grad.addColorStop(0.45, C.titleB);
  grad.addColorStop(0.78, '#5E97D2');
  grad.addColorStop(1, C.titleC);
  g.fillStyle = grad;
  g.fillRect(tx, WIN.titleTop + 2, tw, WIN.titleBottom - WIN.titleTop - 4);
  // gloss + bottom edge
  const gloss = g.createLinearGradient(0, WIN.titleTop + 2, 0, WIN.titleTop + 30);
  gloss.addColorStop(0, 'rgba(255,255,255,0.38)');
  gloss.addColorStop(1, 'rgba(255,255,255,0.02)');
  g.fillStyle = gloss;
  g.fillRect(tx + 2, WIN.titleTop + 2, tw - 4, 26);
  fillRect(g, tx, WIN.titleBottom - 4, tw, 2, '#06264A');
  fillRect(g, tx, WIN.titleBottom - 2, tw, 2, '#9FC6E8');

  // menu + toolbar faces
  fillRect(g, tx, WIN.menuTop, tw, WIN.menuBottom - WIN.menuTop, C.face);
  fillRect(g, tx, WIN.menuTop, tw, 1, C.faceHi);
  fillRect(g, tx, WIN.menuBottom - 1, tw, 1, C.bevelLo);
  fillRect(g, tx, WIN.toolTop, tw, WIN.toolBottom - WIN.toolTop, C.face);
  fillRect(g, tx, WIN.toolTop, tw, 1, C.faceHi);
  groove(g, tx, WIN.toolBottom - 2, tw, 2);

  // content, input and status faces
  fillRect(g, 0, WIN.contentTop, 1500, WIN.inputTop - WIN.contentTop, C.face);
  fillRect(g, 0, WIN.inputTop, 1500, WIN.inputBottom - WIN.inputTop, C.face);
  fillRect(g, 0, WIN.statusTop, 1500, WIN.statusBottom - WIN.statusTop, C.face);

  // the composer shelf: this is the 840 ground line, static in both seams
  fillRect(g, 0, WIN.inputTop, 1500, 1, C.outer);
  fillRect(g, 0, WIN.inputTop + 1, 1500, 2, C.bevelHi);
  fillRect(g, 0, WIN.inputTop + 3, 1500, 2, C.faceHi);
  fillRect(g, 0, WIN.inputTop + 5, 1500, 2, C.bevelLo);
  hLine(g, 0, 1500, WIN.inputTop + 7, {color: rgba('#FFFFFF', 0.55), lw: 1});

  // separators
  vLine(g, WIN.splitX, WIN.contentTop, WIN.inputTop, {color: C.bevelLo, lw: 1});
  vLine(g, WIN.splitX + 1, WIN.contentTop, WIN.inputTop, {color: C.bevelHi, lw: 1});
  groove(g, 0, WIN.statusTop, 1500, 2);

  // inner window edge (above the content)
  fillRect(g, 0, WIN.contentTop - 1, 1500, 1, C.bevelLo);
  fillRect(g, 0, WIN.contentTop, 1500, 1, rgba('#FFFFFF', 0.55));

  // resize grip in the bottom right of the status bar
  for (let i = 0; i < 4; i++) {
    const x = 1494 - i * 5;
    const y = 950 - i * 3;
    g.strokeStyle = C.bevelLo;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 4, y - 4);
    g.stroke();
  }
}

function titleButtons(g) {
  // Keep all three buttons inside the 1500-unit plate: the outer window frame
  // bleeds to 1524, but the visible canvas (and the delivered 3:2 panel) stops
  // at 1500, so x=1494 used to clip the close box to a 6-unit sliver.
  const specs = [
    {x: 1412, glyph: 'min'},
    {x: 1441, glyph: 'max'},
    {x: 1470, glyph: 'close'},
  ];
  for (const s of specs) {
    bevel(g, s.x, 55, 26, 22, {face: C.face, bev: 2, raised: true, outer: true});
    fillRect(g, s.x + 5, s.y ?? 57, 16, 2, C.faceHi);
    const cx = s.x + 13;
    const cy = 66;
    if (s.glyph === 'min') {
      fillRect(g, cx - 5, cy + 4, 10, 3, C.ink);
      fillRect(g, cx - 5, cy + 3, 10, 1, rgba('#FFFFFF', 0.4));
    } else if (s.glyph === 'max') {
      strokeRect(g, cx - 5, cy - 5, 10, 9, C.ink, 1.5);
      fillRect(g, cx - 3, cy - 3, 6, 4, rgba('#000000', 0.15));
    } else {
      g.save();
      g.strokeStyle = C.ink;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx - 5, cy - 4);
      g.lineTo(cx + 5, cy + 6);
      g.moveTo(cx + 5, cy - 4);
      g.lineTo(cx - 5, cy + 6);
      g.stroke();
      g.restore();
    }
  }
}

/** Title contents (jolted as one clipped group). */
export function drawTitleBar(g, localT, localX) {
  const jolt = uiJolt(localT, localX);
  withJolt(g, {x: 0, y: WIN.titleTop, w: 1500, h: WIN.titleBottom - WIN.titleTop}, jolt, (gg) => {
    drawBirdLogo(gg, 12, 55, 28, {bg: '#0E3F63'});
    text(gg, TITLE, 50, 82, {
      font: 'bold 27px ' + FONT_TITLE,
      fill: C.titleText,
      shadow: '#06264A',
      shadowDy: 2,
      tracking: 1,
    });
    // quiet document-status line, not a subtitle stack
    text(gg, '与 海鸥阿青 聊天中 · 已连接', 640, 80, {
      font: '13px ' + FONT_UI,
      fill: rgba(C.titleDim, 0.82),
    });
    titleButtons(gg);
  });
}

export function drawMenuBar(g, localT, localX) {
  const jolt = uiJolt(localT, localX);
  const items = ['文件', '编辑', '查看', '联系人', '工具', '帮助'];
  const xs = [14, 74, 134, 194, 262, 314];
  withJolt(g, {x: 0, y: WIN.menuTop, w: 1500, h: WIN.menuBottom - WIN.menuTop}, jolt, (gg) => {
    for (let i = 0; i < items.length; i++) {
      text(gg, items[i], xs[i], 122, {font: '15px ' + FONT_UI, fill: C.ink});
      hLine(gg, xs[i], xs[i] + 14, 125, {color: C.inkSoft, lw: 1, alpha: 0.8});
    }
    text(gg, 'F1 帮助', 1490, 122, {font: '12px ' + FONT_UI, fill: C.dim, align: 'right'});
  });
}

function gearIcon(g, x, y, s) {
  fillRect(g, x + s * 0.38, y + s * 0.06, s * 0.24, s * 0.88, C.inkSoft);
  fillRect(g, x + s * 0.06, y + s * 0.38, s * 0.88, s * 0.24, C.inkSoft);
  fillRect(g, x + s * 0.22, y + s * 0.22, s * 0.56, s * 0.56, C.inkSoft);
  fillRect(g, x + s * 0.36, y + s * 0.36, s * 0.28, s * 0.28, C.faceHi);
}

function toolButton(g, x, y, w, h, label, icon, opts = {}) {
  const {hot = false, pressed = false} = opts;
  bevel(g, x, y, w, h, {
    face: hot ? '#F7E7B8' : C.face,
    hi: C.bevelHi,
    lo: C.bevelLo,
    raised: !pressed,
    bev: 2,
  });
  if (icon) icon(g, x + 6, y + (h - 18) / 2, 18);
  text(g, label, x + 28, y + h / 2 + 5, {
    font: '12px ' + FONT_UI,
    fill: hot ? '#7A3A12' : C.ink,
  });
  if (hot) strokeRect(g, x + 2, y + 2, w - 4, h - 4, rgba('#E87A5C', 0.7), 1);
}

export function drawToolbar(g, localT, localX) {
  const jolt = uiJolt(localT, localX);
  const hot = shakeButton(localT) * (localX > 120 && localX < 1380 ? 1 : 0);
  withJolt(g, {x: 0, y: WIN.toolTop, w: 1500, h: WIN.toolBottom - WIN.toolTop}, jolt, (gg) => {
    toolButton(gg, 8, 133, 88, 32, '发送文件', iconFolder);
    toolButton(gg, 100, 133, 72, 32, '表情', (x, y, s) => iconSmiley(gg, x, y, s, {wink: false}));
    toolButton(gg, 176, 133, 84, 32, '抖一抖', iconBolt, {hot: hot > 0.15, pressed: hot > 0.45});
    toolButton(gg, 264, 133, 76, 32, '截图', iconCamera);
    toolButton(gg, 344, 133, 76, 32, '设置', (x, y, s) => gearIcon(gg, x, y, s));
    vLine(gg, 428, 136, 162, {color: C.bevelLo, lw: 1});
    vLine(gg, 429, 136, 162, {color: C.bevelHi, lw: 1});

    // right-side received-file strip
    fillRect(gg, 1112, 136, 378, 26, rgba('#FFFFFF', 0.6));
    strokeRect(gg, 1112, 136, 378, 26, C.bevelLo, 1);
    iconGif(gg, 1120, 139, 20);
    text(gg, '已接收 鹈鹕骑车.gif', 1146, 154, {font: '12px ' + FONT_UI, fill: C.ink});
    text(gg, '24 KB · 100%', 1482, 154, {font: '11px ' + FONT_NUM, fill: C.inkSoft, align: 'right'});
    // chunky progress blocks — start after the filename and end before the
    // right-aligned size readout, so the two never collide.
    for (let i = 0; i < 10; i++) {
      fillRect(gg, 1272 + i * 12, 143, 8, 10, i < 10 ? '#4E8A5A' : '#B8B4AA');
    }
  });
}

export function drawStatusBar(g, localT, q) {
  const y = WIN.statusTop;
  fillRect(g, 0, y, 1500, WIN.statusBottom - y, C.face);
  const panels = [
    {x: 6, w: 414},
    {x: 424, w: 566},
    {x: 994, w: 486},
  ];
  for (const p of panels) {
    bevel(g, p.x, y + 5, p.w, 25, {face: C.face, hi: C.bevelLo, lo: C.bevelHi, raised: false, bev: 2});
  }
  const blip = statusBlip(q);
  fillRect(g, 16, y + 14, 8, 8, rgba(C.statusGreen, 0.65 + 0.35 * blip));
  text(g, '已连接 · ADSL 512K', 30, y + 23, {font: '12px ' + FONT_UI, fill: C.ink});

  const n = messageCount(localT);
  const dot = typingDot(q);
  text(g, '消息 ' + n + ' 条 · 未读 0 · 对方正在输入', 436, y + 23, {font: '12px ' + FONT_UI, fill: C.inkSoft});
  for (let i = 0; i < 3; i++) {
    fillRect(g, 668 + i * 8, y + 19, 5, 5, i < dot ? C.ink : rgba(C.ink, 0.25));
  }

  text(g, 'GIF · 256 色 · 12 fps · 24 KB', 1006, y + 23, {font: '12px ' + FONT_NUM, fill: C.inkSoft});
  // tiny loop progress
  fillRect(g, 1244, y + 15, 110, 10, '#FFFFFF');
  strokeRect(g, 1244, y + 15, 110, 10, C.bevelLo, 1);
  for (let i = 0; i < 10; i++) {
    fillRect(g, 1246 + i * 10.6, y + 17, 8, 6, rgba('#3C7BC4', 0.8));
  }
  text(g, '循环 1/∞', 1460, y + 23, {font: '10px ' + FONT_UI, fill: C.dim, align: 'right'});
}
