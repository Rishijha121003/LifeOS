import React from 'react';

export type FormIllustrationVariant =
  | 'task'
  | 'habit'
  | 'event'
  | 'goal'
  | 'note'
  | 'tracker'
  | 'edit-task'
  | 'settings'
  | 'quick';

export const FormIllustration: React.FC<{ variant: FormIllustrationVariant }> = ({ variant }) => {
  switch (variant) {
    case 'task':
      return (
        <svg viewBox="0 0 140 156" width="128" height="142" fill="none" aria-hidden="true">
          <circle cx="72" cy="78" r="46" fill="#E9DDFB" opacity="0.65" />
          <circle cx="44" cy="110" r="24" fill="#FDE1EA" opacity="0.7" />
          {/* Tilted Clipboard */}
          <g transform="rotate(-11 70 80)">
            <rect x="33" y="28" width="74" height="98" rx="14" fill="#F9F7FD" stroke="#DFD3F6" strokeWidth="2.5" />
            <rect x="38" y="34" width="64" height="86" rx="10" fill="#FFFFFF" />
            <rect x="53" y="18" width="34" height="16" rx="7" fill="#9E7DF7" />
            <circle cx="70" cy="24" r="3" fill="#FFF1EB" />
            {/* Check rows */}
            <circle cx="51" cy="56" r="5" fill="#9E7DF7" />
            <path d="M48.5 56L50.3 57.8L53.6 54.4" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="61" y="53" width="32" height="5.5" rx="2.75" fill="#DFD5F5" />

            <circle cx="51" cy="76" r="5" fill="#46C7A0" />
            <path d="M48.5 76L50.3 77.8L53.6 74.4" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="61" y="73" width="28" height="5.5" rx="2.75" fill="#DFD5F5" />

            <circle cx="51" cy="96" r="5" fill="#F6B95E" />
            <path d="M48.5 96L50.3 97.8L53.6 94.4" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="61" y="93" width="30" height="5.5" rx="2.75" fill="#DFD5F5" />
          </g>
          {/* Sparkles */}
          <circle cx="110" cy="34" r="4" fill="#FAD275" />
          <circle cx="24" cy="54" r="3" fill="#F8A8C3" />
          <circle cx="106" cy="126" r="3.5" fill="#BFA8FA" />
        </svg>
      );

    case 'habit':
      return (
        <svg viewBox="0 0 140 156" width="128" height="142" fill="none" aria-hidden="true">
          <circle cx="70" cy="78" r="46" fill="#E1F4DE" opacity="0.78" />
          <circle cx="98" cy="52" r="20" fill="#F9E9C6" opacity="0.65" />
          {/* Soil Mound */}
          <path d="M36 112C38 99 52 93 70 93C88 93 102 99 104 112C104 116 90 119 70 119C50 119 36 116 36 112Z" fill="#7B5036" />
          <ellipse cx="70" cy="111" rx="31" ry="6" fill="#956445" opacity="0.6" />
          {/* Stem & Two Glossy Leaves */}
          <path d="M70 105C70 86 70 72 70 60" stroke="#4BAE4F" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M70 74C68 54 50 42 35 46C36 65 51 77 70 74Z" fill="url(#lfmLeafLeft)" />
          <path d="M70 67C72 47 90 35 105 39C104 58 89 70 70 67Z" fill="url(#lfmLeafRight)" />
          <path d="M43 51C52 55 61 62 67 69" stroke="#C7F7A8" strokeWidth="1.8" strokeLinecap="round" opacity="0.8" />
          <path d="M97 44C88 48 79 55 73 62" stroke="#C7F7A8" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
          <circle cx="30" cy="84" r="3" fill="#B5E8AC" />
          <circle cx="109" cy="86" r="3.5" fill="#F9D584" />
          <defs>
            <linearGradient id="lfmLeafLeft" x1="35" y1="46" x2="70" y2="74" gradientUnits="userSpaceOnUse">
              <stop stopColor="#8DE563" />
              <stop offset="1" stopColor="#45A847" />
            </linearGradient>
            <linearGradient id="lfmLeafRight" x1="105" y1="39" x2="70" y2="67" gradientUnits="userSpaceOnUse">
              <stop stopColor="#6EE06D" />
              <stop offset="1" stopColor="#2F8E47" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'event':
      return (
        <svg viewBox="0 0 140 156" width="128" height="142" fill="none" aria-hidden="true">
          <circle cx="70" cy="76" r="46" fill="#FBE3EA" opacity="0.72" />
          <circle cx="100" cy="106" r="24" fill="#E8DCFC" opacity="0.75" />
          {/* Tilted Calendar Card */}
          <g transform="rotate(-7 64 76)">
            <rect x="26" y="34" width="76" height="72" rx="14" fill="#FFFFFF" stroke="#E4D4F4" strokeWidth="2.2" />
            <path d="M26 48C26 40.3 32.3 34 40 34H88C95.7 34 102 40.3 102 48V56H26V48Z" fill="#9E7EF6" />
            {/* Rings */}
            <rect x="41" y="27" width="7" height="14" rx="3.5" fill="#C7B5F8" />
            <rect x="61" y="27" width="7" height="14" rx="3.5" fill="#C7B5F8" />
            <rect x="81" y="27" width="7" height="14" rx="3.5" fill="#C7B5F8" />
            {/* Date Grid Dots */}
            {[0, 1, 2, 3].map((c) => (
              <rect key={`r1-${c}`} x={36 + c * 15} y="65" width="9" height="8" rx="2.5" fill="#EFE7FA" />
            ))}
            {[0, 1, 2, 3].map((c) => (
              <rect
                key={`r2-${c}`}
                x={36 + c * 15}
                y="78"
                width="9"
                height="8"
                rx="2.5"
                fill={c === 2 ? '#F69EB8' : '#EFE7FA'}
              />
            ))}
          </g>
          {/* Floating Purple Clock */}
          <circle cx="96" cy="98" r="21" fill="#9E7EF6" />
          <circle cx="96" cy="98" r="16" fill="#FFFFFF" />
          <path d="M96 89V98L102 102" stroke="#7E5CE6" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="28" cy="116" r="3" fill="#F8A8C3" />
          <circle cx="110" cy="40" r="3.5" fill="#FCD479" />
        </svg>
      );

    case 'goal':
      return (
        <svg viewBox="0 0 140 156" width="128" height="142" fill="none" aria-hidden="true">
          <circle cx="70" cy="78" r="46" fill="#EDE3FC" opacity="0.8" />
          <circle cx="42" cy="108" r="20" fill="#FDE6C4" opacity="0.65" />
          {/* Target Stand */}
          <path d="M53 108L43 128" stroke="#A78BFA" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M87 108L97 128" stroke="#A78BFA" strokeWidth="4.5" strokeLinecap="round" />
          {/* Target Rings */}
          <circle cx="70" cy="80" r="36" fill="#9B7AF6" />
          <circle cx="70" cy="80" r="28" fill="#FFFFFF" />
          <circle cx="70" cy="80" r="20" fill="#9B7AF6" />
          <circle cx="70" cy="80" r="12" fill="#FFFFFF" />
          <circle cx="70" cy="80" r="5.5" fill="#F59E56" />
          {/* Arrow */}
          <path d="M107 43L72 78" stroke="#4D3E6B" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M104 37L112 38L111 46L103 45L104 37Z" fill="#7C5DF0" />
          <circle cx="30" cy="52" r="3.2" fill="#F9C963" />
        </svg>
      );

    case 'note':
      return (
        <svg viewBox="0 0 140 156" width="128" height="142" fill="none" aria-hidden="true">
          <circle cx="70" cy="78" r="46" fill="#FDF0C9" opacity="0.82" />
          <circle cx="96" cy="108" r="22" fill="#EBDFFD" opacity="0.65" />
          {/* Tilted Sticky Note */}
          <g transform="rotate(-7 70 80)">
            <rect x="29" y="34" width="82" height="84" rx="14" fill="#FFE87D" />
            <path d="M93 118L111 100H96C94.3 100 93 101.3 93 103V118Z" fill="#F3CF48" />
            {/* Lightbulb Outline */}
            <circle cx="70" cy="69" r="14" fill="#FFF7CA" stroke="#534220" strokeWidth="2.4" />
            <path d="M64 82H76M66 87H74" stroke="#534220" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M70 47V51M51 60L54.5 62M89 60L85.5 62M48 72H52M88 72H92" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
          </g>
          <circle cx="28" cy="48" r="3" fill="#F6B95E" />
          <circle cx="112" cy="52" r="3.5" fill="#BFA8FA" />
        </svg>
      );

    case 'tracker':
      return (
        <svg viewBox="0 0 140 156" width="128" height="142" fill="none" aria-hidden="true">
          <circle cx="72" cy="78" r="46" fill="#E8DDFB" opacity="0.8" />
          <circle cx="44" cy="110" r="20" fill="#FDE6C4" opacity="0.6" />
          <g transform="rotate(-8 70 80)">
            <rect x="30" y="38" width="80" height="78" rx="16" fill="#FFFFFF" stroke="#DED2F6" strokeWidth="2.4" />
            {/* Bars */}
            <rect x="44" y="80" width="10" height="22" rx="4" fill="#C4B5FD" />
            <rect x="59" y="70" width="10" height="32" rx="4" fill="#A78BFA" />
            <rect x="74" y="61" width="10" height="41" rx="4" fill="#F25C2A" />
            <rect x="89" y="51" width="10" height="51" rx="4" fill="#6D4CE8" />
            {/* Rising Arrow */}
            <path d="M43 68L63 58L77 52L94 42" stroke="#F25C2A" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M87 41H95V49" stroke="#F25C2A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <circle cx="108" cy="42" r="3.5" fill="#FBD16A" />
        </svg>
      );

    case 'edit-task':
      return (
        <svg viewBox="0 0 140 156" width="128" height="142" fill="none" aria-hidden="true">
          <circle cx="70" cy="78" r="45" fill="#FDE4EA" opacity="0.72" />
          <circle cx="96" cy="54" r="22" fill="#ECE1FD" opacity="0.7" />
          {/* Tilted 3D Pencil */}
          <g transform="rotate(38 70 78)">
            <rect x="58" y="34" width="24" height="66" rx="3" fill="#FACC55" />
            <rect x="66" y="34" width="8" height="66" fill="#F4B738" />
            {/* Eraser & Ferrule */}
            <rect x="58" y="20" width="24" height="12" rx="6" fill="#F79AB3" />
            <rect x="58" y="30" width="24" height="7" fill="#D5D2E0" />
            {/* Tip */}
            <path d="M58 100H82L70 124L58 100Z" fill="#FCE0C2" />
            <path d="M66.2 116.5H73.8L70 124L66.2 116.5Z" fill="#3D314F" />
          </g>
          <circle cx="34" cy="108" r="3.2" fill="#BFA8FA" />
          <circle cx="104" cy="106" r="3.5" fill="#F8B0C6" />
        </svg>
      );

    case 'settings':
      return (
        <svg viewBox="0 0 120 120" width="92" height="92" fill="none" aria-hidden="true">
          <circle cx="60" cy="60" r="44" fill="#E8DCFC" opacity="0.75" />
          <path
            d="M60 22L65.5 29.8L75 27.6L76.6 37L85.8 39.8L82.5 48.8L89.5 55.6L82.5 62.4L85.8 71.4L76.6 74.2L75 83.6L65.5 81.4L60 89.2L54.5 81.4L45 83.6L43.4 74.2L34.2 71.4L37.5 62.4L30.5 55.6L37.5 48.8L34.2 39.8L43.4 37L45 27.6L54.5 29.8L60 22Z"
            fill="url(#lfmGearGrad)"
          />
          <circle cx="60" cy="55.6" r="14" fill="#F4ECFC" />
          <circle cx="60" cy="55.6" r="8" fill="#B195FA" opacity="0.45" />
          <defs>
            <linearGradient id="lfmGearGrad" x1="34" y1="22" x2="88" y2="88" gradientUnits="userSpaceOnUse">
              <stop stopColor="#AE92FA" />
              <stop offset="1" stopColor="#7C5AE6" />
            </linearGradient>
          </defs>
        </svg>
      );

    case 'quick':
    default:
      return (
        <svg viewBox="0 0 140 156" width="128" height="142" fill="none" aria-hidden="true">
          <circle cx="70" cy="78" r="45" fill="#FDF0CA" opacity="0.82" />
          <circle cx="98" cy="108" r="20" fill="#EADFFD" opacity="0.7" />
          <path
            d="M78 28L46 78H68L60 124L96 70H73L78 28Z"
            fill="url(#lfmBoltGrad)"
            stroke="#EA9D24"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="56" r="3" fill="#F5B74B" />
          <circle cx="106" cy="48" r="3.5" fill="#BFA8FA" />
          <defs>
            <linearGradient id="lfmBoltGrad" x1="46" y1="28" x2="94" y2="124" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FFE168" />
              <stop offset="1" stopColor="#F5A623" />
            </linearGradient>
          </defs>
        </svg>
      );
  }
};
