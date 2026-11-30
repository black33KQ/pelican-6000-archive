// S17 · the desktop behind the window + the 2003 taskbar.
// Only a 44-unit strip of wallpaper peeks above the window, plus the taskbar; the
// rest is covered by the chat client. Keep it rich where it shows.
import {
  C, FONT_NUM, FONT_TITLE, FONT_UI, WIN, bevel, drawBirdLogo, fillRect, hLine,
  iconCamera, iconFolder, iconGif, iconNetwork, iconSmiley, iconVolume, rgba,
  strokeRect, text, vLine,
} from './palette.js';
import {statusBlip} from './time.js';

/** Dithered teal wallpaper with a tiny pixel sun and one cloud. */
export function drawWallpaper(g) {
  const grad = g.createLinearGradient(0, 0, 0, 1000);
  grad.addColorStop(0, C.wallpaperA);
  grad.addColorStop(0.45, C.wallpaperB);
  grad.addColorStop(1, C.wallpaperC);
  g.fillStyle = grad;
  g.fillRect(0, 0, 1500, 1000);

  // ordered-dither bands across the only visible strip of wallpaper (0..60)
  for (let y = 0; y < 60; y += 20) {
    for (let x = 0; x < 1500; x += 20) {
      const b = ((x / 20 + y / 20) % 4 + 4) % 4;
      if (b === 0) fillRect(g, x, y, 20, 20, rgba(C.wallpaperA, 0.35));
      else if (b === 3) fillRect(g, x, y, 20, 20, rgba(C.wallpaperC, 0.22));
    }
  }

  // pixel sun (top right) and a cloud
  fillRect(g, 1288, 4, 46, 4, rgba('#F2D27A', 0.7));
  fillRect(g, 1282, 8, 58, 16, rgba('#F2D27A', 0.55));
  fillRect(g, 1276, 12, 70, 14, rgba('#F7E6B0', 0.5));
  fillRect(g, 1296, 10, 30, 8, '#F7E6B0');
  fillRect(g, 1290, 16, 42, 6, '#E8C770');

  fillRect(g, 860, 8, 120, 12, rgba('#DFF7F2', 0.28));
  fillRect(g, 880, 4, 66, 12, rgba('#DFF7F2', 0.34));
  fillRect(g, 900, 12, 96, 8, rgba('#DFF7F2', 0.22));
  fillRect(g, 866, 18, 88, 5, rgba('#0B3F52', 0.18));

  // faint horizontal wallpaper line just under the window shadow
  hLine(g, 0, 1500, 43, {color: rgba('#051E2A', 0.55), lw: 2});
}

/** Two desktop icons peeking above the window. */
export function drawDesktopIcons(g) {
  // monitor icon
  fillRect(g, 12, 3, 26, 22, C.riderInk);
  fillRect(g, 14, 5, 22, 15, '#B9D8E2');
  fillRect(g, 15, 6, 20, 13, '#1E6FA8');
  fillRect(g, 19, 9, 8, 5, C.body1);
  fillRect(g, 27, 10, 4, 2, C.beak1);
  fillRect(g, 20, 10, 1, 1, C.riderInk);
  fillRect(g, 19, 20, 12, 3, '#8A969A');
  fillRect(g, 16, 23, 18, 2, C.riderInk);
  text(g, '我的鸟窝', 25, 41, {font: '8px ' + FONT_UI, fill: '#EAF7F4', align: 'center', shadow: '#062126'});

  // folder icon
  fillRect(g, 64, 5, 26, 22, C.riderInk);
  fillRect(g, 65, 7, 24, 5, C.iconFolder);
  fillRect(g, 65, 11, 24, 14, C.iconFolder);
  fillRect(g, 67, 13, 20, 2, '#F0D898');
  text(g, '共享 GIF', 77, 41, {font: '8px ' + FONT_UI, fill: '#EAF7F4', align: 'center', shadow: '#062126'});
}

function startButton(g, q) {
  const x = 2;
  const y = 956;
  const w = 122;
  const h = 40;
  bevel(g, x, y, w, h, {face: '#3E8E41', hi: '#B6E6A8', lo: '#1B4F22', deep: '#08240D', raised: true, bev: 2});
  const grad = g.createLinearGradient(0, y + 4, 0, y + h - 4);
  grad.addColorStop(0, '#5DB35A');
  grad.addColorStop(0.55, '#2F7A39');
  grad.addColorStop(1, '#1C5527');
  g.save();
  g.fillStyle = grad;
  g.fillRect(x + 4, y + 4, w - 8, h - 8);
  g.restore();
  drawBirdLogo(g, x + 8, y + 8, 24, {bg: '#0F3B62'});
  text(g, '开始', x + 40, y + 27, {
    font: 'bold 17px ' + FONT_TITLE,
    fill: '#FFFFFF',
    shadow: '#0A2A12',
    shadowDy: 2,
    tracking: 1,
  });
  // tiny power down arrow
  fillRect(g, x + 104, y + 19, 8, 3, rgba('#FFFFFF', statusBlip(q)));
}

