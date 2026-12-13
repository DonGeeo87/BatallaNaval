import type { DroneId, Orientation } from '../game/types';

interface DroneSilhouetteProps {
  id: DroneId;
  orientation?: Orientation;
  faction?: 'player' | 'enemy';
  neutralized?: boolean;
  camouflaged?: boolean;
  className?: string;
}

export function DroneSilhouette({
  id,
  orientation = 'H',
  faction = 'player',
  neutralized = false,
  camouflaged = false,
  className = '',
}: DroneSilhouetteProps) {
  const strokeColor = neutralized
    ? '#64748B'
    : faction === 'player'
      ? '#00E5FF'
      : '#FF405C';
  const fillPrimary = neutralized
    ? 'rgba(30, 41, 59, 0.72)'
    : faction === 'player'
      ? 'rgba(0, 229, 255, 0.18)'
      : 'rgba(255, 64, 92, 0.2)';
  const coreGlow = neutralized
    ? '#475569'
    : faction === 'player'
      ? '#00FFA3'
      : '#FFB800';

  const lengths: Record<DroneId, number> = {
    phantom: 2,
    falcon: 3,
    viper: 3,
    titan: 4,
    leviathan: 5,
  };

  const len = lengths[id];
  const baseW = len * 100;
  const baseH = 100;
  const viewBox =
    orientation === 'V' ? `0 0 ${baseH} ${baseW}` : `0 0 ${baseW} ${baseH}`;

  return (
    <svg
      viewBox={viewBox}
      className={`${className} ${camouflaged ? 'opacity-45' : 'opacity-100'}`}
      aria-hidden="true"
    >
      <g transform={orientation === 'V' ? 'translate(100, 0) rotate(90)' : undefined}>
      {id === 'phantom' && (
        <g>
          {/* Sleek stealth recon twin-cell dart */}
          <polygon
            points="16,50 64,18 148,26 188,50 148,74 64,82"
            fill={fillPrimary}
            stroke={strokeColor}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <polygon
            points="44,50 76,34 140,38 164,50 140,62 76,66"
            fill="rgba(5,11,20,0.72)"
            stroke={strokeColor}
            strokeWidth="2"
          />
          <line x1="26" y1="30" x2="62" y2="30" stroke={strokeColor} strokeWidth="2.5" />
          <line x1="26" y1="70" x2="62" y2="70" stroke={strokeColor} strokeWidth="2.5" />
          <circle cx="116" cy="50" r="8" fill={coreGlow} opacity={neutralized ? 0.3 : 0.9} />
          <circle cx="48" cy="50" r="4" fill={strokeColor} />
        </g>
      )}

      {id === 'falcon' && (
        <g>
          {/* Swept-wing tactical sensor drone (3 cells = 300x100) */}
          <polygon
            points="14,50 74,32 138,10 176,18 158,38 258,36 286,50 258,64 158,62 176,82 138,90 74,68"
            fill={fillPrimary}
            stroke={strokeColor}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <rect
            x="92"
            y="40"
            width="136"
            height="20"
            rx="6"
            fill="rgba(5,11,20,0.78)"
            stroke={strokeColor}
            strokeWidth="2"
          />
          {/* Dorsal radar dish */}
          <circle cx="152" cy="50" r="14" fill="rgba(5,11,20,0.9)" stroke={coreGlow} strokeWidth="2.5" />
          <circle cx="152" cy="50" r="4.5" fill={coreGlow} />
          <line x1="152" y1="50" x2="162" y2="41" stroke={coreGlow} strokeWidth="2" />
          {/* Wingtip sensor pods */}
          <circle cx="145" cy="18" r="4" fill={strokeColor} />
          <circle cx="145" cy="82" r="4" fill={strokeColor} />
        </g>
      )}

      {id === 'viper' && (
        <g>
          {/* Forward-swept twin-cannon interceptor (3 cells = 300x100) */}
          <polygon
            points="18,34 84,38 118,14 218,22 184,42 284,50 184,58 218,78 118,86 84,62 18,66 42,50"
            fill={fillPrimary}
            stroke={strokeColor}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Twin forward barrels */}
          <line x1="210" y1="36" x2="278" y2="36" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" />
          <line x1="210" y1="64" x2="278" y2="64" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" />
          <polygon
            points="96,50 132,38 206,44 232,50 206,56 132,62"
            fill="rgba(5,11,20,0.8)"
            stroke={strokeColor}
            strokeWidth="2"
          />
          <circle cx="148" cy="50" r="6" fill={coreGlow} />
          <circle cx="242" cy="50" r="3.5" fill={strokeColor} />
        </g>
      )}

      {id === 'titan' && (
        <g>
          {/* Heavy armored quad-rotor siege carrier (4 cells = 400x100) */}
          <polygon
            points="22,30 90,18 310,18 378,34 386,50 378,66 310,82 90,82 22,70 14,50"
            fill={fillPrimary}
            stroke={strokeColor}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Armored plating ribs */}
          <rect
            x="64"
            y="30"
            width="270"
            height="40"
            rx="8"
            fill="rgba(5,11,20,0.8)"
            stroke={strokeColor}
            strokeWidth="2.5"
          />
          <line x1="130" y1="20" x2="130" y2="80" stroke={strokeColor} strokeWidth="2" opacity="0.65" />
          <line x1="200" y1="20" x2="200" y2="80" stroke={strokeColor} strokeWidth="2" opacity="0.65" />
          <line x1="270" y1="20" x2="270" y2="80" stroke={strokeColor} strokeWidth="2" opacity="0.65" />
          {/* Shield emitter rings */}
          <circle cx="96" cy="50" r="11" fill="rgba(5,11,20,0.9)" stroke={coreGlow} strokeWidth="2.5" />
          <circle cx="200" cy="50" r="13" fill="rgba(5,11,20,0.9)" stroke={coreGlow} strokeWidth="2.5" />
          <circle cx="304" cy="50" r="11" fill="rgba(5,11,20,0.9)" stroke={coreGlow} strokeWidth="2.5" />
          <circle cx="200" cy="50" r="5" fill={coreGlow} />
        </g>
      )}

      {id === 'leviathan' && (
        <g>
          {/* Flagship electronic warfare dreadnought drone (5 cells = 500x100) */}
          <polygon
            points="16,50 48,22 146,12 374,16 462,36 486,50 462,64 374,84 146,88 48,78"
            fill={fillPrimary}
            stroke={strokeColor}
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          {/* Superstructure spine */}
          <polygon
            points="66,50 112,30 388,30 444,50 388,70 112,70"
            fill="rgba(5,11,20,0.84)"
            stroke={strokeColor}
            strokeWidth="2.5"
          />
          {/* Reactor nodes along hull */}
          <circle cx="135" cy="50" r="10" fill="rgba(5,11,20,0.95)" stroke={coreGlow} strokeWidth="2.5" />
          <circle cx="235" cy="50" r="13" fill="rgba(5,11,20,0.95)" stroke={coreGlow} strokeWidth="3" />
          <circle cx="335" cy="50" r="10" fill="rgba(5,11,20,0.95)" stroke={coreGlow} strokeWidth="2.5" />
          <circle cx="235" cy="50" r="5" fill={coreGlow} />
          {/* EMP emitter fins */}
          <line x1="175" y1="14" x2="175" y2="30" stroke={coreGlow} strokeWidth="3" />
          <line x1="175" y1="70" x2="175" y2="86" stroke={coreGlow} strokeWidth="3" />
          <line x1="295" y1="14" x2="295" y2="30" stroke={coreGlow} strokeWidth="3" />
          <line x1="295" y1="70" x2="295" y2="86" stroke={coreGlow} strokeWidth="3" />
          <line x1="418" y1="50" x2="472" y2="50" stroke={strokeColor} strokeWidth="3" />
        </g>
      )}
      </g>
    </svg>
  );
}

