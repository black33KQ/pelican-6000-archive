// S01 · 低矮岩脊与岩台地面。
//
// groundYAt 与舞台读取的是同一个函数：背景岩台、砂土带、人物脚底、蹄印
// 全部由它派生，才能在接缝区严格回到 840。中部只有 12 单位的低矮岩脊，
// 端点一阶导为 0，值域 [828,840]，远在 [200,960] 内。
import {GROUND_Y, PANEL_HEIGHT, PANEL_WIDTH} from '../../kit/constants.js';
import {ROCK, PIG, SEED} from './palette.js';
import {TAU, brushLine, brushStroke, clamp01, daub, dot, smoothClosed, withPaint} from './brushes.js';
import {hashSigned, hashUnit} from '../../kit/prng.js';

export const RISE_START = 560;
export const RISE_END = 1080;
export const RISE = 12;

/** 舞台运行时地形：接缝区严格 840，中段一条低矮岩脊。 */
export function groundYAt(x) {
  if (!(x > RISE_START && x < RISE_END)) return GROUND_Y;
  const u = (x - RISE_START) / (RISE_END - RISE_START);
  return GROUND_Y - RISE * Math.sin(Math.PI * u) ** 2;
}

/** 采样点（绘制岩台用）。 */
export function groundPoints(from = -40, to = PANEL_WIDTH + 40, step = 10) {
  const pts = [];
  for (let x = from; x <= to + 1e-9; x += step) pts.push({x, y: groundYAt(x)});
  return pts;
}

/**
 * 静态岩台：岩面下缘的砂土带 + 深色接地线 + 碎石 + 旧蹄印。
 * 只画到地线以下，不遮挡骑手；在左右接缝区保持低矮、平坦。
 */
