/* eslint-disable */
// Delivered by Originkit · stack: nextjs · styling: tailwind
"use client";

import { Button } from "@/components/originkit/ui/hero-37/button";
import type { ActiveTab } from "@/types/task";

function asset(file: string) {
  return `/originkit/hero-37/${file}`;
}

/**
 * Hero copy — Figma 1457:1529 (mobile), 1457:1372 (tablet), 1457:1175 (desktop).
 *
 * A centred column flanked by two waveform plates from `ipad:` up. The plates
 * are laid out as siblings in the same row rather than as absolute decoration,
 * because that is what holds them against the copy as the column re-pitches:
 * Figma's own row is 149.829 + copy + 149.829 on the tablet and 157 + copy + 157
 * on desktop, and the copy is what changes width between them.
 *
 * Type is restated per frame rather than scaled. The headline runs 46 / 58 / 62
 * against tracking -1.38 / -1.74 / -1.86, which is -0.03em at all three — one
 * ratio, so it is written as the ratio and only the size moves.
 */
interface HeroCopyProps {
  onEnterApp?: (tab?: ActiveTab) => void;
  onScrollToSection?: (id: string) => void;
}

export const HeroCopy = ({ onEnterApp, onScrollToSection }: HeroCopyProps) => (
  <div className="flex items-center justify-center">
    <WaveformPlate side="left" />

    <div className="flex shrink-0 flex-col items-center gap-[24.87px] ipad:gap-[30.538px] desktop-sm:gap-[32px]">
      <div className="flex flex-col items-center gap-[10px] text-center text-[#121212] ipad:gap-[12px]">
        <h1 className="font-instrument-serif text-[42px] leading-[1.08] tracking-[-0.03em] text-[#121212] ipad:text-[56px] desktop-sm:text-[62px]">
          Your Life,
          <br />
          Thoughtfully Organized.
        </h1>

        <p className="w-[318px] font-tight text-[15.5px] leading-[1.45] tracking-[-0.02em] text-[#121212]/65 ipad:w-[400px] ipad:text-[17px] desktop-sm:w-[430px] desktop-sm:text-[18px]">
          Capture everyday thoughts, plan your days, build consistent habits,
          and make meaningful progress — all in one personal workspace.
        </p>
      </div>

      <div className="flex items-center gap-[14px] desktop-sm:gap-[16px]">
        <Button onClick={() => onEnterApp?.("dashboard")}>Get Started</Button>
        <Button
          variant="secondary"
          onClick={() => onScrollToSection?.("philosophy")}
        >
          Explore LifeOS
        </Button>
      </div>
    </div>

    <WaveformPlate side="right" />
  </div>
);

/**
 * Figma draws each of these as ~150 stacked 1px vectors ("Fluktuasi Suara")
 * inside an elliptical mask. That is a flattened waveform, not a live one, so it
 * ships as the export — one 45KB SVG a side against 300 nodes in the tree — and
 * the ellipse that masks it is baked into the same file rather than costing a
 * second layer. It is absent from the phone frame entirely.
 */
const WaveformPlate = ({ side }: { side: "left" | "right" }) => (
  <img
    src={asset(`waveform-${side}.svg`)}
    alt=""
    aria-hidden
    className="hidden h-[397px] w-[149.829px] max-w-none shrink-0 ipad:block desktop-sm:h-[416px] desktop-sm:w-[157px]"
  />
);
