import React, { useState } from 'react';
import { X, Trophy, Calendar, Award, Play, RotateCcw } from 'lucide-react';
import { CIRCUITS } from '../data/circuits';
import { getTeamById, TEAMS } from '../data/teams';
import type { CareerSave, GameMode } from '../data/types';
import {
  formatLapTime,
  getSortedConstructorStandings,
  getSortedDriverStandings,
} from '../sim/championship';
import { createNewCareer } from '../data/storage';

interface CareerModalProps {
  initialView: 'career' | 'profile';
  career: CareerSave;
  lapRecords: Record<string, number>;
  onUpdateCareer: (next: CareerSave) => void;
  onStartCareerSession: (circuitId: string, mode: GameMode, gridPos: number) => void;
  onClose: () => void;
}

export const CareerModal: React.FC<CareerModalProps> = ({
  initialView,
  career,
  lapRecords,
  onUpdateCareer,
  onStartCareerSession,
  onClose,
}) => {
  const [tab, setTab] = useState<'calendar' | 'drivers' | 'constructors' | 'profile'>(
    initialView === 'profile' ? 'profile' : 'calendar'
  );
  const [simulatedQualiPos, setSimulatedQualiPos] = useState<number>(6);

  const driverStandings = getSortedDriverStandings(career);
  const constructorStandings = getSortedConstructorStandings(career);
  const nextRound = career.roundResults[career.currentRound] ?? career.roundResults[0];
  const nextCircuit = CIRCUITS.find((c) => c.id === nextRound?.circuitId) ?? CIRCUITS[0];
  const playerTeam = getTeamById(career.teamId);

  const handleResetCareer = () => {
    const fresh = createNewCareer(career.driverName, career.driverCode, career.driverNumber, career.teamId);
    onUpdateCareer(fresh);
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/74 p-4">
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#0C1018] border border-white/15 rounded-lg flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-xl uppercase tracking-wide text-white">
              {tab === 'profile' ? 'Driver Profile & Superlicense' : `Career Championship · Season ${career.season}`}
            </h2>
            <div className="text-xs text-slate-400 font-mono-num">
              {career.driverName} (#{career.driverNumber}) · {playerTeam.name} · Reputation {career.reputation}/100
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex bg-[#141A26] p-1 rounded gap-1 text-xs">
              {(
                [
                  ['calendar', 'Calendar'],
                  ['drivers', 'Drivers'],
                  ['constructors', 'Constructors'],
                  ['profile', 'Profile'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                    tab === id ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close career modal"
              className="w-9 h-9 flex items-center justify-center rounded bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {tab === 'calendar' && (
            <>
              {/* Active Race Weekend Spotlight */}
              <div className="p-5 rounded bg-[#121826] border border-white/12 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono-num text-red-400 uppercase tracking-wider">
                    Round {career.currentRound + 1} of {CIRCUITS.length} · Next Race Weekend
                  </div>
                  <h3 className="font-display font-bold text-2xl text-white mt-0.5">
                    {nextCircuit.grandPrixName}
                  </h3>
                  <div className="text-xs text-slate-300 font-mono-num mt-1">
                    {nextCircuit.name}, {nextCircuit.city} · {nextCircuit.lengthKm.toFixed(2)} km · {nextCircuit.defaultLaps} Laps ·{' '}
                    <span className="capitalize">{nextCircuit.defaultWeather}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartCareerSession(nextCircuit.id, 'practice', 1)}
                    className="px-3.5 py-2 bg-[#1A2234] hover:bg-[#232E45] text-slate-200 text-xs font-semibold rounded cursor-pointer"
                  >
                    Practice
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const qPos = Math.max(1, Math.min(20, Math.round(14 - (playerTeam.specs.aero - 80) * 0.45 + (Math.random() * 4 - 2))));
                      setSimulatedQualiPos(qPos);
                      onStartCareerSession(nextCircuit.id, 'qualifying', 1);
                    }}
                    className="px-3.5 py-2 bg-[#1A2234] hover:bg-[#232E45] text-slate-200 text-xs font-semibold rounded cursor-pointer"
                  >
                    Qualifying
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCareerSession(nextCircuit.id, 'sprint', simulatedQualiPos)}
                    className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded cursor-pointer"
                  >
                    Sprint
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCareerSession(nextCircuit.id, 'career', simulatedQualiPos)}
                    className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white font-display font-bold text-xs uppercase tracking-wider rounded flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Grand Prix (P{simulatedQualiPos})</span>
                  </button>
                </div>
              </div>

              {/* 10-Round Season Calendar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {career.roundResults.map((rr, idx) => {
                  const c = CIRCUITS.find((x) => x.id === rr.circuitId) ?? CIRCUITS[idx];
                  const isCurrent = idx === career.currentRound;
                  return (
                    <div
                      key={rr.circuitId}
                      className={`p-3 rounded border ${
                        isCurrent
                          ? 'bg-red-600/15 border-red-500'
                          : rr.completed
                            ? 'bg-[#101622] border-emerald-500/30'
                            : 'bg-[#10141E] border-white/8'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                        <span>R{idx + 1}</span>
                        <span>{rr.completed ? `P${rr.racePos} (+${rr.pointsScored})` : isCurrent ? 'NEXT' : c.country}</span>
                      </div>
                      <div className="text-xs font-bold text-white mt-1 truncate">{c.grandPrixName}</div>
                      <div className="text-[10px] text-slate-400 truncate">{c.name}</div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'drivers' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono-num text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 uppercase text-[11px]">
                    <th className="py-2 px-3">Pos</th>
                    <th className="py-2 px-3">Driver</th>
                    <th className="py-2 px-3">Constructor</th>
                    <th className="py-2 px-3 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {driverStandings.map((row, idx) => (
                    <tr key={row.id} className={row.isPlayer ? 'bg-red-600/20 text-white font-semibold' : 'text-slate-200'}>
                      <td className="py-2 px-3">{idx + 1}</td>
                      <td className="py-2 px-3 flex items-center gap-2">
                        <span className="w-1.5 h-3.5 rounded-xs" style={{ backgroundColor: row.teamColor }} />
                        <span>{row.name}</span>
                        <span className="text-slate-500">({row.shortCode})</span>
                      </td>
                      <td className="py-2 px-3 text-slate-400">{row.teamName}</td>
                      <td className="py-2 px-3 text-right font-bold">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'constructors' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono-num text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400 uppercase text-[11px]">
                    <th className="py-2 px-3">Pos</th>
                    <th className="py-2 px-3">Constructor</th>
                    <th className="py-2 px-3 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {constructorStandings.map((row, idx) => (
                    <tr key={row.teamId} className={row.isPlayerTeam ? 'bg-red-600/20 text-white font-semibold' : 'text-slate-200'}>
                      <td className="py-2 px-3">{idx + 1}</td>
                      <td className="py-2 px-3 flex items-center gap-2">
                        <span className="w-2.5 h-3.5 rounded-xs" style={{ backgroundColor: row.color }} />
                        <span>{row.name}</span>
                      </td>
                      <td className="py-2 px-3 text-right font-bold">{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Driver Identity Editor */}
              <div className="p-4 rounded bg-[#111622] border border-white/10 space-y-3">
                <h3 className="font-display font-bold text-sm uppercase tracking-wider text-red-400 flex items-center gap-1.5">
                  <Award className="w-4 h-4" />
                  <span>Driver Identity &amp; Contract</span>
                </h3>
                <label className="block">
                  <span className="text-xs text-slate-400">Driver Name</span>
                  <input
                    type="text"
                    value={career.driverName}
                    onChange={(e) => onUpdateCareer({ ...career, driverName: e.target.value })}
                    className="mt-1 w-full px-3 py-2 bg-[#0A0E16] border border-white/15 rounded text-sm text-white"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs text-slate-400">3-Letter Code</span>
                    <input
                      type="text"
                      maxLength={3}
                      value={career.driverCode}
                      onChange={(e) => onUpdateCareer({ ...career, driverCode: e.target.value.toUpperCase() })}
                      className="mt-1 w-full px-3 py-2 bg-[#0A0E16] border border-white/15 rounded text-sm font-mono-num text-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs text-slate-400">Car Number</span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={career.driverNumber}
                      onChange={(e) => onUpdateCareer({ ...career, driverNumber: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })}
                      className="mt-1 w-full px-3 py-2 bg-[#0A0E16] border border-white/15 rounded text-sm font-mono-num text-white"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="text-xs text-slate-400">Career Team Contract</span>
                  <select
                    value={career.teamId}
                    onChange={(e) => onUpdateCareer({ ...career, teamId: e.target.value })}
                    className="mt-1 w-full px-3 py-2 bg-[#0A0E16] border border-white/15 rounded text-sm text-white"
                  >
                    {TEAMS.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} (PWR {t.specs.power} / AERO {t.specs.aero})
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={handleResetCareer}
                  className="mt-2 px-3 py-1.5 bg-white/5 hover:bg-red-600/30 border border-white/10 rounded text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Start Fresh Career Season</span>
                </button>
              </div>

              {/* Career Stats & Lap Records */}
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2.5 font-mono-num">
                  {(
                    [
                      ['Wins', career.stats.wins],
                      ['Podiums', career.stats.podiums],
                      ['Poles', career.stats.poles],
                      ['Fastest Laps', career.stats.fastestLaps],
                      ['Career Pts', career.stats.careerPoints],
                      ['Distance', `${Math.round(career.stats.totalDistanceKm)} km`],
                    ] as const
                  ).map(([label, val]) => (
                    <div key={label} className="p-3 rounded bg-[#111622] border border-white/10">
                      <div className="text-[10px] text-slate-400 uppercase">{label}</div>
                      <div className="font-display font-bold text-xl text-white mt-0.5">{val}</div>
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded bg-[#111622] border border-white/10">
                  <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5 mb-2">
                    <Calendar className="w-3.5 h-3.5 text-red-400" />
                    <span>Personal Circuit Lap Records</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono-num">
                    {CIRCUITS.map((c) => (
                      <div key={c.id} className="flex justify-between py-0.5 border-b border-white/[0.05]">
                        <span className="text-slate-400 truncate pr-2">{c.name}</span>
                        <span className="text-slate-100 shrink-0">{formatLapTime(lapRecords[c.id] ?? 0)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/10 bg-[#090C13] flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            Career progress saves automatically to local storage
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-white/10 hover:bg-white/15 text-white font-semibold rounded cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
