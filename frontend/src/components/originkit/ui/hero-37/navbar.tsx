/* eslint-disable */
// Delivered by Originkit · stack: nextjs · styling: tailwind
"use client";

import { Button } from "@/components/originkit/ui/hero-37/button";
import { LifeOSLogoMark } from "@/components/landing/LandingIllustrations";
import type { ActiveTab } from "@/types/task";

function asset(file: string) {
  return `/originkit/hero-37/${file}`;
}

const NAV_LINKS: { label: string; target: string }[] = [
  { label: "Philosophy", target: "philosophy" },
  { label: "Workspace", target: "workspace" },
  { label: "Daily Flow", target: "daily-flow" },
  { label: "Growth", target: "growth" },
];

const LINK =
  "inline-flex min-h-11 items-center font-tight text-[17px] leading-[25.5px] tracking-[-0.34px] whitespace-nowrap text-black cursor-pointer transition-[opacity,transform] duration-200 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#121212] [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-70";

interface NavbarProps {
  onEnterApp?: (tab?: ActiveTab) => void;
  onScrollToSection?: (id: string) => void;
}

export const Navbar = ({ onEnterApp, onScrollToSection }: NavbarProps) => (
  <nav
    aria-label="Primary"
    className="relative z-30 flex w-full items-center justify-between px-[32px] py-[16px] ipad:h-[71px] ipad:px-[48px] ipad:py-[32px] desktop-sm:mx-auto desktop-sm:h-[50px] desktop-sm:w-[752px] desktop-sm:px-0 desktop-sm:pt-[30px] desktop-sm:pb-0"
  >
    <a
      href="#main-content"
      aria-label="LifeOS home"
      onClick={(e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      className="flex shrink-0 items-center gap-[8px] cursor-pointer transition-[opacity,transform] duration-200 ease-out [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#121212] [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-70"
    >
      <span className="flex h-[24px] w-[24px] items-center justify-center" aria-hidden="true">
        <LifeOSLogoMark size={22} />
      </span>
      <span className="font-sans text-[20px] leading-[25.5px] font-semibold tracking-[-0.4px] whitespace-nowrap text-[#121212]">
        LifeOS
      </span>
    </a>

    <ul className="hidden items-center gap-[24px] desktop-sm:flex">
      {NAV_LINKS.map((link) => (
        <li key={link.target}>
          <a
            href={`#${link.target}`}
            onClick={(e) => {
              if (onScrollToSection) {
                e.preventDefault();
                onScrollToSection(link.target);
              }
            }}
            className={LINK}
          >
            {link.label}
          </a>
        </li>
      ))}
    </ul>

    <div className="hidden desktop-sm:block">
      <Button variant="nav" onClick={() => onEnterApp?.("dashboard")}>
        Open LifeOS
      </Button>
    </div>

    <button
      type="button"
      aria-label="Open LifeOS"
      onClick={() => onEnterApp?.("dashboard")}
      className="relative size-[24px] shrink-0 cursor-pointer touch-manipulation desktop-sm:hidden [-webkit-tap-highlight-color:transparent] transition-[opacity,transform] duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#121212] active:scale-[0.97] motion-reduce:active:scale-100"
    >
      <span aria-hidden className="absolute -inset-2.5" />
      <img
        src={asset("menu.svg")}
        alt=""
        aria-hidden
        className="relative block size-full max-w-none"
      />
    </button>
  </nav>
);
