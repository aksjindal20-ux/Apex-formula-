import React, { useState } from 'react';
import { X, Flag, CloudRain, Sun, Moon, Sunset, Users, Copy, Check, Play } from 'lucide-react';
import { CIRCUITS } from '../data/circuits';
import type { GameMode, RaceConfig, TimeOfDay, WeatherCondition } from '../data/types';
import { formatLapTime } from '../sim/championship';

interface RaceConfigModalProps {
  initialTab: 'race' | 'multiplayer';
  config: RaceConfig;
  lapRecords: Record<string, number>;
  onChangeConfig: (next: RaceConfig) => void;
  onStartRace: (cfg: RaceConfig) => void;
  onClose: () => void;
}

const PLAYABLE_MODES: Array<{ id: GameMode; label: string; desc: string; defaultAi: number; defaultLaps: number }> = [
  { id: 'grand-prix', label: 'Grand Prix', desc: 'Full 20-car race with pit strategy & DRS', defaultAi: 19, defaultLaps: 5 },
  { id: 'sprint', label: 'Sprint Race', desc: 'Short high-intensity 3-lap shootout', defaultAi: 19, defaultLaps: 3 },
  { id: 'qualifying', label: 'Qualifying', desc: 'Push lap for pole position with open DRS', defaultAi: 19, defaultLaps: 2 },
  { id: 'time-trial', label: 'Time Trial', desc: 'Solo hotlap against circuit records', defaultAi: 0, defaultLaps: 99 },
  { id: 'practice', label: 'Practice', desc: 'Test setups & race pace with track traffic', defaultAi: 9, defaultLaps: 10 },
  { id: 'free-practice', label: 'Free Practice', desc: 'Empty track testing & tire telemetry', defaultAi: 0, defaultLaps: 99 },
  { id: 'custom', label: 'Custom Race', desc: 'Tailor grid size, weather, rules & laps', defaultAi: 19, defaultLaps: 8 },
];

const WEATHERS: Array<{ id: WeatherCondition; label: string }> = [
  { id: 'sunny', label: 'Sunny' },
  { id: 'cloudy', label: 'Cloudy' },
  { id: 'drying', label: 'Drying Track' },
  { id: 'rain', label: 'Rain' },
  { id: 'heavy-rain', label: 'Heavy Rain' },
];

const TIMES: Array<{ id: TimeOfDay; label: string; icon: React.ReactNode }> = [
  { id: 'day', label: 'Day', icon: <Sun className="w-3.5 h-3.5" /> },
  { id: 'sunset', label: 'Sunset', icon: <Sunset className="w-3.5 h-3.5" /> },
  { id: 'night', label: 'Night', icon: <Moon className="w-3.5 h-3.5" /> },
];

