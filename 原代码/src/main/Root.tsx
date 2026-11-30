import React from 'react';
import {Composition, Still} from 'remotion';
import {F1Stage, F1Still} from './F1Stage';
import {F2RigStill, F2RigRide, F2Sheet16, F2StageStill} from './F2Rig';
import {F3Stage, F3Still} from './F3Stage';
import {F4Film, F4Slice, F4Still} from './F4Film';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="F1-Stage-30fps"
        component={F1Stage}
        durationInFrames={180}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{startTime: 8.0, showHud: true}}
      />
      <Composition
        id="F1-Stage-60fps"
        component={F1Stage}
        durationInFrames={360}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{startTime: 8.0, showHud: true}}
      />
      <Still
        id="F1-Frame"
        component={F1Still}
        width={1920}
        height={1080}
        defaultProps={{t: 13, showHud: true}}
      />

      {/* ---------------- F2 rig ---------------- */}
      <Still
        id="F2-Rig-Still"
        component={F2RigStill}
        width={1920}
        height={1080}
        defaultProps={{
          phase: 0,
          mode: 'clean',
          scale: 2.0,
          focusX: 6,
          focusY: -178,
          tag: null,
          studio: true,
        }}
      />
      <Composition
        id="F2-Rig-Ride"
        component={F2RigRide}
        durationInFrames={360}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{startTime: 5.0, timeScale: 1, mode: 'clean', tag: null}}
      />
      <Composition
        id="F2-Rig-Ride-Slow"
        component={F2RigRide}
        durationInFrames={360}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{startTime: 5.0, timeScale: 0.25, mode: 'clean', tag: '0.25\u00d7  \u6162\u653e / SLOW MOTION'}}
      />
      <Still
        id="F2-Sheet16"
        component={F2Sheet16}
        width={3200}
        height={1800}
        defaultProps={{mode: 'clean', cols: 4, rows: 4, cellW: 800, cellH: 450, scale: 1.05, title: 'F2'}}
      />
      <Still
        id="F2-Stage-Still"
        component={F2StageStill}
        width={1920}
        height={1080}
        defaultProps={{t: 8.0, showHud: true, scenes: 'pelican'}}
      />

      {/* ---------------- F3 three-panel cross-frame slice (24 s) ---------------- */}
      <Composition
        id="F3-ThreePanel"
        component={F3Stage}
        durationInFrames={1440}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{showHud: true}}
      />
      <Still
        id="F3-Frame"
        component={F3Still}
        width={1920}
        height={1080}
        defaultProps={{t: 8.0, showHud: true}}
      />

      {/* ---------------- F4 177 s full-film skeleton + slice tools ---------------- */}
      <Composition
        id="F4-Film-177s"
        component={F4Film}
        durationInFrames={10620}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{showHud: true, profile: 'standard'}}
      />
      <Composition
        id="F4-Slice-10s"
        component={F4Slice}
        durationInFrames={600}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{startTime: 4.0, showHud: true, profile: 'standard'}}
      />
      <Still
        id="F4-Frame"
        component={F4Still}
        width={1920}
        height={1080}
        defaultProps={{t: 5.0, showHud: true, profile: 'standard'}}
      />
    </>
  );
};
