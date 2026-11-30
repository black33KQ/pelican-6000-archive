// S17 · composer shelf: sunken text field, IME caret, emoticon picker, GIF
// button and the big beveled send button. Static (never jolted) so it remains
// the physical 840 ground the rider stands on.
import {
  C, FONT_NUM, FONT_UI, INPUT, bevel, fillRect, iconGif, iconSmiley, rgba,
  strokeRect, text,
} from './palette.js';
import {localOf, sendPressed, sentFlash, typeState} from './time.js';

function miniFace(g, kind, x, y, s) {
  const u = s / 8;
  const face = kind === 'heart' ? '#F4A0B8' : '#F6D44E';
  fillRect(g, x + u, y, s - u * 2, s, C.riderInk);
  fillRect(g, x, y + u, s, s - u * 2, C.riderInk);
  fillRect(g, x + u, y + u, s - u * 2, s - u * 2, face);
  if (kind === 'heart') {
    fillRect(g, x + u * 2, y + u * 2.2, u * 1.4, u * 1.4, '#D84A6A');
    fillRect(g, x + u * 4.6, y + u * 2.2, u * 1.4, u * 1.4, '#D84A6A');
    fillRect(g, x + u * 2.4, y + u * 3.4, u * 3.4, u * 2.2, '#D84A6A');
    fillRect(g, x + u * 3, y + u * 5.2, u * 2.2, u * 0.8, '#D84A6A');
  } else {
    fillRect(g, x + u * 2.2, y + u * 3, u * 0.9, u * 1.3, C.riderInk);
    if (kind === 'wink') fillRect(g, x + u * 4.9, y + u * 3.4, u * 1.2, u * 0.4, C.riderInk);
    else fillRect(g, x + u * 4.9, y + u * 3, u * 0.9, u * 1.3, C.riderInk);
    if (kind === 'big') {
      fillRect(g, x + u * 2.4, y + u * 5, u * 3.2, u * 0.8, C.riderInk);
      fillRect(g, x + u * 2.9, y + u * 5.5, u * 2.2, u * 0.7, '#C0392B');
    } else {
      fillRect(g, x + u * 2.6, y + u * 5.1, u * 2.8, u * 0.6, C.riderInk);
    }
  }
}

function pickerOpen(localT) {
  return localT >= 2.10 && localT < 3.02;
}

function drawPicker(g, localT) {
  if (!pickerOpen(localT)) return;
  const k = Math.min(1, Math.max(0, (localT - 2.10) / 0.12));
  const alpha = k * (localT > 2.86 ? Math.max(0, 1 - (localT - 2.86) / 0.16) : 1);
  if (alpha <= 0.01) return;
  const x = 1138;
  const y = 760 + (1 - k) * 10;
  g.save();
  g.globalAlpha *= alpha;
  fillRect(g, x + 4, y + 4, 174, 74, rgba('#000000', 0.35));
  bevel(g, x, y, 174, 74, {face: '#E8E5DD', hi: '#FFFFFF', lo: '#7A766C', bev: 2, raised: true});
  const faces = ['big', 'wink', 'heart', 'plain'];
  for (let i = 0; i < 4; i++) {
    const fx = x + 10 + i * 40;
    const fy = y + 12;
    bevel(g, fx, fy, 36, 36, {face: '#F7F4EC', bev: 1, raised: true});
    miniFace(g, faces[i], fx + 10, fy + 6, 16);
    text(g, String(i + 1), fx + 18, fy + 32, {font: '7px ' + FONT_NUM, fill: C.dim, align: 'center'});
  }
  text(g, '表情', x + 10, y + 64, {font: '9px ' + FONT_UI, fill: C.inkSoft});
  text(g, '2003 表情包', x + 164, y + 64, {font: '8px ' + FONT_UI, fill: C.dim, align: 'right'});
  g.restore();
}