export const RaceConfigModal: React.FC<RaceConfigModalProps> = ({
  initialTab,
  config,
  lapRecords,
  onChangeConfig,
  onStartRace,
  onClose,
}) => {
  const [section, setSection] = useState<'race' | 'multiplayer'>(initialTab);
  const [roomCode, setRoomCode] = useState('APX-8492');
  const [region, setRegion] = useState('EU-West (Frankfurt)');
  const [tickRate, setTickRate] = useState('60 Hz Authoritative');
  const [copied, setCopied] = useState(false);

  const selectedCircuit = CIRCUITS.find((c) => c.id === config.circuitId) ?? CIRCUITS[0];

  const handleModeClick = (m: (typeof PLAYABLE_MODES)[number]) => {
    onChangeConfig({
      ...config,
      mode: m.id,
      aiCount: m.defaultAi,
      laps: m.id === 'grand-prix' ? selectedCircuit.defaultLaps : m.defaultLaps,
    });
  };

  const handleCircuitSelect = (circuitId: string) => {
    const c = CIRCUITS.find((x) => x.id === circuitId) ?? CIRCUITS[0];
    onChangeConfig({
      ...config,
      circuitId: c.id,
      weather: c.defaultWeather,
      timeOfDay: c.defaultTimeOfDay,
      laps: config.mode === 'grand-prix' ? c.defaultLaps : config.laps,
    });
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/74 p-4">
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#0C1018] border border-white/15 rounded-lg flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="font-display font-bold text-xl uppercase tracking-wide text-white">
              {section === 'multiplayer' ? 'Multiplayer Lobby Architecture' : 'Race Weekend Configurator'}
            </h2>
            <div className="flex gap-1 bg-[#141A26] p-1 rounded">
              <button
                type="button"
                onClick={() => setSection('race')}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                  section === 'race' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Single Player Modes
              </button>
              <button
                type="button"
                onClick={() => setSection('multiplayer')}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                  section === 'multiplayer' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Multiplayer Session
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close race configurator"
            className="w-9 h-9 flex items-center justify-center rounded bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {section === 'multiplayer' && (
            <div className="p-4 rounded bg-[#111725] border border-white/12 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <div className="text-xs text-slate-400 mb-1">Session Room Code</div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    className="flex-1 px-3 py-2 bg-[#090D14] border border-white/15 rounded font-mono-num text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    aria-label="Copy room code"
                    className="px-3 py-2 bg-white/10 hover:bg-white/15 rounded text-xs text-white flex items-center gap-1 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1">Server Region</div>
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full px-3 py-2 bg-[#090D14] border border-white/15 rounded text-sm text-white"
                >
                  <option>EU-West (Frankfurt)</option>
                  <option>US-East (Virginia)</option>
                  <option>AP-Southeast (Singapore)</option>
                  <option>Local Peer-to-Peer (WebRTC)</option>
                </select>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1">Netcode Sync Protocol</div>
                <select
                  value={tickRate}
                  onChange={(e) => setTickRate(e.target.value)}
                  className="w-full px-3 py-2 bg-[#090D14] border border-white/15 rounded text-sm text-white"
                >
                  <option>60 Hz Authoritative</option>
                  <option>30 Hz Bandwidth Saver</option>
                  <option>120 Hz Esports LAN</option>
                </select>
              </div>
              <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs text-slate-300">
                <span className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-400" />
                  Lobby Ready: 1 Human Driver + {config.aiCount} AI Grid Backfill · Deterministic State Snapshot Ready
                </span>
                <button
                  type="button"
                  onClick={() => setRoomCode(`APX-${Math.floor(1000 + Math.random() * 9000)}`)}
                  className="text-sky-400 hover:underline cursor-pointer"
                >
                  Generate New Code
                </button>
              </div>
            </div>
          )}

          {/* Mode Selector */}
          {section === 'race' && (
            <div>
              <div className="text-xs font-mono-num uppercase tracking-wider text-slate-400 mb-2">
                Select Game Mode
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                {PLAYABLE_MODES.map((m) => {
                  const active = config.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleModeClick(m)}
                      className={`p-2.5 rounded border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-red-600/20 border-red-500 text-white'
                          : 'bg-[#111622] border-white/10 text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{m.label}</div>
                      <div className="text-[10px] text-slate-400 mt-1 leading-snug">{m.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Circuit Calendar Selector (10 International Circuits) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono-num uppercase tracking-wider text-slate-400">
                International Circuit Calendar (10 Venues)
              </span>
              <span className="text-xs font-mono-num text-slate-300">
                Best Lap: {formatLapTime(lapRecords[selectedCircuit.id] ?? 0)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
              {CIRCUITS.map((c) => {
                const active = c.id === config.circuitId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleCircuitSelect(c.id)}
                    className={`p-3 rounded border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/10 border-red-500 text-white'
                        : 'bg-[#111622] border-white/10 text-slate-300 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="text-[10px] font-mono-num text-red-400 uppercase">{c.country}</div>
                    <div className="text-xs font-bold mt-0.5 truncate">{c.name}</div>
                    <div className="text-[10px] text-slate-400 font-mono-num mt-1">
                      {c.lengthKm.toFixed(2)} km · {c.corners}T · {c.drsZones.length} DRS
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conditions & Session Parameters */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Weather */}
            <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-2.5">
              <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                <span>Weather Conditions</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {WEATHERS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onChangeConfig({ ...config, weather: w.id })}
                    className={`py-1.5 px-2 rounded text-xs border cursor-pointer ${
                      config.weather === w.id
                        ? 'bg-sky-500/20 border-sky-400 text-white font-semibold'
                        : 'bg-[#0B0F17] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
              <div className="pt-2 border-t border-white/10">
                <div className="text-[11px] text-slate-400 mb-1.5">Time of Day</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {TIMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeConfig({ ...config, timeOfDay: t.id })}
                      className={`py-1.5 px-2 rounded text-xs border flex items-center justify-center gap-1 cursor-pointer ${
                        config.timeOfDay === t.id
                          ? 'bg-amber-500/20 border-amber-400 text-white font-semibold'
                          : 'bg-[#0B0F17] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Race Length & Grid */}
            <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-3">
              <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 text-red-400" />
                <span>Session Rules &amp; Grid</span>
              </div>
              <label className="block">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Race Laps</span>
                  <span className="font-mono-num text-white">{config.laps}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={25}
                  value={Math.min(25, config.laps)}
                  onChange={(e) => onChangeConfig({ ...config, laps: Number(e.target.value) })}
                  className="w-full accent-red-600 cursor-pointer"
                />
              </label>
              <label className="block">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">AI Opponents</span>
                  <span className="font-mono-num text-white">{config.aiCount}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={19}
                  value={config.aiCount}
                  onChange={(e) => onChangeConfig({ ...config, aiCount: Number(e.target.value) })}
                  className="w-full accent-red-600 cursor-pointer"
                />
              </label>
              <label className="block">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">Starting Grid Position</span>
                  <span className="font-mono-num text-white">P{config.startingGridPos}</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={Math.max(1, config.aiCount + 1)}
                  value={Math.min(config.aiCount + 1, config.startingGridPos)}
                  onChange={(e) => onChangeConfig({ ...config, startingGridPos: Number(e.target.value) })}
                  className="w-full accent-red-600 cursor-pointer"
                />
              </label>
            </div>

            {/* AI Difficulty & Circuit Characteristics */}
            <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-3">
              <div className="text-xs font-semibold text-slate-200">AI &amp; Track Characteristics</div>
              <label className="block">
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">AI Difficulty</span>
                  <span className="font-mono-num text-white">{config.aiDifficulty}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={110}
                  value={config.aiDifficulty}
                  onChange={(e) => onChangeConfig({ ...config, aiDifficulty: Number(e.target.value) })}
                  className="w-full accent-red-600 cursor-pointer"
                />
              </label>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[11px] font-mono-num">
                <div className="text-slate-400">
                  Downforce: <span className="text-white">{selectedCircuit.characteristics.downforce}</span>
                </div>
                <div className="text-slate-400">
                  Tire Wear: <span className="text-white">{selectedCircuit.characteristics.tireWear}</span>
                </div>
                <div className="text-slate-400">
                  Braking: <span className="text-white">{selectedCircuit.characteristics.braking}</span>
                </div>
                <div className="text-slate-400">
                  Top Speed: <span className="text-white">{selectedCircuit.characteristics.topSpeedKmh}</span>
                </div>
              </div>
              <label className="flex items-center justify-between pt-2 border-t border-white/10 text-xs text-slate-300 cursor-pointer">
                <span>Track Limits &amp; Flags</span>
                <input
                  type="checkbox"
                  checked={config.rulesEnabled}
                  onChange={(e) => onChangeConfig({ ...config, rulesEnabled: e.target.checked })}
                  className="w-4 h-4 accent-red-600"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#090C13] flex items-center justify-between">
          <div className="text-xs text-slate-400 font-mono-num">
            {selectedCircuit.grandPrixName} · {config.laps} Laps · {config.aiCount + 1} Cars ·{' '}
            <span className="capitalize">{config.weather.replace('-', ' ')}</span>
          </div>
          <button
            type="button"
            onClick={() =>
              onStartRace({
                ...config,
                mode: section === 'multiplayer' ? 'multiplayer' : config.mode,
              })
            }
            className="px-6 py-2.5 bg-red-600 hover:bg-red-500 text-white font-display font-bold text-sm uppercase tracking-wider rounded flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>{section === 'multiplayer' ? 'Launch Multiplayer Grid' : 'Go To Starting Grid'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