export function drawLedge(g, ctx) {
  const gy = typeof ctx?.groundYAt === 'function' ? ctx.groundYAt : groundYAt;
  const pts = [];
  for (let x = -30; x <= PANEL_WIDTH + 30; x += 10) pts.push({x, y: gy(x)});

  // 1) 砂土台：上亮下暗，像被夕阳晒暖的岩台面。
  const grad = g.createLinearGradient(0, GROUND_Y - 8, 0, PANEL_HEIGHT);
  grad.addColorStop(0, 'rgba(232,202,155,0.62)');
  grad.addColorStop(0.08, 'rgba(214,178,130,0.52)');
  grad.addColorStop(0.38, 'rgba(182,140,98,0.44)');
  grad.addColorStop(0.78, 'rgba(120,84,58,0.44)');
  grad.addColorStop(1, 'rgba(78,52,36,0.56)');
  g.save();
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y - 2);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y - 2);
  g.lineTo(PANEL_WIDTH + 30, PANEL_HEIGHT + 10);
  g.lineTo(-30, PANEL_HEIGHT + 10);
  g.closePath();
  g.fillStyle = grad;
  g.fill();
  g.restore();

  // 2) 台面上缘：一条浅色的砂脊 + 一条深色的接地线。
  withPaint(g, {color: ROCK.crackHigh, alpha: 0.36, blend: 'source-over'}, (c) => {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y - 2.6);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y - 2.6);
    c.lineWidth = 2.2;
    c.stroke();
  });
  withPaint(g, {color: ROCK.shadow, alpha: 0.66, blend: 'multiply'}, (c) => {
    c.beginPath();
    c.moveTo(pts[0].x, pts[0].y + 2.2);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y + 2.2);
    c.lineWidth = 4.4;
    c.lineJoin = 'round';
    c.stroke();
  });

  // 3) 砂面颗粒：贴着地线的细砂（大量小点，形成"可见的砂"）。
  for (let i = 0; i < 260; i++) {
    const x = -10 + hashUnit(SEED.ground + '/sandx', i, 1) * (PANEL_WIDTH + 20);
    const depth = hashUnit(SEED.ground + '/sandd', i, 2);
    const y = gy(x) + 3 + depth * depth * 82;
    const r = 0.45 + hashUnit(SEED.ground + '/sandr', i, 3) * (1.1 + depth * 1.4);
    dot(g, x, y, r, i % 4 === 0 ? ROCK.quartz : i % 3 === 0 ? ROCK.sandDark : ROCK.dust,
      0.12 + depth * 0.16, i % 4 === 0 ? 'source-over' : 'multiply');
  }

  // 4) 旧蹄印：牛群走过留下的一列浅坑。
  for (let i = 0; i < 18; i++) {
    const x = 60 + i * 74 + hashSigned(SEED.ground + '/hoofx', i, 1) * 14;
    if (x > 660) continue;
    const y = gy(x) + 6 + (i % 2) * 4;
    daub(g, x, y, 3.4, 1.9, -0.2, SEED.ground + '/hoof' + i, {
      color: PIG.umber, alpha: 0.2, blend: 'multiply', wobble: 0.28,
    });
    dot(g, x - 1, y - 1, 1.0, ROCK.crackHigh, 0.12, 'source-over');
  }

  // 5) 碎石：越靠下越大、越暗。
  for (let i = 0; i < 52; i++) {
    const x = 8 + hashUnit(SEED.ground + '/stonex', i, 1) * (PANEL_WIDTH - 16);
    const depth = hashUnit(SEED.ground + '/stoned', i, 2);
    const y = gy(x) + 12 + depth * (PANEL_HEIGHT - GROUND_Y - 24);
    const r = 1.2 + depth * 6.0 + hashUnit(SEED.ground + '/stoner', i, 3) * 2.4;
    daub(g, x, y, r, r * (0.4 + hashUnit(SEED.ground + '/stoner2', i, 4) * 0.28),
      hashSigned(SEED.ground + '/stonerot', i, 5) * 0.5, SEED.ground + '/stone' + i, {
        color: i % 5 === 0 ? ROCK.quartz : i % 3 === 0 ? ROCK.crackHigh : ROCK.pit,
        alpha: 0.16 + depth * 0.3, blend: i % 5 === 0 ? 'source-over' : 'multiply', wobble: 0.34,
      });
    if (i % 5 === 0) dot(g, x - r * 0.3, y - r * 0.3, r * 0.34, ROCK.crackHigh, 0.3, 'source-over');
  }

  // 6) 几块大一点的近景岩块（只压 900 以下，不碰骑手）。
  for (let i = 0; i < 7; i++) {
    const x = 60 + i * 210 + hashSigned(SEED.ground + '/bigx', i, 1) * 46;
    const y = 918 + hashSigned(SEED.ground + '/bigy', i, 2) * 22;
    const rx = 18 + hashUnit(SEED.ground + '/bigr', i, 3) * 26;
    withPaint(g, {color: i % 2 ? ROCK.pit : ROCK.shadow, alpha: 0.2, blend: 'multiply'}, (c) => {
      c.beginPath();
      c.ellipse(x, y, rx, rx * 0.34, hashSigned(SEED.ground + '/bigrot', i, 4) * 0.3, 0, TAU);
      c.fill();
    });
    dot(g, x - rx * 0.3, y - rx * 0.16, rx * 0.16, ROCK.crackHigh, 0.22, 'source-over');
  }

  // 7) 近景底沿：一块更暗的岩唇，避免画面在 1000 处突然断掉。
  const bottom = [];
  for (let x = -20; x <= PANEL_WIDTH + 20; x += 28) {
    bottom.push({x, y: 958 - Math.sin(x / 137) * 4 - Math.sin(x / 57) * 2});
  }
  g.save();
  g.beginPath();
  g.moveTo(bottom[0].x, bottom[0].y);
  for (let i = 1; i < bottom.length; i++) g.lineTo(bottom[i].x, bottom[i].y);
  g.lineTo(PANEL_WIDTH + 20, PANEL_HEIGHT + 10);
  g.lineTo(-20, PANEL_HEIGHT + 10);
  g.closePath();
  g.fillStyle = 'rgba(54,36,24,0.36)';
  g.fill();
  g.restore();

  // 8) 稀疏干草：只在最底沿，低矮，不进接缝区高前景。
  for (let i = 0; i < 11; i++) {
    const x = 36 + i * 140 + hashSigned(SEED.ground + '/grassx', i, 1) * 26;
    const base = 964 + hashSigned(SEED.ground + '/grassy', i, 2) * 6;
    for (let k = 0; k < 4; k++) {
      const sway = hashSigned(SEED.ground + '/grasss', i * 7 + k, 3) * 0.5;
      brushLine(g, {x, y: base}, {x: x + Math.sin(sway) * 14 + (k - 1.5) * 3, y: base - 12 - hashUnit(SEED.ground + '/grassh', i * 7 + k, 4) * 16}, {
        w0: 1.5, w1: 0.5, color: PIG.umber, alpha: 0.34, blend: 'multiply', seed: 'grass/' + i + '/' + k, jitter: 0.4,
      });
    }
  }
}

export default {groundYAt, groundPoints, drawLedge, RISE_START, RISE_END, RISE};