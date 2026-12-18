import React from 'react';

interface PebbleProgressIllustrationProps {
  schedulePct: number;
  trackersPct: number;
  habitsPct: number;
  reflectionPct: number;
}

export const PebbleProgressIllustration: React.FC<PebbleProgressIllustrationProps> = ({
  schedulePct,
  trackersPct,
  habitsPct,
  reflectionPct,
}) => {
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  const sPct = clamp(schedulePct);
  const tPct = clamp(trackersPct);
  const hPct = clamp(habitsPct);
  const rPct = clamp(reflectionPct);

  // Smooth organic river-stone bezier silhouettes (wider/flatter bottom -> smaller speckled top)
  const stoneHabitsPath =
    'M 34 139 C 24 139, 20 128, 28 119 C 38 109, 70 106, 105 106 C 140 106, 172 109, 182 119 C 190 128, 186 139, 176 139 C 154 143, 56 143, 34 139 Z';
  const stoneTrackersPath =
    'M 48 107 C 39 107, 36 96, 44 87 C 54 78, 78 75, 105 75 C 132 75, 156 78, 166 87 C 174 96, 171 107, 162 107 C 140 110, 70 110, 48 107 Z';
  const stoneSchedulePath =
    'M 64 76 C 55 76, 52 65, 59 56 C 68 47, 84 44, 105 44 C 126 44, 142 47, 151 56 C 158 65, 155 76, 146 76 C 128 79, 82 79, 64 76 Z';
  const stoneReflectionPath =
    'M 78 45 C 70 45, 68 35, 74 27 C 81 19, 92 17, 105 17 C 118 17, 129 19, 136 27 C 142 35, 140 45, 132 45 C 118 47, 92 47, 78 45 Z';

  return (
    <svg
      className="pebble-cairn-svg"
      viewBox="0 0 210 162"
      role="img"
      aria-label={`Progress cairn: Schedule ${sPct}%, Trackers ${tPct}%, Habits ${hPct}%, Reflection ${rPct}%`}
    >
      <defs>
        <radialGradient id="cairnSheen" cx="38%" cy="24%" r="72%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
          <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#1E1D1B" stopOpacity="0.08" />
        </radialGradient>

        <linearGradient id="cairnBaseShadow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor="#1E1D1B" stopOpacity="0.06" />
        </linearGradient>

        <clipPath id="clip-stone-habits">
          <path d={stoneHabitsPath} />
        </clipPath>
        <clipPath id="clip-stone-trackers">
          <path d={stoneTrackersPath} />
        </clipPath>
        <clipPath id="clip-stone-schedule">
          <path d={stoneSchedulePath} />
        </clipPath>
        <clipPath id="clip-stone-reflection">
          <path d={stoneReflectionPath} />
        </clipPath>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="105" cy="145" rx="68" ry="6.5" fill="#BFB7AB" opacity="0.42" />

      {/* 1. Bottom Pebble — Pastel Sage (Habits) */}
      <g clipPath="url(#clip-stone-habits)">
        <path d={stoneHabitsPath} fill="#DEE8DC" />
        <rect
          className="pebble-fill-rect"
          x="18"
          y="102"
          width={(174 * Math.max(hPct, 28)) / 100}
          height="44"
          fill="#B8D2B3"
          opacity={hPct === 0 ? 0.55 : 1}
        />
        <path d={stoneHabitsPath} fill="url(#cairnSheen)" />
        <path d={stoneHabitsPath} fill="url(#cairnBaseShadow)" />
      </g>

      {/* Subtle contact shadow between Habits & Trackers */}
      <ellipse cx="105" cy="108" rx="48" ry="2.5" fill="#1E1D1B" opacity="0.05" />

      {/* 2. Third Pebble — Blush Pink (Trackers) */}
      <g clipPath="url(#clip-stone-trackers)">
        <path d={stoneTrackersPath} fill="#F5E2DF" />
        <rect
          className="pebble-fill-rect"
          x="34"
          y="72"
          width={(142 * Math.max(tPct, 32)) / 100}
          height="40"
          fill="#F0C5BD"
          opacity={tPct === 0 ? 0.6 : 1}
        />
        <path d={stoneTrackersPath} fill="url(#cairnSheen)" />
        <path d={stoneTrackersPath} fill="url(#cairnBaseShadow)" />
      </g>

      {/* Subtle contact shadow between Trackers & Schedule */}
      <ellipse cx="105" cy="77" rx="34" ry="2" fill="#1E1D1B" opacity="0.05" />

      {/* 3. Second Pebble — Warm Peach / Apricot (Schedule) */}
      <g clipPath="url(#clip-stone-schedule)">
        <path d={stoneSchedulePath} fill="#F6E2D5" />
        <rect
          className="pebble-fill-rect"
          x="50"
          y="41"
          width={(110 * Math.max(sPct, 36)) / 100}
          height="40"
          fill="#EB9B6A"
          opacity={sPct === 0 ? 0.7 : 1}
        />
        <path d={stoneSchedulePath} fill="url(#cairnSheen)" />
        <path d={stoneSchedulePath} fill="url(#cairnBaseShadow)" />
      </g>

      {/* Subtle contact shadow between Schedule & Reflection */}
      <ellipse cx="105" cy="46" rx="22" ry="1.8" fill="#1E1D1B" opacity="0.05" />

      {/* 4. Top Pebble — Speckled Warm Stone (Reflection) */}
      <g clipPath="url(#clip-stone-reflection)">
        <path d={stoneReflectionPath} fill="#ECE7DF" />
        <rect
          className="pebble-fill-rect"
          x="66"
          y="15"
          width={(78 * Math.max(rPct, 30)) / 100}
          height="34"
          fill="#D3CCC0"
          opacity={rPct === 0 ? 0.65 : 1}
        />
        {/* Natural ceramic stone speckles */}
        <circle cx="91" cy="27" r="1.4" fill="#8C857B" opacity="0.65" />
        <circle cx="114" cy="24" r="1.1" fill="#8C857B" opacity="0.55" />
        <circle cx="106" cy="34" r="1.3" fill="#8C857B" opacity="0.5" />
        <circle cx="121" cy="33" r="0.9" fill="#8C857B" opacity="0.45" />
        <path d={stoneReflectionPath} fill="url(#cairnSheen)" />
        <path d={stoneReflectionPath} fill="url(#cairnBaseShadow)" />
      </g>
    </svg>
  );
};
