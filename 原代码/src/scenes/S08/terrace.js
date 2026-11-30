// S08 · 前景理石露台（骑手真正骑的那一层）与下缘栏墙
//
// 地线 GROUND_Y = 840 就落在这块露台地面上：800 是露台的后缘（栏墙脚下），
// 930 是台前的一级踏步，930–1000 是露台立面（pietra dura 镶金缠枝）。
// 露台是**静态**的：石板缝、镶石、金线一次画完；车轮下的影子由 rider.js 按 pose 画。
import {L, C, SEED} from './palette.js';
import {
  TAU, lerp, fill, fillSmooth, rect, line, segs, polyline, disc, ring, circlePts,
  ellipsePts, leafPts, bloom, rosetteKnot, flecks, atLine,
} from './geo.js';
import {hashUnit} from '../../kit/ink/prng.js';

const W = L.w;

/** 露台地面：错缝理石板 + 栏墙投影 + 踏步边线。 */
function paintFloor(g) {
  const y0 = L.terraceTop;
  const y1 = L.terraceStep;
  rect(g, 0, y0, W, y1 - y0, C.marble, 1);
  // 近处更暖：两条极淡的平涂带
  rect(g, 0, y0, W, 40, C.ivory2, 0.55);
  rect(g, 0, y1 - 34, W, 34, C.ivory3, 0.35);

  // 栏墙的投影（贴着 y0 的一条暗带，越往下越淡）
  rect(g, 0, y0, W, 9, C.inkSoft, 0.16);
  rect(g, 0, y0 + 9, W, 7, C.inkSoft, 0.08);

  // 错缝石板：横向 5 道，纵向每道的缝错开
  const rows = [y0 + 16, y0 + 34, y0 + 56, y0 + 82, y0 + 110];
  const joints = [];
  for (let r = 0; r < rows.length; r++) {
    const y = rows[r];
    line(g, 0, y, W, y, 0.55, C.marbleSh, 0.6);
  }
  line(g, 0, y1 - 2, W, y1 - 2, 1.0, C.inkSoft, 0.55);
  for (let r = 0; r <= rows.length; r++) {
    const ya = r === 0 ? y0 : rows[r - 1];
    const yb = r === rows.length ? y1 : rows[r];
    const shift = (r % 2) * 47;
    const step = 94;
    for (let x = shift; x < W; x += step) {
      joints.push([x, ya, x, yb]);
    }
  }
  segs(g, joints, 0.55, C.marbleSh, 0.75);
  segs(g, joints.map(([a, b, c, d]) => [a + 0.8, b, c + 0.8, d]), 0.35, C.gold, 0.28);

  // 石板上的浅色斑（理石纹）
  for (let i = 0; i < 40; i++) {
    const x = hashUnit(SEED.terrace, i, 1) * W;
    const y = lerp(y0 + 4, y1 - 4, hashUnit(SEED.terrace, i, 2));
    const rx = 8 + hashUnit(SEED.terrace, i, 3) * 26;
    const ry = 2 + hashUnit(SEED.terrace, i, 4) * 4;
    fill(g, ellipsePts(x, y, rx, ry, 0, 12), C.marbleS, 0.35);
  }

  // 台前踏步线（金 + 暗）
  line(g, 0, y1 - 7, W, y1 - 7, 0.9, C.gold, 0.5);
  line(g, 0, y1 - 5.6, W, y1 - 5.6, 0.5, C.inkSoft, 0.35);

  // ---- 露台地面的两块大镶石圆徽（pietra dura medallion）----
  for (const mx of [482, 1012]) {
    const my = 868;
    // 外圈：墨线 + 金线
    ring(g, mx, my, 40, 1.2, C.inkSoft, 0.7, 40);
    ring(g, mx, my, 38, 1.4, C.gold, 0.9, 40);
    // 八芒星
    const star = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + Math.PI / 16;
      const rr = i % 2 === 0 ? 30 : 21;
      star.push({x: mx + Math.cos(a) * rr, y: my + Math.sin(a) * rr * 0.94});
    }
    fill(g, star, C.lapisD, 0.75);
    polyline(g, star, 0.7, C.gold, 0.9, true);
    // 星内的莲花
    bloom(g, mx, my, 13, 8, C.verm, C.gold, 0.9, 0.2);
    bloom(g, mx, my, 7.5, 8, C.peacock, C.goldL, 0.9, 0.6);
    disc(g, mx, my, 2.8, C.goldPale, 0.95);
    // 圆徽与星之间的小三角（八个）
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8;
      const p0 = {x: mx + Math.cos(a - 0.13) * 32, y: my + Math.sin(a - 0.13) * 30};
      const p1 = {x: mx + Math.cos(a + 0.13) * 32, y: my + Math.sin(a + 0.13) * 30};
      fill(g, [p0, {x: mx + Math.cos(a) * 37, y: my + Math.sin(a) * 34.6}, p1], C.verm, 0.55);
    }
  }
  // 台前的镶石边带（一排小三角 + 双金线）
  const by0 = 906;
  const by1 = 928;
  rect(g, 0, by0, W, by1 - by0, C.ivory, 0.9);
  line(g, 0, by0, W, by0, 1.2, C.gold, 0.85);
  line(g, 0, by1 - 1, W, by1 - 1, 1.2, C.gold, 0.85);
  for (let x = 0, i = 0; x < W; x += 18, i++) {
    const up = i % 2 === 0;
    fill(g, [
      {x, y: up ? by1 - 3 : by0 + 3},
      {x: x + 9, y: up ? by0 + 3 : by1 - 3},
      {x: x + 18, y: up ? by1 - 3 : by0 + 3},
    ], i % 4 === 0 ? C.verm : C.lapis, 0.42);
  }
}

