import React, { useMemo, useState } from 'react';
import { Camera, Pause, Volume2, VolumeX, Wrench, Radio } from 'lucide-react';
import type {
  CameraMode,
  HudSettings,
  RaceHudSnapshot,
  TireCompound,
} from '../data/types';
import { TIRE_COMPOUND_SPECS } from '../sim/physics';
import { formatLapTime } from '../sim/championship';

interface RacingHudProps {
  hud: RaceHudSnapshot;
  hudSettings: HudSettings;
  minimapPoints: Array<{ x: number; z: number; inDrs: boolean }>;
  muted: boolean;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onSelectPitCompound: (compound: TireCompound, toggleRequest: boolean) => void;
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'Chase',
  cockpit: 'Cockpit',
  halo: 'Halo',
  'tv-pod': 'TV Pod',
  'front-wing': 'Front Wing',
  rear: 'Rear',
  side: 'Side',
  broadcast: 'Broadcast',
};

const COMPOUNDS: TireCompound[] = ['soft', 'medium', 'hard', 'inter', 'wet'];

export const RacingHud: React.FC<RacingHudProps> = ({
  hud,
  hudSettings,
  minimapPoints,
  muted,
  onCycleCamera,
  onToggleMute,
  onPause,
  onSelectPitCompound,
}) => {
  const [pitPanelOpen, setPitPanelOpen] = useState(false);

  const minimapBounds = useMemo(() => {
    if (minimapPoints.length === 0) return { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of minimapPoints) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    return { minX: minX - 25, maxX: maxX + 25, minZ: minZ - 25, maxZ: maxZ + 25 };
  }, [minimapPoints]);

  if (!hudSettings.visible) {
    return (
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          aria-label="Pause race"
          className="w-9 h-9 flex items-center justify-center bg-[#0B0E15]/85 text-white border border-white/15 rounded cursor-pointer"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const p = hud.player;
  const compoundSpec = TIRE_COMPOUND_SPECS[p.tire.compound];
  const rpmRatio = Math.min(1, Math.max(0, (p.rpm - 4500) / (p.maxRpm - 4500)));
  const totalLeds = 15;
  const activeLeds = Math.round(rpmRatio * totalLeds);

  // Compact broadcast timing tower: top 5 + player if outside top 5
  const visibleTower = useMemo(() => {
    const top = hud.standings.slice(0, hudSettings.compactMode ? 4 : 6);
    if (!top.some((r) => r.isPlayer)) {
      const idx = hud.standings.findIndex((r) => r.isPlayer);
      if (idx >= 0) {
        return [...top.slice(0, top.length - 1), hud.standings[idx]];
      }
    }
    return top;
  }, [hud.standings, hudSettings.compactMode]);

  const projectMap = (x: number, z: number) => {
    const spanX = Math.max(1, minimapBounds.maxX - minimapBounds.minX);
    const spanZ = Math.max(1, minimapBounds.maxZ - minimapBounds.minZ);
    const scale = 128 / Math.max(spanX, spanZ);
    const ox = (140 - spanX * scale) * 0.5;
    const oz = (140 - spanZ * scale) * 0.5;
    return {
      cx: ox + (x - minimapBounds.minX) * scale,
      cy: oz + (z - minimapBounds.minZ) * scale,
    };
  };

  const trackPathD = useMemo(() => {
    if (minimapPoints.length === 0) return '';
    return (
      minimapPoints
        .map((pt, i) => {
          const { cx, cy } = projectMap(pt.x, pt.z);
          return `${i === 0 ? 'M' : 'L'}${cx.toFixed(1)},${cy.toFixed(1)}`;
        })
        .join(' ') + ' Z'
    );
  }, [minimapPoints, minimapBounds]);

  const flagBanner =
    hud.flag === 'yellow'
      ? { label: 'YELLOW FLAG — NO OVERTAKING', bg: 'bg-amber-400 text-slate-950' }
      : hud.flag === 'vsc'
        ? { label: 'VIRTUAL SAFETY CAR — HOLD DELTA', bg: 'bg-amber-400 text-slate-950' }
        : hud.flag === 'sc'
          ? { label: 'SAFETY CAR DEPLOYED', bg: 'bg-amber-400 text-slate-950' }
          : hud.flag === 'red'
            ? { label: 'RED FLAG — SESSION SUSPENDED', bg: 'bg-red-600 text-white' }
            : hud.flag === 'checkered'
              ? { label: 'CHECKERED FLAG', bg: 'bg-slate-100 text-slate-950' }
              : null;

  const avgDamage = Math.round(
    ((p.damage.frontWing + p.damage.rearWing + p.damage.suspensionFL + p.damage.suspensionFR) / 4) * 100
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none flex flex-col justify-between p-4">
      {/* TOP BAR ROW: Left Timing Tower | Center Lights/Flags/Radio | Right Controls & Minimap */}
      <div className="flex items-start justify-between gap-4">
        {/* TOP-LEFT: Broadcast Position Tower & Lap Counter */}
        {hudSettings.showTower ? (
          <div className="w-[216px] bg-[#0B0E16]/88 border border-white/12 rounded overflow-hidden shadow-lg">
            <div className="flex items-center justify-between px-3 py-1.5 bg-[#121724] border-b border-white/10">
              <div className="flex items-baseline gap-1.5">
                <span className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">LAP</span>
                <span className="font-display font-bold text-lg text-white font-mono-num leading-none">
                  {p.lap}
                  <span className="text-slate-400 text-xs font-normal">/{p.totalLaps}</span>
                </span>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">POS</span>
                <span className="font-display font-bold text-lg text-red-400 font-mono-num leading-none">
                  P{p.position}
                  <span className="text-slate-400 text-xs font-normal">/{hud.standings.length}</span>
                </span>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] text-xs font-mono-num">
              {visibleTower.map((row) => {
                const cSpec = TIRE_COMPOUND_SPECS[row.tire.compound];
                return (
                  <div
                    key={row.driverId}
                    className={`flex items-center justify-between px-2.5 py-1 ${
                      row.isPlayer ? 'bg-red-600/25 text-white font-semibold' : 'text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-4 text-right text-slate-400">{row.position}</span>
                      <span
                        className="w-1 h-3.5 rounded-xs shrink-0"
                        style={{ backgroundColor: row.teamColor }}
                      />
                      <span className="tracking-wide">{row.shortCode}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">
                        {row.position === 1 ? 'LDR' : `+${row.gapToLeaderSec.toFixed(1)}s`}
                      </span>
                      <span
                        className="text-[10px] font-bold w-3.5 text-center"
                        style={{ color: cSpec.color }}
                        title={cSpec.label}
                      >
                        {cSpec.short}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Lap & Best Lap footer */}
            <div className="px-3 py-1.5 bg-[#0E131D] border-t border-white/10 text-[11px] font-mono-num flex items-center justify-between text-slate-300">
              <span>{formatLapTime(p.currentLapTimeMs)}</span>
              <span className={p.deltaMs < 0 ? 'text-emerald-400' : p.deltaMs > 0 ? 'text-amber-400' : 'text-slate-400'}>
                {p.bestLapTimeMs > 0
                  ? `${p.deltaMs >= 0 ? '+' : ''}${(p.deltaMs / 1000).toFixed(2)}`
                  : `S${p.currentSector}`}
              </span>
            </div>
            {p.penaltySec > 0 && (
              <div className="px-3 py-1 bg-amber-500/20 text-amber-300 text-[10px] font-mono-num font-semibold flex justify-between">
                <span>TIME PENALTY</span>
                <span>+{p.penaltySec}s</span>
              </div>
            )}
          </div>
        ) : (
          <div />
        )}

        {/* TOP-CENTER: Starting Lights Gantry / Flag Banner / Race Engineer Radio */}
        <div className="flex flex-col items-center gap-2 max-w-md">
          {hud.phase === 'countdown' && (
            <div className="bg-[#0B0E16]/95 border border-white/15 px-5 py-3 rounded shadow-2xl flex flex-col items-center gap-2">
              <div className="flex items-center gap-3">
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className={`w-6 h-6 rounded-full border-2 transition-colors ${
                      hud.countdownLights >= n
                        ? 'bg-red-500 border-red-300 shadow-[0_0_12px_rgba(239,68,68,0.9)]'
                        : 'bg-[#1D1518] border-slate-700'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] font-mono-num tracking-widest text-slate-300 uppercase">
                {hud.countdownLights === 0 ? 'Formation Ready' : 'Hold Throttle — Lights Out Soon'}
              </span>
            </div>
          )}

          {flagBanner && (
            <div className={`px-4 py-1 rounded text-xs font-display font-bold tracking-widest uppercase shadow ${flagBanner.bg}`}>
              {flagBanner.label}
            </div>
          )}

          {p.pitStopRemainingSec > 0 && (
            <div className="px-4 py-1.5 rounded bg-[#0B0E16]/95 border border-amber-400/60 text-amber-300 text-xs font-mono-num font-semibold">
              PIT STOP IN PROGRESS · {p.pitStopRemainingSec.toFixed(1)}s
            </div>
          )}

          {hudSettings.showRadio && hud.radioMessage && (
            <div className="bg-[#0B0E16]/92 border border-white/15 rounded px-3.5 py-2 shadow-lg max-w-sm">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-num uppercase tracking-wider text-sky-400 font-semibold">
                <Radio className="w-3 h-3" />
                <span>{hud.radioMessage.sender}</span>
              </div>
              <p className="text-xs text-slate-100 mt-0.5 leading-snug">{hud.radioMessage.text}</p>
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Compact Utility Controls + Weather + Minimap */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              aria-label={`Switch camera (${CAMERA_LABELS[hud.cameraMode]})`}
              className="h-9 px-2.5 flex items-center gap-1.5 bg-[#0B0E16]/88 hover:bg-[#171E2E] text-slate-100 border border-white/15 rounded text-xs font-mono-num cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden sm:inline">{CAMERA_LABELS[hud.cameraMode]}</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setPitPanelOpen((v) => !v);
              }}
              aria-label="Pit strategy menu"
              className={`h-9 px-2.5 flex items-center gap-1.5 border rounded text-xs font-mono-num cursor-pointer ${
                p.pitRequested
                  ? 'bg-amber-500 text-slate-950 border-amber-300 font-semibold'
                  : 'bg-[#0B0E16]/88 hover:bg-[#171E2E] text-slate-100 border-white/15'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{p.pitRequested ? 'BOX' : 'Pit'}</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="w-9 h-9 flex items-center justify-center bg-[#0B0E16]/88 hover:bg-[#171E2E] text-slate-100 border border-white/15 rounded cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause race"
              className="w-9 h-9 flex items-center justify-center bg-[#0B0E16]/88 hover:bg-[#171E2E] text-slate-100 border border-white/15 rounded cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Interactive Pit Compound Quick Selector */}
          {pitPanelOpen && (
            <div className="pointer-events-auto bg-[#0B0E16]/94 border border-white/15 rounded p-2.5 w-52 shadow-xl">
              <div className="flex items-center justify-between text-[11px] font-mono-num text-slate-300 mb-2">
                <span>PIT STRATEGY</span>
                <span className={p.pitRequested ? 'text-amber-400 font-semibold' : 'text-slate-500'}>
                  {p.pitRequested ? 'BOX THIS LAP' : 'STAY OUT'}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1 mb-2">
                {COMPOUNDS.map((c) => {
                  const spec = TIRE_COMPOUND_SPECS[c];
                  const active = p.pitTargetCompound === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectPitCompound(c, false);
                      }}
                      className={`py-1.5 rounded text-xs font-mono-num font-bold border cursor-pointer ${
                        active ? 'bg-white/15 border-white' : 'bg-[#121723] border-white/10 opacity-75 hover:opacity-100'
                      }`}
                      style={{ color: spec.color }}
                      title={spec.label}
                    >
                      {spec.short}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectPitCompound(p.pitTargetCompound, true);
                }}
                className={`w-full py-1.5 rounded text-xs font-semibold cursor-pointer ${
                  p.pitRequested
                    ? 'bg-slate-700 hover:bg-slate-600 text-white'
                    : 'bg-red-600 hover:bg-red-500 text-white'
                }`}
              >
                {p.pitRequested ? 'Cancel Pit Call' : 'Confirm Box This Lap'}
              </button>
            </div>
          )}

          {/* Weather & Circuit Minimap */}
          {hudSettings.showMinimap && (
            <div className="bg-[#0B0E16]/82 border border-white/12 rounded p-2 flex flex-col items-center">
              <div className="w-full flex items-center justify-between text-[10px] font-mono-num text-slate-400 px-1 mb-1">
                <span className="capitalize">{hud.weather.replace('-', ' ')}</span>
                <span>{hud.trackTempC}°C</span>
              </div>
              <svg viewBox="0 0 140 140" className="w-[120px] h-[120px]" aria-label="Circuit track map">
                <path d={trackPathD} fill="none" stroke="rgba(148,163,184,0.45)" strokeWidth="4.5" strokeLinejoin="round" />
                {hud.standings.map((car) => {
                  const { cx, cy } = projectMap(car.worldX, car.worldZ);
                  return (
                    <circle
                      key={car.driverId}
                      cx={cx}
                      cy={cy}
                      r={car.isPlayer ? 4.4 : 2.5}
                      fill={car.isPlayer ? '#EF4444' : car.teamColor}
                      stroke={car.isPlayer ? '#FFFFFF' : 'none'}
                      strokeWidth={car.isPlayer ? 1.4 : 0}
                    />
                  );
                })}
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM ROW: Left Tire/Damage/Fuel Cluster | Right Hero Speedometer, Gear, RPM & DRS/ERS */}
      <div className="flex items-end justify-between gap-4">
        {/* BOTTOM-LEFT: Tire Condition/Temp, Fuel & Car Damage */}
        {hudSettings.showTires || hudSettings.showDamage ? (
          <div className="bg-[#0B0E16]/88 border border-white/12 rounded p-3 flex items-center gap-4 text-xs font-mono-num">
            {hudSettings.showTires && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span style={{ color: compoundSpec.color }} className="font-bold">
                    {compoundSpec.label.toUpperCase()}
                  </span>
                  <span>FUEL {p.fuelKg.toFixed(1)}kg</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 w-[132px]">
                  {(['FL', 'FR', 'RL', 'RR'] as const).map((label, i) => {
                    const wearPct = Math.round((1 - p.tire.wear[i]) * 100);
                    const temp = p.tire.temp[i];
                    const punctured = p.damage.punctureWheel === i;
                    const tempColor =
                      punctured
                        ? 'text-red-500'
                        : temp > 112
                          ? 'text-red-400'
                          : temp < 72
                            ? 'text-sky-400'
                            : 'text-emerald-400';
                    return (
                      <div key={label} className="bg-[#131926] border border-white/10 rounded px-2 py-1">
                        <div className="flex justify-between text-[10px]">
                          <span className="text-slate-400">{label}</span>
                          <span className={tempColor}>{punctured ? 'FLAT' : `${temp}°`}</span>
                        </div>
                        <div className="h-1 bg-slate-800 rounded-full mt-1 overflow-hidden">
                          <div
                            className="h-full"
                            style={{
                              width: `${punctured ? 0 : wearPct}%`,
                              backgroundColor: wearPct < 30 ? '#EF4444' : wearPct < 60 ? '#F59E0B' : '#22C55E',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {hudSettings.showDamage && (
              <div className="hidden sm:flex flex-col items-center justify-center pl-3 border-l border-white/10 min-w-[68px]">
                <span className="text-[10px] text-slate-400 uppercase mb-1">AERO/CHASSIS</span>
                <svg viewBox="0 0 40 72" className="w-9 h-16" aria-label="Car damage status">
                  {/* Front Wing */}
                  <rect
                    x="5"
                    y="4"
                    width="30"
                    height="7"
                    rx="1.5"
                    fill={p.damage.frontWing > 0.5 ? '#EF4444' : p.damage.frontWing > 0.15 ? '#F59E0B' : '#22C55E'}
                  />
                  {/* Chassis Body */}
                  <path d="M14,13 L26,13 L28,54 L12,54 Z" fill={avgDamage > 35 ? '#F59E0B' : '#334155'} stroke="#94A3B8" strokeWidth="1" />
                  {/* Rear Wing */}
                  <rect
                    x="9"
                    y="58"
                    width="22"
                    height="7"
                    rx="1.5"
                    fill={p.damage.rearWing > 0.5 ? '#EF4444' : p.damage.rearWing > 0.15 ? '#F59E0B' : '#22C55E'}
                  />
                  {/* 4 Wheels */}
                  <rect x="4" y="18" width="6" height="12" rx="1" fill={p.damage.suspensionFL > 0.3 ? '#EF4444' : '#64748B'} />
                  <rect x="30" y="18" width="6" height="12" rx="1" fill={p.damage.suspensionFR > 0.3 ? '#EF4444' : '#64748B'} />
                  <rect x="4" y="42" width="6" height="12" rx="1" fill={p.damage.suspensionRL > 0.3 ? '#EF4444' : '#64748B'} />
                  <rect x="30" y="42" width="6" height="12" rx="1" fill={p.damage.suspensionRR > 0.3 ? '#EF4444' : '#64748B'} />
                </svg>
                <span className="text-[10px] text-slate-400 mt-0.5">
                  ENG {Math.round(p.damage.engineTemp)}°C
                </span>
              </div>
            )}
          </div>
        ) : (
          <div />
        )}

        {/* BOTTOM-RIGHT: Formula Speedometer, Gear, 15-LED RPM, DRS, ERS & Pedal Bars */}
        {hudSettings.showTelemetry && (
          <div className="bg-[#0B0E16]/90 border border-white/15 rounded p-3.5 w-[276px] shadow-xl">
            {/* 15-LED Shift Light Strip */}
            <div
              className="grid gap-1 mb-2.5"
              style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}
            >
              {Array.from({ length: totalLeds }).map((_, i) => {
                const lit = i < activeLeds;
                const color = i < 5 ? '#22C55E' : i < 10 ? '#EF4444' : '#38BDF8';
                return (
                  <div
                    key={i}
                    className="h-2 rounded-[1px]"
                    style={{
                      backgroundColor: lit ? color : 'rgba(255,255,255,0.1)',
                    }}
                  />
                );
              })}
            </div>

            <div className="flex items-end justify-between gap-3">
              {/* Gear & Speed Hero Readout */}
              <div className="flex items-baseline gap-3">
                <div className="w-12 h-14 bg-[#141A28] border border-white/12 rounded flex flex-col items-center justify-center">
                  <span className="text-[9px] text-slate-400 font-mono-num leading-none">GEAR</span>
                  <span className="font-display font-bold text-3xl text-white leading-none mt-0.5">
                    {p.gear === -1 ? 'R' : p.gear === 0 ? 'N' : p.gear}
                  </span>
                </div>
                <div>
                  <div className="font-display font-bold text-4xl text-white font-mono-num leading-none hud-stroke" data-testid="hud-speed">
                    {p.speedKmh}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono-num tracking-widest uppercase mt-0.5">
                    KM/H · {p.rpm} RPM
                  </div>
                </div>
              </div>

              {/* DRS & Pit Limiter Indicators */}
              <div className="flex flex-col items-end gap-1 font-mono-num">
                <span
                  className={`px-2 py-0.5 rounded text-[11px] font-bold tracking-wider border ${
                    p.drsActive
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : p.drsAvailable
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                        : 'bg-slate-800/70 text-slate-500 border-white/10'
                  }`}
                >
                  DRS
                </span>
                {p.pitLimiterActive && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-bold">
                    PIT LIM
                  </span>
                )}
              </div>
            </div>

            {/* ERS Battery Bar + Mode */}
            <div className="mt-2.5">
              <div className="flex items-center justify-between text-[10px] font-mono-num mb-1">
                <span className="text-amber-400 font-semibold">
                  ERS · {p.ersMode.toUpperCase()}
                </span>
                <span className="text-slate-300">{p.ersBattery}%</span>
              </div>
              <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${p.ersBattery}%`,
                    backgroundColor: p.ersMode === 'overtake' ? '#F59E0B' : '#38BDF8',
                  }}
                />
              </div>
            </div>

            {/* Throttle & Brake Live Input Bars */}
            {hudSettings.showInputs && (
              <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] font-mono-num text-slate-400">
                <div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-red-500"
                      style={{ width: `${Math.round(p.brake * 100)}%` }}
                    />
                  </div>
                  <span className="block mt-0.5">BRK</span>
                </div>
                <div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${Math.round(p.throttle * 100)}%` }}
                    />
                  </div>
                  <span className="block mt-0.5 text-right">THR</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
