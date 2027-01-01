'use client';

import { useState } from 'react';

export type CreatureVariant =
  | 'beanie-coffee'
  | 'bob-headphones'
  | 'hoodie-peeking'
  | 'cap-minimal'
  | 'resource-hood';

interface CreaturePalette {
  soft: string;
  accent: string;
  primary: string;
  stroke: string;
}

const CREATURE_PALETTES: Record<CreatureVariant, CreaturePalette> = {
  'beanie-coffee': {
    soft: '#c9e8da',
    accent: '#10b981',
    primary: '#0b6343',
    stroke: '#12261e',
  },
  'bob-headphones': {
    soft: '#ffe4e6',
    accent: '#f43f5e',
    primary: '#be123c',
    stroke: '#2a1219',
  },
  'hoodie-peeking': {
    soft: '#dbeafe',
    accent: '#3b82f6',
    primary: '#1d4ed8',
    stroke: '#131f38',
  },
  'cap-minimal': {
    soft: '#fef3c7',
    accent: '#f59e0b',
    primary: '#b45309',
    stroke: '#2b1d0c',
  },
  'resource-hood': {
    soft: '#ede9fe',
    accent: '#8b5cf6',
    primary: '#6d28d9',
    stroke: '#1f1638',
  },
};

interface DashboardCreatureProps {
  variant: CreatureVariant;
  isHovered?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export default function DashboardCreature({
  variant,
  isHovered: externalHover,
  size = 'md',
  className = '',
}: DashboardCreatureProps) {
  const [internalHover, setInternalHover] = useState(false);
  const active = Boolean(externalHover || internalHover);
  const palette = CREATURE_PALETTES[variant];

  const stroke = active ? palette.stroke : '#232c28';
  const accentStroke = active ? palette.primary : '#232c28';
  const fillSoft = active ? palette.soft : '#ffffff';
  const fillMuted = active ? palette.soft : '#f4f6f5';
  const fillAccent = active ? palette.accent : '#232c28';
  const dotFill = active ? palette.primary : '#64706b';

  const sizeClass =
    size === 'sm'
      ? variant === 'hoodie-peeking'
        ? 'w-[56px] h-[54px]'
        : 'w-[56px] h-[48px]'
      : variant === 'hoodie-peeking'
      ? 'w-[104px] h-[98px]'
      : variant === 'resource-hood'
      ? 'w-[96px] h-[90px]'
      : 'w-[104px] h-[86px]';

  const commonProps = {
    onMouseEnter: () => setInternalHover(true),
    onMouseLeave: () => setInternalHover(false),
    className: `inline-flex items-center justify-center transition-transform duration-300 ease-out cursor-pointer select-none ${
      active ? '-translate-y-0.5 scale-[1.04]' : ''
    } ${className}`,
  };

  if (variant === 'beanie-coffee') {
    return (
      <div {...commonProps} aria-hidden="true">
        <svg viewBox="0 0 116 96" className={`${sizeClass} overflow-visible`}>
          <g style={{ transition: 'all 250ms ease' }}>
            {/* Coffee cup & steam */}
            <path
              d="M17 55 C15 51, 19 48, 17 44 M22 54 C20 50, 24 47, 22 43"
              fill="none"
              stroke={active ? palette.accent : '#8b9691'}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <rect
              x="12"
              y="59"
              width="15"
              height="23"
              rx="2.5"
              fill={fillMuted}
              stroke={accentStroke}
              strokeWidth="1.75"
            />
            <path
              d="M27 64 H30 C32 64 32 73 30 73 H27"
              fill="none"
              stroke={accentStroke}
              strokeWidth="1.6"
            />
            <line x1="12" y1="65" x2="27" y2="65" stroke={accentStroke} strokeWidth="1.4" />

            {/* Beanie & head */}
            <path
              d="M52 24 C52 13, 76 13, 76 24 Z"
              fill={fillSoft}
              stroke={accentStroke}
              strokeWidth="1.75"
            />
            <circle cx="64" cy="13" r="3" fill={fillAccent} stroke={stroke} strokeWidth="1.4" />
            <rect
              x="48"
              y="22"
              width="32"
              height="6"
              rx="3"
              fill={fillSoft}
              stroke={stroke}
              strokeWidth="1.75"
            />
            <circle cx="64" cy="34" r="10.5" fill="#ffffff" stroke={stroke} strokeWidth="1.75" />
            <circle cx="60.5" cy="33.5" r="1.3" fill={stroke} />
            <circle cx="67.5" cy="33.5" r="1.3" fill={stroke} />
            <path d="M61 38 Q64 40.5 67 38" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />

            {/* Shoulders / sweater */}
            <path
              d="M42 60 C42 48, 86 48, 86 60 Z"
              fill={fillSoft}
              stroke={stroke}
              strokeWidth="1.75"
            />

            {/* Laptop */}
            <rect
              x="44"
              y="55"
              width="40"
              height="27"
              rx="4"
              fill="#ffffff"
              stroke={stroke}
              strokeWidth="1.85"
            />
            <circle cx="64" cy="68.5" r="3.2" fill={dotFill} />
            <line x1="8" y1="83" x2="108" y2="83" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    );
  }

  if (variant === 'bob-headphones') {
    return (
      <div {...commonProps} aria-hidden="true">
        <svg viewBox="0 0 116 96" className={`${sizeClass} overflow-visible`}>
          <g style={{ transition: 'all 250ms ease' }}>
            {/* Hair / hood */}
            <path
              d="M45 45 C44 21, 51 12, 64 12 C77 12, 84 21, 83 45 Z"
              fill={fillSoft}
              stroke={accentStroke}
              strokeWidth="1.75"
            />
            {/* Face */}
            <circle cx="64" cy="28" r="10.5" fill="#ffffff" stroke={stroke} strokeWidth="1.75" />
            <path
              d="M54 25 C58 20, 70 20, 74 25"
              fill="none"
              stroke={stroke}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle cx="60.5" cy="28.5" r="1.3" fill={stroke} />
            <circle cx="67.5" cy="28.5" r="1.3" fill={stroke} />
            <path d="M61 32.5 Q64 35 67 32.5" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />

            {/* Shoulders */}
            <path
              d="M43 58 C43 44, 85 44, 85 58 Z"
              fill={fillSoft}
              stroke={stroke}
              strokeWidth="1.75"
            />

            {/* Laptop */}
            <rect
              x="44"
              y="54"
              width="40"
              height="27"
              rx="4"
              fill="#ffffff"
              stroke={stroke}
              strokeWidth="1.85"
            />
            <circle cx="64" cy="67.5" r="3.2" fill={dotFill} />

            {/* Side mug */}
            <rect
              x="89"
              y="66"
              width="12"
              height="15"
              rx="2.5"
              fill={fillMuted}
              stroke={accentStroke}
              strokeWidth="1.65"
            />
            <path
              d="M101 70 H103.5 C105 70 105 77 103.5 77 H101"
              fill="none"
              stroke={accentStroke}
              strokeWidth="1.5"
            />
            <line x1="8" y1="82" x2="108" y2="82" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    );
  }

  if (variant === 'hoodie-peeking') {
    return (
      <div {...commonProps} aria-hidden="true">
        <svg viewBox="0 0 116 112" className={`${sizeClass} overflow-visible`}>
          <g style={{ transition: 'all 250ms ease' }}>
            {/* Tall cat-ear hoodie */}
            <path
              d="M46 65 L46 14 L56 22 L72 22 L82 14 L82 65 Z"
              fill={fillSoft}
              stroke={accentStroke}
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            {/* Inner hood opening & face */}
            <circle cx="64" cy="43" r="13" fill="#ffffff" stroke={stroke} strokeWidth="1.7" />
            <path
              d="M54 39 C58 34, 70 34, 74 39"
              fill={fillAccent}
              stroke={stroke}
              strokeWidth="1.4"
            />
            <circle cx="60" cy="44" r="1.3" fill={stroke} />
            <circle cx="68" cy="44" r="1.3" fill={stroke} />
            <path d="M61.5 48.5 Q64 51 66.5 48.5" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />

            {/* Laptop */}
            <rect
              x="43"
              y="69"
              width="42"
              height="27"
              rx="4"
              fill="#ffffff"
              stroke={stroke}
              strokeWidth="1.85"
            />
            <circle cx="64" cy="82.5" r="3.2" fill={dotFill} />

            {/* Bottle / tumbler on right */}
            <rect
              x="90"
              y="72"
              width="11"
              height="24"
              rx="3.5"
              fill={fillMuted}
              stroke={accentStroke}
              strokeWidth="1.65"
            />
            <path
              d="M95.5 72 V64 L99 61"
              fill="none"
              stroke={accentStroke}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line x1="8" y1="97" x2="108" y2="97" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    );
  }

  if (variant === 'cap-minimal') {
    return (
      <div {...commonProps} aria-hidden="true">
        <svg viewBox="0 0 116 96" className={`${sizeClass} overflow-visible`}>
          <g style={{ transition: 'all 250ms ease' }}>
            {/* Head + cap/hairline */}
            <circle cx="64" cy="28" r="13.5" fill="#ffffff" stroke={stroke} strokeWidth="1.8" />
            <path
              d="M50.5 26 C53 16, 75 16, 77.5 26 Z"
              fill={fillSoft}
              stroke={accentStroke}
              strokeWidth="1.65"
            />
            <circle cx="59.5" cy="29.5" r="1.4" fill={stroke} />
            <circle cx="68.5" cy="29.5" r="1.4" fill={stroke} />
            <path d="M61.5 34 Q64 36.2 66.5 34" fill="none" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />

            {/* Shoulders */}
            <path
              d="M42 58 C42 43, 86 43, 86 58 Z"
              fill={fillSoft}
              stroke={stroke}
              strokeWidth="1.75"
            />

            {/* Laptop */}
            <rect
              x="40"
              y="55"
              width="48"
              height="28"
              rx="4.5"
              fill="#ffffff"
              stroke={stroke}
              strokeWidth="1.85"
            />
            <circle cx="64" cy="69" r="3.4" fill={dotFill} />
            <line x1="8" y1="84" x2="108" y2="84" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    );
  }

  // 'resource-hood' (for Resource Hub card & AI Assistant header)
  return (
    <div {...commonProps} aria-hidden="true">
      <svg viewBox="0 0 112 104" className={`${sizeClass} overflow-visible`}>
        <g style={{ transition: 'all 250ms ease' }}>
          {/* Outer hood */}
          <path
            d="M37 49 C35 23, 43 10, 56 10 C69 10, 77 23, 75 49 Z"
            fill={fillSoft}
            stroke={accentStroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Face */}
          <circle cx="56" cy="27" r="11.5" fill="#ffffff" stroke={stroke} strokeWidth="1.75" />
          {/* Glasses */}
          <circle cx="51.5" cy="26.5" r="3.6" fill="none" stroke={stroke} strokeWidth="1.45" />
          <circle cx="60.5" cy="26.5" r="3.6" fill="none" stroke={stroke} strokeWidth="1.45" />
          <line x1="55.1" y1="26.5" x2="56.9" y2="26.5" stroke={stroke} strokeWidth="1.4" />
          <circle cx="51.5" cy="26.5" r="1" fill={stroke} />
          <circle cx="60.5" cy="26.5" r="1" fill={stroke} />
          <path d="M53.5 33 Q56 35 58.5 33" fill="none" stroke={stroke} strokeWidth="1.35" strokeLinecap="round" />

          {/* Shoulders */}
          <path
            d="M34 58 C34 45, 78 45, 78 58 Z"
            fill={fillSoft}
            stroke={stroke}
            strokeWidth="1.75"
            strokeLinejoin="round"
          />

          {/* Laptop */}
          <rect
            x="33"
            y="57"
            width="46"
            height="29"
            rx="4"
            fill="#ffffff"
            stroke={stroke}
            strokeWidth="1.85"
          />
          <circle cx="56" cy="71.5" r="3.2" fill={dotFill} />
          <line x1="12" y1="86" x2="100" y2="86" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
}
