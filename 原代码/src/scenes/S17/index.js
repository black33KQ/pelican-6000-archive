// S17 · 早期聊天窗口 / Early Chat Window — stage-2 art, 3:2 / 8 s.
//
// World slot 17, t = 133.0–141.0 s. Left seam 133 (S16 8-bit pixel game), right
// seam 141 (S18 vaporwave). 1500×1000, GROUND_Y 840, PITCH 1510.
//
// A full-bleed 2003 desktop chat client, entirely fictional ("飞鸟通"). Its lower
// half is a retro 256-colour GIF player; the friend's animated GIF has climbed out
// of the player and rides along the composer shelf at y = 840 through the whole
// window. On the bar-3 downbeat a remote "window shake" throws every piece of UI
// briefly out of register — but not the rider, not the shelf and not the ground.
// See brief/scenes/S17-design.md.
import {GROUND_Y} from '../../kit/constants.js';
import {drawDesktopIcons, drawTaskbar, drawWallpaper} from './desktop.js';
import {
  drawMenuBar, drawStatusBar, drawTitleBar, drawToolbar, drawWindowFrame,
} from './chrome.js';
import {drawContacts} from './contacts.js';
import {drawChatHeader, drawMessages, drawToast} from './chat.js';
import {drawGifViewer} from './gifViewer.js';
import {drawComposer} from './composer.js';
import {drawPixelRider} from './rider.js';
import {drawCursor, drawShelfLip, drawShakeDust} from './fx.js';
import {fillRect, rgba} from './palette.js';
import {qOf, uiJolt} from './time.js';

export const meta = Object.freeze({
  id: 'S17',
  slot: 17,
  indexLabel: '17',
  titleZh: '早期聊天窗口',
  titleEn: 'Early Chat Window',
  eraZh: '2000年代',
  eraEn: '2000s',
  eraText: '2000年代 · 2000s',
  freezeLocalT: 4,
  accent: '#3C8FA8',
  bar2SpeedFactor: 0.94,
  quantizeFps: 10,
  status: 'stage2-art',
  artVersion: 's17-chat-window-v1',
});

const IDENTITY_CAMERA = Object.freeze({zoom: 1, offsetX: 0, offsetY: 0});

/** The standard flat ground: the composer shelf is a hard, seam-continuous 840. */
function flatGround() {
  return GROUND_Y;
}

/** Identity camera: this section never moves the frame; its shake is in-panel. */
function cameraAt() {
  return IDENTITY_CAMERA;
}

function contextOf(ctx) {
  const source = ctx && typeof ctx === 'object' ? ctx : {};
  const localT = Number.isFinite(source.localT) ? source.localT : 0;
  return {
    localT,
    quantizedLocalT: Number.isFinite(source.quantizedLocalT) ? source.quantizedLocalT : localT,
    localX: Number.isFinite(source.localX) ? source.localX : 750,
    dist: Number.isFinite(source.dist) ? source.dist : 0,
    t: Number.isFinite(source.t) ? source.t : 133 + localT,
  };
}

const scene = {
  id: meta.id,
  slot: meta.slot,
  titleZh: meta.titleZh,
  titleEn: meta.titleEn,
  eraText: meta.eraText,
  freezeLocalT: meta.freezeLocalT,
  overrides: Object.freeze({
    bar2SpeedFactor: meta.bar2SpeedFactor,
    quantizeFps: meta.quantizeFps,
    groundYAt: flatGround,
    cameraAt,
  }),

  drawBackground(g, ctx) {
    const c = contextOf(ctx);
    drawWallpaper(g);
    drawDesktopIcons(g);
    drawWindowFrame(g);
    drawTitleBar(g, c.localT, c.localX);
    drawMenuBar(g, c.localT, c.localX);
    drawToolbar(g, c.localT, c.localX);
    drawContacts(g, c.localT, c.localX);
    drawChatHeader(g, c.localT, c.localX, qOf(c));
    drawMessages(g, c.localT, c.localX, qOf(c));
    drawGifViewer(g, c);
    drawToast(g, c.localT);
    drawComposer(g, c.localT, c.localX);
    drawStatusBar(g, c.localT, qOf(c));
    drawTaskbar(g, qOf(c));

    // a cold 1-frame-ish flash over the shaken chrome, laid under the rider
    const jolt = uiJolt(c.localT, c.localX);
    if (jolt.force > 0.02) {
      fillRect(g, 0, 44, 1500, 796, rgba('#DFF7FF', 0.07 * jolt.force));
    }
    return meta.id;
  },

  drawRider(g, pose, ctx) {
    if (!pose?.bike) return meta.id;
    drawPixelRider(g, pose, contextOf(ctx));
    return meta.id;
  },

  drawForeground(g, ctx) {
    const c = contextOf(ctx);
    drawShelfLip(g);
    drawShakeDust(g, c.localT, c.localX);
    drawCursor(g, c.localT, c.localX);
    return meta.id;
  },

  // ---- optional extras ----
  indexLabel: meta.indexLabel,
  eraZh: meta.eraZh,
  eraEn: meta.eraEn,
  accent: meta.accent,
  status: meta.status,
  artVersion: meta.artVersion,
  meta,
};

export default Object.freeze(scene);
