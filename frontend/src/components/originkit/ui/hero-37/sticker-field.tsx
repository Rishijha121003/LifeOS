/* eslint-disable */
"use client";

import {
  CalendarObject,
  DailyTasksObject,
  FloatingLifeObject,
  HabitsObject,
  StickyNoteObject,
} from "@/components/originkit/ui/hero-37/floating-life-object";

/**
 * Four loose interactive 3D LifeOS objects positioned around the perimeter of
 * the hero copy so they never cover the headline or CTA buttons on mobile,
 * tablet, or desktop. The remaining three objects live inside the bottom folder.
 */
export const StickerField = () => (
  <>
    {/* 1. Sticky Note — Top Left */}
    <FloatingLifeObject
      label="Sticky Note"
      baseRotateDeg={-9}
      className="absolute left-[3%] top-[68px] z-20 ipad:left-[6%] ipad:top-[105px] desktop-sm:left-[12%] desktop-sm:top-[132px]"
    >
      <StickyNoteObject />
    </FloatingLifeObject>

    {/* 2. Calendar — Top Right */}
    <FloatingLifeObject
      label="Monthly Calendar"
      baseRotateDeg={10}
      className="absolute right-[3%] top-[64px] z-20 ipad:right-[6%] ipad:top-[96px] desktop-sm:right-[11.5%] desktop-sm:top-[116px]"
    >
      <CalendarObject />
    </FloatingLifeObject>

    {/* 3. Daily Tasks — Mid Left (below CTAs on mobile, left flank on desktop) */}
    <FloatingLifeObject
      label="Daily Tasks Checklist"
      baseRotateDeg={-7}
      className="absolute left-[3%] top-[478px] z-20 ipad:left-[5%] ipad:top-[585px] desktop-sm:left-[11%] desktop-sm:top-[448px]"
    >
      <DailyTasksObject />
    </FloatingLifeObject>

    {/* 4. Habits — Mid Right (pointed to by Drag me) */}
    <FloatingLifeObject
      label="Habit Consistency Tile"
      baseRotateDeg={8}
      className="absolute right-[3%] top-[486px] z-20 ipad:right-[5%] ipad:top-[595px] desktop-sm:right-[10.5%] desktop-sm:top-[446px]"
    >
      <HabitsObject />
    </FloatingLifeObject>
  </>
);
