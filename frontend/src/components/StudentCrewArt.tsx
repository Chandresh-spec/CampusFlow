'use client';

import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

export interface ArtTheme {
  id: string;
  label: string;
  primary: string;
  soft: string;
  accent: string;
}

export const ART_THEMES: ArtTheme[] = [
  {
    id: 'emerald',
    label: 'Emerald',
    primary: '#0b6343',
    soft: '#c9e8da',
    accent: '#10b981',
  },
  {
    id: 'rose',
    label: 'Rose',
    primary: '#be123c',
    soft: '#ffe4e6',
    accent: '#f43f5e',
  },
  {
    id: 'cobalt',
    label: 'Cobalt',
    primary: '#1d4ed8',
    soft: '#dbeafe',
    accent: '#3b82f6',
  },
  {
    id: 'amber',
    label: 'Amber',
    primary: '#b45309',
    soft: '#fef3c7',
    accent: '#f59e0b',
  },
  {
    id: 'plum',
    label: 'Plum',
    primary: '#6d28d9',
    soft: '#ede9fe',
    accent: '#8b5cf6',
  },
  {
    id: 'teal',
    label: 'Teal',
    primary: '#0f766e',
    soft: '#ccfbf1',
    accent: '#14b8a6',
  },
];

export interface StudentCharacter {
  id: string;
  name: string;
  meta: string;
  activity: string;
  sampleId: string;
  defaultThemeIndex: number;
}

export const STUDENT_CHARACTERS: StudentCharacter[] = [
  {
    id: 'aarav',
    name: 'Aarav',
    meta: "CS '27",
    activity: 'Reviewing CS-301 lecture notes',
    sampleId: 'CF-2026-CS01',
    defaultThemeIndex: 0, // Emerald
  },
  {
    id: 'priya',
    name: 'Priya',
    meta: "CS '27",
    activity: 'Drafting notes in NexusAI study room',
    sampleId: 'CF-2026-CS02',
    defaultThemeIndex: 1, // Rose
  },
  {
    id: 'kabir',
    name: 'Kabir',
    meta: "ECE '26",
    activity: 'Solving Signals & Systems doubts',
    sampleId: 'CF-2026-EC03',
    defaultThemeIndex: 2, // Cobalt
  },
  {
    id: 'rohan',
    name: 'Rohan',
    meta: "CS '28",
    activity: 'Preparing DBMS quiz flashcards',
    sampleId: 'CF-2026-CS04',
    defaultThemeIndex: 3, // Amber
  },
  {
    id: 'meera',
    name: 'Meera',
    meta: "AI '27",
    activity: 'Summarizing ML research papers',
    sampleId: 'CF-2026-AI05',
    defaultThemeIndex: 4, // Plum
  },
];

interface StudentCrewArtProps {
  statusMessage: string;
  onSelectCharacter?: (character: StudentCharacter) => void;
  compact?: boolean;
  minimal?: boolean;
}

