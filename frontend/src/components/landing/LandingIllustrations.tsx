import React from 'react';

export const LifeOSLogoMark: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
  >
    <ellipse cx="16" cy="24" rx="10.5" ry="4.2" fill="#B6CFB2" stroke="#1C1B19" strokeWidth="1.6" />
    <ellipse cx="16" cy="17.5" rx="8" ry="3.8" fill="#F3BE9D" stroke="#1C1B19" strokeWidth="1.6" />
    <ellipse cx="16" cy="11.5" rx="5.5" ry="3.4" fill="#F2D06B" stroke="#1C1B19" strokeWidth="1.6" />
    <circle cx="16" cy="6.2" r="2.1" fill="#D95B43" stroke="#1C1B19" strokeWidth="1.5" />
  </svg>
);

export const PlanYourDayArtwork: React.FC = () => (
  <svg
    className="lp-svg-artwork"
    viewBox="0 0 560 420"
    fill="none"
    role="img"
    aria-label="Illustration of pastel sticky notes pinned to a board and organized into a morning, afternoon, and evening day planner"
  >
    {/* Subtle warm organic backdrop wash */}
    <path
      d="M66 286C42 222 68 124 148 92C228 60 356 64 438 112C510 154 522 252 468 316C414 380 288 388 186 368C118 354 84 334 66 286Z"
      fill="#FBF4DE"
      opacity="0.7"
    />

    {/* Botanical sage sprig behind board */}
    <path d="M98 118C74 96 62 66 64 42" stroke="#1C1B19" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M74 86C54 84 42 74 44 62C56 60 72 68 74 86Z" fill="#B6CFB2" stroke="#1C1B19" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M68 62C54 50 52 34 64 26C76 36 78 50 68 62Z" fill="#5E8B6A" stroke="#1C1B19" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M84 96C98 78 114 74 122 84C116 98 100 104 84 96Z" fill="#B6CFB2" stroke="#1C1B19" strokeWidth="1.7" strokeLinejoin="round" />

    {/* Warm Wooden Cork Pinboard Frame */}
    <rect
      x="62"
      y="94"
      width="248"
      height="218"
      rx="18"
      fill="#F3BE9D"
      stroke="#1C1B19"
      strokeWidth="2.2"
    />
    <rect
      x="74"
      y="106"
      width="224"
      height="194"
      rx="12"
      fill="#F7EFE2"
      stroke="#1C1B19"
      strokeWidth="1.6"
    />

    {/* Sticky Note 1 (Yellow, tilted left) */}
    <g transform="rotate(-3.5 138 168)">
      <rect x="92" y="124" width="90" height="86" rx="7" fill="#FCF0B8" stroke="#1C1B19" strokeWidth="1.9" />
      <line x1="106" y1="150" x2="162" y2="150" stroke="#1C1B19" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="106" y1="166" x2="152" y2="166" stroke="#5D5750" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M108 184L114 190L124 178" stroke="#D95B43" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="132" y1="185" x2="164" y2="185" stroke="#5D5750" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="137" cy="124" r="5.5" fill="#D95B43" stroke="#1C1B19" strokeWidth="1.6" />
    </g>

    {/* Sticky Note 2 (Sky Blue, tilted right) */}
    <g transform="rotate(2.8 238 172)">
      <rect x="194" y="130" width="88" height="82" rx="7" fill="#D4E8F8" stroke="#1C1B19" strokeWidth="1.9" />
      <line x1="208" y1="156" x2="262" y2="156" stroke="#1C1B19" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="208" y="170" width="12" height="12" rx="3" fill="#FFFDF9" stroke="#1C1B19" strokeWidth="1.5" />
      <line x1="228" y1="176" x2="264" y2="176" stroke="#5D5750" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="208" y="190" width="12" height="12" rx="3" fill="#FFFDF9" stroke="#1C1B19" strokeWidth="1.5" />
      <line x1="228" y1="196" x2="256" y2="196" stroke="#5D5750" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="238" cy="130" r="5.5" fill="#1C1B19" />
    </g>

    {/* Sticky Note 3 (Sage Green, bottom left) */}
    <g transform="rotate(1.8 144 256)">
      <rect x="98" y="220" width="92" height="68" rx="7" fill="#D7EAD5" stroke="#1C1B19" strokeWidth="1.9" />
      <line x1="112" y1="244" x2="168" y2="244" stroke="#1C1B19" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="112" y1="260" x2="154" y2="260" stroke="#5D5750" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="144" cy="220" r="5" fill="#5E8B6A" stroke="#1C1B19" strokeWidth="1.6" />
    </g>

    {/* Floating Peach Sticky Note Moving to Planner */}
    <g transform="rotate(-7 316 112)">
      <rect x="282" y="76" width="68" height="64" rx="7" fill="#F7D5BE" stroke="#1C1B19" strokeWidth="1.9" />
      <line x1="296" y1="100" x2="334" y2="100" stroke="#1C1B19" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="296" y1="116" x2="326" y2="116" stroke="#5D5750" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="316" cy="76" r="4.8" fill="#D95B43" stroke="#1C1B19" strokeWidth="1.5" />
    </g>

    {/* Hand-drawn Dashed Motion Arc into Planner */}
    <path
      d="M356 106C394 114 416 138 416 170"
      stroke="#1C1B19"
      strokeWidth="1.9"
      strokeDasharray="5 5"
      strokeLinecap="round"
    />
    <path d="M408 164L416 174L424 164" stroke="#1C1B19" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />

    {/* Open Daybook / Morning-Afternoon-Evening Planner */}
    <g transform="rotate(2 400 264)">
      <rect x="302" y="176" width="194" height="176" rx="14" fill="#5E8B6A" stroke="#1C1B19" strokeWidth="2.2" />
      <rect x="312" y="184" width="174" height="160" rx="9" fill="#FFFDF9" stroke="#1C1B19" strokeWidth="1.7" />
      {/* Morning row */}
      <rect x="326" y="198" width="146" height="38" rx="7" fill="#FBE8D9" stroke="#1C1B19" strokeWidth="1.4" />
      <circle cx="342" cy="217" r="6" fill="#F2D06B" stroke="#1C1B19" strokeWidth="1.4" />
      <line x1="358" y1="213" x2="438" y2="213" stroke="#1C1B19" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="358" y1="224" x2="408" y2="224" stroke="#7A736B" strokeWidth="1.4" strokeLinecap="round" />
      {/* Afternoon row */}
      <rect x="326" y="245" width="146" height="38" rx="7" fill="#E3EFE2" stroke="#1C1B19" strokeWidth="1.4" />
      <path d="M336 268C339 262 345 262 348 268" stroke="#1C1B19" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="358" y1="260" x2="446" y2="260" stroke="#1C1B19" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="358" y1="271" x2="416" y2="271" stroke="#7A736B" strokeWidth="1.4" strokeLinecap="round" />
      {/* Evening row */}
      <rect x="326" y="292" width="146" height="38" rx="7" fill="#EBE4F9" stroke="#1C1B19" strokeWidth="1.4" />
      <path d="M344 306C339 308 338 314 344 316C341 317 336 315 336 311C336 307 340 305 344 306Z" fill="#1C1B19" />
      <line x1="358" y1="307" x2="428" y2="307" stroke="#1C1B19" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="358" y1="318" x2="398" y2="318" stroke="#7A736B" strokeWidth="1.4" strokeLinecap="round" />
    </g>

    {/* Ceramic Morning Tea Mug */}
    <path d="M168 318H216V346C216 355 208 362 199 362H185C176 362 168 355 168 346V318Z" fill="#D95B43" stroke="#1C1B19" strokeWidth="2" />
    <path d="M216 326H223C228 326 231 330 231 335C231 340 228 344 223 344H216" stroke="#1C1B19" strokeWidth="2" strokeLinecap="round" />
    <path d="M184 306C182 300 186 296 184 290" stroke="#5D5750" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M198 308C196 302 200 297 198 292" stroke="#5D5750" strokeWidth="1.6" strokeLinecap="round" />

    {/* Hand-drawn Pencil */}
    <g transform="rotate(-14 256 356)">
      <rect x="220" y="352" width="76" height="10" rx="3" fill="#F2D06B" stroke="#1C1B19" strokeWidth="1.7" />
      <polygon points="296,352 310,357 296,362" fill="#F7EFE2" stroke="#1C1B19" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="307" cy="357" r="1.5" fill="#1C1B19" />
    </g>

    {/* Minimal Ground Baseline */}
    <line x1="76" y1="364" x2="492" y2="364" stroke="#1C1B19" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

export const TurnPlansProgressArtwork: React.FC = () => (
  <svg
    className="lp-svg-artwork"
    viewBox="0 0 560 420"
    fill="none"
    role="img"
    aria-label="Illustration of completed tasks with coral checkmarks beside balanced pastel zen pebbles and flourishing botanical leaves"
  >
    {/* Warm Organic Wash */}
    <path
      d="M84 292C58 214 96 112 186 84C282 54 416 74 472 152C522 222 490 326 392 362C302 394 128 380 84 292Z"
      fill="#F8EFE6"
      opacity="0.75"
    />

    {/* Vertical Daily Task Sheet */}
    <g transform="rotate(-2.5 200 218)">
      <rect x="92" y="84" width="218" height="266" rx="16" fill="#FFFDF9" stroke="#1C1B19" strokeWidth="2.2" />
      <rect x="158" y="72" width="86" height="22" rx="8" fill="#F2D06B" stroke="#1C1B19" strokeWidth="1.9" />
      {/* Checklist item 1 (checked) */}
      <circle cx="128" cy="140" r="13" fill="#D95B43" stroke="#1C1B19" strokeWidth="1.8" />
      <path d="M122 140L126 144L135 135" stroke="#FFFDF9" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="154" y1="136" x2="274" y2="136" stroke="#1C1B19" strokeWidth="2" strokeLinecap="round" />
      <line x1="154" y1="148" x2="226" y2="148" stroke="#938D85" strokeWidth="1.6" strokeLinecap="round" />

      {/* Checklist item 2 (checked) */}
      <circle cx="128" cy="196" r="13" fill="#5E8B6A" stroke="#1C1B19" strokeWidth="1.8" />
      <path d="M122 196L126 200L135 191" stroke="#FFFDF9" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="154" y1="192" x2="262" y2="192" stroke="#1C1B19" strokeWidth="2" strokeLinecap="round" />
      <line x1="154" y1="204" x2="212" y2="204" stroke="#938D85" strokeWidth="1.6" strokeLinecap="round" />

      {/* Checklist item 3 (checked) */}
      <circle cx="128" cy="252" r="13" fill="#D95B43" stroke="#1C1B19" strokeWidth="1.8" />
      <path d="M122 252L126 256L135 247" stroke="#FFFDF9" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="154" y1="248" x2="270" y2="248" stroke="#1C1B19" strokeWidth="2" strokeLinecap="round" />
      <line x1="154" y1="260" x2="236" y2="260" stroke="#938D85" strokeWidth="1.6" strokeLinecap="round" />

      {/* Checklist item 4 (in progress) */}
      <circle cx="128" cy="306" r="13" fill="#FFFDF9" stroke="#1C1B19" strokeWidth="1.8" />
      <line x1="154" y1="302" x2="246" y2="302" stroke="#1C1B19" strokeWidth="2" strokeLinecap="round" />
      <line x1="154" y1="314" x2="202" y2="314" stroke="#938D85" strokeWidth="1.6" strokeLinecap="round" />
    </g>

    {/* Balanced Stacked Zen Pebbles (Signature LifeOS Progress Motif) */}
    <ellipse cx="404" cy="332" rx="64" ry="20" fill="#B6CFB2" stroke="#1C1B19" strokeWidth="2" />
    <ellipse cx="404" cy="296" rx="52" ry="18" fill="#F3BE9D" stroke="#1C1B19" strokeWidth="2" />
    <ellipse cx="404" cy="264" rx="40" ry="16" fill="#F2D06B" stroke="#1C1B19" strokeWidth="2" />
    <ellipse cx="404" cy="235" rx="28" ry="14" fill="#D4E8F8" stroke="#1C1B19" strokeWidth="2" />
    <ellipse cx="404" cy="210" rx="18" ry="11" fill="#D95B43" stroke="#1C1B19" strokeWidth="1.9" />

    {/* Rising Botanical Habit Sprouts */}
    <path d="M466 352C466 284 472 222 486 168" stroke="#1C1B19" strokeWidth="2" strokeLinecap="round" />
    <path d="M472 252C498 242 512 224 504 210C488 214 474 230 472 252Z" fill="#5E8B6A" stroke="#1C1B19" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M476 218C454 202 448 184 460 174C474 182 480 198 476 218Z" fill="#B6CFB2" stroke="#1C1B19" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M484 180C504 166 510 148 498 138C484 146 478 162 484 180Z" fill="#5E8B6A" stroke="#1C1B19" strokeWidth="1.8" strokeLinejoin="round" />

    {/* Floating Warm Stars & Rising Milestone Path */}
    <path
      d="M352 132L356 142L366 144L358 150L360 160L352 155L344 160L346 150L338 144L348 142Z"
      fill="#F2D06B"
      stroke="#1C1B19"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <path
      d="M424 102L427 110L435 112L429 117L431 125L424 121L417 125L419 117L413 112L421 110Z"
      fill="#F3BE9D"
      stroke="#1C1B19"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />

    {/* Minimal Ground Rule */}
    <line x1="72" y1="354" x2="504" y2="354" stroke="#1C1B19" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const CtaStartArtwork: React.FC = () => (
  <svg
    className="lp-svg-artwork"
    viewBox="0 0 560 220"
    fill="none"
    role="img"
    aria-label="Illustration of an open sunlit arch with a notebook, pastel sticky notes, and botanical leaves"
  >
    {/* Sunlit Archway */}
    <path
      d="M190 202V110C190 60 230 22 280 22C330 22 370 60 370 110V202H190Z"
      fill="#FFFDF9"
      stroke="#1C1B19"
      strokeWidth="2.1"
    />
    <circle cx="280" cy="76" r="24" fill="#F2D06B" stroke="#1C1B19" strokeWidth="1.8" />

    {/* Left Sage Botanical Branch */}
    <path d="M148 202C146 158 158 124 178 100" stroke="#1C1B19" strokeWidth="1.9" strokeLinecap="round" />
    <path d="M154 156C134 150 124 136 132 124C146 128 156 140 154 156Z" fill="#B6CFB2" stroke="#1C1B19" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M164 128C146 116 144 100 156 92C168 100 172 114 164 128Z" fill="#5E8B6A" stroke="#1C1B19" strokeWidth="1.7" strokeLinejoin="round" />

    {/* Right Coral & Sky Notes Fan */}
    <g transform="rotate(-10 250 148)">
      <rect x="220" y="118" width="58" height="68" rx="7" fill="#D4E8F8" stroke="#1C1B19" strokeWidth="1.8" />
    </g>
    <g transform="rotate(8 308 148)">
      <rect x="278" y="116" width="58" height="68" rx="7" fill="#F7D5BE" stroke="#1C1B19" strokeWidth="1.8" />
    </g>

    {/* Open Cloth Notebook Centerpiece */}
    <rect x="230" y="132" width="100" height="70" rx="10" fill="#5E8B6A" stroke="#1C1B19" strokeWidth="2" />
    <rect x="238" y="138" width="40" height="58" rx="5" fill="#FFFDF9" stroke="#1C1B19" strokeWidth="1.6" />
    <rect x="282" y="138" width="40" height="58" rx="5" fill="#FFFDF9" stroke="#1C1B19" strokeWidth="1.6" />
    <line x1="246" y1="154" x2="270" y2="154" stroke="#1C1B19" strokeWidth="1.6" strokeLinecap="round" />
    <line x1="246" y1="166" x2="266" y2="166" stroke="#7A736B" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M292 158L298 164L310 152" stroke="#D95B43" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <line x1="292" y1="178" x2="314" y2="178" stroke="#7A736B" strokeWidth="1.5" strokeLinecap="round" />

    {/* Right Botanical Leaf Sprig */}
    <path d="M410 202C412 162 402 128 386 108" stroke="#1C1B19" strokeWidth="1.9" strokeLinecap="round" />
    <path d="M404 156C424 150 432 136 424 124C410 128 402 140 404 156Z" fill="#5E8B6A" stroke="#1C1B19" strokeWidth="1.7" strokeLinejoin="round" />
    <path d="M396 128C414 116 416 100 404 92C392 100 388 114 396 128Z" fill="#B6CFB2" stroke="#1C1B19" strokeWidth="1.7" strokeLinejoin="round" />

    {/* Ground Horizon */}
    <line x1="92" y1="202" x2="468" y2="202" stroke="#1C1B19" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

