/* eslint-disable */
// Delivered by Originkit · stack: nextjs · styling: tailwind
"use client";

import { Backdrop } from "@/components/originkit/ui/hero-19/backdrop";
import { LogoMarquee } from "@/components/originkit/ui/hero-19/logo-marquee";
import { Orb } from "@/components/originkit/ui/hero-19/orb";
import { RecommendationCard } from "@/components/originkit/ui/hero-19/recommendation-card";
import type { ActiveTab } from "@/types/task";

/** Public asset under /sections/hero-19/assets */
function asset(file: string) {
  return `/originkit/hero-19/${file}`;
}

/** Desktop pill nav links mapped to LandingView sections */
const NAV_LINKS: { label: string; target: string }[] = [
  { label: "Philosophy", target: "philosophy" },
  { label: "Workspace", target: "workspace" },
  { label: "Daily Flow", target: "daily-flow" },
  { label: "Growth", target: "growth" },
];

/** Feathers the hand's top and base into the backdrop. */
const HAND_MASK =
  "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.35) 7%, #000 20%, #000 86%, rgba(0,0,0,0.5) 95%, transparent 100%)";

/** Radial sheen Figma bakes into the pill nav's fill. */
const PILL_SHEEN =
  "radial-gradient(120% 100% at 0% 50%, rgba(255,255,255,0.1) 0%, rgba(255,255,255,0) 100%), linear-gradient(90deg, rgba(0,0,0,0.1) 0%, rgba(0,0,0,0.1) 100%)";

export interface Section26HeroProps {
  onEnterApp?: (tab?: ActiveTab) => void;
  onScrollToSection?: (id: string) => void;
}

