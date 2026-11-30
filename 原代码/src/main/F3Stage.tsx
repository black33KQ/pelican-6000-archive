import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {renderF3Frame} from '../world/f3/stage.js';

type F3CanvasProps = {
  t: number;
  showHud: boolean;
  fps: number | null;
  frame: number | null;
  totalFrames: number | null;
};

const F3Canvas: React.FC<F3CanvasProps> = ({t, showHud, fps, frame, totalFrames}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx) throw new Error('Canvas 2D unavailable');
    renderF3Frame(ctx, t, {
      showHud,
      fps: fps ?? 60,
      frame: frame ?? Math.round(t * 60),
      totalFrames: totalFrames ?? 1080,
    });
  }, [t, showHud, fps, frame, totalFrames]);

  return (
    <AbsoluteFill style={{backgroundColor: '#0B0C0E'}}>
      <canvas
        ref={canvasRef}
        width={1920}
        height={1080}
        style={{width: '100%', height: '100%', display: 'block'}}
      />
    </AbsoluteFill>
  );
};

export type F3StageProps = {showHud: boolean};

/** 18.000 s / 1080 frames / 60 fps: t = frame / fps, a pure function of the frame. */
export const F3Stage: React.FC<F3StageProps> = ({showHud}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return (
    <F3Canvas
      t={frame / fps}
      showHud={showHud}
      fps={fps}
      frame={frame}
      totalFrames={durationInFrames}
    />
  );
};

export type F3StillProps = {t: number; showHud: boolean};

/** Deterministic still at an arbitrary F3 time (evidence / hash checks). */
export const F3Still: React.FC<F3StillProps> = ({t, showHud}) => (
  <F3Canvas t={t} showHud={showHud} fps={null} frame={null} totalFrames={null} />
);
