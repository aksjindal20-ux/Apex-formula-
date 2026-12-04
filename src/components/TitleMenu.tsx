import React from 'react';
import {
  Flag,
  Trophy,
  Wrench,
  Sliders,
  User,
  Settings,
  Globe,
  Maximize,
  Volume2,
  VolumeX,
  Car,
  ChevronRight,
} from 'lucide-react';
import type { ActiveMenuModal, CareerSave, CircuitInfo, DriverInfo, RaceConfig, TeamInfo } from '../data/types';

interface TitleMenuProps {
  config: RaceConfig;
  circuit: CircuitInfo;
  team: TeamInfo;
  driver: DriverInfo;
  career: CareerSave;
  muted: boolean;
  onQuickStart: () => void;
  onOpenModal: (modal: ActiveMenuModal) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  circuit,
  team,
  driver,
  career,
  muted,
  onQuickStart,
  onOpenModal,
  onToggleMute,
  onToggleFullscreen,
}) => {
  const navItems: Array<{ id: ActiveMenuModal; label: string; sub: string; icon: React.ReactNode }> = [
    {
      id: 'career',
      label: 'Career & Championship',
      sub: `Season ${career.season} · Round ${career.currentRound + 1}/10`,
      icon: <Trophy className="w-4 h-4" />,
    },
    {
      id: 'race-config',
      label: 'Grand Prix & Modes',
      sub: 'GP · Qualifying · Sprint · Time Trial · Practice',
      icon: <Flag className="w-4 h-4" />,
    },
    {
      id: 'garage',
      label: 'Garage & Livery',
      sub: `${team.shortName} · #${driver.number} ${driver.shortCode}`,
      icon: <Car className="w-4 h-4" />,
    },
    {
      id: 'setup',
      label: 'Car Setup',
      sub: 'Aero · Diff · Suspension · Brakes · Fuel',
      icon: <Wrench className="w-4 h-4" />,
    },
    {
      id: 'multiplayer',
      label: 'Multiplayer',
      sub: 'Online Lobby · Cross-Platform Architecture',
      icon: <Globe className="w-4 h-4" />,
    },
    {
      id: 'profile',
      label: 'Driver Profile',
      sub: `${career.stats.wins} Wins · ${career.stats.careerPoints} Pts`,
      icon: <User className="w-4 h-4" />,
    },
    {
      id: 'settings',
      label: 'Settings & Wheel',
      sub: 'Graphics · Wheel Calibration · Audio · HUD',
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-6 md:p-10">
      {/* Subtle left contrast scrim over negative space only (never obscures hero car on right) */}
      <div
        className="fixed inset-y-0 left-0 w-full md:w-[46%] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(9,11,16,0.92) 0%, rgba(9,11,16,0.78) 68%, rgba(9,11,16,0) 100%)',
        }}
      />

      {/* Top row: Bespoke SVG Motorsport Title Lockup + right utility buttons */}
      <div className="relative z-10 flex items-start justify-between gap-4">
        <div className="pointer-events-auto">
          {/* Bespoke inline SVG Motorsport Emblem Lockup */}
          <svg
            viewBox="0 0 430 78"
            className="w-[290px] sm:w-[370px] h-auto"
            role="img"
            aria-label="Apex Formula Championship Simulator"
          >
            <polygon points="8,58 40,12 68,12 36,58" fill="#DC2626" />
            <polygon points="48,58 72,24 90,24 66,58" fill="#F8FAFC" />
            <rect x="8" y="66" width="406" height="2" fill="rgba(248,250,252,0.22)" />
            <rect x="8" y="66" width="94" height="2" fill="#DC2626" />
            <text
              x="98"
              y="39"
              fill="#F8FAFC"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontStyle="italic"
              fontSize="32"
              letterSpacing="2"
            >
              APEX FORMULA
            </text>
            <text
              x="100"
              y="57"
              fill="#94A3B8"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="500"
              fontSize="11"
              letterSpacing="2.4"
            >
              WORLD CHAMPIONSHIP SIMULATOR
            </text>
          </svg>
        </div>

        {/* Top-right compact utility buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="w-10 h-10 flex items-center justify-center bg-[#111520]/90 hover:bg-[#1B2232] text-slate-200 border border-white/15 rounded transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label="Toggle fullscreen"
            className="w-10 h-10 flex items-center justify-center bg-[#111520]/90 hover:bg-[#1B2232] text-slate-200 border border-white/15 rounded transition-colors cursor-pointer"
          >
            <Maximize className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Left Navigation Stack */}
      <div className="relative z-10 flex flex-col max-w-md my-auto py-4 pointer-events-auto">
        {/* Current Active Weekend Metadata (clean unboxed text) */}
        <div className="mb-4 text-xs text-slate-300 font-mono-num flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-red-400 font-semibold">{circuit.grandPrixName}</span>
          <span aria-hidden="true">·</span>
          <span>{circuit.name}</span>
          <span aria-hidden="true">·</span>
          <span>{circuit.lengthKm.toFixed(2)} km</span>
          <span aria-hidden="true">·</span>
          <span>{circuit.corners} Turns</span>
        </div>

        {/* Primary Start CTA */}
        <button
          type="button"
          data-start="true"
          onClick={onQuickStart}
          className="group w-full flex items-center justify-between px-6 py-4 mb-5 bg-[#DC2626] hover:bg-[#EF4444] active:scale-[0.99] text-white font-display font-bold text-xl tracking-wider uppercase rounded transition-all cursor-pointer shadow-lg shadow-red-950/50"
        >
          <span className="flex items-center gap-3">
            <Flag className="w-5 h-5" />
            <span>Race Now</span>
          </span>
          <span className="text-xs font-mono-num font-medium tracking-normal opacity-90 flex items-center gap-1">
            ENTER
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </span>
        </button>

        {/* Secondary Game Menu List */}
        <nav aria-label="Main game navigation" className="flex flex-col divide-y divide-white/10 bg-[#0D1119]/88 border border-white/12 rounded overflow-hidden">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenModal(item.id)}
              className="group flex items-center justify-between px-4 py-2.5 text-left hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="text-slate-400 group-hover:text-red-400 transition-colors shrink-0">
                  {item.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-100 leading-tight whitespace-nowrap truncate">
                    {item.label}
                  </span>
                  <span className="block text-[11px] text-slate-400 leading-tight truncate mt-0.5">
                    {item.sub}
                  </span>
                </span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          ))}
        </nav>
      </div>

      {/* Bottom Safe Margin: Single flat borderless control-hint line + team readout */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300/90">
        <div className="font-mono-num tracking-wide">
          W/S Throttle &amp; Brake · A/D Steer · E DRS · Q ERS · C Camera · B Pit Box · Esc Pause
        </div>
        <div className="hidden md:flex items-center gap-2 text-xs text-slate-300 font-mono-num">
          <span
            className="inline-block w-2.5 h-2.5 rounded-sm"
            style={{ backgroundColor: team.primaryColor }}
          />
          <span className="text-slate-100 font-semibold">{team.name}</span>
          <span aria-hidden="true">/</span>
          <span>{driver.name}</span>
          <button
            type="button"
            onClick={() => onOpenModal('settings')}
            className="pointer-events-auto ml-2 inline-flex items-center gap-1 text-slate-400 hover:text-white underline-offset-4 hover:underline cursor-pointer"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Wheel &amp; Controls</span>
          </button>
        </div>
      </div>
    </div>
  );
};