export const Section26Hero = ({ onEnterApp, onScrollToSection }: Section26HeroProps) => (
  <section
    aria-label="Introduction"
    className="relative min-h-dvh w-full overflow-hidden bg-black"
  >
    {/* Background runs edge to edge; only the composition below is capped */}
    <Backdrop />

    {/* Overlay wash across the bottom — full-bleed like the backdrop, so its
        edges never draw a box inside the capped stage. Evens out where the
        backdrop layers meet so their seams stop reading as a band. */}
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[38%] bg-linear-to-b from-transparent via-black/25 to-black/60 mix-blend-overlay"
    />

    {/* Smooth fade-out to pure #000 at the very bottom so there is no hard orange-to-black seam */}
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 bottom-0 z-25 h-[200px] bg-linear-to-b from-transparent via-black/65 to-black"
    />

    {/* 402x874 stage — every layer is positioned against these coordinates */}
    <div className="relative h-[874px] overflow-hidden ipad:h-[1133px] desktop-sm:h-dvh desktop-sm:min-h-[840px] ultrawide:mx-auto ultrawide:h-[1080px] ultrawide:max-w-[1920px]">
      {/* Nav */}
      <nav className="absolute top-0 left-0 z-20 flex w-full items-center justify-between p-4 ipad:px-12 ipad:py-8 desktop-sm:px-25 desktop-sm:py-[52px]">
        <a
          href="#main-content"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="flex items-center gap-2"
        >
          <span
            className="block size-[22px] shrink-0 overflow-hidden"
            style={{
              maskImage: `url(${asset("logo-mask.svg")})`,
              WebkitMaskImage: `url(${asset("logo-mask.svg")})`,
              maskSize: "22px 22px",
              WebkitMaskSize: "22px 22px",
              maskRepeat: "no-repeat",
              WebkitMaskRepeat: "no-repeat",
            }}
          >
            <img
              src={asset("logo-mark.svg")}
              alt=""
              className="block size-full max-w-none"
            />
          </span>
          <span className="font-sans text-[20px] leading-[25.5px] font-semibold tracking-[-0.4px] whitespace-nowrap text-white">
            LifeOS
          </span>
        </a>

        {/* desktop pill nav */}
        <ul
          className="absolute left-1/2 hidden -translate-x-1/2 items-center rounded-[12px] border border-solid border-white/10 p-2 desktop-sm:flex"
          style={{ backgroundImage: PILL_SHEEN }}
        >
          {NAV_LINKS.map((link, index) => (
            <li key={link.target}>
              <a
                href={`#${link.target}`}
                onClick={(e) => {
                  if (onScrollToSection) {
                    e.preventDefault();
                    onScrollToSection(link.target);
                  }
                }}
                className={`flex items-center justify-center rounded-lg px-4 py-2 font-tight text-[12px] whitespace-nowrap text-white transition-colors duration-200 ease-out ${
                  index === 0 ? "bg-black/30" : ""
                } [@media(hover:hover)]:hover:bg-black/20`}
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        {/* desktop actions */}
        <div className="hidden items-center justify-end gap-4 desktop-sm:flex">
          <button
            type="button"
            onClick={() => onEnterApp?.("dashboard")}
            className="flex cursor-pointer items-center justify-center rounded-full border border-solid border-[#2f2f2f] bg-white/[0.02] px-6 py-3 font-tight text-[17px] tracking-[-0.34px] whitespace-nowrap text-white transition-colors duration-200 ease-out [@media(hover:hover)]:hover:bg-white/10"
          >
            Open LifeOS
          </button>
          <button
            type="button"
            onClick={() => onEnterApp?.("dashboard")}
            className="flex cursor-pointer items-center justify-center rounded-full bg-white px-6 py-3 font-tight text-[17px] font-medium tracking-[-0.34px] whitespace-nowrap text-[#121212] transition-opacity duration-200 ease-out [@media(hover:hover)]:hover:opacity-90"
          >
            Get Started
          </button>
        </div>

        <button
          type="button"
          aria-label="Open LifeOS"
          onClick={() => onEnterApp?.("dashboard")}
          className="size-6 ipad:size-8 desktop-sm:hidden"
        >
          <img
            src={asset("menu.svg")}
            alt=""
            className="block size-6 max-w-none ipad:size-8"
          />
        </button>
      </nav>

      {/* Headline + logo strip.
          Desktop anchors the block to the bottom of the stage rather than the
          top: the stage is h-dvh (1080 on ultrawide), so a fixed top left the
          copy floating higher as the viewport grew. 134px reproduces the
          Figma standoff at the 900px reference height. */}
      <div className="absolute top-[155px] left-[calc(50%+0.5px)] z-20 flex -translate-x-1/2 flex-col items-center gap-8 ipad:top-[245px] desktop-sm:top-auto desktop-sm:bottom-33.5 desktop-sm:left-25 desktop-sm:translate-x-0 desktop-sm:items-start desktop-sm:gap-[52px]">
        <div className="flex flex-col items-center gap-3 text-center text-white desktop-sm:w-[491px] desktop-sm:items-start desktop-sm:text-left">
          <h1 className="font-instrument-serif text-[52px] leading-[1.1] tracking-[-1.5px] whitespace-nowrap text-white ipad:text-[66px] ipad:tracking-[-1.98px] desktop-sm:text-[84px] desktop-sm:leading-[96px] desktop-sm:tracking-[-1.7px]">
            Your Life,
            <br />
            Thoughtfully Organized
          </h1>
          <p className="w-[399px] max-w-[350px] font-sans text-[16px] leading-[1.4] tracking-[-0.32px] text-white/65 ipad:max-w-none ipad:w-[617px] ipad:text-[18px] ipad:tracking-[-0.36px] desktop-sm:w-[491px] desktop-sm:font-tight desktop-sm:leading-normal desktop-sm:text-white/70">
            Capture everyday thoughts on a tactile sticky pinboard, shape
            tomorrow with calm time blocks, track habits and goals, and reflect
            on how each day really went.
          </p>
        </div>

        {/* Trusted logos — continuous marquee, faded at both edges */}
        <LogoMarquee />
      </div>

      {/* Arcs + film grain. The export is flattened against black, so it is
          screen-blended — black drops out and only the light survives. */}
      <img
        aria-hidden
        src={asset("arcs-texture.png")}
        alt=""
        className="pointer-events-none absolute inset-0 z-0 block size-full max-w-none object-cover mix-blend-screen ipad:opacity-80 desktop-sm:hidden"
      />

      <div className="pointer-events-none absolute inset-0 z-10">
        <Orb />
      </div>

      {/* Hand */}
      <img
        aria-hidden
        src={asset("hand.png")}
        alt=""
        className="pointer-events-none absolute top-[calc(50%+255px)] left-[calc(50%-4px)] z-10 h-[410px] w-[738px] max-w-none -translate-x-1/2 -translate-y-1/2 object-cover ipad:top-[894px] ipad:left-1/2 ipad:h-[502px] ipad:w-[902px] desktop-sm:top-auto desktop-sm:bottom-0 desktop-sm:h-auto desktop-sm:w-[86vw] desktop-sm:min-w-[1239px] desktop-sm:origin-bottom desktop-sm:scale-115 desktop-sm:translate-y-0 ultrawide:top-[384px] ultrawide:bottom-auto ultrawide:w-[1180px] ultrawide:min-w-0 ultrawide:scale-100"
        style={{
          // The export has a hard top edge, and once it is lifted off the floor
          // a hard base too. Feather both so it dissolves into the backdrop.
          maskImage: HAND_MASK,
          WebkitMaskImage: HAND_MASK,
        }}
      />

      <RecommendationCard />

      {/* Bottom light bloom — Figma "Layer blur": mobile 2280:5629, desktop
          2280:5881 at (307, 770) 663 x 99. Sits under the hand, as in the frame. */}
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[-35.15px] left-[68.62px] z-0 h-[51.15px] w-[342.55px] blur-[18.083px] ipad:bottom-[-20.15px] ipad:left-[188.62px] desktop-sm:bottom-[-29px] desktop-sm:left-[calc(50%-81.5px)] desktop-sm:h-[99px] desktop-sm:w-[663px] desktop-sm:-translate-x-1/2 desktop-sm:blur-[35px]"
      >
        <div className="absolute inset-0 bg-[rgba(180,52,26,0.1)] backdrop-blur-[25.833px] desktop-sm:backdrop-blur-[50px]" />
      </div>

      {/* Warm haze over the wrist — Figma "Rectangle 1430106869" (2280:5895),
          the twin of the bloom that Figma paints *after* the hand. */}
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-[-29px] left-[calc(50%-51.5px)] z-20 hidden h-[99px] w-[663px] -translate-x-1/2 blur-[35px] desktop-sm:block"
      >
        <div
          className="absolute inset-0 backdrop-blur-[53.5px]"
          style={{
            backgroundImage:
              "linear-gradient(178.552deg, rgba(39,7,1,0.2) 28.846%, rgba(141,27,4,0.2) 92.813%)",
          }}
        />
      </div>
    </div>
  </section>
);