export function HeroCommandDrone() {
  return (
    <svg
      viewBox="0 0 420 260"
      className="w-full max-w-[420px] h-auto drop-shadow-[0_0_28px_rgba(0,229,255,0.28)]"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="heroCore" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#00FFA3" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#00E5FF" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#00E5FF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hullMetal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10253F" />
          <stop offset="50%" stopColor="#0A1728" />
          <stop offset="100%" stopColor="#060E1B" />
        </linearGradient>
      </defs>

      {/* Outer orbital targeting ring */}
      <circle
        cx="210"
        cy="130"
        r="112"
        fill="none"
        stroke="#00E5FF"
        strokeOpacity="0.22"
        strokeWidth="1.5"
        strokeDasharray="10 8"
      />
      <circle
        cx="210"
        cy="130"
        r="86"
        fill="none"
        stroke="#00FFA3"
        strokeOpacity="0.18"
        strokeWidth="1"
      />

      {/* Quad rotor housings */}
      {[
        [92, 62],
        [328, 62],
        [92, 198],
        [328, 198],
      ].map(([cx, cy], i) => (
        <g key={i}>
          <line
            x1="210"
            y1="130"
            x2={cx}
            y2={cy}
            stroke="#00E5FF"
            strokeWidth="5"
            strokeOpacity="0.45"
          />
          <circle
            cx={cx}
            cy={cy}
            r="34"
            fill="rgba(5, 11, 20, 0.72)"
            stroke="#00E5FF"
            strokeWidth="2.5"
          />
          <circle
            cx={cx}
            cy={cy}
            r="24"
            fill="none"
            stroke="#00E5FF"
            strokeOpacity="0.35"
            strokeWidth="1.5"
            strokeDasharray="14 10"
          />
          <circle cx={cx} cy={cy} r="6" fill="#00FFA3" />
        </g>
      ))}

      {/* Central stealth fuselage */}
      <polygon
        points="210,34 252,82 262,158 210,224 158,158 168,82"
        fill="url(#hullMetal)"
        stroke="#00E5FF"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <polygon
        points="210,56 238,94 242,150 210,196 178,150 182,94"
        fill="#050B14"
        stroke="#00E5FF"
        strokeOpacity="0.5"
        strokeWidth="1.5"
      />

      {/* Energy reactor core */}
      <circle cx="210" cy="126" r="32" fill="url(#heroCore)" />
      <circle
        cx="210"
        cy="126"
        r="14"
        fill="#050B14"
        stroke="#00FFA3"
        strokeWidth="2.5"
      />
      <circle cx="210" cy="126" r="5" fill="#00FFA3" />

      {/* Sensor forward optics */}
      <line x1="210" y1="34" x2="210" y2="74" stroke="#00E5FF" strokeWidth="2.5" />
      <circle cx="210" cy="68" r="3.5" fill="#FF405C" />
    </svg>
  );
}
