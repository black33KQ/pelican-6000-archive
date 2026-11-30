import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {renderStage} from '../world/stageRenderer.js';

type StageCanvasProps = {
  t: number;
  showHud: boolean;
  fps: number | null;
  frame: number | null;
  totalFrames: number | null;
  mode: 'video' | 'still';
};

const StageCanvas: React.FC<StageCanvasProps> = ({t, showHud, fps, frame, totalFrames, mode}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx) throw new Error('Canvas 2D unavailable');
    renderStage(ctx, t, {
      showHud,
      fps: fps ?? 60,
      frame: frame ?? 0,
      totalFrames: totalFrames ?? 0,
      mode,
    });
  }, [t, showHud, fps, frame, totalFrames, mode]);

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

export type F1StageProps = {
  startTime: number;
  showHud: boolean;
};

/** Video composition: t = startTime + frame/fps, pure function of the frame. */
export const F1Stage: React.FC<F1StageProps> = ({startTime, showHud}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  const t = startTime + frame / fps;
  return (
    <StageCanvas
      t={t}
      showHud={showHud}
      fps={fps}
      frame={frame}
      totalFrames={durationInFrames}
      mode="video"
    />
  );
};

export type F1StillProps = {
  t: number;
  showHud: boolean;
};

/** Still composition used for deterministic frame hashes and key frames. */
export const F1Still: React.FC<F1StillProps> = ({t, showHud}) => (
  <StageCanvas t={t} showHud={showHud} fps={null} frame={null} totalFrames={null} mode="still" />
);