function paintParapet(g) {
  const y0 = L.terraceStep;
  const y1 = L.parapetBottom;
  const h = y1 - y0;
  // 顶部一级檐（踏步立面）
  rect(g, 0, y0, W, 7, C.ivory, 1);
  line(g, 0, y0, W, y0, 1.6, C.gold, 0.95);
  line(g, 0, y0 + 7, W, y0 + 7, 1.0, C.inkSoft, 0.7);
  // 立面地
  rect(g, 0, y0 + 7, W, h - 7, C.ivory2, 1);
  rect(g, 0, y0 + 7, W, 6, C.marbleS, 0.5);
  rect(g, 0, y1 - 8, W, 8, C.marbleS, 0.55);

  // 镶石：一排金缠枝 + 彩色花（pietra dura）
  const vineY = y0 + (h - 7) * 0.5 + 4;
  const spine = [];
  const lambda = 210;
  for (let x = -20; x <= W + 20; x += 10) {
    spine.push({x, y: vineY + Math.sin((x / lambda) * TAU) * 7});
  }
  polyline(g, spine, 1.5, C.gold, 0.9);
  const stemCount = 14;
  for (let i = 0; i < stemCount; i++) {
    const t = (i + 0.5) / stemCount;
    const p = atLine(spine, t);
    const side = i % 2 ? 1 : -1;
    const len = 12 + hashUnit(SEED.parapet, i, 1) * 5;
    const tip = {x: p.x + side * len * 0.9, y: p.y + side * len * 0.55};
    const leaf = leafPts(p, tip, 4.2, 0.3);
    fill(g, leaf, C.gold, 0.85);
    polyline(g, leaf, 0.5, C.goldDeep, 0.6, true);
  }
  // 花：三种色轮流
  const cols = [C.verm, C.lapis, C.peacock];
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7;
    const p = atLine(spine, t);
    const up = i % 2 ? -1 : 1;
    bloom(g, p.x, p.y + up * 13, 7.4, 6, cols[i % 3], C.gold, 0.92, i * 0.4);
    disc(g, p.x, p.y + up * 13, 1.6, C.goldPale, 0.9);
    line(g, p.x, p.y, p.x, p.y + up * 13, 0.7, C.gold, 0.7);
  }
  // 上下两条金线 + 一条朱砂线
  line(g, 0, y0 + 15, W, y0 + 15, 0.9, C.gold, 0.75);
  line(g, 0, y0 + 17, W, y0 + 17, 0.5, C.goldPale, 0.5);
  line(g, 0, y1 - 11, W, y1 - 11, 1.2, C.gold, 0.85);
  line(g, 0, y1 - 9, W, y1 - 9, 0.6, C.verm, 0.45);
  // 竖向的分段缝（跟金缠枝形成网格）
  for (let x = 30; x < W; x += 60) {
    line(g, x, y0 + 18, x, y1 - 12, 0.4, C.marbleSh, 0.35);
  }
  // 收口：最下一条墨线
  rect(g, 0, y1 - 3, W, 3, C.inkSoft, 0.55);
}

export function paintTerrace(g) {
  paintFloor(g);
  paintParapet(g);
}

export default paintTerrace;
