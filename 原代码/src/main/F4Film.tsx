import React, {useLayoutEffect, useRef} from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {renderFilmFrame} from '../scenes/film.js';

type FilmCanvasProps = {
  t: number;
  showHud: boolean;
  fps: number | null;
  frame: number | null;
  totalFrames: number | null;
  profile: string;
  mode: 'video' | 'still';
};

/**
 * One 1920x1080 canvas, drawn by the pure stage function.
 * The component never keeps state between frames: t is the only input, so frames
 * are reproducible in any render order (CONTRACT-F4 §5).
 */
const FilmCanvas: React.FC<FilmCanvasProps> = ({t, showHud, fps, frame, totalFrames, profile, mode}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx) throw new Error('Canvas 2D unavailable');
    renderFilmFrame(ctx, t, {
      showHud,
      fps,
      frame,
      totalFrames,
      profile,
      mode,
    });
  }, [t, showHud, fps, frame, totalFrames, profile, mode]);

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

export type F4FilmProps = {showHud: boolean; profile?: string};

/** 177.000 s / 10620 frames / 60 fps. t = frame / fps. */
export const F4Film: React.FC<F4FilmProps> = ({showHud, profile = 'standard'}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return (
    <FilmCanvas
      t={frame / fps}
      showHud={showHud}
      fps={fps}
      frame={frame}
      totalFrames={durationInFrames}
      profile={profile}
      mode="video"
    />
  );
};

export type F4SliceProps = {startTime: number; showHud: boolean; profile?: string};

/** Local preview window: t = startTime + frame / fps (slice tools). */
export const F4Slice: React.FC<F4SliceProps> = ({startTime, showHud, profile = 'standard'}) => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();
  return (
    <FilmCanvas
      t={startTime + frame / fps}
      showHud={showHud}
      fps={fps}
      frame={Math.round(startTime * fps) + frame}
      totalFrames={10620}
      profile={profile}
      mode="video"
    />
  );
};

export type F4StillProps = {t: number; showHud: boolean; profile?: string};

/** Deterministic still at an arbitrary film time (evidence / hash checks). */
export const F4Still: React.FC<F4StillProps> = ({t, showHud, profile = 'standard'}) => (
  <FilmCanvas t={t} showHud={showHud} fps={null} frame={null} totalFrames={null} profile={profile} mode="still" />
);
