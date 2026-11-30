import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {solvePose} from '../rig/pose.js';
import {transformPose} from '../rig/transform.js';
import {drawNeutralRider} from '../rig/draw/neutral.js';
import {drawRigDiagnostics} from '../rig/draw/diagnostics.js';
import {createRiderTrack} from '../world/riderTrack.js';
import {renderStage} from '../world/stageRenderer.js';
import {STUDIO, applyRigTransform, drawStudioFrame, drawWheelShadows} from './f2Studio';
import {PELICAN_PANELS} from '../rig/f1Scene.js';

// Uniform-speed track: every S panel at factor 1, so the demo can use any t and
// the pedal phase is exactly 1 rev/s. Still the single F1 worldX / dist source.
const DEMO_TRACK = createRiderTrack({bar2SpeedFactors: {}});

type RigFrameOpts = {
  phase: number;
  dist?: number;
  scale?: number;
  focus?: {x: number; y: number};
  cx?: number;
  cy?: number;
  mode?: 'clean' | 'diag';
  tag?: string | null;
  studio?: boolean;
  groundY?: number;
  diag?: Record<string, unknown>;
};

function paintRig(ctx: CanvasRenderingContext2D, o: RigFrameOpts) {
  const scale = o.scale ?? STUDIO.scale;
  const focus = o.focus ?? STUDIO.focus;
  const cx = o.cx ?? 960;
  const cy = o.cy ?? 540;
  const dist = o.dist ?? o.phase * 176.66666666666666;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (o.studio !== false) {
    drawStudioFrame(ctx, {
      dist,
      scale,
      groundY: o.groundY ?? STUDIO.groundY,
      originX: cx - focus.x * scale,
      tag: o.tag ?? null,
    });
  }
  ctx.save();
  applyRigTransform(ctx, {scale, focus, cx, cy});
  const rigPose = solvePose({dist, pedalPhase: o.phase});
  const pose = transformPose(rigPose, {localX: 0, groundY: 0, slopeAngle: 0, scale: 1});
  drawWheelShadows(ctx, pose);
  drawNeutralRider(ctx, pose, {});
  if (o.mode === 'diag') {
    drawRigDiagnostics(ctx, pose, {scale, ...(o.diag ?? {})});
  }
  ctx.restore();
  return pose;
}

// ---------------------------------------------------------------------------
// Single still
// ---------------------------------------------------------------------------
export type F2RigStillProps = {
  phase: number;
  mode: 'clean' | 'diag';
  scale: number;
  focusX: number;
  focusY: number;
  tag: string | null;
  studio: boolean;
};

export const F2RigStill: React.FC<F2RigStillProps> = (p) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d', {alpha: false});
    if (!ctx) throw new Error('Canvas 2D unavailable');
    paintRig(ctx, {
      phase: p.phase,
      mode: p.mode,
      scale: p.scale,
      focus: {x: p.focusX, y: p.focusY},
      tag: p.tag,
      studio: p.studio,
    });
  }, [p.phase, p.mode, p.scale, p.focusX, p.focusY, p.tag, p.studio]);
  return (
    <AbsoluteFill style={{backgroundColor: '#EFE7DA'}}>
      <canvas ref={ref} width={1920} height={1080} style={{width: '100%', height: '100%', display: 'block'}} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// Ride video
// ---------------------------------------------------------------------------
export type F2RigRideProps = {
  startTime: number;
  timeScale: number;
  mode: 'clean' | 'diag';
  tag: string | null;
};

export const F2RigRide: React.FC<F2RigRideProps> = ({startTime, timeScale, mode, tag}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = startTime + (frame / fps) * timeScale;
  const rider = DEMO_TRACK.riderStateAt(t);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d', {alpha: false});
    if (!ctx) throw new Error('Canvas 2D unavailable');
    paintRig(ctx, {
      phase: rider.pedalPhase,
      dist: rider.dist,
      mode,
      tag,
      diag: {t, fps, frame, totalFrames: durationInFrames, timeScale},
    });
  }, [rider.pedalPhase, rider.dist, mode, tag, t, fps, frame, durationInFrames, timeScale]);
  return (
    <AbsoluteFill style={{backgroundColor: '#EFE7DA'}}>
      <canvas ref={ref} width={1920} height={1080} style={{width: '100%', height: '100%', display: 'block'}} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// 16-phase contact sheet (4x4)
// ---------------------------------------------------------------------------
export type F2Sheet16Props = {
  mode: 'clean' | 'diag';
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  scale: number;
  title: string;
};

function cellBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, groundY: number, k: number) {
  ctx.fillStyle = k % 2 === 0 ? '#FBF7EF' : '#F6F0E5';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(120,106,86,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  ctx.strokeStyle = 'rgba(140,124,102,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, groundY + 0.5);
  ctx.lineTo(w, groundY + 0.5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,124,102,0.25)';
  ctx.lineWidth = 1;
  for (let x = 8; x < w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, groundY + 4);
    ctx.lineTo(x + 0.5, groundY + 10);
    ctx.stroke();
  }
}