export default function StudentCrewArt({
  statusMessage,
  onSelectCharacter,
  compact = false,
  minimal = false,
}: StudentCrewArtProps) {
  // Currently selected (clicked) student, defaults to Aarav as in the design
  const [selectedId, setSelectedId] = useState<string>('aarav');
  // Currently hovered student — only this student lights up while hovering
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  // Per-student color index so clicking a student cycles ONLY that student's color
  const [charThemeIndices, setCharThemeIndices] = useState<Record<string, number>>({
    aarav: 0,
    priya: 1,
    kabir: 2,
    rohan: 3,
    meera: 4,
  });

  // While hovering a student, ONLY the hovered student shows its color;
  // when not hovering, only the selected student shows its color.
  const activeId = hoveredId ?? selectedId;

  const displayStudent =
    STUDENT_CHARACTERS.find((s) => s.id === activeId) || STUDENT_CHARACTERS[0];

  const getThemeFor = (id: string): ArtTheme => {
    const idx = charThemeIndices[id] ?? 0;
    return ART_THEMES[idx % ART_THEMES.length];
  };

  const displayTheme = getThemeFor(activeId);

  const handleCharacterClick = (character: StudentCharacter) => {
    if (selectedId === character.id) {
      // Cycle ONLY this student's color
      setCharThemeIndices((prev) => ({
        ...prev,
        [character.id]: ((prev[character.id] ?? 0) + 1) % ART_THEMES.length,
      }));
    } else {
      setSelectedId(character.id);
    }
    onSelectCharacter?.(character);
  };

  const strokeDefault = '#26302d';
  const strokeMuted = '#2c3532';

  const getCharColors = (id: string) => {
    const isActive = activeId === id;
    const theme = getThemeFor(id);
    return {
      isActive,
      theme,
      secondary: isActive ? theme.soft : '#f7f8f8',
      laptopBg: '#ffffff',
      dot: isActive ? theme.primary : '#7c8783',
      stroke: isActive ? '#17211d' : strokeMuted,
      propFill: isActive ? theme.soft : '#f5f6f6',
      propStroke: isActive ? theme.primary : strokeDefault,
    };
  };

  const cAarav = getCharColors('aarav');
  const cPriya = getCharColors('priya');
  const cKabir = getCharColors('kabir');
  const cRohan = getCharColors('rohan');
  const cMeera = getCharColors('meera');

  const svgTransition = {
    transition: 'fill 220ms ease, stroke 220ms ease',
  };

  return (
    <div className="w-full flex flex-col items-center">
      {/* Floating Status Pill — always keeps fixed CampusFlow emerald system color */}
      {!compact && !minimal && (
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#d7ebe1] bg-[#eef7f3] text-[#0b6343] text-[12.5px] font-medium mb-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <ShieldCheck size={14} strokeWidth={2.2} />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* White Line-Art Illustration Card */}
      <div className={`w-full bg-white border border-[#e6ebe8] overflow-hidden select-none ${minimal ? 'rounded-xl' : 'rounded-2xl shadow-[0_2px_14px_rgba(15,23,42,0.035)]'}`}>
        <div className={minimal ? 'px-3 pt-4 pb-2' : compact ? 'px-4 pt-6 pb-3' : 'px-6 sm:px-10 pt-10 pb-6'}>
          <svg
            viewBox="0 0 560 195"
            className="w-full h-auto overflow-visible"
            aria-label="Interactive illustration of five students studying on laptops"
            onMouseLeave={() => setHoveredId(null)}
          >
            {/* Desk Baseline */}
            <line
              x1="44"
              y1="168"
              x2="516"
              y2="168"
              stroke="#2d3633"
              strokeWidth="1.6"
              strokeLinecap="round"
            />

            {/* ── 1. Aarav (Left, cap + steaming coffee mug) ── */}
            <g
              onMouseEnter={() => setHoveredId('aarav')}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => handleCharacterClick(STUDENT_CHARACTERS[0])}
              className="cursor-pointer transition-transform duration-200 hover:-translate-y-1"
              style={{ transformOrigin: '108px 168px' }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCharacterClick(STUDENT_CHARACTERS[0]);
                }
              }}
              aria-label="Aarav — hover to highlight, click to change color"
            >
              {/* Invisible hit area for smooth hovering */}
              <rect x="48" y="60" width="98" height="112" fill="transparent" />

              {/* Coffee Mug & Steam */}
              <path
                d="M 55 123 C 54 119 56 116 55 112"
                fill="none"
                stroke={cAarav.isActive ? cAarav.theme.primary : '#9aa39f'}
                strokeWidth="1.2"
                strokeLinecap="round"
                style={svgTransition}
              />
              <path
                d="M 61 122 C 60 117 63 114 61 109"
                fill="none"
                stroke={cAarav.isActive ? cAarav.theme.primary : '#9aa39f'}
                strokeWidth="1.2"
                strokeLinecap="round"
                style={svgTransition}
              />
              <path
                d="M 67 123 C 66 119 68 117 67 113"
                fill="none"
                stroke={cAarav.isActive ? cAarav.theme.primary : '#9aa39f'}
                strokeWidth="1.2"
                strokeLinecap="round"
                style={svgTransition}
              />
              <rect
                x="53"
                y="130"
                width="16"
                height="38"
                rx="2"
                fill={cAarav.propFill}
                stroke={cAarav.propStroke}
                strokeWidth="1.4"
                style={svgTransition}
              />
              <line
                x1="51"
                y1="130"
                x2="71"
                y2="130"
                stroke={cAarav.propStroke}
                strokeWidth="1.6"
                strokeLinecap="round"
                style={svgTransition}
              />
              <line
                x1="53"
                y1="143"
                x2="69"
                y2="143"
                stroke={cAarav.propStroke}
                strokeWidth="1.2"
                opacity="0.7"
                style={svgTransition}
              />

              {/* Shoulders / Sweater */}
              <path
                d="M 80 135 C 80 117 88 109 109 109 C 130 109 138 117 138 135 Z"
                fill={cAarav.secondary}
                stroke={cAarav.stroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
                style={svgTransition}
              />

              {/* Neck */}
              <rect
                x="104"
                y="102"
                width="10"
                height="9"
                fill="#ffffff"
                stroke={cAarav.stroke}
                strokeWidth="1.3"
                style={svgTransition}
              />

              {/* Face */}
              <circle
                cx="109"
                cy="92"
                r="15"
                fill="#ffffff"
                stroke={cAarav.stroke}
                strokeWidth="1.5"
                style={svgTransition}
              />
              <circle cx="104" cy="94" r="1.4" fill="#1f2937" />
              <circle cx="114" cy="94" r="1.4" fill="#1f2937" />
              <path
                d="M 105.5 99.5 Q 109 102.5 112.5 99.5"
                fill="none"
                stroke="#1f2937"
                strokeWidth="1.3"
                strokeLinecap="round"
              />

              {/* Cap */}
              <path
                d="M 92 85 C 92 72 99 67 109 67 C 119 67 126 72 126 85 Z"
                fill={cAarav.isActive ? cAarav.theme.primary : '#ffffff'}
                stroke={cAarav.stroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
                style={svgTransition}
              />
              <circle
                cx="109"
                cy="66.5"
                r="1.8"
                fill={cAarav.isActive ? cAarav.theme.primary : '#ffffff'}
                stroke={cAarav.stroke}
                strokeWidth="1.2"
                style={svgTransition}
              />
              <path
                d="M 91 85 L 128 85 C 127 89 92 89 91 85 Z"
                fill={cAarav.isActive ? cAarav.theme.primary : '#e8ecea'}
                stroke={cAarav.stroke}
                strokeWidth="1.4"
                strokeLinejoin="round"
                style={svgTransition}
              />

              {/* Laptop */}
              <rect
                x="78"
                y="129"
                width="62"
                height="39"
                rx="3"
                fill={cAarav.laptopBg}
                stroke={cAarav.stroke}
                strokeWidth="1.6"
                style={svgTransition}
              />
              <circle
                cx="109"
                cy="148.5"
                r="2.4"
                fill={cAarav.dot}
                style={svgTransition}
              />
            </g>

            {/* ── 2. Priya (Bob hair + small cup) ── */}
            <g
              onMouseEnter={() => setHoveredId('priya')}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => handleCharacterClick(STUDENT_CHARACTERS[1])}
              className="cursor-pointer transition-transform duration-200 hover:-translate-y-1"
              style={{ transformOrigin: '198px 168px' }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCharacterClick(STUDENT_CHARACTERS[1]);
                }
              }}
              aria-label="Priya — hover to highlight, click to change color"
            >
              <rect x="160" y="65" width="94" height="107" fill="transparent" />

              {/* Small Desk Cup */}
              <rect
                x="231"
                y="141"
                width="14"
                height="27"
                rx="2"
                fill={cPriya.propFill}
                stroke={cPriya.propStroke}
                strokeWidth="1.4"
                style={svgTransition}
              />
              <path
                d="M 245 147 C 250 147 250 158 245 158"
                fill="none"
                stroke={cPriya.propStroke}
                strokeWidth="1.3"
                style={svgTransition}
              />

              {/* Back Bob Hair */}
              <path
                d="M 177 104 C 176 80 185 71 198 71 C 211 71 220 80 219 104 C 219 111 215 113 211 113 L 185 113 C 181 113 177 111 177 104 Z"
                fill={cPriya.isActive ? cPriya.theme.primary : '#e8ecea'}
                stroke={cPriya.stroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
                style={svgTransition}
              />

              {/* Shoulders */}
              <path
                d="M 173 135 C 173 121 182 114 198 114 C 214 114 223 121 223 135 Z"
                fill={cPriya.secondary}
                stroke={cPriya.stroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
                style={svgTransition}
              />

              {/* Face */}
              <circle
                cx="198"
                cy="95"
                r="13.5"
                fill="#ffffff"
                stroke={cPriya.stroke}
                strokeWidth="1.5"
                style={svgTransition}
              />
              <path
                d="M 185 92 C 186 81 193 78 201 79 C 206 80 210 83 211 89 C 206 86 199 86 192 90 C 189 91 187 92 185 92 Z"
                fill={cPriya.isActive ? cPriya.theme.primary : '#dfe5e2'}
                stroke={cPriya.stroke}
                strokeWidth="1.3"
                strokeLinejoin="round"
                style={svgTransition}
              />
              <circle cx="193.5" cy="96" r="1.3" fill="#1f2937" />
              <circle cx="202.5" cy="96" r="1.3" fill="#1f2937" />
              <path
                d="M 195 101 Q 198 103.5 201 101"
                fill="none"
                stroke="#1f2937"
                strokeWidth="1.3"
                strokeLinecap="round"
              />

              {/* Laptop */}
              <rect
                x="167"
                y="129"
                width="62"
                height="39"
                rx="3"
                fill={cPriya.laptopBg}
                stroke={cPriya.stroke}
                strokeWidth="1.6"
                style={svgTransition}
              />
              <circle
                cx="198"
                cy="148.5"
                r="2.4"
                fill={cPriya.dot}
                style={svgTransition}
              />
            </g>

            {/* ── 3. Kabir (Center — tall hood + water bottle) ── */}
            <g
              onMouseEnter={() => setHoveredId('kabir')}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => handleCharacterClick(STUDENT_CHARACTERS[2])}
              className="cursor-pointer transition-transform duration-200 hover:-translate-y-1"
              style={{ transformOrigin: '286px 168px' }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCharacterClick(STUDENT_CHARACTERS[2]);
                }
              }}
              aria-label="Kabir — hover to highlight, click to change color"
            >
              <rect x="252" y="48" width="84" height="124" fill="transparent" />

              {/* Water Bottle */}
              <rect
                x="323"
                y="126"
                width="10"
                height="42"
                rx="2.5"
                fill={cKabir.propFill}
                stroke={cKabir.propStroke}
                strokeWidth="1.4"
                style={svgTransition}
              />
              <rect
                x="325.5"
                y="121"
                width="5"
                height="5"
                rx="1"
                fill={cKabir.isActive ? cKabir.theme.primary : '#ffffff'}
                stroke={cKabir.propStroke}
                strokeWidth="1.3"
                style={svgTransition}
              />

              {/* Tall Hood / Cape Frame */}
              <path
                d="M 262 117 L 262 56 C 262 53 266 53 269 57 C 273 61 299 61 303 57 C 306 53 310 53 310 56 L 310 117 C 310 120 308 122 305 122 L 267 122 C 264 122 262 120 262 117 Z"
                fill={cKabir.isActive ? cKabir.theme.soft : '#ffffff'}
                stroke={cKabir.stroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
                style={svgTransition}
              />

              {/* Inner Hood Curve */}
              <path
                d="M 269 92 C 269 78 276 72 286 72 C 296 72 303 78 303 92 C 303 102 296 108 286 108 C 276 108 269 102 269 92 Z"
                fill={cKabir.isActive ? cKabir.theme.primary : '#e8ecea'}
                stroke={cKabir.stroke}
                strokeWidth="1.4"
                style={svgTransition}
              />

              {/* Face */}
              <circle
                cx="286"
                cy="91"
                r="12"
                fill="#ffffff"
                stroke={cKabir.stroke}
                strokeWidth="1.4"
                style={svgTransition}
              />
              <path
                d="M 275 86 C 278 78 294 78 297 86 C 292 84 282 84 275 86 Z"
                fill={cKabir.isActive ? cKabir.theme.primary : '#ffffff'}
                stroke={cKabir.stroke}
                strokeWidth="1.2"
                strokeLinejoin="round"
                style={svgTransition}
              />
              <circle cx="282" cy="91.5" r="1.2" fill="#1f2937" />
              <circle cx="290" cy="91.5" r="1.2" fill="#1f2937" />
              <path
                d="M 281.5 96 Q 286 100.5 290.5 96"
                fill="none"
                stroke="#1f2937"
                strokeWidth="1.35"
                strokeLinecap="round"
              />

              {/* Laptop */}
              <rect
                x="255"
                y="129"
                width="62"
                height="39"
                rx="3"
                fill={cKabir.laptopBg}
                stroke={cKabir.stroke}
                strokeWidth="1.6"
                style={svgTransition}
              />
              <circle
                cx="286"
                cy="148.5"
                r="2.4"
                fill={cKabir.dot}
                style={svgTransition}
              />
            </g>

            {/* ── 4. Rohan (Minimal cap/beanie + calm smile) ── */}
            <g
              onMouseEnter={() => setHoveredId('rohan')}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => handleCharacterClick(STUDENT_CHARACTERS[3])}
              className="cursor-pointer transition-transform duration-200 hover:-translate-y-1"
              style={{ transformOrigin: '374px 168px' }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCharacterClick(STUDENT_CHARACTERS[3]);
                }
              }}
              aria-label="Rohan — hover to highlight, click to change color"
            >
              <rect x="339" y="65" width="70" height="107" fill="transparent" />

              {/* Shoulders */}
              <path
                d="M 349 135 C 349 121 358 113 374 113 C 390 113 399 121 399 135 Z"
                fill={cRohan.secondary}
                stroke={cRohan.stroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
                style={svgTransition}
              />

              {/* Neck */}
              <rect
                x="369"
                y="105"
                width="10"
                height="9"
                fill="#ffffff"
                stroke={cRohan.stroke}
                strokeWidth="1.3"
                style={svgTransition}
              />

              {/* Head */}
              <circle
                cx="374"
                cy="93"
                r="14"
                fill="#ffffff"
                stroke={cRohan.stroke}
                strokeWidth="1.5"
                style={svgTransition}
              />

              {/* Short Hair / Minimal Beanie Rim */}
              <path
                d="M 360 88 C 360 76 366 71 374 71 C 382 71 388 76 388 88 C 384 83 364 83 360 88 Z"
                fill={cRohan.isActive ? cRohan.theme.primary : '#ffffff'}
                stroke={cRohan.stroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
                style={svgTransition}
              />
              <path
                d="M 361 84 C 367 80 381 80 387 84"
                fill="none"
                stroke={cRohan.stroke}
                strokeWidth="1.3"
                strokeLinecap="round"
                style={svgTransition}
              />

              {/* Eyes & Smile */}
              <circle cx="369.5" cy="94" r="1.3" fill="#1f2937" />
              <circle cx="378.5" cy="94" r="1.3" fill="#1f2937" />
              <path
                d="M 370.5 99.5 Q 374 102.5 377.5 99.5"
                fill="none"
                stroke="#1f2937"
                strokeWidth="1.3"
                strokeLinecap="round"
              />

              {/* Laptop */}
              <rect
                x="343"
                y="129"
                width="62"
                height="39"
                rx="3"
                fill={cRohan.laptopBg}
                stroke={cRohan.stroke}
                strokeWidth="1.6"
                style={svgTransition}
              />
              <circle
                cx="374"
                cy="148.5"
                r="2.4"
                fill={cRohan.dot}
                style={svgTransition}
              />
            </g>

            {/* ── 5. Meera (Long draped hair/shawl + round glasses) ── */}
            <g
              onMouseEnter={() => setHoveredId('meera')}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => handleCharacterClick(STUDENT_CHARACTERS[4])}
              className="cursor-pointer transition-transform duration-200 hover:-translate-y-1"
              style={{ transformOrigin: '458px 168px' }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCharacterClick(STUDENT_CHARACTERS[4]);
                }
              }}
              aria-label="Meera — hover to highlight, click to change color"
            >
              <rect x="422" y="62" width="72" height="110" fill="transparent" />

              {/* Draped Long Hair / Shawl */}
              <path
                d="M 432 135 L 434 99 C 435 76 444 68 458 68 C 472 68 481 76 482 99 L 484 135 Z"
                fill={cMeera.isActive ? cMeera.theme.primary : '#e8ecea'}
                stroke={cMeera.stroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
                style={svgTransition}
              />

              {/* Shoulders / Collar */}
              <path
                d="M 437 135 C 437 121 445 114 458 114 C 471 114 479 121 479 135 Z"
                fill={cMeera.secondary}
                stroke={cMeera.stroke}
                strokeWidth="1.4"
                strokeLinejoin="round"
                style={svgTransition}
              />

              {/* Face */}
              <circle
                cx="458"
                cy="92"
                r="13.5"
                fill="#ffffff"
                stroke={cMeera.stroke}
                strokeWidth="1.5"
                style={svgTransition}
              />
              <path
                d="M 446 86 C 450 77 466 77 470 86 C 464 81 452 81 446 86 Z"
                fill={cMeera.isActive ? cMeera.theme.primary : '#ffffff'}
                stroke={cMeera.stroke}
                strokeWidth="1.2"
                strokeLinejoin="round"
                style={svgTransition}
              />

              {/* Round Glasses */}
              <circle
                cx="452.5"
                cy="92.5"
                r="4.6"
                fill={cMeera.isActive ? cMeera.theme.soft : '#ffffff'}
                fillOpacity="0.45"
                stroke="#1f2937"
                strokeWidth="1.4"
                style={svgTransition}
              />
              <circle
                cx="463.5"
                cy="92.5"
                r="4.6"
                fill={cMeera.isActive ? cMeera.theme.soft : '#ffffff'}
                fillOpacity="0.45"
                stroke="#1f2937"
                strokeWidth="1.4"
                style={svgTransition}
              />
              <line
                x1="457.1"
                y1="92.5"
                x2="458.9"
                y2="92.5"
                stroke="#1f2937"
                strokeWidth="1.4"
              />
              <circle cx="452.5" cy="92.5" r="1.2" fill="#1f2937" />
              <circle cx="463.5" cy="92.5" r="1.2" fill="#1f2937" />
              <path
                d="M 455 100 Q 458 102.2 461 100"
                fill="none"
                stroke="#1f2937"
                strokeWidth="1.25"
                strokeLinecap="round"
              />

              {/* Laptop */}
              <rect
                x="427"
                y="129"
                width="62"
                height="39"
                rx="3"
                fill={cMeera.laptopBg}
                stroke={cMeera.stroke}
                strokeWidth="1.6"
                style={svgTransition}
              />
              <circle
                cx="458"
                cy="148.5"
                r="2.4"
                fill={cMeera.dot}
                style={svgTransition}
              />
            </g>
          </svg>
        </div>

        {/* Bottom Caption Row */}
        {!minimal && (
          <div
            className={
              compact
                ? 'px-4 pb-5 pt-1 text-center'
                : 'px-6 sm:px-8 pb-5 pt-2 flex flex-wrap items-center justify-between gap-2 text-[12px]'
            }
          >
            <div className="flex items-center justify-center gap-2 text-[#5b6964]">
              <span
                className="inline-block w-2 h-2 rounded-full transition-colors duration-200"
                style={{ backgroundColor: displayTheme.primary }}
              />
              <span>
                <strong className="font-semibold text-[#2a3431]">
                  {displayStudent.name}
                </strong>{' '}
                · {displayStudent.meta} — {displayStudent.activity}
              </span>
            </div>

            {!compact && (
              <span className="text-[#7c8984]">
                Hover a student to highlight · click to recolor
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
