/* eslint-disable */
"use client";

import React, { useRef, useState } from "react";
import { Check, Flame, Sparkles, Target } from "lucide-react";

interface FloatingLifeObjectProps {
  label: string;
  baseRotateDeg?: number;
  className?: string;
  children: React.ReactNode;
}

let zLayerCounter = 21;
function getNextLayerZ(): number {
  zLayerCounter += 1;
  if (zLayerCounter > 29) zLayerCounter = 21;
  return zLayerCounter;
}

/**
 * Lightweight, zero-WebGL interactive 3D floating miniature object.
 * Supports pointer hover tilt, mouse & touch dragging with velocity-based 3D depth,
 * and a spring-like return to its original resting spot on release.
 */
export const FloatingLifeObject: React.FC<FloatingLifeObjectProps> = ({
  label,
  baseRotateDeg = 0,
  className = "",
  children,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<{
    px: number;
    py: number;
    dx: number;
    dy: number;
    pointerId: number;
  } | null>(null);

  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [layerZ, setLayerZ] = useState<number | undefined>(undefined);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setLayerZ(getNextLayerZ());
    dragStartRef.current = {
      px: e.clientX,
      py: e.clientY,
      dx: offset.x,
      dy: offset.y,
      pointerId: e.pointerId,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (start && start.pointerId === e.pointerId) {
      const nextX = start.dx + (e.clientX - start.px);
      const nextY = start.dy + (e.clientY - start.py);
      const rx = Math.max(-14, Math.min(14, -(nextY - offset.y) * 0.9));
      const ry = Math.max(-14, Math.min(14, (nextX - offset.x) * 0.9));
      setOffset({ x: nextX, y: nextY });
      setTilt({ rx, ry });
      return;
    }

    if (e.pointerType === "mouse" && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
      setTilt({ rx: -ny * 9, ry: nx * 9 });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current?.pointerId === e.pointerId) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
      dragStartRef.current = null;
      setIsDragging(false);
      // Stay placed where the user dropped it; settle tilt smoothly
      setTilt({ rx: 0, ry: 0 });
    }
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    if (!isDragging) {
      setTilt({ rx: 0, ry: 0 });
    }
  };

  const scale = isDragging ? 1.07 : isHovered ? 1.03 : 1;
  const floatDuration = `${(4.8 + (Math.abs(baseRotateDeg) % 5) * 0.45).toFixed(2)}s`;
  const floatDelay = `${-((Math.abs(baseRotateDeg) * 0.37) % 4).toFixed(2)}s`;
  const shadow = isDragging
    ? "0 24px 44px -10px rgba(31, 25, 46, 0.28), 0 10px 18px -8px rgba(31, 25, 46, 0.16)"
    : isHovered
      ? "0 18px 34px -10px rgba(31, 25, 46, 0.2), 0 6px 12px -6px rgba(31, 25, 46, 0.12)"
      : "0 12px 26px -10px rgba(31, 25, 46, 0.16), 0 4px 10px -6px rgba(31, 25, 46, 0.1)";

  return (
    <div
      ref={ref}
      role="img"
      aria-label={`${label} (draggable LifeOS preview)`}
      tabIndex={0}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={handlePointerLeave}
      onDoubleClick={() => {
        setOffset({ x: 0, y: 0 });
        setTilt({ rx: 0, ry: 0 });
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setTilt({ rx: -8, ry: 8 });
          setTimeout(() => setTilt({ rx: 0, ry: 0 }), 350);
        }
      }}
      className={`select-none touch-none cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7C3AED] motion-reduce:transform-none ${className}`}
      style={{
        zIndex: isDragging ? 29 : layerZ,
        transform: `perspective(820px) translate3d(${offset.x}px, ${offset.y}px, 0) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) rotateZ(${baseRotateDeg}deg) scale(${scale})`,
        transition: isDragging
          ? "none"
          : "transform 380ms cubic-bezier(0.22, 1.28, 0.36, 1)",
        transformStyle: "preserve-3d",
      }}
    >
      <div
        className={`lifeos-float-bob ${isDragging ? "is-paused" : ""}`}
        style={
          {
            "--float-dur": floatDuration,
            "--float-delay": floatDelay,
            borderRadius: 16,
            boxShadow: shadow,
            transition: isDragging ? "box-shadow 120ms ease" : "box-shadow 320ms ease",
          } as React.CSSProperties
        }
      >
        {children}
      </div>
    </div>
  );
};