function quickLaunch(g) {
  vLine(g, 130, 960, 992, {color: rgba('#0A2E60', 0.55), lw: 2});
  vLine(g, 132, 960, 992, {color: rgba('#9CC4E8', 0.5), lw: 1});
  iconFolder(g, 138, 962, 22, C.iconFolder);
  iconCamera(g, 168, 962, 22, '#8FA7B0');
  iconGif(g, 198, 962, 22);
  vLine(g, 226, 960, 992, {color: rgba('#0A2E60', 0.55), lw: 2});
  vLine(g, 228, 960, 992, {color: rgba('#9CC4E8', 0.5), lw: 1});
}

function taskButton(g, x, y, w, h, label, active, icon) {
  if (active) {
    bevel(g, x, y, w, h, {face: '#2C5C9E', hi: '#12345F', lo: '#8FB9E2', deep: '#0A213F', raised: false, bev: 2});
    fillRect(g, x + 4, y + 4, w - 8, h - 8, '#3F74B8');
    fillRect(g, x + 4, y + 4, w - 8, 2, 'rgba(255,255,255,0.18)');
  } else {
    bevel(g, x, y, w, h, {face: '#3D6FAE', hi: '#7FAAD8', lo: '#173E70', deep: '#0A213F', raised: true, bev: 2});
  }
  if (icon) icon(g, x + 8, y + 7, 20);
  text(g, label, x + 34, y + h - 12, {
    font: 'bold 13px ' + FONT_UI,
    fill: active ? '#FFFFFF' : '#E2F0FC',
    shadow: '#0A213F',
  });
}

/** Full taskbar. q is 10 fps quantised local time (for the tiny status blip). */
export function drawTaskbar(g, q) {
  const top = WIN.taskbarTop;
  const h = 1000 - top;
  const grad = g.createLinearGradient(0, top, 0, 1000);
  grad.addColorStop(0, '#4C86CA');
  grad.addColorStop(0.12, C.taskB);
  grad.addColorStop(0.6, C.taskA);
  grad.addColorStop(1, '#17386B');
  g.save();
  g.fillStyle = grad;
  g.fillRect(0, top, 1500, h);
  g.restore();
  fillRect(g, 0, top, 1500, 2, '#A6CCF0');
  fillRect(g, 0, top + 2, 1500, 1, '#2B5B98');
  fillRect(g, 0, 999, 1500, 1, '#0D2242');

  startButton(g, q);
  quickLaunch(g);

  taskButton(g, 236, 956, 392, 40, '飞鸟通 - 早期聊天窗口', true, (gg, x, y, s) => drawBirdLogo(gg, x, y, s, {bg: '#0E3F63'}));
  taskButton(g, 634, 956, 176, 40, '看图', false, iconGif);
  taskButton(g, 816, 956, 178, 40, '我的鸟窝', false, iconFolder);

  // tray
  const trayX = 1250;
  bevel(g, trayX, 958, 246, 36, {face: C.tray, hi: '#0F3466', lo: '#E8F5FF', deep: '#0B2B52', raised: false, bev: 2});
  iconVolume(g, trayX + 10, 966, 20, '#1B3C63');
  iconNetwork(g, trayX + 38, 966, 20, '#1B3C63');
  fillRect(g, trayX + 66, 966, 34, 20, '#1E6B32');
  text(g, 'GIF', trayX + 83, 981, {font: 'bold 12px ' + FONT_NUM, fill: '#D8FFE4', align: 'center'});
  const blink = statusBlip(q);
  fillRect(g, trayX + 108, 970, 4, 12, rgba('#123A66', blink));
  fillRect(g, trayX + 114, 972, 6, 8, '#2F7A39');

  text(g, '21:07', trayX + 196, 975, {font: 'bold 15px ' + FONT_NUM, fill: '#0E2E54', align: 'right'});
  text(g, '2003-06-18', trayX + 196, 988, {font: '10px ' + FONT_NUM, fill: '#23456C', align: 'right'});

  // show-desktop rib
  vLine(g, 1492, 958, 994, {color: '#8FB9E2', lw: 1});
  vLine(g, 1494, 960, 992, {color: '#193E70', lw: 1});
  strokeRect(g, 0, top, 1500, h - 1, rgba('#FFFFFF', 0.08), 1);
}
