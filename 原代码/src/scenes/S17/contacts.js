// S17 · left contact rail: groups, original pixel avatars, online dots and a
// classic 2003 scrollbar. 276 units wide, 168..452.
import {
  C, CONTACTS, FONT_NUM, FONT_UI, bevel, fillRect, groove, hLine, rgba, strokeRect,
  text, vLine,
} from './palette.js';
import {drawAvatar} from './avatars.js';
import {uiJolt} from './time.js';
import {withJolt} from './chrome.js';

const ROWS = Object.freeze([
  {name: '海鸥阿青', kind: 'gull', status: '在线 · 正在输入…', tone: 'online', selected: true, badge: 'msg'},
  {name: '骑行小满', kind: 'duck', status: '在线 · 在路上', tone: 'online'},
  {name: '夜猫子', kind: 'cat', status: '离开 · 去泡面了', tone: 'away'},
  {name: '像素阿黄', kind: 'dog', status: '离线', tone: 'offline', dim: true},
]);

const DOT = Object.freeze({online: C.statusGreen, away: C.statusYellow, offline: C.statusGray});

function magnifier(g, x, y, s) {
  g.save();
  g.strokeStyle = C.inkSoft;
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x + s * 0.42, y + s * 0.42, s * 0.28, 0, Math.PI * 2);
  g.moveTo(x + s * 0.62, y + s * 0.62);
  g.lineTo(x + s * 0.86, y + s * 0.86);
  g.stroke();
  g.restore();
}

function miniMessageIcon(g, x, y, s) {
  fillRect(g, x, y + s * 0.18, s, s * 0.62, C.riderInk);
  fillRect(g, x + 1, y + s * 0.2, s - 2, s * 0.56, '#FFF3B8');
  fillRect(g, x + s * 0.2, y + s * 0.42, s * 0.6, s * 0.14, C.bevelLo);
}

function scrollbar(g) {
  const x = CONTACTS.scrollX;
  const top = CONTACTS.groupTop;
  const bottom = 452;
  fillRect(g, x, top, 16, bottom - top, '#D8D5CD');
  bevel(g, x, top, 16, 16, {face: C.face, bev: 2, raised: true});
  bevel(g, x, bottom - 16, 16, 16, {face: C.face, bev: 2, raised: true});
  // arrow glyphs
  g.save();
  g.fillStyle = C.ink;
  g.beginPath();
  g.moveTo(x + 5, top + 10);
  g.lineTo(x + 11, top + 10);
  g.lineTo(x + 8, top + 5);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(x + 5, bottom - 10);
  g.lineTo(x + 11, bottom - 10);
  g.lineTo(x + 8, bottom - 5);
  g.closePath();
  g.fill();
  g.restore();
  // dotted track
  fillRect(g, x + 2, top + 17, 12, bottom - top - 34, rgba('#FFFFFF', 0.4));
  for (let y = top + 22; y < bottom - 22; y += 7) {
    fillRect(g, x + 6, y, 3, 3, rgba(C.bevelLo, 0.55));
  }
  // thumb
  const thumbY = top + 28;
  const thumbH = 104;
  bevel(g, x + 1, thumbY, 14, thumbH, {face: '#DCD8CF', bev: 2, raised: true});
  for (let i = 0; i < 3; i++) {
    fillRect(g, x + 4, thumbY + 20 + i * 6, 8, 2, C.bevelLo);
  }
}

