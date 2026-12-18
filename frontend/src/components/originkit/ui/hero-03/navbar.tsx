/* eslint-disable */
// Delivered by Originkit · stack: nextjs · styling: tailwind
"use client";

import { Button } from "@/components/originkit/ui/hero-03/button";
import { LifeOSLogoMark } from "@/components/landing/LandingIllustrations";
import type { ActiveTab } from "@/types/task";
import type { KeyboardEvent } from "react";

function asset(file: string) {
  return `/originkit/hero-03/${file}`;
}

const NAV_LINKS = [
  { label: "Philosophy", target: "philosophy" },
  { label: "Workspace", target: "workspace" },
  { label: "Daily Flow", target: "daily-flow" },
  { label: "Growth", target: "growth" },
] as const;

type NavbarProps = {
  onEnterApp?: (tab?: ActiveTab) => void;
  onScrollToSection?: (id: string) => void;
};

export const Navbar = ({ onEnterApp, onScrollToSection }: NavbarProps) => {
  const handleKeyDown = (
    event: KeyboardEvent<HTMLAnchorElement>,
    target: string,
  ) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onScrollToSection?.(target);
  };

  return (
    <nav aria-label="Primary" className="relative z-30 w-full">
      <div className="flex w-full items-center justify-between p-4 ipad:px-12 ipad:py-8 desktop-sm:hidden">
        <a
          href="#main-content"
          aria-label="LifeOS home"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="inline-flex items-center gap-[11px] touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d1d1d] [-webkit-tap-highlight-color:transparent]"
        >
          <LifeOSLogoMark size={24} />
          <span className="font-sans text-[20px] font-semibold leading-[1.1] tracking-[-0.6px] text-black ipad:text-[22px] ipad:tracking-[-0.66px]">
            LifeOS
          </span>
        </a>

        <button
          type="button"
          aria-label="Open LifeOS"
          onClick={() => onEnterApp?.("dashboard")}
          className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center touch-manipulation transition-opacity duration-200 ease focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d1d1d] [-webkit-tap-highlight-color:transparent] [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-80"
        >
          <img
            src={asset("nav-menu-icon.svg")}
            alt=""
            width={24}
            height={24}
            className="h-6 w-6 ipad:h-8 ipad:w-8"
            aria-hidden="true"
          />
        </button>
      </div>

      <div className="mx-auto hidden w-full max-w-[560px] items-center justify-center gap-6 pt-[29px] desktop-sm:flex">
        <ul className="flex items-center gap-6 font-tight text-[17px] leading-[25.5px] tracking-[-0.34px] text-[#101010]">
          {NAV_LINKS.map((link) => (
            <li key={link.target}>
              <a
                href={`#${link.target}`}
                tabIndex={0}
                aria-label={link.label}
                onClick={(e) => {
                  if (onScrollToSection) {
                    e.preventDefault();
                    onScrollToSection(link.target);
                  }
                }}
                onKeyDown={(event) => handleKeyDown(event, link.target)}
                className="inline-flex min-h-11 items-center touch-manipulation whitespace-nowrap transition-colors duration-200 ease focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d1d1d] [-webkit-tap-highlight-color:transparent] [@media(hover:hover)_and_(pointer:fine)]:hover:text-black"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <Button
          variant="nav"
          aria-label="Open LifeOS"
          onClick={() => onEnterApp?.("dashboard")}
          className="shrink-0"
        >
          Open LifeOS
        </Button>
      </div>
    </nav>
  );
};
