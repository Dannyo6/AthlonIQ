import React, { Suspense } from "react";
import type { DitherRgbTuple } from "./Dither";

const LazyDither = React.lazy(() => import("./Dither"));

const CARBON_BG: DitherRgbTuple = [0.027, 0.031, 0.035];
const HERO_WAVE: DitherRgbTuple = [0.063, 0.24, 0.165];
const HERO_ACCENT: DitherRgbTuple = [0.42, 0.64, 0.2];

const DitherBackdropInner: React.FC = () => {
  return (
    <>
      <div
        className="athloniq-dither-layer z-0 transition-opacity duration-500 opacity-70"
        aria-hidden="true"
      >
        <Suspense fallback={null}>
          <LazyDither
            baseColor={CARBON_BG}
            waveColor={HERO_WAVE}
            accentColor={HERO_ACCENT}
            ditherMode="bayer"
            colorNum={4}
            pixelSize={2}
            waveSpeed={0.035}
            waveFrequency={2.8}
            waveAmplitude={0.28}
            mouseEffect="reveal"
            mouseRadius={0.28}
            mouseStrength={0.6}
            enableMouseInteraction
            clickRipple
            intro
            dpr={1.5}
          />
        </Suspense>
      </div>
      <div
        className="fixed inset-0 z-0 pointer-events-none auth-dither-vignette"
        aria-hidden="true"
      />
    </>
  );
};

export const DitherBackdrop = React.memo(DitherBackdropInner);