/* 1. Sticky Note — Warm pastel cream/yellow paper with handwritten-style note */
export const StickyNoteObject: React.FC = () => (
  <div className="w-[126px] rounded-[16px] border border-[#E5D38A]/80 bg-gradient-to-br from-[#FFF9DC] to-[#FCEFA9] p-3 text-[#2B2418] ipad:w-[148px] ipad:p-3.5">
    <div className="mb-1.5 flex items-center justify-between">
      <span className="h-2 w-6 rounded-full bg-[#E6C756]/55" />
      <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[#8C7016]">
        Note
      </span>
    </div>
    <p className="font-covered text-[16px] leading-[1.15] text-[#2D2514] ipad:text-[18px]">
      Buy fresh fruit &amp; sketch tomorrow&apos;s plan
    </p>
  </div>
);

/* 2. Calendar — Miniature monthly calendar with highlighted date */
export const CalendarObject: React.FC = () => {
  const days = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21];
  return (
    <div className="w-[128px] rounded-[16px] border border-[#DDD5F3] bg-[#FFFFFF] p-2.5 text-[#1F192E] ipad:w-[146px] ipad:p-3">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[10px] font-extrabold tracking-wide text-[#6D28D9]">
          DEC 2026
        </span>
        <span className="rounded-full bg-[#F2ECFC] px-1.5 py-0.5 text-[9px] font-bold text-[#6D28D9]">
          Today
        </span>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[9px] font-semibold text-[#6E667E]">
        {days.map((d) => (
          <span
            key={d}
            className={`flex h-4 w-4 items-center justify-center rounded-full ${d === 14
              ? "bg-[#7C3AED] font-bold text-white"
              : "text-[#3D3552]"
              }`}
          >
            {d}
          </span>
        ))}
      </div>
    </div>
  );
};

/* 3. Daily Tasks — Floating mini checklist with completed items */
export const DailyTasksObject: React.FC = () => (
  <div className="w-[138px] rounded-[16px] border border-[#EAE2DB] bg-[#FFFDF9] p-2.5 text-[#1F192E] ipad:w-[158px] ipad:p-3">
    <div className="mb-2 flex items-center justify-between">
      <span className="text-[10px] font-bold uppercase tracking-wider text-[#D97706]">
        Daily Tasks
      </span>
      <span className="text-[10px] font-bold text-[#5D5472]">2/3</span>
    </div>
    <div className="flex flex-col gap-1.5 text-[11px]">
      <div className="flex items-center gap-1.5 text-[#7D748E] line-through">
        <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded bg-[#2E8B57] text-white">
          <Check size={9} strokeWidth={3} />
        </span>
        <span className="truncate">Morning review</span>
      </div>
      <div className="flex items-center gap-1.5 text-[#7D748E] line-through">
        <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded bg-[#2E8B57] text-white">
          <Check size={9} strokeWidth={3} />
        </span>
        <span className="truncate">Draft study notes</span>
      </div>
      <div className="flex items-center gap-1.5 font-medium text-[#1F192E]">
        <span className="h-3.5 w-3.5 shrink-0 rounded border border-[#C9BFC9] bg-white" />
        <span className="truncate">Evening walk</span>
      </div>
    </div>
  </div>
);

/* 4. Habits — Small habit-tracking tile with 7-day completion dots */
export const HabitsObject: React.FC = () => {
  const dots = [true, true, true, false, true, true, true];
  return (
    <div className="w-[136px] rounded-[16px] border border-[#D4E9D8] bg-[#F5FBF6] p-2.5 text-[#1F192E] ipad:w-[156px] ipad:p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#1F5E38]">
          <Flame size={11} className="text-[#E06A3E]" /> Reading
        </span>
        <span className="text-[10px] font-bold text-[#2E8B57]">6/7</span>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {dots.map((done, idx) => (
          <span
            key={idx}
            className={`flex h-4 w-4 items-center justify-center rounded-[5px] ${done
              ? "bg-[#2E8B57] text-white"
              : "border border-[#CBE0CF] bg-white"
              }`}
          >
            {done && <Check size={9} strokeWidth={3} />}
          </span>
        ))}
      </div>
    </div>
  );
};

/* 5. Goals / Journeys — Miniature goal-progress card */
export const GoalsObject: React.FC = () => (
  <div className="w-[126px] rounded-[16px] border border-[#DDD4F6] bg-[#F7F4FE] p-2.5 text-[#1F192E] ipad:w-[150px] ipad:p-3">
    <div className="mb-1.5 flex items-center justify-between">
      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#5B21B6]">
        <Target size={11} /> Goal
      </span>
      <span className="text-[10px] font-extrabold text-[#6D28D9]">68%</span>
    </div>
    <div className="mb-2 text-[11.5px] font-bold leading-tight text-[#1F192E]">
      Launch Portfolio
    </div>
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6DDFB]">
      <div className="h-full w-[68%] rounded-full bg-[#7C3AED]" />
    </div>
  </div>
);

/* 6. Daily Planner — Compact time-block schedule */
export const DailyPlannerObject: React.FC = () => (
  <div className="w-[124px] rounded-[16px] border border-[#F5DFD6] bg-[#FFF8F5] p-2.5 text-[#1F192E] ipad:w-[146px] ipad:p-3">
    <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#C24830]">
      Planner
    </div>
    <div className="flex flex-col gap-1 text-[10px]">
      <div className="rounded-md bg-[#FBE8D9] px-1.5 py-1 font-semibold text-[#7C2D12]">
        09:00 · Deep Focus
      </div>
      <div className="rounded-md bg-white px-1.5 py-1 font-medium text-[#5D5472] border border-[#EFE2DC]">
        15:30 · Workout
      </div>
    </div>
  </div>
);

/* 7. Reflection — Small journal or mood-reflection card */
export const ReflectionObject: React.FC = () => (
  <div className="w-[124px] rounded-[16px] border border-[#F3D8E3] bg-[#FDF5F8] p-2.5 text-[#1F192E] ipad:w-[146px] ipad:p-3">
    <div className="mb-1 flex items-center justify-between">
      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#9D174D]">
        <Sparkles size={10} /> Reflection
      </span>
    </div>
    <p className="text-[10.5px] font-semibold leading-snug text-[#4A2535]">
      Calm &amp; steady progress today.
    </p>
  </div>
);
