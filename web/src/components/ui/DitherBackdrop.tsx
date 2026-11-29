import React, { Suspense } from "react";
import type { DitherRgbTuple } from "./Dither";

const LazyDither = React.lazy(() => import("./Dither"));

const CARBON_BG: DitherRgbTuple = [0.008, 0.011, 0.012];
const HERO_WAVE: DitherRgbTuple = [0.055, 0.34, 0.19];
const HERO_ACCENT: DitherRgbTuple = [0.66, 0.9, 0.24];

const DitherBackdropInner: React.FC = () => {
  return (
    <>
      <div
        className="athloniq-dither-layer z-0 transition-opacity duration-500 opacity-85"
        aria-hidden="true"
      >
        <Suspense fallback={null}>
          <LazyDither
            baseColor={CARBON_BG}
            waveColor={HERO_WAVE}
            accentColor={HERO_ACCENT}
            ditherMode="bayer"
            colorNum={6}
            pixelSize={2}
            waveSpeed={0.032}
            waveFrequency={2.3}
            waveAmplitude={0.34}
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