export function drawComposer(g, localT, localX) {
  const t = localOf({localT});
  const st = typeState(t);
  const pressed = sendPressed(t);
  const flash = sentFlash(t);

  // field
  bevel(g, INPUT.fieldX, INPUT.fieldY, INPUT.fieldW, INPUT.fieldH, {
    face: '#FFFFFF',
    hi: C.bevelLo,
    lo: C.bevelHi,
    deep: C.outer,
    raised: false,
    bev: 2,
  });
  fillRect(g, INPUT.fieldX + 4, INPUT.fieldY + 4, INPUT.fieldW - 8, INPUT.fieldH - 8, '#FFFFFF');
  fillRect(g, INPUT.fieldX + 4, INPUT.fieldY + 4, INPUT.fieldW - 8, 1, rgba('#B8B4AA', 0.5));

  const textX = INPUT.fieldX + 14;
  const baseline = INPUT.fieldY + 34;
  g.save();
  g.font = '19px ' + FONT_UI;
  const shown = st.text;
  if (st.placeholder) {
    text(g, '输入消息…（Enter 发送）', textX, baseline, {font: '19px ' + FONT_UI, fill: C.dim});
  } else {
    text(g, shown, textX, baseline, {font: '19px ' + FONT_UI, fill: C.ink});
    const w = g.measureText(shown).width;
    if (st.count < 5) {
      // IME composition underline for the character currently being typed
      g.strokeStyle = rgba(C.blueDeep, 0.55);
      g.lineWidth = 1;
      g.setLineDash([3, 2]);
      g.beginPath();
      g.moveTo(textX + Math.max(0, w - 20), baseline + 4);
      g.lineTo(textX + w, baseline + 4);
      g.stroke();
      g.setLineDash([]);
    }
    if (st.caret) fillRect(g, textX + w + 2, baseline - 17, 2, 22, C.ink);
    // small "拼" IME badge inside the field
    fillRect(g, INPUT.fieldX + INPUT.fieldW - 58, INPUT.fieldY + 12, 18, 16, '#DCE6F2');
    strokeRect(g, INPUT.fieldX + INPUT.fieldW - 58, INPUT.fieldY + 12, 18, 16, C.blueEdge, 1);
    text(g, '拼', INPUT.fieldX + INPUT.fieldW - 54, INPUT.fieldY + 24, {font: '11px ' + FONT_UI, fill: C.blueDeep});
  }
  if (st.placeholder && st.caret) fillRect(g, textX, baseline - 17, 2, 22, C.ink);
  g.restore();

  // emoticon button
  const smilePressed = t >= 2.10 && t < 2.34;
  bevel(g, INPUT.smileX, INPUT.fieldY + 2, INPUT.smileW, 52, {
    face: smilePressed ? '#C9C5BC' : C.face,
    hi: C.bevelHi,
    lo: C.bevelLo,
    raised: !smilePressed,
    bev: 2,
  });
  iconSmiley(g, INPUT.smileX + 9, INPUT.fieldY + 11, 26, {wink: false});
  fillRect(g, INPUT.smileX + 16, INPUT.fieldY + 44, 12, 2, C.bevelLo);

  // GIF button
  bevel(g, INPUT.gifX, INPUT.fieldY + 2, INPUT.gifW, 52, {face: C.face, hi: C.bevelHi, lo: C.bevelLo, bev: 2, raised: true});
  iconGif(g, INPUT.gifX + 9, INPUT.fieldY + 12, 26);

  // send button
  const bx = INPUT.sendX;
  const by = INPUT.sendY + (pressed ? 2 : 0);
  bevel(g, bx, by, INPUT.sendW, INPUT.sendH, {
    face: pressed ? '#C8C4BA' : '#D8D4CC',
    hi: pressed ? '#807C72' : '#FFFFFF',
    lo: pressed ? '#FFFFFF' : '#807C72',
    deep: C.outer,
    raised: !pressed,
    bev: 3,
  });
  const grad = g.createLinearGradient(0, by + 4, 0, by + INPUT.sendH - 4);
  grad.addColorStop(0, pressed ? '#C4C0B6' : '#F2F0EA');
  grad.addColorStop(0.5, pressed ? '#C8C4BA' : '#DAD6CE');
  grad.addColorStop(1, pressed ? '#D4D0C8' : '#C6C2B8');
  g.save();
  g.fillStyle = grad;
  g.fillRect(bx + 5, by + 5, INPUT.sendW - 10, INPUT.sendH - 10);
  g.restore();
  // little green send arrow
  fillRect(g, bx + 22, by + 20, 22, 4, '#2F7A39');
  fillRect(g, bx + 36, by + 12, 10, 10, '#2F7A39');
  fillRect(g, bx + 40, by + 20, 8, 8, '#2F7A39');
  fillRect(g, bx + 22, by + 30, 22, 3, '#6AAE6A');
  text(g, '发送(S)', bx + INPUT.sendW / 2 + 14, by + 36, {
    font: 'bold 21px ' + FONT_UI,
    fill: C.ink,
    align: 'center',
    shadow: pressed ? null : '#FFFFFF',
  });
  // keyboard hint
  text(g, 'Enter', bx + INPUT.sendW - 12, by + INPUT.sendH - 10, {
    font: '9px ' + FONT_NUM,
    fill: C.inkSoft,
    align: 'right',
  });

  // sent flash tag
  if (flash > 0.01) {
    const a = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 6.0) / 0.55)));
    const fy = 812 - a * 10;
    g.save();
    g.globalAlpha *= Math.min(1, a * 1.4);
    fillRect(g, 1350, fy, 128, 24, rgba('#F7FFF0', 0.95));
    strokeRect(g, 1350, fy, 128, 24, '#4E8A5A', 1);
    fillRect(g, 1358, fy + 8, 5, 4, '#4E8A5A');
    fillRect(g, 1358, fy + 12, 9, 4, '#4E8A5A');
    text(g, '已发送 ✓', 1372, fy + 16, {font: '11px ' + FONT_UI, fill: '#2F5D34'});
    g.restore();
  }

  drawPicker(g, t);

}
