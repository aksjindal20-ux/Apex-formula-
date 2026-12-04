import React from 'react';
import {
  Play,
  RotateCcw,
  Wrench,
  Settings,
  LogOut,
  Film,
  Camera,
  Trophy,
  Pause as PauseIcon,
} from 'lucide-react';
import type { CameraMode, RaceHudSnapshot, RaceResultEntry } from '../data/types';
import { formatLapTime } from '../sim/championship';
import { CAMERA_MODES } from '../engine/RaceEngine';

interface PauseModalProps {
  hud: RaceHudSnapshot | null;
  onResume: () => void;
  onRestart: () => void;
  onOpenSetup: () => void;
  onOpenSettings: () => void;
  onEnterReplay: () => void;
  onExitToMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onRestart,
  onOpenSetup,
  onOpenSettings,
  onEnterReplay,
  onExitToMenu,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/68 p-4">
      <div className="w-full max-w-md bg-[#0C1018] border border-white/15 rounded-lg p-6 shadow-2xl">
        <h2 className="font-display font-bold text-2xl uppercase tracking-wider text-white">
          Session Paused
        </h2>
        {hud && (
          <div className="mt-2 grid grid-cols-3 gap-2 font-mono-num text-xs">
            <div className="p-2.5 rounded bg-[#131926] border border-white/8">
              <div className="text-[10px] text-slate-400">POSITION</div>
              <div className="text-base font-bold text-white">P{hud.player.position}</div>
            </div>
            <div className="p-2.5 rounded bg-[#131926] border border-white/8">
              <div className="text-[10px] text-slate-400">LAP</div>
              <div className="text-base font-bold text-white">
                {hud.player.lap}/{hud.player.totalLaps}
              </div>
            </div>
            <div className="p-2.5 rounded bg-[#131926] border border-white/8">
              <div className="text-[10px] text-slate-400">BEST LAP</div>
              <div className="text-sm font-bold text-emerald-400 mt-0.5">
                {formatLapTime(hud.player.bestLapTimeMs)}
              </div>
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-4 bg-red-600 hover:bg-red-500 text-white font-display font-bold uppercase tracking-wider rounded flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Resume Race</span>
          </button>
          <button
            type="button"
            onClick={onEnterReplay}
            disabled={!hud || hud.replayLengthSec < 0.5}
            className="w-full py-2.5 px-4 bg-[#161D2C] hover:bg-[#1E273B] disabled:opacity-40 text-slate-100 text-sm font-semibold rounded flex items-center justify-center gap-2 cursor-pointer"
          >
            <Film className="w-4 h-4 text-sky-400" />
            <span>Instant Replay &amp; Broadcast ({hud?.replayLengthSec ?? 0}s)</span>
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenSetup}
              className="py-2.5 px-3 bg-[#141A27] hover:bg-[#1D2537] text-slate-200 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Car Setup</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="py-2.5 px-3 bg-[#141A27] hover:bg-[#1D2537] text-slate-200 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="py-2.5 px-3 bg-[#141A27] hover:bg-[#1D2537] text-slate-200 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={onExitToMenu}
              className="py-2.5 px-3 bg-[#141A27] hover:bg-red-950/70 text-slate-200 text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-red-400" />
              <span>Exit to Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ReplayDockProps {
  playing: boolean;
  speed: number;
  progress: number; // 0..1
  cameraMode: CameraMode;
  onTogglePlay: () => void;
  onSetSpeed: (s: number) => void;
  onScrub: (p: number) => void;
  onSetCamera: (c: CameraMode) => void;
  onExit: () => void;
}

export const ReplayDock: React.FC<ReplayDockProps> = ({
  playing,
  speed,
  progress,
  cameraMode,
  onTogglePlay,
  onSetSpeed,
  onScrub,
  onSetCamera,
  onExit,
}) => {
  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,760px)] bg-[#0B0E16]/94 border border-white/15 rounded-lg p-3.5 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-display font-bold uppercase tracking-wider text-red-400">
            Broadcast Replay
          </span>
          <button
            type="button"
            onClick={onTogglePlay}
            className="px-3 py-1 bg-white/10 hover:bg-white/20 text-white text-xs rounded flex items-center gap-1 cursor-pointer"
          >
            {playing ? <PauseIcon className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
          <div className="flex items-center gap-1">
            {[0.25, 0.5, 1, 2].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSetSpeed(s)}
                className={`px-2 py-1 rounded text-xs font-mono-num cursor-pointer ${
                  speed === s ? 'bg-red-600 text-white font-bold' : 'bg-white/5 text-slate-300'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Camera className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={cameraMode}
            onChange={(e) => onSetCamera(e.target.value as CameraMode)}
            aria-label="Replay camera angle"
            className="px-2 py-1 bg-[#141A26] border border-white/15 rounded text-xs text-white capitalize"
          >
            {CAMERA_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded cursor-pointer"
          >
            Exit Replay
          </button>
        </div>
      </div>

      <input
        type="range"
        min={0}
        max={1}
        step={0.005}
        value={progress}
        onChange={(e) => onScrub(Number(e.target.value))}
        aria-label="Replay timeline scrubber"
        className="w-full accent-red-600 cursor-pointer"
      />
    </div>
  );
};

interface ResultsModalProps {
  circuitName: string;
  results: RaceResultEntry[];
  onPlayAgain: () => void;
  onWatchReplay: () => void;
  onReturnToMenu: () => void;
}

export const ResultsModal: React.FC<ResultsModalProps> = ({
  circuitName,
  results,
  onPlayAgain,
  onWatchReplay,
  onReturnToMenu,
}) => {
  const podium = results.slice(0, 3);
  const playerRow = results.find((r) => r.isPlayer);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/78 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#0C1018] border border-white/15 rounded-lg flex flex-col overflow-hidden shadow-2xl">
        {/* Podium Header */}
        <div className="px-6 py-5 border-b border-white/10 bg-[#111624]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-mono-num uppercase tracking-wider text-red-400">
                Checkered Flag · Official Classification
              </div>
              <h2 className="font-display font-bold text-2xl text-white mt-0.5">{circuitName}</h2>
            </div>
            {playerRow && (
              <div className="text-right font-mono-num">
                <div className="text-xs text-slate-400">YOUR FINISH</div>
                <div className="font-display font-bold text-2xl text-white">
                  P{playerRow.position}{' '}
                  <span className="text-sm text-emerald-400">+{playerRow.points} PTS</span>
                </div>
              </div>
            )}
          </div>

          {/* Podium Ceremony Trio */}
          <div className="grid grid-cols-3 gap-3 mt-4">
            {podium.map((entry, idx) => (
              <div
                key={entry.driverId}
                className={`p-3 rounded border ${
                  idx === 0
                    ? 'bg-amber-500/12 border-amber-400/50'
                    : 'bg-[#0B0F17] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-mono-num">
                  <span className={idx === 0 ? 'text-amber-300 font-bold' : 'text-slate-400'}>
                    P{entry.position} {idx === 0 ? 'WINNER' : 'PODIUM'}
                  </span>
                  <Trophy className={`w-3.5 h-3.5 ${idx === 0 ? 'text-amber-400' : 'text-slate-500'}`} />
                </div>
                <div className="font-display font-bold text-base text-white mt-1 truncate">
                  {entry.driverName}
                </div>
                <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-xs" style={{ backgroundColor: entry.teamColor }} />
                  <span>{entry.teamName}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Full 20-Driver Classification Table */}
        <div className="flex-1 overflow-y-auto p-4">
          <table className="w-full text-left border-collapse font-mono-num text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 uppercase text-[10px]">
                <th className="py-2 px-2">Pos</th>
                <th className="py-2 px-2">Driver</th>
                <th className="py-2 px-2">Team</th>
                <th className="py-2 px-2 text-right">Best Lap</th>
                <th className="py-2 px-2 text-right">Gap</th>
                <th className="py-2 px-2 text-right">Pits</th>
                <th className="py-2 px-2 text-right">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {results.map((r) => (
                <tr key={r.driverId} className={r.isPlayer ? 'bg-red-600/20 text-white font-semibold' : 'text-slate-200'}>
                  <td className="py-1.5 px-2">{r.position}</td>
                  <td className="py-1.5 px-2">
                    <span className="inline-block w-1.5 h-3 mr-2 align-middle rounded-xs" style={{ backgroundColor: r.teamColor }} />
                    {r.driverName}
                    {r.fastestLap && <span className="ml-2 text-[10px] text-purple-400 font-bold">FL</span>}
                  </td>
                  <td className="py-1.5 px-2 text-slate-400">{r.teamName}</td>
                  <td className="py-1.5 px-2 text-right">{formatLapTime(r.bestLapMs)}</td>
                  <td className="py-1.5 px-2 text-right text-slate-300">
                    {r.position === 1 ? 'WINNER' : `+${r.gapSec.toFixed(2)}s`}
                  </td>
                  <td className="py-1.5 px-2 text-right text-slate-400">{r.pitStops}</td>
                  <td className="py-1.5 px-2 text-right font-bold text-emerald-400">
                    {r.points > 0 ? `+${r.points}` : '0'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#090C13] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onWatchReplay}
            className="px-4 py-2 bg-[#161E2E] hover:bg-[#1E2940] text-slate-100 text-xs font-semibold rounded flex items-center gap-1.5 cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 text-sky-400" />
            <span>Watch Race Replay</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onReturnToMenu}
              className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white text-xs font-semibold rounded cursor-pointer"
            >
              Exit to Menu
            </button>
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white font-display font-bold text-xs uppercase tracking-wider rounded cursor-pointer"
            >
              Race Again
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