export const F2Sheet16: React.FC<F2Sheet16Props> = (p) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d', {alpha: false});
    if (!ctx) throw new Error('Canvas 2D unavailable');
    const W = p.cols * p.cellW;
    const H = p.rows * p.cellH;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0E0F12';
    ctx.fillRect(0, 0, W, H);
    const total = p.cols * p.rows;
    for (let k = 0; k < total; k++) {
      const col = k % p.cols;
      const row = Math.floor(k / p.cols);
      const ox = col * p.cellW;
      const oy = row * p.cellH;
      const phase = k / total;
      const groundY = p.cellH - 34;
      const scale = p.scale;
      const focus = {x: 6, y: -178};
      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, p.cellW, p.cellH);
      ctx.clip();
      ctx.translate(ox, oy);
      cellBackdrop(ctx, p.cellW, p.cellH, groundY, k);
      ctx.save();
      applyRigTransform(ctx, {scale, focus, cx: p.cellW / 2 + 8, cy: groundY - 178 * scale + 0});
      const rigPose = solvePose({dist: phase * 176.66666666666666, pedalPhase: phase});
      const pose = transformPose(rigPose, {localX: 0, groundY: 0, slopeAngle: 0, scale: 1});
      drawNeutralRider(ctx, pose, {});
      if (p.mode === 'diag') {
        drawRigDiagnostics(ctx, pose, {
          scale,
          compact: true,
          cellIndex: k,
          phaseLabel: (phase * 360).toFixed(1),
        });
      }
      ctx.restore();
      // Cell label.
      const deg = Math.round(phase * 3600) / 10;
      ctx.font = '600 17px Consolas, "Cascadia Mono", monospace';
      ctx.fillStyle = 'rgba(58,48,36,0.9)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText('P' + String(k).padStart(2, '0') + ' · ' + deg.toFixed(1) + '°', 12, 26);
      if (p.mode === 'diag') {
        ctx.font = '500 13px Consolas, monospace';
        ctx.fillStyle = 'rgba(58,48,36,0.66)';
        ctx.fillText('crank ' + deg.toFixed(1) + '° / phase ' + phase.toFixed(4), 12, 44);
      }
      ctx.restore();
    }
    // Title strip.
    ctx.save();
    ctx.fillStyle = 'rgba(14,15,18,0.86)';
    ctx.fillRect(0, H - 0, W, 0);
    ctx.restore();
  }, [p.mode, p.cols, p.rows, p.cellW, p.cellH, p.scale]);
  return (
    <AbsoluteFill style={{backgroundColor: '#0E0F12'}}>
      <canvas
        ref={ref}
        width={p.cols * p.cellW}
        height={p.rows * p.cellH}
        style={{width: '100%', height: '100%', display: 'block'}}
      />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// F1 stage integration still
// ---------------------------------------------------------------------------
export type F2StageStillProps = {t: number; showHud: boolean; scenes: 'pelican' | 'mixed'};

export const F2StageStill: React.FC<F2StageStillProps> = ({t, showHud, scenes}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d', {alpha: false});
    if (!ctx) throw new Error('Canvas 2D unavailable');
    const table = scenes === 'pelican' ? PELICAN_PANELS : PELICAN_PANELS.map((s, i) => (i === 1 ? s : s));
    renderStage(ctx, t, {showHud, scenes: table});
  }, [t, showHud, scenes]);
  return (
    <AbsoluteFill style={{backgroundColor: '#0B0C0E'}}>
      <canvas ref={ref} width={1920} height={1080} style={{width: '100%', height: '100%', display: 'block'}} />
    </AbsoluteFill>
  );
};