export function drawContacts(g, localT, localX) {
  const jolt = uiJolt(localT, localX);
  // static recessed body
  fillRect(g, 0, CONTACTS.y, CONTACTS.w, CONTACTS.h, '#D8D5CD');
  const grad = g.createLinearGradient(0, CONTACTS.y, 0, CONTACTS.y + CONTACTS.h);
  grad.addColorStop(0, '#DEDBD3');
  grad.addColorStop(0.55, '#D4D0C8');
  grad.addColorStop(1, '#C9C5BC');
  g.fillStyle = grad;
  g.fillRect(g, 1, CONTACTS.y + 1, CONTACTS.w - 2, CONTACTS.h - 2);

  withJolt(g, {x: 0, y: CONTACTS.y, w: CONTACTS.w, h: CONTACTS.h}, jolt, (gg) => {
    // header
    fillRect(gg, 2, CONTACTS.y + 2, CONTACTS.w - 4, 34, '#E4E1D9');
    hLine(gg, 0, CONTACTS.w, CONTACTS.y + 36, {color: C.bevelLo, lw: 1});
    text(gg, '联系人', 10, CONTACTS.y + 25, {font: 'bold 16px ' + FONT_UI, fill: C.ink, tracking: 1});
    text(gg, '4 / 28', 232, CONTACTS.y + 25, {font: '12px ' + FONT_NUM, fill: C.inkSoft, align: 'right'});
    bevel(gg, 246, CONTACTS.y + 8, 22, 18, {face: C.face, bev: 2, raised: true});
    g.save();
    g.fillStyle = C.ink;
    g.beginPath();
    g.moveTo(252, CONTACTS.y + 15);
    g.lineTo(262, CONTACTS.y + 15);
    g.lineTo(257, CONTACTS.y + 21);
    g.closePath();
    g.fill();
    g.restore();

    // search field
    bevel(gg, 8, 210, 244, 26, {face: '#FFFFFF', hi: C.bevelLo, lo: C.bevelHi, raised: false, bev: 2});
    magnifier(gg, 14, 214, 18);
    text(gg, '查找联系人', 36, 228, {font: '12px ' + FONT_UI, fill: C.dim});
    // soft focus ring
    strokeRect(gg, 10, 212, 240, 22, rgba('#FFFFFF', 0.45), 1);

    // group row
    fillRect(gg, 4, CONTACTS.groupTop, 246, 22, '#E0DDD5');
    bevel(gg, 8, CONTACTS.groupTop + 4, 13, 13, {face: C.face, bev: 1, raised: true});
    text(gg, '−', 11, CONTACTS.groupTop + 15, {font: 'bold 12px ' + FONT_NUM, fill: C.ink});
    text(gg, '我的好友', 26, CONTACTS.groupTop + 16, {font: 'bold 14px ' + FONT_UI, fill: C.ink});
    text(gg, '4 / 12', 236, CONTACTS.groupTop + 16, {font: '11px ' + FONT_NUM, fill: C.inkSoft, align: 'right'});

    // rows
    ROWS.forEach((row, i) => {
      const y = CONTACTS.rowTop + i * CONTACTS.rowH;
      const x = 4;
      const w = 248;
      if (row.selected) {
        const sel = gg.createLinearGradient(0, y, 0, y + CONTACTS.rowH - 2);
        sel.addColorStop(0, C.blueSelB);
        sel.addColorStop(0.18, C.blueSelA);
        sel.addColorStop(1, '#244F86');
        gg.fillStyle = sel;
        gg.fillRect(x, y, w, CONTACTS.rowH - 2);
        fillRect(gg, x, y, w, 1, rgba('#FFFFFF', 0.35));
        fillRect(gg, x, y + CONTACTS.rowH - 3, w, 1, rgba('#0B2342', 0.6));
      } else {
        if (i % 2 === 0) fillRect(gg, x, y, w, CONTACTS.rowH - 2, rgba('#FFFFFF', 0.22));
        hLine(gg, x + 2, x + w - 2, y + CONTACTS.rowH - 2, {color: rgba('#FFFFFF', 0.35), lw: 1});
      }
      drawAvatar(gg, row.kind, x + 6, y + 5, 34, {dim: row.dim, selected: row.selected});
      text(gg, row.name, x + 48, y + 19, {
        font: 'bold 15px ' + FONT_UI,
        fill: row.selected ? '#FFFFFF' : row.dim ? C.dim : C.ink,
      });
      text(gg, row.status, x + 48, y + 34, {
        font: '11px ' + FONT_UI,
        fill: row.selected ? '#D6E8FF' : C.inkSoft,
        alpha: row.dim ? 0.7 : 1,
      });
      fillRect(gg, x + 224, y + 17, 9, 9, DOT[row.tone]);
      fillRect(gg, x + 224, y + 17, 9, 2, rgba('#FFFFFF', 0.55));
      if (row.badge === 'msg') {
        miniMessageIcon(gg, x + 210, y + 28, 12);
        fillRect(gg, x + 216, y + 26, 5, 5, C.accentPink);
      }
      if (row.selected) {
        // dotted focus rect, the detail that dates the UI exactly
        g.save();
        g.strokeStyle = rgba('#FFFFFF', 0.55);
        g.lineWidth = 1;
        g.setLineDash([2, 2]);
        g.strokeRect(x + 46, y + 4, 202, CONTACTS.rowH - 11);
        g.restore();
      }
    });

    scrollbar(gg);
    // bottom shading
    fillRect(gg, 0, 448, CONTACTS.w, 4, rgba(C.bevelLo, 0.35));
    vLine(gg, CONTACTS.w - 1, CONTACTS.y, 452, {color: C.bevelLo, lw: 1});
  });
}
